# Exact gaps for a UI SDK port

Standalone reproductions of what a long-term port of the UI SDK component library ([vercel-labs/ui](https://github.com/vercel-labs/ui)) to [Expo Exact](https://github.com/expo/exact) needs from Exact, with a write-up for each in [`issues/`](issues/).

These write-ups were filed in expo/exact on 2026-12-02 per [expo/exact#2698](https://github.com/expo/exact/issues/2698).

## Running one

Each repro needs [Bun](https://bun.sh) and a checkout of expo/exact that has run `bun scripts/exact.mjs setup` once:

```sh
EXACT=/path/to/exact repros/<nn>-<slug>/run.sh
```

Give `EXACT` as an absolute path. A repro builds its cases with the checkout's web build, drives the runtime cases in Exact's own driven Chromium, and prints what it observed beside what was expected. A defect repro exits 1 while any defect shows and 0 once none does. `22-design-requests` prints each current behaviour beside the requested one, labelled "design request", and exits 0: these are things Exact does on purpose. Build output goes to `.build/` inside the folder and is removed at the end (`KEEP=1` keeps it). Repros 18 and 19 serve the built page with `host/web-js/render.mjs --serve` to the Playwright Chromium that setup installs in the checkout, which runs on the real clock.

All were written against Exact `468e246434597a322f6663bf6ff941d73b0b46e5`; each prints the commit it ran against. On 2026-12-02 every repro was run at that commit and at `main` `810c9bc8a`:

- **Defects:** 124 at `468e24643` across 19 write-ups, and 123 at `main`, where 02's literal-prop branch is pruned (eee709cfe). Everything else printed the same results.
- **Design requests:** 4, in write-up 22; its repro shows 3 of them as 6 results beside the requested behaviour.
- **Cases removed in this revision:** 14. Each showed only that a build refuses a name we made up for an API Exact doesn't have; those requests are now written in prose in their write-ups.

## The write-ups and their repros

**Overview**

| # | Write-up | Repro | Filed |
| --- | --- | --- | --- |
| 00 | [UI SDK on Exact: support gaps](issues/00-umbrella-ui-sdk-support-gaps.md) | — | [expo/exact#2698](https://github.com/expo/exact/issues/2698) |

**Defects and limits**, ranked by how much they block a full port

| # | Write-up | Result at `468e24643` | Filed |
| --- | --- | --- | --- |
| [01](repros/01-per-row-tasks/) | [Per-row tasks under a data `for`](issues/01-per-row-tasks.md) | 3 defects: 3 refusals (`type-child-resource`), control builds | [expo/exact#2776](https://github.com/expo/exact/issues/2776) |
| [03](repros/03-slot-composition/) | [Slot fills, library atom kinds and `data-*` words, answering action props](issues/03-slot-composition.md) | 4 defects: 4 refusals, control builds | [expo/exact#2777](https://github.com/expo/exact/issues/2777) |
| [04](repros/04-event-records/) | [Event records: source, prior handling, pointer facts, moved drags, `contextmenu`](issues/04-event-records.md) | 17 defects: 13 refusals, 4 runtime | [expo/exact#2778](https://github.com/expo/exact/issues/2778) |
| [05](repros/05-aria-attributes/) | [ARIA attributes Contract refuses](issues/05-aria-attributes.md) | 11 defects: 11 refusals, control builds | [expo/exact#2779](https://github.com/expo/exact/issues/2779) |
| [06](repros/06-absent-aria-values/) | [Absent ARIA and field-hint values](issues/06-absent-aria-values.md) | 7 defects: 7 runtime | [expo/exact#2780](https://github.com/expo/exact/issues/2780) |
| [07](repros/07-focus-dismissal-links/) | [Focus, dismissal, exits and links](issues/07-focus-dismissal-links.md) | 9 defects: 8 runtime, 1 refusal | [expo/exact#2782](https://github.com/expo/exact/issues/2782) |
| [08](repros/08-evaluation-and-traps/) | [Child derive per read; silent and poisoning traps](issues/08-evaluation-and-traps.md) | 3 defects: 3 runtime | [expo/exact#2783](https://github.com/expo/exact/issues/2783) |
| [09](repros/09-expansion-capture-bugs/) | [Expansion bugs: name capture, inference with owner props](issues/09-expansion-capture-bugs.md) | 3 defects: 3 refusals, 2 controls build | [expo/exact#2784](https://github.com/expo/exact/issues/2784) |
| [10](repros/10-lists-scrollers-measurement/) | [Virtualized lists, scrollers, measurement](issues/10-lists-scrollers-measurement.md) | 6 defects: 5 runtime (one WebKit-only), 1 refusal | [expo/exact#2785](https://github.com/expo/exact/issues/2785) |
| [11](repros/11-standard-library/) | [Standard library for component libraries](issues/11-standard-library.md) | 17 defects: 17 refusals, control builds | [expo/exact#2786](https://github.com/expo/exact/issues/2786) |
| [12](repros/12-text-fields-ime/) | [Text fields and IME](issues/12-text-fields-ime.md) | 4 defects: 3 runtime, 1 refusal | [expo/exact#2787](https://github.com/expo/exact/issues/2787) |
| [13](repros/13-css-properties/) | [Styling](issues/13-css-properties.md) | 12 defects: 11 refusals, 1 runtime, control builds | [expo/exact#2788](https://github.com/expo/exact/issues/2788) |
| [14](repros/14-editor-atoms/) | [Markdown editor atoms](issues/14-editor-atoms.md) | 4 defects: 2 runtime (1 bug), 2 refusals | [expo/exact#2789](https://github.com/expo/exact/issues/2789) |
| [15](repros/15-files-images-drag/) | [Files, images, drag](issues/15-files-images-drag.md) | 5 defects: 2 runtime, 3 refusals | [expo/exact#2790](https://github.com/expo/exact/issues/2790) |
| [16](repros/16-test-driver/) | [Driver](issues/16-test-driver.md) | 4 defects: 4 runtime | [expo/exact#2781](https://github.com/expo/exact/issues/2781) |
| 17 | [Keyboard shortcuts](issues/17-keyboard-shortcuts.md) | moved to 22 | see 22 ([expo/exact#2773](https://github.com/expo/exact/issues/2773)) |
| [18](repros/18-server-render/) | [Rendering on the server](issues/18-server-render.md) | 6 defects: 6 runtime (1 refuses the page) | [expo/exact#2791](https://github.com/expo/exact/issues/2791) |
| [19](repros/19-persisted-state/) | [Persisted state](issues/19-persisted-state.md) | 3 defects: 3 runtime | [expo/exact#2792](https://github.com/expo/exact/issues/2792) |
| [20](repros/20-agent-tools/) | [Agents](issues/20-agent-tools.md) | 1 defect: 1 runtime | [expo/exact#2793](https://github.com/expo/exact/issues/2793) |
| [21](repros/21-page-facts/) | [Page facts](issues/21-page-facts.md) | 1 defect: 1 runtime | [expo/exact#2794](https://github.com/expo/exact/issues/2794) |

**A comment for expo/exact#1110**

| # | Write-up | Result at `468e24643` | Filed |
| --- | --- | --- | --- |
| [02](repros/02-inline-expansion-size/) | [Inline expansion size](issues/02-inline-expansion-size.md) | 4 defects: `fn` about 380 B per site, action about 85 B per caller, literal-false branch the same size as true (left out on `main`), `lower-fn-size` at 3^8 | [expo/exact#1110 (comment)](https://github.com/expo/exact/issues/1110#issuecomment-7347998808) |

**Design requests**

| # | Write-up | Result at `468e24643` | Filed |
| --- | --- | --- | --- |
| [22](repros/22-design-requests/) | [Design requests from a UI SDK port](issues/22-design-requests.md) | 4 design requests: a layer over a modal, shortcut rules, cookies in the request render, generated tools; 6 results shown, exits 0 | [expo/exact#2772](https://github.com/expo/exact/issues/2772), [expo/exact#2773](https://github.com/expo/exact/issues/2773), [expo/exact#2774](https://github.com/expo/exact/issues/2774), [expo/exact#2775](https://github.com/expo/exact/issues/2775) |
