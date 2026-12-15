# Create Graph

Turn a workflow or system design into an interactive diagram with nested scopes and selectable paths in Claude Code.

[![Moonfern Market demo showing nested order services and a payment retry](docs/demo.gif)](https://hyandrewlee.github.io/create-graph/)

[Try the Moonfern Market demo](https://hyandrewlee.github.io/create-graph/). Follow a fictional order from checkout to shipping, including a payment retry and two fallbacks. Use **Fit** for the whole platform or the minimap to move between domains.

The original [Batch admission](https://hyandrewlee.github.io/create-graph/?plan=batch) and [Worker handoff](https://hyandrewlee.github.io/create-graph/?plan=handoff) examples are also available.

## Install

```sh
git clone https://github.com/hyAndrewLee/create-graph.git ~/.claude/skills/create-graph
```

## Use

```text
/create-graph Diagram how we check a batch's schema, then write valid records or send the batch to review.
```

The [Remotion example](examples/remotion/) uses the same showcase to make a short MP4 for sharing.

## Tests

With Node.js 20 or newer:

```sh
npm test
npm ci
npx playwright install chromium
npm run screenshots
```

Playwright builds the examples and checks geometry, interactions, and screenshot consistency at desktop and phone sizes.
