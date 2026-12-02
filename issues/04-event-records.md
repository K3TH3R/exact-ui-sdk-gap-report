# Event records: say where a key or pointer event came from and what already happened to it

**Host:** Web (the records are shared, so every host)
**Exact commit:** `468e24643` (records and the cited host code unchanged on `main` at `810c9bc8a`)
**Repro:** [repros/04-event-records](../repros/04-event-records/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

Contract's event records (`contract/types/src/selection.rs`) carry a key or a pointer and its modifiers. They don't carry the facts a composite widget needs to share keys and pointers with the controls inside it and around it:

- **Where the event came from.** `KeyboardEvent` and `PointerEvent` have no `target`, so a container can't tell a key from a text field inside it from a key on itself, or a press on a chip from a press on the space around it.
- **What already happened to it.** No record has `defaultPrevented`, a `press`'s `MouseEvent` included, so a widget can't leave alone a key, wheel turn or click that a handler around it already took.
- **What produced it.**
  - A `press` action's `MouseEvent` has no `detail` (0 for a keyboard or script activation), no `pointerType` and no `isTrusted`.
  - `hover=` hands only a bool, so it has no pointer type and no entry point.
  - `PointerEvent` has no `movementX` or `movementY`, no `width` or `height` (a pointer assistive technology makes up has neither) and no `isPrimary`.
  - No record has `getModifierState`, so Caps Lock can't be read.
- **A record built in Contract.** `KeyboardEvent(key="a", …)` is refused, so a function that takes the event can't be called with a key a component makes up, such as a replayed one.
- **The four remaining behaviours:**
  - `stopPropagation()` in a key action stops Exact's handlers but not the DOM event. `host/web-js/commands.js:23–26` sets `$stopped`, and `docs/contract-grammar.md` calls it "the handler's stop for Exact's key handlers". A page listener above the widget still hears the key.
  - A `pointercancel` action hears three different ends of a held pointer as one record, with nothing to tell them apart (`host/web-js/pointer.js:46–66`): the pointer leaving the window, the window's `blur`, and a real `pointercancel`. No pointer capture is taken, so a drag ends when a mouse leaves the window.
  - A drag whose element renders under another parent never ends. The repro's card moves from one list's keyed `for` to another's in its own `pointermove` action; the mouse is lifted over it, and neither `pointerup` nor `pointercancel` reaches any action. A sortable list or a board that moves the dragged card between lists therefore keeps it where it was until the drop.
  - Every `contextmenu` that reaches a handler is prevented (`host/web-js/events.js`, `onContextmenu`), so an element that only listens can't leave the browser's menu to a mouse's right-click.

Observed:

```
builds: control: the fields the event records have today (cases/control/app.contract)

REFUSED: KeyboardEvent.defaultPrevented
  ./app.contract:4:14 [type-unknown-field] `KeyboardEvent` has no field `defaultPrevented`; available fields: `key`, `shiftKey`, `ctrlKey`, `altKey`, `metaKey`, `code`, `repeat`, `isComposing`
REFUSED: KeyboardEvent.getModifierState("CapsLock")
  ./app.contract:4:14 [syntax-method-call] `.getModifierState(…)` is a method call: `.` reads a record's field, and `getModifierState` is not one of the methods Contract has (`contract vocab getModifierState` says what is)
REFUSED: KeyboardEvent.target, the element the key came from
  ./app.contract:4:14 [type-unknown-field] `KeyboardEvent` has no field `target`; …
REFUSED: MouseEvent.detail on press (0 for a press with no pointer)
  ./app.contract:4:11 [type-unknown-field] `MouseEvent` has no field `detail`; available fields: `shiftKey`, `ctrlKey`, `altKey`, `metaKey`, `clientX`, `clientY`
REFUSED: MouseEvent.pointerType on press
  ./app.contract:4:14 [type-unknown-field] `MouseEvent` has no field `pointerType`; …
REFUSED: a PointerEvent payload on hover=
  ./app.contract:6:16 [analyze-handler-arity] `hover=h` calls `h` with whether the pointer is over, `hovered` (bool); declare `action h(hovered: bool)`
REFUSED: PointerEvent.movementX
  ./app.contract:4:17 [type-unknown-field] `PointerEvent` has no field `movementX`; available fields: `offsetX`, `offsetY`, `button`, `buttons`, `pressure`, `pointerType`, `pointerId`, `clientX`, `clientY`, `shiftKey`, `ctrlKey`, `altKey`, `metaKey`
REFUSED: PointerEvent.target, the element pressed
  ./app.contract:4:11 [type-unknown-field] `PointerEvent` has no field `target`; …

DEFECT: stopPropagation() in an inner key action: [outer Contract key handler, a document keydown listener]
  expected: ["0",0]
  actual:   ["0",1]

  the pointercancel action's record for: the pointer leaving the window, the window's blur, a real pointercancel = ["cancel(buttons=0,type=mouse)","cancel(buttons=0,type=mouse)","cancel(buttons=0,type=mouse)"]
DEFECT: how many of those three ends an action can tell apart
  expected: 3
  actual:   1

  contextmenu actions heard: 1
DEFECT: a contextmenu whose action does not call preventDefault(): the DOM event's defaultPrevented (the browser menu opens)
  expected: false
  actual:   true

  a mouse pressed on a card, moved 10 px (its action moves the card to the other list's keyed for), moved over it and lifted: down 1 up 0 cancel 0
DEFECT: the drag hears an end, a pointerup or a pointercancel
  expected: true
  actual:   false

17 defect(s) shown
```

The five newer refusals, abridged (each names the record's fields as above):

```
REFUSED: PointerEvent.width and height … [type-unknown-field] `PointerEvent` has no field `width`
REFUSED: PointerEvent.isPrimary … [type-unknown-field] `PointerEvent` has no field `isPrimary`
REFUSED: MouseEvent.isTrusted on press … [type-unknown-field] `MouseEvent` has no field `isTrusted`
REFUSED: MouseEvent.defaultPrevented on press … [type-unknown-field] `MouseEvent` has no field `defaultPrevented`
REFUSED: a KeyboardEvent record built from its fields … [type-unknown-function] `KeyboardEvent` is not in the stdlib roster and is not an action; data comes from a `resource`
```

The pointer ends are dispatched as synthetic DOM events in Chromium through Exact's driver: `pointerout` with no `relatedTarget`, the window's `blur`, and `pointercancel`. The drag is real mouse input through the DevTools protocol (`Input.dispatchMouseEvent`), and the `contextmenu` a cancelable synthetic `MouseEvent`.

Three related requests for what Exact has no form of, so they have no repro case:

- **Exact has no way for a key handler to read its source field's selection.** `KeyboardEvent` carries the key, its modifiers, `code`, `repeat` and `isComposing` only (`contract/types/src/selection.rs:278–290`), while `InputEvent` carries `selectionStart` and `selectionEnd`. The port needs it so a key handler can decide whether ArrowLeft at the start of the text should leave the field, without guessing from earlier events.
- **Exact has no way for a key handler to read the writing direction its element inherits.** The record has no such field (same lines), though the host reads the computed direction for its own radio groups (`host/web/input-glue.js:72`). The port needs it so Menubar, Tree, Slider and the other arrow-key widgets follow the page's `dir`, not only a prop the caller passes.
- **Exact has no capture-phase `pointerdown` handler.** Pointer events bubble from the node pressed, and only keys have a capture-phase handler, `keycapture` (`docs/contract-grammar.md:2227–2229`). So a child's `stopPropagation()` keeps a press from every ancestor, and the port's root that tracks keyboard against pointer use can't hear a press on a part that stops its `pointerdown`.

### Smallest app that shows it

```text
component Repro
  state seen = false
  action k(name: string, e: KeyboardEvent)
    seen = e.defaultPrevented
  view
    button "B" key=k
```

### Expected

- `KeyboardEvent` carries:
  - `target`, the ID of the element the key came from, or a kind such as `field` or `composite`
  - `selectionStart` and `selectionEnd` when that element is a text field
  - `defaultPrevented`
  - the inherited `direction`
  - a lock-key state, either `getModifierState` or `capsLock`
- `PointerEvent` and `WheelEvent` carry `defaultPrevented`. `PointerEvent` also carries `target`, `movementX` and `movementY`, `width` and `height`, and `isPrimary`.
- `press`'s `MouseEvent` carries `detail`, `pointerType`, `defaultPrevented` and `isTrusted`.
- `hover=` can take an optional second `PointerEvent` parameter.
- A container can take `pointerdown` in the capture phase, for example `pointerdowncapture=`.
- Contract can build a `KeyboardEvent` record from its fields, as it builds a shape.
- `stopPropagation()` in a key action also stops the DOM event. If that is not wanted, the event section of the grammar says plainly that it doesn't.
- A pointer end says why it ended (`cancel`, `blur`, `left-window`, `lost-capture`), and a drag can keep the pointer past the window edge, as `setPointerCapture` does.
- A drag keeps reaching the component when its element renders under another parent: the rest of its moves and its lift, or its capture. (Carrying `aria-owns`, issue 05, would let one parent render every card instead.)
- A `contextmenu` whose action doesn't call `preventDefault()` keeps the browser's menu.

### Why it matters for a UI SDK port

These are the facts that a port of the UI SDK component library's composite widgets reads from the DOM event:

- Toolbar, Carousel and Combobox decide which keys and presses are theirs.
- NumberInput and PasswordInput tell a keyboard activation from a pointer press.
- PasswordInput warns about Caps Lock.
- Menubar, Tree, Slider and the other arrow-key widgets follow the page's direction.
- HoverCard, NavigationMenu and Menubar treat touch differently from a mouse.
- A scrub area keeps stepping past the screen edge.
- A drag helper and press-and-hold buttons tell a primary touch, a pointer a screen reader made up and a script's click apart, and leave a mouse's right-click menu alone.
- Sortable lists and boards show the dragged card in the list it would drop into.
- A root that tracks keyboard against pointer use hears a press on a part that stops its `pointerdown`.

Without them the port either guesses from earlier events, which races when two keys arrive before a field reports its caret, or takes a prop the caller must keep in sync. Where neither works, it diverges from upstream. Each of these was observed while porting.

### Suggested direction

The web host already has every one of these on the DOM event it turns into the record (`host/web-js/events.js`, `host/web-js/pointer.js`). The host already reads the computed direction for its own radio groups (`host/web/input-glue.js:72`), and GPU canvases already take pointer lock (`host/web/gpu-glue.js`). Adding optional fields to the records and filling them where the host can seems additive. Native hosts can leave the fields at a neutral value where the platform has no equivalent. For the `contextmenu`, `onContextmenu` could leave the default unless the action calls `preventDefault()`, as the key path does. For the moved drag, the host could hold the pointer on the element that first took it until the lift, and deliver that lift to the action of the element now rendered in its place.
