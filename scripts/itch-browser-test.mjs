#!/usr/bin/env node
// scripts/itch-browser-test.mjs -- a WOTAN game as itch.io serves it, signing in with a copy-paste code (founder real-time 2026-12-15:
// "for the games on wotan we want to make them work on itch.io ... copy paste codes for login so the iam works for itch").
//
// Everything real except itch.io itself: the REAL IDUNA binary (scripts/lib/real-iduna.mjs), the real itch bundle (itch-bundle.mjs)
// served by a plain static server on its own origin with NO /api/ proxy (as itch.io serves an upload), framed by a page on a THIRD
// origin (as itch.io frames a game), and real Chromium. IDUNA is told to allow the bundle's origin (IDUNA_CORS_ORIGINS), standing in for
// the itch.io origins it allows by default.
//   node scripts/itch-browser-test.mjs [shots-dir]        (NODE_PATH with playwright, PLAYWRIGHT_BROWSERS_PATH; IDUNA_BIN optional)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { startIduna } from './lib/real-iduna.mjs';
import { bundle } from './itch-bundle.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shots = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'itch-shots-'));
fs.mkdirSync(shots, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.wasm': 'application/wasm' };
async function staticServer(dir, extraRoutes = {}) {
  const s = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (extraRoutes[u.pathname]) { res.writeHead(200, { 'content-type': 'text/html' }); res.end(extraRoutes[u.pathname]()); return; }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir || '/nonexistent', p);
    if (!dir || !f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${s.address().port}`, stop: () => s.close() };
}

// the "itch.io" host for the game files: started first so its origin can be given to IDUNA
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'itch-bundle-'));
let gameDir = null;
const zoneServer = await (async () => {
  const s = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(gameDir, p);
    if (!f.startsWith(gameDir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${s.address().port}`, stop: () => s.close() };
})();
// localhost vs 127.0.0.1: a different origin from IDUNA's for the same loopback
const zoneOrigin = zoneServer.base.replace('127.0.0.1', 'localhost');

