import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'out', 'launch-stills');
fs.mkdirSync(OUT, { recursive: true });

const STILLS = [
  ['s1-logo.png', 92],
  ['s2-reborn.png', 205],
  ['s3-pet.png', 385],
  ['s4-system.png', 560],
  ['s5-shortcuts.png', 690],
  ['s5-controls.png', 745],
  ['s5-apps.png', 802],
  ['s6-ai.png', 910],
  ['s7-layout.png', 1030],
  ['s7-live.png', 1085],
  ['s7-widgets.png', 1150],
  ['s8-sapphire.png', 1235],
  ['s8-amber.png', 1320],
  ['s9-connect.png', 1480],
  ['s10-privacy.png', 1648],
  ['s10-outro.png', 1760],
];

const serveUrl = await bundle({
  entryPoint: path.join(ROOT, 'src', 'index.ts'),
  publicDir: path.join(ROOT, 'public'),
});

const composition = await selectComposition({
  serveUrl,
  id: 'DeskDockLaunch',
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
console.log('All verification stills complete!');
