#!/usr/bin/env node
// scripts/itch-gfd-browser-test.mjs -- the GoblinFoxDragon clients as itch.io serves them (founder real-time 2026-12-15: "for the
// games on wotan we want to make them work on itch.io").
//
// Real: Chromium, the IDUNA binary (scripts/lib/real-iduna.mjs), the GoblinFoxDragon MUD (GFD_MUD_BIN, or built from ../GoblinFoxDragon)
// run in a scratch dir with a copy of its data/, and the itch bundles (itch-bundle.mjs) served from their own origin with no proxy,
// framed by a page on a third origin. The MUD stands in for WOTAN's /GFD/ws (the bundle's WOTAN_SITE_ORIGIN points at it).
//
// What it proves, for the GFD terminal (bundle "gfd"): the code sign-in, then the socket from itch's origin to the MUD, the origin
// check, and the MUD verifying the real IDUNA token against IDUNA's JWKS -- up to where the MUD asks IDUNA for the account's
// character, which this MUD cannot (it has no IDUNA agent credentials), so it says "Could not reach IDUNA". That last step is the
// same code WOTAN runs. For Hamr World (bundle "hamr"): the page boots in the frame, and its sign-in opens the code dialog.
//   node scripts/itch-gfd-browser-test.mjs [shots-dir]   (NODE_PATH with playwright, PLAYWRIGHT_BROWSERS_PATH; IDUNA_BIN, GFD_MUD_BIN)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startIduna } from './lib/real-iduna.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shots = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'itch-gfd-shots-'));
fs.mkdirSync(shots, { recursive: true });
const freePort = () => new Promise((r) => { const s = http.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.wasm': 'application/wasm' };
async function serve(getDir, routes = {}) {
  const s = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (routes[u.pathname]) { res.writeHead(200, { 'content-type': 'text/html' }); res.end(routes[u.pathname]()); return; }
    const dir = getDir();
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${s.address().port}`, stop: () => s.close() };
}

// ---- the MUD, in a scratch dir ----
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'itch-gfd-'));
let mudBin = process.env.GFD_MUD_BIN;
if (!mudBin) {
  const src = path.resolve(root, '..', 'GoblinFoxDragon');
  mudBin = path.join(work, 'mud');
  console.log('building the GFD MUD ...');
  execFileSync('go', ['build', '-o', mudBin, './apps2/mud'], { cwd: src, env: { ...process.env, GOWORK: 'off' }, stdio: 'inherit' });
}
const mudDir = path.join(work, 'run');
fs.cpSync(path.resolve(root, '..', 'GoblinFoxDragon', 'data'), path.join(mudDir, 'data'), { recursive: true });

let bundleDir = '';
const zone = await serve(() => bundleDir);
const zoneOrigin = zone.base.replace('127.0.0.1', 'localhost'); // the "itch.io" origin: distinct from every other server here
const iduna = await startIduna({ IDUNA_CORS_ORIGINS: zoneOrigin, SSO_ALLOWED_REDIRECT_HOSTS: '127.0.0.1,localhost' });
const webPort = await freePort();
const mud = spawn(mudBin, ['--port', String(await freePort()), '--api-port', '0', '--ssh-port', '0', '--web-port', String(webPort)], {
  cwd: mudDir, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, GFD_JWKS_URL: `${iduna.base}/.well-known/jwks.json`, GFD_WS_ORIGINS: zoneOrigin, IDUNA_BASE_URL: 'http://127.0.0.1:1' },
});
let mudLog = '';
mud.stdout.on('data', (d) => { mudLog += d; }); mud.stderr.on('data', (d) => { mudLog += d; });
for (let i = 0; !/\[ws\] listening/.test(mudLog); i++) {
  if (i > 120) { console.log(mudLog.slice(-1500)); throw new Error('the MUD did not start its browser listener'); }
  await sleep(250);
}
const mudOrigin = `http://127.0.0.1:${webPort}`;

process.env.ITCH_IDUNA_ORIGIN = iduna.base;
process.env.ITCH_WOTAN_ORIGIN = mudOrigin;
const { bundle } = await import('./itch-bundle.mjs');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'itch-bundle-'));
const gfd = bundle('gfd', out), hamr = bundle('hamr', out);
ok(fs.existsSync(path.join(gfd.dir, 'term.wasm')) && fs.existsSync(path.join(gfd.dir, 'gfd.js')), 'the gfd bundle carries its terminal wasm and script');
ok(fs.existsSync(path.join(hamr.dir, 'survival.wasm')) && fs.existsSync(path.join(hamr.dir, 'nk-host.js')), 'the hamr bundle carries SURVIVAL and its host');

const frame = await serve(() => '/nonexistent', { '/game': () => `<!doctype html><body style="margin:0">
  <iframe id="g" src="${zoneOrigin}/index.html" style="width:1100px;height:900px;border:0" allow="fullscreen"></iframe>` });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
try {
  const who = await iduna.ssoIdentity('itch-gfd@example.com');
  const codePage = await ctx.newPage();
  await codePage.goto(`${iduna.base}/api/v1/auth/link#sso_token=${encodeURIComponent(who.token)}&player_id=${who.player_id}&display_name=${encodeURIComponent(who.display_name)}`);
  await codePage.waitForSelector('#shown:not(.hidden)', { timeout: 8000 });
  const code = (await codePage.locator('#code').textContent()).trim();
  ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), `IDUNA's page gives a code (${code})`);

  // ---- the GFD terminal ----
  bundleDir = gfd.dir;
  const page = await ctx.newPage();
  const errors = [], sockets = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('websocket', (ws) => {
    const rec = { url: ws.url(), rx: '', closed: false };
    sockets.push(rec);
    ws.on('framereceived', (f) => { rec.rx += typeof f.payload === 'string' ? f.payload : Buffer.from(f.payload).toString('latin1'); });
    ws.on('close', () => { rec.closed = true; });
  });
  await page.goto(`${frame.base}/game`);
  const g = page.frameLocator('#g');
  await g.locator('#iduna-code-badge').waitFor({ timeout: 15000 });
  ok(/Sign in with IDUNA/.test(await g.locator('#iduna-code-badge').textContent()), 'signed out, the terminal offers the IDUNA sign-in');
  ok(sockets.length === 0, 'and opens no socket to the MUD while signed out');
  await page.screenshot({ path: path.join(shots, 'gfd-01-signed-out.png') });

  await g.locator('#iduna-code-badge button').click();
  await g.locator('#iduna-code-in').fill(code);
  const inner = page.frames().find((f) => f.url().startsWith(zoneOrigin));
  await Promise.all([inner.waitForNavigation({ timeout: 10000 }), g.locator('#iduna-code-box button[type=submit]').click()]);
  await g.locator('#iduna-code-badge').waitFor({ timeout: 10000 });
  ok((await g.locator('#iduna-code-badge').textContent()).includes(`Signed in as ${who.display_name}`), 'the pasted code signs the terminal in');

  let s = null;
  for (let i = 0; i < 60 && !(s && /Could not reach IDUNA/.test(s.rx)); i++) { await sleep(250); s = sockets[sockets.length - 1]; }
  ok(s && s.url === `ws://127.0.0.1:${webPort}/GFD/ws`, `the terminal connects to the MUD named by WOTAN_SITE_ORIGIN (${s && s.url})`);
  ok(!/refused origin/.test(mudLog), "the MUD accepts the itch frame's origin");
  ok(!/auth refused/.test(mudLog), "and the IDUNA token the code bought (verified against IDUNA's own JWKS)");
  ok(s && /Could not reach IDUNA/.test(s.rx), 'and goes on to look the account up in IDUNA (this MUD has no IDUNA agent, so it says it could not)');
  await page.screenshot({ path: path.join(shots, 'gfd-02-connected.png') });
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));

  // a page from some other origin is still refused
  const before = (mudLog.match(/refused origin/g) || []).length;
  await page.evaluate((u) => new Promise((r) => { const w = new WebSocket(u); w.onclose = w.onerror = () => r(); setTimeout(r, 3000); }), `ws://127.0.0.1:${webPort}/GFD/ws`);
  await sleep(300);
  ok((mudLog.match(/refused origin/g) || []).length === before + 1, 'a socket from a page on any other origin is still refused');

  // ---- Hamr World ----
  bundleDir = hamr.dir;
  const hp = await ctx.newPage();
  const herr = [];
  hp.on('pageerror', (e) => herr.push(String(e)));
  await hp.goto(`${frame.base}/game`);
  const h = hp.frameLocator('#g');
  const hinner = () => hp.frames().find((f) => f.url().startsWith(zoneOrigin));
  await h.locator('#btn-sv-sso').waitFor({ state: 'attached', timeout: 20000 });
  await sleep(2500);
  const shared = await hinner().evaluate(() => (getIdunaSession() || {}).displayName);
  ok(shared === who.display_name, 'Hamr World in the frame shares the session the terminal signed in with (same itch origin)');
  ok(await h.locator('#iduna-code-badge').count() === 0, 'Hamr World keeps its own sign-in UI (no corner badge over its touch buttons)');
  await hinner().evaluate(() => { clearIdunaSession(); });
  await Promise.all([hinner().waitForNavigation({ timeout: 10000 }), hinner().evaluate(() => location.reload())]);
  await h.locator('#btn-sv-sso').waitFor({ state: 'attached', timeout: 20000 });
  await sleep(2500);
  const btn = (await h.locator('#btn-sv-sso').isVisible()) ? '#btn-sv-sso' : '#btn-gfd-sso';
  await h.locator(btn).click();
  await h.locator('#iduna-code-box').waitFor({ timeout: 3000 }).catch(() => {});
  ok(await h.locator('#iduna-code-box').count() === 1 && hinner().url().startsWith(zoneOrigin),
     `Hamr World's own Sign in button (${btn}, netkit's wotan-sso-open!) opens the code dialog and stays on the game`);
  await hp.screenshot({ path: path.join(shots, 'hamr-01-sign-in.png') });
  ok(herr.length === 0, 'Hamr World: no page errors' + (herr.length ? ': ' + herr.join(' | ') : ''));
} finally {
  await browser.close();
  mud.kill(); iduna.stop(); zone.stop(); frame.stop();
}
console.log(`\nitch-gfd-browser-test: ${pass} passed, ${fail} failed (screenshots: ${shots})`);
process.exit(fail ? 1 : 0);
