/* Flavor Race — Falmouth Flavor Raceway, Leg 1: Woods Hole → Cape Island Café.
   Core: the 5x5 five-taste grid (diagonal = single tastes, off-diagonal = two-taste hybrids).
   Walk the real Woods Hole street graph (OpenStreetMap) on the Woods Hole Flavor Map, check in, log real dishes, fill cells, unlock pins. */
(() => {
const MC = window.FR_MAP, MWS = window.FR_MAP_WS; let M = MC; const D = window.FR_DISHES, $ = s => document.querySelector(s);
const ORDER = ['sweet', 'sour', 'salty', 'bitter', 'umami'];
const T = { sweet: ['Sweet', '#F4A62A'], sour: ['Sour', '#A9C92E'], salty: ['Salty', '#4FA8DC'], bitter: ['Bitter', '#D2602F'], umami: ['Umami', '#A86A3D'] };
const SHAPE = {
  sweet: '<circle cx="12" cy="12" r="8"/>', sour: '<path d="M12 3 21 20H3Z"/>', salty: '<path d="M12 2 20 12 12 22 4 12Z"/>',
  bitter: '<path d="M12 2l2.6 6.4L21 9l-5 4.5L17.5 21 12 17.3 6.5 21 8 13.5 3 9l6.4-.6Z"/>', umami: '<rect x="4" y="5" width="16" height="4" rx="2"/><rect x="4" y="10" width="16" height="4" rx="2"/><rect x="4" y="15" width="16" height="4" rx="2"/>' };
const icon = (t, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="${T[t][1]}" stroke="#0f3a52" stroke-width="1.2">${SHAPE[t]}</svg>`;
const tastes = c => c.split('-').filter(x => T[x]);
const cname = c => tastes(c).map(t => T[t][0]).join(' + ');
const key = (a, b) => [a, b].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y)).join('-');
const label = k => k.split('-').length === 1 || k.split('-')[0] === k.split('-')[1] ? T[k.split('-')[0]][0] : cname(k);
/* Route order (Woods Hole → Falmouth) and how many grid cells unlock each stop. */
const STOPS = [['T1', 0], ['T3', 1], ['T4', 1], ['B3', 2], ['B1', 2], ['B2', 3], ['B4', 3], ['T2', 4], ['L3', 4], ['L4', 5], ['B5', 5], ['L5', 6]];
const NEED = Object.fromEntries(STOPS); const FOOD = STOPS.map(s => s[0]);
const st = { start: null, node: 0, filled: new Set(), sel: null, logs: [], pts: 0, checked: new Set(), visited: new Set(), open: null, t0: 0, done: false, view: 'grid' };
const errs = [];
const cells = () => { const out = []; ORDER.forEach((a, i) => ORDER.forEach((b, j) => { if (j >= i) out.push(i === j ? a : key(a, b)); })); return out; };
const filledN = () => st.filled.size - 1;
const unlocked = k => k === 'T1' || st.open_all;
const LOCKTXT = 'Check in at Syren Harbour first';
/* Official websites (each verified to load, Nov 30 2026). No entry = no verified site, so no button. */
const SITE = { T1: 'https://platinum00001.github.io/syrenharbour.com/', T2: 'https://www.piecoffee.com/', T3: 'https://www.waterstreetkitchen.com/', T4: 'https://www.thecaptainkidd.com/',
  B2: 'https://www.landfallwoodshole.com/', B3: 'https://www.shuckerswoodshole.com/', B4: 'https://quicksholetaqueria.com/', B5: 'https://www.quahogrepublic.com/leeside',
  L3: 'https://www.coffeeobsession.com/', L5: 'https://capeislandcafe.com' };
const openSite = k => { if (SITE[k]) window.open(SITE[k], '_blank', 'noopener'); };
function avail(c) { if (st.filled.has(c)) return false; const p = c.split('-');
  if (st.open_all) return true; if (p.length === 1) return false; return p.includes(st.start);
  if (p.length === 1) return [...st.filled].some(f => f.split('-').length === 2 && f.split('-').includes(p[0]));
  return st.filled.has(p[0]) || st.filled.has(p[1]); }
const fits = (dc, c) => { const ts = tastes(dc); return c.split('-').every(t => ts.includes(t)); };
const providers = c => FOOD.filter(k => D[k].dishes.some(d => fits(d[1], c)));

/* ---------- title ---------- */
function showTitle(id) {
  ['tHome', 'tFlavor', 'tHowto'].forEach(k => { const el = $('#' + k); if (el) el.hidden = k !== id; });
}
$('#flavorPick').innerHTML = ORDER.map(t => `<button class="fl" data-t="${t}" style="--c:${T[t][1]}">${icon(t, 30)}${T[t][0]}</button>`).join('');
$('#flavorPick').onclick = e => { const b = e.target.closest('.fl'); if (!b) return; SFX.init(); SFX.play('taste', b.dataset.t);
  document.querySelectorAll('.fl').forEach(x => x.classList.toggle('sel', x === b)); st.start = b.dataset.t; $('#btnStart').disabled = false; };
const best = JSON.parse(localStorage.getItem('flavorRace.leg1.best') || 'null');
if (best) $('#bestLine').textContent = `Best run to Cape Island Café: ${fmt(best.ms)} · ${best.pts} pts`;
(function () { const m = +localStorage.getItem('flavorRace.match3.best') || 0; if (m) $('#matchBest').textContent = `Best Flavor Match: ${m}`; })();
$('#btnStart').onclick = () => { SFX.init(); SFX.play('quest'); begin(); };
$('#btnRace').onclick = () => { SFX.init(); SFX.play('tap'); showTitle('tFlavor'); };
$('#btnMatch').onclick = () => { SFX.init(); SFX.play('quest'); if (!st.start) st.start = 'sweet'; begin({ atSyren: true, openMatch: true }); };
$('#btnHowtoTitle').onclick = () => { SFX.play && SFX.init(); SFX.play('tap'); showTitle('tHowto'); };
$('#tFlavorBack').onclick = $('#tHowtoBack').onclick = () => { SFX.play('tap'); showTitle('tHome'); };
const titleMap = $('#titleMap');
if (titleMap) { titleMap.value = localStorage.getItem('flavorRace.map.v2') || 'water';
  titleMap.onchange = e => { SFX.init(); SFX.play('tap'); /* mapMode is assigned later; hook is rebound after setMapMode exists */ window.FR && FR.setMapMode ? FR.setMapMode(e.target.value) : localStorage.setItem('flavorRace.map.v2', e.target.value); }; }

/* ---------- graph ---------- */
let N = MC.nodes; const NC = MC.nodes, adj = NC.map(() => []);
M.edges.forEach(([a, b]) => { const d = Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]); adj[a].push([b, d]); adj[b].push([a, d]); });
function nearest(x, y) { let bi = 0, bd = 1e9; for (let i = 0; i < N.length; i++) { const d = (N[i][0] - x) ** 2 + (N[i][1] - y) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; }
function path(a, b) {
  const dist = new Float64Array(N.length).fill(Infinity), prev = new Int32Array(N.length).fill(-1), heap = [[0, a]]; dist[a] = 0;
  while (heap.length) { let mi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[mi][0]) mi = i; const [d, u] = heap.splice(mi, 1)[0];
    if (u === b) break; if (d > dist[u]) continue; for (const [v, w] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; prev[v] = u; heap.push([d + w, v]); } }
  const p = []; for (let u = b; u !== -1; u = prev[u]) p.unshift(u); return p[0] === a ? p : [a];
}
const BIZ = MC.biz; FOOD.forEach(k => { if (BIZ[k] && BIZ[k].pin) BIZ[k].node = nearest(...BIZ[k].pin); });
BIZ.L5.node = nearest(...(MC.falmouth || [2124.7, 507.9]));  /* graph state always lives on Classic node ids */
const zk = () => M.zk || 1;  /* zoom scale of the current map relative to Classic (Water Street art is 4x bigger) */

/* ---------- board / camera ---------- */
const vp = $('#viewport'), board = $('#board'), ov = $('#ov');
let cam = { s: 1, x: 0, y: 0 }, player = { x: 0, y: 0 };
ov.setAttribute('viewBox', `0 0 ${M.W} ${M.H}`);
const psNow = () => { const k = 1 / zk(); return k * Math.min(1, 1.9 / (cam.s * k)); };
const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let camQ = false;
function applyCam() { if (camQ) return; camQ = true; requestAnimationFrame(() => { camQ = false; board.style.transform = `translate3d(${cam.x}px,${cam.y}px,0) scale(${cam.s})`; ov.style.setProperty('--ps', psNow().toFixed(3)); updateTiles(); }); }
/* hi-res tiles (full 300 dpi art, 1024 px tiles) load only when zoomed in and in view */
const tileEls = {};
const MODES = ['water', 'classic', 'detailed'], MODE_NAME = { classic: 'Classic', detailed: 'Detailed', water: 'Water Street' };
function loadMapPref() {
  const ok = m => MODES.includes(m) && !(m === 'water' && !MWS);
  const v2 = localStorage.getItem('flavorRace.map.v2');
  if (ok(v2)) return v2;
  /* one-time migrate: old saved Classic becomes Water Street (the new base). Detailed / Water Street stay. */
  const v1 = localStorage.getItem('flavorRace.map');
  const m = (v1 === 'detailed' || v1 === 'water') && ok(v1) ? v1 : (MWS ? 'water' : 'classic');
  try { localStorage.setItem('flavorRace.map.v2', m); } catch (e) {}
  return m;
}
let mapMode = loadMapPref();
function updateTiles() { if (mapMode === 'classic' || !M.tiles || cam.s * (window.devicePixelRatio || 1) < .9) return;
  const w = vp.clientWidth, h = vp.clientHeight, x0 = -cam.x / cam.s, y0 = -cam.y / cam.s, x1 = x0 + w / cam.s, y1 = y0 + h / cam.s;
  for (const [r, c, x, y, tw, th] of M.tiles) { const id = r + '_' + c; if (tileEls[id] || x > x1 || y > y1 || x + tw < x0 || y + th < y0) continue;
    const im = new Image(); im.className = 'tile'; im.alt = ''; im.decoding = 'async'; im.onload = () => im.classList.add('on'); im.src = (M.tilePath || 'assets/art/tiles/hi_') + id + '.jpg';
    im.style.cssText = `left:${x}px;top:${y}px;width:${tw}px;height:${th}px`; $('#tiles').appendChild(im); tileEls[id] = im; } }
function clampCam() { const w = vp.clientWidth, h = vp.clientHeight; cam.s = Math.max(Math.min(w / M.W, h / M.H), Math.min(cam.s, M.maxZoom || (mapMode === 'detailed' ? 6 : 4)));
  cam.x = Math.min(0, Math.max(w - M.W * cam.s, cam.x)); cam.y = Math.min(0, Math.max(h - M.H * cam.s, cam.y));
  if (M.W * cam.s < w) cam.x = (w - M.W * cam.s) / 2; if (M.H * cam.s < h) cam.y = (h - M.H * cam.s) / 2; }
function centerOn(x, y, s) { if (s) cam.s = s; cam.x = vp.clientWidth / 2 - x * cam.s; cam.y = vp.clientHeight / 2 - y * cam.s; clampCam(); applyCam(); }
function zoomAt(f, cx, cy) { const bx = (cx - cam.x) / cam.s, by = (cy - cam.y) / cam.s; cam.s *= f; clampCam(); cam.x = cx - bx * cam.s; cam.y = cy - by * cam.s; clampCam(); applyCam(); }
$('#zin').onclick = () => zoomAt(1.4, vp.clientWidth / 2, vp.clientHeight / 2);
$('#zout').onclick = () => zoomAt(1 / 1.4, vp.clientWidth / 2, vp.clientHeight / 2);
$('#zme').onclick = () => centerOn(player.x, player.y, Math.max(cam.s, 1.6 * zk()));
vp.addEventListener('wheel', e => { e.preventDefault(); const r = vp.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
const ptrs = new Map(); let drag = null, pinch = null, glide = null;
function glideStep() { if (!glide) return; glide.vx *= .92; glide.vy *= .92; cam.x += glide.vx * 16; cam.y += glide.vy * 16; clampCam(); applyCam();
  if (Math.abs(glide.vx) + Math.abs(glide.vy) < .02) { glide = null; return; } requestAnimationFrame(glideStep); }
vp.addEventListener('pointerdown', e => { if (e.target.closest('.zoom') || e.target.closest('#clusters')) return; glide = null; vp.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  const r = vp.getBoundingClientRect();
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, target: e.target, edge: e.clientX - r.left < 22, lt: performance.now(), lx: e.clientX, ly: e.clientY, vx: 0, vy: 0 };
  else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: cam.s, mx: (a[0] + b[0]) / 2, done: false }; drag = null; } });
vp.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], r = vp.getBoundingClientRect(); const d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2;
    if (!pinch.done && Math.abs(mx - pinch.mx) > 90 && Math.abs(d - pinch.d) < 40) { pinch.done = true; navStep(mx > pinch.mx ? -1 : 1); toast(mx > pinch.mx ? '◀ Previous panel' : 'Next panel ▶'); return; }
    if (!pinch.done) zoomAt(pinch.s * d / pinch.d / cam.s, mx - r.left, (a[1] + b[1]) / 2 - r.top); return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 8) drag.moved = true;
    if (drag.edge) { if (dx > 80 && Math.abs(dy) < 60) { drag.edge = false; drag.moved = true; drag.noPan = true; navStep(-1); toast('◀ Previous panel'); } else if (dx < 80) return; }
    if (drag.moved && !drag.noPan) { const now = performance.now(), dt = Math.max(1, now - drag.lt); drag.vx = (e.clientX - drag.lx) / dt; drag.vy = (e.clientY - drag.ly) / dt; drag.lt = now; drag.lx = e.clientX; drag.ly = e.clientY;
      cam.x = drag.cx + dx; cam.y = drag.cy + dy; clampCam(); applyCam(); } } });
const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (drag && !drag.moved && ptrs.size === 0) { const r = vp.getBoundingClientRect(); tapBoard((e.clientX - r.left - cam.x) / cam.s, (e.clientY - r.top - cam.y) / cam.s, drag.target); }
  else if (drag && drag.moved && !drag.noPan && !RM && performance.now() - drag.lt < 80) { glide = { vx: drag.vx, vy: drag.vy }; requestAnimationFrame(glideStep); }
  if (ptrs.size === 0) drag = null; };
vp.addEventListener('pointerup', up);

/* ---------- pins (spread apart so each is a big tap target) ---------- */
const EXIT = { name: 'Woods Hole Road → Falmouth', pin: M.falmouth || [2124.7, 507.9] };
const PIN = {};
function layoutPins() {
  if (M.pins) { FOOD.forEach(k => { const q = M.pins[k]; if (q) PIN[k] = { x: q[0], y: q[1], ax: q[0], ay: q[1] }; }); return; }
  FOOD.filter(k => k !== 'L5').forEach(k => { PIN[k] = { x: BIZ[k].pin[0], y: BIZ[k].pin[1], ax: BIZ[k].pin[0], ay: BIZ[k].pin[1] }; });
  const ks = Object.keys(PIN);
  for (let it = 0; it < 220; it++) for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = PIN[ks[i]], b = PIN[ks[j]], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .1, m = 40;
    if (d < m) { const f = (m - d) / 2 / d; a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f; } }
  PIN.L5 = { x: EXIT.pin[0], y: EXIT.pin[1], ax: EXIT.pin[0], ay: EXIT.pin[1] };
}
function drawOverlay() {
  let h = '';
  for (const [k, b] of Object.entries(BIZ)) { if (mapMode === 'water') break; const [x, y, w, hh] = b.slot; h += `<rect class="slot ${D[k] ? 'food' : ''} ${D[k] && st.sel && providers(st.sel).includes(k) && unlocked(k) ? 'quest' : ''}" data-k="${k}" x="${x}" y="${y}" width="${w}" height="${hh}" rx="10"/>`;
    if (D[k] && SITE[k]) h += `<g class="adlink" data-url="${k}" transform="translate(${x + w - 30},${y + 30})"><title>Visit ${D[k].name} website</title><circle r="22"/><text y="8" text-anchor="middle">↗</text></g>`; }
  h += detailLayer() + animLayer() + vignette();
  h += '<polyline id="trail" fill="none" stroke="#c8323a" stroke-width="${4 / zk()}" stroke-dasharray="${8 / zk()} ${6 / zk()}" stroke-linecap="round" points=""/>';
  const pv = st.sel ? providers(st.sel) : [];
  for (const k of FOOD) { const p = PIN[k], un = unlocked(k), hot = un && pv.includes(k), vis = st.visited.has(k);
    const fill = !un ? '#9aa3a8' : vis ? '#5fb7a8' : '#c8323a';
    h += `<line x1="${p.ax}" y1="${p.ay}" x2="${p.x}" y2="${p.y}" stroke="#0f3a52" stroke-width="2" opacity=".6"/><circle cx="${p.ax}" cy="${p.ay}" r="3" fill="#0f3a52"/>`;
    h += `<g class="pin ${hot ? 'quest' : ''} ${un ? '' : 'locked'}" data-k="${k}" transform="translate(${p.x},${p.y})"><g class="ps"><g class="bob" style="animation-delay:-${(FOOD.indexOf(k) * .37).toFixed(2)}s"><circle class="halo" r="16"/>
      ${k === 'T1' || k === 'L5' ? `<line x1="0" y1="-17" x2="0" y2="-40" stroke="#0f3a52" stroke-width="2.5"/><path class="flag" d="M0 -40 L20 -35 L0 -29Z" fill="${k === 'T1' ? '#c8323a' : '#F4A62A'}"/>` : ''}
      <circle r="17" fill="${fill}" stroke="#fff" stroke-width="3.5"/>${un ? `<text y="5.5" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${vis ? '✓' : FOOD.indexOf(k) + 1}</text>`
      : '<path d="M-5 -1v-3a5 5 0 0 1 10 0v3" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="-7" y="-1" width="14" height="10" rx="2" fill="#fff"/>'}
      ${k === 'L5' ? `<text y="-46" text-anchor="middle" class="pl">Cape Island Café · Falmouth</text>` : ''}</g></g></g>`; }
  h += `<g id="me"><g class="ps"><circle r="18" fill="${T[st.start][1]}" opacity=".35"><animate attributeName="r" values="13;22;13" dur="1.6s" repeatCount="indefinite"/></circle><circle r="11" fill="${T[st.start][1]}" stroke="#fff" stroke-width="3.5"/><circle cy="-3" r="3.2" fill="#0f3a52"/></g></g>`;
  ov.innerHTML = h; placeMe();
}
function placeMe() { const g = $('#me'); if (g) g.setAttribute('transform', `translate(${player.x},${player.y})`); }

/* ---------- live layer: waves, gulls, ferry, car (skipped for reduced motion) ---------- */
function animLayer() { if (RM) return '';
  let h = '<g id="anim" pointer-events="none">';
  (M.water || []).slice(0, 46).forEach(([x, y], i) => { h += `<g transform="translate(${x},${y})"><path class="wv" style="animation-delay:-${(i * .53 % 5).toFixed(2)}s" d="M-12 0q6-5 12 0t12 0"/></g>`; });
  const wt = (M.water || []).filter(p => p[1] > (M.ferryY || 900)); if (wt.length > 1) { let a = wt[0], b = wt[1], bd = 0;
    for (const p of wt) for (const q of wt) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > bd && d < 700) { bd = d; a = p; b = q; } }
    h += `<g><path d="M-16 0 L14 0 L20 -6 L-12 -6Z M-8 -6 L-8 -14 L8 -14 L8 -6" fill="#fff" stroke="#0f3a52" stroke-width="2"/><path d="M-20 3 q10 4 20 0 t20 0" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/>
      <animateMotion dur="70s" repeatCount="indefinite" keyPoints="0;1;1;0;0" keyTimes="0;.45;.5;.95;1" calcMode="linear" path="M${a[0]},${a[1]} L${b[0]},${b[1]}"/></g>`; }
  const road = mapMode === 'water' ? [] : path(BIZ.T2.node, BIZ.L5.node); if (road.length > 3) {
    h += `<g><rect x="-7" y="-4" width="14" height="8" rx="3" fill="#c8323a" stroke="#fff" stroke-width="1.5"/><animateMotion dur="34s" repeatCount="indefinite" rotate="auto" keyPoints="0;1;1;0;0" keyTimes="0;.47;.5;.97;1" calcMode="linear" path="M${road.map(i => N[i].join(',')).join(' L')}"/></g>`; }
  const [mx, my, mw, mh] = M.mapRect;
  [[mx + 80, my + 160, mx + mw * .55, my + 60, 46], [mx + mw * .5, my + mh * .8, mx + 60, my + mh * .45, 58], [mx + 200, my + mh * .3, mx + mw * .45, my + mh * .7, 52]].forEach(([x1, y1, x2, y2, d], i) => {
    h += `<g><path class="gull" style="animation-delay:-${i * .3}s" d="M-9 0q4.5-7 9 0q4.5-7 9 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
      <animateMotion dur="${d}s" repeatCount="indefinite" path="M${x1},${y1} Q${(x1 + x2) / 2},${Math.min(y1, y2) - 120} ${x2},${y2} T${x1},${y1}"/></g>`; });
  return h + '</g>'; }
function vignette() { const holes = FOOD.map(k => PIN[k] ? `<circle cx="${PIN[k].x}" cy="${PIN[k].y}" r="${150 / zk()}" fill="url(#vg)"/>` : '').join('');
  return `<defs><radialGradient id="vg"><stop offset="40%" stop-color="#000"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
    <mask id="vmask"><rect width="${M.W}" height="${M.H}" fill="#fff"/>${holes}</mask></defs><rect id="vig" width="${M.W}" height="${M.H}" fill="#0f3a52" mask="url(#vmask)" pointer-events="none"/>`; }

/* ---------- Detailed map: OSM building footprints, docks, drawbridge, awnings + signs (same coordinate space as Classic) ---------- */
let detailSvg = null;
function detailLayer() { if (detailSvg !== null) return detailSvg; const Dt = M.detail || { bld: [], pier: [], bridge: [] };
  const pts = r => r.map(p => p.join(',')).join(' ');
  const near = r => { const [x, y] = r[0]; return FOOD.some(k => BIZ[k].pin && Math.hypot(BIZ[k].pin[0] - x, BIZ[k].pin[1] - y) < 260); };
  const ROOF = ['#c9714f', '#8c9cab', '#d9be86', '#a3655a', '#7f9a8a'];
  let h = `<g id="detail" pointer-events="none"><defs><pattern id="awn" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="3" height="6" fill="#c8323a"/><rect x="3" width="3" height="6" fill="#fff"/></pattern></defs>`;
  Dt.pier.forEach(r => { h += `<polyline points="${pts(r)}" fill="${r.length > 3 && r[0][0] === r[r.length - 1][0] ? '#b98a55' : 'none'}" stroke="#6b4a2b" stroke-width="2.4" stroke-linejoin="round" opacity=".9"/>`; });
  Dt.bld.filter(near).forEach((r, i) => { h += `<polygon points="${pts(r)}" fill="${ROOF[i % ROOF.length]}" fill-opacity=".62" stroke="#2a2a2a" stroke-width="1.1" stroke-linejoin="round"/>`; });
  Dt.bridge.forEach(r => { h += `<polyline points="${pts(r)}" fill="none" stroke="#1e2a33" stroke-width="9" stroke-linecap="butt"/><polyline points="${pts(r)}" fill="none" stroke="#ffcf6a" stroke-width="2" stroke-dasharray="2 3"/>`; });
  if (Dt.bridge[0]) { const [x, y] = Dt.bridge[0][0]; h += `<text x="${x + 8}" y="${y + 18}" class="dl">Eel Pond drawbridge</text>`; }
  FOOD.forEach(k => { const b = BIZ[k]; if (!b.pin) return; const [x, y] = b.pin;
    h += `<path d="M${x - 9},${y - 4} h18 l-3,5 h-12z" fill="url(#awn)" stroke="#1e2a33" stroke-width=".8"/><text x="${x}" y="${y + 9}" text-anchor="middle" class="dl sign">${D[k].name.replace(/ (Bar & Restaurant|World Famous Raw Bar|Bakery & Café|& General Store|Leeside Pub)$/, '')}</text>`; });
  return (detailSvg = h + '</g>'); }
let curMap = null;  /* null so the first setMapMode always applies board art (HTML defaults to Water Street) */
const toC = (x, y) => M.xf ? [x / M.xf[2] + M.xf[0], y / M.xf[2] + M.xf[1]] : [x, y];
const fromC = (m, x, y) => m.xf ? [(x - m.xf[0]) * m.xf[2], (y - m.xf[1]) * m.xf[2]] : [x, y];
function setMapMode(m, quiet) { if (!MODES.includes(m) || (m === 'water' && !MWS)) m = 'classic';
  const w = vp.clientWidth, h = vp.clientHeight, vc = toC((w / 2 - cam.x) / cam.s, (h / 2 - cam.y) / cam.s), sC = cam.s / zk();
  mapMode = m; try { localStorage.setItem('flavorRace.map.v2', mapMode); localStorage.setItem('flavorRace.map', mapMode); } catch (e) {}
  const nm = m === 'water' ? 'water' : 'classic';
  if (nm !== curMap) { M = nm === 'water' ? MWS : MC; N = M.nodes; curMap = nm;
    const img = $('#mapimg'); img.src = M.art && nm === 'water' ? M.art : 'assets/art/woods-hole-flavor-map.jpg';
    [img, $('#tiles'), ov].forEach(el => { el.style.width = M.W + 'px'; el.style.height = M.H + 'px'; });
    ov.setAttribute('viewBox', `0 0 ${M.W} ${M.H}`);
    $('#tiles').innerHTML = ''; for (const k in tileEls) delete tileEls[k];
    [player.x, player.y] = N[st.node];
    layoutPins(); if (nm === 'water' && !walk && offMap(st.node) && PIN.L5) { player.x = PIN.L5.x; player.y = PIN.L5.y; }
    let rewalk = null; if (walk) { rewalk = [walk.p[walk.p.length - 1], walk.onArrive]; walk = null; [player.x, player.y] = N[st.node]; if (nm === 'water' && offMap(st.node) && PIN.L5) { player.x = PIN.L5.x; player.y = PIN.L5.y; } }
    if ($('#game').classList.contains('on')) { drawOverlay(); const c = fromC(M, ...vc); cam.s = sC * zk(); centerOn(c[0], c[1]); }
    if (rewalk) goTo(...rewalk); }
  vp.classList.toggle('detailed', mapMode === 'detailed'); vp.classList.toggle('water', mapMode === 'water');
  $('#game').classList.toggle('ws-ads', mapMode === 'water');
  renderAdRail();
  $('#mapSel').value = mapMode; if ($('#titleMap')) $('#titleMap').value = mapMode; $('#mMap').textContent = `🗺️ Map: ${MODE_NAME[mapMode]}`;
  clampCam(); applyCam();
  if (!quiet) toast(mapMode === 'detailed' ? 'Detailed map: hi-res art + buildings, docks and signs' : mapMode === 'water' ? 'Water Street map — the Flavor Raceway base. Falmouth is the green edge pin' : 'Classic map'); }
$('#mapSel').onchange = e => { SFX.play('tap'); setMapMode(e.target.value); };
if ($('#titleMap')) { $('#titleMap').value = mapMode; $('#titleMap').onchange = e => { SFX.play('tap'); setMapMode(e.target.value); }; }


function renderAdRail() {
  const el = $('#adrail'); if (!el) return;
  if (mapMode !== 'water') { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  const short = n => n.replace(/ (Bar & Restaurant|World Famous Raw Bar|Bakery & Café|& General Store|Leeside Pub)$/, '');
  el.innerHTML = FOOD.map(k => `<button type="button" class="ad-chip" data-k="${k}"><span>${short(D[k].name)}</span>${SITE[k] ? `<a class="ad-go" href="${SITE[k]}" target="_blank" rel="noopener" aria-label="Visit ${D[k].name} website">↗</a>` : ''}</button>`).join('');
  el.querySelectorAll('.ad-chip').forEach(b => b.onclick = e => {
    if (e.target.closest('.ad-go')) return;
    const k = b.dataset.k; SFX.play('tap'); focusPin(k); openRestaurant(k);
    if (unlocked(k) && st.node !== BIZ[k].node) pickBiz(k);
  });
}

/* ---------- Live Map: restaurant clusters ---------- */
const CLUSTERS = [
  { id: 'eel', name: 'Eel Pond & Drawbridge', ks: ['T1', 'T4', 'B1', 'B3'] },
  { id: 'water', name: 'Water Street', ks: ['T3', 'L3', 'T2'] },
  { id: 'ferry', name: 'Luscombe & Ferry', ks: ['B2', 'B4', 'L4', 'B5'] },
  { id: 'fal', name: 'Falmouth', ks: ['L5'] }];
function zoomCluster(id) { const c = CLUSTERS.find(x => x.id === id); if (!c) return; const ps = c.ks.map(k => PIN[k]).filter(Boolean);
  const xs = ps.map(p => p.x), ys = ps.map(p => p.y), pad = 110 / zk(), bw = Math.max(...xs) - Math.min(...xs) + pad * 2, bh = Math.max(...ys) - Math.min(...ys) + pad * 2;
  const s = Math.min(vp.clientWidth / bw, vp.clientHeight / bh, 3 * zk()); centerOn((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, s);
  st.cluster = id; document.querySelectorAll('[data-cl]').forEach(b => b.classList.toggle('on', b.dataset.cl === id)); }
function renderLive() { st.view = 'live';
  $('#shBody').innerHTML = `<p class="muted">Live Map shows just the restaurant areas. Tap a chip to jump between clusters, then a row or pin to go there. Double-tap a pin to open its card.</p>
    <div class="chips">${CLUSTERS.map(c => `<button class="chip" data-cl="${c.id}">${c.name}</button>`).join('')}</div>
    ${CLUSTERS.map(c => `<h4>${c.name}</h4><div class="lst">${c.ks.map(listRow).join('')}</div>`).join('')}`;
  $('#shBody').querySelectorAll('[data-cl]').forEach(b => b.onclick = () => { SFX.play('tap'); zoomCluster(b.dataset.cl); });
  bindRows(); if (!st.cluster) st.cluster = 'eel'; requestAnimationFrame(() => zoomCluster(st.cluster)); }
$('#clusters').innerHTML = CLUSTERS.map(c => `<button class="chip" data-cl="${c.id}">${c.name}</button>`).join('');
$('#clusters').onclick = e => { const b = e.target.closest('[data-cl]'); if (b) { SFX.play('tap'); zoomCluster(b.dataset.cl); } };

/* ---------- movement ---------- */
let walk = null;
const offMap = i => { const [x, y] = N[i]; return x < 0 || y < 0 || x > M.W || y > M.H; };
function goTo(node, onArrive) { let p = path(st.node, node), cb = onArrive;
  if (mapMode === 'water') {  /* Water Street art covers only the village: walk to the map edge, then hop (Falmouth is off this map) */
    const k0 = p.findIndex(i => !offMap(i)); if (k0 > 0) p = p.slice(k0);
    const j = p.findIndex(i => offMap(i));
    if (j > 0) { p = p.slice(0, j); cb = () => { st.node = node; if (node === BIZ.L5.node && PIN.L5) { player.x = PIN.L5.x; player.y = PIN.L5.y; } else [player.x, player.y] = N[node]; placeMe(); onArrive && onArrive(); }; } }
  walk = { p, i: 0, onArrive: cb, last: performance.now() };
  $('#trail').setAttribute('points', p.map(i => N[i].join(',')).join(' ')); if (st.view === 'rest') render(); requestAnimationFrame(stepWalk); }
function stepWalk(now) { if (!walk) return; const dt = Math.min(.05, (now - walk.last) / 1000); walk.last = now; let move = 190 * (M.walkK || 1) * dt;
  while (move > 0 && walk.i < walk.p.length - 1) { const [tx, ty] = N[walk.p[walk.i + 1]], dx = tx - player.x, dy = ty - player.y, d = Math.hypot(dx, dy);
    if (d <= move) { player.x = tx; player.y = ty; walk.i++; move -= d; st.node = walk.p[walk.i]; } else { player.x += dx / d * move; player.y += dy / d * move; move = 0; } }
  if (Math.random() < .12) SFX.play('step'); placeMe();
  const sx = player.x * cam.s + cam.x, sy = player.y * cam.s + cam.y, w = vp.clientWidth, h = vp.clientHeight;
  if ((sx < w * .25 || sx > w * .75 || sy < h * .25 || sy > h * .75) && !(lastTap.t && now - lastTap.t < 450)) { cam.x += (w / 2 - sx) * .08; cam.y += (h / 2 - sy) * .08; clampCam(); applyCam(); }
  if (walk.i >= walk.p.length - 1) { const cb = walk.onArrive; walk = null; $('#trail').setAttribute('points', ''); cb && cb(); return; }
  requestAnimationFrame(stepWalk); }
let lastTap = {};
function tapPin(k) { const now = performance.now();
  if (lastTap.k === k && now - lastTap.t < 380) { lastTap = {}; if (D[k]) { focusPin(k); openRestaurant(k); } return; }
  lastTap = { k, t: now }; pickBiz(k); }
function tapBoard(x, y, target) {
  const al = target && target.closest && target.closest('.adlink'); if (al) { SFX.play('tap'); return openSite(al.dataset.url); }
  const el = target && target.closest && target.closest('[data-k]'); if (el) return tapPin(el.dataset.k);
  for (const k of FOOD) { const p = PIN[k]; if (Math.hypot(p.x - x, p.y - y) < 26 * psNow()) return tapPin(k); }
  const [mx, my, mw, mh] = M.mapRect; if (x < mx || y < my || x > mx + mw || y > my + mh) return;
  SFX.play('tap'); goTo(nearest(x, y));
}
function pickBiz(k) { SFX.play('tap'); const b = BIZ[k];
  if (!D[k]) return toast(`${b.name} is a wellness partner on the map, not a flavor stop.`);
  if (!unlocked(k)) { SFX.play('no'); return toast(`🔒 ${D[k].name}: ${LOCKTXT}.`); }
  if (st.node === b.node) return arrive(k);
  toast(k === 'L5' ? 'Heading up Woods Hole Road toward Falmouth…' : `Walking to ${D[k].name}…`); goTo(b.node, () => arrive(k)); }
function arrive(k) {
  if (k === 'L5' && !st.visited.has('L5')) return modal(`<span class="t-lane">Shining Sea Bikeway · 3.3 mi</span><h2>On to Falmouth</h2><p class="q-p">You ride the old railroad bed along Vineyard Sound, past Nobska and Surf Drive, into Falmouth Village and up Gifford Street.</p><p class="q-p"><b>Cape Island Café</b> · 316 Gifford St, our featured FlavorQuest pilot café (5% off FlavorQuest-taste items after a verified log).</p><button class="big-btn" id="mOk">Arrive at Cape Island Café</button>`, () => openRestaurant(k));
  openRestaurant(k); }

/* ---------- sheet: 5x5 grid + guidance ---------- */
function renderGrid() { st.open = null; st.view = 'grid';
  let g = '<div class="grid"><div></div>' + ORDER.map(t => `<div class="gh">${icon(t, 18)}</div>`).join('');
  ORDER.forEach((a, i) => { g += `<div class="gh">${icon(a, 18)}</div>`; ORDER.forEach((b, j) => { const c = i === j ? a : key(a, b), f = st.filled.has(c), av = avail(c);
    const bg = f ? (i === j ? T[a][1] : `linear-gradient(135deg,${T[a][1]} 50%,${T[b][1]} 50%)`) : '';
    g += `<button class="cell ${f ? 'f' : av ? 'av' : 'lk'} ${st.sel === c ? 'sel' : ''} ${i === j ? 'diag' : ''}" data-c="${c}" style="${bg ? 'background:' + bg : ''}" aria-label="${label(c)}">${f ? '✓' : av ? '+' : ''}</button>`; }); });
  g += '</div>';
  const avs = cells().filter(avail);
  let guide = '';
  if (st.sel && avail(st.sel)) { const pv = providers(st.sel);
    guide = `<h4>${label(st.sel)}: where to find it</h4><div class="prov">${pv.map(k => { const un = unlocked(k), n = D[k].dishes.filter(d => fits(d[1], st.sel));
      return `<button class="pv ${un ? '' : 'lk'}" data-k="${k}"><b>${un ? '' : '🔒 '}${D[k].name}</b><small>${un ? n.slice(0, 2).map(d => d[0]).join(' · ') + (n.length > 2 ? ` +${n.length - 2} more` : '') : LOCKTXT}</small></button>`; }).join('') || '<p class="muted">No mapped dish yet. Try another cell.</p>'}</div>`; }
  else guide = `<p class="muted">Tap a glowing <b>+</b> cell to pick your next flavor. The map lights up the restaurants that serve it.</p>`;

  $('#shBody').innerHTML = `<div class="gwrap">${g}<div class="ginfo"><div class="q-h"><span class="tag">Leg 1</span><h3>Woods Hole → Falmouth</h3></div>
    <p class="q-p">${st.done ? 'Run finished. Keep filling the grid.' : !st.open_all ? 'First: check in at <b>Syren Harbour</b>, log a dish, or <b>win Flavor Match</b> there. That opens every pin on the map.' : `Grid: <b>${st.filled.size}</b> / 15. Every restaurant is open, including <b>Cape Island Café</b> in Falmouth.`}</p>${st.open_all && !st.done ? '<button class="mini fin" id="finBtn">Finish run</button>' : ''}
    <p class="muted">${avs.length} flavor${avs.length === 1 ? '' : 's'} open next.</p></div></div>${guide}`;
  $('#shBody').querySelectorAll('.cell').forEach(el => el.onclick = () => { const c = el.dataset.c; if (!avail(c)) { SFX.play('no'); return toast(st.filled.has(c) ? `${label(c)} is already filled` : (st.open_all ? `${label(c)} is filled` : `${label(c)} opens after your Syren Harbour log. Start with a ${T[st.start][0]} pair.`)); }
    SFX.play('taste', c.split('-')[0]); st.sel = c; render(); drawOverlay(); });
  const fb = $('#finBtn'); if (fb) fb.onclick = () => askFinish();
  $('#shBody').querySelectorAll('.pv').forEach(el => el.onclick = () => { if (!unlocked(el.dataset.k)) { focusPin(el.dataset.k); openRestaurant(el.dataset.k); } else pickBiz(el.dataset.k); });
}
function renderRest(k) { st.open = k; st.view = 'rest'; const r = D[k], b = BIZ[k];
  const ck = st.checked.has(k), avs = cells().filter(avail), here = st.node === b.node && !walk, un = unlocked(k);
  const rows = r.dishes.map(([n, c, sug], i) => { const ts = tastes(c), gives = avs.filter(x => fits(c, x)), hit = st.sel && gives.includes(st.sel);
    const lg = st.logs.some(l => l.slot === k && l.dish === n);
    return `<button class="dish ${hit ? 'fits' : ''} ${lg ? 'logged' : ''}" data-i="${i}" data-combo="${c}"><span class="pips">${ts.map(t => icon(t, 16)).join('')}</span><span class="dn">${n}<small>${cname(c)}${sug ? ' · suggested, confirm on menu' : ''}${lg ? ' · logged' : ''}</small></span>${gives.length ? `<span class="gv">fills ${gives.length}</span>` : ''}</button>`; }).join('');
  const status = !un ? `<div class="banner lk">🔒 Locked. ${LOCKTXT}: log one dish there and every pin opens.</div>`
    : !here ? `<div class="banner">${walk ? 'Walking there…' : 'You are not here yet.'} ${walk ? '' : '<button class="mini" id="walkBtn">Walk here</button>'}</div>` : '';
  $('#shBody').innerHTML = `<div class="r-head"><button class="back" id="rClose" aria-label="Back">←</button><h3>${r.name}<small>${r.addr}${b.tag ? ' · ' + b.tag : ''}</small></h3></div>
    ${SITE[k] ? `<a class="web" id="webBtn" href="${SITE[k]}" target="_blank" rel="noopener">Visit website ↗</a>` : ''}
    ${status}${st.sel ? `<p class="muted">Looking for <b>${label(st.sel)}</b>. Highlighted dishes fill it.</p>` : ''}
    ${here ? `<button class="qr ${ck ? 'done' : ''}" id="qrBtn">${qrSvg()}<span>${ck ? '<b>Checked in</b> · blue anchor verified' : '<b>Scan the table QR to check in</b> (+5). Check in before you log.'}</span></button>` : ''}
    ${k === 'T1' ? `<button class="big-btn alt" id="playMatch" ${here ? '' : 'disabled'}>Play Flavor Match</button>` : ''}
    <div class="dishes">${rows}</div><p class="muted">Dish tastes from ${r.src === 'CSV' ? 'the FlavorQuest restaurant sheet' : 'the Syren Harbour menu in FlavorQuest'}.</p>`;
  $('#rClose').onclick = () => { SFX.play('tap'); if (idx > 0) navStep(-1); else gridSheet(); };
  const q = $('#qrBtn'); if (q) q.onclick = () => { if (!st.checked.has(k)) scanQR(k); };
  const wb = $('#walkBtn'); if (wb) wb.onclick = () => pickBiz(k);
  const pm = $('#playMatch'); if (pm) pm.onclick = () => { if (!here) { SFX.play('no'); return toast('Walk to Syren Harbour first, then play Flavor Match.'); } openFlavorMatch(); };
  $('#shBody').querySelectorAll('.dish').forEach(el => el.onclick = () => { if (!here) { SFX.play('no'); return toast(un ? 'Walk here first, then check in and log.' : 'This stop is still locked.'); } logDish(k, +el.dataset.i); }); }
function scanQR(k) { SFX.play('scan'); go({ v: 'checkin', k });
  setTimeout(() => { st.checked.add(k); addPts(5); SFX.play('scan'); toast('Checked in · +5'); const c = hist[idx]; if (c && c.v === 'checkin' && c.k === k) { if (same(hist[idx - 1], { v: 'rest', k })) { hist.splice(idx, 1); idx--; } else hist[idx] = { v: 'rest', k }; render(); } }, 900); }
function renderCheckin(k) { st.view = 'checkin'; $('#shBody').innerHTML = `<div class="r-head"><button class="back" id="rClose" aria-label="Back">←</button><h3>QR check-in<small>${D[k].name}</small></h3></div>
  <div class="scan">${qrSvg()}${st.checked.has(k) ? '' : '<i></i>'}</div><p class="muted" style="text-align:center">${st.checked.has(k) ? 'Checked in · blue anchor verified.' : 'Scanning the counter code…'}</p>`;
  $('#rClose').onclick = () => navStep(-1); }
function logDish(k, i) {
  if (!st.checked.has(k)) { SFX.play('no'); toast('Check in with the QR first'); return; }
  const [n, c] = D[k].dishes[i], ts = tastes(c); st.logs.push({ slot: k, dish: n, combo: c });
  let gained = 1; if (!st.visited.has(k)) { st.visited.add(k); gained += 2; }
  const avs = cells().filter(avail).filter(x => fits(c, x));
  let cell = st.sel && avs.includes(st.sel) ? st.sel : (avs.find(x => x.split('-').length === 2 && x === c) || avs.find(x => x.split('-').length === 2) || avs[0]);
  const before = FOOD.filter(unlocked);
  if (cell) { st.filled.add(cell); const pair = cell.split('-').length === 2; gained += pair ? 10 : 5; if (cell === c) gained += 3; st.sel = null;
    SFX.play('combo', cell.split('-')); burst(cell.split('-')); toast(`${label(cell)} filled · +${gained}`); }
  else { SFX.play('log'); toast(`Logged ${n} · +${gained} (no open cell)`); }
  addPts(gained); hud(); if (st.open === k) render();
  const newly = FOOD.filter(unlocked).filter(x => !before.includes(x));
  if (k === 'T1' && !st.open_all) { st.open_all = true; newly.push(...FOOD.filter(x => x !== 'T1')); }
  drawOverlay();
  if (st.filled.size >= 15) return finish();
  if (newly.length) setTimeout(() => { SFX.play('quest'); modal(`<span class="t-lane">Everything is open</span><h2>Woods Hole &amp; Falmouth unlocked</h2><p class="q-p">Your Syren Harbour post opened every pin: all of Water Street, Eel Pond and Luscombe Ave, plus Woods Hole Road to <b>Cape Island Café</b> in Falmouth. Walk anywhere and log any dish to fill the grid.</p><button class="big-btn" id="mOk">Back to the grid</button>`, () => { gridSheet(); drawOverlay(); }); }, 650);
  else setTimeout(() => { if (!st.open || st.open === k) gridSheet(); }, 900);
}
function askFinish() { modal(`<h2>Finish this run?</h2><p class="q-p">Your time stops at ${fmt(Date.now() - st.t0)} with ${st.filled.size} / 15 cells.</p><button class="big-btn" id="mOk">Finish</button><button class="ghost" id="mNo">Keep playing</button>`, () => finish()); $('#mNo').onclick = () => { $('#modal').hidden = true; }; }
function finish() { if (st.done) return; st.done = true; const ms = Date.now() - st.t0; st.doneMs = ms; $('#tmr').textContent = fmt(ms); const prev = JSON.parse(localStorage.getItem('flavorRace.leg1.best') || 'null');
  const nb = !prev || ms < prev.ms; if (nb) localStorage.setItem('flavorRace.leg1.best', JSON.stringify({ ms, pts: st.pts }));
  setTimeout(() => { SFX.play('quest'); modal(`<span class="t-lane">Leg 1 complete</span><h2>${st.filled.size >= 15 ? 'Grid complete!' : 'Run finished'}</h2>
    <div class="stat"><span>Time</span><b>${fmt(ms)}</b></div><div class="stat"><span>Best</span><b>${fmt(nb ? ms : prev.ms)}${nb ? ' · new best' : ''}</b></div>
    <div class="stat"><span>Points</span><b>${st.pts}</b></div><div class="stat"><span>Grid cells</span><b>${st.filled.size} / 15</b></div><div class="stat"><span>Dishes logged</span><b>${st.logs.length}</b></div>
    <p class="muted">Promo: 5% off any FlavorQuest-taste item at Cape Island Café (redeem after a verified log).</p>
    ${st.visited.has('L5') ? '' : '<p class="muted">Featured stop you have not visited yet: Cape Island Café, 316 Gifford St, Falmouth.</p>'}<button class="big-btn" id="mOk">Keep filling the grid</button>`, () => { gridSheet(); drawOverlay(); }); }, 700); }

/* ---------- ui helpers ---------- */
function hud() { $("#pts").textContent = st.pts; $("#cmb").textContent = st.filled.size;
  $('#dots').innerHTML = ORDER.map(t => `<i class="${st.filled.has(t) ? 'on' : ''}" style="--c:${T[t][1]}" title="${T[t][0]}"></i>`).join(''); }
function addPts(n) { st.pts += n; hud(); const f = document.createElement('div'); f.className = 'ptfly'; f.textContent = '+' + n;
  const r = $('#pts').getBoundingClientRect(); f.style.left = r.left - 10 + 'px'; f.style.top = r.bottom + 6 + 'px'; $('#fx').appendChild(f); setTimeout(() => f.remove(), 1200); }
function burst(ts) { const r = vp.getBoundingClientRect(), cx = player.x * cam.s + cam.x + r.left, cy = player.y * cam.s + cam.y + r.top;
  for (let i = 0; i < 26; i++) { const s = document.createElement('div'); s.className = 'spark'; const a = Math.random() * 6.28, d = 40 + Math.random() * 90;
    s.style.cssText = `left:${cx}px;top:${cy}px;background:${T[ts[i % ts.length]][1]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`; $('#fx').appendChild(s); setTimeout(() => s.remove(), 1000); } }
let tt; function toast(m) { const t = $('#toast'); t.innerHTML = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }
function modal(html, onOk) { $('#modal').hidden = false; $('#modal').innerHTML = `<div class="m-card">${html}</div>`; const b = $('#mOk'); if (b) b.onclick = () => { SFX.play('tap'); $('#modal').hidden = true; onOk && onOk(); }; }
function fmt(ms) { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function qrSvg() { let r = ''; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const f = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5); if (f ? !(x % 2 === 1 && y % 2 === 1 && (x === 1 || x === 7) && (y === 1 || y === 7)) : ((x * 7 + y * 13 + x * y) % 3 === 0)) r += `<rect x="${x * 10 + 5}" y="${y * 10 + 5}" width="10" height="10"/>`; }
  return `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#fff"/><g fill="#0f3a52">${r}</g></svg>`; }

/* ---------- panel history (◀ ▶ arrows, swipe, back) ---------- */
let hist = [], idx = -1;
const same = (a, b) => a && b && a.v === b.v && a.k === b.k;
const TITLES = { live: 'Live map', grid: 'Flavor grid', rest: 'Restaurant', checkin: 'Check-in', list: 'All restaurants', progress: 'Progress', howto: 'How to play' };
function go(v) { if (same(hist[idx], v)) return render(); hist = hist.slice(0, idx + 1); hist.push(v); idx = hist.length - 1; render(); }
function navStep(d) { const n = idx + d; if (n < 0 || n >= hist.length) return; idx = n; SFX.play('tap'); render(); }
function render() { const v = hist[idx]; if (!v) return;
  if (v.v === 'grid') renderGrid(); else if (v.v === 'rest') renderRest(v.k); else if (v.v === 'checkin') renderCheckin(v.k);
  else if (v.v === 'list') renderList(); else if (v.v === 'live') renderLive(); else if (v.v === 'progress') renderProgress(); else if (v.v === 'howto') renderHowto();
  if (v.v !== 'rest' && v.v !== 'checkin') st.open = null;
  vp.classList.toggle('live', v.v === 'live');
  $('#shTitle').textContent = v.k && D[v.k] ? D[v.k].name : TITLES[v.v];
  $('#shStep').textContent = `${idx + 1} / ${hist.length}`;
  $('#hBack').disabled = idx <= 0; $('#hFwd').disabled = idx >= hist.length - 1; $('#shBody').scrollTop = 0; }
function gridSheet() { go({ v: 'grid' }); }
function openRestaurant(k) { go({ v: 'rest', k }); }
$('#hBack').onclick = () => navStep(-1); $('#hFwd').onclick = () => navStep(1);
let sw = null, swiped = false;
$('#shBody').addEventListener('touchstart', e => { const t = e.touches[0]; sw = { x: t.clientX, y: t.clientY }; swiped = false; }, { passive: true });
$('#shBody').addEventListener('touchend', e => { if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; sw = null;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 45) { swiped = true; navStep(dx > 0 ? -1 : 1); } });
$('#shBody').addEventListener('click', e => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; } }, true);
const SIZES = ['', 'sheet-max', 'sheet-min'];
let sz = 0; $('#shSize').onclick = () => { $('#game').classList.remove(SIZES[sz]); sz = (sz + 1) % 3; if (SIZES[sz]) $('#game').classList.add(SIZES[sz]);
  $('#shSize').textContent = sz === 2 ? '▴' : sz === 1 ? '▾' : '▴'; setTimeout(() => { clampCam(); applyCam(); }, 260); };

/* ---------- menu ---------- */
function focusPin(k) { const p = PIN[k]; if (p) centerOn(p.x, p.y, Math.max(cam.s, 1.7 * zk())); }
function closeMenu() { $('#menu').hidden = true; $('#btnMenu').setAttribute('aria-expanded', 'false'); }
$('#btnMenu').onclick = e => { e.stopPropagation(); SFX.play('tap'); const m = $('#menu'); m.hidden = !m.hidden; $('#btnMenu').setAttribute('aria-expanded', String(!m.hidden)); $('#mSnd').textContent = `Sound: ${SFX.on ? 'on' : 'off'}`; };
document.addEventListener('pointerdown', e => { if (!$('#menu').hidden && !e.target.closest('#menu') && !e.target.closest('#btnMenu')) closeMenu(); });
$('#menu').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m; SFX.play('tap');
  if (m === 'sound') { SFX.toggle(); b.textContent = `Sound: ${SFX.on ? 'on' : 'off'}`; return; }
  closeMenu();
  if (m === 'mapmode') { setMapMode(MODES[(MODES.indexOf(mapMode) + 1) % MODES.length]); return; }
  if (m === 'overview') { centerOn(M.W / 2, M.H / 2, .01); toast(mapMode === 'water' ? 'Whole Water Street map' : 'Whole Woods Hole Flavor Map'); }
  else if (m === 'finish') { if (st.open_all && !st.done) askFinish(); else toast(st.done ? 'This run is already finished.' : 'Log a dish at Syren Harbour first.'); }
  else if (m === 'restart') modal(`<h2>Restart the run?</h2><p class="q-p">Your grid, points and timer reset. Your best time stays saved.</p><button class="big-btn" id="mOk">Restart</button><button class="ghost" id="mNo">Keep playing</button>`, () => location.reload());
  else go({ v: m }); 
  const no = $('#mNo'); if (no) no.onclick = () => { $('#modal').hidden = true; }; };
