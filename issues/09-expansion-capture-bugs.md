# Contract: a bound action prop is captured by the component's own `let` of the same name, and fails to infer when its owner has props

**Host:** Not specific to a host
**Exact commit:** `468e24643` (the same refusals on `main` at `810c9bc8a`, where 49fb3676f names what an author wrote in a used child's diagnostics; the captured name still points at the component's line)
**Repro:** [repros/09-expansion-capture-bugs](../repros/09-expansion-capture-bugs/) — run `EXACT=/path/to/exact ./run.sh`. The `node_modules/steplib` folder under one case is part of the repro, a local library package.

### What happened

These are two bugs in how a caller's action, bound to a component's action prop, is expanded into the component.

**1. Name capture.** The caller passes `onChange=next`, and inside the component an action holds `let next = …` and calls `onChange(next)`. After expansion, `onChange(...)` resolves `next` to the inner `let` rather than to the caller's action, and the build fails with `syntax-call-target`, "`next` is not an action". When the component lives in a library package, the error points at the package's line, which the app author can't change and which doesn't mention their binding. Renaming the caller's action (control case) builds. The failure was seen with the root component as the caller; a non-root caller builds.

**2. Type not inferred.** The child calls its action prop only from an action that a task runs (`every(frame, tick)`). The build then fails with `type-cannot-infer` whenever the component that owns the bound action has any prop, even one the action never reads. A props-less owner builds (control case). So does binding `tick` to a handler as well. The prop seems to enter the expansion as an untyped capture (`contract/types/src/component.rs:976–990`, `untyped_capture`): a bound action carries its owner's props into the child.

Observed:

```
builds: control: the caller's action is named setCount (cases/capture-control/app.contract)

REFUSED: the caller's action is named next, as a let inside the component's own action (same file) (cases/capture-one-file/app.contract)
  ./app.contract:16:5 [syntax-call-target] `next` is not an action

REFUSED: the same, with the component in a library package (the error points into the package) (cases/capture-package/app.contract)
  ./node_modules/steplib/index.contract:7:5 [syntax-call-target] `next` is not an action

builds: control: an action prop called only from a task, bound to an action of a component without props (cases/infer-control/app.contract)

REFUSED: the same, where that component has a prop it never reads (cases/infer/app.contract)
  ./app.contract:13:25 [type-cannot-infer] cannot infer the type of what `rotated` carries from this binding into `tick`, which calls it: bind `tick` to a handler or call it from one

3 defect(s) shown
```

### Smallest app that shows it (1)

```text
component Repro
  state count = 0
  action next(n: number)
    count = n
  view
    column
      Stepper(value=count, onChange=next)
      text `${count}`

component Stepper
  props
    value: number
    onChange: action
  action bump
    let next = value + 1
    onChange(next)
  view
    button "Step" press=bump
```

### Smallest app that shows it (2)

```text
component Repro
  view
    Screen(name="a")

component Screen
  props
    name: string
  state page = 0
  action rotated(n: number)
    page = n
  view
    column
      Ticker(page=page, onRotate=rotated)
      text `${page}`

component Ticker
  props
    page: number
    onRotate: action
  state running = true
  action tick
    if page < 3
      onRotate(page + 1)
  task clock when running
    every(frame, tick)
  view
    text "ticking"
```

### Expected

Both apps build:

1. The caller's `next` names the caller's action, because expansion keeps the component's own bindings apart from its caller's, which is hygienic expansion.
2. `rotated`'s payload is inferred from its declaration, `n: number`, whether or not `Screen` has props.

### Why it matters for a UI SDK port

A component library can't know its callers' names. In a port of the UI SDK component library, a caller of Resizable whose `onChange` action was named `next` could not build, and the error pointed into the library. The library now prefixes every internal binding (`rz…`, `tokenInput…`) to stay out of callers' way. Carousel's rotation calls its action prop from a frame task. Inside any screen that has props, it needs a dummy binding of its tick to a hidden element's `resize=` that never fires.

### Suggested direction

- Rename a component's locals (`let`, parameters, lambda variables) apart from the caller's names during inlining (`contract/syntax/src/inline/`), and report a remaining conflict at the caller's binding.
- Don't treat the owner's unread props as untyped captures when typing a bound action called from a task.
