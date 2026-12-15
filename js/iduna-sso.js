// Shared IDUNA SSO session across every WOTAN page (2026-09-25, founder real-time: "the SSO
// should be sticky when i click around it forgets im logged in"). Before this, store.html and
// friends.html each kept their own separate, page-local notion of "am I signed in" --
// store.html stored the raw generic SSO token under wotan_token, friends.html only ever checked
// its own exchanged DEADWEIGHT token (wotan_dw_token) and had no idea a generic IDUNA session
// existed unless the SSO redirect fragment had JUST landed on THIS specific page. Since all
// WOTAN pages share one origin, localStorage IS already shared browser-side -- the bug was that
// nothing ever looked at a key another page had written. This file is the one shared source of
// truth for "is this browser signed into IDUNA" -- every page should include it and check
// getIdunaSession() on load, not just its own derived/game-scoped token.

const IDUNA_TOKEN_KEY = 'wotan_iduna_token';
const IDUNA_PLAYER_ID_KEY = 'wotan_iduna_player_id';
const IDUNA_DISPLAY_NAME_KEY = 'wotan_iduna_display_name';

function idunaStorageGet(key) {
  try { return localStorage.getItem(key) || ''; } catch (e) { return ''; }
}
function idunaStorageSet(key, val) {
  try { if (val) localStorage.setItem(key, val); else localStorage.removeItem(key); } catch (e) { /* private browsing / storage disabled */ }
}

// The shared, sticky session -- null if nothing is stored (or storage is unavailable).
function getIdunaSession() {
  const token = idunaStorageGet(IDUNA_TOKEN_KEY);
  const playerID = idunaStorageGet(IDUNA_PLAYER_ID_KEY);
  if (!token || !playerID) return null;
  return { token: token, playerID: playerID, displayName: idunaStorageGet(IDUNA_DISPLAY_NAME_KEY) };
}

function setIdunaSession(token, playerID, displayName) {
  idunaStorageSet(IDUNA_TOKEN_KEY, token);
  idunaStorageSet(IDUNA_PLAYER_ID_KEY, playerID);
  idunaStorageSet(IDUNA_DISPLAY_NAME_KEY, displayName || '');
}

// Clears the shared session -- logging out on ANY page logs the whole site out, matching the
// same "sticky" expectation as staying logged in does.
function clearIdunaSession() {
  idunaStorageSet(IDUNA_TOKEN_KEY, '');
  idunaStorageSet(IDUNA_PLAYER_ID_KEY, '');
  idunaStorageSet(IDUNA_DISPLAY_NAME_KEY, '');
}

// Builds the "Sign in with IDUNA" link's href, redirecting back to THIS page's own URL with any
// existing hash/query stripped so the return trip doesn't chain. extraParams (e.g. {signup: '1'})
// are forwarded onto the SSO page as-is.
function buildSsoURL(extraParams) {
  const redirect = location.origin + location.pathname;
  const params = new URLSearchParams({ redirect_uri: redirect });
  if (extraParams) { for (const k in extraParams) params.set(k, extraParams[k]); }
  return idunaLoginBase() + params.toString();
}

