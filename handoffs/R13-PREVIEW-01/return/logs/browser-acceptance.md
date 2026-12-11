# WHW R13 Preview browser acceptance

- Build served with `python -m http.server 4173 --directory preview/r13/dist`.
- URL: `http://127.0.0.1:4173/`.
- Browser: ChatGPT in-app browser, DOM/Playwright controls.
- Viewports: 390x844 and 1280x900. Both reported `scrollWidth == clientWidth`; no horizontal overflow.
- Native Alpha: synthetic identity, complete listing, preview of `config.json`, Web and Data table service views, selective compare/plan, fixed target identity and execution boundary.
- Native Beta: partial listing, limited/unknown capabilities, and explicit no-absence proof.
- Recovery: simulated lost response showed unknown outcome; reconcile showed current digest match and no resend.
- Work continuity: plan metadata survived reload and remained marked pending confirmation.
- Growth: DEM/OP/AD/TS/RL/CS synthetic fixture flow; simulated publish/reverify stayed synthetic and did not change a product or endpoint.
- Standalone: switched to Device-only mode; selected `preview/r13/fixtures.json` and `preview/r13/README.md` through the real browser file chooser. The UI reported `bytes read locally`, showed a read-only comparison (`TARGET_ONLY`/`REMOTE_ABSENCE_KNOWN`), previewed the selected file, and exported `whw-r13-local-comparison.json` to the browser download directory.
- Theme: light/dark switch exercised. Keyboard: Enter activated the Explore navigation control.
- Console: `tab.dev.logs({levels:['error','warn']})` returned `[]` after the rebuilt preview reload.
- Network instrumentation: NOT_RUN; the available browser surface did not expose a network-log inspector. Static source/build checks found no fetch, XMLHttpRequest, WebSocket, external asset, or arbitrary code execution entry point.
- Screenshot capture: NOT_RUN; both supported screenshot calls returned `Unable to capture screenshot` in this browser session. No screenshot is claimed as evidence.
