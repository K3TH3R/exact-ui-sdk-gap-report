# Text fields: an input method's commit arrives only as a composing `input`, `KeyboardEvent` has no `keyCode`, a bound `value` isn't rewritten by other actions, and `rangeFrame` can't measure an `input`

**Host:** Web
**Exact commit:** `468e24643` (`host/web-js/tree.js`, `host/web/geometry-glue.js` and the composition docs unchanged on `main` at `810c9bc8a`)
**Repro:** [repros/12-text-fields-ime](../repros/12-text-fields-ime/) — run `EXACT=/path/to/exact ./run.sh`
**Related:** #1733 (closed by 0fa23a7fe), which fixed case 2 for the field's own `input` action only.

### What happened

1. **A committed composition has no non-composing event.** Contract has no `compositionstart` or `compositionend` handlers (`docs/contract-grammar.md:3041`). When an input method commits, the commit arrives as an `input` whose `isComposing` is still true, and no further `input` follows. A handler that waits for `isComposing` false, the usual way to act only on committed text, never runs for text entered through an IME.
2. **A bound `value` is not written back when a non-`input` action assigns the value it already has.** #1733 reported this for the field's own `input` action, and 0fa23a7fe fixed that case. A press or a key action that resets the field to its current state value still leaves the typed text in the field, from the same cause: the binding's effect reruns only on a change (`host/web-js/tree.js:249`).
3. **`rangeFrame(id, start, end)` answers `unavailable` for an `input`,** while it measures a `textarea` holding the same text (`host/web/geometry-glue.js:262–280`).
4. **`KeyboardEvent` has no `keyCode`.** Contract's type checker refuses the DOM's field. Upstream's inline-edit code reads it to tell the key that ends a composition in Safari, which WebKit sends with key code 229 and `isComposing` false (read in code, not run: `host/web-js/events.js:218–219` describes the same WebKit behaviour). At the pin the web host already hands a `key` action a key-code-229 keydown with `isComposing` true (read in code, not run: `host/web-js/events.js:259`), so for that use a port can read `isComposing`. What this case shows is the refused field itself.

Observed:

```
  input actions heard while an input method composes "n", "に" and commits "日" (CDP Input.imeSetComposition, Input.insertText): [n composing=true][に composing=true][日 composing=true]
DEFECT: the last input action after the commit is not composing
  expected: true
  actual:   false

  input value=q bound; typed "applex" (the input action stores it elsewhere), then a press and a key action each set q = "apple" again
DEFECT: the field after the press action and after the Escape key action
  expected: ["apple","apple"]
  actual:   ["applex","applex"]

  rangeFrame(id, 6, 6) answers, on an input and on a textarea holding the same text: ["unavailable","56.75,52"]
DEFECT: both answer with a frame rather than "unavailable"
  expected: [true,true]
  actual:   [false,true]

REFUSED: KeyboardEvent.keyCode, to tell the key that ends a composition in Safari (key code 229, isComposing false) (cases/key-code/app.contract)
  ./app.contract:4:16 [type-unknown-field] `KeyboardEvent` has no field `keyCode`; available fields: `key`, `shiftKey`, `ctrlKey`, `altKey`, `metaKey`, `code`, `repeat`, `isComposing`

4 defect(s) shown
```

The composition is driven through Chrome DevTools Protocol (`Input.imeSetComposition`, then `Input.insertText`) in Exact's driven Chromium.

### Smallest app that shows it (case 2)

```text
component Repro
  state q = "apple"
  state seen = ""
  action typed(text: string)
    seen = text
  action revert
    q = "apple"
  view
    column
      input value=q input=typed aria-label="Fruit"
      button "Revert" press=revert
```

Type `x`, then press Revert. The field keeps `applex`.

### Expected

1. Either a `compositionend` handler, or one more `input` with `isComposing` false after the commit.
2. An assignment from any action writes the field's bound value, using the checkbox-style snap-back #1733 proposed, applied after every action rather than only the field's own `input`.
3. `rangeFrame` measures an `input`'s text, for example through a mirror element as the textarea path does.
4. `KeyboardEvent` carries `keyCode`.

### Why it matters for a UI SDK port

In a port of the UI SDK component library:

- **Composition.** TriggerMenu reads its query from the `selectionchange` after a composition, and can filter on half-composed text. Its `selectionchange` copy of the match, and TokenInputMenu's, each cost about 27 KB of the built app per use. DateInput and TimeInput take an IME's digits while it is still composing. A search as someone types that skips composing edits waits for the next edit to search the committed text.
- **Value rewrite.**
  - Autocomplete can't put back the text its caller refused.
  - Select keeps showing a refused option.
  - Autocomplete writes inline completions through `setRangeText`. That also isn't an undo step on a plain field in Chrome, a documented limit (read in code, not run: `docs/contract-grammar.md:3075–3076`), so Control+Z after a TriggerMenu choice doesn't bring the query back.
- **`rangeFrame`.** TriggerMenu in a single-line field opens its list below the field rather than at the trigger character.

Related requests for what Exact has no form of, with no repro:

- Exact has no read of another element's current text by `id`, as `rangeFrame` reads its geometry (`docs/contract-grammar.md:1569` lists the reads by `id`). A NumberScrubArea apart from its field starts from the caller's value, not from typed text that is not yet a value.
- Exact has no way for a web page to tell iOS from Android. `exactPage().platform` is `"web"` everywhere (#1104), so NumberInput can't choose the numeric keypad where it has a minus key. Issue 21 covers the other facts a page can't read.
