# Atomic releases

CI sends each build to the VPS as one .tar.gz bundle over SSH. The CI key is restricted to a single forced command, the root-owned script `/usr/local/sbin/portfolio-deploy` (source: `deploy/portfolio-deploy`), which runs as the `portfolio-deploy` account with no sudo. The script unpacks the bundle into `/var/www/portfolio/releases/<id>`, then switches the `/var/www/portfolio/current` symlink to it with one atomic rename. Nginx serves `/var/www/portfolio/current`. After switching, the workflow checks the homepage and `deployment-id.txt` and rolls back if verification fails.

The key cannot get a shell, run any other command, forward ports, use SFTP, or edit its own `authorized_keys`: the client's command is ignored and `~/.ssh/authorized_keys` is owned by root. A stolen key can still deploy a site bundle (or roll back to a kept release), so rotate it if it leaks.

## What the script accepts

stdin must be a .tar.gz containing only regular files and directories under two top-level names:

- `release.json`: `{"action":"deploy","sha":"<40 hex>","run":"<digits>","attempt":"<digits>"}` for a deploy, or `{"action":"rollback","from":"<release id>","to":"<release id>"}` for a rollback bundle (which contains nothing else). Every field is checked against a strict pattern, and unknown fields are refused.
- `dist/`: the built site (deploy bundles only). It must contain `index.html`.

Anything else is refused and nothing changes: absolute paths, `..`, symlinks, hard links and devices, names with characters outside `A-Za-z0-9._@+=,~-`, other top-level names, more than 2000 entries or 100 MiB unpacked, input that is not a gzip tar. Extraction uses the `data` tar filter, and directories become 755 and files 644.

A deploy then does the following, holding `/var/www/portfolio/.deploy.lock` (it waits up to two minutes for another deploy):

1. Unpack into `releases/.incoming-<random>`, validate `release.json`, and move `dist` to `releases/<sha>_<run>_<attempt>`. An existing release id is refused.
2. Copy forward the live release's `assets/` files that the new release lacks, so already-open pages can still load their old hashed chunks.
3. Write `deployment-id.txt` (the commit sha and a newline; it replaces any copy in the bundle) and flush the release to disk.
4. Switch `current` with an atomic symlink rename, print `previous=<id>`, and delete all but the newest 5 releases, never the new one or the one it replaced (change `KEEP` in the script to alter the limit).

Any failure before the switch removes what was staged and leaves `current` untouched. The script refuses to run unless `current` is a symlink to a directory in `releases/`. Run `python3 -m unittest discover -s deploy -p 'test_*.py'` to test it locally against a sandbox.

## One-time server setup

The portfolio uses its own account, `portfolio-deploy` (uid 10004), which owns `/var/www/portfolio`. This is the account named by the `VPS_USER` secret, and it is separate from every other project's deploy account.

**Order matters: do this on the server first, then merge.** If a workflow that sends a bundle runs before the forced command is installed, a key that only has `restrict` gives that account a login shell. After the cutover, the previous workflow (rsync and `python3 -`) is simply refused with "expected a .tar.gz bundle", so there is no window where the key has more power than intended.

Copy `deploy/portfolio-deploy` from the reviewed commit to the server first (for example `scp` from a checkout to `/root/portfolio-deploy.src`), then, as root:

```sh
(
set -e
# 1. Render the template and install it root-owned, not writable by the account.
sed -e 's|@@BASE@@|/var/www/portfolio|' -e 's|@@MAX_BYTES@@|104857600|' -e 's|@@MAX_ENTRIES@@|2000|' -e 's|@@KEEP@@|5|' -e 's|@@LOCK_TIMEOUT@@|120|' /root/portfolio-deploy.src > /root/portfolio-deploy.rendered
! grep -n '@@' /root/portfolio-deploy.rendered
python3 -I -m py_compile /root/portfolio-deploy.rendered
install -o root -g root -m 755 /root/portfolio-deploy.rendered /usr/local/sbin/portfolio-deploy

# 2. Pin the key to the script. Keep the same public key; only the options change.
cd /home/portfolio-deploy/.ssh
cp -p authorized_keys /root/portfolio-authorized_keys.bak
sed -E 's|^restrict |restrict,command="/usr/local/sbin/portfolio-deploy" |' /root/portfolio-authorized_keys.bak > authorized_keys.new
test "$(grep -c '^restrict,command="/usr/local/sbin/portfolio-deploy" ssh-' authorized_keys.new)" = 1
test "$(wc -l < authorized_keys.new)" = 1
mv authorized_keys.new authorized_keys

# 3. Make the home directory, .ssh and authorized_keys root-owned. sshd's StrictModes accepts
#    root-owned files, and the account can no longer add keys or swap .ssh for its own copy.
chown -R root:root /home/portfolio-deploy
chmod 755 /home/portfolio-deploy /home/portfolio-deploy/.ssh
chmod 644 /home/portfolio-deploy/.ssh/authorized_keys
stat -c '%U:%G %a %n' /home/portfolio-deploy /home/portfolio-deploy/.ssh /home/portfolio-deploy/.ssh/authorized_keys
)
```

