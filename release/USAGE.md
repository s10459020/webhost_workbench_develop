# WHW v0.1 — local release candidate

Tested profile: PHP 8.4.24 CLI server on Linux x86_64. A trusted single-user machine and a dedicated, non-sensitive workspace outside the package are required. Do not deploy this profile on a public or shared host, forward its port, run as a privileged user, or use a workspace with concurrent/untrusted writers. This profile does not authenticate other local processes. Keep the package immutable during use. No Node or Python required to run the built package.

From the extracted package directory, set `WHW_WORKSPACE` to an existing dedicated directory and `WHW_INSTANCE` to a non-secret identifier. Example for a POSIX shell, after creating that directory and copying a disposable sample there:

```sh
export WHW_WORKSPACE=/absolute/path/to/dedicated-workspace
export WHW_INSTANCE=local-whw
php preflight.php && php -S 127.0.0.1:8765 -t public private/router.php
```

Open `http://127.0.0.1:8765/whw/` in a normal supported browser. Connect; review Info and Catalog; test root listing, list, select a file, test read, read, search a literal, navigate parent/root. Verify missing file errors and reconnect. Stop with Ctrl-C; remove the disposable package when no longer needed. The workspace is not modified by WHW. Do not remove the workspace unless intended. If preflight fails, restore the original package or correct the workspace configuration before restarting. An unavailable port requires choosing a different unused loopback port. The manifest detects accidental byte changes, not a malicious replacement of the entire package.

Explicit router required. Unknown routes return 404; no directory listing or PHP-source delivery. API requires same loopback Host and POST JSON. Real deployment contains no mock or history. Read-only ASCII resource identifiers, partial listings after 200 examined entries, UTF-8 text at most 65536 bytes. No public-host, IIS, arbitrary Unicode, concurrent file mutation or authenticated multi-user support. Browser acceptance is separate; this candidate is not yet a released version.
