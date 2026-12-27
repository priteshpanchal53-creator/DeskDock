import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'out', 'reel-v2-stills');
fs.mkdirSync(OUT, { recursive: true });

const STILLS = [
  ['v2-p01-sweep.png', 18],
  ['v2-p02-flip.png', 142],
  ['v2-p03-pets.png', 360],
  ['v2-p04-sys.png', 512],
  ['v2-p05-carousel.png', 710],
  ['v2-p06-ai.png', 890],
  ['v2-p07-deck.png', 1058],
  ['v2-p08-flip.png', 1266],
  ['v2-p08-amber.png', 1325],
  ['v2-p09-hub.png', 1475],
  ['v2-p10-privacy.png', 1640],
  ['v2-p10-outro.png', 1765],
];

const serveUrl = await bundle({
  entryPoint: path.join(ROOT, 'src', 'index.ts'),
  publicDir: path.join(ROOT, 'public'),
});

const composition = await selectComposition({
  serveUrl,
  id: 'DeskDockReel9x16',
  chromiumOptions: { gl: 'angle' },
});

for (const [filename, frame] of STILLS) {
  await renderStill({
    composition,
    serveUrl,
    output: path.join(OUT, filename),
    frame,
    imageFormat: 'png',
    chromiumOptions: { gl: 'angle' },
  });
  console.log(`Rendered ${filename} (frame ${frame})`);
}
console.log('All v2 portrait stills complete!');
