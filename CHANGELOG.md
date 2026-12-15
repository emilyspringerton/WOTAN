## 2026-12-15

- fix(itch): **pixel hats in the itch.io builds** (19510a8). IDUNA gives a hat image as its own path (`/api/v1/hats/<id>/image`). `BRAWLPIT/bp-host.js` now sends that path to IDUNA (PARENA ac2db01; the only change to the generated host). `GFD/hat.js` had been sending it to WOTAN and now sends it to `IDUNA_API_ORIGIN` too. `brawlpit-browser-test` unchanged: 22 passed, plus the same 4 failures from this box's local IDUNA probe.
- feat(itch): **GoblinFoxDragon and Hamr World as itch.io builds** (`itch-bundle.mjs gfd` / `hamr`; the founder's itch.io ask, continued).
  - **GFD terminal:** `GFD/gfd.js` connects to `WOTAN_SITE_ORIGIN`'s `/GFD/ws` when the page names it, and loads `term.wasm` from beside itself. `GFD/hat.js` asks `IDUNA_API_ORIGIN`.
  - **Hamr World:** rebuilt from PARENA b10be7e. Its Sign in button calls the new `idunaSignIn()`, which opens the code dialog in an itch build and redirects everywhere else. It opts out of the corner badge (`<body data-iduna-badge="off">`), which covered its touch buttons; `?v=2026-12-15-itch`. The deploy rebuilds these files anyway; they are committed so an itch bundle is one consistent set.
  - **Bundler:** links to the game's own folder become relative, and links to WOTAN pages open in a new tab instead of inside itch's frame.
  - **Server side:** the MUD accepts itch's origins (GoblinFoxDragon f475bb3), and IDUNA also allows `html.itch.zone` (b9e4996).
  - **Test:** `scripts/itch-gfd-browser-test.mjs`, 16 checks: real Chromium, the real IDUNA and the real MUD, from an itch-style cross-origin frame. Signing in with a code, the terminal's socket reaches the MUD, the origin and the IDUNA token are accepted, and a foreign origin is still refused. Hamr World shares the session, and its own Sign in button opens the dialog.
  - **Not tested:** this MUD has no IDUNA agent, so it stops at the character lookup and "Could not reach IDUNA". That step is the same code WOTAN runs. Not packaged: `DEADWEIGHT/`, whose `/DEADWEIGHT/ws` route still 404s on WOTAN itself.
- feat(itch): **WOTAN's games can be uploaded to itch.io and signed in with a copy-paste code** (founder real-time: "for the games on wotan we want to make them work on itch.io we are gonna need bundle uploads and update to iduna to work for copy paste codes for login so the iam works for itch").
  - **Why a code:** on itch.io a game runs in an iframe on itch's own domain, so it cannot do the SSO redirect to IDUNA and back. In code mode, `js/iduna-sso.js` makes every "Sign in" link open a dialog: open IDUNA's code page in a new tab (`/api/v1/auth/link`: sign in, copy the 8-character code), paste the code, and IDUNA trades it for the same session the redirect would have given (IDUNA f27b0d4). A small corner shows who is signed in and has a Sign out button. Nothing changes on WOTAN itself: code mode is only on when `window.IDUNA_SIGNIN === 'code'`.
  - **`scripts/itch-bundle.mjs <game|all> [outdir]`:** builds shankpit-460, brawlpit, bedrockracers, redgarden or d2 as an itch HTML5 upload (a folder plus a zip, `index.html` at the root). It:
    - rewrites the site-absolute `/js/` and `/css/` paths to relative ones, and copies only the files the page names;
    - drops the WOTAN nav, and points other site links at WOTAN;
    - injects `IDUNA_API_ORIGIN` / `WOTAN_SITE_ORIGIN` / `IDUNA_SIGNIN` / `IDUNA_CONFIG`.
  - **`scripts/itch-push.sh <game|all> [--dry-run]`:** pushes the bundle with butler to `ITCH_USER/<project>:html5`.
  - **The game hosts:** all five rebuilt from PARENA a807297 (`stdlib/iduna/web_api.prn`). Their IDUNA fetches and WebSockets follow `IDUNA_API_ORIGIN`; unset, every URL is exactly what it was.
  - **Test:** `scripts/itch-browser-test.mjs` (20 checks: real Chromium, the real IDUNA binary, the real bundle served from its own origin with no `/api/` proxy and framed by a third origin). It gets a code on IDUNA's page, rejects a wrong code, pastes the right one sloppily, checks that the game greets the player and that PLAY reaches IDUNA's matchmaking over the cross-origin WebSocket, that the code is spent, and signs out. `shankpit460-browser-test` still 19/19.
  - **Not done:** the itch.io projects, the butler key and the first push are a person's job; nothing has run on itch.io itself yet. The itch iframe origins IDUNA allows (`html-classic.itch.zone`, `v6p9d9t4.ssl.hwcdn.net`) are from memory and should be checked against a real upload's console. `GFD/` and `DEADWEIGHT/` are not bundled: each has its own client with its own connection.

## 2026-12-09

- fix(gfd): **the auto-deploy now ships the SURVIVAL wasm the page actually fetches** (`SHANKPIT/docs/2026-12-09/WOTAN_AUTO_DEPLOY_REPORT.md`, fix A): CI built to `shankpit-survival.wasm` while `GFD/hamr/nk-host.js` does `fetch("survival.wasm")` from `/GFD/hamr/`, so every green deploy left the fresh blob at a name nothing requests and served the committed 12-03 copy instead. The build now writes `survival.wasm`, the pack step copies it to `$site/GFD/hamr/survival.wasm` and proves it with `cmp` before the tar, and the dead `rm -rf "$site/shankpit"` is gone. Safe without a host rebuild: the fresh module now exports 42 more names (`sva_*`, the SVACTORS view) and has dropped none, and no PARENA commit since `10b65db` touched `stdlib/netkit/host/`. Verified by dry-running the pack step locally against the live 602970-byte build.

## 2026-12-03

- feat(gfd): **the other heroes in Hamr World are Tab targetable** (PARENA 198ee7b): `survival.wasm` and `nk-host.js` rebuilt (`?v=2026-12-03-target`). Tab now rings the drawn peers as well as the mobs, and an ally spell from the kit on a selected hero goes out by name (`cast refresh Zzzvvi`), which the server resolves in the zone -- the same thing chat did. PARENA `tests/shankpit_survival_target_test.mjs` 9/9; all 16 survival suites pass (475).
- fix(gfd): **Refresh's cast animation plays in Hamr World** (PARENA 143c8a2, 90474d8): the animation and its low-key synth cues were committed in PARENA but `/GFD/hamr/survival.wasm` still predated them (00:10 vs 04:49), so the page ran the old cast code. `survival.wasm` rebuilt with `build_shankpit_survival_wasm.sh` and checked with `tests/shankpit_survival_refresh_test.mjs` (21/21). `nk-host.js` unchanged.

## 2026-12-02

- feat(gfd): **Hamr World, the GoblinFoxDragon GUI, playable on WOTAN** at `/GFD/hamr/` (founder: "lets get Hamr worldd the gui for GFD lets post it to WOTAN"): the SHANKPHONE's SURVIVAL in the browser, signed in with the shared WOTAN IDUNA session (PARENA netkit host: `data-site="wotan"`). A `Hamr World` tab in the GFD nav and the home page card now point here.
- remove(gfd): **Hammer World Live taken down** (founder: "take down HAMR WORLD LIVE that account got a twitch ban"): `/GFD/live.html` deleted, its nav tab and home card replaced.

## 2026-12-01

- feat(gfd): **Hammer World Live is public on WOTAN** (founder: "open the gates publish hamr world live to wotan"): `/GFD/live.html` (the `zzzvvi` Twitch player and chat, how chat plays the hero, starter commands, a link to play your own character), a `Hammer World Live` tab in the GFD nav, a card on the home page.

## 2026-11-28

- ci(deploy): **auto-deploy of wotan.okemily.com to the WOTAN box** (the Artifact Registry deploy.yml was dead with GCP). Each push builds the DEADWEIGHT web client, packs the site and ships it over a forced-command SSH key; the receiver (WOTAN/ops/deploy/static-receive.sh) swaps /var/www/wotan, probes it and restores the previous release on failure. New: ops/deploy/ (receivers, setup.sh).

## 2026-11-26

- feat(ops/games): D2 is live on the game box (TCP 7800, server + elastic bot pool), and IDUNA's d2 gateway points at it. The
  D2 live smoke passes 14/15; the stored-match ship detail fails. Bedrock Racers verified live on the Vultr hosting (live smoke
  11/11). (sess-20261126-1643-452c2f1a)

# Changelog

## 2026-11-26

- feat(ops): **OG SHANKPIT is up** on the game box -- queue/deathmatch server (UDP 6969), zombie sandbox (6968) and the 4-bot queue pool, mirroring the old pod; `shankpit.okemily.com` repointed (DNS only). shankpit-460 moved to UDP 4600 (`SHANKPIT_PORT`) so released OG clients keep 6969. Verified an external queue client joins the bots' match; bot-vs-bot combat not verified. (sess-20261126-1643-452c2f1a)
- feat(ops): **REDGARDEN is up** on the game box -- stable (:8778) and R&D (:7778 10v10, :7779 1v1, :7780 3v3) matchmakers + their 19/19/5-bot pools as systemd units mirroring the old pods; IDUNA's web gateway pointed at them (`REDGARDEN_POOLS`, new `REDGARDEN_TICKET_SECRET`); `*.rg.okemily.com` repointed (DNS only). Verified: a WOTAN web guest seated in a 20-player match with snapshots at ~20 Hz; external bots played a whole 1v1. Found, not fixed: the native client cannot resolve hostnames (`inet_addr`), so it needs the IP. (sess-20261126-1643-452c2f1a)
- feat(ops): **GFD is up** -- the MUD + server-go run on the game box (play.okemily.com: telnet 2323, ssh 2222, UDP 6970), and `wotan.okemily.com/GFD/ws` proxies to its TLS door (8443, WOTAN-only, Cloudflare origin cert verified) instead of answering 503. wotan-vultr learns `WOTAN_GFD_UPSTREAM` (tests extended). Verified with a real IDUNA token to the name-claim prompt and the DRAGONSNSHIT-MUD agent's character lookup. (sess-20261126-1643-452c2f1a)
- fix(ops/vultr): shankpit-460 matchmaking was dead through wotan.okemily.com -- nginx's `/api/` proxy dropped the WebSocket upgrade (400). Template + live box now pass Upgrade/Connection (HTTP/1.1, 1 h timeouts); two guest clients paired into one room live. (sess-20261126-1643-452c2f1a)
- feat(ops/games): the game box, `play.okemily.com` (Vultr vhp-4c-8gb-amd, reserved IP 144.202.54.81, DNS only for UDP): shankpit-460 native server + 9 emily-bots under systemd; external bot PASS, wrong ticket refused. Native clients still need a build pointed at play.okemily.com with IDUNA-minted tickets (`ops/games/README.md`). (sess-20261126-1643-452c2f1a)
- feat(ops/vultr): `/DEADWEIGHT/ws` and `/GFD/ws` answer 503 on the Vultr box until those game servers return (founder 2026-11-26); README points at IDUNA's sibling tool `iduna-vultr`. Rendered site passes `nginx -t` (1.24.0). (sess-20261126-1643-452c2f1a)

## 2026-11-15

- **fix(sso): "Sign in with IDUNA" works off okemily.com.** `js/iduna-sso.js` `buildSsoURL()` always sent people to `https://iam.okemily.com/`; on any other host it now uses the page's own origin, `/api/v1/auth/sso/login` (`idunaLoginBase()`), because there the site is served by an IDUNA that answers `/api/` itself: IDUNA's new run-anywhere bundles carry this site and serve it with `WOTAN_SITE_DIR` (IDUNA `wotan_site.go`, 2026-11-15), and EmilyOS will too. On `*.okemily.com` nothing changes. Every page's sign-in link already goes through `buildSsoURL()`; the `https://iam.okemily.com/` literals left in `wotan-nav.js`, `hs-ui.js`, `rg-connect.js`, `redeem-widget.js`, `hs-page-tracker.js` and `GFD/gfd.js` are only fallbacks for when that function is missing. Not changed, named: `DEADWEIGHT/dist/sso.js` is DEADWEIGHT's own build output and still hard-codes iam.okemily.com; its source (`DEADWEIGHT/web/src/sso.ts`) needs the same rule. Verified under Node: on 127.0.0.1 the link is `http://127.0.0.1:8090/api/v1/auth/sso/login?redirect_uri=...`; on wotan.okemily.com it is unchanged.

## 2026-11-04

- feat(trapx): **the TRAPX VS0 city is now a wasm module, deployed at `/trapx/trapx.wasm`.** `PARENA/stdlib/trapx/web/tp_{mem,city,api}.prn` is the same machine as `trapx/trapx-city.js` — districts, clock, Flow bank, receipt ledger, event ring, mod delivery — compiled to wasm32 by the new `PARENA/scripts/build_trapx_wasm.sh` (parena -> opt -> llc -> wasm-ld), carrying the same promises as the other four web games: **no allocator, zero imports, fixed 8 MB**. Every threshold is still a CALL into `PARENA/stdlib/trapx/trapx_rules.prn`, so the wasm cannot state a number the C and the JS do not. Verified by `PARENA/scripts/trapx_wasm_test.mjs` (**668 checks**): the behaviour numbers `trapx_test.c` and `scripts/trapx-rules-test.mjs` already assert (45/20 alertness, the 40/60/refused claim ladder, the School's 90 premium, the portal keeping memory, 28 heat and -34 trust from a witnessed killing, K9 722, Attention 14 for two dogs, the rogue swarm, the 256-event ring) **plus a step-by-step equivalence run** that drives 19 commands through the JS city and the wasm and compares every district field, Flow, receipts, ledger digest, tick and scene at each step. Two real bugs were found this way and fixed: a `mod` on a negative I32 that wrapped events to the wrong ring slot, and mod registration writing its own slot through an accessor that refuses unregistered slots (three mods registered with blank masks, so nothing was ever delivered). **Not done, named:** the page still runs the JS city; wiring `trapx-host.js` to prefer the wasm is the next step, so the module is deployed and proven but not yet the page's engine.
- feat(trapx): **`/trapx/` — the TRAPX VS0 sandbox, compiled from PARENA, with the two wasm games as its surfaces.** The page is the Channel 11 frame the northstar asks for (hard edges, fixed scanlines, one signal colour, no rounded corners) wrapped around a city that actually runs: Watchers, Heat, Trust, Enforcement, Field Offices, Flow, Attention, Pressure, K9 worth, Control Integrity, the Rogue Swarm trigger and a chained receipt ledger, over Detroit Apartment (200) and Detroit School (201) with a portal that keeps one memory. **Every number comes from PARENA**: `trapx/trapx-rules.js` is `PARENA/stdlib/trapx/trapx_rules.prn` -> TypeScript -> JS by the new `scripts/build-trapx.sh` (the `sp-host.js` pipeline), and `trapx/trapx-city.js` is the host loop — pure, no DOM — which `scripts/trapx-rules-test.mjs` executes under Node: **140 checks, the same 88 parity rows SHANKPIT's `make test-trapx` asserts from the C**, plus the behaviour numbers that test pins (45/20 alertness, quiet 3, 40/60/90 Flow, the -34 trust of a witnessed killing, attention 14 for two dogs, the rogue trigger, the mods' priority order, the ring's wrap). The MODS FIRST surface is on the page too: the three shipped mods are listed with their masks and priorities, and the bus is the same contract the C uses. **SHANKPIT 460 and Bedrock Racers are embedded as surfaces, not merged**: each is a whole committed wasm module with zero imports and its own memory, so there is no shared ABI to combine — what they share is this shell and the IDUNA identity (the shared SSO session; the player id becomes the citizen id, and a guest can watch the city without an account). A `tp` nav skin and a GAMES-bar entry make it findable, and IDUNA gained the `trapx` game row this page's identity rides. **Nothing was built to wasm this session** — this box has no clang, wasm-ld or zig, so the two games are the committed builds that were already here; the city needs no wasm at all because it is integer rules. NOT done, named: the city lives in the page and resets on reload (no city authority, no IDUNA persistence), no browser was run here (so the page is reviewed, not observed), the panel's JS is hand-written plumbing rather than PARENA-generated (the one place this page breaks the generated-host convention, stated in the file), and the six districts after VS0 do not exist to switch to.

## 2026-11-03

- **feat(shankpit-citizens): THE STAGE — the world's tournament bracket, on the page.** The game now publishes its bracket (`SHANKPIT/packages/simulation/dw_stage.c` through `dw_net` schema 3) and this page draws it: the round and its name, the field size, how many byes the short field took, the match on the table, every decided match in bracket order (a bye marked as one), and the champion once there is one. `"stage":null` renders as *"No tournament is running in this world right now"* — an invented empty bracket would be a lie about a quiet night. Verified: `node scripts/shankpit-net-test.js` against the real `shankpit_netd` — **ALL PASS (68 checks)**, now including the stage key in the snapshot, a null stage read as null, and a staged bracket read through the model (round name, both seats of the live match, a played result not mistaken for a bye, the field size). NOT done, named: no live scoreline for the game in progress (the snapshot carries the bracket, not the hulls), and the page still reads one world.

- **feat(shankpit-citizens): the ladder is ranked by the number players climb — the rating, not wins.** The world now publishes `rating` per record (SHANKPIT's `dw_net` schema 2, from `PARENA/stdlib/deadweight/rating.prn`), and `js/shankpit-net.js` sorts on it: rating, then wins, then pid — the same tie-break NOOBTOPIA's own board uses, so the page and the game cannot disagree about who is first. The export deliberately ships no pre-sorted array; the ordering is computed once, in the one client module the page and the test share. A schema-1-era record has no rating, and the page shows `—` instead of inventing a 1000. `shankpit-citizens.html` gained a Rating column. Verified: `node scripts/shankpit-net-test.js` against the real `shankpit_netd` serving the snapshot SHANKPIT's own `make test-deadweight` writes — **ALL PASS (58 checks)**, including the schema bump, the rating on the record, the no-rating flag, and the fact that the JSON on disk really carries a `"rating"` field (so the model is not inventing a number). NOT done, named: the page still reads one world, and the tournament stage inside NOOBTOPIA is not published here yet.

- feat(shankpit): **`/shankpit-citizens.html` — the citizens of SHANKPIT playing DEADWEIGHT, live.** Founder real-time: *"use real wotan we need an internet of shankpit shim"* then *"use real iduna and real wotan the local ones but shim me up skotti"*. The ladder lives inside the SHANKPIT process and this site can only read HTTP, so SHANKPIT grew the missing middle piece (a schema-1 JSON snapshot the game writes, `shankpit_netd` serving it) and this repo got the reader: `js/shankpit-net.js` holds **every** path and every derived number (the ETag-friendly snapshot, `describe()` normalising the records/challenges/results/ticker, `pct`, `deckMix`, `timeAgo`, `resultLine`), the page renders the ladder with each citizen's own sixteen-card mix, the meta and its tallied share, who is waiting on an answer and for how long, and the latest results — and next to it, IDUNA's own **real** SHANKPIT leaderboard (`/api/v1/shankpit/leaderboard`), so the accounts that are accounts and the citizens that are not sit side by side. Nav gains a Citizens tab on the Deadweight menu. New `scripts/shankpit-net-test.js` (**54 checks**) spawns the **real** daemon against the **real** snapshot `make test-deadweight` writes: 200 with ETag, 304 on a matching `If-None-Match`, 200 on a stale one, HEAD with no body, OPTIONS 204, POST 405 with `Allow`, a 404 that names the path and lists the real routes, health reporting the true byte count and age, then the module turning that exact JSON into the page's model — including the name the game deliberately escaped (`a"b\c`) arriving decoded, the deck at sixteen cards, the ticker keeping the challenge's own seat order, and the meta's share agreeing with the tally arithmetic. `ops/nginx-wotan.conf` gains the proxied `/api/v1/shankpit-net/` location. **Not deployed, named:** the upstream is `127.0.0.1:8791` — the box that runs a world — so on the cluster it needs that host's address, and nothing in the game draws the feed yet.

## 2026-10-21

- feat(bedrockracers): **online multiplayer is live at `/bedrockracers/`** (founder real-time: "we need to ship multiplayer bedrock racers"). PLAY now seats you in a lockstep room on IDUNA (`/api/v1/bedrockracers/play`, merged and deployed first: `/status` says `configured: true`), up to four teams, a dropped person becomes a bot at an exact tick, and a signed-in match is rated. An old or unreachable IDUNA still leaves PLAY as a bot match. Ships `e673f26` (the online build + `scripts/bedrockracers-online-test.mjs`) with the two small nav/home commits that rode the same branch (top game tabs and the Redgarden card land on the play page). Tested: the offline page test 13/13, and the two-Chromium-pages online test against a real IDUNA built from the deployed tree 10/10 (both seated, 12 s of play with the server's hash checks passing, drop-to-bot). Not built yet: ladder, Matches and profile pages (IDUNA's stats routes are live and unread).

## 2026-10-18

- feat(bedrockracers): **Bedrock Racers is playable at `/bedrockracers/`** (founder real-time: "MAKE IT NICE VERY TOUGHTFUL VERY DEMURE"). Four teams of three rocket cars, one Quaffle held by a magnet (`F` / right mouse), four upside-down goals, ON FIRE. `bedrockracers/index.html` + `bedrockracers.wasm` + `br-host.js` (the wasm is `PARENA/stdlib/bedrockracers/web`, the host is generated from PARENA), `css/wotan-br.css`, a `br` nav skin + Games-bar entry, a home-page card, `scripts/build-bedrockracers.sh`, `scripts/bedrockracers-browser-test.mjs` (real Chromium, 13 checks). Local play against bots only: no sign-in, matchmaking, stats or audio yet.
- feat(matches): **the Matches page knows DEADWEIGHT's new Constructed mode** (HELLO mode 3, built decks): a "Constructed" filter and badge, in the list and the replay header; constructed games were otherwise labelled "Random". Checked in headless Chromium against a stubbed `/api/v1/games/deadweight/matches` (list badges Constructed/Draft/Random, the filter sends `mode=constructed`, no page errors).
- fix(decks): **the Draft Decks tracker works again** (founder real-time: "im not sure why WOTAN the draft decks tracker isnt working we need to get that working"). It was IDUNA, not this page: `GET /api/v1/games/deadweight/decks` and `/card-stats` read the whole 882 MiB deck log into memory and the IDUNA pod was OOM-killed on the first request (fixed in IDUNA `bac2b2f`; every deck in the log is now served from a SQLite read model, 1.2M decks, ~0.1 s for the worst filter). Page changes: it shows the server's own error sentence ("busy -- try again in a moment") instead of "503 Service Unavailable"; while IDUNA is still reading a big history it shows a "History read so far NN%" tile; and the card table's "show decks" link no longer drops the minimum to 1+ game (over a million decks that is noise and the slowest query). New `scripts/decks-browser-test.mjs` (29 checks against the REAL IDUNA binary: ingest, totals, ranking, Show more, Players / Min games / Newest / name filters, the Cards tab, a refused request, the warming tile, a phone width, IDUNA's memory; `DECKS_REAL_LOG=<copy of decks.ndjson>` runs it over the 1.2M-deck production log: 25 checks, IDUNA peak 90 MiB) and `scripts/lib/real-iduna.mjs` exposes IDUNA's pid.

## 2026-10-17

- feat(d2): **ruleset 2 on WOTAN** -- `d2/d2.wasm` rebuilt from PARENA 87ed65f (the budgets / lanes / per-cell HP client with EVENTS-driven animation and in-place SPLIT), part costs and weights in `js/d2-pages.js`, new tips on `d2/play.html`, `scripts/d2-browser-test.mjs` rewritten (62 checks against a real IDUNA, dw2_server and bots: key and click placement, the budget refusal, SPLIT and undo, the wiring readout, every example ship legal, fight, round breaks, forfeit, ladder / matches / profile), `scripts/d2-live-smoke.mjs` updated (budget-legal ship, over-budget refusal, OPP_SHIP and EVENTS frames; **run against production after the deploy: 15 / 15**). Deployed together with `dw2_server` b1f5073 and IDUNA ee7c63e. Not verified: Firefox, Safari, phones, audio.
- feat(d2): **D2 (DEADWEIGHT_2, Hold Battles) is playable at `/d2/play.html`** and a first-class game on WOTAN (founder real-time: "now DEADWEIGHT_2 same affordances WOTAN ESPORTS WASM TS PARENA"). A PARENA wasm client (no imports, no allocator) of the real `dw2_server` and a new `dw2_bot` pool through IDUNA's gateway: pack a 6x6 ship (parts, wiring readout, cuts, examples), READY, the 30-tick fight, the round-break timing duel, the result with the rating change. Guests and IDUNA SSO; every match is recorded (Elo ladder, the packed ship, each round break). New: the `d2` nav skin and game-switch entry, `/d2/` Ladder (bots included and tagged), `/d2/matches.html` (click a row for the ship), `/d2/u.html` profile, `css/wotan-d2.css`, `js/d2-pages.js`, `scripts/build-d2.sh`, `scripts/d2-browser-test.mjs` (50 checks). Not verified: Firefox, Safari, phones, audio (none).

- feat(redgarden): **Red Garden is playable at `/redgarden/play.html`** (founder real-time: "publish redgarden web ... it is an esport so it needs FULL WOTAN MATCH AND PLAYER TRACKING ... it should allow for guest play ... it should integrate with iduna sso ... it should use existing bot match infrastructure and bot pool ... PARENA WASM, PARENA TSX ... very demure"). The Play tab was a how-to for the native client; it is now the game (the how-to is a collapsed note under it). `redgarden/redgarden.wasm` + `redgarden/rg-host.js`, both built from `PARENA/stdlib/redgarden/web` by `scripts/build-redgarden.sh` (committed). **A client, not a port**: the match is the real arena server and its 19-bot pool, reached through IDUNA's gateway (`/api/v1/redgarden/play`); the wasm draws the arena's own snapshots and runs the draft, shop, HUD and orders. Guests get a real REDGARDEN account IDUNA makes and the browser remembers; signed-in visitors play as their IDUNA identity. Every match is recorded from the arena's snapshots: new **Matches** tab (`/redgarden/matches.html`), kills/deaths on profiles, plus the leaderboard and hero win rates WOTAN already had. `scripts/redgarden-browser-test.mjs`: real Chromium + real IDUNA + the real C matchmaker/arena/19 bots (32 checks, guest and SSO).
- fix(redgarden): the **leaderboard, heroes and profile pages were broken in production** ("Could not load ... parameter 1 is not of type 'Node'"): `h()` in `js/rg-pages.js` could not take an array of rows. It flattens arrays now.

## 2026-10-16

- feat(shankpit-460): **shankpit-460 is playable at `/shankpit-460/`** and a first-class game on WOTAN (founder real-time: "ADD SHANKPIT 460 as a first class citizen to WOTAN, full esports treatment, full IDUNA and WOTAN integration ... queue them into a bot match and say SEARCHING FOR MATCH; if there is at least 1 other human in matchmaking put them in a ffa lobby; human matches are first to 16 or they end at 6 minutes; an end screen with the score and a requeue button; make it nice, very thoughtful, very demure"). `shankpit-460/index.html` + `shankpit460.wasm` + `sp-host.js` (the game is PARENA wasm, the host JS is PARENA -> TypeScript -- no hand-written JS), `css/wotan-sp.css`, a `sp` nav skin and a GAMES-bar entry, a home-page card, `shankpit460` in the Redeem-a-code play-link maps, `scripts/build-shankpit460.sh`. Human matches go through IDUNA's new `/api/v1/shankpit460/play` WebSocket (same-origin through the Gateway's `/api/` route). The games bar was tightened so six games fit at 1280px. Tests: `scripts/shankpit460-net-test.mjs` (two real engines against the real IDUNA binary) and `scripts/shankpit460-browser-test.mjs` (real Chromium, 19 checks, screenshots). **Not verified:** Firefox, Safari, phones, a physical gamepad, listening to the sound.

- feat(redeem): **Redeem a code, on WOTAN** (founder real-time: "we need an affordance under the user profile for redeem a code ... it should enable founder mode in DEADWEIGHT web ... the web client should link to the affordance for adding a code on wotan like blizzards ... make it nice when a code is redeemed it should say what it did ... the tokens are supposed to give the 9999 tickets"; the founder also shared Battle.net's account overview, redeem page and account menu as the model). Three affordances: a **Redeem a code** entry in the signed-in account menu (every page), the **`/redeem/`** page (`ENTER CODE`, one button, the answer, a help section), and an **account overview** at the top of `/account/` (compact Redeem card, **Games** with Founder status and ticket balance, **Recent redemptions**). The answer says what the code did -- "DEADWEIGHT Founder unlocked: Founder status is now on your account, for good; Draft tickets 25 -> 9,999, effectively unlimited" with stat tiles and the account it landed on, "+10 DEADWEIGHT tickets: 9,999 -> 10,009", or "Nothing new this time" for a second founder code -- and failures say why. Backend is IDUNA `POST /api/v1/redeem` + `GET /api/v1/me/entitlements` (a code finds its game and lands on the player the SSO identity plays that game as, so on the account DEADWEIGHT signs in as). New nav skin `acct`; all API paths and wording in `js/redeem-api.js`. Also fixed: menu links were indigo on the dark menu on every `body.hs` page. Real bugs the browser test caught while building it: a `maxlength` on the box truncated pasted codes carrying a space or newline (removed; a code pasted inside a sentence now goes in alone), and Enter on an incomplete code did nothing silently (now explains). Tests: `scripts/redeem-test.js` (21) and `scripts/redeem-browser-test.mjs` (59 checks, real headless Chromium against the REAL IDUNA binary on a throwaway database with synthetic codes, incl. the whole chain with the freshly built DEADWEIGHT client). Not verified: Firefox, Safari, a real phone, a screen reader.

- test(bp): `scripts/brawlpit-browser-test.mjs` can run against the deployed site (`BRAWLPIT_BASE_URL=https://wotan.okemily.com`; IDUNA stays stubbed, no real account involved). After the default-worn-hat fix deployed, all 26 checks passed against production (served `brawlpit.wasm` sha256 `6a7382f0...` == the committed build).
- fix(bp): **BRAWLPIT now puts your equipped Hat Store hat on your fighter by default** (founder real-time: "the hat stor hat thats equipped should be worn by the player in brawlpit"). It had been opt-in via up/down on the fighter-select screen. Curated store hats (whose art IDUNA stores as an HTML-entity string like `&#127914;`, not a PNG) are decoded and drawn as a glyph fitted onto the head instead of as literal text. New status line under the canvas (`#bp-hat-status`): signed out / nothing equipped / expired sign-in / missing image / "Wearing your Hat Store hat: <name>"; the header badge shows the exact 32x32 surface the game wears. `brawlpit.wasm` + `bp-host.js` rebuilt from PARENA; `scripts/brawlpit-browser-test.mjs` 13 -> 26 checks (default-worn with no key, down/up toggles it, gold crown present in a fight and absent signed-out, curated hat fitted to the head, signed-out / nothing-equipped / 401 pages).
- feat(bp): **BRAWLPIT is playable at `/BRAWLPIT/`** -- the scaffold became the real thing (founder real-time: "get brawlpit web shipped; PARENA powered; no malloc; wasmdaddy", then "make sure its actually wasm not faked with a bunch of garbage js; whatever we do need to use js for use parena into TS"). `brawlpit.wasm` is the whole game (PARENA, no malloc, zero imports, physics bit-identical to BRAWLPIT's C engine); `bp-host.js` is PARENA compiled to TypeScript and type-stripped; the hand-written `brawlpit.js` / `hat.js` scaffolds are deleted. New: `sprites.png` (the eight native portraits packed into a 4x2 atlas of 128px tiles, `scripts/build-brawlpit-sprites.py`), `scripts/build-brawlpit.sh`, `scripts/brawlpit-browser-test.mjs` (13 checks in headless Chromium: boot, paint, keyboard, mouse menus, a Gamepad API shim, a stubbed signed-in hat flow, no console errors), controls/tips panel and `css/wotan-bp.css` for the live stage. The equipped hat (and curated emoji hats) is worn in matches. Not verified: Firefox/Safari/phones/a physical gamepad; no touch controls, audio or online play.
- fix(nav): `hat-studio.html` used the Deadweight menu -- it is now the GoblinFoxDragon/Hat Store menu with "Hat Studio" current (`data-skin="gfd" data-section="studio"`); `js/wotan-nav.js` gains a Clubs tab on the Hearthstone menu and a Friends tab on the Deadweight menu, and `profile.html` highlights Friends.

- feat(bp): **`/BRAWLPIT/` scaffold -- BRAWLPIT on WOTAN** (founder real-time: "port BRAWLPIT to WASM via PARENA and put on WOTAN, ALL THE WOTAN AFFORDANCES, IDUNA SSO LOGIN, A TOP TAB ON THE TOP... ensure hats show up in BRAWLPIT WEB, CONTROLLER SUPPORT IF YOU CAN DO IT IN THE BROWSER"). Follows `/GFD/`'s exact real pattern. `index.html` + `brawlpit.js` (shared IDUNA session, honest "core engine porting to PARENA -- not playable yet" placeholder stage, Gamepad connect/disconnect detection scaffold) + `hat.js` (direct structural port of `GFD/hat.js`'s two-call equipped-hat badge -- closes `WOTAN_HAT_STORE_NORTHSTAR.md` Phase 3's own open "BRAWLPIT-side rendering" question for the 2D web case). New `bp` nav skin + `BRAWLPIT` entry in the top `GAMES` bar (`js/wotan-nav.js`) + its own section tabs; new `css/wotan-bp.css`. Full plan and honest capability audit (no wasm toolchain in this sandbox, BRAWLPIT's real `core/*.c` not yet PARENA-ported) in `BRAWLPIT/docs/BP_WASM_WOTAN_NORTHSTAR.md`. Not browser-verified (no headless Chrome in this sandbox) -- Node syntax-checked only. No wasm module, no playable match yet.

- GFD play page: the equipped hat is shown on a pixel bust in the header (`GFD/hat.js`), with a "Current Hat: <name>" tooltip. Hidden when signed out or no hat is equipped.

- feat(store): **Secondary market** section (browse/buy/cancel resale listings) and a Sell button on limited editions in the locker that opens a dialog with a live price breakdown (88% seller / 8% designer royalty / 4% burn) and the fixed-rates / 25% ceiling notice. Needs IDUNA `202610160004_hat_market.sql`. Not browser-verified.
- feat(hat-studio): optional **Quantity limit** field (blank = unlimited). Setting one makes Publish open a confirm dialog: after selling out on the WOTAN hat store the hat is secondary-market only. `store.html` shows "Limited - N of M left" and a disabled "Sold out" button; My hats shows sold/limit. Needs IDUNA `202610160003_hat_quantity_limit.sql` deployed. Not browser-verified (JS syntax-checked only).
- feat(gfd): **`/GFD/` -- the GoblinFoxDragon MUD in the browser** (founder real-time: "write a web interface at wotan.okemily.com/GFD use wasm and PARENA ... integrate with IDUNA SSO with nice affordances"). The terminal (UTF-8/ANSI parser, scrollback, selection, history, key->byte mapping, software renderer) is PARENA (`PARENA/stdlib/gfd/term.prn`) compiled to `GFD/term.wasm`; `GFD/gfd.js` is only host glue (WebSocket to `/GFD/ws`, IDUNA session, DOM events, canvas, clipboard, an aria-live transcript). Affordances: connection pill with auto-reconnect/backoff, copy/paste (multi-line paste confirms), drag/double-click selection, command history, scrollback (wheel, PgUp/PgDn, touch drag), quick-command buttons, text zoom + fullscreen with a floating exit, soft-keyboard/IME input, phone layout. Sign-in is the standing pattern: a plain `data-signin` link, no button; an expired token (close code 4401) shows a sign-in overlay and does not retry. New `gfd` nav skin (`css/wotan-gfd.css`); **GFD is a tab in the top menu's game switch** with its own Play / Hat Store / Clubs tabs. `store.html`'s "no GFD character yet" dead end now links straight to `/GFD/`. Verified in headless Chromium against the real MUD binary and a stub IDUNA (28/28, desktop + phone screenshots). Not yet verified: a real-device soft keyboard, Safari.
- feat(store): **hat store restyled on the IDUNA front page** (founder real-time: "update hat store so it more meshes with the front page of iduna ... look at the front page as the WOTAN style guide"). New `css/wotan-iduna.css` (the style guide as reusable `.i-*` components); `store.html` rebuilt on it with the same API calls plus affordances: character plate with Flow balance and hats-owned tiles, hat cards with cut-corner art wells, "Need N more Flow" instead of a failing Buy, a locker that marks the equipped hat, toasts, skeleton loading, and a no-character state that links to `/GFD/`. `/GFD/` takes the same look (gold-framed console on cream) and the `gfd` nav skin now uses the default cream/gold top bar. 37-check headless-browser run covers both pages, desktop and phone.
- feat(deadweight): rebuilt `dist/fxWasm.js` and `dist/generated/dw_fx.wasm` from DEADWEIGHT (heartbeat sound removed from the web build; audio-clock re-anchoring fix -- see `DEADWEIGHT/CHANGELOG.md`).
- feat(hat-studio): `hat-studio.html` -- layered 32x32 pixel editor (pencil, line, paint bucket,
  eraser, eyedropper, mirror, undo/redo, local projects), price guide with the 88% designer /
  12% burned breakdown, publish + "My hats" dashboard (re-price, unlist). Store shows player art,
  designer credit and the split. Exports PNG and a `.hat` file for BRAWLPIT.

## 2026-10-15
- Chrome + home redesign to match the new design reference (kanban #641): every page now gets a two-row
  topbar -- a white GAMES bar (Deadweight "Drafts · Matches · Duels", Hearthstone "Shared deck library",
  Redgarden "Knights of the Void", active one underlined gold) over a navy brand bar (WOTAN wordmark,
  section tabs, gold Sign in). Tabs trimmed to the core set (DW: Home/Play/Draft Decks/Matches/SHANKPIT;
  HS: Decks/Submit/Feed/Players/Tracker; RG: Leaderboard/Heroes/Play); Clubs stays under the account
  menu ("My clubs & sync"), Hat Store and Friends & Duels are linked from the home page. Home rebuilt as
  hero + "Open to everyone" column + "More from WOTAN" cards. Untested in a real browser (none on this
  build box) -- needs an eyeball pass; also not deployed (deploy runs from the WOTAN host). (session: unknown)

## 2026-10-12
- docs: IDENTITY_NORTHSTAR.md §13 — concrete next-steps runbook for Battle.net OAuth (register app + exact redirect URI gotcha, rank-verification job spec, open-question checklist); no code changes, IDENT-01/02 already built (sess-20261009-1745-ee80b668)
- Identity federation, front end (WOTAN Phase 2b, chunk ID-B): `/account/` page (linked Battle.net/Google/Twitch with last-door unlink guards, privacy toggles, tracker upload keys with one-time reveal, install one-liners in inline and save-once forms, accepted/rejected counters); "Competitive Verification Required" gate modal + grace banner reused by the tracker install-command copy and club creation (`js/identity-gate.js`); Twitch display name (opt-in) and "Leaderboard-matched" rank wording in club rosters/feeds; "Account & linked accounts" in the shared nav menu. All identity endpoints isolated in `js/identity-api.js`. Coded to `IDENTITY_NORTHSTAR.md` §4/§8 while IDUNA ID-A lands in parallel: verified only by `scripts/identity-affordance-test.js` (plain node stub), not in a browser and not against the real API. HRIP uplink key-exchange (`-Key`/`-SaveKey` DPAPI) delivered as `HRIP/tracker/uplink/uplink-key.patch`, not applied, PowerShell not run. README/CLAUDE.md updated.
  session: sess-20261009-1745-ee80b668

- docs(clubs): `CLUBS_NORTHSTAR.md` Phase 2 spec + §12 build status; README/CLAUDE.md status updated for the built Clubs backend (IDUNA 1dbc354, ccc14ca, db8ca8d, 9078894).

- Clubs (WOTAN Phase 2, front end, chunk P2-C): `/clubs/` directory with search/sort and create-club dialog; `c.html` public tier-shaped club page (role badges, rank with explicit "unverified" mark, featured decks, generic not-found); `w.html` members workspace (roster wall, strategy feed with post/comment/pin, win-rate matrix + contributor board with graceful empty state when analytics 404); `manage.html` admin console with every affordance computed only from `GET /clubs/{id}/me` perms[] (disabled-with-reason Remove, invite provisioning with one-time copy link, join-request queue, tier selector with Go dark/Reveal memory, exclusive conflict list, join policy, contributor toggle, role dropdowns, branding, featured-deck picker, audit log, ownership transfer, type-the-slug delete); `join.html#token` (fragment stripped on load; peek -> confirm -> join, with handle_required / exclusive_conflict / invite_expired / invite_used messages); `settings.html` (my clubs, sync target via `PUT /api/v1/hs/me/sync-target`, show-on-roster/show-badge toggles, self-declared BattleTag/region/rank). New `js/club-api.js`, `club-perms.js`, `club-ui.js`, `club-badges.js`, `club-page-*.js`, `css/wotan-clubs.css`; "Clubs" tab in the shared nav and "My clubs & sync" in the account menu; club badges on `hearthstone/u.html`. Coded to `CLUBS_NORTHSTAR.md` §7.4 with the IDUNA backend landing in parallel: verified only by `scripts/clubs-affordance-test.js` (plain node, DOM/fetch stub), not in a browser and not against the real API. README updated.
  session: sess-20261009-1745-ee80b668

## 2026-10-11

- Terms of Service (`terms.html`) and Privacy Policy (`privacy.html`): real, plain-English pages describing what WOTAN actually does today (IDUNA SSO sign-in, decks/social/leaderboards/friends-duels, the Flow-based cosmetic hat store, no real-money payments yet) -- explicitly flagged as not lawyer-reviewed, same honesty convention as `EMILY_FOR_BUSINESS/LICENSE.md`. Contact address is a placeholder (`legal@wotan.okemily.com`) pending a real inbox.
- Sitewide cookie notice + legal footer (`js/cookie-consent.js`), added to every page including `DEADWEIGHT/index.html` (which loads neither `iduna-sso.js` nor `wotan-nav.js`, so this file is fully self-contained): a dismissible top banner ("by continuing to use this site, you consent to cookies," links to Terms/Privacy, remembered via `localStorage`) plus a permanent small footer with the same two links so they stay reachable after the banner is dismissed. Inserted as the first child of `<body>` (not `position:fixed`) so it pushes the existing sticky topbar down instead of overlapping it.
- Honesty note folded into the Privacy Policy itself: WOTAN's own pages keep you signed in via browser local storage, not traditional cookies -- only IDUNA's own hosted login/admin pages set real HttpOnly session cookies. The banner still says "cookies" (the founder's own requested wording, and the common umbrella term) but the policy text is precise about which mechanism is actually in play.
  session: sess-20261009-1745-ee80b668

## 2026-10-10

- REDGARDEN is the third game tab (game switch: Deadweight | Hearthstone | Redgarden): `/redgarden/` leaderboard (search), `/redgarden/heroes.html` hero win rates, `/redgarden/u.html?id=` per-player profile (heroes played, recent matches), `/redgarden/play.html`. Own garden-green skin (`css/wotan-rg.css`); the account menu opens the REDGARDEN profile on this tab, so profiles stay separate per game. Reads IDUNA's public `/api/v1/redgarden/*`.
- `/redgarden/connect.html`: the browser half of the REDGARDEN client's IDUNA login (pick a name -> guest account, add an email to save progress, or sign in with IDUNA / email), then hands the result to the game over a loopback callback.
- Tracker page: one-time installer command that puts a "WOTAN Hearthstone Tracker" icon on the Desktop and Start menu; the icon always runs the newest uplink (the old paste-every-time command is under "Run once without installing").
- Win/loss per exact deck: a record only enters the public win rate when its player shares it (publishing shares; "Share my stats for this deck" on a private deck does it without publishing). Private pages show my record, the public rate and the projected global rate. Identical public decks are one deck named by the first publisher.
- Deck library has a "My private decks" tab (public library is public-only); publishing a deck requires a handle.
- Decks played in the tracker sync into the deck library when the game ends: private by default (publish per deck, or turn on "Publish decks instantly" on the tracker page), a changed deck is saved as a copy, and each deck shows its tracked win rate.
- Hearthstone live deck tracker page (private per player): token mint, uplink command, cards-left view (sess-20261009-1745-ee80b668)


## 2026-10-09

- Hearthstone deck section (`/hearthstone/`: Decks, Submit, Feed, Players, deck detail, profile) + shared topbar with DEADWEIGHT | HEARTHSTONE switch and one account widget (`js/wotan-nav.js`) on every page; store/friends no longer render their own Sign-in buttons. IDUNA `/api/v1/hs/*` backs it. See `HEARTHSTONE_NORTHSTAR.md`. README updated. (sess-20261008-0123-53e30776)

## 2026-10-04

- K8S-MV-03: wotan.okemily.com moved to GKE (static nginx pod; /api -> IDUNA and /DEADWEIGHT/ws -> bridge as Gateway path routes). Cert: *.okemily.com. (sess-20260923-1030-4a526255)


## 2026-09-28

- Real DEADWEIGHT game client deployed under /DEADWEIGHT/ (plain copy of DEADWEIGHT/web's built native-wasm client), linked from every page's nav. New /DEADWEIGHT/ws nginx location for the WebSocket bridge (not yet installed on the live box). See README.md. (sess-20260923-1030-4a526255)


## 2026-09-25 (3)
- Add shankpit.html: basic SHANKPIT kills/deaths/K-D/sessions leaderboard, reading new IDUNA
  endpoint GET /api/v1/shankpit/leaderboard off SHANKPIT's existing per-match write path (S550,
  founder real-time: "add shankpit to WOTAN... if you have an iduna account you have a shankpit
  account... for now we need basic shankpit match tracking")

## 2026-09-25 (2)
- Add matches.html: real DEADWEIGHT leaderboard, recent-match list, and a round-by-round replay viewer (S547) driven by new IDUNA match-log endpoints (sess-20260923-1030-4a526255)
- fix(auth): **SSO session is now sticky across pages** (founder real-time: "the SSO should be
  sticky when i click around it forgets im logged in"). New shared `js/iduna-sso.js`
  (`getIdunaSession`/`setIdunaSession`/`clearIdunaSession`/`buildSsoURL`/`handleIdunaSsoReturn`),
  loaded by both `store.html` and `friends.html`. Before this, each page kept its own separate
  localStorage key and only ever recognized a session right after an SSO redirect landed on THAT
  page -- navigating from one page to the other looked like being logged out. Both pages'
  `handleSsoReturn()` now check a fresh SSO return first, then fall back to the shared session from
  an earlier page visit; `friends.html` silently re-exchanges the shared session for a fresh
  DEADWEIGHT token on every load rather than trusting a possibly-stale cached one. `logout()` on
  either page now clears the shared session too, so logging out is sticky in the same way.
- Related IDUNA-side fix (see `IDUNA` `5f7c9f9`/`bd3d7cc`): a generically-registered identity (no
  game scope) used to dead-end -- "no account for that game" on friends.html, "email already
  taken" on the DEADWEIGHT client's own claim-account flow, with no way out. `sso-exchange` and
  game-scoped `email-login` now claim an unscoped identity for the first game that legitimately
  uses it.

## 2026-09-25
- feat(auth): **friends.html no longer collects a password of its own** (founder real-time: "make
  it work for Friends and Duels", the direct follow-up to 2026-09-24's store.html SSO cutover).
  Removed the inline email/password form; a "Sign in with IDUNA" link now sends the browser to
  IDUNA's own SSO page, same as store.html. Genuinely different underneath, though: DEADWEIGHT
  friends/duels are keyed to a game-scoped player token (`player_id`/`game`/`permissions` claims),
  which the generic SSO JWT isn't shaped for -- so `handleSsoReturn()` now exchanges the SSO token
  for a real DEADWEIGHT token via a new IDUNA endpoint, `POST /api/v1/games/deadweight/
  sso-exchange` (see `IDUNA` `50655f5`), before storing it exactly like the old inline form did. An
  IDUNA identity with no DEADWEIGHT account linked gets a real, honest error message pointing at
  the DEADWEIGHT client's own "link email" flow, not a silent new registration. See `WOTAN/
  CLAUDE.md`'s "Auth -- IDUNA as SSO" section for the full rationale. Node-syntax-checked; the
  backend round trip is proven end to end by IDUNA's own `TestSSOExchange_*` tests; the actual
  browser click-through was not screenshotted (no headless Chrome in this sandbox).

## 2026-09-24 (5)
- feat(auth): **store.html no longer collects a password of its own** (founder real-time:
  "instead of putting your password into page on wotan iduna needs to become the SSO"). Removed
  the inline email/password/confirm-password form and its eye-toggle show/hide buttons entirely;
  the "Sign in with IDUNA" link now sends the browser to IDUNA's own dedicated SSO login page
  (`https://iam.okemily.com/?redirect_uri=<this page's own URL>`, see `IDUNA/internal/http/
  handlers/sso_login.go`) -- a real cross-domain redirect, not a same-origin trick. On return,
  IDUNA hands the JWT back via a URL fragment (`#sso_token=...&player_id=...&display_name=...`),
  which `handleSsoReturn()` reads, stores in `localStorage` exactly like the old inline form did,
  and scrubs from the URL (`history.replaceState`) so a refresh/share never carries the token.
  The `?signup=1` deep link from GFD's own login screen (Ctrl+Alt+S) still works, now forwarded
  as a query param onto the SSO page so it can default to register mode instead of focusing a
  local field. Added a shared `.button` class to `css/wotan-theme.css` (mirrors the existing
  `button`/`button.secondary`/`.gold` rules onto `<a>` elements) so a link can be styled like a
  button -- reusable by any future page, not store.html-specific.
  **Depends on `iduna.service` actually carrying the new SSO route and, ideally,
  `iam.okemily.com`'s DNS/cert existing (`IDUNA/ops/nginx/iam-okemily.conf` +
  `sudo-queue/91-iam-okemily-sso-domain.sh`, neither live yet) -- this commit is held un-deployed
  (not yet rsynced via `~/wotan-deploy.sh`) until then, since deploying it first would break the
  live hat-store login for real users.** `friends.html`'s own login form is untouched -- it
  authenticates DEADWEIGHT accounts, a genuinely separate credential system from IDUNA platform
  accounts (see this file's own 2026-09-24 entries for S536/S537), out of scope for this change.

## 2026-09-24 (4)
- feat(design): **full visual redesign — BRAWLPIT "neon brutalist" art direction** (founder
  real-time: "improve the design of the WOTAN platform use the brawlpit aesthetic the neon
  brutalist look but make it clean and readable and friendly the shankpit menu color pallette" /
  "attaching an example of a shankpit style art direction with IDUNA undertones use this as
  inspo"). New shared theme (`css/wotan-theme.css`), applied to all 5 live pages
  (`index.html`, `decks.html`, `store.html`, `profile.html`, `friends.html`) in place of each
  page's own copy-pasted `:root`/base `<style>` block. Palette: near-black violet background
  (`--bg: #0b0518`), violet primary accent (`--violet`/`--violet-bright`), a gold "IDUNA
  undertone" secondary accent (`--gold`/`--gold-bright`) used for the active-nav pill and
  highlight numbers, cyan/orange/red/blue/green utility colors -- `decks.html`'s existing
  Offense/Operations/Defense card-type coloring rides the same CSS variables unchanged (its JS
  only ever referenced those variables/classes by name, never a hardcoded hex, so the recolor
  was a pure CSS-layer change). Shared component styles: topbar/nav with `aria-current="page"`
  active-state styling, cards, buttons (primary/secondary/danger/gold), badges, form inputs,
  Space Grotesk display font. Deliberately no light-mode variant -- a neon-brutalist identity
  doesn't have one; this repo is dark-only now, a deliberate call, not an oversight. One real
  bug found and fixed during the centralization: `store.html`'s JS emits a bare
  `class="badge"` (no `.pending`/`.accepted`/`.declined` modifier) for "Owned"/"Equipped"
  states, which the new shared `.badge` base (unstyled without a modifier, by design) would
  have rendered colorless -- added a page-local override. Verified with real headless
  (Playwright/Chromium) screenshots of all 5 pages served locally, checked for readability,
  contrast, and no leftover unstyled elements before shipping -- not just "the CSS parses."

## 2026-09-24 (3)
- chore(verify): diagnosed and cleared a stalled background run of the Duel Phase 3c e2e harness
  (`duel_wotan_phase3c_e2e.sh`/`.js`, scratch, not committed) and re-ran it fresh against the
  currently-deployed `friends.html` (MD5-confirmed identical to `/var/www/wotan/friends.html`).
  Root cause: the harness hardcoded its Chrome remote-debugging port (`19223`) with no timeout on
  any CDP round-trip -- if a prior run's Chrome process wasn't fully reaped before a rerun, the
  new instance either fails to bind that port or the script ends up talking to a stale/half-dead
  one, and an unanswered CDP message then hangs forever with no self-recovery (this is what
  happened to task `bcud2ohkw` earlier the same day: killed by exact PID after confirming via
  `/proc/*/cmdline` it was scratch, not a live service). Checked directly before doing anything
  else: no process was actually still running or bound to that port at the time of this pass --
  the earlier stall had already been cleared. Randomized the port in the scratch harness so a
  future rerun can't collide with a leftover instance the same way. Fresh run: real headless
  Chrome loaded the real `friends.html`, logged in, rendered the accepted duel's `match_token` +
  Copy token button, and a real (CDP-synthesized, trusted) click resolved
  `navigator.clipboard.writeText()` -- button showed "Copied!", screenshotted. No app code
  changed; this reconfirms Duel Phase 3c (`61bfbce`, Apple #20690, `EMILY/BACKLOG.md` SECTION 537)
  is genuinely shipped and working against what's live today, not just what was true when it was
  first verified. (sess-20260923-1030-4a526255)

## 2026-09-24 (2)
- ops+feat: **WOTAN is now the real front door** (S540, founder real-time: "finish shipping the
  new WOTAN stuff / wotan.okemily.com should be the front door to the online social tournament
  site"). Closed the one real gap left after S537/S536: `iduna.service` was still running a build
  from before the friends/duels/profiles routes (`70b6b06`, `2716c8e`) landed, so every one of
  `friends.html`'s calls would have 404'd against the real deployed API despite passing every
  fixture-based test. Rebuilt IDUNA from current `main` (`go test ./...` clean across all 30+
  packages), restarted `iduna.service` (health check passed, no downtime beyond the restart
  itself), and re-deployed this repo's own `friends.html`/`profile.html` (previously committed
  but never actually rsynced to `/var/www/wotan` -- deploy is a separate manual step from
  `git push` here, and it had been missed). **Live-verified end to end against the real production
  stack, not a fixture**: registered two real throwaway DEADWEIGHT accounts through
  `wotan.okemily.com`'s own `/api/` proxy, upgraded both to email/password, logged in, sent and
  accepted a real friend request, challenged and accepted a real duel, and confirmed a real,
  correctly-shaped `match_token` came back -- the exact same call chain `friends.html` makes
  itself, just driven by curl instead of a browser. `GET .../players/{id}/profile` also confirmed
  live (friend_count reflected the new friendship).
  `index.html` rewritten: dropped the "Under construction" badge and the "old page is still at
  okemily.com/tournaments.html until this page fully replaces it" framing (had the direction of
  the pointer backwards) -- now `Live`, leads with Player Profiles/Friends & Duels, and points
  outward to `okemily.com/tournaments.html` only for the content that's genuinely still only
  there (REDGARDEN leaderboard, hero stats, GFD Battlegrounds demo). `OKEMILY/tournaments.html`
  got a matching banner pointing back here (see that repo's own CHANGELOG). `README.md` updated
  per SAGA README Reality. (sess-20260923-1030-4a526255)

## 2026-09-24
- feat: Duel Phase 3c -- `friends.html` surfaces the live match_token on an accepted duel (S537
  Duel Phase 2, Phase 3, WOTAN half). WOTAN has no game client of its own to queue a match into --
  the native SDL2 (Phase 3a, DEADWEIGHT `9afdda5`) and browser (Phase 3b, DEADWEIGHT `e16dbfa`)
  clients already read this same token straight from IDUNA and show their own Play button, so
  `friends.html`'s `loadDuels()` renders the raw token in a monospace box with a **Copy token**
  button (`navigator.clipboard.writeText`) for the one real audience WOTAN can serve directly:
  `dw_client --match-token TOK`, a real, live CLI flag as of Phase 2. Live-verified with a real
  headless Chrome (Chrome DevTools Protocol) loading the actual, unmodified `friends.html` against
  a fake same-origin IDUNA seeded with an accepted duel + token, confirming the token box and
  button render with the exact expected value, and that a real (CDP-synthesized, trusted-click)
  click resolves `writeText()` successfully (button shows "Copied!"). No app code needed a CORS
  workaround for this test -- served same-origin, matching production's real nginx `/api/` proxy.
  Closes SECTION 537's Duel Phase 2, Phase 3 entirely (3a/3b/3c all shipped). (sess-20260923-1030-4a526255)
- feat: DEADWEIGHT friends & duels (`friends.html`) and public player profiles (`profile.html`) -- founder real-time: "add iduna online accounts / add social features / profiles / friends / friendly challenges (duels) / for DEADWEIGHT / WOTAN". New IDUNA routes under `/api/v1/games/deadweight/...` (friend-requests, friends, duels, players/{id}/profile -- IDUNA commit 70b6b06). `friends.html` logs in with a DEADWEIGHT account (separate credential system from `store.html`'s IDUNA login) to manage requests/friends/duels; `profile.html` is a public, no-login profile lookup. Verified: `node --check` on both pages' scripts, headless-Chrome screenshots of both pages (and the updated `index.html` nav), and a manual field-by-field contract check against `game_social.go`'s real JSON output. Not yet live-tested end to end through the real deployed API -- the IDUNA build carrying these routes is committed/pushed but not yet deployed to `iduna.service` (same real, named gap as the BIG_O IDUNA app work, 2026-09-23). `index.html`/`README.md` updated per SAGA README Reality. (sess-20260923-1030-4a526255)

## 2026-09-19
- deploy: retheme colours/keywords live, season note (pre-retheme decks archived) (sess-20260918-1725-497f394f)
- feat(decks): Offense/Operations/Defense colours, keyword column/filter/legend, cards.json v2 (105 cards); not deployed until the server ships the retheme (sess-20260918-1725-497f394f)

- feat: DEADWEIGHT Draft Decks browser (decks.html) -- drafted decks + win rates, filters/sorts, big card tooltip on hover, per-card records tab; data/cards.json generated from DEADWEIGHT; README/CLAUDE status corrected (site is live) (sess-20260918-1725-497f394f)


## 2026-09-04 (4)

- feat(store): `?signup=1` (from GFD's own new `Ctrl+Alt+S` sign-up shortcut, `GFD-UA-001`)
  focuses the email field and hints toward the register button on load.

## 2026-09-04 (3)

- feat(store): `WOTAN-997` -- `store.html`'s register form now has a real "Confirm Password"
  field, validated (`password !== confirm` → real error, no request sent) only on the register
  path, never enforced on login (a returning login only ever needs the one real password on
  file). Both the password and confirm-password fields get their own independent show/hide
  ("eye") toggle button, flipping `type="password"`/`type="text"` per field. JS syntax-checked;
  no live browser test (no headless-browser harness in this repo, same real limitation IDUXN-003
  already named for a different repo's own page JS).

## 2026-09-04 (2)

- ops: **WOTAN-DNS-001 fully live.** `sudo-queue/48-setup-wotan-nginx-and-dir.sh` ran (nginx site
  + Let's Encrypt cert + initial deploy) but the site came up as a real, live 403 Forbidden:
  `wotan-deploy.sh`'s `rsync -a` faithfully mirrors the SOURCE repo's own file permissions into
  `/var/www/wotan`, and this repo's own checkout was `770`/`660` (no "other" access) instead of
  `OKEMILY`'s own `775`/`674` world-readable convention — so nginx's `www-data` worker genuinely
  couldn't read anything it just deployed. Real, root-cause fix, no sudo needed (this repo is
  `fatbaby`-owned): `chmod 775` the repo root + subdirectories, `664` the files, matching
  `OKEMILY`'s own precedent exactly, then re-ran `wotan-deploy.sh`. Live-verified:
  `https://wotan.okemily.com/` and `/store.html` both real `200`s over real HTTPS with the
  correct HTTP→HTTPS redirect (`--hsts`/`--redirect` from certbot), and `store.html`'s own
  `/api/` proxy confirmed reaching the real live IDUNA (`/api/v1/hats` → real 401, `/api/v1/auth/
  email/login` → real "invalid email or password" for a bogus login, not a proxy/connection
  error). WOTAN's own `store.html` (Phase 2, shipped 2026-09-04) is now genuinely reachable from
  the outside for the first time.

## 2026-09-04

- feat: `store.html` — the real WOTAN_HAT_STORE_NORTHSTAR.md Phase 2 store page (kanban
  `WTHS-0000`). Plain client-side HTML/JS (no framework, matching this repo's own established
  stack), real IDUNA email/password login (`POST /api/v1/auth/email/login` or `/register`, JWT
  kept in localStorage), resolves the logged-in player's own GFD character
  (`GET /api/v1/characters/by-player/:id`), lists the real hat catalog (`GET /api/v1/hats`) and
  the character's own owned hats, buys (`POST .../hats/buy`) and equips
  (`PATCH .../hats/equip`) against IDUNA's real Phase 1 endpoints. All calls go through this
  repo's own same-origin `/api/` nginx proxy (new block added to `ops/nginx-wotan.conf`,
  matching `OKEMILY/ops/nginx-okemily.conf`'s own pattern) — no CORS or cross-origin bearer-token
  handling needed. Linked from `index.html`. JS syntax-checked (`node --check` on the extracted
  script); no live/browser verification possible yet since this subdomain isn't deployed
  (`WOTAN-DNS-001` still blocked on an operator running the queued sudo script).
- Real, found-live security fix in IDUNA while building this page: `handleBuyHat`/
  `handleEquipHat` had no ownership check at all — see `IDUNA/CHANGELOG.md`'s own 2026-09-04 (2)
  entry. Fixed before this page could ever reach those endpoints with a real player JWT.

## 2026-09-03

- feat: initial scaffold. Real placeholder `index.html` (matches `OKEMILY/tournaments.html`'s own
  design system — same `:root` palette), `CLAUDE.md`, `README.md`. Kanban `WOTAN-REPO-001`
  ("GITHUB REPO CREATED") — founder pre-created this repo empty; this is the first real commit.
  Not deployed yet — needs `WOTAN-DNS-001` (Cloudflare subdomain) + a real nginx server block
  first.

## 2026-10-15
- ops(identity): Twitch OAuth credentials set in live `iduna-env`, IDUNA restarted; `/auth/sso/twitch/start` verified 302 to Twitch with empty scope and `iam.okemily.com` callback (IDENT-04 Twitch half). Full browser round trip still unverified.
- docs(identity): reconcile IDENTITY_NORTHSTAR §2 provider table and README with IQ-2 (Twitch is a login door, IDUNA 50c221d).

## 2026-10-15
- feat(themes): selectable themes Void/Ember/Terminal/Daylight via `html[data-theme]` token overrides + topbar Theme picker (localStorage `wotan_theme`); Hearthstone skin unchanged. Not browser-verified, not deployed.
- feat(hs): Hearthstone pages restyled to the new design (screenshots + WOTAN_Home mockup): `body.hs` re-tokenised to #f3f2f8/white/indigo/gold, Barlow Condensed headings, gold-grid hero band, navy stat card, hex cost gems. Not browser-verified, not deployed.
- feat(hs): deck detail navy win-rate card (win %, bar, wins/losses/tracked games) beside the title block. Not browser-verified.