function tasteSet(k) { const s = new Set(); D[k].dishes.forEach(d => tastes(d[1]).forEach(t => s.add(t))); return ORDER.filter(t => s.has(t)); }
function listRow(k) { const un = unlocked(k), vis = st.visited.has(k);
    return `<button class="lr ${un ? '' : 'lk'}" data-k="${k}"><span class="ln">${FOOD.indexOf(k) + 1}</span><span class="lt"><b>${D[k].name}</b><small>${un ? D[k].addr : LOCKTXT}</small><span class="pips">${tasteSet(k).map(t => icon(t, 15)).join('')}</span></span>
      <span class="ls ${vis ? 'v' : un ? 'o' : 'l'}">${vis ? '✓ Visited' : un ? 'Open' : '🔒 Syren first'}</span></button>`; }
function bindRows() { $('#shBody').querySelectorAll('.lr').forEach(el => el.onclick = () => { const k = el.dataset.k; SFX.play('tap'); focusPin(k); openRestaurant(k); if (unlocked(k) && st.node !== BIZ[k].node) pickBiz(k); }); }
function renderList() { st.view = 'list';
  const row = k => { const un = unlocked(k), vis = st.visited.has(k);
    return `<button class="lr ${un ? '' : 'lk'}" data-k="${k}"><span class="ln">${FOOD.indexOf(k) + 1}</span><span class="lt"><b>${D[k].name}</b><small>${D[k].addr}</small><span class="pips">${tasteSet(k).map(t => icon(t, 15)).join('')}</span></span>
      <span class="ls ${vis ? 'v' : un ? 'o' : 'l'}">${vis ? '✓ Visited' : un ? 'Open' : '🔒 Syren first'}</span></button>`; };
  $('#shBody').innerHTML = `<h4>Woods Hole · Water Street</h4><div class="lst">${FOOD.filter(k => k !== 'L5').map(row).join('')}</div>
    <h4>Falmouth</h4><div class="lst">${row('L5')}</div><p class="muted">More Falmouth spots join this list as the Falmouth leg opens.</p>`;
  $('#shBody').querySelectorAll('.lr').forEach(el => el.onclick = () => { const k = el.dataset.k; SFX.play('tap'); focusPin(k); openRestaurant(k); if (unlocked(k) && st.node !== BIZ[k].node) pickBiz(k); }); }
