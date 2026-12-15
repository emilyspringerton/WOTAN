#!/usr/bin/env node
// scripts/itch-bundle.mjs -- a WOTAN game as an itch.io HTML5 upload (founder real-time 2026-12-15: "for the games on wotan we want to
// make them work on itch.io we are gonna need bundle uploads").
//
//   node scripts/itch-bundle.mjs <game|all> [outdir]       games: shankpit-460, brawlpit, bedrockracers, redgarden, d2, gfd, hamr
//   -> <outdir>/<game>/ (index.html at the root, as itch.io wants it) and <outdir>/<game>-itch.zip (upload that, or push the folder
//      with scripts/itch-push.sh)
//
// What changes from the WOTAN page, and why:
//   - the game's page becomes index.html; /js/... and /css/... become relative (js/..., css/...), and only the files the page names are
//     copied (plus js/iduna-discover.js, which js/iduna-sso.js imports);
//   - a config script goes first in <head>: IDUNA_API_ORIGIN (the game host's fetches and WebSocket go to IDUNA, not to itch's domain:
//     PARENA stdlib/iduna/web_api.prn), WOTAN_SITE_ORIGIN (profile / account links go to WOTAN), IDUNA_CONFIG (the discovery probe
//     goes straight to the cloud IDUNA) and IDUNA_SIGNIN = 'code' (sign in with a copy-paste code from IDUNA: js/iduna-sso.js);
//   - the WOTAN top nav is left out (every link in it is another WOTAN page); js/iduna-sso.js shows a small sign-in corner instead;
//   - any other site-absolute link (/something) points at WOTAN itself.
// Nothing here edits the game: the wasm and the generated host are copied byte for byte. IDUNA must allow the itch.io origins (it
// does unless IDUNA_CORS_ITCH=off) and serve /api/v1/auth/link (IDUNA f27b0d4).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GAMES = {
  'shankpit-460': { dir: 'shankpit-460', entry: 'index.html' },
  brawlpit: { dir: 'BRAWLPIT', entry: 'index.html' },
  bedrockracers: { dir: 'bedrockracers', entry: 'index.html' },
  redgarden: { dir: 'redgarden', entry: 'play.html' },
  d2: { dir: 'd2', entry: 'play.html' },
  gfd: { dir: 'GFD', entry: 'index.html' },          // the GoblinFoxDragon terminal (the MUD, over WOTAN's /GFD/ws)
  hamr: { dir: 'GFD/hamr', entry: 'index.html' },    // Hamr World, the GFD GUI (PARENA netkit host + SURVIVAL wasm)
};
const IDUNA = process.env.ITCH_IDUNA_ORIGIN || 'https://iam.okemily.com';
const WOTAN = process.env.ITCH_WOTAN_ORIGIN || 'https://wotan.okemily.com';

const isExternal = (u) => /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);

export function configScript(iduna = IDUNA, wotan = WOTAN) {
  const j = JSON.stringify;
  return '<script>/* itch.io build (scripts/itch-bundle.mjs) */window.IDUNA_API_ORIGIN=' + j(iduna) + ';window.WOTAN_SITE_ORIGIN=' + j(wotan) +
    ';window.IDUNA_SIGNIN="code";window.IDUNA_CONFIG={cloudUrl:' + j(iduna) + ',localFirst:"0"};</script>';
}

// The page, rewritten for itch.io, and the site files it needs: {html, files: [repo-relative paths to copy, at the same relative path]}
export function rewritePage(html, opts = {}) {
  const files = new Set(['js/iduna-discover.js']);
  let out = html
    .replace(/<header id="wotan-nav"[^>]*>\s*<\/header>\s*/g, '')
    .replace(/<script[^>]*src="\/js\/wotan-nav\.js"[^>]*><\/script>\s*/g, '');
  out = out.replace(/(\s(?:src|href)=")([^"]*)"/g, (m, pre, url) => {
    if (!url || isExternal(url)) return m;
    if (/^\/(js|css)\//.test(url)) { files.add(url.slice(1)); return pre + url.slice(1) + '"'; }
    if (opts.dir && url.startsWith('/' + opts.dir + '/')) return pre + url.slice(opts.dir.length + 2) + '"'; // the game's own folder
    if (url.startsWith('/')) return pre + (opts.wotan || WOTAN) + url + '"';
    return m; // relative to the game's own folder: copied with it
  });
  // a link to a WOTAN page leaves the game: open it in a tab instead of inside itch.io's frame
  const site = (opts.wotan || WOTAN).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  out = out.replace(new RegExp('<a\\b(?![^>]*\\btarget=)([^>]*\\bhref="' + site + '[^"]*"[^>]*)>', 'g'), '<a target="_blank" rel="noopener"$1>');
  out = out.replace(/<head>/i, '<head>\n' + configScript(opts.iduna, opts.wotan));
  return { html: out, files: [...files] };
}

// files a stylesheet needs (url(...) to a site file)
function cssDeps(cssPath) {
  const deps = [];
  const css = fs.readFileSync(path.join(ROOT, cssPath), 'utf8');
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const u = m[1];
    if (isExternal(u) || u.startsWith('data:')) continue;
    deps.push(u.startsWith('/') ? u.slice(1) : path.join(path.dirname(cssPath), u));
  }
  return deps;
}

export function bundle(game, outdir) {
  const g = GAMES[game];
  if (!g) throw new Error(`unknown game ${game} (${Object.keys(GAMES).join(', ')})`);
  const src = path.join(ROOT, g.dir);
  const dst = path.join(outdir, game);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(dst, { recursive: true });
  // the game's own folder: everything but its other pages (stats pages that need the whole site)
  for (const f of fs.readdirSync(src)) {
    const p = path.join(src, f);
    if (!fs.statSync(p).isFile() || f.endsWith('.html') || f.endsWith('.md')) continue;
    fs.copyFileSync(p, path.join(dst, f));
  }
  const { html, files } = rewritePage(fs.readFileSync(path.join(src, g.entry), 'utf8'), { dir: g.dir });
  const all = new Set(files);
  for (const f of files) if (f.endsWith('.css')) cssDeps(f).forEach((d) => all.add(d));
  for (const f of all) {
    const from = path.join(ROOT, f);
    if (!fs.existsSync(from)) throw new Error(`${game}: the page needs ${f}, which is not in the site`);
    fs.mkdirSync(path.dirname(path.join(dst, f)), { recursive: true });
    fs.copyFileSync(from, path.join(dst, f));
  }
  fs.writeFileSync(path.join(dst, 'index.html'), html);
  const zip = path.join(outdir, `${game}-itch.zip`);
  fs.rmSync(zip, { force: true });
  execFileSync('zip', ['-q', '-r', '-X', path.resolve(zip), '.'], { cwd: dst });
  return { dir: dst, zip, files: [...all] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [which, outdir = path.join(ROOT, 'build', 'itch')] = process.argv.slice(2);
  if (!which) { console.error('usage: itch-bundle.mjs <game|all> [outdir]   games: ' + Object.keys(GAMES).join(', ')); process.exit(2); }
  for (const game of which === 'all' ? Object.keys(GAMES) : [which]) {
    const r = bundle(game, outdir);
    console.log(`built ${r.zip} (${fs.statSync(r.zip).size} bytes): ${r.dir}`);
  }
}