The account keeps owning `/var/www/portfolio`, which is the only place the script writes. Check from your machine with the CI key (a successful login that must report an empty input, not give a shell):

```sh
ssh -i <ci key> -o IdentitiesOnly=yes portfolio-deploy@<host> id < /dev/null
# portfolio-deploy: expected a .tar.gz bundle on stdin
```

To undo, copy `/root/portfolio-authorized_keys.bak` back over `authorized_keys`; the key then has a shell again, so only do that to recover from a mistake.

## Setting up a new server from scratch

The live site was migrated to this layout earlier. On a new VPS, create the `portfolio-deploy` account and `/var/www/portfolio` owned by it, then:

1. **Check** (any account):

   ```sh
   stat -c '%U %a %n' /var/www/portfolio          # owner must be portfolio-deploy
   ls -la /var/www/portfolio                       # must not already contain releases/ or current
   grep -rln 'thepatelsuraj' /etc/nginx/           # the portfolio vhost file
   grep -n 'root ' "$(grep -rln 'thepatelsuraj' /etc/nginx/sites-enabled/ | head -1)"
   python3 --version && df -h /var/www             # Python 3.12 or newer (tarfile "data" filter)
   grep -E 'authenticator|webroot' /etc/letsencrypt/renewal/thepatelsuraj.dev*.conf
   grep -rn -E 'disable_symlinks|open_file_cache' /etc/nginx/
   ```

   Stop if the owner is wrong, `releases/` or `current` already exists, or the vhost `root` is not `/var/www/portfolio`. Also check:

   - **Certbot:** the production VPS uses `webroot` with `/var/www/letsencrypt`, outside the switched root, so renewals are unaffected as long as the vhost keeps its `acme-challenge` location.
   - **`disable_symlinks`** (if on) would break `root …/current`; turn it off for this vhost.
   - **`open_file_cache`** (if on) can serve the old `deployment-id.txt` past CI's 25-second check, causing a needless rollback. Turn it off for this vhost.

2. **Back up** (root): `tar -C /var/www -czf /root/portfolio-$(date +%F).tgz portfolio`, then `tar -tzf` the archive to confirm it lists `portfolio/index.html`.

3. **Create the first release** (as `portfolio-deploy`, for example `runuser -u portfolio-deploy -- sh`):

   ```sh
   cd /var/www/portfolio
   mkdir -m 755 releases
   rsync -a --exclude=/releases ./ releases/initial/
   ln -s releases/initial current
   test -f current/index.html && readlink current     # prints releases/initial
   ```

4. **Point Nginx at `current`** (root). In the portfolio vhost only, change `root /var/www/portfolio;` to `root /var/www/portfolio/current;` (the reference is `deploy/nginx-portfolio.conf`), then:

   ```sh
   nginx -t && systemctl reload nginx
   curl -sSI https://thepatelsuraj.dev/ | head -1    # HTTP/2 200
   curl -sSI https://dtechindia.com/ | head -1       # the other sites are unaffected
   certbot renew --dry-run --cert-name thepatelsuraj.dev
   ```

   To undo, restore the old `root` line and run the same two commands.

5. **Install the script and pin the key** as in "One-time server setup", then push to `main` and watch the run. It passes once `https://thepatelsuraj.dev/deployment-id.txt` shows the pushed commit and `readlink /var/www/portfolio/current` names the new release.

6. **Tidy up** (as `portfolio-deploy`, after step 5 succeeds). The old top-level files are no longer served. List them, check the list, then delete them (`.well-known` is kept for certbot):

   ```sh
   cd /var/www/portfolio
   find . -mindepth 1 -maxdepth 1 ! -name releases ! -name current ! -name .deploy.lock ! -name .well-known
   find . -mindepth 1 -maxdepth 1 ! -name releases ! -name current ! -name .deploy.lock ! -name .well-known -exec rm -rf {} +
   ```

## Failure and recovery

The workflow serializes runs on `main`, and the script locks each change. A rollback refuses to replace a newer release, and every step refuses to run unless `current` is a symlink to a directory in `releases/`. The workflow sends the rollback as a bundle with only `release.json`; the script reports `previous=<id>` when it switches so the workflow knows where to go back to. A failed release is kept for inspection. If SSH drops or the runner stops mid-deploy, check `readlink /var/www/portfolio/current` and the live site before acting; to roll back by hand, as root:

```sh
runuser -u portfolio-deploy -- sh -c 'cd /var/www/portfolio && ln -sfn releases/<id> .tmp-current && mv -T .tmp-current current'
```

Automatic rollback cannot help if the VPS, SSH, Nginx or the network is down.
