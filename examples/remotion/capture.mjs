import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {build} from '../../scripts/build.mjs';
import {scenes} from './scenes.js';

const scratch = await mkdtemp(join(tmpdir(), 'create-graph-remotion-'));
let browser;
try {
  const [plate, plan = 'showcase'] = process.argv.slice(2);
  const html = plate ? resolve(plate) : join(scratch, 'index.html');
  if (!plate) await writeFile(html, await build());
  const url = pathToFileURL(html);
  url.searchParams.set('plan', plan);
  const output = new URL('./public/scenes/', import.meta.url);
  await mkdir(output, {recursive: true});
  browser = await chromium.launch({executablePath: process.env.CREATE_GRAPH_CHROME});
  const page = await browser.newPage({
    viewport: {width: 1920, height: 1080},
    reducedMotion: 'reduce',
    offline: true,
  });

  for (const scene of scenes) {
    await page.goto(url.href);
    for (const id of scene.fold ?? []) {
      await page.locator(`[data-fold="${id}"]`).dispatchEvent('click');
    }
    if (scene.scenario) {
      await page.locator(`[data-scenario="${scene.scenario}"]`).click();
    }
    const svg = await page.locator('#drawing').evaluate((live, region) => {
      const drawing = live.cloneNode(true);
      if (region) {
        const item = live.querySelector(`[data-item="${CSS.escape(region)}"] > rect`);
        if (!item) throw new Error(`Scene region is missing or folded: ${region}`);
        const box = item.getBBox();
        const margin = 24;
        drawing.setAttribute('viewBox', `${box.x - margin} ${box.y - margin} ${box.width + 2 * margin} ${box.height + 2 * margin}`);
      }
      const {width, height} = drawing.viewBox.baseVal;
      drawing.removeAttribute('style');
      drawing.setAttribute('class', 'pg');
      drawing.setAttribute('width', width);
      drawing.setAttribute('height', height);
      const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
      style.textContent = document.querySelector('style').textContent;
      drawing.prepend(style);
      return new XMLSerializer().serializeToString(drawing);
    }, scene.region);
    await writeFile(new URL(`${scene.id}.svg`, output), svg);
    console.log(`Captured ${scene.id}`);
  }
} finally {
  await browser?.close();
  await rm(scratch, {recursive: true, force: true});
}
