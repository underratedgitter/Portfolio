# Atomic releases

CI uploads each build to `/var/www/portfolio/releases/<id>` as the deploy user, then switches the `/var/www/portfolio/current` symlink to it with one atomic rename. Nginx serves `/var/www/portfolio/current`. Everything lives inside `/var/www/portfolio`, which the deploy user already owns, so no sudo rule or root helper is needed. After switching, the workflow checks the homepage and `deployment-id.txt` and rolls back if verification fails. Assets from the previous release are copied forward to support already-open pages. Each activation keeps the newest 5 releases and deletes the rest, never the live one or the one it replaced; set `KEEP_RELEASES` in the environment of `release.py` to change the limit.

## One-time VPS migration

The live site keeps serving from `/var/www/portfolio` until step 4, so there is no downtime. **Do not push to `main` or re-run an old workflow between steps 2 and 5**: the old workflow runs `rsync --delete` into `/var/www/portfolio` and would delete `releases/` and `current`.

Replace `deploy` below with the account in the `VPS_USER` secret.

1. **Check** (any account):

   ```sh
   stat -c '%U %a %n' /var/www/portfolio          # owner must be the deploy user
   ls -la /var/www/portfolio                       # must not already contain releases/ or current
   grep -rln 'thepatelsuraj' /etc/nginx/           # the portfolio vhost file
   grep -n 'root ' "$(grep -rln 'thepatelsuraj' /etc/nginx/sites-enabled/ | head -1)"
   python3 --version && df -h /var/www
   grep -E 'authenticator|webroot' /etc/letsencrypt/renewal/thepatelsuraj.dev*.conf
   grep -rn -E 'disable_symlinks|open_file_cache' /etc/nginx/
   ```

   Stop if the owner is wrong, `releases/` or `current` already exists, or the vhost `root` is not `/var/www/portfolio`. Also check:

   - **Certbot:** the production VPS uses `webroot` with `/var/www/letsencrypt`, outside the switched root, so renewals are unaffected as long as the vhost keeps its `acme-challenge` location. If the path were `/var/www/portfolio`, renewals would break after step 4.
   - **`disable_symlinks`** (if on) would break `root …/current`; turn it off for this vhost.
   - **`open_file_cache`** (if on) can serve the old `deployment-id.txt` past CI's 25-second check, causing a needless rollback. Turn it off for this vhost.

2. **Back up** (root): `tar -C /var/www -czf /root/portfolio-$(date +%F).tgz portfolio`, then `tar -tzf` the archive to confirm it lists `portfolio/index.html`.

3. **Create the first release** (as the deploy user):

   ```sh
   cd /var/www/portfolio
   mkdir -m 755 releases
   rsync -a --exclude=/releases ./ releases/initial/
   ln -s releases/initial current
   test -f current/index.html && readlink current     # prints releases/initial
   ```

4. **Point Nginx at `current`** (root). In the portfolio vhost only, change `root /var/www/portfolio;` to `root /var/www/portfolio/current;`, then:

   ```sh
   nginx -t && systemctl reload nginx
   curl -sSI https://thepatelsuraj.dev/ | head -1    # HTTP/2 200
   curl -sSI https://dtechindia.com/ | head -1       # dtech is unaffected
   certbot renew --dry-run --cert-name thepatelsuraj.dev
   ```

   To undo, restore the old `root` line and run the same two commands.

5. **Push** the new workflow to `main` and watch the run. It passes once `https://thepatelsuraj.dev/deployment-id.txt` shows the pushed commit and `readlink /var/www/portfolio/current` names the new release.

6. **Tidy up** (as the deploy user, after step 5 succeeds). The old top-level files are no longer served. List them, check the list, then delete them (`.well-known` is kept for certbot):

   ```sh
   cd /var/www/portfolio
   find . -mindepth 1 -maxdepth 1 ! -name releases ! -name current ! -name .deploy.lock ! -name .well-known
   find . -mindepth 1 -maxdepth 1 ! -name releases ! -name current ! -name .deploy.lock ! -name .well-known -exec rm -rf {} +
   ```

## Failure and recovery

The workflow serializes runs on `main`, and `release.py` locks each change. A rollback refuses to replace a newer release, and every step refuses to run unless `current` is a symlink to a directory in `releases/`. A failed release is kept for inspection. If SSH drops or the runner stops mid-deploy, check `readlink /var/www/portfolio/current` and the live site before acting; to roll back by hand, run `ln -sfn releases/<id> .tmp-current && mv -T .tmp-current current` in `/var/www/portfolio`. Automatic rollback cannot help if the VPS, SSH, Nginx or the network is down. Run `bash deploy/test-release.sh` to test switching and its guards locally.