// ---- Which IDUNA: a local one first, the cloud one when no local one answers --------------------------------------------
// Founder, 2026-11-17: "we need a local iduna to test against it needs to work so that it checks to see if there is a
// local iduna and connects to that and if not it attempts to use cloud iduna". PARENA decides: /js/iduna-discover.js is
// generated from PARENA stdlib/iduna/discover.prn + discover_web.prn (the same rules native tools run as C). It probes
// this site's own origin, then the local IDUNA (only from a localhost or file:// page, or when a developer opts in), then
// the cloud IDUNA, one /health each with a short timeout. This half only keeps the choice for the browser session
// (sessionStorage can throw), reads the overrides, and applies WOTAN's two production rules below.
//   idunaReady()          Promise of the choice {source, base, loginUrl, verified, error, checks}
//   idunaApi(path, init)  fetch() on the chosen IDUNA (base '' = this page's own origin)
//   idunaChoiceNow()      the choice if known yet, else null
// Config: window.IDUNA_CONFIG = {localUrl, cloudUrl, localFirst, timeoutMs, ttlMs}, and a developer's per-browser overrides
// in localStorage: iduna_local_url, iduna_cloud_url, iduna_local_first ("1" probes the local IDUNA from any page, "0"
// never), iduna_probe_timeout_ms. Unset: the module's defaults, http://localhost:8080 and https://iam.okemily.com.
const IDUNA_CHOICE_KEY = 'wotan_iduna_choice';
const IDUNA_DISCOVER_URL = (function () {
  try { return new URL('iduna-discover.js', document.currentScript.src).href; } catch (e) { return '/js/iduna-discover.js'; }
})();
let idunaChoicePromise = null;
let idunaModule = null;
let idunaChoice = (function () {
  try { const s = sessionStorage.getItem(IDUNA_CHOICE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; }
})();

function idunaOnOkemily() { return /(^|\.)okemily\.com$/.test(location.hostname); }

function idunaConfig() {
  const c = (window.IDUNA_CONFIG && typeof window.IDUNA_CONFIG === 'object') ? window.IDUNA_CONFIG : {};
  const ttl = Number(c.ttlMs || 0);
  return {
    localUrl: idunaStorageGet('iduna_local_url') || c.localUrl || '',
    cloudUrl: idunaStorageGet('iduna_cloud_url') || c.cloudUrl || '',
    localFirst: idunaStorageGet('iduna_local_first') || (c.localFirst === undefined ? '' : String(c.localFirst)),
    timeoutMs: Number(idunaStorageGet('iduna_probe_timeout_ms') || c.timeoutMs || 0),
    ttlMs: ttl > 0 ? ttl : undefined
  };
}

function idunaChoiceNow() { return idunaChoice; }

function idunaReady(fresh) {
  if (idunaChoicePromise && !fresh) return idunaChoicePromise;
  const cfg = idunaConfig();
  cfg.cached = fresh ? null : idunaChoice;
  cfg.fresh = !!fresh;
  idunaChoicePromise = import(IDUNA_DISCOVER_URL)
    .then(function (m) { idunaModule = m; return m.idunaDiscover(cfg); })
    .catch(function (e) {
      // the module itself did not load: keep the pre-discovery behaviour (this page's own /api/) and say why
      return { source: 'same-origin', base: '', loginUrl: location.origin + '/api/v1/auth/sso/login?', verified: false,
               error: 'IDUNA discovery did not load (' + e + ').', checks: [], at: Date.now(), key: '' };
    })
    .then(function (c) {
      idunaChoice = c;
      try { sessionStorage.setItem(IDUNA_CHOICE_KEY, JSON.stringify(c)); } catch (e) { /* blocked: probe once per page */ }
      if (!c.verified && c.error) { try { console.warn('IDUNA: ' + c.error); } catch (e) { /* no console */ } }
      try { window.dispatchEvent(new CustomEvent('iduna:ready', { detail: c })); } catch (e) { /* old browser */ }
      return c;
    });
  return idunaChoicePromise;
}

// Forget the choice (a call to it failed), so the next idunaReady() probes again.
function idunaForgetChoice() {
  idunaChoicePromise = null;
  idunaChoice = null;
  try { sessionStorage.removeItem(IDUNA_CHOICE_KEY); } catch (e) { /* ignore */ }
  try { if (idunaModule) idunaModule.idunaForget(); } catch (e) { /* ignore */ }
}

// WOTAN production rule 1, API calls: when nothing answered, okemily.com keeps its own /api/ (nginx sends it to the cloud
// IDUNA), exactly as before discovery existed, so the cloud's CORS settings never matter there.
function idunaApiBase(c) {
  if (!c) return '';
  if (!c.verified && idunaOnOkemily()) return '';
  return c.base || '';
}

function idunaApi(path, init) {
  return idunaReady().then(function (c) {
    return fetch(idunaApiBase(c) + path, init).catch(function (e) { idunaForgetChoice(); throw e; });
  });
}

// WOTAN production rule 2, "Sign in": a local IDUNA's own login page; otherwise on okemily.com the hosted login at
// iam.okemily.com (Google's redirect URIs are registered there, and it remembers the browser); elsewhere the chosen
// IDUNA's login page. Before the choice is known: the same rule with this page's own origin, as before.
function idunaLoginBase() {
  const c = idunaChoice;
  if (c && c.source === 'local' && c.verified) return c.loginUrl;
  if (idunaOnOkemily()) return (idunaConfig().cloudUrl || 'https://iam.okemily.com').replace(/\/+$/, '') + '/?';
  if (c && c.loginUrl) return c.loginUrl;
  return location.origin + '/api/v1/auth/sso/login?';
}

// A "Sign in" link written before the choice was known (pages and game hosts build theirs with buildSsoURL() at load)
// still points at the old login page: re-point it when clicked, keeping its own query (redirect_uri and any extra
// parameters). A link counts when it is marked data-signin or goes to an IDUNA login page.
function idunaIsLoginLink(a) {
  if (a.hasAttribute('data-signin')) return true;
  const q = a.href.indexOf('?');
  if (q < 0) return false;
  const page = a.href.slice(0, q);
  return /\/api\/v1\/auth\/sso\/login$/.test(page) ||
    page === (idunaConfig().cloudUrl || 'https://iam.okemily.com').replace(/\/+$/, '') + '/';
}
document.addEventListener('click', function (e) {
  const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
  if (!a || !idunaChoice || !idunaIsLoginLink(a)) return;
  const q = a.href.indexOf('?');
  if (q > 0) a.href = idunaLoginBase() + a.href.slice(q + 1);
}, true);

idunaReady();

// Reads the token IDUNA's SSO page hands back via URL fragment
// (#sso_token=...&player_id=...&display_name=...), stores it in the SHARED session, and scrubs
// the fragment so a refresh/share doesn't carry the token in the URL. Returns the session object
// if a fragment was present, null otherwise -- callers should fall back to getIdunaSession() when
// this returns null, since a shared session from an earlier page visit may still be live (that
// fallback is the actual "sticky" fix -- this function alone only covers the redirect-back leg).
function handleIdunaSsoReturn() {
  const frag = new URLSearchParams(location.hash.slice(1));
  const token = frag.get('sso_token');
  const playerID = frag.get('player_id');
  if (!token || !playerID) return null;
  const displayName = frag.get('display_name') || '';
  setIdunaSession(token, playerID, displayName);
  history.replaceState(null, '', location.pathname + location.search);
  return { token: token, playerID: playerID, displayName: displayName };
}

// ---- Sign in with a code (a game on itch.io) -------------------------------------------------------------------------------
// Founder, 2026-12-15: "for the games on wotan we want to make them work on itch.io ... copy paste codes for login so the iam works
// for itch". A game on itch.io runs in an iframe on itch's own domain: it cannot be sent to IDUNA's login page and back. The itch
// bundle (scripts/itch-bundle.mjs) sets window.IDUNA_SIGNIN = 'code' and window.IDUNA_API_ORIGIN; then every "Sign in" link opens
// this dialog instead: open IDUNA's sign-in-code page in a new tab (/api/v1/auth/link: sign in there, copy the code), paste the code
// here, and IDUNA trades it for the same session the redirect would have handed back (POST /api/v1/auth/link-codes/redeem). The page
// reloads so the game picks the session up exactly as it does after a redirect. A small corner badge says who is signed in (the
// WOTAN nav, which does that on the site, is not in an itch build).
function idunaCodeMode() { return window.IDUNA_SIGNIN === 'code'; }
function idunaCodeOrigin() {
  return String(window.IDUNA_API_ORIGIN || idunaConfig().cloudUrl || 'https://iam.okemily.com').replace(/\/+$/, '');
}

// The code -> {ok, session | error}. Pure apart from fetch, so it is testable on its own.
function idunaRedeemCode(code) {
  return fetch(idunaCodeOrigin() + '/api/v1/auth/link-codes/redeem', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: String(code || '') })
  }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (b) {
      if (r.ok && b.token && b.player_id) return { ok: true, session: { token: b.token, playerID: b.player_id, displayName: b.display_name || '' } };
      return { ok: false, error: b.error || ('IDUNA answered ' + r.status + '.') };
    });
  }, function () { return { ok: false, error: 'Could not reach IDUNA. Check your connection and try again.' }; });
}

