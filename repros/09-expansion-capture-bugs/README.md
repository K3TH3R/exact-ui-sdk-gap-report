# Contract: a bound action prop is captured by the component's own `let` of the same name, and fails to infer when its owner has props

A standalone reproduction for Expo Exact. It needs Bun and a checkout of https://github.com/expo/exact that has run `bun scripts/exact.mjs setup` once.

```sh
EXACT=/path/to/exact ./run.sh
```

Each case in `cases/` is a one-component app (`app.json` and `package.json` are written at build time). `run.sh` builds each case with the checkout's web build (`scripts/app-cli.mjs`, `web-build`), drives the runtime cases in Exact's own driven Chromium (`scripts/agent.mjs`), and prints what it observed beside what was expected. It exits 1 while any defect shows and 0 once none does. Build output goes to `.build/`, which is removed at the end (`KEEP=1` keeps it).

A `node_modules/` folder under `cases/` is part of the repro: a small local library package. Keep it when copying the repro.

Written against Exact `468e246434597a322f6663bf6ff941d73b0b46e5`; the first line of output says which commit it ran against.
