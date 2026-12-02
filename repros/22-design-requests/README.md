# Design requests: a layer over a modal, shortcut rules, cookies in the request render

A standalone reproduction for Expo Exact. It needs Bun and a checkout of https://github.com/expo/exact that has run `bun scripts/exact.mjs setup` once.

```sh
EXACT=/path/to/exact ./run.sh
```

These cases show things Exact does on purpose. Each is printed as a "design request": the current behaviour beside the behaviour a port of the vercel-labs/ui component library asks for. None is a defect, and `run.sh` exits 0 once it has shown them all.

Each case in `cases/` is a one-component app (`app.json` and `package.json` are written at build time). `run.sh` builds each case with the checkout's web build (`scripts/app-cli.mjs`, `web-build`), drives the runtime cases in Exact's own driven Chromium (`scripts/agent.mjs`), sends real key and mouse events through the DevTools protocol (`Input.dispatchKeyEvent`, `Input.dispatchMouseEvent`), and asks `host/web-js/render.mjs` `sitePages` which request headers it hands a `render=request` page. Build output goes to `.build/`, which is removed at the end (`KEEP=1` keeps it).

| Case | Design request |
| --- | --- |
| `over-modal` | 1. A layer that stays usable over a modal `dialog` |
| `shortcut-field-rule`, `shortcut-layers`, `shortcut-physical-key`, `shortcut-repeat` | 2. `aria-keyshortcuts` rules modelled on upstream's shortcut manager |
| `request-cookie` | 3. Cookies in the per-request server render |

The fourth request, generated tools for a page's controls, has no runnable form.

Written against Exact `468e246434597a322f6663bf6ff941d73b0b46e5`; the first line of output says which commit it ran against.