const iduna = await startIduna({ IDUNA_CORS_ORIGINS: zoneOrigin, SSO_ALLOWED_REDIRECT_HOSTS: '127.0.0.1,localhost' });
process.env.ITCH_IDUNA_ORIGIN = iduna.base;
const { bundle: bundleFresh } = await import('./itch-bundle.mjs?fresh=' + Date.now());
const built = bundleFresh('shankpit-460', out);
gameDir = built.dir;
ok(fs.existsSync(path.join(gameDir, 'index.html')) && fs.existsSync(built.zip), 'the bundle has index.html at its root, and a zip');
ok(fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8').includes(`window.IDUNA_API_ORIGIN="${iduna.base}"`), 'the page is told where IDUNA is');

// the page that frames the game, on a third origin
const frame = await staticServer(null, { '/game': () => `<!doctype html><title>itch</title><body style="margin:0">
  <iframe id="g" src="${zoneOrigin}/index.html" style="width:1000px;height:900px;border:0" allow="fullscreen; pointer-lock"></iframe>` });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
try {
  // ---- the player signs in on IDUNA's own page and gets a code ----
  const who = await iduna.ssoIdentity('itch-player@example.com');
  const signedOut = await ctx.newPage();
  await signedOut.goto(`${iduna.base}/api/v1/auth/link`);
  ok(await signedOut.locator('#signin').isVisible(), 'signed out, the code page offers to sign in first');
  await signedOut.close();
  // back from IDUNA's sign-in: a fresh load (a goto that only changes the fragment would not re-run the page)
  const idunaPage = await ctx.newPage();
  await idunaPage.goto(`${iduna.base}/api/v1/auth/link#sso_token=${encodeURIComponent(who.token)}&player_id=${who.player_id}&display_name=${encodeURIComponent(who.display_name)}`);
  await idunaPage.waitForSelector('#shown:not(.hidden)', { timeout: 8000 });
  const code = (await idunaPage.locator('#code').textContent()).trim();
  ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), `back from signing in, the page shows a code (${code})`);
  ok(!idunaPage.url().includes('sso_token'), 'and the token is scrubbed from the address bar');
  await idunaPage.screenshot({ path: path.join(shots, '01-iduna-code.png') });

  // ---- the game, framed like itch.io frames it ----
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${frame.base}/game`);
  const g = page.frameLocator('#g');
  await g.locator('#sp-canvas:not([hidden])').waitFor({ timeout: 20000 });
  ok(true, 'the game loads inside the frame (wasm, host and scripts all relative to the bundle)');
  await g.locator('#iduna-code-badge').waitFor({ timeout: 5000 });
  ok(/Sign in with IDUNA/.test(await g.locator('#iduna-code-badge').textContent()), 'a guest sees the sign-in corner');
  ok(await g.locator('#wotan-nav').count() === 0, 'the WOTAN nav is not in the itch build');
  const online = page.frames().find((f) => f.url().startsWith(zoneOrigin));
  await online.waitForFunction(() => /online/.test(document.getElementById('sp-online').textContent), null, { timeout: 8000 }).catch(() => {});
  ok(/online/.test(await g.locator('#sp-online').textContent()), `the game reads IDUNA's status across origins (${await g.locator('#sp-online').textContent()})`);
  ok(/guest/.test(await g.locator('#sp-who-msg').textContent()), 'and plays as a guest until signed in');

  // the game's own "Sign in with IDUNA" link opens the code dialog, not a redirect
  await g.locator('#sp-who-link').click();
  await g.locator('#iduna-code-box').waitFor({ timeout: 3000 });
  ok(online.url().startsWith(zoneOrigin), 'the game\'s sign-in link opens the code dialog and the frame stays on the game');
  ok((await g.locator('#iduna-code-box a.iduna-open').getAttribute('href')) === `${iduna.base}/api/v1/auth/link`, 'the dialog links to IDUNA\'s code page');
  ok((await g.locator('#iduna-code-box a.iduna-open').getAttribute('target')) === '_blank', 'in a new tab');

  await g.locator('#iduna-code-in').fill('ZZZZ-ZZZZ');
  await g.locator('#iduna-code-box button[type=submit]').click();
  await online.waitForFunction(() => document.getElementById('iduna-code-err').textContent !== '', null, { timeout: 5000 });
  ok(/expired or was already used/.test(await g.locator('#iduna-code-err').textContent()), 'a wrong code says so, and nothing is signed in');
  await page.screenshot({ path: path.join(shots, '02-dialog-wrong-code.png') });

  await g.locator('#iduna-code-in').fill(' ' + code.toLowerCase() + ' ');
  await Promise.all([online.waitForNavigation({ timeout: 10000 }), g.locator('#iduna-code-box button[type=submit]').click()]);
  await g.locator('#sp-canvas:not([hidden])').waitFor({ timeout: 20000 });
  await g.locator('#iduna-code-badge').waitFor({ timeout: 5000 });
  ok((await g.locator('#iduna-code-badge').textContent()).includes(`Signed in as ${who.display_name}`), 'the pasted code signs the game in (the corner says who)');
  ok((await g.locator('#sp-who-msg').textContent()).includes(`Signed in as ${who.display_name}`), 'and the game itself greets the player by name');
  await page.screenshot({ path: path.join(shots, '03-signed-in.png') });

  // the game's socket goes to IDUNA, signed in: PLAY puts the player in the search
  const box = await g.locator('#sp-canvas').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + (204 / 360) * box.height);
  let st = {};
  for (let i = 0; i < 40 && !(st.searching >= 1); i++) { await sleep(250); st = await (await fetch(`${iduna.base}/api/v1/shankpit460/status`)).json(); }
  ok(st.searching === 1, `PLAY reaches IDUNA's matchmaking over its own WebSocket (searching ${st.searching})`);
  await sleep(1500);
  await page.screenshot({ path: path.join(shots, '04-playing.png') });

  // the code is spent
  const again = await fetch(`${iduna.base}/api/v1/auth/link-codes/redeem`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }) });
  ok(again.status === 401, 'the code cannot be used twice');

  // sign out from the corner
  await online.evaluate(() => document.exitPointerLock());  // Escape does this for a person; headless Chromium does not
  await sleep(200);
  await Promise.all([online.waitForNavigation({ timeout: 10000 }), g.locator('#iduna-code-badge button').click()]);
  await g.locator('#iduna-code-badge').waitFor({ timeout: 5000 });
  ok(/Sign in with IDUNA/.test(await g.locator('#iduna-code-badge').textContent()), 'Sign out from the corner goes back to a guest');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
} finally {
  await browser.close();
  iduna.stop(); zoneServer.stop(); frame.stop();
}
console.log(`\nitch-browser-test: ${pass} passed, ${fail} failed (screenshots: ${shots})`);
process.exit(fail ? 1 : 0);
