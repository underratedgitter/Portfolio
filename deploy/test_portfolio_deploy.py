"""Tests for deploy/portfolio-deploy, run as a subprocess against a sandbox release root.

    python3 -m unittest discover -s deploy -p 'test_*.py'

The script is a template whose constants (release root, caps, keep count, lock timeout) are filled in
at install time; the tests fill them with a sandbox release root and exercise the result through stdin,
exit code and output. The values the docs use for production are asserted to match the defaults below.
"""
import gzip
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / "portfolio-deploy"
SHA = "a" * 40
SHA2 = "b" * 40


PRODUCTION = {
    "BASE": "/var/www/portfolio",
    "MAX_BYTES": 100 * 1024 * 1024,
    "MAX_ENTRIES": 2000,
    "KEEP": 5,
    "LOCK_TIMEOUT": 120,
}


def render(destination, **values):
    text = SCRIPT.read_text()
    for name, value in {**PRODUCTION, **values}.items():
        placeholder = f"@@{name}@@"
        assert placeholder in text, name
        text = text.replace(placeholder, str(value))
    assert "@@" not in text, "unfilled placeholder"
    destination.write_text(text)
    destination.chmod(0o755)


def meta(sha=SHA, run="100", attempt="1", **override):
    document = {"action": "deploy", "sha": sha, "run": run, "attempt": attempt}
    document.update(override)
    return json.dumps(document)


def bundle(entries, compress=True):
    """entries: (name, kind, content) with kind file|dir|symlink|hardlink|fifo|chr."""
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w:gz" if compress else "w") as tar:
        for name, kind, content in entries:
            info = tarfile.TarInfo(name)
            info.mtime = 1_700_000_000
            if kind == "file":
                data = content.encode() if isinstance(content, str) else content
                info.size = len(data)
                info.mode = 0o644
                tar.addfile(info, io.BytesIO(data))
                continue
            info.type = {
                "dir": tarfile.DIRTYPE,
                "symlink": tarfile.SYMTYPE,
                "hardlink": tarfile.LNKTYPE,
                "fifo": tarfile.FIFOTYPE,
                "chr": tarfile.CHRTYPE,
            }[kind]
            info.mode = 0o755
            info.linkname = content or ""
            tar.addfile(info)
    return raw.getvalue()


def site(sha=SHA, run="100", attempt="1", files=None, meta_text=None):
    files = {"index.html": "new page", "assets/new.js": "new js"} if files is None else files
    entries = [("release.json", "file", meta(sha, run, attempt) if meta_text is None else meta_text)]
    entries.append(("dist", "dir", None))
    made = set()
    for name, content in files.items():
        parent = ""
        for part in name.split("/")[:-1]:
            parent = f"{parent}/{part}" if parent else part
            if parent not in made:
                made.add(parent)
                entries.append((f"dist/{parent}", "dir", None))
        entries.append((f"dist/{name}", "file", content))
    return bundle(entries)


def rollback_bundle(origin, target, **extra):
    document = {"action": "rollback", "from": origin, "to": target}
    document.update(extra)
    return bundle([("release.json", "file", json.dumps(document))])


