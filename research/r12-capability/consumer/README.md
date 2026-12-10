# CAP-R1 independent consumer package

This directory is intentionally self-contained. An independent consumer receives only `catalog.json`, `schema.json`, `challenges.json`, and this file; it does not receive the solver source or the evaluation answer key.

For each natural-language challenge:

1. Derive a typed demand whose `resultType`, typed `bindings`, scoped context and declarative goal predicate are explicit.
2. Match methods by the requested result type and preserve every viable alternative.
3. Report `ready`, `conditional`, `blocked`, `unsupported-in-catalog`, or `search-limit/unknown`.
4. Include unresolved conditions and excluded methods with reasons.
5. Include a candidate plan DAG, but set `executionClaim:false` and `executionAuthorized:false`.

Do not use `eval`, execute catalog text, infer permission from a capability, or treat simulated evidence as real. A missing provider is not proof of universal impossibility. An unknown write outcome requires receipt/status reconciliation before retry or resume.

Suggested response shape:

```json
{
  "challengeId":"...",
  "demand":{"schema":"whw.capability.demand","version":"1.0","context":{},"goals":[]},
  "status":"conditional",
  "alternatives":[],
  "unresolvedConditions":[],
  "excludedMethods":[],
  "executionClaim":false,
  "executionAuthorized":false
}
```