function idunaCodeStyle() {
  if (document.getElementById('iduna-code-style')) return;
  const s = document.createElement('style');
  s.id = 'iduna-code-style';
  s.textContent =
    '#iduna-code-badge{position:fixed;bottom:8px;right:8px;z-index:2147483000;font:13px Spectral,Georgia,serif;background:#fffaf0;' +
    'color:#2b2418;border:1px solid #d9c79f;padding:6px 10px;box-shadow:0 2px 10px rgba(60,45,20,.12)}' +
    '#iduna-code-badge button{font:inherit;background:none;border:0;color:#b08a3e;cursor:pointer;padding:0 0 0 6px;text-decoration:underline}' +
    '#iduna-code-veil{position:fixed;inset:0;z-index:2147483001;background:rgba(30,24,14,.55);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '#iduna-code-box{background:#fffaf0;color:#2b2418;border:1px solid #b08a3e;max-width:400px;width:100%;padding:24px 22px;font:15px Spectral,Georgia,serif}' +
    '#iduna-code-box h2{font:600 24px "Cormorant Garamond",Georgia,serif;margin:0 0 10px}' +
    '#iduna-code-box p{margin:0 0 12px;line-height:1.45;color:#5e523d}' +
    '#iduna-code-box a.iduna-open,#iduna-code-box button{font:inherit;display:inline-block;padding:8px 16px;border:1px solid #b08a3e;' +
    'background:#b08a3e;color:#fff;cursor:pointer;text-decoration:none}' +
    '#iduna-code-box button.quiet{background:transparent;color:#b08a3e}' +
    '#iduna-code-box input{font:20px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;width:100%;' +
    'box-sizing:border-box;padding:8px 10px;border:1px solid #d9c79f;margin:0 0 10px;background:#fff;color:#2b2418}' +
    '#iduna-code-err{color:#9b3b2a;min-height:1.2em}';
  document.head.appendChild(s);
}

