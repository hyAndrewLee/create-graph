import {execFile} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {chromium} from 'playwright';
import {build} from '../../scripts/build.mjs';
import {installCursor} from './cursor.mjs';
import {fps, viewport} from './format.mjs';
import {performShowcase} from './interactions.mjs';

const run = promisify(execFile);
const output = resolve(process.argv[2] ?? fileURLToPath(new URL('./public/', import.meta.url)));
const scratch = await mkdtemp(join(tmpdir(), 'create-graph-record-'));
let browser;

function hasViewportSize(jpeg) {
  // The JPEG header has the actual surface size. CDP metadata can describe a newer surface.
  for (let offset = 2; offset + 9 <= jpeg.length; offset += 2 + jpeg.readUInt16BE(offset + 2)) {
    if (jpeg[offset] !== 0xff || jpeg[offset + 1] === 0xda) break;
    if (jpeg[offset + 1] === 0xc0 || jpeg[offset + 1] === 0xc2) {
      return jpeg.readUInt16BE(offset + 7) === viewport.width && jpeg.readUInt16BE(offset + 5) === viewport.height;
    }
  }
  return false;
}

try {
  const html = join(scratch, 'index.html');
  await writeFile(html, await build());
  browser = await chromium.launch({executablePath: process.env.CREATE_GRAPH_CHROME});
  const page = await browser.newPage({viewport, deviceScaleFactor: 1, reducedMotion: 'no-preference'});
  await page.goto(pathToFileURL(html).href);
  // The published page starts at readable zoom. Open the recording on its own Fit view.
  await page.locator('#fit').click();
  await page.evaluate(installCursor);
  const pointer = {x: 1400, y: 118};
  await page.mouse.move(pointer.x, pointer.y);

  const cdp = await page.context().newCDPSession(page);
  // Installed Chrome can otherwise size the screencast surface below the CSS viewport.
  await cdp.send('Emulation.setVisibleSize', viewport);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const frames = [];
  const writes = [];
  let captureError;
  let start;
  let firstFrame;
  const ready = new Promise(resolve => { firstFrame = resolve; });
  const onFrame = ({data, metadata, sessionId}) => {
    void cdp.send('Page.screencastFrameAck', {sessionId}).catch(error => { captureError ??= error; });
    const jpeg = Buffer.from(data, 'base64');
    if (!hasViewportSize(jpeg)) {
      // Chrome can send a queued frame from its previous window size when capture starts.
      if (start !== undefined) captureError ??= new Error('Chromium changed the screencast size during recording');
      return;
    }
    const timestamp = metadata.timestamp ?? Date.now() / 1000;
    const previous = frames.at(-1);
    if (!previous || timestamp > previous.timestamp) {
      const file = `${frames.length}.jpg`;
      frames.push({file, timestamp});
      writes.push(writeFile(join(scratch, file), jpeg).catch(error => { captureError ??= error; }));
    }
    start ??= performance.now();
    firstFrame(true);
  };

  console.log('Recording the live showcase…');
  cdp.on('Page.screencastFrame', onFrame);
  await cdp.send('Page.startScreencast', {
    format: 'jpeg', quality: 92, maxWidth: viewport.width, maxHeight: viewport.height, everyNthFrame: 1,
  });
  let elapsed;
  const timeout = setTimeout(() => firstFrame(false), 5000);
  try {
    await page.mouse.move(pointer.x + 1, pointer.y);
    pointer.x += 1;
    if (!await ready) throw new Error('Chromium did not send an initial 1920 × 1080 screencast frame');
    clearTimeout(timeout);
    await performShowcase(page, pointer);
    elapsed = (performance.now() - start) / 1000;
  } finally {
    clearTimeout(timeout);
    await cdp.send('Page.stopScreencast');
    cdp.off('Page.screencastFrame', onFrame);
    await Promise.all(writes);
  }
  if (captureError) throw captureError;

  // CDP emits changed frames. Keep their real durations, including holds on unchanged views.
  const last = frames.at(-1);
  const end = Math.max(last.timestamp + 1 / fps, frames[0].timestamp + elapsed);
  const lines = frames.flatMap(({file, timestamp}, index) => [
    `file ${file}`, 'option framerate 1000',
    `duration ${((frames[index + 1]?.timestamp ?? end) - timestamp).toFixed(6)}`,
  ]);
  lines.push(`file ${last.file}`, 'option framerate 1000');
  const list = join(scratch, 'frames.ffconcat');
  await writeFile(list, lines.join('\n') + '\n');
  const frameCount = Math.round((end - frames[0].timestamp) * fps);
  const clip = join(scratch, 'showcase.mp4');
  const cli = fileURLToPath(new URL('./remotion-cli.js', import.meta.resolve('@remotion/cli/package.json')));
  await run(process.execPath, [cli, 'ffmpeg', '-hide_banner', '-loglevel', 'error',
    '-f', 'concat', '-safe', '0', '-i', list, '-r', String(fps), '-fps_mode', 'cfr',
    '-frames:v', String(frameCount), '-c:v', 'libx264', '-preset', 'fast', '-crf', '17',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', clip]);

  await mkdir(output, {recursive: true});
  await copyFile(clip, join(output, 'showcase.mp4'));
  await writeFile(join(output, 'showcase.json'), JSON.stringify({frameCount}) + '\n');
  console.log(`Recorded ${(frameCount / fps).toFixed(2)} s to ${output}`);
} finally {
  await browser?.close();
  await rm(scratch, {recursive: true, force: true});
}
