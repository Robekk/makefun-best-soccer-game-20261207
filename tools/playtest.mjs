// Headless play-test for the Harbor Lights Cup. Drives the real game with
// keyboard input (no scene params) and checks: zero console errors, the
// controlled player moves, a pass travels, a goal can be scored, the clock
// runs down and full time appears. Run from the entry root:
//   node tools/playtest.mjs
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'game');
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

const results = {};
const errors = [];
const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--no-sandbox'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html?seed=42`, { waitUntil: 'load' });
  await page.waitForTimeout(500);

  results.phaseAtLoad = await page.evaluate(() => window.__game.phase);
  // Kick off with Enter, the real input path.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  results.phaseAfterEnter = await page.evaluate(() => window.__game.phase);

  // Move the controlled player right for a second.
  const before = await page.evaluate(() => ({ x: window.__game.state.controlled.x, y: window.__game.state.controlled.y }));
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1000);
  await page.keyboard.up('KeyD');
  const after = await page.evaluate(() => ({ x: window.__game.state.controlled.x, y: window.__game.state.controlled.y }));
  results.playerMoved = after.x - before.x > 30;
  results.playerDeltaX = Math.round(after.x - before.x);

  // Pass with Space: the ball must leave the carrier's feet.
  const ballBefore = await page.evaluate(() => ({ x: window.__game.state.ball.x, y: window.__game.state.ball.y, vx: window.__game.state.ball.vx }));
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
  const ballAfter = await page.evaluate(() => ({ x: window.__game.state.ball.x, vx: window.__game.state.ball.vx, vy: window.__game.state.ball.vy }));
  results.passTravels = Math.hypot(ballAfter.x - ballBefore.x, 0) > 20 || Math.hypot(ballAfter.vx, ballAfter.vy) > 100;
  results.ballSpeedAfterPass = Math.round(Math.hypot(ballAfter.vx, ballAfter.vy));

  // Clock runs.
  const t0 = await page.evaluate(() => window.__game.elapsed);
  await page.waitForTimeout(2000);
  const t1 = await page.evaluate(() => window.__game.elapsed);
  results.clockRuns = t1 > t0;
  results.elapsedDelta = +(t1 - t0).toFixed(2);

  // Goal: put the ball in the mouth, moving at the right goal, with the
  // goalkeeper pulled away, and let the game's own physics do the rest.
  await page.evaluate(() => {
    const s = window.__game.state;
    const ball = s.ball;
    for (const p of [...s.home.players, ...s.away.players]) p.hasBall = false;
    s.away.players[0].y = 96 + 120; // goalkeeper drawn off his line
    ball.x = 96 + 1088 - 40;
    ball.y = 96 + 528 / 2;
    ball.z = 0;
    ball.vx = 700;
    ball.vy = 0;
    ball.lastKicker = s.home.players[5];
  });
  await page.waitForTimeout(1500);
  results.goalScored = await page.evaluate(() => window.__game.score.home === 1);
  results.phaseAfterGoal = await page.evaluate(() => window.__game.phase);

  // Fast-forward to full time.
  await page.evaluate(() => {
    window.__game.state.elapsed = 89.2;
    window.__game.state.phase = 'play';
  });
  await page.waitForTimeout(2000);
  results.fullTimeReached = await page.evaluate(() => window.__game.phase === 'fulltime');
  results.finalScore = await page.evaluate(() => `${window.__game.score.home}-${window.__game.score.away}`);

  // Restart from full time with Enter.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  results.restartWorks = await page.evaluate(() => window.__game.phase === 'play' && window.__game.score.home === 0);

  await page.close();
} finally {
  await browser.close();
  server.close();
}
results.consoleErrors = errors.length;
results.consoleErrorText = errors.slice(0, 5);
console.log(JSON.stringify(results, null, 2));
process.exit(errors.length === 0 && results.playerMoved && results.passTravels && results.goalScored && results.fullTimeReached ? 0 : 1);
