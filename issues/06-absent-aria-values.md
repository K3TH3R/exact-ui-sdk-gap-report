# Web: an ARIA or field attribute bound to `""` is written as an empty attribute, and a bool ARIA attribute can't be left out

**Host:** Web
**Exact commit:** `468e24643` (`host/web-js/tree.js` attribute path unchanged on `main` at `810c9bc8a`)
**Repro:** [repros/06-absent-aria-values](../repros/06-absent-aria-values/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

Many ARIA attributes mean something only when present. `aria-current`, `aria-activedescendant`, `aria-keyshortcuts`, `aria-controls`, `aria-describedby` and `aria-valuenow` all fall into this group, and so do the bool ones: `aria-expanded`, `aria-selected` and `aria-checked`.

A component that has no current page, no active option, no shortcut or no value has no way to leave the attribute out:

- **A string attribute bound to `""` is written as an empty attribute.** Chromium then reads an empty `aria-valuenow` as 0.
- **A bool attribute is always written, as `"true"` or `"false"`.** On a tree leaf, `aria-expanded="false"` announces a collapsed branch that doesn't exist.
- **A field hint bound to `""` is written empty too.** `spellcheck=""` means on in HTML, so a phone or code field whose kind leaves spelling to the browser turns spelling marks on; `autocapitalize`, `autocorrect`, `enterkeyhint` and `inputmode` are written as empty values.

The host does remove an attribute whose value is `null` (`host/web-js/tree.js:263–266`), but no Contract value lowers to `null` for these attributes.

Observed:

```
DEFECT: listbox with aria-activedescendant bound to ""
  expected: {"aria-label":"Fruits"}
  actual:   {"aria-label":"Fruits","aria-activedescendant":""}
DEFECT: link with aria-current bound to ""
  expected: {}
  actual:   {"aria-current":""}
DEFECT: button with aria-keyshortcuts bound to ""
  expected: {}
  actual:   {"aria-keyshortcuts":""}
DEFECT: slider with aria-valuenow bound to ""
  expected: {"aria-label":"Volume","aria-valuemin":"0","aria-valuemax":"100"}
  actual:   {"aria-label":"Volume","aria-valuemax":"100","aria-valuemin":"0","aria-valuenow":""}
DEFECT: tree leaf whose aria-expanded is a bool: there is no value that leaves it out
  expected: {}
  actual:   {"aria-expanded":"false"}
DEFECT: the value Chromium exposes for that slider (tree --ax)
  expected: null
  actual:   "0"
DEFECT: an input whose spellcheck, autocapitalize, autocorrect, enterkeyhint and inputmode are bound to "" (spellcheck="" turns spelling marks on)
  expected: {"spellcheck":null,"autocapitalize":null,"autocorrect":null,"enterkeyhint":null,"inputmode":null}
  actual:   {"spellcheck":"","autocapitalize":"","autocorrect":"","enterkeyhint":"","inputmode":""}

7 defect(s) shown
```

### Smallest app that shows it

```text
component Repro
  state current = ""
  state now = ""
  state hasChildren = false
  view
    column
      link href="/" aria-current=current
        text "Home"
      text "No value yet" role="slider" aria-label="Volume" aria-valuemin=0 aria-valuemax=100 aria-valuenow=now tabindex=0
      column role="tree" aria-label="Files"
        text "notes.txt" role="treeitem" aria-expanded=hasChildren tabindex=0
```

### Expected

An ARIA attribute or a field hint whose value is "none" is not in the DOM. The accessibility tree then reads no current page, no active descendant and no value, a tree leaf is not announced as collapsed, and a field keeps the browser's own spelling, capitalization and keyboard choices.

### Why it matters for a UI SDK port

Almost every composite widget in a port of the UI SDK component library has an attribute that is present only some of the time. Examples:

- Pagination, Calendar, Timeline and NavigationMenu use `aria-current`.
- Listbox and TriggerMenu use `aria-activedescendant` while open.
- Menubar and Command use `aria-keyshortcuts` on items without a shortcut.
- DateInput uses `aria-valuenow` on an empty segment.
- Tree and Waterfall use `aria-expanded`, `aria-selected` and `aria-checked` on leaves.
- A field-hints helper gives each kind of field its `spellcheck`, `autocapitalize`, `autocorrect`, `enterkeyhint` and `inputmode`, and leaves the rest to the browser.

Today the port either writes the empty or `false` attribute, which screen readers announce wrongly, or it repeats the element in one `if` branch per combination of absent attributes. A tree row became eight copies this way, which also multiplies its code size.

### Suggested direction

Either works:

1. Lower `""` to an absent attribute for the ARIA attributes and field hints whose empty value is not meaningful.
2. Give attributes an explicit "absent" value, such as `none` or an optional type, that lowers to `null`, which the host already removes. This also gives bool ARIA attributes a third state.

Option 2 also covers `aria-disabled="false"`, `aria-busy="false"` and `aria-invalid="false"`, which upstream leaves out.
