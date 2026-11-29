import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { boatStrokes } from '../lib/boat-strokes.js';

// Run with `node scripts/generate-og-boat.mjs`. Reuse the static card's layout
// and the site's traced stroke order, at a relaxed pace for a sharing preview.
const template = await readFile(new URL('../public/og-paper-boat.svg', import.meta.url), 'utf8');
const width = 1200;
const height = 630;
const frameDelay = 40;
const drawingDuration = 2200;
const lastStroke = boatStrokes.at(-1);
const originalDuration = lastStroke.delay + lastStroke.duration;

// These boat paths contain absolute straight segments. Use their actual lengths
// because the SVG rasterizer does not normalize dash lengths via pathLength.
function pathLength(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+/g);
  let x = 0;
  let y = 0;
  let length = 0;
  for (let i = 0; i < tokens.length;) {
    const command = tokens[i++];
    let nextX = x;
    let nextY = y;
    if (command === 'M' || command === 'L') {
      nextX = Number(tokens[i++]);
      nextY = Number(tokens[i++]);
    } else if (command === 'H') {
      nextX = Number(tokens[i++]);
    } else if (command === 'V') {
      nextY = Number(tokens[i++]);
    } else {
      throw new Error(`Unsupported boat path command: ${command}`);
    }
    if (command !== 'M') length += Math.hypot(nextX - x, nextY - y);
    x = nextX;
    y = nextY;
  }
  return length;
}

const strokes = new Map(boatStrokes.map(stroke => [stroke.d, { ...stroke, length: pathLength(stroke.d) }]));
const templatePaths = [...template.matchAll(/<path d="([^"]+)"\/>/g)];
if (templatePaths.length !== strokes.size || templatePaths.some(([, d]) => !strokes.has(d))) {
  throw new Error('The static card must match the site boat paths before generating the GIF.');
}

function frameSvg(progress) {
  const elapsed = progress * originalDuration;
  return template.replace(/<path d="([^"]+)"\/>/g, (path, d) => {
    const stroke = strokes.get(d);
    const drawn = Math.max(0, Math.min(1, (elapsed - stroke.delay) / stroke.duration));
    if (drawn === 0) return ''; // Avoid visible round caps before a stroke starts.
    if (drawn === 1) return path;
    return `<path d="${d}" stroke-dasharray="${stroke.length} ${stroke.length}" stroke-dashoffset="${stroke.length * (1 - drawn)}"/>`;
  });
}

// A complete first frame gives platforms that use a still a useful preview.
// After a brief reset, draw the boat and pause on the finished outline.
const frames = [{ svg: template, delay: 100 }, { svg: frameSvg(0), delay: 160 }];
const frameCount = Math.ceil(drawingDuration / frameDelay);
for (let index = 1; index <= frameCount; index++) {
  frames.push({ svg: index === frameCount ? template : frameSvg(index / frameCount), delay: index === frameCount ? 1600 : frameDelay });
}

const pixels = [];
for (const frame of frames) {
  pixels.push(await sharp(Buffer.from(frame.svg)).removeAlpha().raw().toBuffer());
}

const output = new URL('../public/og-paper-boat-drawing.gif', import.meta.url);
await sharp(Buffer.concat(pixels), {
  raw: { width, height: height * frames.length, channels: 3, pageHeight: height },
}).gif({ loop: 0, delay: frames.map(frame => frame.delay), colours: 64, dither: 0, effort: 7 }).toFile(output.pathname);

console.log(`Generated ${output.pathname}: ${width} × ${height}, ${frames.length} frames.`);
