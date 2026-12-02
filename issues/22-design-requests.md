# Design requests from a UI SDK port

**Host:** Web
**Exact commit:** `468e24643`, checked against `main` at `810c9bc8a`
**Repro:** [repros/22-design-requests](../repros/22-design-requests/) — run `EXACT=/path/to/exact ./run.sh`. It prints each current behaviour beside the requested one, labelled "design request", and exits 0: none of these is a defect.

### Context

A port of the vercel-labs/ui component library to Exact asks for four things that Exact does differently on purpose. Each needs a decision from the Exact team, not a fix. The defect drafts (07, 17, 18 and 20) point here.

### 1. A layer that stays usable over a modal dialog

**What the port needs.** A toast region or a media player that can still be pressed while a modal `dialog` is open, as upstream's persistent layer can.

**What Exact does now, and why.** It follows HTML's modal rule: while a modal `dialog` is open, everything outside it is inert. Exact's docs describe presses around a modal in these terms (`docs/contract-grammar.md:2250–2263`), and its shortcut listener skips everything behind the frontmost modal (`host/web/input-glue.js:236–243`). In the repro, a `popover="manual"` shown after `showModal`, away from the dialog, paints above the backdrop, but the element at its Play button's centre is the dialog, and a mouse click there presses nothing:

```
design request 1: a mouse click on that Play button: [its presses, the dialog button's presses] (HTML makes everything outside a modal dialog inert)
  current:   "play 0 inside 0"
  requested: "play 1 inside 0"
```

**Options.**

- An attribute that marks one element as staying usable above a modal, which the web host would keep out of the modal's inertness.
- A way for an app to build its own modal from a non-modal `dialog`, with `inert` on the rest of the page except the layers it names.
- No change, with the docs saying that nothing outside a modal is usable while it is open.

**What the port does meanwhile.** Nothing: a toast region or player shown over an open modal can't be pressed until the modal closes.

### 2. Shortcut rules modelled on upstream's shortcut manager

**What the port needs.** The port's shortcut part maps onto `aria-keyshortcuts` buttons. Upstream's shortcut manager differs from Exact's listener in four rules:

1. In a text field it runs Alt chords as well as Meta and Control chords, leaves Escape to the field, and counts only text-taking inputs as editing.
2. Of two buttons with the same chord, the one in the topmost open layer runs.
3. A chord matches by the physical key (`code`) whenever the key types something other than the chord's letter or digit: Option chords on a Mac, shifted digits, Latin layouts that put another letter on the key.
4. A held chord's repeats reach the page.

**What Exact does now, and why.** One capture-phase window listener presses the button (`host/web/input-glue.js:212–253`). The docs state the rules it follows (`docs/contract-grammar.md:3318–3335`): a shortcut button "takes the key"; only buttons inside the frontmost modal hear chords while it is shown; a key that types no Latin letter also takes the chord of the US key in its place, and "a Latin letter is the key wherever it is". The source says why it matches this way: "so no chord fires twice; so are Option's characters (the macOS host's rule)" (`input-glue.js:24–27`). The other rules are in the code:

- a field runs only chords with Meta or Control, and Escape; every `input` counts as editing (`input-glue.js:218,229`)
- outside a modal, the first button in document order wins (`input-glue.js:242–253`)
- a chord's repeats are prevented and stopped before the page hears them (`input-glue.js:249–251`)

The repro, with real key events through the DevTools protocol (`Input.dispatchKeyEvent`):

