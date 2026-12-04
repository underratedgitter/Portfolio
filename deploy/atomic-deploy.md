# Atomic releases

CI stages builds under `/var/www/portfolio-releases` as the `deploy` user. A root-owned helper switches `/var/www/portfolio` using an atomic symlink rename; the deploy account does not need write access to `/var/www`. The workflow checks the homepage and deployment marker and attempts rollback if verification fails. Assets from the previous release are retained to support already-open pages. Releases are not automatically deleted.

## One-time VPS setup

Schedule a maintenance window and pause production deployments until setup is complete. The initial directory-to-symlink conversion has a short interruption. The following assumes the SSH account used by CI is `deploy`; confirm `VPS_USER` in GitHub Actions settings. Python 3, rsync, sudo and a working Nginx configuration are required.

1. Inspect `/var/www/portfolio`, `/var/www/portfolio-releases`, the Nginx site configuration and available disk space. Stop if the site root is not the expected directory, the release directory already contains an `initial` entry, or another application uses either path. Make a verified backup of the current site before proceeding.
2. Securely transfer the reviewed `deploy/portfolio-switch.py` from this checkout to a root-controlled location on the VPS. Verify its SHA-256 against the local copy before installation. As root, install it with `install -o root -g root -m 0755 /path/to/verified/portfolio-switch.py /usr/local/sbin/portfolio-switch`. The helper and its parent directories must not be writable by `deploy`. Never install a helper from a file that `deploy` can replace after verification.
3. Add this rule with `visudo -f /etc/sudoers.d/portfolio-switch` and save only if validation succeeds:

   ```sudoers
   deploy ALL=(root) NOPASSWD: /usr/local/sbin/portfolio-switch
   ```

   The helper accepts only `EXPECTED_ID DESTINATION_ID` and uses fixed site paths. Verify the rule with `sudo -l -U deploy` and check `/etc/sudoers.d/portfolio-switch` is root-owned and mode `0440`. Do not grant `deploy` general sudo privileges or write access to `/var/www`.
4. As root, create `/var/www/portfolio-releases` owned by `deploy`, then move the existing site to its `initial` child and create `/var/www/portfolio` as a symlink to that directory. Do not overwrite an existing directory or symlink. If either operation fails, stop and inspect both paths before recovery; do not rerun blindly. Ensure Nginx can traverse and read the release. Verify the homepage and assets before enabling the workflow.
5. Commit and deploy the new workflow only after the helper and migration are in place. The workflow fails closed if the document root is not a valid symlink to a direct child of the release directory. The reference Nginx configuration retains `root /var/www/portfolio`; it is not installed automatically.

## Failure and recovery

The workflow serializes runs on `main`, and the release script locks individual switches. A rollback refuses to replace a newer release. If SSH is interrupted during activation, or the runner stops before checking and rolling back, inspect the root symlink, live site and release directories before acting. A failed stage is retained for inspection. Automatic rollback cannot guarantee recovery if the VPS, SSH, Nginx or network is unavailable; verify the public site after any failure. Run `bash deploy/test-release.sh` for local switching and failure guards.
