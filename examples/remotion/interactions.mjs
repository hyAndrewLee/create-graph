import {strict as assert} from 'node:assert';
import {setTimeout as hold} from 'node:timers/promises';

function showcaseControls(page, pointer) {
  const {mouse} = page;
  const detail = page.locator('#detail');

  async function point(locator, x = .5, y = .5) {
    const box = await locator.boundingBox();
    assert(box, `No bounds for ${locator}`);
    return {x: box.x + box.width * x, y: box.y + box.height * y};
  }

  async function move(to, duration = 650) {
    const from = {...pointer};
    const steps = Math.ceil(duration / 16);
    const start = performance.now();
    for (let step = 1; step <= steps; step++) {
      await hold(Math.max(0, start + step * duration / steps - performance.now()));
      const t = step / steps;
      const ease = t * t * (3 - 2 * t);
      pointer.x = from.x + (to.x - from.x) * ease;
      pointer.y = from.y + (to.y - from.y) * ease;
      await mouse.move(pointer.x, pointer.y);
    }
  }

  async function click(locator, target, duration) {
    await move(target ?? await point(locator), duration);
    assert(await locator.evaluate((el, {x, y}) => el.contains(document.elementFromPoint(x, y)), pointer),
      `Pointer cannot reach ${locator}`);
    await hold(170);
    await mouse.down();
    await hold(90);
    await mouse.up();
  }

  async function heading(name) {
    await detail.getByRole('heading', {name, exact: true}).waitFor({timeout: 2000});
  }

  return {point, move, click, heading};
}

async function wirePoint(connection) {
  return connection.locator('.pg-wire-hit').evaluate(path => {
    const length = path.getTotalLength();
    for (const fraction of [.5, .4, .6, .3, .7]) {
      const {x, y} = path.getPointAtLength(length * fraction).matrixTransform(path.getScreenCTM());
      if (path.parentElement.contains(document.elementFromPoint(x, y))) return {x, y};
    }
    throw new Error('The connection is not clickable in the viewport');
  });
}

export async function performShowcase(page, pointer) {
  const {mouse} = page;
  const graph = page.locator('#viewport');
  const detail = page.locator('#detail');
  const fold = page.locator('[data-fold="authorize"]');
  const timer = page.locator('[data-item="retry-timer"]');
  const connection = page.locator('[data-item="retry-timeout"]');
  const zoomLevel = () => page.locator('#zoom').textContent();
  const camera = () => graph.evaluate(port => [port.scrollLeft, port.scrollTop]);
  const {point, move, click, heading} = showcaseControls(page, pointer);

  async function zoomIn(at, total) {
    await move(at);
    const before = await zoomLevel();
    for (const weight of [.04, .08, .12, .17, .18, .17, .12, .08, .04]) {
      await mouse.wheel(0, -total * weight);
      await hold(78);
    }
    assert.notEqual(await zoomLevel(), before, 'Wheel should change the zoom level');
  }

  // Start on the full diagram, then drag the Payments area toward the center.
  await hold(1350);
  await move(await point(graph, .68, .46));
  const beforeDrag = await camera();
  await mouse.down();
  await hold(180);
  await move(await point(graph, .50, .53), 1150);
  await mouse.up();
  assert.notDeepEqual(await camera(), beforeDrag, 'Dragging should pan the graph');
  await hold(450);

  // Zoom around a point between the retry timer and its enclosing scope toggle.
  const toggle = await point(fold);
  const retry = await point(timer);
  await zoomIn({x: (toggle.x + retry.x) / 2, y: (toggle.y + retry.y) / 2}, 420);
  await hold(650);
  await click(fold);
  assert.equal(await fold.getAttribute('aria-expanded'), 'false');
  await timer.waitFor({state: 'detached', timeout: 2000});
  await hold(1100);
  await click(fold);
  assert.equal(await fold.getAttribute('aria-expanded'), 'true');
  await hold(1050);

  await click(page.locator('[data-scenario="retry-card"]'));
  await heading('Payment retry');
  assert.equal(await connection.getAttribute('data-emphasis'), 'active');
  await hold(1750);

  // Move closer for the inspector demo. Select both items directly in the canvas.
  const retryAt = await point(timer);
  const wireAt = await point(connection);
  await zoomIn({x: (retryAt.x + wireAt.x) / 2, y: (retryAt.y + wireAt.y) / 2}, 400);
  await hold(550);
  await click(timer);
  await heading('Wait for retry');
  await hold(1450);
  await click(connection, await wirePoint(connection));
  await heading('first timeout');
  await detail.getByRole('button', {name: 'From · Juniper Pay'}).waitFor({timeout: 2000});
  await hold(1550);

  await click(page.locator('[data-scenario="backup-label"]'));
  await heading('Carrier fallback');
  assert.equal(await page.locator('[data-item="carrier-fallback"]').getAttribute('data-emphasis'), 'active');
  await hold(1500);

  // Use the minimap to jump toward Shipping at a closer zoom, then restore Fit.
  await zoomIn(await point(graph, .60, .53), 300);
  const minimap = page.locator('#minimap');
  const shipping = await minimap.evaluate(svg => {
    const box = document.querySelector('[data-item="delivery"] > rect').getBBox();
    const {x, y} = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2)
      .matrixTransform(svg.getScreenCTM());
    return {x, y};
  });
  const beforeMinimap = await camera();
  await click(minimap, shipping);
  await hold(900);
  assert.notDeepEqual(await camera(), beforeMinimap, 'The minimap should pan the graph');
  await click(page.locator('#fit'));
  await hold(1200);
}

