// Takes the four entry screenshots with headless Chromium (Playwright).
// Serves game/ on a local port, loads each ?scene= deterministically, and
// writes JPEGs into screenshots/. Run from the entry root:
//   node tools/shots.mjs
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'game');
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer((req, res) => {
  const path = req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0];
  const file = join(root, path);
  if (!existsSync(file) || !file.startsWith(root)) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const scenes = [
  ['start', '1-start.jpg'],
  ['play', '2-play.jpg'],
  ['goal', '3-goal.jpg'],
  ['end', '4-end.jpg'],
];

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];
try {
  for (const [scene, file] of scenes) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`${scene}: ${m.text()}`);
    });
    page.on('pageerror', (e) => errors.push(`${scene}: ${e.message}`));
    await page.goto(`http://127.0.0.1:${port}/index.html?scene=${scene}&seed=7`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: join(outDir, file), type: 'jpeg', quality: 80 });
    console.log(`shot ${file} (${scene})`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(errors.length === 0 ? 'console errors: 0' : `console errors:\n${errors.join('\n')}`);
process.exit(errors.length === 0 ? 0 : 1);
