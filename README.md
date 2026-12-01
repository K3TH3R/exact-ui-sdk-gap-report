# Exact gaps for a UI SDK port

Standalone reproductions of what a long-term port of the UI SDK component library ([vercel-labs/ui](https://github.com/vercel-labs/ui)) to [Expo Exact](https://github.com/expo/exact) needs from Exact. Each folder backs one upstream issue and runs on its own.

## Running one

Each repro needs [Bun](https://bun.sh) and a checkout of expo/exact that has run `bun scripts/exact.mjs setup` once:

```sh
EXACT=/path/to/exact repros/<nn>-<slug>/run.sh
```

It builds its cases with the checkout's web build, drives the runtime cases in Exact's own driven Chromium, and prints what it observed beside what was expected. It exits 1 while any defect shows and 0 once none does. Build output goes to `.build/` inside the folder and is removed at the end (`KEEP=1` keeps it). Repros 18 and 19 serve the built page with `host/web-js/render.mjs --serve` to the Playwright Chromium that setup installs in the checkout, which runs on the real clock.

All were written against Exact `468e246434597a322f6663bf6ff941d73b0b46e5`; each prints the commit it ran against. On 2026-12-01 every repro was run at that commit, 144 defects in all, and at `main` `810c9bc8a`, 143: there, 02's literal-prop branch is pruned (eee709cfe), and everything else printed the same results.

## The repros

| # | Gap | Result at `468e24643` |
| --- | --- | --- |
| [01](repros/01-per-row-tasks/) | Per-row tasks under a data `for` | 3 refusals (`type-child-resource`), control builds |
| [02](repros/02-inline-expansion-size/) | Inline expansion size | `fn` about 380 B per site, action about 85 B per caller, literal-false branch the same size as true (left out on `main`), `lower-fn-size` at 3^8 |
| [03](repros/03-slot-composition/) | Slot fills, library atom kinds and `data-*` words, answering action props | 4 refusals, control builds |
| [04](repros/04-event-records/) | Event records: source, prior handling, pointer facts, moved drags, `contextmenu` | 16 refusals, plus 4 runtime defects |
| [05](repros/05-aria-attributes/) | ARIA attributes Contract refuses | 11 refusals, control builds |
| [06](repros/06-absent-aria-values/) | Absent ARIA and field-hint values | 7 runtime defects |
| [07](repros/07-focus-dismissal-links/) | Focus, dismissal, exits and links | 9 runtime defects, 2 refusals |
| [08](repros/08-evaluation-and-traps/) | Child derive per read; silent and poisoning traps | 3 runtime defects |
| [09](repros/09-expansion-capture-bugs/) | Expansion bugs: name capture, inference with owner props | 3 refusals, 2 controls build |
| [10](repros/10-lists-scrollers-measurement/) | Virtualized lists, scrollers, measurement | 5 runtime defects (one WebKit-only), 1 refusal |
| [11](repros/11-standard-library/) | Standard library for component libraries | 17 refusals, control builds |
| [12](repros/12-text-fields-ime/) | Text fields and IME | 3 runtime defects, 1 refusal |
| [13](repros/13-css-properties/) | Styling | 11 refusals, 1 runtime defect, control builds |
| [14](repros/14-editor-atoms/) | Markdown editor atoms | 2 runtime defects (1 bug), 3 refusals |
| [15](repros/15-files-images-drag/) | Files, images, drag | 2 runtime defects, 3 refusals |
| [16](repros/16-test-driver/) | Driver | 4 runtime defects |
| [17](repros/17-keyboard-shortcuts/) | Keyboard shortcuts | 4 runtime defects |
| [18](repros/18-server-render/) | Rendering on the server | 7 runtime defects (1 refuses the page) |
| [19](repros/19-persisted-state/) | Persisted state | 3 runtime defects, 2 refusals |
| [20](repros/20-agent-tools/) | Agents | 1 runtime defect, 2 refusals |
| [21](repros/21-page-facts/) | Page facts | 1 runtime defect, 5 refusals |
