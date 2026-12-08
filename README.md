# WHW — clean architecture generation R11

Independent engineering baseline, not a deployable release. Product purpose: understand a specified environment, establish evidence for usable operations, and assemble practical browser-first maintenance workflows. The current tree contains only new architecture, initial contracts, a pure capability evidence model and contract tests. Runtime adapters, HTTP transport, packaging and the user interface are subsequent implementation work.

- `docs/architecture.md`: current design, boundaries and staged implementation.
- `spec/`: language-neutral data contracts and the initial operation catalog (planned operations are not available capabilities).
- `core/evidence.mjs`: newly implemented portable state model, no I/O.
- `tests/`: offline unit/contract checks, not a deployed backend test.
- `history/README.md`: immutable historical references and transfer decisions, not imported source or runtime dependency.

Development checks: `node --test tests/evidence.test.mjs`; `python -m unittest discover -s tests -p 'test_*.py'` (requires development-only `jsonschema`). No runtime download, target host access or network service is required. No historical file is loaded by either command.
