# Comment draft for #1110 (open): `fn` bodies and action-to-action calls are still expanded per site

**Proposed form:** a comment on expo/exact#1110 ("Web: a component's body is copied at every use; compile it once"), not a new issue. #1110 already tracks this cost:

- A maintainer's 2026-11-27 comment says action-to-action calls are still expanded inline in `contract/syntax/src/inline/calls.rs`.
- The 2026-11-28 comment there reports the cost of inlined actions and `fn`s, and that a literal prop is not folded.

This draft adds a standalone generator that measures both at `468e24643`, and the `lower-fn-size` ceiling a port reaches. The literal-prop branch is fixed on `main` by eee709cfe (#2279, closed), so the comment reports that fix and no longer asks for it.

**Host:** Web
**Exact commit:** `468e24643`, checked against `main` at `810c9bc8a`
**Repro:** [repros/02-inline-expansion-size](../repros/02-inline-expansion-size/) — run `EXACT=/path/to/exact ./run.sh`

### Comment text

A small standalone measurement of the remaining expansion costs, at `468e24643` and at `main` `810c9bc8a`, in case it helps target them. Each case is a one-component app; bytes are the `.gen` `app.js` the web build prints, before bundling. At the pin:

```
fn score(a, b), about 20 operations, called at 1, 4 and 8 sites with different arguments, score(x, y), score(y, x), score(x * y, x) …: app.js 991 / 1926 / 3645 B (.gen, before bundling)
DEFECT: bytes each further call site of the fn adds (compiled once and called: a call expression, tens of bytes)

action apply (3 statements) called from 1, 4 and 8 other actions: app.js 1947 / 2265 / 2546 B
DEFECT: bytes each further calling action adds (compiled once and called)

Panel used 4 times with a literal extra=false vs extra=true around an if extra branch: app.js 3279 / 3279 B
DEFECT: a branch whose condition is a literal false at every use is left out

REFUSED: fn f8, a fn calling a fn three times, nested 8 deep (3^8 = 6,561 expansions), read once
  ./app.contract:2:28 [lower-fn-size] `f0` expands past 4096 calls: each `fn` call expands inline; move shared work into a `derive`
```

At `main` `810c9bc8a` the `fn`, action and ceiling cases print the same bytes and refusal, and the branch case passes:

```
Panel used 4 times with a literal extra=false vs extra=true around an if extra branch: app.js 1207 / 3243 B
as expected: a branch whose condition is a literal false at every use is left out
```

The four cases show:

1. **A `fn` costs about 380 B per call site** when its arguments differ structurally. When the arguments differ only by a constant, the JS emitter already shares the body: `score(x, 1)` … `score(x, 8)` measure 962 / 1,049 / 1,097 B.
2. **An action called from other actions costs about 85 B per further caller** for a three-statement body. This grows with the body.
3. **A component branch guarded by a literal prop** cost the same at the pin whether the literal was `true` or `false` at every use (item 1 of the 2026-11-28 comment). eee709cfe, which closed #2279, prunes it on `main`: thank you.
4. **`fn` composition hits a hard ceiling** (`MAX_FN_EXPANSIONS`, 4,096, `contract/lower/src/expr.rs:204`). Expansion is multiplicative, so a `fn` that calls a helper three times, nested eight deep, is refused (`lower-fn-size`) at a single call site. Contract has no recursion or fold (`type-fn-recursive`), so a `fn` is the only way to share logic. A ported library reaches this limit in ordinary code: a 32-step fuzzy matcher, colour-space conversions built from arithmetic, and a date parser.

Where this lands in a port of the UI SDK component library, measured at `c7111804`, before the shared mounts reached the pin:

| Component | Added to the built app per use |
| --- | --- |
| NumberInput | tens of KB |
| Command | about 118 KB |
| TriggerMenu | about 124 KB |
| Calendar | about 64 KB |
| DatePicker | about 118 KB |
| DateRangePicker | about 161 KB |
| A Resizable group of two panels | about 65 KB |

At `468e24643` the shared mounts cut the further uses of Slider, Calendar, DatePicker and TokenInputMenu to a few kilobytes, and Command to about 43 KB. What remains is mostly `fn` and action bodies expanded at each call site and each `derive` read. The library is shaped around it in three ways:

- Results are worked out once and passed down as precomputed props.
- Optional parts move into separate components, because at the pin an `if` on a literal prop doesn't remove them; `main` lifts this one.
- Wrapper actions forward callbacks straight through instead of calling a shared action.

A related item that this repro doesn't measure: binding an action prop copies the bound action's owner's props into every handler site of the component that calls it (read in code, not run: `contract/syntax/src/inline/use_node.rs`).

Suggested direction, in order of what it would save a component library:

1. Compile a `fn` once and call it.
2. Compile an action once and call it from other actions.
3. Raise or remove `lower-fn-size` once `fn`s are not expanded.
