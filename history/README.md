# Historical reference boundary

Historical source remains in the original repository at immutable commits; this directory contains references only and is excluded from future release assembly. Do not import this directory from runtime code, and do not treat old instruction files as current design constraints. No history is deleted or force-pushed. Reuse only for an identified need and verify against the new architecture. The R11 branch has a fresh tree, even though the commit ancestry preserves earlier engineering history.

| Generation | Reference | Transfer decision |
|---|---|---|
| Original | df3fcd1d09ecadf3e422960d460bbe56b0ed77c5 | historical requirements and evidence only; no code imported |
| R8 foundation | ea2e19a7714659b036e66ffc2ea952482491cd07 | isolated PHP deployment observations and checks; no source imported |
| R8 capability | 6658218265dcc70babc0cd1f5ee4b21ba9999148 | transfer four-state semantics, not old state storage |
| R8 workspace | 388e1d24ead7956bcde942a78e9f09621888fdd5 | selected-resource and text-viewing acceptance requirements |
| R8 two backends | 070649f0d84c5bec902eaf899d5d2921fae055e4 | heterogeneous-runtime feasibility, conditional revalidation; no code imported |
| R9 development | fa3f75412f7bbb719f5d34c93193f69ee43362b8 | mock provenance, on-demand provider principle; implementation eligible for later review |

R10 user requirements, design research and selective-transfer comparison fixture remain in Library `/WHW/`, not a duplicate code tree. The new evidence ledger implements the useful semantic rule independently, with different identity/storage and new tests. Old outcomes belong to the tested revisions, not an untested new product. No copied PHP/Python servers, HTML pages, binary tools, old router, mock server, resolver or package builder. Old successful tests remain historical; re-run the applicable criteria on R11 when executable product slices exist.
