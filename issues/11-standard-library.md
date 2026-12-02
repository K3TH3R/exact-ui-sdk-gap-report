# Contract stdlib for component libraries: Intl formatting options, locale-aware string matching, `indexOf` from an offset, `sqrt`/`cbrt`/`atan2`/`exp`, and a fold

**Host:** Not specific to a host
**Exact commit:** `468e24643` (unchanged on `main` at `810c9bc8a`)
**Repro:** [repros/11-standard-library](../repros/11-standard-library/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

Many refusals point the author to "the data source": "compute other maths in the data source", "an order for people to read is the data source's", "compute any other fold in the data source".

A component library has no data source. A Contract package can't ship a data module that answers its own resources (`storage.fs.transformImage` and friends are a data module's alone). So everything a reusable component computes has to be expressible in Contract, and Contract can't express these:

- **Intl formatting.**
  - `formatNumber`'s currency code and digits must be literals.
  - There are no units, compact-by-name, accounting signs or grouping options.
  - Formats can't take a locale of their own, beside the string table's.
  - `formatDate` has four fixed styles: no weekday or month names, no ranges, and no field order or separators for a locale.
- **Text matching.** There is no `normalize` and no collator, so accents can't be folded. Contract has no regular expressions or Unicode category test, and `indexOf` has no start offset.
- **Maths.** `sqrt` and `pow` are refused by design; `cbrt`, `atan2` and `exp` don't exist.
- **Structure.** Shapes can't be recursive, `fn`s can't recurse, and the only fold is `sum`.

Observed:

```
builds: control: formats and string methods Contract has today (cases/control/app.contract)

REFUSED: formatNumber with its currency code from state
  ./app.contract:8:42 [type-format-style] argument 3 of `formatNumber` is one of `"USD"`, `"EUR"`, … `"VND"`, written as a string literal; given an expression
REFUSED: formatNumber with its digits from state
  ./app.contract:8:41 [type-format-style] argument 3 of `formatNumber` is one of `"USD"`, `"EUR"`, … `"VND"`, written as a string literal; given an expression
REFUSED: toFixed with its digits from state
  ./app.contract:8:26 [type-literal-digits] argument 1 of `.toFixed(…)` is a whole number from 0 to 100, written as a number literal; given an expression
REFUSED: toPrecision
  ./app.contract:8:18 [syntax-method-call] `.toPrecision(…)` is a method call: `toPrecision` is not in Contract: …
REFUSED: formatNumber with a unit (Intl.NumberFormat style unit)
  ./app.contract:8:30 [type-format-style] argument 2 of `formatNumber` is one of `"compact"`, `"decimal"`, `"currency"`, `"percent"`, written as a string literal; given `"unit"`
REFUSED: formatNumber in a locale of its own
  ./app.contract:8:12 [type-arity] `formatNumber` takes 2 to 3 argument(s), given 4; …
REFUSED: formatDate with a weekday name (Intl.DateTimeFormat weekday)
  ./app.contract:8:40 [type-format-style] argument 3 of `formatDate` is one of `"medium"`, `"month-year"`, `"month-day"`, `"iso"`, written as a string literal; given `"weekday"`
REFUSED: String.normalize (to fold accents)
  ./app.contract:8:14 [syntax-method-call] `.normalize(…)` is a method call: `.` reads a record's field, and `normalize` is not one of the methods Contract has …
REFUSED: localeCompare / a collator (accent-insensitive match)
  ./app.contract:8:17 [syntax-method-call] `.localeCompare(…)` is a method call: Contract has no locale order (it would differ by device): …
REFUSED: a Unicode category test (\p{L})
  ./app.contract:8:24 [syntax-unexpected-char] unexpected `\`
REFUSED: indexOf with a start offset
  ./app.contract:8:17 [type-arity] `.indexOf(…)` takes 1 argument(s), given 2; expected `(string | list).indexOf(string | item)`
REFUSED: sqrt
  ./app.contract:8:15 [type-refused-idiom] `sqrt` is not in Contract: `x * x` is a square and `max(x, -x)` a magnitude; compute other maths in the data source and hand the view the result
REFUSED: cbrt
  ./app.contract:8:15 [type-unknown-function] `cbrt` is not in the stdlib roster and is not an action; data comes from a `resource`
REFUSED: atan2
  ./app.contract:8:15 [type-unknown-function] `atan2` is not in the stdlib roster and is not an action; …
REFUSED: exp
  ./app.contract:8:15 [type-unknown-function] `exp` is not in the stdlib roster and is not an action; …
REFUSED: a recursive shape (an item holding its children)
  ./app.contract:3:3 [type-shape-recursive] shape field `children` makes a recursive type cycle (Node -> Node); plan values are finite trees
REFUSED: a fold over a list (reduce)
  ./app.contract:4:16 [syntax-method-call] `.reduce(…)` is a method call: `reduce` is refused (LLP 1017.003): a total is `sum(xs)`, … compute any other fold in the data source …

17 defect(s) shown
```

