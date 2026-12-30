# Tests

Four suites, no test framework required beyond Node 20+.

```bash
node tests/scoring.test.mjs     # pure scoring engine (node:test)
node tests/audit.mjs            # static checks: i18n, icons, wiring, assets
node tests/browser-smoke.mjs    # end-to-end flows in headless Chrome
node tests/interaction.mjs      # interaction + responsive layout QA
```

The browser suites use `puppeteer-core` with a local Chrome binary:

```bash
npm install puppeteer-core
# adjust executablePath at the top of the harness if Chrome lives elsewhere
```

`browser-smoke.mjs` and `interaction.mjs` start their own static server, so no other
process is needed. Screenshots are written to `tests/screenshots/` (safe to delete).

Expected results on this build:

| Suite | Checks |
| --- | --- |
| scoring | 25 pass |
| audit | 2230 static checks pass |
| browser smoke | 37 pass |
| interaction | 34 pass |