function renderProgress() { st.view = 'progress'; const ms = (st.done ? st.doneMs : Date.now() - st.t0) || 0, b = JSON.parse(localStorage.getItem('flavorRace.leg1.best') || 'null');
  $('#shBody').innerHTML = `<div class="stat"><span>Grid cells</span><b>${st.filled.size} / 15</b></div><div class="stat"><span>Points</span><b>${st.pts}</b></div>
    <div class="stat"><span>Dishes logged</span><b>${st.logs.length}</b></div><div class="stat"><span>Restaurants visited</span><b>${st.visited.size} / ${FOOD.length}</b></div>
    <div class="stat"><span>Time</span><b>${fmt(ms)}</b></div><div class="stat"><span>Best time</span><b>${b ? fmt(b.ms) : '—'}</b></div>
    <h4>Tastes</h4><div class="pips big">${ORDER.map(t => `<span class="tp ${st.filled.has(t) ? 'on' : ''}">${icon(t, 22)}${T[t][0]}</span>`).join('')}</div>
    <h4>Recent logs</h4>${st.logs.slice(-5).reverse().map(l => `<p class="muted">${l.dish} · ${D[l.slot].name}</p>`).join('') || '<p class="muted">Nothing logged yet.</p>'}`; }
function renderHowto() { st.view = 'howto';
  $('#shBody').innerHTML = `<ol class="how"><li>Your <b>starting flavor</b> fills its cell on the 5×5 grid. The diagonal holds single tastes; the other cells are two-taste hybrids.</li>
    <li>Tap a glowing <b>+</b> cell. The panel lists the restaurants that serve it, and their pins glow on the map.</li>
    <li>Tap a pin, a restaurant on the rail, or a list row to <b>walk there</b> along the real Woods Hole streets. Drag to pan, pinch or use +/− to zoom.</li>
    <li>At the restaurant, <b>scan the QR</b> to check in (+5), then <b>log a dish</b>. It fills the cell and earns points.</li>
    <li><b>Syren Harbour is the only gate.</b> Check in and log a dish — or <b>win Flavor Match</b> there — and every pin opens: all of Woods Hole plus Woods Hole Road to <b>Cape Island Café</b> in Falmouth.</li><li>After that, walk anywhere and log any dish to fill any cell. The run ends when the grid is full, or tap <b>Finish run</b> (grid panel or ☰ menu) to stop the clock.</li>
    <li>Use ◀ ▶ (or swipe) to move through panel history, and ☰ for the restaurant list, progress and map overview.</li><li>The <b>Water Street</b> map is the base of the race (illustrated village; Falmouth is the green edge pin). Switch to <b>Classic</b> or <b>Detailed</b> any time in the top bar or ☰ → Map.</li></ol>`; }
