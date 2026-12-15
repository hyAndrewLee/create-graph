# Record the Create Graph showcase

Playwright drives the same standalone Moonfern Market page built by the GitHub Pages workflow. The recording opens with the full graph, then shows drag panning, pointer-centered wheel zoom, nested scope controls, scenario highlights, node and connection details, the minimap, and Fit. Chromium records the live page with a visible pointer and click ripples. Remotion adds an end card and exports a silent 1920 × 1080 MP4 at 30 fps.

From the repository root, with Node.js 20 or newer:

```sh
cd examples/remotion
npm ci
npx playwright install chromium --only-shell
npm run record
npm run preview
```

Choose **Showcase** in Studio. To render from `examples/remotion`:

```sh
npm run render -- out/moonfern-market.mp4
```

The recorder writes `showcase.mp4` and its frame count to `public/`. The recording and final export are ignored by Git. To keep all media outside the example, pass the same absolute recording directory to record, preview, and render:

```sh
npm run record -- /absolute/path/to/recording
npm run preview -- --public-dir=/absolute/path/to/recording
npm run render -- /absolute/path/to/moonfern-market.mp4 --public-dir=/absolute/path/to/recording
```

To use an installed Chrome, set `CREATE_GRAPH_CHROME` to its executable path for recording and pass `--browser-executable=/path/to/chrome` to Remotion when rendering.

## Regenerate the README GIF

After installing the dependencies and Chromium above, run this from the repository root:

```sh
npm --prefix examples/remotion run record:gif
```

The command replaces `docs/demo.gif`. Pass `-- /absolute/path/to/demo.gif` to write to a different file. The recorder uses Remotion’s bundled FFmpeg to encode an infinite 1200 × 800 loop with a shared color palette and 25 fps timing.

`performGifShowcase` in [interactions.mjs](interactions.mjs) starts in Checkout, glides to Payments to inspect a retry and fold its scope, then glides to Shipping to inspect the carrier fallback. The minimap and inspector drive the page’s own pans at a fixed 80% zoom. The recording returns to the same Checkout view and cursor position.

## Change the interaction sequence

Edit [interactions.mjs](interactions.mjs). `move` glides the pointer to a screen coordinate, `click` moves to and presses a target, and `hold` gives the viewer time to read a state. `point` resolves a target’s current position after the camera moves. For SVG connections, choose a point on the actual hit path. Each visible action uses Playwright mouse input, so the recording exercises the page’s regular controls and camera. Rerun `npm run record` after editing the sequence, then preview or render again. Remotion reads the new frame count automatically.
