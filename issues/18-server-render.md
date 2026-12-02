# Web: a `selectionchange=` handler stops a page rendering on the server, a `portal` rebuilds it, the takeover writes `tabindex="0"` on every cell, and the request render drops the colour-scheme hint and kept state

**Host:** Web (`render=request` and `render=cached` routes)
**Exact commit:** `468e24643` (the same results on `main` at `810c9bc8a`)
**Repro:** [repros/18-server-render](../repros/18-server-render/) — run `EXACT=/path/to/exact ./run.sh`. It renders with `host/web-js/render.mjs` and serves the page to the checkout's Playwright Chromium on the real clock.

Cookies in the per-request server render are design request 3 in [22-design-requests.md](22-design-requests.md).

### What happened

A component library's controls should sit on a route Exact renders on the server, and a page of them is taken over in place when the app starts. Five things go wrong:

1. **Bug: a page holding an element with `selectionchange=` can't be rendered on the server at all.** `pageServer` refuses the whole page with `ReferenceError: HTMLTextAreaElement is not defined`, on `render=request` and `render=cached` alike, for one plain `input`. `host/web-js/events.js:530` `onSelectionChange` calls `sourceField` (`host/web/navigation/controls.js:25`), which evaluates `el instanceof HTMLTextAreaElement` on the server. `host/web-js/portal.js:91` already returns early while `globalThis.__exactRender` is set.
2. **A `portal` makes the takeover build the page again.** `portal.js:92` throws a `Mismatch` while adopting ("a rendered page with a `portal` is built afresh"), and `host/web-js/mount.js:612` abandons the adoption. Every element is replaced, and a field focused before the app ran loses focus to the body.
3. **The takeover writes the default `tabindex="0"` before an element's bound `tabindex`.** `host/web-js/src/emit.rs:979–993` adds `tabindex="0"` to an element with a `press` or `key` handler unless a literal `tabindex` is authored. On a grid whose cells bind `-1`, every cell holds `0` for a moment in the takeover's task, so a MutationObserver sees several tab stops.
4. **A first visit renders the light scheme for a dark browser.** The page asks for `Sec-CH-Prefers-Color-Scheme` with `Accept-CH` alone (`host/web-js/render.mjs:569`). Without `Critical-CH` a browser's first navigation carries no hint, so `exactViewport().prefersColorScheme` renders `light`. Even a `critical-ch` the render set would be dropped: `sitePages` keeps only `acceptCH` of the render's headers (`render.mjs:686`, which the repro prints), and `host/web/serve.mjs:1001` writes only that (read in code, not run).
5. **A persisted state shows its initial value on a rendered route until the reader presses something.** The server has no `localStorage`, so it renders the initializer. A route with no `activate=` starts its app only at the reader's first press or key (`data-activate="interaction"`). `host/web-js/capture.js` starts it sooner when an `exact.secret.` key is kept, but not for a kept `exact.state.` one (read in code, not run). In the repro a press chose `dark` and the page was loaded again: it still read `Tone: default` 1.5 s after load, where the same page on a `render=client` route read `Tone: dark`.

Observed:

