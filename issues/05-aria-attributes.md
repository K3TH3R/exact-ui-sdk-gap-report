# Contract: carry the remaining WAI-ARIA attributes (multiselectable, autocomplete, posinset/setsize, rowcount/rowindex, readonly, roledescription, owns), `aria-checked="mixed"`, `hidden="until-found"` with `beforematch`, and a plain `time` date

**Host:** Web, plus every host that maps ARIA to its accessibility API
**Exact commit:** `468e24643` (also unchanged on `main` at `810c9bc8a`)
**Repro:** [repros/05-aria-attributes](../repros/05-aria-attributes/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

Contract refuses several ARIA attributes that the compiler's own WAI-ARIA lint already knows (`contract/lower/src/lint.rs:132–177`), because `contract/lower/src/tags.rs` has no mapping for them. Composite widgets need them to say how many items they hold, whether they take several choices, and how they complete. Three related value forms are also refused:

- `aria-checked` takes only a bool. `aria-pressed` already accepts the word `"mixed"` (`contract/lower/src/values.rs:957`, `aria_words`), so `aria-checked` should too.
- `hidden` is not an attribute at all, so `hidden="until-found"` can't be used, and neither can the `beforematch` event find in page sends before it reveals such content.
- `aria-owns` is refused too. With it, a board could render every card under one parent, which keeps a touch drag's pointer (issue 04), and still give each `role="list"` its cards.
- A `time` element's `datetime` must be an epoch-millisecond instant that the host formats live (`contract/lower/src/live_time.rs`). Nothing carries a fixed ISO date.

Observed (each case is a one-component app; `run.sh` builds them one by one):

```
builds: control: mapped ARIA attributes, and aria-pressed="mixed" (cases/control/app.contract)

REFUSED: aria-multiselectable on a listbox
  ./app.contract:3:47 [lower-unknown-attr] `column` has no attribute `aria-multiselectable`; `aria-multiselectable` is ARIA's, and Contract does not carry it yet; Contract carries aria-actions, aria-activedescendant, aria-atomic, aria-busy, aria-checked, aria-controls, aria-current, aria-describedby, aria-description, aria-disabled, aria-expanded, aria-haspopup, aria-hidden, aria-invalid, aria-keyshortcuts, aria-label, aria-labelledby, aria-level, aria-live, aria-modal, aria-orientation, aria-pressed, aria-required, aria-selected, aria-sort, aria-valuemax, aria-valuemin, aria-valuenow, aria-valuetext
REFUSED: aria-autocomplete on a combobox input
  ./app.contract:6:85 [lower-unknown-attr] `input` has no attribute `aria-autocomplete`; … does not carry it yet …
REFUSED: aria-posinset and aria-setsize on an option
  ./app.contract:4:54 [lower-unknown-attr] `text` has no attribute `aria-posinset`; …
  ./app.contract:4:70 [lower-unknown-attr] `text` has no attribute `aria-setsize`; …
REFUSED: aria-rowcount on a treegrid and aria-rowindex on its row
  ./app.contract:3:47 [lower-unknown-attr] `column` has no attribute `aria-rowcount`; …
  ./app.contract:4:22 [lower-unknown-attr] `row` has no attribute `aria-rowindex`; …
REFUSED: aria-readonly on a listbox
  ./app.contract:3:47 [lower-unknown-attr] `column` has no attribute `aria-readonly`; …
REFUSED: aria-roledescription on a region
  ./app.contract:3:26 [lower-unknown-attr] `column` has no attribute `aria-roledescription`; …
REFUSED: aria-checked="mixed" on a checkbox
  ./app.contract:3:41 [lower-attr-type] `aria-checked` takes a bool; this expression is `string`
REFUSED: hidden="until-found" on a collapsed panel
  ./app.contract:4:14 [lower-unknown-attr] `column` has no attribute `hidden`
REFUSED: beforematch=, the event find in page sends before it reveals such a panel
  ./app.contract:6:12 [lower-unknown-attr] `column` has no attribute `beforematch`
REFUSED: aria-owns, to give each list the items one parent renders
  ./app.contract:4:44 [lower-unknown-attr] `column` has no attribute `aria-owns`; `aria-owns` is ARIA's, and Contract does not carry it yet; …
REFUSED: a machine-readable date on a time element
  ./app.contract:3:26 [lower-time-instant] `datetime` is an instant in epoch milliseconds; bind a source's numeric field, e.g. `datetime=event.at` (parse date strings in the data module). …

11 defect(s) shown
```

### Smallest app that shows it

```text
component Repro
  view
    column role="listbox" aria-label="Fruits" aria-multiselectable=true
      text "Apple" role="option" aria-selected=true aria-posinset=5 aria-setsize=100
    button "Select all" role="checkbox" aria-checked="mixed"
    column hidden="until-found" id="panel"
      text "Closed content"
```

### Expected

Each attribute is written to the DOM as authored and mapped on native hosts where the platform has an equivalent:

- `aria-checked="mixed"` also sets a native checkbox's `indeterminate`.
- `hidden="until-found"` keeps closed content findable, and the element's `beforematch` event is heard.
- `aria-owns` takes the IDs of the elements a container owns.
- `time datetime="2026-03-03"` writes a static `datetime` without live formatting.

A related gap with no small repro: find in page sees only the rows a virtualized `list` has mounted (read in code, not run: `host/web-js/list.js`). Upstream's virtualizer keeps every row findable through stand-ins hidden until found, which `hidden="until-found"` on stand-ins the list writes would allow.

### Why it matters for a UI SDK port

A port of the UI SDK component library has no way to express these parts of its components' semantics:

| Missing | Affected components |
| --- | --- |
| Multiple-choice state | Listbox, Combobox, Tree, Select and the multi-date calendars |
| Autocomplete | Combobox, Autocomplete and Command |
| Item positions | Virtualized options, flattened tree items, feed articles and treegrid rows |
| Read-only | Listbox, Slider, Calendar and colour areas |
| Custom role names | Carousel, 2D slider and crop handles |
| Partly checked state | Checkbox and Tree branches |
| Find-in-page reveal | Collapsible, Accordion, NavigationMenu, an animated panel and a virtualized list's unmounted rows |
| Owned items | A board's lists, whose cards one parent renders to keep a drag's pointer |
| Machine-readable date | Timeline |

Each of these components either drops the semantics or writes a text substitute, such as "3 of 5 selected".

### Suggested direction

- Add the eight lint-known attributes to `tags.rs`'s ARIA table:
  - token-valued: `aria-autocomplete`
  - integer-valued: `aria-posinset`, `aria-setsize`, `aria-rowcount`, `aria-rowindex`
  - bool-valued: `aria-multiselectable`, `aria-readonly`
  - string-valued: `aria-roledescription`
- Add `aria-checked` beside `aria-pressed` in `aria_words`.
- Accept `hidden` (bool or `"until-found"`), and `beforematch=` as an event with no payload.
- Accept `aria-owns` as an ID list, as `aria-controls` is.
- Let `time`'s `datetime` take a string, written as authored, when it isn't a number.
