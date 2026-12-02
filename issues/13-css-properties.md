# Styling: logical properties and position areas, anchor positioning, `visibility` in transitions and keyframes, viewport units in `translate`, numeric custom properties, an `option` on a CSS property, `-webkit-touch-callout`, and an exit that turns back

**Host:** Web (the lowering is shared, so every host)
**Exact commit:** `468e24643` (unchanged on `main` at `810c9bc8a`; ca148b0bb there admits viewport units in grid tracks, not in `translate`)
**Repro:** [repros/13-css-properties](../repros/13-css-properties/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

Exact admits a verified subset of CSS. A component library needs these pieces of CSS that sit outside it:

- **Writing-direction-aware layout.** Logical properties such as `padding-inline-start` and logical `position-area` values such as `block-end span-inline-end` are refused. The message for logical areas says the native top layers don't implement them.
- **Anchor positioning.** `anchor-name` and `position-anchor` are refused, so a popover is always placed against its invoker (`contract/lower/src/values.rs:295`).
- **A delayed reveal or hide in CSS.** `visibility` is refused in `transition` and in `keyframes`.
- **Viewport-relative motion.** `translate` takes px, a box percentage or a `calc()` of the two. Viewport units and `min()`/`max()` are refused.
- **A numeric custom property.** A custom property must be one length, and `opacity` reads only a design token, never `var(--x)`.
- **An unset property.** A custom property bound to an `option` leaves the property out for `none`, but a CSS property such as `top` refuses an `option` (`lower-attr-type`), so a part can't leave a declaration out as upstream's style helper does.
- **`-webkit-touch-callout`** is refused, though `user-select` is admitted, so a press-and-hold button can't keep iOS's callout from opening.
- **An exit that turns back.** An element an `if` brings back while its `-exact-exit-animation` plays mounts a second copy beside the leaving one, which plays its exit to the end, where a CSS transition turns around on the same element.

Observed:

```
builds: control: the physical forms Contract accepts today (cases/control/app.contract)

REFUSED: a logical property: padding-inline-start
  ./app.contract:4:16 [lower-unknown-attr] `text` has no attribute `padding-inline-start`; CSS's logical `padding-inline-start` is not admitted: write `padding-left` in a left-to-right flow
REFUSED: CSS anchor positioning: anchor-name / position-anchor
  ./app.contract:4:18 [lower-unknown-attr] `button` has no attribute `anchor-name`
  ./app.contract:5:16 [lower-unknown-attr] `text` has no attribute `position-anchor`
REFUSED: a logical position-area: block-end span-inline-end
  ./app.contract:5:36 [lower-css-position-area] `position-area="block-end span-inline-end"`: exact2 places an invoker's popover in a subset of CSS `position-area`: none, bottom span-right, … bottom right. Logical areas and other spellings are not implemented by the native top layers
REFUSED: visibility in a transition (a delayed reveal)
  ./app.contract:5:57 [lower-attr-value] `transition="visibility 0s 600ms"`: `visibility` is not a supported transition property: transitions animate translate, scale, rotate, opacity; …
REFUSED: visibility in keyframes
  ./app.contract:2:18 [lower-keyframe-property] `visibility` cannot animate: keyframes take opacity, translate, scale, rotate, … (LLP 1055.000 D6, D15; LLP 1062 D9; LLP 1019 §13 D10)
REFUSED: a viewport unit in translate
  ./app.contract:4:14 [lower-attr-value] `translate="0 50vh"` is not a valid `translate`: expected one or two lengths, each px (unitless zero allowed), a percentage of the box, or a calc() of px and a percentage such as calc(50% - 12px), then an optional z length in px
REFUSED: min() in translate
  ./app.contract:4:14 [lower-attr-value] `translate="0 min(100px, 50%)"` is not a valid `translate`: …
REFUSED: a custom property holding a number
  ./app.contract:4:25 [lower-attr-value] `--dragging="1"`: a custom property's value is one length: px, rem, a percentage, a viewport unit, env() without a fallback, var(), or calc(), min(), max() or clamp() of these; …
REFUSED: opacity reading a custom property
  ./app.contract:4:35 [lower-attr-value] `opacity="var(--line)"`: `--line` is a custom property a node declares, which a length (`padding`, `width`, …) or another declaration reads; `opacity` names a token of the design (`var(--name)` of a token, or a role)
REFUSED: a CSS property bound to an option, none leaving it unset, as a custom property takes one
  ./app.contract:7:14 [lower-attr-type] `top` takes a number or a string; this expression is `option<string>`
REFUSED: -webkit-touch-callout, as user-select is accepted
  ./app.contract:3:38 [lower-unknown-attr] `button` has no attribute `-webkit-touch-callout`

  a text with a 2 s -exact-exit-animation removed by an if and brought back during its exit: ["opacity 1, inert","opacity 1"]
DEFECT: it takes back the leaving element, so one copy is on the page
  expected: 1
  actual:   2

12 defect(s) shown
```

The keyframes case also prints a follow-on `lower-animation-name` error, because the refused keyframes are dropped.

### Smallest app that shows it

```text
component Repro
  state open = false
  view
    column
      text "x" padding-inline-start=8
      text "y" visibility=(open ? "visible" : "hidden") transition="visibility 0s 600ms"
```

### Expected

On the web each is plain CSS that Chromium and WebKit support:

- logical properties (`padding-inline-*`, `margin-inline-*`, `inset-inline-*`)
- logical `position-area` values, mapped to physical areas by the element's direction on hosts whose top layer is physical
- `anchor-name` and `position-anchor`, or a `showPopover` source that positions without becoming the invoker
- `visibility` as a discrete transition and keyframe property
- viewport units and `min()`/`max()` in `translate`
- unitless numeric custom properties that `opacity` can read
- an `option` on any CSS property, `none` leaving it out, as on a custom property
- `-webkit-touch-callout`, beside `user-select`
- an element brought back during its exit takes the leaving element back and plays its entrance from where the exit reached

### Why it matters for a UI SDK port

In a port of the UI SDK component library:

- **Right-to-left layouts.** Tree indents from the side a `direction` prop names. Popover, Menu, Combobox, Autocomplete and TriggerMenu align their lists to a physical edge, so in right-to-left text the list starts at the wrong side.
- **Anchoring.** DatePicker aligns its dialog with its button rather than with its start field.
- **Hover delays.** Tooltip and HoverCard run their show delay on a shared frame clock that a group component renders once per screen. With `visibility` they could wait it out in CSS, as upstream does.
- **Hiding scrollbars.** ScrollArea's scrollbars stop taking presses as soon as their fade starts, not when it ends.
- **Viewport sizes.** Drawer sizes its dialog to the window and measures a full-size box's `resize` to learn the viewport and root font size. It needs this to rest at a fraction of the screen or a rem snap point.
- **Numeric flags.** ImageCropperGrid shows its lines during a drag by drawing them with a length the cropper sets to `1px` or `0px`, because a numeric flag can't reach `opacity`.
- **Unset properties.** The style helper binds a property's initial value, such as `top="auto"`, where upstream's leaves an undefined declaration out.
- **Long press.** HoldButton and RepeatButton can't keep iOS's callout from opening during a hold.
- **Presence.** An element animating out that comes back shows twice, so the presence helper keeps leaving keys in a list of its own and fades them with an `opacity` transition instead of `-exact-exit-animation`.

A related request for what Exact has no form of, with no repro: Exact has no way for a component to style the document or the elements above it. A Resizable drag can't set the cursor, turn off text selection or block iframes' pointer events for the whole page while it lasts. `cursor` inherits, so only the app root can set it.
