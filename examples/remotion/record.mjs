import {execFile} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {chromium} from 'playwright';
import {build} from '../../scripts/build.mjs';
import {installCursor} from './cursor.mjs';
import {fps as videoFps, viewport as videoViewport} from './format.mjs';
import {performGifShowcase, performShowcase} from './interactions.mjs';

const run = promisify(execFile);
const [, , ...args] = process.argv;
const gif = args[0] === '--gif';
const defaultOutput = gif ? '../../docs/demo.gif' : './public/';
const output = resolve(args[gif ? 1 : 0] ?? fileURLToPath(new URL(defaultOutput, import.meta.url)));
const viewport = gif ? {width: 1200, height: 800} : videoViewport;
// GIF delays are measured in centiseconds. At 25 fps every frame gets exactly 4.
const fps = gif ? 25 : videoFps;
const format = gif ? 'png' : 'jpeg';
const scratch = await mkdtemp(join(tmpdir(), 'create-graph-record-'));
let browser;

function hasViewportSize(frame) {
  if (gif) {
    // PNG stores the canvas dimensions in its IHDR chunk.
    return frame.readUInt32BE(16) === viewport.width && frame.readUInt32BE(20) === viewport.height;
  }
  // The JPEG header has the actual surface size. CDP metadata can describe a newer surface.
  for (let offset = 2; offset + 9 <= frame.length; offset += 2 + frame.readUInt16BE(offset + 2)) {
    if (frame[offset] !== 0xff || frame[offset + 1] === 0xda) break;
    if (frame[offset + 1] === 0xc0 || frame[offset + 1] === 0xc2) {
      return frame.readUInt16BE(offset + 7) === viewport.width && frame.readUInt16BE(offset + 5) === viewport.height;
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
  const retry = page.locator('[data-scenario="retry-card"]');
  if (gif) {
    await retry.click();
    // Let the initial route framing finish before recording the loop.
    await page.waitForTimeout(450);
  }
  await page.evaluate(installCursor);
  const pointer = {x: 1400, y: 118};
  if (gif) {
    const button = await retry.boundingBox();
    pointer.x = Math.round(button.x + button.width / 2);
    pointer.y = Math.round(button.y + button.height / 2);
  }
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
    const frame = Buffer.from(data, 'base64');
    if (!hasViewportSize(frame)) {
      // Chrome can send a queued frame from its previous window size when capture starts.
      if (start !== undefined) captureError ??= new Error('Chromium changed the screencast size during recording');
      return;
    }
    const timestamp = metadata.timestamp ?? Date.now() / 1000;
    const previous = frames.at(-1);
    if (!previous || timestamp > previous.timestamp) {
      const file = `${frames.length}.${format}`;
      frames.push({file, timestamp});
      writes.push(writeFile(join(scratch, file), frame).catch(error => { captureError ??= error; }));
    }
    start ??= performance.now();
    firstFrame(true);
  };

  console.log('Recording the live showcase…');
  cdp.on('Page.screencastFrame', onFrame);
  await cdp.send('Page.startScreencast', {
    format, ...(!gif && {quality: 92}), maxWidth: viewport.width, maxHeight: viewport.height, everyNthFrame: 1,
  });
  let elapsed;
  const timeout = setTimeout(() => firstFrame(false), 5000);
  try {
    if (!gif) {
      pointer.x += 1;
      await page.mouse.move(pointer.x, pointer.y);
    }
    if (!await ready) throw new Error(`Chromium did not send an initial ${viewport.width} × ${viewport.height} screencast frame`);
    clearTimeout(timeout);
    await (gif ? performGifShowcase : performShowcase)(page, pointer);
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
  const cli = fileURLToPath(new URL('./remotion-cli.js', import.meta.resolve('@remotion/cli/package.json')));
  const ffmpeg = (...options) => run(process.execPath, [cli, 'ffmpeg', '-hide_banner', '-loglevel', 'error', ...options]);
  const input = ['-f', 'concat', '-safe', '0', '-i', list];
  const timing = ['-r', String(fps), '-fps_mode', 'cfr', '-frames:v', String(frameCount)];
  if (gif) {
    const palette = join(scratch, 'palette.png');
    const clip = join(scratch, 'showcase.gif');
    await ffmpeg(...input, '-vf', 'palettegen=stats_mode=diff', '-frames:v', '1', palette);
    await ffmpeg(...input, '-i', palette, '-lavfi', 'paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
      ...timing, '-loop', '0', '-final_delay', String(100 / fps), clip);
    await mkdir(dirname(output), {recursive: true});
    await copyFile(clip, output);
  } else {
    const clip = join(scratch, 'showcase.mp4');
    await ffmpeg(...input, ...timing, '-c:v', 'libx264', '-preset', 'fast', '-crf', '17',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', clip);
    await mkdir(output, {recursive: true});
    await copyFile(clip, join(output, 'showcase.mp4'));
    await writeFile(join(output, 'showcase.json'), JSON.stringify({frameCount}) + '\n');
  }
  console.log(`Recorded ${(frameCount / fps).toFixed(2)} s to ${output}`);
} finally {
  await browser?.close();
  await rm(scratch, {recursive: true, force: true});
}