```
design request 2a: in a text field: Alt+N runs, Escape is left to the field, "/" types, Control+K runs
  current:   "0 1 0 1"
  requested: "1 0 0 1"

design request 2b: Control+K held by a page button and by a button in an open popover="auto": which ran
  current:   "page 1 popup 0"
  requested: "page 0 popup 1"

  after Control with a Russian т on KeyN as well: "0 0 1" (Control+N runs there)

design request 2c: Shift+1 typing "!" (Digit1), Option+N typing "˜" (KeyN) and Control with "ö" on KeyN press the Shift+1, Alt+N and Control+N buttons
  current:   "0 0 0"
  requested: "1 1 1"

design request 2d: Control+K held through two repeats: [button presses, repeats a capture-phase and a bubbling document listener hear]
  current:   {"presses":"1","repeatsHeard":[0,0]}
  requested: {"presses":"1","repeatsHeard":[2,2]}
```

**Options.**

- Adopt upstream's four rules as the defaults: collect the matches and press the one whose layer is topmost (`modalLayers` and the open popovers in top-layer order), compare `code` when `key` isn't the chord's key, and let repeats through.
- Keep the defaults, and let a chord opt into each rule, for example an attribute for repeats or for running in a field.
- No change, with each of the four rules stated in the shortcuts section of the grammar.

**What the port does meanwhile.** Its shortcuts drop Alt+N while someone types and take Escape from fields. A popover's chord loses to the page's unless every page gives its own button no chord while a layer is open. Option chords and shifted-digit chords are missed, and a held chord can't repeat. The port's own `matchesShortcut`, which a key handler can call, matches all of the 2c keys, but a key handler hears no key a shortcut button took.

### 3. Cookies in the per-request server render

**What the port needs.** A preference kept in a cookie, such as upstream's cookie storage keeps, reaching the server's first render of a `render=request` page.

**What Exact does now, and why.** The request render is anonymous. `sitePages` hands the render only the `sec-ch-`, `user-agent`, `cache-control`, `sec-fetch-dest`, `viewport-width` and `x-exact-faults` headers (`host/web-js/render.mjs:681`), and the page's own fetches have `cookie` deleted, with the comment "A render is anonymous even when it reaches the page's origin through a redirect" (`render.mjs:321–324`). The repro asks `sitePages` for a `render=request` page and records which request headers the render reads:

```
  the request headers sitePages hands the render of a render=request page: ["user-agent","sec-ch-ua-mobile","sec-ch-viewport-width","viewport-width","sec-ch-viewport-height","sec-ch-prefers-color-scheme","sec-ch-prefers-reduced-motion","sec-ch-prefers-reduced-transparency","cache-control","sec-fetch-dest"]

design request 3: the server's render of a request can read the request's Cookie header
  current:   false
  requested: true
```

**Options.**

- An opt-in request fact: the app names the cookies its render may read, and such a page is never cached across readers (`Vary: Cookie`, or `cache-control: private`).
- Keep the render anonymous, and write kept values into the markup with a head script, as `host/web/scheme.js` does for the kept colour scheme (draft 18, case 5, asks for this for `persist`).
- No change, with the docs saying the request render never sees cookies.

**What the port does meanwhile.** Its preferences use `persist`, so a server-rendered route shows the initial value until the app runs (draft 18). Upstream's cookie storage has no counterpart, and Exact has no cookie-backed `persist` (draft 19).

### 4. Generated tools for a page's controls

**What the port needs.** An agent that can operate any control on a page without the page declaring a tool for each, as upstream's agent bridge finds every component on a page by itself.

**What Exact does now, and why.** A `tool` line offers one root action to callers outside the app: the agent driver, App Intents and a browser's agent through WebMCP (`docs/contract-for-agents.md:2594–2601`). Only declared root actions are offered. The driver's `tree` and `tap` reach any named control, but only in a test. This item has no runnable form.

**Options.**

- An app-level opt-in for a generated pair of tools: one that lists the page's named controls with their values, states and choices, and one that sets or presses a control by its name, as the driver's `tree` and `tap` do.
- A documented pattern for a page that lists its own controls through declared tools.
- No change: an agent reaches only what an app declares.

**What the port does meanwhile.** The page lists its controls for the port's own snapshot, query, set-value and act tools, or declares a tool for each thing an agent may do.