function idunaCloseCodeDialog() {
  const v = document.getElementById('iduna-code-veil');
  if (v) v.parentNode.removeChild(v);
}

function idunaOpenCodeDialog() {
  idunaCodeStyle();
  idunaCloseCodeDialog();
  const veil = document.createElement('div');
  veil.id = 'iduna-code-veil';
  veil.innerHTML =
    '<div id="iduna-code-box" role="dialog" aria-modal="true" aria-labelledby="iduna-code-h">' +
    '<h2 id="iduna-code-h">Sign in with IDUNA</h2>' +
    '<p>1. Open IDUNA in a new tab, sign in, and copy the code it shows.</p>' +
    '<p><a class="iduna-open" target="_blank" rel="noopener"></a></p>' +
    '<p>2. Paste the code here.</p>' +
    '<form><input id="iduna-code-in" autocomplete="one-time-code" spellcheck="false" placeholder="XXXX-XXXX" aria-label="Sign-in code">' +
    '<p id="iduna-code-err" role="alert"></p>' +
    '<button type="submit">Sign in</button> <button type="button" class="quiet" id="iduna-code-cancel">Cancel</button></form></div>';
  // no maxlength on the box: browsers cut a paste to it before any handler runs (redeem/'s own lesson)
  const open = veil.querySelector('a.iduna-open');
  open.href = idunaCodeOrigin() + '/api/v1/auth/link';
  open.textContent = 'Get a code from IDUNA';
  veil.addEventListener('click', function (e) { if (e.target === veil) idunaCloseCodeDialog(); });
  veil.querySelector('#iduna-code-cancel').addEventListener('click', idunaCloseCodeDialog);
  veil.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') idunaCloseCodeDialog(); });
  veil.addEventListener('keyup', function (e) { e.stopPropagation(); });
  veil.querySelector('form').addEventListener('submit', function (e) {
    e.preventDefault();
    const input = veil.querySelector('#iduna-code-in');
    const err = veil.querySelector('#iduna-code-err');
    const btn = veil.querySelector('button[type=submit]');
    err.textContent = '';
    btn.disabled = true;
    idunaRedeemCode(input.value).then(function (res) {
      btn.disabled = false;
      if (!res.ok) { err.textContent = res.error; input.focus(); return; }
      setIdunaSession(res.session.token, res.session.playerID, res.session.displayName);
      location.reload();
    });
  });
  document.body.appendChild(veil);
  veil.querySelector('#iduna-code-in').focus();
}

function idunaCodeBadge() {
  // a page with its own signed-in state and sign-in button (Hamr World) opts out: <body data-iduna-badge="off">
  if (!idunaCodeMode() || !document.body || document.body.getAttribute('data-iduna-badge') === 'off') return;
  idunaCodeStyle();
  let b = document.getElementById('iduna-code-badge');
  if (!b) { b = document.createElement('div'); b.id = 'iduna-code-badge'; document.body.appendChild(b); }
  b.textContent = '';
  const s = getIdunaSession();
  const btn = document.createElement('button');
  if (s) {
    b.appendChild(document.createTextNode('Signed in as ' + (s.displayName || 'you') + '.'));
    btn.textContent = 'Sign out';
    btn.addEventListener('click', function () { clearIdunaSession(); location.reload(); });
  } else {
    btn.textContent = 'Sign in with IDUNA';
    btn.style.paddingLeft = '0';
    btn.addEventListener('click', idunaOpenCodeDialog);
  }
  b.appendChild(btn);
}

// Sign in from code (a game host with a button, not a link: PARENA netkit's wotan-sso-open!): the code dialog in an itch.io build,
// IDUNA's sign-in page otherwise.
function idunaSignIn() {
  if (idunaCodeMode()) { idunaOpenCodeDialog(); return; }
  location.href = buildSsoURL();
}

// In code mode every "Sign in" link opens the dialog (capture phase, ahead of the re-pointing handler above).
document.addEventListener('click', function (e) {
  if (!idunaCodeMode()) return;
  const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
  if (!a || !idunaIsLoginLink(a)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  idunaOpenCodeDialog();
}, true);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', idunaCodeBadge); else idunaCodeBadge();
