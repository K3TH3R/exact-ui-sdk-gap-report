# Contract: let an action read the page's and an element's language, the document's direction, a canonical language tag, every pointer and the visual viewport

**Host:** Web first (`exactTime()` and `exactViewport()` are every host's)
**Exact commit:** `468e24643` (the same results on `main` at `810c9bc8a`)
**Repro:** [repros/21-page-facts](../repros/21-page-facts/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

A component library reads a few page facts to match a design system's behaviour: the language it formats and matches in, the writing direction its arrows follow, and the pointers present. Exact answers some of these through `exactTime()` and `exactViewport()`.

One is a defect the repro shows: **`exactTime().resolvedLocale` is `""` when the app has no strings tables,** while the page's `<html lang>` is `en` from app.json (`host/web-js/build.mjs:1307`).

```
  an app with no strings tables: exactTime().resolvedLocale and the page's <html lang> = {"resolvedLocale":"","htmlLang":"en"}
DEFECT: an action can read the page's own language
  expected: "en"
  actual:   ""

1 defect(s) shown
```

The rest are requests for what Exact has no form of, so they have no repro case. `exactTime()` answers `epochAtZero`, `utcOffset`, `locale`, `formatLocale`, `resolvedLocale`, `timeZone` and `seed` (`runner/src/time.rs:16–24`), and `exactViewport()` the fields in `runner/src/viewport.rs:11–39`:

- **Exact has no read of the language an element inherits.** A box's `lang=` is written to its element, but no action reads the nearest `lang`, as `frame(id)` reads geometry (`docs/contract-grammar.md:1569`). The port needs it so a section's own `lang` reaches the components in it (the slot limit in issue 03 adds to this).
- **Exact has no `direction` in `exactTime()`.** The runner works the document's direction out (`runner/src/runner/time.rs:46`, `direction`), but no resource answers it. The port's root works out the page's direction for its components' `direction` props from the names of its own right-to-left tables.
- **Exact has no function that gives a language tag's canonical form,** as `Intl.getCanonicalLocales` does. The port's locale helper canonicalizes a tag's case and order itself, keeps aliases such as `iw` where Intl gives `he`, and gives no tag for one with an extension.
- **Exact has no `any-pointer` or `any-hover` in `exactViewport()`, and no visual viewport box.** It answers the primary `pointer` and `hover` and `keyboardHeight`. The port's pointer helper reads only the primary pointer, and its viewport helper has `keyboardHeight` where upstream's also writes the visual viewport's box.

### Smallest app that shows it

```text
shape TimeFacts
  locale: string
  resolvedLocale: string

component Repro
  resource time = exactTime() as shape TimeFacts
  view
    text time.resolvedLocale
```

### Expected

1. `exactTime().resolvedLocale` answers the page's language when the app has no strings tables, or a separate field does.
2. An action can read the language an element inherits.
3. `exactTime()` answers `direction`.
4. A stdlib function gives a tag's canonical form.
5. `exactViewport()` answers `anyPointer`, `anyHover` and the visual viewport's size and offset.

### Why it matters for a UI SDK port

A port of the UI SDK component library has helpers for each of these. Its page-language helper falls back to the user's language for an app with no tables, where upstream reads the page's `lang`. The other helpers are described with each request above.

The platform itself, iOS or Android on the web, is the related ask in issue 12.

### Suggested direction

`exactTime()` and `exactViewport()` are shapes the bake checks field by field, so each fact is an added field. The web host answers them from `document.documentElement.lang`, `matchMedia('(any-pointer: coarse)')`, `(any-hover: hover)` and `visualViewport`, and the runner's `direction` already exists. A canonical tag could reuse the runner's CLDR data. Reading an element's language is closest to `frame(id)`.
