# Web: a persisted state is kept at its initial value, shares one key with every app on the origin, takes the stale value when two tabs write at once, and has no cookie or named key

**Host:** Web
**Exact commit:** `468e24643` (`host/web-js/persist.js` and `rt.js` `Kept`; the same results on `main` at `810c9bc8a`)
**Repro:** [repros/19-persisted-state](../repros/19-persisted-state/) — run `EXACT=/path/to/exact ./run.sh`. It serves the app with `host/web-js/render.mjs --serve` to the checkout's Playwright Chromium.

### What happened

`state x = … persist` keeps a value in `localStorage`. A component library's storage and preference helpers need it to behave like a small key-value store, and it differs in four ways:

1. **The initial value is written at mount, and nothing removes a kept value.** `flush` (`host/web-js/persist.js:77–85`) writes each persisted state after every commit whose JSON differs from what this tab last kept, the initial value included. A fresh mount with nothing chosen stores `"default"`. So a later release that changes a state's initial value never reaches a visitor whose store already holds the old one, and an app can't forget a kept value.
2. **The key carries no app ID.** `Kept` names the key `exact.state.<name>` in a release build (read in code, not run: `host/web-js/rt.js:873–877`), so every Exact app served from one origin shares a state of the same name. A development build adds a digest of the app directory, not the app ID, which the repro shows.
3. **Two tabs that write before either hears the other each take the other's value.** `peer` (`persist.js:63–75`) revives the storage event's `newValue` rather than reading the store again. Tab A chose dark and tab B light at once: A ended on light and B on dark, while the store held dark.
4. **A write that fails is logged, and the app hears nothing.** With `setItem` throwing, the page shows the chosen value while the store keeps the old one, and no value or event tells an action.

Two related requests for what Exact has no form of, so they have no repro case. `persist` takes only `window` after it, which keeps the value for the window that saved it (`contract/syntax/src/parser/names.rs:191–213`):

- **Exact has no way for an app to name a persisted state's key.** The port's storage helpers need it to share a key another script writes, as upstream's do.
- **Exact has no cookie-backed `persist`.** The port needs it so a preference reaches a server's render, as upstream's cookie storage does. Reading cookies in the request render at all is design request 3 in [22-design-requests.md](22-design-requests.md).

Observed:

```
  a fresh mount of state tone = "default" persist, nothing chosen: localStorage {"exact.state.@…/tone":"\"default\""}
DEFECT: nothing is kept while the state holds its initial value (and nothing in Contract removes a kept value)
  expected: "{}"
  actual:   "{\"exact.state.@…/tone\":\"\\\"default\\\"\"}"

  after choosing dark in a development build of the app dev.example.repro: keys ["exact.state.@…/tone"] (a release build writes exact.state.tone: host/web-js/rt.js Kept)
DEFECT: the key a persisted state is kept under tells this app's value from another app's on the origin (its app ID)
  expected: true
  actual:   false

  with setItem throwing, a press chose dark: the page shows "Tone: dark", the store holds {}, and the console said []; Contract has nothing an action reads to learn the write failed

  two tabs of the app, A choosing dark and B light in the same moment: {"tabA":"Tone: light","tabB":"Tone: dark","store":"\"dark\""}
DEFECT: both tabs end on the value the store holds
  expected: ["Tone: dark","Tone: dark"]
  actual:   ["Tone: light","Tone: dark"]

3 defect(s) shown
```

The repro uses a development build, since the harness's web build is one. Case 2's release-build key is read from `rt.js:877` (read in code, not run).

### Smallest app that shows it

```text
routes nav
  home "/" render=client

component Repro
  state tone = "default" persist
  action pick(next: string)
    tone = next
  view
    column
      text `Tone: ${tone}`
      button "Dark" press=pick("dark")
      button "Light" press=pick("light")
```

Open it in two tabs and press Dark in one and Light in the other in the same moment.

### Expected

1. Nothing is kept while a state holds its initial value, or an action can forget a kept value, as `localStorage.removeItem` does.
2. The key includes the app's ID, and an app can name it, so it can share a key another script writes.
3. On a storage event, the state takes what the store holds now (`getItem`), not the event's `newValue`.
4. An app can learn that a value couldn't be kept, as a field or a failure an action reads.
5. `persist cookie`, or actions that read and write a cookie, so a preference reaches the server.

### Why it matters for a UI SDK port

A port of the UI SDK component library's storage helpers (local, session and preference storage, and the colour-scheme preference) can't report whether a write went through or storage is available, as upstream's `set` and `available` do. They can't share a key with another script, or remove a value so that `get()` gives null. Two tabs can disagree until the next write or a reload. Two Exact apps on one origin overwrite each other's settings of the same name. Upstream's cookie storage has no counterpart.

### Suggested direction

- At `persist.js:77–85`, skip a write while the value equals the initial value and no key is stored, and add a command that removes the key.
- At `rt.js:877`, put the app's ID in the release key, and let `persist key="…"` name it.
- At `persist.js:63–75`, read `getItem(k.key)` on the event, as upstream's storage does.
- Record a failed write where an action can read it, beside the existing `persisted state <name>: write failed` log.
