# WHW R13 Preview independent Chromium replay

- Build served with `python -m http.server 4173 --directory preview/r13/dist`.
- URL: `http://127.0.0.1:4173/`; final build identity: `7413c0579b35b31c6183247ca92ebdde379407f2f0c9c5f9c1cb05091f2715f7`.
- Browser: ChatGPT in-app browser, DOM/Playwright controls.
- Replay result: **6/6 PASS** for the requested functional replay set.
  1. F01 Native plan → simulated unknown response → reload → Work continuity; unknown obligation remained through mode switch, Beta environment switch, refresh and return to Alpha.
  2. F02 export `whw.r13.work` → same-scope import accepted; cross-environment identity mismatch rejected and original work remained. Imported redacted work showed no authorization and no execution without original content.
  3. F03 recovery action created a new `recovery` plan; after reload/redacted metadata, execution was visibly disabled because original content was absent. No historical receipt overwrite or blind resend.
  4. F05 Standalone real file chooser read bytes, previewed content, accepted a memory-only text draft, compared same-name different-content files and exported a selected local change plan.
  5. F06 dedicated synthetic Web/Data table work displayed source boundaries and simulated per-target partial/unknown results.
  6. F07 Growth displayed DEM/OP/AD/TS/RL/EV/CS; publish exposed EV pass before RL/CS use, then invalidation blocked the known consumer.
- Native: Alpha complete listing and Beta partial/limited listing were exercised; no-absence proof remained explicit. Web and Data table showed synthetic-only source and no URL/SQL/command execution.
- Standalone: `preview/r13/fixtures.json` and `preview/r13/README.md` were read through the real browser file chooser; the UI reported bytes read locally and partial selection. A same-name fixture at `preview/r13/tests/data/fixtures.json` verified different bytes are not collapsed; it is test-only and is not copied to dist.
- Local editing boundary: text preview accepted a draft in browser memory and stated it did not rewrite the original. Local plan export was `whw-r13-local-plan.json` and marked non-executable.
- Viewports: 390x844 and 1280x900. Both reported `scrollWidth == clientWidth`; no horizontal overflow. Keyboard Enter activated Explore navigation.
- Reload/continuity: final rebuilt preview reload succeeded; Work badge and synthetic identity rendered without errors.
- Console: `tab.dev.logs({levels:['error','warn']})` returned `[]` after final rebuild reload.
- Network instrumentation: NOT_RUN; available browser surface did not expose a network-log inspector. Static source/build checks found no fetch, XMLHttpRequest, WebSocket, external asset, arbitrary URL/SQL/command or eval entry point.
- Screenshot capture: NOT_RUN; supported screenshot calls returned `Unable to capture screenshot`. No screenshot is claimed as evidence.
