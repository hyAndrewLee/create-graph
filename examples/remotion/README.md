# Animate a Create Graph diagram with Remotion

This example turns the Moonfern Market showcase into a silent 15-second, 1920 × 1080 MP4 at 30 fps. It starts with the whole platform, opens nested payment scopes, and highlights the payment retry and carrier fallback.

From the repository root, using Node.js 20 or newer:

```sh
cd examples/remotion
npm ci
npx playwright install chromium --only-shell
npm run capture
npm run studio
```

Choose **Showcase** in Studio. To render the MP4, run this in another terminal from `examples/remotion`:

```sh
npm run render
```

The MP4 is written to `out/moonfern-market.mp4`. The capture command exports the graph's SVG at each authored diagram state into `public/scenes/`. Remotion controls the timing, camera push, and captions in [video.jsx](video.jsx).

To use an installed Chrome, set `CREATE_GRAPH_CHROME` to its executable path for capture. Pass the same path to Remotion with `npm run render -- --browser-executable="/path/to/chrome"`.

## Use your own diagram

1. Start with [the showcase model](../models/showcase.json). Edit its nodes, containment, edges, and scenario routes. Run `node scripts/project.mjs examples/models/showcase.json` from the repository root to validate it. Keep the columns and tracks in [showcase-layout.js](../showcase-layout.js) in sync with your node and edge IDs.
2. Edit [scenes.js](scenes.js). Each scene sets a duration and caption. Use `region` to frame a scope by node ID, `fold` to collapse scopes, and `scenario` to highlight a route by scenario ID.
3. Run `npm run capture` again, then preview or render.

For a different standalone plate made with the same Create Graph template, use `npm run capture -- /absolute/path/to/plate.html model-id` with your edited scenes.

[Remotion Studio documentation](https://www.remotion.dev/docs/studio)
