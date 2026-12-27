import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'out');
fs.mkdirSync(OUT_DIR, { recursive: true });
const OUT_MP4 = path.join(OUT_DIR, 'deskdock-launch-60s.mp4');

const t0 = Date.now();
console.log('Bundling DeskDockLaunch...');
const serveUrl = await bundle({
  entryPoint: path.join(ROOT, 'src', 'index.ts'),
  publicDir: path.join(ROOT, 'public'),
});

const composition = await selectComposition({
  serveUrl,
  id: 'DeskDockLaunch',
  chromiumOptions: { gl: 'angle' },
});

console.log(`Rendering ${composition.id}: ${composition.width}x${composition.height} @ ${composition.fps}fps, ${composition.durationInFrames} frames...`);

let lastPct = -1;
await renderMedia({
  composition,
  serveUrl,
  codec: 'h264',
  audioCodec: 'aac',
  audioBitrate: '192k',
  pixelFormat: 'yuv420p',
  crf: 16,
  outputLocation: OUT_MP4,
  chromiumOptions: { gl: 'angle' },
  concurrency: 2,
  onProgress: ({ progress, renderedFrames, encodedFrames }) => {
    const pct = Math.floor(progress * 20) * 5;
    if (pct !== lastPct) {
      lastPct = pct;
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`Progress ${pct}% (rendered=${renderedFrames}, encoded=${encodedFrames}, ${elapsed}s)`);
    }
  },
});

const sizeMb = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
console.log(`Done! Wrote ${OUT_MP4} (${sizeMb} MB) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
