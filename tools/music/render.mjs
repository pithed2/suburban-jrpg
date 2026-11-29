// Renders every synth track in src/data/music.json to MP3 for listening.
// Usage: node tools/music/render.mjs <outDir> [trackId...]
import { build } from "esbuild";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const outDir = path.resolve(process.argv[2] ?? "music-preview");
fs.mkdirSync(outDir, { recursive: true });
const result = await build({ entryPoints: ["tools/music/render-entry.ts"], bundle: true, write: false, format: "iife" });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<html><body></body></html>");
await page.addScriptTag({ content: result.outputFiles[0].text });
const ids = process.argv.slice(3).length ? process.argv.slice(3) : await page.evaluate(() => window.trackIds);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "music-"));
for (const id of ids) {
  const json = await page.evaluate(([t]) => window.renderTrack(t, 40), [id]);
  if (!json) continue;
  const { peak, data } = JSON.parse(json);
  const wav = path.join(tmp, `${id}.wav`);
  fs.writeFileSync(wav, Buffer.from(data, "base64"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-b:a", "128k", path.join(outDir, `${id}.mp3`)]);
  console.log(`${id.padEnd(12)} peak ${peak.toFixed(2)}`);
}
await browser.close();
