# WHW — clean architecture generation R11

Independent engineering development slice, not a public or released product. Product purpose: understand a specified environment, establish evidence for usable operations, and assemble practical browser-first maintenance workflows. The current tree contains the independent architecture, shared contracts, evidence model, first PHP loopback adapter, browser-first shell and development package. Other adapters and full release validation remain subsequent work.

- `docs/architecture.md`: current design, boundaries and staged implementation.
- `spec/`: language-neutral data contracts and the initial operation catalog (definitions are not evidence of availability).
- `core/evidence.mjs`: newly implemented portable state model, no I/O.
- `tests/`: offline unit/contract checks, not a deployed backend test.
- `history/README.md`: immutable historical references and transfer decisions, not imported source or runtime dependency.

Development checks: `node --test tests/evidence.test.mjs`; `python -m unittest discover -s tests -p 'test_*.py'` (requires development-only `jsonschema`). No runtime download, target host access or network service is required. No historical file is loaded by either command.

## First real development slice
Build with `python release/build.py /path/to/new-package`. Use a separate dedicated, controlled workspace outside the package, without concurrent writers or symlinks. Set `WHW_WORKSPACE` to that directory and `WHW_INSTANCE` to a local identifier, then run `php -S 127.0.0.1:8765 -t /path/to/new-package/public`. Open `http://127.0.0.1:8765/whw/`. Stop the process and remove the disposable package to uninstall. PHP CLI server only; not suitable for public deployment, shared untrusted workspaces or concurrent mutation. No authentication service or production hosting integration is provided. Names are limited to the documented ASCII subset, listing at most 200 examined entries (partial is explicit), UTF-8 text at most 65536 bytes. No write, deletion or network operations. Operator context generation may be advanced when material conditions change; this is not a full environment monitor. Browser verification is separate from HTTP and module tests.
For isolated profile testing only, `WHW_TEXT_ADAPTER=disabled` omits the text adapter from registration, and `php -d disable_functions=stream_get_contents -S ...` exercises a real unavailable native operation. Neither mode is a production configuration recommendation. The actual capability verdict remains scoped. PHP CLI server may return index HTML for an absent nested URL; the client rejects unexpected content even with HTTP 200.
