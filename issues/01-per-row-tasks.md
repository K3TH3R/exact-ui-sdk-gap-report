# Contract: let a component used under a `for` over data own a keyed `change` task and a timer (per-row tasks)

**Host:** Not specific to a host
**Exact commit:** `468e24643` (the same refusals on `main` at `810c9bc8a`)
**Repro:** [repros/01-per-row-tasks](../repros/01-per-row-tasks/) — run `EXACT=/path/to/exact ./run.sh`
**Related:** #476 (closed): child components own their tasks, while timers under a data-sized `for` stay deferred (`rules/DEFERRED.md`, "Still out: … timers under a data-sized `for`, per-row timers").

### What happened

Since #476, a child component can own `task`s. A component that owns one is refused under a `for` over data (`type-child-resource`, `contract/types/src/tasks.rs:156–166`). This applies whatever the task's schedule is, and it includes a keyed `change(action)`, which runs no timer at all. It runs once after a commit that changed its key.

Observed:

```
builds: control: the same task-owning row used twice outside a for (cases/control-fixed-uses/app.contract)

REFUSED: a row with a frame task, under a for over data (cases/frame-task/app.contract)
  ./app.contract:6:9 [type-child-resource] `Row` declares `task clock`, and this use is under a `for` over data (line 5): each row would start its own task. Use the component in a tab, screen or `if` arm; for a data-sized list, keep the task in `Repro` and pass its values and actions to the rows

REFUSED: a row with an after() timer (a delayed fallback), under a for over data (cases/timer/app.contract)
  ./app.contract:6:9 [type-child-resource] `Avatar` declares `task delay`, and this use is under a `for` over data (line 5): …

REFUSED: a row that reacts to a prop change with a keyed change() task, under a for over data (cases/prop-change/app.contract)
  ./app.contract:7:9 [type-child-resource] `Item` declares `task follow`, and this use is under a `for` over data (line 6): …

3 defect(s) shown
```

### Smallest app that shows it

```text
component Repro
  state rows = ["a", "b"]
  state selected = "a"
  view
    column
      for r in rows key=r
        Item(id=r, selected=selected)

component Item
  props
    id: string
    selected: string
  state tabStop = false
  action sync
    tabStop = selected == id
  task follow key=selected
    change(sync)
  view
    text id tabindex=(tabStop ? 0 : -1)
```

### Expected

At least the keyed `change(action)` form builds under a `for` over data. It has no timer and runs one action per key change in that row's instance, which is the "hear my props change" reaction a reusable component needs.

Ideally `after(ms, action)` and `every(frame, action)` build too. Each would be armed per instance and cancelled when the row retires, with whatever per-frame budget keeps a 10,000-row list cheap. For example, only instances whose gate holds would be armed.

### Why it matters for a UI SDK port

This is the most common reason a port of the UI SDK component library has to restructure a component away from upstream's shape. Components that render in lists, or that callers routinely put in lists, cannot own a timer or react to their own props:

- **Delayed fallbacks and hover timing.** An avatar's delayed fallback can't be used in a list. HoverCard and Tooltip move their delays into a shared "group" component that each screen must render once, outside any `for`.
- **Reacting to a changed prop.** Listbox keeps a stale Tab stop after its value is cleared and restored. Tree can't move focus off a branch its caller collapses. DatePicker can't turn its month when its value is set from outside.
- **Held and paused input.** NumberInput's step buttons don't repeat while held, and its wheel steps can't commit after a pause.
- **Locks applied mid-drag.** Slider and the resizable handles learn of this through a hidden 1 px image whose `load` event stands in for a change task. ImageCropper uses the same trick to learn that its caller kept a change.

The workaround that the diagnostic suggests is to keep the task in the root and pass values and actions down. That turns every such component into two pieces the caller must wire together, and it breaks upstream's API.

### Suggested direction

Admit `change(action)` tasks under a data `for` first, since they are timerless and bounded by commits. Then admit gated `after` and `every` timers per instance, under the same lifetime rules #476 gave child tasks.
