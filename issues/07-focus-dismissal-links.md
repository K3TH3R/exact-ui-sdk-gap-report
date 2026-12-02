# Focus, dismissal and links: `preventScroll`, `focusout` without IDs, refusable dialog `cancel`, close reasons and exits, and links a widget can activate or hear

**Host:** Web
**Exact commit:** `468e24643` (the code paths below are unchanged on `main` at `810c9bc8a`)
**Repro:** [repros/07-focus-dismissal-links](../repros/07-focus-dismissal-links/) — run `EXACT=/path/to/exact ./run.sh`

A layer that stays usable over a modal `dialog` is design request 1 in [22-design-requests.md](22-design-requests.md).

### What happened

Overlays and composite widgets manage focus and dismissal themselves. Exact gives them `focus(id)`, `focusout`, `toggle`, `cancel` and `link`, but each one stops short of what the matching DOM API gives. Nine gaps are cases in the repro:

1. **`focus(id)` always scrolls.** `host/web-js/commands.js:31–32` calls `.focus()` with no options. The host uses `preventScroll` internally (`host/web/input-glue.js`, `group-glue.js`), but an action can't ask for it.
2. **`focusout` can't tell inside from outside when the new element has no `id`.** `relatedTarget` is `some("")` for an ID-less element whether it is inside the container or outside it (`host/web-js/events.js:201`).
3. **Shift with an arrow in a `radiogroup` of `button role="radio"` moves the choice.** `host/web/input-glue.js:262–264` skips Meta, Control and Alt but not Shift. A group that handles its own keys can't opt out.
4. **`preventDefault()` in a dialog's `cancel` action does not refuse the close.** The DOM `cancel` event is cancelable, but Exact's command reaches only key and `pointerdown` events (`host/web-js/commands.js:18–22`). The dialog closes, and the page's own listener sees `defaultPrevented: false`.
5. **A popover's `-exact-exit-animation` plays only when an `if` removes it.** Escape, a press outside, its invoker and `hidePopover` hide it at once, with no exit `animationstart`, so a popover dismissed the browser's way can't animate out.
6. **A `link` whose `href` is `""` loses its role, and an authored `role="link"` is not written either.** A disabled link written as `href="" role="link" aria-disabled="true"` reads as plain text. The same `a` element is kept as `href` empties and fills, so the problem is only the role.
7. **No action activates a link by `id`,** following its `href` as a press would. There is no `click` command, as the DOM's `HTMLElement.click()`, and `openURL` takes only absolute URLs (`main`'s 102440e15 adds `target="_self"` for same-tab redirects; it still takes a URL, not an element).
8. **A `press` around a link never hears the link's click,** whether the click comes from a tap or from a script's `a.click()` (`host/web-js/events.js:107,126`). A menu can't close after one of its links is followed. Per #2010, a `press` *on* a link replaces `href` by design; this case is about an ancestor hearing it.
9. **An element with a `key` handler is always focusable.** `tabindex=-1` keeps it out of the Tab order, but a click or a script still focuses it (`docs/contract-grammar.md`, "makes the element focusable"). A disabled composite part can't leave focus entirely.

Observed:

```
DEFECT: focus("far") on a button 3000px below: [focused, page scrollTop] (no way to ask for preventScroll)
  expected: ["far",0]
  actual:   ["far",2172]

  focusout relatedTarget, focus moved to an id-less button inside: relatedTarget is some(""); to an id-less button outside: relatedTarget is some("")
DEFECT: focusout can tell focus that stayed inside from focus that left
  expected: true
  actual:   false

DEFECT: Shift+ArrowRight in a radiogroup of button role="radio": [picked, focused] (left to the browser)
  expected: ["0","r0"]
  actual:   ["1","r1"]

DEFECT: Escape on a modal dialog whose cancel action calls preventDefault()
  expected: {"open":true,"status":"cancel 1 close 0","domCancel":{"cancelable":true,"defaultPrevented":true}}
  actual:   {"open":false,"status":"cancel 1 close 1","domCancel":{"cancelable":true,"defaultPrevented":false}}

DEFECT: exit animationstart events as a popover="auto" with -exact-exit-animation is hidden by Escape, by hidePopover, and removed by an if
  expected: {"Escape":1,"hidePopover":1,"an if removing it":1}
  actual:   {"Escape":0,"hidePopover":0,"an if removing it":1}

DEFECT: a link whose href is "" with role="link" aria-disabled="true" (a disabled link): the authored role
  expected: "link"
  actual:   null

REFUSED: an action that activates a link by id (as a press on it would)
  ./app.contract:4:7 [type-unknown-command] `click` is not a host command; the hosts answer blur, copyText, … focus, … openURL, … showPopover, hidePopover, …

DEFECT: press on a column around a link: [after the link's click() from a script, after a tap on the link]
  expected: ["1","2"]
  actual:   ["0","0"]

DEFECT: an element with a key handler and tabindex=-1 (meant to be out of focus while disabled): focusable by script
  expected: "BODY"
  actual:   "sel"

9 defect(s) shown
```

