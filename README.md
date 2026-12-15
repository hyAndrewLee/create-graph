# Create Graph

Turn a workflow or system design into an interactive diagram with nested scopes and selectable paths in Claude Code.

[![Batch admission demo showing an expanded scope and the Needs review path](docs/demo.gif)](https://hyandrewlee.github.io/create-graph/)

[Try the live demo](https://hyandrewlee.github.io/create-graph/)

## Install

```sh
git clone https://github.com/hyAndrewLee/create-graph.git ~/.claude/skills/create-graph
```

## Use

```text
/create-graph Diagram how we check a batch's schema, then write valid records or send the batch to review.
```

## Tests

With Node.js 20 or newer:

```sh
npm test
npm ci
npx playwright install chromium
npm run screenshots
```

Playwright builds the examples and checks geometry, interactions, and screenshot consistency at desktop and phone sizes.
