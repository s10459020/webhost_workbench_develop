# ACTIVE — WHW-R13-NATIVE-B01-C01
Branch: handoff/whw-r13-native-b01-c01
Fixed request and evidence commit: 0d051e75f7ced6aba3852a7a75d2f0512df22bc1
Read REQUEST.md at fixed commit, current INDEX.json, and inherited B01 architecture/request. Publish START_ACK with runtime availability and unique attempt, read back, then continue C01–C03 with stage source and reproducible evidence. Engineering status and actual runtime acceptance are separate. No reset, merge, production deployment, Pages or visibility change. Preserve original B01 and Preview branches.

## WHW handoff contract — SG HC v1.0 adaptation
Source: s10459020/spatial_geometry, livescan-r9-benchmark, fixed 7d64e40292c68dce2277453908cd7768825a2bb7, handoffs/ACTIVE.md. Applies to the existing delivery, not a new request/attempt. Read repository AGENTS.md before work.
HC-01: Explicit repository, branch, delivery/request commit and unique attempt; ACTIVE routes, INDEX owns engineering state, fixed REQUEST owns scope, RETURN/stage evidence owns results. No default main.
HC-02 (stage 1): Confirm workspace and available runtime/toolchain; publish START_ACK and INDEX on this branch before substantial work, with exact delivery/request/attempt, timestamp/time zone or unknown, workspace containment check (redact sensitive path components), toolchain availability, evidence routing. Read back at published ref. Then start stage 2 without waiting for ChatGPT.
HC-03 (stage 2): Execute C01–C03 autonomously; publish immutable stage source commits and compact reproducible evidence, update INDEX and ACTIVE routing, read back affected files on published ref. Report actual NOT_RUN/blocked; no fabricated PASS. Do not stop independent stages due to local blockers.
HC-04: Resolve stale ACTIVE against matching latest INDEX, fixed request/attempt and visible evidence; conflicting identity requires reconciliation, no overwrite/re-dispatch.
HC-05: ChatGPT checks at continuation and substantive work milestones; no background polling/waiting promise.
HC-06: After actual readback and decision, ChatGPT writes research_readback and research_acceptance in INDEX (stage/commit/scope/evidence/limits/next action); these are research-owned. Codex preserves them on subsequent same-attempt writes. Neither changes execution_state solely due to research receipt. Both sides read back own writes; peer consumption separate.
HC-07: Refresh latest blob before writes; reconcile conflicts. If access/write fails, record repo/ref/path/error and last valid state; continue independent work.
HC-08: No duplicate dispatch or overwritten fixed request/results. No new work identity without actual need. Keep raw/private artifacts within the WHW workspace; no Desktop or external task outputs, per AGENTS.md. Existing B01-C01 C01–C03 scope and independent Runtime acceptance unchanged.
