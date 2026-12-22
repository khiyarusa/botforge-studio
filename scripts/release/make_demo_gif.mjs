#!/usr/bin/env node
// Builds the committed release demo GIF from key EN/FA screenshots.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { GIFEncoder, applyPalette, quantize } = require("gifenc");
const { PNG } = require("pngjs");

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = resolve(root, process.argv[2] ?? "docs/release/demo.gif");
const frames = [
  "en-home",
  "en-templates",
  "en-onboarding",
  "en-editor",
  "en-keyboard-canvas",
  "en-community",
  "en-backup-center",
  "en-analytics-dashboard",
  "fa-home",
  "fa-keyboard-canvas",
];
const width = 720;
const height = 480;

function frameFrom(file) {
  const png = PNG.sync.read(readFileSync(join(root, "docs/screenshots", `${file}.png`)));
  const rgba = new Uint8Array(width * height * 4);
  const scaleX = png.width / width;
  const scaleY = png.height / height;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let samples = 0;
      const startX = Math.floor(x * scaleX);
      const endX = Math.min(png.width, Math.ceil((x + 1) * scaleX));
      const startY = Math.floor(y * scaleY);
      const endY = Math.min(png.height, Math.ceil((y + 1) * scaleY));
      for (let sy = startY; sy < endY; sy += 1) {
        for (let sx = startX; sx < endX; sx += 1) {
          const idx = (sy * png.width + sx) * 4;
          r += png.data[idx];
          g += png.data[idx + 1];
          b += png.data[idx + 2];
          a += png.data[idx + 3];
          samples += 1;
        }
      }
      const target = (y * width + x) * 4;
      rgba[target] = Math.round(r / samples);
      rgba[target + 1] = Math.round(g / samples);
      rgba[target + 2] = Math.round(b / samples);
      rgba[target + 3] = Math.round(a / samples);
    }
  }
  return rgba;
}

const gif = GIFEncoder();
frames.forEach((name, index) => {
  const rgba = frameFrom(name);
  const palette = quantize(rgba, 256, { format: "rgb565" });
  const indexed = applyPalette(rgba, palette, "rgb565");
  gif.writeFrame(indexed, width, height, {
    palette,
    delay: 1100,
    ...(index === 0 ? { repeat: 0 } : {}),
  });
});
gif.finish();
const bytes = gif.bytes();
if (!(bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46)) {
  throw new Error("GIF encoder did not produce a GIF header");
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, bytes);
console.log(JSON.stringify({ ok: true, out, frames: frames.length, bytes: bytes.length }));
