# Persisted state: the initial value kept at mount, one key for every app on an origin, two tabs that write at once, and a cookie or a named key

A standalone reproduction for Expo Exact. It needs Bun and a checkout of https://github.com/expo/exact that has run `bun scripts/exact.mjs setup` once (which installs the Playwright Chromium this repro uses).

```sh
EXACT=/path/to/exact ./run.sh
```

Each case in `cases/` is a one-component app (`app.json` and `package.json` are written at build time). `run.sh` builds each case with the checkout's web build (`scripts/app-cli.mjs`, `web-build`), serves the runtime case with `host/web-js/render.mjs --serve` to the checkout's Playwright Chromium on the real clock, and prints what it observed beside what was expected. It exits 1 while any defect shows and 0 once none does. Build output goes to `.build/`, which is removed at the end (`KEEP=1` keeps it).

Written against Exact `468e246434597a322f6663bf6ff941d73b0b46e5`; the first line of output says which commit it ran against.
