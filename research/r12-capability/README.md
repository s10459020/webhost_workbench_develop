# WHW R12 CAP-R1 independent capability research

This is a research-only slice on `research/whw-r12-capability`. It does not modify product code, package inventory, the T06 handoff, Library governance, a host, or a release. All fixtures are local and synthetic.

## Contents

- `spec/schema.json`: minimal versioned machine-readable contract for catalogs, typed demands, plans and work state.
- `spec/catalog.json`: reference catalog with identity, manifest, digest, receipt-status and bounded recursive route methods.
- `solver/validate.mjs`: structural and semantic validation. It rejects duplicate IDs, bad references, type/binding errors, unsupported predicates, invalid effects and unbounded composition.
- `solver/solver.mjs`: result-directed backward provider index, recursive bounded composition, alternatives, typed invocation identity, three-valued conditions and explicit plan-only output.
- `solver/work-state.mjs`: durable synthetic work/step/event model with unknown-outcome, verify, reconcile, resume and stop transitions.
- `solver/ablation.mjs`: semantic-field ablation harness for method/version, resource, instance and observation identity.
- `consumer/`: compact catalog, schema, natural-language challenges and usage instructions without an answer key.
- `tests/`: semantic, validation, adversarial, ablation, work-state and consumer-package tests.
- `evidence.json`: generated machine-readable results and limitations.
- `RETURN.md`: handoff summary and exact final Git state.

## Reproduce

From the repository root, run:

```text
node research/r12-capability/run.mjs
```

The command runs all research tests with the installed Node runtime, writes `logs/test.tap`, and refreshes `evidence.json`. Direct test execution is also available with `node --test research/r12-capability/tests/*.test.mjs`.

The solver accepts a typed demand, not a preselected capability ID. It indexes methods by provided result type, recursively solves required typed results, retains alternatives, and returns `ready`, `conditional`, `blocked`, `unsupported-in-catalog`, or `search-limit/unknown`. Unknown provider availability, permission, facts, and future postconditions remain unknown/conditional. Missing providers are scoped to the requested result and are not promoted to universal impossibility.

Invocation identity includes method/version, canonical typed inputs, instance/context/build/provenance, resource scope, observation epoch and observation revision. Exact pure/read observations may be shared; mutation/receipt nodes are never generically deduplicated. A work-state event with unknown mutation outcome requires scoped receipt/status reconciliation before resume.

Independent consumer execution is intentionally not faked. The package is ready to hand to another AI/session, but this workspace has no isolated independent executor; `evidence.json` records that evaluation as `NOT_RUN`.
