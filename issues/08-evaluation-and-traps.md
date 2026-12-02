# A child component's `derive` is evaluated at every read, and evaluation-budget traps fail silently or poison the page

**Host:** Web (JS target)
**Exact commit:** `468e24643` (the same results on `main` at `810c9bc8a`)
**Repro:** [repros/08-evaluation-and-traps](../repros/08-evaluation-and-traps/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

There are three problems. Together they make large lists fail with nothing on the page.

1. **A `derive` inside a non-root component is evaluated at every read.**
   - The docs (`docs/contract-grammar.md:1628`) say a derive evaluates once per change of what it reads.
   - At the root it is emitted as `memo(…)`.
   - In a child component its body is expanded at each read instead. The repro's action that reads `total` three times holds three copies of `range(n).filter(…)`, and so does every view binding that reads it.
   - The cost adds up within one evaluation, so three reads of a 25,000-step derive pass the 65,536-step budget and the action is refused.
2. **A trapped action is refused silently.** Nothing reaches the console or the page, so the person's press simply does nothing. Only the driver's journal records it.
3. **A trap in a `for` subject poisons the runner.** Every later commit is refused, including unrelated actions, and the page stays frozen on its last good render with no message. A trap in a prop binding, by contrast, unsets only that row (`tg` in `budget.js`).

Observed:

```
  in a child component, derive total = range(n).filter(…).length with n = 25000 (25,000 list steps); after "Read once": out 8334; after "Read three times": out 8334
  journal: ["t=0 refused action: Trap(IterationLimit { pc: 38 }) in action \"thrice#…\": past the 65,536 list steps one evaluation may take"]
DEFECT: an action in that component that reads the derive three times (docs: a derive evaluates once per change of what it reads, so 25,000 steps, inside the 65,536 budget)
  expected: "25002"
  actual:   "8334"

  after an action that traps (range(100000) past the 65,536-step budget): status "count 0 out 0 n 3"
  console errors: 0; journal: ["t=0 refused action: Trap(IterationLimit { pc: 9 }) in action \"bigAction\": past the 65,536 list steps one evaluation may take"]
DEFECT: a trapped action is reported where the author sees it (a console error or warning in this development build, or anything on the page)
  expected: true
  actual:   false

  driver: clock: clock: t=0 refused advance: Poisoned
  after a for whose subject traps (range(100000)), then two Bump presses: status "count 1 out 0 n 3"
  journal: ["t=0 poisoned: Instance(Trap(IterationLimit { pc: 5 })) in site 0 each subject: past the 65,536 list steps one evaluation may take","t=0 refused advance: Poisoned","t=0 refused advance: Poisoned"]
DEFECT: after a for subject traps, a later unrelated action (Bump) still commits
  expected: true
  actual:   false

3 defect(s) shown
```

### Smallest app that shows it

```text
component Repro
  state n = 25000
  view
    Counter(n=n)

component Counter
  props
    n: number
  state out = 0
  derive total = range(n).filter(i => i % 3 == 0).length
  action thrice
    out = total + total + total
  view
    column
      button "Read three times" press=thrice
      text `${out}`
```

### Expected

- A child's `derive` is computed once per change of its inputs, as at the root, or the docs say it is recomputed per read.
- A refused action reports itself in the console of a development build, and preferably on the page.
- A `for` whose subject traps renders as empty or unset, like a trapped binding, and later commits go on.

### Why it matters for a UI SDK port

A component library is mostly non-root components, so the derive cost lands on every one of them:

- **Listbox's first render was quadratic** until its work moved out of a derive into the `for` source.
- **Large lists fail with nothing on the page.** A TokenInput holding 200 tokens refuses each edit with no sign. The library's test harness has to read the driver journal to catch these at all.

Two related limits seen in the port are not reproduced here:

- **A handler's captured arguments can be stale during a view transition** (read in code, not run: `host/web-js/rt.js:675`, `shared.js` `crossFade`). A commit that starts a view transition leaves its tree update queued, so a key handled meanwhile reads a `for` item from before the commit. It is timing-dependent.
- **A deeply nested expression can overflow the browser stack** (read in code, not run: `budget.js` rethrows non-`Trap` errors). It surfaces as `RangeError: Maximum call stack size exceeded` rather than as a trap. Three small probes did not overflow; it needs a larger real case.

### Suggested direction

- Emit a child component's derives as per-instance `memo`s, as the root's are.
- Send refused actions to `console.error` in development builds.
- Treat a `for` subject trap like a binding trap: unset that site and keep the runner running.
