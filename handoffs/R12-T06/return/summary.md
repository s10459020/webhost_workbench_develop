# R12 / T06 return

Status: PARTIAL

Implemented and committed R12/T06 engineering integration on `handoff/whw-r12-t06`.

The result keeps legacy JSON/Base64 transfer semantics and adds explicit catalog negotiation for `transfers.chunkBatch`: 4-byte BE metadata length, 2,048-byte metadata cap, 131,072-byte raw cap, 65,536-byte candidate batch, and 8,192-byte durable parts. The client/workbench selects it only from a validated real catalog; uncertain mutation responses require status reconciliation and never trigger blind fallback/resend. Default readonly behavior and bounded recovery remain unchanged. The Windows mock-test path issue was fixed with `fileURLToPath`.

## Evidence outcome

- PASS — Node test suite: 59/59, including live dual mock HTTP, catalog/media negotiation, framing, oversize rejection, workbench selection, and no-fallback behavior. Full TAP is in `return/logs/node-new.tap`.
- PASS — contract and reproducible release-inventory checks: 10/10. Log: `return/logs/python-contract-release.txt`; package manifest: `return/logs/build-manifest.json`.
- PARTIAL — Python source inventory has 94 cases; 54 were observed by unittest, 9 passed, and 45 errored during setup because this Windows environment has no `php.exe`. Exact IDs are in `return/logs/python-full-summary.json`.
- NOT_RUN — PHP HTTP, interruption/recovery, real deployment, browser, and T06 cost trials. The required PHP runtime was unavailable; WSL had no usable distro.
- NOT_RUN — reuse of `/WHW/v02-binary-research-evidence.json`, `/WHW/v02-efficiency-evidence.json`, and `/WHW/t06-transfer-cost-evidence.json`. The Library/Page lookup returned no item with `content_failed`, so prototype reuse is not claimed.

The four-fixture × three-trial whole-workflow harness is `tests/t06_transfer_cost.mjs`. Its alternate fixtures are explicitly not historical evidence and were not used to substitute for the requested T06 measurements. Historical forward-byte/request values supplied in the request are retained as unverified references in `return/logs/t06-status.txt`.

## Exact source state

- Base: `0069946be278a380915a5d31f429f9bc80fb856b`
- Engineering commit: `5d868527ad77a117fb65725c56a72ddfa00a3263`
- Engineering tree: `a685fa5a395a187e7c00589bf452492c2ca70112`
- Final return-artifact commit is reported in the chat after `return/` is committed.

Changed engineering files: `README.md`, `adapters/php/api.php`, `app/client.mjs`, `core/transfer-workbench.mjs`, `development/mock/server.mjs`, `docs/R12-T06.md`, `docs/architecture.md`, `release/USAGE.md`, `spec/operations.json`, `spec/schemas.json`, `tests/dual_mock.test.mjs`, `tests/media.test.mjs`, `tests/real_transfer_workbench.mjs`, `tests/t06_transfer_cost.mjs`.

No release, production host, force push, secrets, unrestricted execution feature, or WHW Library governance change was made.