const checkoutFrame = ['[data-item="submit"] > rect', '[data-item="orders"] > rect'];

async function minimapPoint(minimap, targets) {
  return minimap.evaluate((svg, selectors) => {
    const boxes = selectors.map(selector => document.querySelector(selector).getBBox());
    const x = boxes.reduce((sum, box) => sum + box.x + box.width / 2, 0) / boxes.length;
    const y = boxes.reduce((sum, box) => sum + box.y + box.height / 2, 0) / boxes.length;
    const point = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
    return {x: Math.round(point.x), y: Math.round(point.y)};
  }, targets);
}

export async function prepareGifShowcase(page) {
  await page.locator('#out').click();
  const checkout = await minimapPoint(page.locator('#minimap'), checkoutFrame);
  await page.mouse.click(checkout.x, checkout.y);
  await hold(450);
}

export async function performGifShowcase(page, pointer) {
  const {click, heading, move} = showcaseControls(page, pointer);
  const detail = page.locator('#detail');
  const allPaths = page.locator('[data-scenario="all"]');
  const timer = page.locator('[data-item="retry-timer"]');
  const connection = page.locator('[data-item="retry-timeout"]');
  const fold = page.locator('[data-fold="authorize"]');
  const fallback = page.locator('[data-item="carrier-fallback"]');
  const minimap = page.locator('#minimap');
  const camera = () => page.locator('#viewport').evaluate(port => ({
    x: port.scrollLeft, y: port.scrollTop, zoom: document.querySelector('#zoom').textContent,
  }));
  const restingPointer = {...pointer};
  const opening = await camera();
  assert.equal(opening.zoom, '80%', 'The GIF should start at 80%');
  await hold(700);

  const payments = await minimapPoint(minimap, [
    '[data-item="retry-timer"] > rect', '[data-fold="authorize"] > rect',
  ]);
  await click(minimap, payments, 500);
  await hold(850);
  assert.notDeepEqual(await camera(), opening, 'The minimap should glide from Checkout to Payments');

  await click(timer, undefined, 450);
  await heading('Wait for retry');
  await hold(850);
  await click(connection, await wirePoint(connection), 350);
  await heading('first timeout');
  await hold(850);

  await click(fold, undefined, 450);
  assert.equal(await fold.getAttribute('aria-expanded'), 'false');
  await timer.waitFor({state: 'detached', timeout: 2000});
  await hold(550);
  await click(fold, undefined, 280);
  assert.equal(await fold.getAttribute('aria-expanded'), 'true');
  await hold(550);

  // Scenario routes frame the whole system and shrink the diagram. Use the minimap
  // for the inter-scope glides and inspector endpoints to frame local connections.
  await click(allPaths, undefined, 480);
  const beforeShipping = await camera();
  const shipping = await minimapPoint(minimap, [
    '[data-item="primary-carrier"] > rect', '[data-item="backup-carrier"] > rect',
  ]);
  await click(minimap, shipping, 470);
  await hold(800);
  assert.notDeepEqual(await camera(), beforeShipping, 'The minimap should glide from Payments to Shipping');

  await click(fallback, await wirePoint(fallback), 390);
  await heading('no coverage');
  await hold(780);
  await click(detail.getByRole('button', {name: 'To · Cloudpost'}), undefined, 460);
  await heading('Cloudpost');
  await hold(850);

  await click(allPaths, undefined, 470);
  await heading('Order routes');
  await click(minimap, await minimapPoint(minimap, checkoutFrame), 490);
  await hold(700);
  await move(restingPointer, 450);
  await hold(500);
  const closing = await camera();
  assert.equal(closing.zoom, opening.zoom, 'The GIF should stay at one zoom level');
  assert.deepEqual(closing, opening, 'The loop must return to its opening view');
}
