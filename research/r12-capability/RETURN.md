# CAP-R1 return

Status: `PARTIAL`.

The CAP-R1 engineering slice is complete on `research/whw-r12-capability`. The implementation and validation checks are `PASS`; independent consumer execution and externally authored negative cases are `NOT_RUN` because no isolated independent AI/session executor was available. No product code, package inventory, T06 handoff, main branch, Library governance, real host, release or deployment was changed.

## Reproduction and evidence

- Single command: `node research/r12-capability/run.mjs`
- Latest result: Node test suite `46/46 PASS`; semantic cases `16/16 PASS`; validation cases `6/6 PASS`.
- Machine-readable evidence: `evidence.json`
- Raw test log: `logs/test.tap` (SHA-256 is recorded in `evidence.json`)
- Independent consumer package: `consumer/catalog.json`, `consumer/schema.json`, `consumer/challenges.json`, `consumer/README.md`.

## Git state

- Branch: `research/whw-r12-capability`
- Engineering commit: `71a8df90e4a6219d22cc6465cdc02578c85e6644`
- Engineering tree: `fc13a436300e9acd0fcc2ce52efac1e738168c13`
- The final delivery commit/tree containing this return file is reported in the completion message and can be verified with `git rev-parse HEAD` and `git rev-parse 'HEAD^{tree}'`.

## Changed files

All changes are below `research/r12-capability/`:

- `README.md`, `RETURN.md`, `run.mjs`, `evidence.json`
- `spec/schema.json`, `spec/catalog.json`, `spec/challenges.json`, `spec/evaluation.json`
- `solver/canonical.mjs`, `solver/validate.mjs`, `solver/solver.mjs`, `solver/work-state.mjs`, `solver/ablation.mjs`
- `consumer/README.md`, `consumer/catalog.json`, `consumer/schema.json`, `consumer/challenges.json`
- `tests/cases.mjs`, `tests/solver.test.mjs`, `tests/work-state.test.mjs`, `tests/adversarial.test.mjs`, `tests/ablation.test.mjs`, `tests/consumer.test.mjs`
- `logs/test.tap`

## Semantic decisions

- A demand is typed and scoped by result type, binding, context, observation epoch and revision; it does not select a capability ID in advance.
- Catalog providers keep availability, permission and evidence references separate. Missing providers are scoped `unsupported-in-catalog`; unknown provider state remains conditional/unknown.
- Predicates and transforms are declarative and bounded. No catalog content is evaluated as code. Duplicate IDs, bad references, type/binding errors, unsupported predicates, invalid effects and unbounded composition are rejected.
- Plans are result-directed DAG candidates with alternatives, unresolved conditions and excluded-method reasons. They carry `executionClaim:false` and `executionAuthorized:false`.
- Invocation identity includes method/version, canonical typed arguments, instance/context/build/provenance, scope, observation epoch and observation revision. Exact pure/read observations can share; mutation and receipt nodes cannot be generically deduplicated.
- Preconditions, expected effects, invariants, postconditions, verification and observed results are separate fields. An unknown future postcondition is conditional and schedules verification.
- Unknown mutation outcomes transition work state to `unknown_outcome` and require scoped receipt/status reconciliation. Context mismatch raises `CONTEXT_MISMATCH_REBIND_REQUIRED`; there is no automatic migration.

## Unresolved / not run

- The consumer challenge was prepared without an answer key, but no independent AI/session was available to consume it; this is `NOT_RUN`, not a self-test.
- Negative cases were authored locally. No external case author was available, so independent-negative validation is `NOT_RUN`.
- Fixtures are synthetic. There was no live WHW execution, PHP/browser/deployment test, host access, or Library evidence reuse.
- Adoption remains a separate review decision; this branch does not merge, release or claim product capability.
