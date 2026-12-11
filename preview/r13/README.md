# WHW R13 Preview 01

This directory is the isolated P01 Preview product. It is intentionally separate from the existing product and R12 handoffs.

## Run locally

From the repository root:

```text
node preview/r13/build.mjs
python -m http.server 4173 --directory preview/r13/dist
```

Open `http://127.0.0.1:4173/`. The application is static and uses relative assets, so the same `dist/` directory can be served below a repository path. The build writes a deterministic `manifest.json` with source asset hashes and a build identity.

## Product boundary

- Native Preview uses only two clearly labelled synthetic environments. It never opens a host connection.
- Standalone reads selected local files in the browser, compares original-byte SHA-256 values and exports metadata/results. It does not upload or rewrite local files.
- No external API, telemetry, secret, arbitrary URL, SQL or command execution is present.
- Plans and receipts are local metadata. Lost mutation responses require reconciliation before recovery; the Preview never blindly resends.
- Import validates schema/version/identity and never restores authorization, connection or execution.

## Pages safety

The repository is private. This handoff does not change repository visibility, existing Pages, deployment source or permissions. The deployable `dist/` is retained for an explicitly authorized independent Preview path, but publication is blocked until the account can verify Pages eligibility, existing site/deployment scope and that a separate path will not overwrite an existing site. The published artifact contains only safe synthetic data and device-only application code; it does not include this repository's research or configuration files.
