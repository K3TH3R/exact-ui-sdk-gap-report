# UI SDK on Exact: support gaps

**Host:** Web first (most items are Contract-level, so every host)
**Exact commit:** `468e24643`, checked against `main` at `810c9bc8a`

### Context

These are proposals for the Exact team to read, not filed issues. They cover what Exact would need for a long-term port of the vercel-labs/ui component library to run on it. The port covers 54 upstream components and their helpers: fields, buttons, overlays, menus, listboxes, trees, date and number inputs, sliders, carousels, a token field, and the focus, drag, motion, storage, shortcut and agent helpers. Each component is held to upstream's behaviour by differential tests and by browser checks in Exact's driver.

Where the port can't match upstream, the cause is usually one of the items below. Each draft has a standalone one-command repro (`EXACT=/path/to/exact ./run.sh`) that prints what it observed. Everything was observed on the web JS target at `468e24643`, and every repro was run again on `main` at `810c9bc8a`.

Supported scope: the port matches upstream for realistic use that the target can provide. Behaviour that would mean rebuilding a missing platform API, such as Intl itself, behaviour that depends on one browser engine's quirks, and behaviour that arises only from rare or malformed input are documented gaps in the port. They are not asks here.

The drafts fall into four groups: this overview (00); defects and limits, ranked by how much they block a full port (01, 03–16 and 18–21; 17's items moved to 22); a comment for #1110 (02); and design requests, where Exact behaves as it does on purpose (22).

### Defects and limits, ranked by how much they block a full port

- **01. Per-row tasks**: a component under a `for` over data can't own a keyed `change` task or a timer (`type-child-resource`). This blocks the commonest component shapes: anything that reacts to its own props or times something and is used in a list.
- **03. Compound components and library packages**: a slot fill can't `inject` what the receiving component provides, a library editor can't take its caller's atom kinds, a package can't declare its `data-*` words, and an action prop can't answer its caller.
- **04. Event records**: key, pointer and press events lack `target`, `defaultPrevented`, `detail`, `isTrusted`, `isPrimary`, pointer size and type, `movementX` and lock-key state, and a key record can't be built. `stopPropagation()` doesn't stop the DOM event, pointer ends can't be told apart, a drag whose element moves never ends, and every heard `contextmenu` is prevented. Exact also has no field selection or inherited direction on a key record, and no capture-phase `pointerdown`.
- **05. ARIA attributes Contract refuses**: `aria-multiselectable`, `-autocomplete`, `-posinset`/`-setsize`, `-rowcount`/`-rowindex`, `-readonly`, `-roledescription`, `-owns`, `aria-checked="mixed"`, `hidden="until-found"` with `beforematch`, a plain `time` date.
- **06. Absent attribute values**: an ARIA attribute or field hint bound to `""` is written empty, and a bool ARIA attribute can't be left out.
- **07. Focus, dismissal and links**: `preventScroll`, `focusout` without IDs, Shift+arrow in radiogroups, a refusable dialog `cancel`, a popover's exit animation on Escape or `hidePopover`, links without `href`, activating and hearing links, unfocusable key handlers. Exact also has no close reason on `ToggleEvent`.
- **08. Evaluation and traps**: a child's `derive` is evaluated at every read, trapped actions fail silently, and a `for` subject trap poisons the page.
- **09. Expansion bugs**: a caller's action is captured by the component's own `let` of the same name, and an action prop called from a task fails to infer when its owner has props.
- **10. Lists, scrollers and measurement**: virtualized options exposed as generic, a focused last row short of the end, `scrollIntoView` needing a literal id, `scrollMetrics` for textareas only, `scrollBy` unable to scroll the document, a WebKit ResizeObserver loop error.
- **11. Standard library for component libraries**: Intl options, locale-aware matching, `indexOf` from an offset, `sqrt`/`cbrt`/`atan2`/`exp`, a fold.
- **12. Text fields and IME**: no non-composing event after a commit, no `keyCode`, a bound `value` not rewritten by other actions (follow-up to #1733), `rangeFrame` on `input`.
- **13. Styling**: logical properties and position areas, anchor positioning, `visibility` in transitions and keyframes, viewport units in `translate`, numeric custom properties, an `option` on a CSS property, `-webkit-touch-callout`, an exit that can't turn back.
- **14. Markdown editor atoms**: a face update moves the caret to the start (bug), and there is no plain field and no text role. Exact also has no pressable part in an atom.
- **15. Files, images and drag**: dropped-file metadata, an outer zone's drag end, a page-wide drop guard, an image's natural size, a computed `accept`.
- **16. Driver**: `tree --ax` orientation and numeric states, a fragment link leaving the driven page, `prefer safe-area` not reaching `exactViewport()`, session-carrying test requests.
- **17. Keyboard shortcuts**: moved to design request 2 in 22.
- **18. Rendering on the server**: a `selectionchange=` handler stops a page rendering (bug), a `portal` rebuilds the page at takeover, the takeover briefly gives every cell a tab stop, a first visit misses the colour-scheme hint, and kept state waits for the reader's first press.
- **19. Persisted state**: the initial value is kept at mount and can't be removed, every app on an origin shares the key, two tabs writing at once swap values (bug), and a failed write is silent. Exact also has no cookie-backed `persist` and no named key.
- **20. Agents**: no record says the agent made an event, and a call waiting for the person ends at 10 s. Exact also has no way for a tool's action to read its door.
- **21. Page facts**: the page's language is empty without strings tables. Exact also has no read of an element's language, the document's direction, a canonical language tag, `any-pointer` or the visual viewport.

Concrete bugs that may be quickest to fix in isolation:

- the `selectionchange=` server render (18; a one-line guard)
- a child derive evaluated per read (08)
- the `for`-subject poison (08)
- expansion name capture (09)
- type inference with owner props (09)
- the `listitem` wrapper role (10)
- the kept-row end-of-list offset (10)
- the atom face caret (14)
- dialog `cancel` `preventDefault` (07)
- the `tree --ax` numeric state (16)
- `prefer safe-area` and `exactViewport()` (16)
- the default `tabindex="0"` at takeover (18)
- the storage event's stale value across two tabs (19)
- `contextmenu` always prevented (04)

### A comment for #1110

- **02. Inline expansion size**: `fn` bodies and action-to-action calls are still expanded per site, and `lower-fn-size` caps composition. Branches on literal props are pruned on `main` (eee709cfe). Written as a comment on #1110, not a new issue.

### Design requests

- **22. Design requests from a UI SDK port**: four things Exact does on purpose, each with the options we can see: a layer that stays usable over a modal dialog; shortcut rules modelled on upstream's shortcut manager; cookies in the per-request server render; generated tools for a page's controls.

### Already resolved upstream

These were found in the same port and are already in Exact at the pin:

- modal dialog exit animations and viewport positioning (856746450)
- two-factor `scale` (0bc61610a)
- `exactViewport().prefersReducedMotion` (a3c3170bc)
- `answer fetch … after <ms>` for holding a test reply (82be4bdc8)
- `exactViewport().pointer` for a coarse-pointer hit slop (a3c3170bc)

And on `main` after the pin:

- a branch on a literal prop pruned at each use (eee709cfe, #2279)