The repro blocks the link's navigation in the capture phase, because following a fragment link in the driven page leaves the agent adapter (see issue 16, test driver).

Two related requests for what Exact has no form of, so they have no repro case:

- **Exact has no close reason on `ToggleEvent`.** It carries `oldState` and `newState` only (`contract/types/src/selection.rs:223–229`; `docs/contract-grammar.md:3589`), so a popover can't learn whether Escape, a press outside, its invoker or `hidePopover` closed it. The port needs it for DatePicker, which reconstructs why its dialog closed from its own key, press and focus bookkeeping and misreads a script's `hidePopover`, and for a popup of an app's own that should tell its caller why it closed.
- **Exact has no way to hear a press outside a manual popover.** `showPopover`'s `source=` makes only the invoker (`docs/contract-grammar.md:3589`), so it doesn't count as inside an auto popover for light dismiss. A combobox whose list is a manual popover stays open after a press outside on a control that keeps focus in its field, and a swipe row can't close at a press outside its list.

### Smallest app that shows it (case 4)

```text
component Repro
  state cancels = 0
  state closes = 0
  action refuse
    cancels = cancels + 1
    preventDefault()
  action closed
    closes = closes + 1
  view
    column
      button "Open" command="show-modal" commandfor="d"
      text `cancel ${cancels} close ${closes}`
      dialog id="d" cancel=refuse close=closed aria-label="Keep open"
        text "Escape should not close me"
        button "Inside"
```

### Expected

- `focus(id)` takes a `preventScroll` option.
- `focusout`'s record says whether the new target is inside the element, for example `e.within: bool`.
- The host leaves Shift with an arrow to the browser, or a radiogroup can opt out of host arrow handling.
- `preventDefault()` in `cancel` refuses the close request.
- `ToggleEvent` carries a reason: `escape`, `light-dismiss`, `invoker` or `script`.
- A popover plays its `-exact-exit-animation` when the browser or `hidePopover` hides it, staying in the top layer while it plays, as it does when an `if` removes it.
- An empty-`href` link writes its authored `role`.
- An action can activate a link by `id`.
- An ancestor can hear a link's click without taking over navigation.
- An element with a key handler can be made unfocusable.

### Why it matters for a UI SDK port

Each gap affects specific components in a port of the UI SDK component library:

- **`preventScroll`:** Listbox and Slider move focus with every key or press, and the page jumps.
- **`focusout` without IDs:** Popover decides "focus left" by an ID-prefix convention plus a press guard.
- **Shift with an arrow:** SegmentedControl swallows Shift+arrow rather than leave it to the browser.
- **Refusable `cancel`:** A non-dismissible Drawer closes on Escape and has to reopen at once, which flashes a frame.
- **Exits:** Popover, Menu, Tooltip and HoverCard leave at once where upstream's animate out, and a popup that should animate out has to close through its own actions, so an auto popover's light dismiss can't animate.
- **Links:** Toolbar's disabled link is a different element from its enabled one. Tree's Enter on a link item follows nothing. NavigationMenu stays open after a link a script activates.
- **Focusable key handlers:** A disabled ImageCropper's handles still take focus.

### Suggested direction

Most of these forward a DOM option or field the web host already has:

- `focus(id, { preventScroll })`
- `FocusEvent.within`
- `cancelable` honoured in the `preventDefault` command
- a reason recorded by the host's own popover glue
- the exit path an `if` removal already takes (keep the element in the top layer while `-exact-exit-animation` plays), run from the popover's `beforetoggle` to closed as well

The link items need a `click(id)`-style command, and a way for `press` on an ancestor to observe a link's activation without calling `preventDefault` on it.
