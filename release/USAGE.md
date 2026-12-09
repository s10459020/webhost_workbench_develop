# WHW v0.2 — local development package

Tested profile: PHP 8.4.24 CLI server on Linux x86_64. A trusted single-user machine and a dedicated, non-sensitive workspace outside the package are required. Do not deploy this profile on a public or shared host, forward its port, run as a privileged user, or use a workspace with concurrent/untrusted writers. This profile does not authenticate other local processes. Keep the package immutable during use. No Node or Python required to run the built package.

From the extracted package directory, set `WHW_WORKSPACE` to an existing dedicated directory and `WHW_INSTANCE` to a non-secret identifier. Example for a POSIX shell, after creating that directory and copying a disposable sample there:

```sh
export WHW_WORKSPACE=/absolute/path/to/dedicated-workspace
export WHW_INSTANCE=local-whw
php preflight.php && php -S 127.0.0.1:8765 -t public private/router.php
```

Open `http://127.0.0.1:8765/whw/` in a normal supported browser. Connect; review Info and Catalog; test root listing, list, select a file, test read, read, search a literal, navigate parent/root. Verify missing file errors and reconnect. Stop with Ctrl-C; remove the disposable package when no longer needed. The default profile is read-only; the optional transfer profile below modifies only explicitly confirmed selected files. Do not remove the workspace unless intended. If preflight fails, restore the original package or correct the workspace configuration before restarting. An unavailable port requires choosing a different unused loopback port. The manifest detects accidental byte changes, not a malicious replacement of the entire package.

Explicit router required. Unknown routes return 404; no directory listing or PHP-source delivery. API requires same loopback Host and POST JSON. Real deployment contains no mock or history. Bounded ASCII resource identifiers, partial listings after 200 examined entries, UTF-8 text at most 65536 bytes. No public-host, IIS, arbitrary Unicode, concurrent file mutation or authenticated multi-user support. Browser acceptance is separate; this development package is not yet a released version.

## Diff and optional Transfer

Use Diff to select individual files at the workspace root or a directory mapped relative to its root. Browser file selection is explicitly partial; unselected local files are not considered absent. The 16 MiB local selection/2000 files limit and bounded remote listing apply; unsupported names, unknown content and unverified parent directories are not plannable. Choose only intended new/modified files and prepare the plan. Read-only and both simulated profiles permit comparison, not transfer.

For a disposable trusted Linux workspace only, create a separate dedicated mode-0700 recovery directory outside both workspace and package. Set `WHW_UPDATE_MODE=transfer` and `WHW_RECOVERY` to its absolute path before running preflight and the same loopback router. The default is still read-only; never use this on a shared or public host. Confirm the plan explicitly. Up to eight selected files, 1 MiB per file, 8192-byte chunks, eight retained server records including terminal records. Files commit separately; a failed file may leave earlier files updated. No implicit deletion. Status, resume, restore original, abort/finalize operate on the exact receipt and instance. Finalize relinquishes recovery; terminal records remain on disk until deliberate stopped-service cleanup.

The UI saves receipt metadata (relative paths, before/after hashes, sizes, instance identity and progress) in sessionStorage before mutation. It never saves file bytes there. Reload in the same tab and origin/port and reconnect to the same instance/context; reselect matching files for pending resumes, or check status and restore already updated files without selecting bytes. If storage is unavailable or invalid, new updates are disabled while comparison remains possible. Do not close the tab before preserving necessary receipts/recovery evidence. This is not a durable cross-browser receipt manager. Do not discard active recovery records; close/finalize deliberately or recover first. No multi-file atomicity, power-loss or concurrent-writer guarantees. Normal browser acceptance remains outstanding.
