# WHW — clean architecture generation R11

Independent engineering development slice, not a public or released product. Product purpose: understand a specified environment, establish evidence for usable operations, and assemble practical browser-first maintenance workflows. The current tree contains the independent architecture, shared contracts, evidence model, first PHP loopback adapter, browser-first shell and development package. Other adapters and full release validation remain subsequent work.

- `docs/architecture.md`: current design, boundaries and staged implementation.
- `spec/`: language-neutral data contracts and the initial operation catalog (definitions are not evidence of availability).
- `core/evidence.mjs`: newly implemented portable state model, no I/O.
- `tests/`: offline unit/contract checks, not a deployed backend test.
- `history/README.md`: immutable historical references and transfer decisions, not imported source or runtime dependency.

Development checks: `node --test tests/evidence.test.mjs`; `python -m unittest discover -s tests -p 'test_*.py'` (requires development-only `jsonschema`). No runtime download, target host access or network service is required. No historical file is loaded by either command.

## Local v0.1 release candidate
Build with `python release/build.py /path/to/new-package`. The package contains `USAGE.md`, a local PHP preflight check, explicit inventory and private API/router. Follow USAGE.md; run the preflight and use the explicit router, not the bare PHP CLI server. This is an isolated, trusted single-user loopback profile, not a public Web Hosting release. No authentication service or shared-host support. The package has no history, development fixtures or unselected runtime. Browser acceptance remains separate.
For isolated profile tests only, `WHW_TEXT_ADAPTER=disabled` exercises an omitted adapter and `php -d disable_functions=stream_get_contents -S ...` exercises a missing native operation. Neither is a production configuration recommendation.

## Dual simulated profiles (development only)
Run `node development/mock/server.mjs alpha 8766` and `node development/mock/server.mjs beta 8767` in separate terminals. Both listen only on loopback and print the instance URL. Use the same `/whw/` UI. Alpha and beta are separate live HTTP processes of one synthetic engine, with different configured observations, registered operations, and resources. They model example POSIX-like and Windows-like conditions, not actual operating systems or CLR/PHP runtimes. No real workspace access, runtime download, or implicit fallback. `deployment.json` explicitly selects the relative endpoint and expected provenance; the default Client mode is real and refuses simulated responses. The UI displays SIMULATED MODE for mock packages. `node --test tests/dual_mock.test.mjs` launches both profiles concurrently and tests the actual common client, evidence ledger and served frontend bytes; it does not run a browser. Real PHP packages exclude development/mock. All real and synthetic evidence remain separate.

## Shared read-only workbench
`core/workspace.mjs` owns the actual UI-independent connect/observe/catalog/verify/list/read workflow. Test-only verification is separate from executing a read. Scoped evidence is shown for the currently selected resource; changing selection clears the previous preview but retains its explicitly scoped directory listing. Parent/root navigation and filtering operate on the returned listing (a filter never turns a partial listing into a complete one). Preview search is local, literal, case-sensitive and tied to the already-read resource/revision; it never reads another file or adds a backend API. The search returns at most 100 matching lines with bounded excerpts. Context/transport failures require reconnect and discard the session's results.
`node --test tests/workspace.test.mjs tests/evidence.test.mjs tests/dual_mock.test.mjs` includes the same workflow sequence for both simultaneously running mock profiles. `python -m unittest discover -s tests -p 'test_*.py'` runs that sequence against an actual isolated PHP runtime and checks served frontend module bytes. These are HTTP and module tests, not browser DOM or public deployment validation.
