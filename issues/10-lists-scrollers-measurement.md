# Virtualized lists and scrollers: options exposed as generic, a focused last row left below the port, `scrollIntoView` needs a literal id, `scrollMetrics` answers only textareas, `scrollBy` can't scroll the document, and a WebKit ResizeObserver loop error

**Host:** Web
**Exact commit:** `468e24643`. On `main` at `810c9bc8a`, `host/web-js/list.js` has changed (64b417f22 keeps surviving rows still with role-keyed spacers, 99a8a8ee6 recalls departed rows' heights), and every Chromium case printed the same output there.
**Repro:** [repros/10-lists-scrollers-measurement](../repros/10-lists-scrollers-measurement/) — run `EXACT=/path/to/exact ./run.sh`. The last case also needs Playwright's WebKit in the Exact checkout (`bunx playwright install webkit`) and is skipped without it.

### What happened

1. **A virtualized `role="listbox"` list exposes its options as `generic`.** `host/web-js/list.js:665` wraps every row in an element with `role="listitem"`, and writes `aria-posinset` and `aria-setsize` on that wrapper (`list.js:645`). A `listitem` is not a valid child of a `listbox`, so Chromium drops the wrapper's semantics and the authored `role="option"` under it. Assistive technology finds a listbox with no options.
2. **`scrollIntoView` on a virtualized list needs a literal `id`** (`type-scroll-into-view`, `contract/types/src/checks.rs:672–676`). A component that renders a list whose `id` its caller passes can't scroll it.
3. **Focusing a kept last row leaves it short of the end.** The rows lay out shorter than `estimated-item-height`. With 1,000 rows, `keep-mounted=[kept]` and `focus("row-1000")`, the list stops at `scrollTop` 38,952 of 39,017, with the focused row 65 px below the port. It was the same after `clock +1000`.
4. **`scrollMetrics(id)` answers `none` for any scroller but a `textarea` or a Markdown editor** (`host/web/geometry-glue.js:257–258`). The DOM reports `950/100` for the same element.
5. **WebKit raises an uncaught ResizeObserver loop error** when a `resize=` action mounts a box with a `resize=` of its own. In Playwright's WebKit 27.2 it appears as `pageerror: ResizeObserver loop completed with undelivered notifications.`; Chromium raises nothing. Browsers report this as an error event rather than an exception. It still fails any check that treats page errors as failures, and the host's own observer callback could avoid triggering it.
6. **`scrollBy` can't scroll the document.** It takes a scroll container's `id` (`docs/contract-grammar.md:3588`), and on a page the document scrolls no element is that container: `scrollBy("page", 0, 200)` on the root column leaves `scrollTop` at 0. A drag near the edge of a page that scrolls as the document can't scroll it.

Observed:

```
  the host's wrapper around each authored option: {"role":"listitem","posinset":"2","setsize":"5"}
DEFECT: the roles Chromium exposes for the five role="option" rows of a virtualized role="listbox" list
  expected: ["option","option","option","option","option"]
  actual:   ["generic","generic","generic","generic","generic"]

REFUSED: scrollIntoView on a virtualized list whose id is a prop of the component
  ./app.contract:9:20 [type-scroll-into-view] the list is named by its literal `id`: `scrollIntoView("element-id", block="start", inline="nearest", behavior="auto")`, or a virtualized list's row by key: `scrollIntoView("list-id", key, …, row=outerKey)`

  after keeping and focusing row-1000 of 1,000 rows (estimated 40px, laid out shorter): {"scrollTop":38952,"max":39017,"rowBottomBelowPort":65,"focused":"row-1000"}
DEFECT: the focused last row is inside the list's port (its bottom no lower than the port's)
  expected: true
  actual:   false

DEFECT: scrollMetrics("sc") on a plain scroll container (the DOM has scrollHeight/clientHeight)
  expected: "950/100"
  actual:   "none"

  a resize= action that mounts a box with resize= of its own; Chromium page errors: []
  WebKit 27.2: "Outer\ninner 1264"
DEFECT: page errors in WebKit (Playwright) for the same page
  expected: []
  actual:   ["pageerror: ResizeObserver loop completed with undelivered notifications."]

  scrollBy("page", 0, 200) on the root column of a page the document scrolls: document scrollTop 0, the column's own 0
DEFECT: the page scrolls by 200 (scrollBy takes a scroller id, and no id names the document)
  expected: 200
  actual:   0

6 defect(s) shown
```

### Smallest app that shows it (case 1)

```text
component Repro
  state picked = "o2"
  view
    list virtualized=true role="listbox" aria-label="Options" height=200 estimated-item-height=24
      for o in ["o1", "o2", "o3", "o4", "o5"] key=o
        text o id=o role="option" aria-selected=(o == picked)
```

### Expected

1. In a list whose authored role is `listbox`, `grid`, `tree` or `menu`, the row wrapper is `role="none"` or `presentation` and carries no position attributes. The position attributes go on the authored row, where `aria-posinset` and `aria-setsize` belong; see the issue asking Contract to carry those attributes.
2. A virtualized list's `scrollIntoView` takes an `id` from a prop, resolved at the use site as other literals are.
3. The focused kept row ends inside the port.
4. `scrollMetrics(id)` measures any scroll container.
5. No page error in WebKit.
6. `scrollBy` with no `id`, or a reserved one, scrolls the document, as `window.scrollBy` does.

### Why it matters for a UI SDK port

In a port of the UI SDK component library:

- VirtualizedListbox and the long-list forms of Combobox and Select are unusable with a screen reader (case 1).
- A caller-rendered virtualized list, which is upstream's pattern, can't be scrolled by the component that handles its keys (case 2).
- VirtualizedListbox sizes its estimate from a hidden sample so that options are never shorter than the estimate (case 3). Options whose labels wrap remain exposed to it.
- ScrollArea infers its scroller's extents from `scroll` and `resize` events, so viewport padding or overflowing content misplaces its thumb (case 4).
- ImageCropper and Carousel signal "measured" through a 1 px image's `load` or an `intersect=` instead of a mounted box's `resize`, to avoid the WebKit error (case 5).
- The auto-scroll helper scrolls only the scrollers an app names, so a drag near the top or bottom of a page that scrolls as the document doesn't scroll it, where upstream falls back to the window (case 6).

A related request for what Exact has no form of, with no repro: Exact has no curve, such as a spring or a duration, for a scroll the app asks for, and no way for a press to catch one mid-flight. `scrollBy` and `scrollTop=` follow `scroll-behavior` only (`docs/contract-grammar.md:3588`), so Carousel glides by the browser's smooth scroll where upstream springs.
