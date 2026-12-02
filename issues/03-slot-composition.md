# Contract: let a slot's fill inject what the receiving component provides (compound components), let a library editor take its caller's atom kinds and declare its own `data-*` words, and let an action prop answer

**Host:** Not specific to a host
**Exact commit:** `468e24643` (unchanged on `main` at `810c9bc8a`)
**Repro:** [repros/03-slot-composition](../repros/03-slot-composition/) — run `EXACT=/path/to/exact ./run.sh`. The `node_modules/tokenlib` and `node_modules/disclosurelib` folders under two cases are part of the repro, local library packages.

### What happened

A component library's compound components need the parts a caller writes inside a container to reach the container's state. Examples are a group around its toggles, a toolbar around its items, and a menu around its trigger and content.

In Contract a slot fill keeps its caller's providers alone (`docs/contract-for-agents.md`: "The fill keeps its caller's variables and providers"). A `Toggle` that the caller places inside a `ToggleGroup`'s slot therefore can't `inject` what `ToggleGroup` provides. The same `Toggle` rendered by `ToggleGroup`'s own view can.

A second limit comes from the same "a library can't be configured by its caller" family. A Markdown editor's `atoms` list is resolved in the file that holds the editor (`contract/lower/src/atoms.rs`, `bind_atoms`). So a library component can't offer an editor whose atom kinds the app declares.

The same family has two more limits:

- **A package can't declare the `data-*` words its components write.** An app declares its words in app.json `data`, and nothing in a package does (`contract/lower/src/dataset.rs`), so a library part that marks its state with `data-open` fails the build of every app that hasn't listed the word (`bake-undeclared-data`).
- **An action prop answers nothing.** A component can't learn in the same commit whether its caller took a change it was handed, as a callback that returns `false` tells it in React.

Observed:

```
builds: control: Toggle rendered by ToggleGroup itself injects the group's values (cases/control-direct/app.contract)

REFUSED: Toggle passed by the caller into ToggleGroup's slot injects the group's values (cases/slot-inject/app.contract)
  ./app.contract:7:7 [syntax-missing-provide] `Toggle` injects `groupPressed`, `groupPick`, and no component above this use provides them: in this component or one that uses it, write a `provide` section with `groupPressed = …`, `groupPick = …` indented under it
  ./app.contract:8:7 [syntax-missing-provide] `Toggle` injects `groupPressed`, `groupPick`, …

REFUSED: a reusable editor component whose atom kinds come from its caller (cases/atoms-from-prop/app.contract)
  ./node_modules/tokenlib/index.contract:7:57 [lower-atom-unknown] no `atom mention` is visible here

REFUSED: a package component that marks its state with data-open, used by an app that lists no data words (cases/package-data/app.contract)
  ./node_modules/disclosurelib/index.contract:9:50 [bake-undeclared-data] `data-open` is not declared: the app declares no data-* words (app.json `data`)

REFUSED: an action prop that answers whether the caller took the change (cases/action-answer/app.contract)
  ./app.contract:14:12 [type-call-value] `onResize(…)` is a call of an action: a call is a statement and returns nothing; compute values with `fn`
  ./app.contract:14:12 [type-unknown-function] `onResize` is not in the stdlib roster and is not an action; data comes from a `resource`

4 defect(s) shown
```

When the editor and its caller are in one file, the literal prop is resolved through inlining and the build succeeds. The refusal comes only from a package.

### Smallest app that shows it

```text
component Repro
  view
    ToggleGroup(label="Formatting")
      Toggle(value="bold", label="Bold")
      Toggle(value="italic", label="Italic")

component ToggleGroup
  props
    label: string
  state pressed = ""
  action pick(v: string)
    pressed = v
  provide
    groupPressed = pressed
    groupPick = pick
  slot
  view
    row role="group" aria-label=label
      children

component Toggle
  props
    value: string
    label: string
  inject
    groupPressed: string
    groupPick: action
  view
    button label aria-pressed=(groupPressed == value) press=groupPick(value)
```

### Expected

A component placed in another component's slot can `inject` what that receiving component provides, as a child it renders itself does. Where both the caller and the receiver provide a name, the nearest provider should win, as in React context.

An editor in a library package resolves `atoms` against the atom kinds visible at its use. Alternatively, a package can declare an editor parameterized by atom kinds.

A package declares the `data-*` words its components write, for example a `data` list in its package.json read as the app's is, so an app that uses the package needn't list them.

An action prop may return a value, such as a `bool` for whether the caller took what it was handed, read in the commit that calls it.

### Why it matters for a UI SDK port

Upstream's UI SDK is built from compound parts that the caller arranges, each reaching its root's state through context. Without slot fills that inject, a port of the component library must take its parts as data instead:

- Toolbar's items are a list of records, so a toolbar can't hold the caller's own controls, or a Menu or Select trigger.
- A `Toggle` can't join a `ToggleGroup` placed around it.
- NavigationMenu panels and Timeline events hold only links and text.
- Resizable's panels can't share their group's layout, so the caller threads a group record through every panel and handle.
- A DatePicker preset in the picker's slot can't reach the picker, so preset pickers are generated copies.
- TokenInput can only offer the atom types the library itself declares.
- The library's parts can't mark their state with `data-*` attributes, as upstream's do, without each app listing the words.
- A swipe row's full swipe always closes it, where upstream's `onFullSwipe` may refuse. Press-and-hold and repeat buttons stop their repeats only when the caller disables the button, where upstream's `onHold` and `onStep` stop by returning `false`. Movable and resizable parts announce a change a task after asking, reading the caller's value then.

### Suggested direction

Resolve a slot fill's `inject` against providers along the receiving component's chain first, then the caller's. A fill that reads only its caller's names would behave as it does today. For atoms, resolve an editor's `atoms` list at the use site, where a literal prop already reaches it through inlining. Atom kinds declared at the app root would then be visible in packages.

For `data-*` words, read a package's own list where the bake already reads the app's (`contract/cli/src/native.rs`, `contract/lower/src/dataset.rs`) and join the two. For an action prop's answer, let a prop declare a return type and the call be an expression, its value whatever the bound action's last statement leaves (or a `return`).