There is also a small diagnostic bug. For `formatNumber(1.5, "decimal", n)`, the message lists the 24 currency codes, though argument 3 of a `"decimal"` format is the number of digits.

### Smallest app that shows it

```text
component Repro
  state s = "Café"
  state code = "USD"
  view
    column
      text formatNumber(1.5, "currency", code)
      text s.normalize("NFD")
      text `${s.indexOf("a", 2)}`
```

### Expected

A component can format, match and compute without a data source:

- `formatNumber` and `toFixed` take their currency and digits as expressions.
- `formatNumber` takes `unit`, accounting and grouping options.
- Formats take an optional locale.
- `formatDate`, or a `formatDateParts`, gives weekday and month names and a locale's field order and separators.
- Strings have `normalize` and an accent-folding comparison or match, using `Intl.Collator` with `sensitivity: "base"` on the web.
- `indexOf` takes a start.
- `sqrt`, `cbrt`, `atan2` and `exp` exist.

A bounded fold, or a recursive shape with a depth limit, would remove the largest structural workaround below.

### Why it matters for a UI SDK port

A port of the UI SDK component library rebuilds each of these from what Contract has, and pays for it in size and in behaviour that differs from upstream:

- **Number formatting.** The number functions choose among 24 currency branches, 11 decimal branches and 16 `toFixed` branches, and count significant digits by hand to stand in for `toPrecision`. Progress, Meter and Slider format only in the app's locale.
- **Dates.** Calendar, DateInput and DatePicker take their weekday and month names and their segment names from the caller. They also guess a locale's field order from one fixed format.
- **Search.** Combobox, Command and the fuzzy matcher match in lowercase only, so `CALÉ` doesn't find "Calendar" and `@jose` doesn't find "José".
- **Colour.** The OKLCH colour parts build cube roots and arctangents from `floor`, `sin` and `cos`, about 157 KB for one OKLCH colour area. A spring helper builds `exp` from a polynomial and powers of two, about 5 KB of plan code at each call. Both are made worse by `fn` expansion (see #1110).
- **Nested data.** Tree, Command and NestedNavigationMenu take nested upstream data as flat outlines. Tree reconstructs parents by sorting and pointer jumping. Resizable's cascade supports at most three collapsible panels.

### Suggested direction

Each item is a thin wrapper over a web platform API, so the platform behaviour can serve as the spec:

| Contract addition | Web platform equivalent |
| --- | --- |
| Expression arguments and more options for `formatNumber` and `formatDate` | `Intl.NumberFormat` and `Intl.DateTimeFormat` options |
| `normalize` | `String.prototype.normalize` |
| A base-sensitivity compare | `Intl.Collator` |
| `indexOf(s, from)` | `String.prototype.indexOf` |
| `sqrt`, `cbrt`, `atan2`, `exp` | `Math` |

Native hosts have ICU or platform equivalents. Where a result could differ by device, as with collation, it could be confined to comparisons and matching rather than ordering. Alternatively, let a library package ship a data module, so that "the data source" exists for a component.
