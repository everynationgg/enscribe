import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR =
  'C:\\Users\\yoggn\\.gemini\\antigravity\\brain\\8e1862f0-e66b-4a53-8fc1-2fdd6c175396';
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

const PORT = 4179;
const API_PORT = 3104;
const APP_URL = `http://127.0.0.1:${PORT}`;
const API_URL = `http://127.0.0.1:${API_PORT}`;

function startPreviewServer() {
  return spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    }
  );
}

function startBackendServer() {
  return spawn(process.execPath, ['dist-server/server/index.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(API_PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function waitForUrl(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server did not respond at ${url}`);
}

async function clickBoardCell(page, row, col) {
  const frame = page.locator('.pi7-board-frame');
  const box = await frame.boundingBox();
  assert.ok(box, 'Board boundingBox must exist');
  const pad = 6;
  const cellW = (box.width - pad * 2) / 8;
  const cellH = (box.height - pad * 2) / 8;
  const x = box.x + pad + (col + 0.5) * cellW;
  const y = box.y + pad + (row + 0.5) * cellH;
  await page.mouse.move(x, y);
  await page.waitForTimeout(80);
  await page.mouse.click(x, y);
}

async function run() {
  const server = startPreviewServer();
  const apiServer = startBackendServer();
  const pageErrors = [];

  try {
    await Promise.all([waitForUrl(APP_URL), waitForUrl(`${API_URL}/api/health`)]);
    console.log(`Preview (${APP_URL}) and Backend (${API_URL}) ready`);

    // Verify backend /api/games returns 7 games including PieceIt
    const gamesRes = await fetch(`${API_URL}/api/games`);
    const gamesList = await gamesRes.json();
    assert.equal(gamesList.length, 7, `Expected 7 registered games, got ${gamesList.length}`);
    const pieceMeta = gamesList.find((g) => g.id === 'pieceit');
    assert.ok(pieceMeta);
    assert.equal(pieceMeta.name, 'PieceIt');
    assert.equal(pieceMeta.tagline, 'Clear lines. Collect letters. Solve the clue!');
    console.log('✓ Backend /api/games returns all 7 games including PieceIt');

    const browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu'],
    });

    try {
      // Pixel 7 Pro portrait viewport (412 x 892 @ 2.625x)
      const context = await browser.newContext({
        viewport: { width: 412, height: 892 },
        deviceScaleFactor: 2.625,
        hasTouch: true,
        isMobile: true,
      });
      const page = await context.newPage();
      page.on('pageerror', (err) => pageErrors.push(err.message));

      await page.route('**/api/**', async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        const target = `${API_URL}${url.pathname}${url.search}`;
        try {
          const resp = await fetch(target, {
            method: req.method(),
            headers: { 'content-type': 'application/json' },
            body:
              req.method() === 'GET' || req.method() === 'HEAD'
                ? undefined
                : (req.postData() ?? undefined),
          });
          const body = await resp.text();
          await route.fulfill({
            status: resp.status,
            contentType: resp.headers.get('content-type') || 'application/json',
            body,
          });
        } catch {
          await route.abort();
        }
      });

      await page.goto(APP_URL, { waitUntil: 'networkidle' });

      // Sign in as Guest
      await page.waitForSelector('#enscribe-nickname', { timeout: 15000 });
      await page.fill('#enscribe-nickname', `PieceHero${Math.floor(Math.random() * 900 + 100)}`);
      await page.locator('form.ens-signin-card button[type="submit"]').click();

      // Verify Hub has 7 game cards
      const hubCards = page.locator('button.ens-fullbleed-card.is-hub-card');
      await hubCards.first().waitFor({ timeout: 10000 });
      assert.equal(await hubCards.count(), 7, 'Hub must render 7 game cards');

      // Verify existing games still open & keep saved progress (quick check on CrushIt -> Stage 1 completed via API/localStorage)
      await page.getByRole('button', { name: /^CrushIt\b/ }).click();
      await page.getByRole('button', { name: /Play Stage 1/i }).waitFor({ timeout: 10000 });
      await page.getByRole('button', { name: 'Back to Enscribe Games Hub' }).click();
      await hubCards.first().waitFor({ timeout: 10000 });
      console.log('✓ Existing games remain accessible from Hub');

      // Wait for welcome toast to fade, scroll to PieceIt card (7th catalog card), and capture Screenshot 1
      await page.waitForTimeout(2900);
      const pieceCard = page.getByRole('button', {
        name: 'PieceIt — Clear lines. Collect letters. Solve the clue!',
      });
      await pieceCard.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(ARTIFACT_DIR, 'pieceit-01-catalog-card.png') });
      console.log('✓ Captured Screenshot 1: Seventh catalog card (PieceIt)');

      // Enter PieceIt -> Stage Map
      await pieceCard.click();
      await page.getByRole('button', { name: /Play Stage 1/i }).waitFor({ timeout: 10000 });

      // Verify difficulty picker allows picking Hard (6-8 Letters -> Stage 21 unlocked!) and Medium (Stage 11 unlocked!), then back to Easy
      await page.getByRole('tab', { name: /Hard/i }).click();
      await page.getByRole('button', { name: /Play Stage 21/i }).waitFor({ timeout: 5000 });
      await page.getByRole('tab', { name: /Medium/i }).click();
      await page.getByRole('button', { name: /Play Stage 11/i }).waitFor({ timeout: 5000 });
      await page.getByRole('tab', { name: /Easy/i }).click();
      await page.getByRole('button', { name: /Play Stage 1/i }).waitFor({ timeout: 5000 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(ARTIFACT_DIR, 'pieceit-02-stage-map.png') });
      console.log('✓ Captured Screenshot 2: PieceIt Stage Map (30 stages across Easy / Medium / Hard)');

      // Launch Stage 1 ("It repeats what you say." -> ECHO)
      await page.getByRole('button', { name: /Play Stage 1/i }).click();
      await page.locator('.pi7-board-frame').waitFor({ timeout: 10000 });
      await page.waitForTimeout(250);

      // Verify zero vertical scroll on Pixel 7 Pro
      const layoutMetrics = await page.evaluate(() => {
        const shell = document.querySelector('.pi7-play-shell');
        return {
          scrollH: shell?.scrollHeight ?? 0,
          clientH: shell?.clientHeight ?? 0,
          docScrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        };
      });
      assert.ok(layoutMetrics.scrollH <= layoutMetrics.clientH + 2, 'Gameplay must have zero vertical scroll');
      assert.ok(layoutMetrics.docScrollW <= layoutMetrics.innerW + 1, 'Gameplay must have zero horizontal overflow');

      // Move 1: Select tray piece 3 (index 2, lime 1x1) and place at (1, 7) -> clears Row 1 -> rack = H, R, O, E (locked!)
      await page.getByRole('button', { name: /Tray piece 3/i }).click();
      await clickBoardCell(page, 1, 7);
      await page.waitForTimeout(560);

      const rackAfterM1 = await page.locator('.pi7-rack-tile').allTextContents();
      assert.deepEqual(rackAfterM1, ['H', 'R', 'O', 'E'], 'Rack must be H, R, O, E');
      assert.equal(await page.locator('.pi7-play-shell').getAttribute('data-phase'), 'placing');
      await page.screenshot({ path: path.join(ARTIFACT_DIR, 'pieceit-03-locked-rack-decoy.png') });
      console.log('✓ Captured Screenshot 3: Locked rack with decoy (H, R, O, E — Answer still locked)');

      // Move 2: Select tray piece 1 (index 0, pink corner) and place at (3, 6) -> clears Row 4 teal bar with C -> unlocks 4 slots!
      await page.getByRole('button', { name: /Tray piece 1/i }).click();
      await clickBoardCell(page, 3, 6);
      await page.waitForTimeout(560);

      const rackAfterM2 = await page.locator('.pi7-rack-tile').allTextContents();
      assert.deepEqual(rackAfterM2, ['H', 'R', 'O', 'E', 'C'], 'Rack must be H, R, O, E, C');
      assert.equal(await page.locator('.pi7-play-shell').getAttribute('data-phase'), 'answering');
      assert.equal(await page.locator('.pi7-answer-slot').count(), 4, '4 answer slots must appear');
      await page.screenshot({ path: path.join(ARTIFACT_DIR, 'pieceit-04-unlocked-answer-slots.png') });
      console.log('✓ Captured Screenshot 4: Unlocked answer slots (H, R, O, E, C + Choose 4 letters)');

      // Wrong guess first ("HERO") -> keeps rack available
      for (const ch of ['H', 'E', 'R', 'O']) {
        await page.getByRole('button', { name: `Collected letter ${ch}`, exact: true }).click();
      }
      await page.getByRole('button', { name: 'Submit answer' }).click();
      await page.waitForTimeout(200);
      const errCaption = await page.locator('.pi7-choose-caption.is-error').textContent();
      assert.ok(errCaption?.includes('HERO'), 'Wrong guess message should mention HERO');

      // Clear & submit correct answer ("ECHO"), leaving decoy R unused!
      await page.getByRole('button', { name: 'Clear answer slots' }).click();
      for (const ch of ['E', 'C', 'H', 'O']) {
        await page.getByRole('button', { name: `Collected letter ${ch}`, exact: true }).click();
      }
      await page.getByRole('button', { name: 'Submit answer' }).click();

      // Victory dialog -> advance to Stage 2
      await page.getByRole('dialog', { name: 'Stage Solved' }).waitFor({ timeout: 5000 });
      await page.getByRole('button', { name: /Next: Stage 2/i }).click();
      await page.waitForTimeout(300);
      const stage2Clue = await page.locator('.pi7-clue-text').textContent();
      assert.ok(stage2Clue?.includes('ocean'), `Expected Stage 2 clue, got "${stage2Clue}"`);
      console.log('✓ Solved Stage 1 (ECHO) after wrong guess -> advanced to Stage 2');

      // Reload browser and verify saved progress persisted!
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('.pi7-board-frame').waitFor({ timeout: 10000 });
      await page.getByRole('button', { name: 'Back to PieceIt stages' }).click();
      await page.getByRole('button', { name: /Stage 1: Echo Chamber.*Completed/i }).waitFor({
        timeout: 8000,
      });
      await page.getByRole('button', { name: /Play Stage 2/i }).waitFor({ timeout: 5000 });
      console.log('✓ Saved progress persisted across browser reload (Stage 1 Completed, Stage 2 Unlocked)');

      assert.equal(pageErrors.length, 0, `Uncaught page errors: ${pageErrors.join(' | ')}`);
      console.log('=== PLAYWRIGHT PIECEIT E2E & SCREENSHOT VERIFICATION PASSED ===');
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
    apiServer.kill();
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('Playwright PieceIt verification failed:', err);
  process.exit(1);
});
