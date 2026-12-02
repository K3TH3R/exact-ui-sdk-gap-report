# Markdown editor atoms: a face update puts the caret at the start, and token fields need a plain field, a text role and pressable parts

**Host:** Web
**Exact commit:** `468e24643` (the same results on `main` at `810c9bc8a`)
**Repro:** [repros/14-editor-atoms](../repros/14-editor-atoms/) — run `EXACT=/path/to/exact ./run.sh`

### What happened

Atoms in the Markdown editor are the nearest thing Contract has to a token field, a text field that holds pills such as mentions and files. Using them for one hits one bug and four limits.

1. **Bug: an `atomFaces` change for an atom already drawn puts the caret at the start of the field.** The repro's `input` action sets the face for `@ada` as the person types. After typing `x` at the end, the caret is at offset 0, and the next character `y` lands at the start: the source becomes `yhi @ada therex`. In `host/web/markup-editor.js:580`, a face change adds `SOURCE` and calls `render()`, but `place()` runs only when the wasm side returns `PLACE`, which it doesn't for a face-only change.
2. **No plain field.** `atoms` is allowed only with `markup="markdown"` (`lower-atom-field`), so a token field also draws every other Markdown construct. In the repro a `# ` line in the field is drawn as a heading (`md-h1`).
3. **No text role.** An atom's role is `button` (the default) or `link`. A token can't be read as text with its name.
4. **No parts.** Exact has no way for a pill to hold a pressable part of its own, such as a remove button, or to say which part of a pill a press reached: `AtomEvent` carries `kind`, `source`, `href`, `start`, `end` and the modifiers (`contract/types/src/decorations.rs:37–49`). This has no repro case.
5. **No copy options.** An app can't choose what a copy writes as plain text, such as the atoms' labels rather than their source, or add `text/html` (read in code, not run: `markup-editor.js:715–716`).

Observed:

```
  caret at the end of "hi @ada there", type "x": the input action sets atomFaces for @ada, which arrives for an atom already drawn
  before: {"text":"hi @ada there","caret":13}; after "x": {"text":"hi Ada@ada therex","caret":0,"pills":1}
DEFECT: the source after typing "x" then "y" at the end
  expected: "hi @ada therexy"
  actual:   "yhi @ada therex"

  a token field (atoms="mention") holding "*word* for @ada" and "# not a heading": {"emphasis":0,"heading":1,"lines":["md-line","md-line md-h1"]}
DEFECT: the field draws no Markdown other than its atoms: [emphasis elements, heading elements]
  expected: [0,0]
  actual:   [0,1]

REFUSED: a field whose atoms are its only markup (atoms without markup="markdown")
  ./app.contract:8:37 [lower-atom-field] `atoms` belongs on a `text` or `textarea` with `markup="markdown"`: an atom is a span of Markdown source (LLP 1045.000)
REFUSED: an atom read as text with its name (role="text")
  ./app.contract:1:25 [lower-atom-style] `atom mention`'s `role` is `button` (the default) or `link`

4 defect(s) shown
```

Typing is driven with Chrome DevTools Protocol `Input.insertText`, after the caret is placed at the end with the Selection API.

### Smallest app that shows it (the bug)

```text
atom mention prefix="@"

component Repro
  state draft = "hi @ada there"
  state faces: AtomFace[] = []
  action edit(v: string)
    draft = v
    faces = [AtomFace(source="@ada", label="Ada", icon="", title="Ada", color="", backgroundColor="", direction="", ariaLabel="")]
  view
    column
      textarea value=draft input=edit markup="markdown" atoms="mention" atomFaces=faces
      text draft
```

Put the caret at the end and type two characters. The second lands at the start.

### Expected

1. A face change keeps the selection where it was.
2. `atoms` on a plain `textarea`, a field whose only markup is its atoms.
3. An atom `role` that reads as text, such as `role="text"` with its label as name.
4. A pill part that a press reaches, or a `part` on `AtomEvent`.
5. A copy option that writes labels as plain text, plus `text/html`.

### Why it matters for a UI SDK port

A port of the UI SDK component library builds TokenInput and TokenInputMenu, its mention and file-chip fields, on atoms:

- **Caret (case 1).** A paste of a token the field hadn't shown yet puts the caret at the start. To avoid face changes at all, the component keeps the faces of every token it has ever shown, about 5.4 KB per use.
- **Plain field (case 2).** The field shows `*word*` in italics, turns `# ` into a heading and continues `- ` lists, where upstream's field is plain text.
- **Role (case 3).** Tokens are announced as buttons, where upstream's are read as text.
- **Parts (case 4).** Tokens have no remove button.
- **Copy (case 5).** There is no `copy="label"`.

### Suggested direction

- Call `place()` after a face-only `render()` in `markup-editor.js` (the bug).
- Allow `atoms` on a field without `markup`, so its source is plain text with atom spans.
- Accept a text role for atoms, and a `part` on `AtomEvent` or a declared pressable part on the atom.