```
  a render=request page holding one input with a selectionchange= handler, rendered by host/web-js/render.mjs pageServer: "boot refused while building the view: ReferenceError: HTMLTextAreaElement is not defined"
DEFECT: the server renders a render=request page that holds a selectionchange= handler
  expected: 200
  actual:   "boot refused while building the view: ReferenceError: HTMLTextAreaElement is not defined"

  a render=cached page holding one input with a selectionchange= handler, rendered by host/web-js/render.mjs pageServer: "boot refused while building the view: ReferenceError: HTMLTextAreaElement is not defined"
DEFECT: the server renders a render=cached page that holds a selectionchange= handler
  expected: 200
  actual:   "boot refused while building the view: ReferenceError: HTMLTextAreaElement is not defined"

  takeover: the page render.mjs --serve sent, in Playwright's Chromium, started at DOMContentLoaded (?agent=1), a field focused before the app ran, after the app took it over: {"focused":"name","rebuilt":[],"tabStopsHeldInTakeover":{"seat-1":"0 then -1","seat-2":"0 then -1","seat-3":"0 then -1"},"booted":true,"errors":[]}
DEFECT: a grid cell bound to tabindex -1 never holds tabindex 0 while the app takes the page over
  expected: {}
  actual:   {"seat-1":"0 then -1","seat-2":"0 then -1","seat-3":"0 then -1"}

  takeover-portal: the page render.mjs --serve sent, in Playwright's Chromium, started at DOMContentLoaded (?agent=1), a field focused before the app ran, after the app took it over: {"focused":"body","rebuilt":["name","seat-0","seat-1","seat-2","seat-3"],"tabStopsHeldInTakeover":{"seat-1":"0 then -1","seat-2":"0 then -1","seat-3":"0 then -1"},"booted":true,"errors":[]}
DEFECT: with a portal on the page: the server's elements are kept and the field keeps the focus taken before the app ran
  expected: {"focused":"name","rebuilt":[]}
  actual:   {"focused":"body","rebuilt":["name","seat-0","seat-1","seat-2","seat-3"]}

  a render=request page that reads exactViewport().prefersColorScheme: accept-ch "Sec-CH-Viewport-Width, Sec-CH-Viewport-Height, Sec-CH-Prefers-Color-Scheme, Sec-CH-Prefers-Reduced-Motion, Sec-CH-Prefers-Reduced-Transparency", critical-ch null; sitePages keeps ["status","cacheControl","vary","acceptCH","retryAfter"]; the first visit, with no hint, renders "scheme light"
DEFECT: the page asks for the colour-scheme hint with Critical-CH, so a first visit is retried with it
  expected: true
  actual:   false
  a plain Node server's first navigation from a fresh Chromium profile, the hint each request carried: {"Accept-CH alone":[null],"Accept-CH and Critical-CH":[null,"light"]} (Critical-CH makes the browser ask again with the hint)

  a render=request page showing state tone = "default" persist, after a press chose dark and the page was loaded again: {"stored":"{\"exact.state.@…/tone\":\"\\\"dark\\\"\"}","activate":"interaction","firstPaint":"Tone: default","after1500msNoInput":"Tone: default"}
DEFECT: on the server-rendered route: [the first paint, the page 1.5 s after load with no input] (the kept value)
  expected: ["Tone: dark","Tone: dark"]
  actual:   ["Tone: default","Tone: default"]

  a render=client page showing state tone = "default" persist, after a press chose dark and the page was loaded again: {"stored":"{\"exact.state.@…/tone\":\"\\\"dark\\\"\"}","activate":null,"firstPaint":null,"after1500msNoInput":"Tone: dark"}

6 defect(s) shown
```

The takeover cases open the page with `?agent=1`, which starts the app at `DOMContentLoaded` rather than at the reader's first press. The headless Chromium sent `light` under Playwright's dark colour scheme, so the repro shows that `Critical-CH` makes the browser retry with the hint, not the value a dark browser sends.

### Smallest app that shows it (case 1)

```text
routes nav
  home "/" render=request

component Repro
  state caret = 0
  action moved(e: InputEvent)
    caret = e.selectionStart
  view
    input id="city" aria-label="City" value="Paris" selectionchange=moved
```

### Expected

1. A page with a `selectionchange=` handler renders on the server, the handler attached in the browser.
2. A page with a `portal` is taken over in place, keeping its elements and focus.
3. The takeover writes an element's bound `tabindex` without first writing the default.
4. A page that reads the colour-scheme hint answers with `Critical-CH: Sec-CH-Prefers-Color-Scheme` beside `Accept-CH`, and `sitePages` and `serve.mjs` carry it.
5. A returning reader's page shows a persisted state's kept value without waiting for a press, and from the first paint where it can, for example with a head script that writes kept values into the markup, as `host/web/scheme.js` does for the kept scheme.

### Why it matters for a UI SDK port

A port of the UI SDK component library checks every component on server-rendered routes. Every other component is taken over in place, keeping fields edited and focused before the app ran. But:

- The one-time-code field, the trigger menu, the token field and a toolbar holding a text field can't sit on a server-rendered route at all (case 1).
- Any page that holds a portal is built again, losing early focus (case 2).
- The roving-focus check allows several tab stops inside the takeover's task (case 3).
- The colour-scheme helper shows the light value on a dark browser's first visit until the app runs (case 4).
- Every persisted setting on a rendered route shows its default until the reader presses something (case 5).

### Suggested direction

- Case 1: return from `onSelectionChange` (`host/web-js/events.js:530`) while `globalThis.__exactRender` is set, as `portal.js:91` does. A guard in `textField` alone isn't enough, because `sourceField` tests `instanceof HTMLTextAreaElement` first (`controls.js:25`). In the port's own probe, that one line patched into a built page's server bundle rendered the page, and the browser took it over keeping the field and its focus; that probe isn't part of this repro.
- Case 2: adopt a placed element instead of throwing at `portal.js:92`.
- Case 3: skip the default at `emit.rs:979–993` when the element's `tabindex` is bound, not only when it is a literal.
- Case 4: set `critical-ch` beside `accept-ch` at `render.mjs:569` for the colour-scheme hint, and carry it at `render.mjs:686` and `serve.mjs:1001`. The repro's plain Node server, answering with `Critical-CH`, got the first navigation again with the hint.
- Case 5: start the app at idle when a kept `exact.state.` key exists, as `capture.js` already does for `exact.secret.`.
