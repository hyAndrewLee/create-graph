# Create Graph

A portable skill for drawing **interactive diagrams with nested scopes and selectable paths**. Boxes mean *part of*; labeled arrows explain *what happens next*, *what depends on what*, or *who calls whom*. Those meanings are not interchangeable. When multiple connections run between the same containing boxes, their original endpoint names are shown and selectable on the drawing.

## Try it

Open [`examples/batch.html`](examples/batch.html) from a local copy in your browser. On GitHub, choose **Download raw file** first: the file view shows source, not the interactive diagram. The single HTML file contains both synthetic examples, runs offline, and does not execute either workflow.

- The diagram opens with **every block expanded and all paths visible**. Fold a group or select a route only when you want a narrower view.
- Wheel to zoom **at the pointer**; Shift + wheel to pan sideways; left-drag an item or the paper to move the view. A click without a drag selects. On touch, swipe or use the zoom controls.
- The **Minimap** stays in the corner of the chart on desktop, phone, and in full view. Its outline shows where you are. Click the minimap to recenter, or focus it and use the arrow keys. A scenario button frames the whole route, from its first input to its last outcome. An inspector link frames a connection with both endpoints, or a block with its immediate neighbors. The camera keeps your zoom if everything fits; otherwise it zooms out just enough to keep the selection clear of the minimap. The layout stays put. Reduced motion makes the move instant.
- **Fit** shows the whole drawing; **Fill window** gives it more room. Escape leaves full view, clears a selection, or returns to all paths. The inspector shows the meaning behind the selected item.
- For Pi, put the repository in a skills directory under the name `create-graph` (for example `~/.pi/agent/skills/create-graph` if it does not already exist), then `/reload`. Try `/skill:create-graph Draw our intake process, its two outcomes, and the worker that owns each step.` The instructions also work in hosts that support `SKILL.md`.

## Examples

### 1. Batch admission: what happens when a schema check fails?

```text
/skill:create-graph Draw a batch intake process. The intake worker reads the header and checks its schema. On a match, the load worker writes the records. On a mismatch, send the batch to review without writing it. Show both paths.
```

Select **Accepted batch**, then **Needs review**. Both paths start at **Read header → Check schema**. Only the first reaches **Write records**. Select the **schema mismatch** arrow to see its exact endpoints, even when the validation function is folded.

[![Batch admission with the schema-mismatch branch selected](examples/screenshots/desktop/batch-branch.png)](examples/screenshots/desktop/batch-branch.png)

[Batch model (JSON)](examples/models/batch.json) · [Phone screenshot](examples/screenshots/narrow/batch-branch.png)

### 2. Worker handoff: who calls whom?

```text
/skill:create-graph Draw two peer workers. Triage reads a request and checks its scope. If the scope is clear, the build worker starts the task. Otherwise triage asks for clarification. Show the handoff without nesting one worker inside the other.
```

Select **Compare: Worker handoff** below the diagram. Choose **Ready to assign** to follow **Check scope → Start task**. Switch to **Needs clarification**: the request ends at **Clarify brief**, and the build worker never starts. The enclosing **Assignment** box shows what the workers belong to; the arrow shows who hands work to whom.

In **All paths**, select either **Read brief → Start task** or **Check scope → Start task** on the drawing for that pair’s details. Fold both workers and select **2 connections** to list both pairs. Selecting a pair in that list reopens the workers and frames the connection.

[![Worker handoff overview with the two original pairs named between the workers](examples/screenshots/desktop/handoff-overview.png)](examples/screenshots/desktop/handoff-overview.png)

[Handoff model (JSON)](examples/models/handoff.json) · [Phone screenshot](examples/screenshots/narrow/handoff-branch.png)

## What is deterministic?

**Model → projected connections:** `node scripts/project.mjs examples/models/batch.json` validates the model and prints JSON in stable order. Use it with another model containing `nodes`, `edges`, and optional `scenarios`. Nodes have `id` and optional `parent`; edges have `id`, `from`, `to`. A scenario has `id` and either an ordered `route` of edge IDs or separate `branches` (an array of ordered routes). Repeated traversals are preserved. Sibling connections keep their original edges, self-loops are marked, and a scope-to-descendant edge is explicitly identified rather than drawn through a container. Dependency cycle witnesses are reported; invalid containment or disconnected routes stop the build.

**Templates → offline HTML:** `node scripts/build.mjs` packs the models, projection, theme and viewer into `examples/batch.html` without dependencies, a model call, timestamps, or a network request. `node scripts/build.mjs /path/to/output.html` chooses another destination. The example layout is authored for these **two** diagrams; the projector is reusable, not an automatic router for arbitrary graphs. For other shapes and sizes, adapt the layout or use a compound-graph router and check the actual result. Choosing what to diagram and verifying a project's claims still require evidence.

## Reproduce the checks

Use Node 20 or newer. Only the optional **browser tests** need dev dependencies and Chromium:

```sh
npm run build
npm test                         # model invariants, bad inputs, two builds vs the shipped HTML
npm ci
npx playwright install chromium   # add --with-deps if the Linux host needs browser libraries
npm run screenshots              # checks geometry, real mouse/keyboard, and compares eight PNGs
```

Both examples are checked at 1440×900 and 390×844. Tests cover every combination of folded scopes, box/label clearance, port attachment, sampled curves, alternate-path selection, named bundle pairs and the folded count chooser, zoom anchoring, Shift + wheel, dragging vs selecting, full-window mode, the pinned minimap and pan-to-focus. Screenshots cover overview and selected branch at each size. Branch screenshots capture the actual result of selecting a route, with no manual Fit afterward. Expected images are under [`examples/screenshots`](examples/screenshots). Tests use a separate offline browser context; no accounts, credentials, or hosting are needed to view or test the examples.

**Comparing pixels:** the baselines were captured on Linux (Ubuntu 20.04), with DejaVu Sans/Mono system fonts, Playwright 1.58.2's Chromium headless shell, device scale 1, light mode and reduced motion. Compare on the same browser/OS/font stack; other platforms can rasterize the same geometry differently. The comparison allows no changed pixels. To deliberately update the design, run `npm run screenshots -- --update-snapshots=all`, inspect the new images, then run `npm run screenshots` **without** the update flag. A baseline update alone is not a passing visual comparison.

See [SKILL.md](SKILL.md) for the drawing contract and [references/patterns.md](references/patterns.md) for the reasoning and visual references. The package is not affiliated with Palantir and does not include Foundry assets.