setInterval(() => { if (st.t0 && !st.done) $('#tmr').textContent = fmt(Date.now() - st.t0); }, 1000);


/* ---------- start ---------- */
function begin(opts) {
  opts = opts || {};
  if (!st.start) st.start = 'sweet';
  $('#title').classList.remove('on'); $('#game').classList.add('on'); st.t0 = st.t0 || Date.now(); st.filled.add(st.start);
  layoutPins();
  setMapMode(mapMode, true);
  if (opts.atSyren) st.node = BIZ.T1.node;
  else { const sy = BIZ.T1.pin; st.node = nearest(sy[0] + 34, sy[1] + 30); if (st.node === BIZ.T1.node) st.node = nearest(sy[0] + 60, sy[1] + 40); }
  [player.x, player.y] = N[st.node]; hud(); gridSheet(); drawOverlay();
  requestAnimationFrame(() => {
    centerOn(player.x, player.y, Math.max(1.3, vp.clientWidth / 460) * zk());
    [player.x, player.y] = N[st.node]; placeMe();
    if (opts.openMatch) openFlavorMatch({ skipQuiz: opts.skipQuiz, skipLegend: opts.skipLegend });
  });
  toast(opts.openMatch ? 'Flavor Match at Syren Harbour. Match tiles by flavor!' : `${T[st.start][0]} is on your grid. Tap a glowing + cell for your next flavor.`);
}
let pendingUnlockModal = false;
function openFlavorMatch(opts) {
  opts = opts || {};
  if (!window.FlavorMatch) return toast('Flavor Match is still loading.');
  FlavorMatch.open({
    skipQuiz: opts.skipQuiz, skipLegend: opts.skipLegend, hints: opts.hints,
    onWin: res => awardMatchWin(res),
    onClose: () => { hud(); drawOverlay(); if (st.open === 'T1') renderRest('T1');
      if (pendingUnlockModal) { pendingUnlockModal = false; SFX.play('quest');
        modal(`<span class="t-lane">Everything is open</span><h2>Woods Hole &amp; Falmouth unlocked</h2><p class="q-p">Winning Flavor Match at Syren Harbour opened every pin: all of Water Street, Eel Pond and Luscombe Ave, plus Woods Hole Road to <b>Cape Island Café</b> in Falmouth. Log a dish any time to fill the grid.</p><button class="big-btn" id="mOk">Back to the grid</button>`, () => { gridSheet(); drawOverlay(); }); } }
  });
}
function awardMatchWin(res) {
  const firstCheck = !st.checked.has('T1');
  if (firstCheck) { st.checked.add('T1'); addPts(5); }
  const firstOpen = !st.open_all;
  if (firstOpen) { st.open_all = true; pendingUnlockModal = true; }
  if (!st.visited.has('T1')) st.visited.add('T1');
  addPts(20);
  const mb = $('#matchBest'); if (mb && res && res.best) mb.textContent = `Best Flavor Match: ${res.best}`;
  hud(); drawOverlay();
  if (!firstOpen) toast('Flavor Match win · Syren checked in · +25');
}
window.addEventListener('resize', () => { if (st.start) { clampCam(); applyCam(); } });
window.addEventListener('error', e => errs.push(String(e.message)));
if (window.FlavorMatch && FlavorMatch.bindChrome) FlavorMatch.bindChrome();
window.FR = { state: () => ({ view: hist[idx] && hist[idx].v, start: st.start, node: st.node, filled: [...st.filled], sel: st.sel, pts: st.pts, open: st.open, done: st.done, checked: [...st.checked], visited: [...st.visited], walking: !!walk, unlocked: FOOD.filter(unlocked), avail: cells().filter(avail), open_all: !!st.open_all }),
  biz: BIZ, dishes: D, providers, pickBiz, errs, setMapMode, mapMode: () => mapMode, player: () => ({ ...player }), PIN: () => PIN, pins: () => JSON.stringify(PIN), zoomCluster, cam: () => ({ ...cam }), centerOn, tiles: () => Object.keys(tileEls).length, view: () => hist[idx] && hist[idx].v, hist: () => ({ idx, n: hist.length }), select: c => { st.sel = c; gridSheet(); drawOverlay(); }, begin, openFlavorMatch, awardMatchWin, showTitle };
})();
