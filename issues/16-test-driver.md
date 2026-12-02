# Driver: `tree --ax` drops orientation and numeric states, a fragment link leaves the driven page, `prefer safe-area` doesn't reach `exactViewport()`, and test requests can't carry a session

**Host:** Web (the driver and `scripts/agent-ax.mjs`)
**Exact commit:** `468e24643` (`scripts/agent-ax.mjs`, `scripts/agent-web.mjs` `prefer` and `host/web-js/facts.js` print the same results on `main` at `810c9bc8a`)
**Repro:** [repros/16-test-driver](../repros/16-test-driver/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

1. **`tree --ax` has no orientation state.** Chromium exposes `orientation: vertical` for a vertical slider, but `tree --ax` gives `states: {}` (`scripts/agent-ax.mjs:115`).
2. **`tree --ax` misses states that Chromium gives as numbers.** Chromium gives `busy` as the number `1`, and `agent-ax.mjs:115` counts a state only when it is `true` or `'true'`. So a busy feed reads `busy: false`.
3. **Following a fragment link (`href="#help"`) in the driven page loads another document.** The driver then fails with "the page has no agent adapter". The driven page's `document.baseURI` is `/.exact/gen/<hash>/`, not the page's URL, so `#help` resolves to `/.exact/gen/<hash>/#help`.

   The built `index.html` carries `<base href="/">`. So, by inference, a production page at a non-root route resolves `#help` to `/#help` and drops its route and query (read in code, not run).
4. **A web test's `prefer safe-area "47 0 34 0"` doesn't reach `exactViewport()`.** `scripts/agent-web.mjs` `prefer` sets `Emulation.setSafeAreaInsetsOverride` and waits a frame (lines 690–705), so CSS's `env(safe-area-inset-top)` computes `47px`. But `host/web-js/facts.js` answers `exactViewport()` again only on a window or visual-viewport `resize` and a keyboard, preference or fold change (lines 61–65), so a page reading `safeAreaTop` still reads 0. A device is unaffected, since a rotation that changes its safe areas also resizes the window.

Observed:

```
  Chromium's accessibility properties (CDP Accessibility.getPartialAXTree): {"vol":{"orientation":{"type":"token","value":"vertical"}},"feed":{"busy":{"type":"boolean","value":1}}}
DEFECT: tree --ax states for a vertical slider (aria-orientation="vertical")
  expected: "vertical"
  actual:   null
DEFECT: tree --ax busy state for a feed with aria-busy=true (Chromium gives busy as the number 1)
  expected: true
  actual:   false

  before following link href="#help": {"href":"/?agent=1&see","base":"/.exact/gen/811216146d3b2b952b0fff9bd3b39f9f/","resolved":"/.exact/gen/811216146d3b2b952b0fff9bd3b39f9f/#help"}
DEFECT: after a tap on the fragment link, the driver still drives the page and it is at #help
  expected: {"ok":true,"hash":"#help"}
  actual:   {"ok":false,"error":"Error: the page has no agent adapter: open a development build with ?agent=1"}

  after the test step prefer safe-area "47 0 34 0" and clock +100: env(safe-area-inset-top) computes 47px; exactViewport() insets read "0 0 0 0"
DEFECT: exactViewport()'s safe areas follow prefer safe-area
  expected: "47 0 34 0"
  actual:   "0 0 0 0"

4 defect(s) shown
```

### Smallest app that shows it

```text
component Repro
  view
    column
      text "40" role="slider" aria-label="Volume" aria-orientation="vertical" aria-valuenow=40 aria-valuemin=0 aria-valuemax=100 tabindex=0
      column role="feed" aria-label="Events" aria-busy=true
        column role="article" aria-label="One"
          text "One"
      link href="#help"
        text "Help"
      text "Help section" id="help"
```

### Expected

1. `tree --ax` reports `orientation` for the roles that carry it: slider, separator, toolbar, radiogroup, scrollbar, tablist and listbox.
2. `tree --ax` counts a state whose CDP value is a truthy number, as it does `true`.
3. A fragment link scrolls within the current page and keeps its route and query.
4. `prefer safe-area` makes `exactViewport()` answer the new insets, for example by sending the facts' `resize` path once the override is set, or the docs say it sets only CSS's `env()`.

### Why it matters for a UI SDK port

A port of the UI SDK component library checks every component's accessibility tree through Exact's driver:

- Its checks read `aria-orientation` from the DOM, and a busy feed's state from Chrome's own tree, because `tree --ax` doesn't carry them.
- They can't follow a toolbar's or HoverCard's link and read the hash, so they block the link's click and read its `href` instead.
- The viewport helper's safe-area check sets the insets through the DevTools protocol and fires a `resize` itself, rather than in a web test.

These test gaps were found on the way, with no repro:

- **Spring clock.** The web host's spring animations take their start time from `performance.now()`, not from the document timeline (read in code, not run: `host/web/motion-glue.js:780,794`). Under Playwright's fake clock, which fakes `performance.now()` but not the timeline, a spring stays part of the way.
- **`verify`'s large-text pass skips a screen whose app `alertdialog` is open.** It treats the web's modal `alertdialog` as a system confirmation (read in code, not run: `scripts/verify.mjs:470–479`).
- **Exact has no cookie or other header on a test `request`.** A test `request` step can carry `Authorization: Bearer` through `as`, but not a cookie or other headers (`docs/contract-grammar.md`, `request`). A test can't reach an endpoint that needs a session cookie.
- **Exact has no credentials setting on a Rust request.** A Rust data source's `Request` has none (`runner/src/request.rs:95–140`), so it can't keep a cookie session in a test.