@unittest.skipIf(os.geteuid() == 0, "the deploy script refuses to run as root")
class DeployTest(unittest.TestCase):
    caps = {}

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="portfolio-deploy-test."))
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.base = self.tmp / "portfolio"
        self.releases = self.base / "releases"
        (self.releases / "initial" / "assets").mkdir(parents=True)
        (self.releases / "initial" / "index.html").write_text("initial page")
        (self.releases / "initial" / "assets" / "old.js").write_text("old js")
        os.symlink("releases/initial", self.base / "current")
        self.script = self.tmp / "portfolio-deploy"
        self.render()

    def render(self, **values):
        render(self.script, BASE=str(self.base), **values)

    def run_script(self, data, *args, env=None):
        environment = {**os.environ, "SSH_ORIGINAL_COMMAND": "rm -rf /", **(env or {})}
        return subprocess.run(
            [sys.executable, str(self.script), *args],
            input=data,
            capture_output=True,
            env=environment,
            timeout=60,
        )

    def state(self):
        current = self.base / "current"
        target = os.readlink(current) if current.is_symlink() else None
        return target, sorted(os.listdir(self.releases))

    def current(self):
        return os.readlink(self.base / "current")

    def release_id(self, sha=SHA, run="100", attempt="1"):
        return f"{sha}_{run}_{attempt}"

    def deploy_ok(self, data):
        result = self.run_script(data)
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        return result.stdout.decode()

    def assert_refused(self, data, message, *args):
        before = self.state()
        result = self.run_script(data, *args)
        self.assertEqual(result.returncode, 1, result.stdout.decode())
        error = result.stderr.decode()
        self.assertIn(message, error)
        self.assertEqual(len(error.strip().splitlines()), 1, error)
        self.assertEqual(self.state(), before)

    def seed(self, name, age):
        path = self.releases / name
        path.mkdir()
        (path / "index.html").write_text(name)
        stamp = time.time() - age
        os.utime(path, (stamp, stamp))

    # --- a good bundle -------------------------------------------------------------------------

    def test_deploys_a_release_and_switches_current(self):
        out = self.deploy_ok(site())
        release = self.release_id()
        self.assertEqual(self.current(), f"releases/{release}")
        live = self.base / "current"
        self.assertEqual((live / "index.html").read_text(), "new page")
        self.assertEqual((live / "deployment-id.txt").read_text(), SHA + "\n")
        self.assertIn("previous=initial", out.splitlines())
        self.assertEqual(sorted(os.listdir(self.releases)), sorted(["initial", release]))
        self.assertEqual(os.listdir(self.base).count("current"), 1)
        self.assertEqual([n for n in os.listdir(self.base) if n.startswith(".current.")], [])

    def test_copies_forward_the_previous_assets_without_overwriting(self):
        (self.releases / "initial" / "assets" / "new.js").write_text("OLD VERSION")
        self.deploy_ok(site())
        assets = self.base / "current" / "assets"
        self.assertEqual((assets / "old.js").read_text(), "old js")
        self.assertEqual((assets / "new.js").read_text(), "new js")

    def test_bundle_deployment_id_is_replaced_and_modes_are_readable(self):
        data = site(files={"index.html": "x", "deployment-id.txt": "forged\n", "a/b/c.txt": "c"})
        self.deploy_ok(data)
        live = self.base / "current"
        self.assertEqual((live / "deployment-id.txt").read_text(), SHA + "\n")
        self.assertEqual(oct((live / "index.html").stat().st_mode & 0o777), "0o644")
        self.assertEqual(oct((live / "a" / "b").stat().st_mode & 0o777), "0o755")

    def test_command_and_arguments_from_the_client_are_ignored(self):
        result = self.run_script(site(), "rm", "-rf", "/", env={"SSH_ORIGINAL_COMMAND": "id"})
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        self.assertEqual(self.current(), f"releases/{self.release_id()}")

    def test_accepts_dot_directories_and_a_leading_dot_slash(self):
        entries = [
            ("./release.json", "file", meta()),
            ("./dist/", "dir", None),
            ("./dist/index.html", "file", "x"),
            ("./dist/.well-known/", "dir", None),
            ("./dist/.well-known/security.txt", "file", "s"),
        ]
        self.deploy_ok(bundle(entries))
        self.assertEqual((self.base / "current" / ".well-known" / "security.txt").read_text(), "s")

    @unittest.skipUnless(sys.platform == "linux", "rename over a symlink is only atomic for readers on Linux")
    def test_current_is_always_resolvable_while_switching(self):
        failures = []
        stop = threading.Event()

        def reader():
            while not stop.is_set():
                try:
                    link = os.readlink(self.base / "current")
                    if not (self.base / "current" / "index.html").is_file():
                        failures.append(link)
                except OSError as error:
                    failures.append(str(error))

        thread = threading.Thread(target=reader)
        thread.start()
        try:
            for run in ("1", "2", "3"):
                self.deploy_ok(site(run=run))
        finally:
            stop.set()
            thread.join()
        self.assertEqual(failures, [])

    # --- pruning -------------------------------------------------------------------------------

    def test_prunes_to_five_and_keeps_current_and_previous(self):
        for index in range(1, 8):
            self.deploy_ok(site(run=str(index)))
        kept = sorted(os.listdir(self.releases))
        expected = sorted(self.release_id(run=str(index)) for index in range(3, 8))
        self.assertEqual(kept, expected)
        self.assertEqual(self.current(), f"releases/{self.release_id(run='7')}")

    def test_previous_release_survives_even_when_it_is_the_oldest(self):
        os.utime(self.releases / "initial", (1, 1))
        for index, age in enumerate((50, 40, 30, 20, 10, 5)):
            self.seed(f"r{index}", age)
        self.deploy_ok(site())
        names = os.listdir(self.releases)
        self.assertIn("initial", names)
        self.assertIn(self.release_id(), names)
        self.assertEqual(len(names), 6)  # newest 5 (new + r5..r2) plus the protected previous
        self.assertNotIn("r0", names)
        self.assertNotIn("r1", names)

    def test_prune_leaves_symlinks_and_odd_names_alone(self):
        os.symlink("initial", self.releases / "alias")
        (self.releases / "notes.d").mkdir()
        os.utime(self.releases / "notes.d", (1, 1))
        for index in range(1, 8):
            self.deploy_ok(site(run=str(index)))
        names = os.listdir(self.releases)
        self.assertIn("alias", names)
        self.assertIn("notes.d", names)

    # --- refused bundles ----------------------------------------------------------------------

    def test_refuses_path_escapes_links_and_special_files(self):
        base = [("release.json", "file", meta()), ("dist", "dir", None), ("dist/index.html", "file", "x")]
        cases = {
            "dotdot": ("dist/../../evil.txt", "file", "x"),
            "dotdot inside": ("dist/a/../b.txt", "file", "x"),
            "absolute": ("/etc/cron.d/x", "file", "x"),
            "symlink": ("dist/link", "symlink", "/etc"),
            "hardlink": ("dist/hard", "hardlink", "dist/index.html"),
            "fifo": ("dist/pipe", "fifo", None),
            "device": ("dist/null", "chr", None),
            "unlisted top-level": ("other/file.txt", "file", "x"),
            "unlisted file": ("evil.sh", "file", "x"),
            "similar name": ("dist2/index.html", "file", "x"),
            "nested release.json": ("release.json/x", "file", "x"),
            "space in name": ("dist/a b.txt", "file", "x"),
            "backslash": ("dist/a\\b.txt", "file", "x"),
            "newline": ("dist/a\nb.txt", "file", "x"),
            "double slash": ("dist//a.txt", "file", "x"),
        }
        for label, entry in cases.items():
            with self.subTest(label):
                self.assert_refused(bundle(base + [entry]), "refused")

    def test_refuses_oversized_and_overfull_bundles(self):
        self.render(MAX_BYTES=1024 * 1024, MAX_ENTRIES=50)
        big = site(files={"index.html": "x", "big.bin": os.urandom(2 * 1024 * 1024)})
        self.assert_refused(big, "too large")
        many = site(files={"index.html": "x", **{f"f{n}.txt": "x" for n in range(60)}})
        self.assert_refused(many, "too many entries")
        # Several files that are each small but together over the cap.
        files = {"index.html": "x", **{f"p{n}.bin": os.urandom(300 * 1024) for n in range(5)}}
        self.assert_refused(site(files=files), "too large")

    def test_refuses_a_decompression_bomb(self):
        self.render(MAX_BYTES=1024 * 1024)
        raw = io.BytesIO()
        with tarfile.open(fileobj=raw, mode="w:gz", format=tarfile.PAX_FORMAT) as tar:
            info = tarfile.TarInfo("dist/index.html")
            info.pax_headers = {"comment": "A" * (64 * 1024 * 1024)}
            tar.addfile(info, io.BytesIO())
        self.assertLess(len(raw.getvalue()), 1024 * 1024)
        self.assert_refused(raw.getvalue(), "too large")

    def test_refuses_a_bad_release_json(self):
        bad = {
            "not json": "{",
            "a list": "[]",
            "missing key": json.dumps({"action": "deploy", "sha": SHA, "run": "1"}),
            "extra key": meta(path="/etc"),
            "short sha": meta(sha="abc123"),
            "upper-case sha": meta(sha="A" * 40),
            "traversal in sha": meta(sha="../" + "a" * 37),
            "non-numeric run": meta(run="1x"),
            "number run": json.dumps({"action": "deploy", "sha": SHA, "run": 5, "attempt": "1"}),
            "boolean attempt": json.dumps({"action": "deploy", "sha": SHA, "run": "5", "attempt": True}),
            "zero attempt": meta(attempt="0"),
            "slash in run": meta(run="1/2"),
            "unknown action": meta(action="shell"),
            "no action": json.dumps({"sha": SHA, "run": "1", "attempt": "1"}),
            "newline run": meta(run="1\n"),
        }
        for label, text in bad.items():
            with self.subTest(label):
                self.assert_refused(site(meta_text=text), "release.json")

    def test_refuses_a_release_json_that_is_too_big_or_missing_or_repeated(self):
        self.assert_refused(site(meta_text=" " * 2000 + meta()), "refused entry")
        self.assert_refused(bundle([("dist", "dir", None), ("dist/index.html", "file", "x")]), "release.json is missing")
        twice = [("release.json", "file", meta()), ("release.json", "file", meta()), ("dist/index.html", "file", "x")]
        self.assert_refused(bundle(twice), "duplicate entry")
        self.assert_refused(bundle([("release.json", "dir", None)]), "refused entry")

    def test_refuses_an_incomplete_or_misshapen_site(self):
        self.assert_refused(site(files={"about.html": "x"}), "release is incomplete")
        self.assert_refused(bundle([("release.json", "file", meta())]), "no dist folder")
        self.assert_refused(bundle([("release.json", "file", meta()), ("dist", "file", "x")]), "must be a directory")

    def test_refuses_a_release_that_already_exists(self):
        self.deploy_ok(site())
        self.assert_refused(site(), "already exists")

    def test_refuses_input_that_is_not_a_gzip_tar(self):
        self.assert_refused(b"", "expected a .tar.gz bundle")
        self.assert_refused(b"rsync --server -logDtpre.iLsfxCIvu . /var/www/\n", "expected a .tar.gz bundle")
        self.assert_refused(gzip.compress(b"not a tar archive" * 100), "expected a .tar.gz bundle")
        self.assert_refused(bundle([("release.json", "file", meta())], compress=False), "expected a .tar.gz bundle")
        self.assert_refused(gzip.compress(b""), "expected a .tar.gz bundle")

    def test_refuses_a_truncated_bundle_and_leaves_nothing_behind(self):
        data = site(files={"index.html": "x", "big.bin": os.urandom(200 * 1024)})
        self.assert_refused(data[: len(data) // 2], "expected a .tar.gz bundle")

    def test_a_failure_after_the_release_is_in_place_cleans_up(self):
        entries = [
            ("release.json", "file", meta()),
            ("dist", "dir", None),
            ("dist/index.html", "file", "x"),
            ("dist/deployment-id.txt", "dir", None),
        ]
        before = self.state()
        result = self.run_script(bundle(entries))
        self.assertEqual(result.returncode, 1)
        self.assertEqual(len(result.stderr.decode().strip().splitlines()), 1)
        self.assertEqual(self.state(), before)

    def test_error_messages_do_not_reveal_server_paths(self):
        result = self.run_script(site(), env={})
        self.assertEqual(result.returncode, 0)
        for text in (result.stdout.decode(), result.stderr.decode()):
            self.assertNotIn(str(self.base), text)

    # --- server state guards ------------------------------------------------------------------

    def test_refuses_when_current_is_not_a_symlink_into_releases(self):
        os.unlink(self.base / "current")
        os.symlink("/etc", self.base / "current")
        self.assert_refused(site(), "current must point to a directory in releases/")
        os.unlink(self.base / "current")
        (self.base / "current").mkdir()
        self.assert_refused(site(), "current is not a symlink")

    def test_refuses_when_releases_is_missing(self):
        shutil.rmtree(self.releases)
        result = self.run_script(site())
        self.assertEqual(result.returncode, 1)
        self.assertIn("releases directory is missing", result.stderr.decode())

    def test_refuses_to_deploy_over_a_symlinked_live_release(self):
        shutil.rmtree(self.releases / "initial")
        os.symlink("/etc", self.releases / "initial")
        self.assert_refused(site(), "is not a directory")

    # --- locking ------------------------------------------------------------------------------

    def hold_lock(self):
        import fcntl

        handle = open(self.base / ".deploy.lock", "a")
        fcntl.flock(handle, fcntl.LOCK_EX)
        self.addCleanup(handle.close)
        return handle

    def test_gives_up_when_another_deploy_holds_the_lock(self):
        self.render(LOCK_TIMEOUT=1)
        self.hold_lock()
        self.assert_refused(site(), "another deploy holds the lock")

    def test_waits_for_the_lock_and_then_deploys(self):
        import fcntl

        self.render(LOCK_TIMEOUT=30)
        handle = self.hold_lock()
        threading.Timer(1.0, lambda: fcntl.flock(handle, fcntl.LOCK_UN)).start()
        self.deploy_ok(site())
        self.assertEqual(self.current(), f"releases/{self.release_id()}")

    def test_two_deploys_at_once_leave_one_consistent_winner(self):
        self.render(LOCK_TIMEOUT=30)
        results = []
        threads = [
            threading.Thread(target=lambda r=run: results.append(self.run_script(site(run=r))))
            for run in ("7", "8")
        ]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual([r.returncode for r in results], [0, 0], [r.stderr for r in results])
        winner = self.current().removeprefix("releases/")
        self.assertEqual((self.base / "current" / "deployment-id.txt").read_text(), SHA + "\n")
        self.assertIn(winner, os.listdir(self.releases))
        self.assertEqual(len(os.listdir(self.releases)), 3)

    # --- rollback -----------------------------------------------------------------------------

    def test_rollback_restores_the_previous_release(self):
        self.deploy_ok(site())
        release = self.release_id()
        result = self.run_script(rollback_bundle(release, "initial"))
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        self.assertEqual(self.current(), "releases/initial")
        self.assertEqual((self.base / "current" / "assets" / "new.js").read_text(), "new js")
        self.assertTrue((self.releases / release).is_dir())

    def test_rollback_refuses_stale_missing_or_unsafe_targets(self):
        self.deploy_ok(site())
        release = self.release_id()
        self.assert_refused(rollback_bundle("initial", "initial"), "refusing stale rollback")
        self.assert_refused(rollback_bundle(release, release), "live release")
        self.assert_refused(rollback_bundle(release, "ghost"), "is not a directory")
        self.assert_refused(rollback_bundle(release, "../x"), "release.json")
        (self.releases / "hollow").mkdir()
        self.assert_refused(rollback_bundle(release, "hollow"), "release is incomplete")
        os.symlink("initial", self.releases / "alias")
        self.assert_refused(rollback_bundle(release, "alias"), "is not a directory")
        self.assert_refused(rollback_bundle(release, "initial", sha=SHA), "release.json")
        mixed = bundle(
            [
                ("release.json", "file", json.dumps({"action": "rollback", "from": release, "to": "initial"})),
                ("dist", "dir", None),
                ("dist/index.html", "file", "x"),
            ]
        )
        self.assert_refused(mixed, "must not contain dist")

    # --- other --------------------------------------------------------------------------------

    def test_stale_staging_directories_are_removed_on_the_next_deploy(self):
        stale = self.releases / ".incoming-old"
        stale.mkdir()
        os.utime(stale, (1, 1))
        fresh = self.releases / ".incoming-fresh"
        fresh.mkdir()
        self.deploy_ok(site())
        self.assertFalse(stale.exists())
        self.assertTrue(fresh.exists())

    def test_the_install_command_in_the_docs_matches_the_tested_constants(self):
        docs = (HERE / "atomic-deploy.md").read_text()
        filled = dict(re.findall(r"-e 's\|@@([A-Z_]+)@@\|([^|]*)\|'", docs))
        self.assertEqual(filled, {name: str(value) for name, value in PRODUCTION.items()})
        rendered = self.tmp / "production"
        render(rendered)
        compile(rendered.read_text(), "portfolio-deploy", "exec")

    def test_the_real_build_output_passes_the_allow_list(self):
        dist = HERE.parent / "dist"
        if not (dist / "index.html").is_file():
            self.skipTest("run npm run build first")
        entries = [("release.json", "file", meta())]
        for path in sorted(dist.rglob("*")):
            name = "dist/" + path.relative_to(dist).as_posix()
            entries.append((name, "dir", None) if path.is_dir() else (name, "file", path.read_bytes()))
        self.deploy_ok(bundle([entries[0], ("dist", "dir", None)] + entries[1:]))
        live = self.base / "current"
        self.assertEqual((live / "index.html").read_bytes(), (dist / "index.html").read_bytes())
        self.assertTrue((live / ".well-known" / "security.txt").is_file())

    def test_the_workflow_tar_command_builds_an_accepted_bundle(self):
        tar = shutil.which("tar")
        if tar is None or "GNU tar" not in subprocess.run([tar, "--version"], capture_output=True, text=True).stdout:
            self.skipTest("needs GNU tar, as on the CI runner")
        work = self.tmp / "work"
        (work / "dist" / ".well-known").mkdir(parents=True)
        (work / "dist" / "index.html").write_text("page")
        (work / "dist" / ".well-known" / "security.txt").write_text("s")
        (work / "release.json").write_text(meta() + "\n")
        out = self.tmp / "bundle.tar.gz"
        # Keep this command identical to the one in .github/workflows/ci.yml.
        subprocess.run(
            [tar, "-czf", str(out), "--owner=0", "--group=0", "--numeric-owner", "-C", str(work), "release.json", "dist"],
            check=True,
        )
        self.deploy_ok(out.read_bytes())
        self.assertEqual((self.base / "current" / "index.html").read_text(), "page")


if __name__ == "__main__":
    unittest.main()
