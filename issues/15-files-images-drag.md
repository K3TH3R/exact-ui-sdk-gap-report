# Files, images and drag: dropped-file metadata, an outer zone's drag end, a page-wide drop guard, an image's natural size, and a computed `accept`

**Host:** Web
**Exact commit:** `468e24643`. On `main`, 89c09a35f (#2175) adds `dragover` and a point to `DragEvent`, and f0bbc2942 (#2195) accepts a drag at `dragenter`. Neither adds file metadata, an outer zone's end or a page guard: every case printed the same results on `main` at `810c9bc8a`.
**Repro:** [repros/15-files-images-drag](../repros/15-files-images-drag/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

1. **An outer drop zone never hears the drag end when an inner zone takes the drop.** The docs say so ("A drop a node takes sends `drop` and no `dragleave` … the drop's action clears what the enter drew, an ancestor's overlay included"). That works when one component owns both zones. A reusable drop-zone component inside another one, or a page-wide zone around a local one, can't know the inner drop happened, so it stays in its "over" state.
2. **A file dropped outside every `drop` node opens in the browser and leaves the app.** The host prevents `dragover`'s default only on a node that takes drops (`host/web/input-glue.js:1289`, `host/web-js/files.js:237`).
3. **A dropped file is a `doc:` handle string only.** It has no name, MIME type or size, and `dragenter` carries no item types or count. A picked file's `Picked` record has these, but a drop doesn't.
4. **`image`'s `load=` hands nothing,** so the natural width and height are unknown without a hidden copy of the image measured with `resize=`.
5. **A file input's `accept` must be a literal** (`lower-picker-accept`), and there is no folder input whose `change` hands the files inside it.

Observed:

```
  a file dragged into an inner drop zone inside an outer zone with dragenter, dragleave and drop: outer after enter: over
DEFECT: the outer zone hears an end of the drag when the inner zone takes the drop
  expected: "idle"
  actual:   "over"

  dragover with a file, defaultPrevented: {"inner":true,"outside":false} (a dragover nobody prevents lets the browser open the dropped file)
DEFECT: a file dragged outside every drop node is kept from opening while drop nodes are mounted
  expected: true
  actual:   false

REFUSED: a dropped file's name (DragEvent.files carries doc: handles only)
  ./app.contract:4:52 [type-not-a-record] `string` has no fields
REFUSED: an image load= action that receives the natural size
  ./app.contract:7:41 [analyze-handler-arity] `load=loaded` calls `loaded` with nothing; declare `action loaded`
REFUSED: a file input whose accept comes from state
  ./app.contract:5:25 [lower-picker-accept] `accept` is a literal, so the bake can bound it: rules/DEFERRED.md admits an unrestricted file input (…); `capture` stays refused and specific `accept` types are bounded to media or the app's `file_handlers`

5 defect(s) shown
```

The drags are synthetic DOM `DragEvent`s carrying a `File`, dispatched in Exact's driven Chromium. The browser opening the file was not observed with a real OS drag; the repro checks the `dragover` default that decides it.

### Smallest app that shows it (case 1)

```text
component Repro
  state outerOver = false
  state outerDrops = 0
  state innerDrops = 0
  action oEnter
    outerOver = true
  action oLeave
    outerOver = false
  action oDrop
    outerOver = false
    outerDrops = outerDrops + 1
  action iDrop
    innerDrops = innerDrops + 1
  view
    column gap=8
      column testId="outer" id="outer" dragenter=oEnter dragleave=oLeave drop=oDrop padding=40
        column testId="inner" id="inner" drop=iDrop padding=20
          text "inner zone"
      text (outerOver ? "over" : "idle") testId="out"
      text "outside every drop node" testId="outside" id="outside"
```

### Expected

1. An ancestor with `dragenter` hears an end of the drag, either `dragleave` or a `dragend`-like event, when a descendant takes the drop.
2. While any `drop` node is mounted, the host prevents the default of a file `dragover` and `drop` anywhere in the page.
3. `DragEvent.files` carries `{ handle, name, type, size }`, as `Picked` does, and `dragenter` carries the dragged item types and count.
4. `load=` can take an image-load record with `naturalWidth` and `naturalHeight`.
5. `accept` can be a value checked at run time against what the app may pick, and a folder input hands the files inside.

### Why it matters for a UI SDK port

In a port of the UI SDK component library:

- **Nested zones.** FileInputPageDropzone and a zone around another zone stay highlighted after a drop on the inner zone, until the next pointer move.
- **Page guard.** A file dropped beside a FileInputDropzone opens in the browser and leaves the app.
- **File checks.** FileInputDropzone can't check a dropped file's size, takes its type from its extension, and can't show whether the dragged files will be accepted.
- **Natural size.** ImageCropper keeps a hidden full-size copy of its image to learn its natural size.
- **Picking.** FileInputTrigger's picker offers every file whatever the caller's `accept` says.

Related items with no repro:

- **Multi-touch.** `host/web-js/pointer.js:71` ignores a second pointer while one is held (read in code, not run). `pinch=` exists on iOS only and is silent on the touch web (#1804; `rules/DEFERRED.md`), so a cropper can't be pinch-zoomed on a touch screen.
- **Colour tools.** Exact has no EyeDropper and no 2D canvas `putImageData`.
- **Image output.** Exact has no way for a library component to produce a cropped image, because `storage.fs.transformImage` belongs to a data module, which a package can't ship.
