# Agents: an action can't tell that the agent made an event or which door called a tool, and a tool call ends after 10 s

**Host:** Web (the agent door, the driver and WebMCP)
**Exact commit:** `468e24643` (the same results on `main` at `810c9bc8a`)
**Repro:** [repros/20-agent-tools](../repros/20-agent-tools/) — run `EXACT=/path/to/exact ./run.sh`

Generated tools for a page's controls are design request 4 in [22-design-requests.md](22-design-requests.md).

### What happened

A component library's agent helpers let an agent read and operate the page and report what changed. Exact's `tool` lines and doors cover a page's own declared actions well. Three things are missing:

1. **No event record says the agent made it.** The driver's tap reaches a `pointerdown` action as `pointerType` `"mouse"`, and `PointerEvent` has no field that names an agent (`contract/types/src/selection.rs:350–366`). A page's change log can't attribute a change to the agent.
2. **Exact has no way for a tool's action to read its door.** Each call's record in `state.intents.calls` names its `door` (`agent`, `web`, `apple`, `android`; `docs/contract-for-agents.md:2596–2601`), but nothing hands it to the action. A page that applies a policy to the browser's agent alone declares a second tool faced for the web, for every tool it restricts. This has no repro case.
3. **A call that waits for the person ends after 10 s** (read in code, not run: `host/web-js/calls.js:20,146–164`). `calls.js:20` sets `BOUND = 10_000`, and `:152` ends a dispatched call as `timeout`. A browser's cancellation after dispatch lets the call run on (`docs/contract-for-agents.md`, "A cancelled call"), so a second call waits behind it and is refused `busy` after `WAIT = 5_000` (`calls.js:146`). The only way to ask the person is the page's own interface; Exact has no prompt the door shows, like App Intents' `requestConfirmation` or WebMCP's `requestUserInteraction`.

Observed (case 1):

```
  the driver's tap on a button: its pointerdown action reads pointerType "mouse", and the record has no field that names the agent
DEFECT: an action can tell that Exact's agent made the press
  expected: true
  actual:   false

1 defect(s) shown
```

### Smallest app that shows it (case 1)

```text
component Repro
  state seen = "nothing yet"
  action down(e: PointerEvent)
    seen = e.pointerType
  view
    column
      button "Buy" testId="buy" pointerdown=down
      text seen testId="seen"
```

Tap Buy with the driver: the page reads `mouse`.

### Expected

1. Each event record carries whether the agent made it, for example `e.agent: bool`, or a `source` field.
2. A tool's action can read the door of the call that runs it.
3. A tool can wait for the person longer than 10 s when it says so; a cancelled call frees the calls behind it; and a tool can ask for confirmation through the door's own prompt.

### Why it matters for a UI SDK port

Upstream's observe helper records a change an agent's press made with the source `agent`. In a port of the UI SDK component library, the change log can't say a change came from the agent. Its tool registration applies one policy to every step a browser's agent takes, asked after the page's own. Its wait for the person ends at 10 s.

### Suggested direction

- Case 1: the driver delivers its own input (`scripts/agent-web.mjs`, `deliverInput`), so it could mark it, and the host could carry that mark onto the record it builds in `host/web-js/events.js` and `pointer.js`.
- Case 2: hand the call's `door` to the action, as an implicit value or a stdlib read valid inside a tool's action.
- Case 3: let a tool declare a longer bound than `BOUND` (`calls.js:20`), stop a cancelled call's waiters at `:146`, and add a confirmation the door renders.
