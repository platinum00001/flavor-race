/* Flavor Race — Falmouth Flavor Raceway, Leg 1: Woods Hole → Cape Island Café.
   Core: the 5x5 five-taste grid (diagonal = single tastes, off-diagonal = two-taste hybrids).
   Walk the real Woods Hole street graph (OpenStreetMap) on the Woods Hole Flavor Map, check in, log real dishes, fill cells, unlock pins. */
(() => {
const M = window.FR_MAP, D = window.FR_DISHES, $ = s => document.querySelector(s);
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
const unlocked = k => filledN() >= NEED[k];
function avail(c) { if (st.filled.has(c)) return false; const p = c.split('-');
  if (p.length === 1) return [...st.filled].some(f => f.split('-').length === 2 && f.split('-').includes(p[0]));
  return st.filled.has(p[0]) || st.filled.has(p[1]); }
const fits = (dc, c) => { const ts = tastes(dc); return c.split('-').every(t => ts.includes(t)); };
const providers = c => FOOD.filter(k => D[k].dishes.some(d => fits(d[1], c)));

/* ---------- title ---------- */
$('#flavorPick').innerHTML = ORDER.map(t => `<button class="fl" data-t="${t}" style="--c:${T[t][1]}">${icon(t, 30)}${T[t][0]}</button>`).join('');
$('#flavorPick').onclick = e => { const b = e.target.closest('.fl'); if (!b) return; SFX.init(); SFX.play('taste', b.dataset.t);
  document.querySelectorAll('.fl').forEach(x => x.classList.toggle('sel', x === b)); st.start = b.dataset.t; $('#btnStart').disabled = false; };
const best = JSON.parse(localStorage.getItem('flavorRace.leg1.best') || 'null');
if (best) $('#bestLine').textContent = `Best run to Cape Island Café: ${fmt(best.ms)} · ${best.pts} pts`;
$('#btnStart').onclick = () => { SFX.init(); SFX.play('quest'); begin(); };

/* ---------- graph ---------- */
const N = M.nodes, adj = N.map(() => []);
M.edges.forEach(([a, b]) => { const d = Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]); adj[a].push([b, d]); adj[b].push([a, d]); });
function nearest(x, y) { let bi = 0, bd = 1e9; for (let i = 0; i < N.length; i++) { const d = (N[i][0] - x) ** 2 + (N[i][1] - y) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; }
function path(a, b) {
  const dist = new Float64Array(N.length).fill(Infinity), prev = new Int32Array(N.length).fill(-1), heap = [[0, a]]; dist[a] = 0;
  while (heap.length) { let mi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[mi][0]) mi = i; const [d, u] = heap.splice(mi, 1)[0];
    if (u === b) break; if (d > dist[u]) continue; for (const [v, w] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; prev[v] = u; heap.push([d + w, v]); } }
  const p = []; for (let u = b; u !== -1; u = prev[u]) p.unshift(u); return p[0] === a ? p : [a];
}
const BIZ = M.biz; FOOD.forEach(k => { if (BIZ[k] && BIZ[k].pin) BIZ[k].node = nearest(...BIZ[k].pin); });

/* ---------- board / camera ---------- */
const vp = $('#viewport'), board = $('#board'), ov = $('#ov');
let cam = { s: 1, x: 0, y: 0 }, player = { x: 0, y: 0 };
ov.setAttribute('viewBox', `0 0 ${M.W} ${M.H}`);
function applyCam() { board.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.s})`; }
function clampCam() { const w = vp.clientWidth, h = vp.clientHeight; cam.s = Math.max(Math.min(w / M.W, h / M.H), Math.min(cam.s, 4));
  cam.x = Math.min(0, Math.max(w - M.W * cam.s, cam.x)); cam.y = Math.min(0, Math.max(h - M.H * cam.s, cam.y));
  if (M.W * cam.s < w) cam.x = (w - M.W * cam.s) / 2; if (M.H * cam.s < h) cam.y = (h - M.H * cam.s) / 2; }
function centerOn(x, y, s) { if (s) cam.s = s; cam.x = vp.clientWidth / 2 - x * cam.s; cam.y = vp.clientHeight / 2 - y * cam.s; clampCam(); applyCam(); }
function zoomAt(f, cx, cy) { const bx = (cx - cam.x) / cam.s, by = (cy - cam.y) / cam.s; cam.s *= f; clampCam(); cam.x = cx - bx * cam.s; cam.y = cy - by * cam.s; clampCam(); applyCam(); }
$('#zin').onclick = () => zoomAt(1.4, vp.clientWidth / 2, vp.clientHeight / 2);
$('#zout').onclick = () => zoomAt(1 / 1.4, vp.clientWidth / 2, vp.clientHeight / 2);
$('#zme').onclick = () => centerOn(player.x, player.y, Math.max(cam.s, 1.6));
vp.addEventListener('wheel', e => { e.preventDefault(); const r = vp.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
const ptrs = new Map(); let drag = null, pinch = null;
vp.addEventListener('pointerdown', e => { if (e.target.closest('.zoom')) return; vp.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, target: e.target };
  else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: cam.s }; drag = null; } });
vp.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], r = vp.getBoundingClientRect(); const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    zoomAt(pinch.s * d / pinch.d / cam.s, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 8) drag.moved = true;
    if (drag.moved) { cam.x = drag.cx + dx; cam.y = drag.cy + dy; clampCam(); applyCam(); } } });
const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (drag && !drag.moved && ptrs.size === 0) { const r = vp.getBoundingClientRect(); tapBoard((e.clientX - r.left - cam.x) / cam.s, (e.clientY - r.top - cam.y) / cam.s, drag.target); }
  if (ptrs.size === 0) drag = null; };
vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; });

/* ---------- pins (spread apart so each is a big tap target) ---------- */
const EXIT = { name: 'Woods Hole Road → Falmouth', pin: [2124.7, 507.9] };
const PIN = {};
function layoutPins() {
  FOOD.filter(k => k !== 'L5').forEach(k => { PIN[k] = { x: BIZ[k].pin[0], y: BIZ[k].pin[1], ax: BIZ[k].pin[0], ay: BIZ[k].pin[1] }; });
  const ks = Object.keys(PIN);
  for (let it = 0; it < 220; it++) for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = PIN[ks[i]], b = PIN[ks[j]], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .1, m = 40;
    if (d < m) { const f = (m - d) / 2 / d; a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f; } }
  PIN.L5 = { x: EXIT.pin[0], y: EXIT.pin[1], ax: EXIT.pin[0], ay: EXIT.pin[1] };
  BIZ.L5.node = nearest(...EXIT.pin);
}
function drawOverlay() {
  let h = '';
  for (const [k, b] of Object.entries(BIZ)) { const [x, y, w, hh] = b.slot; h += `<rect class="slot ${D[k] ? 'food' : ''} ${D[k] && st.sel && providers(st.sel).includes(k) && unlocked(k) ? 'quest' : ''}" data-k="${k}" x="${x}" y="${y}" width="${w}" height="${hh}" rx="10"/>`; }
  h += '<polyline id="trail" fill="none" stroke="#c8323a" stroke-width="4" stroke-dasharray="8 6" stroke-linecap="round" points=""/>';
  const pv = st.sel ? providers(st.sel) : [];
  for (const k of FOOD) { const p = PIN[k], un = unlocked(k), hot = un && pv.includes(k), vis = st.visited.has(k);
    const fill = !un ? '#9aa3a8' : vis ? '#5fb7a8' : '#c8323a';
    h += `<line x1="${p.ax}" y1="${p.ay}" x2="${p.x}" y2="${p.y}" stroke="#0f3a52" stroke-width="2" opacity=".6"/><circle cx="${p.ax}" cy="${p.ay}" r="3" fill="#0f3a52"/>`;
    h += `<g class="pin ${hot ? 'quest' : ''} ${un ? '' : 'locked'}" data-k="${k}" transform="translate(${p.x},${p.y})"><circle class="halo" r="16"/>
      <circle r="17" fill="${fill}" stroke="#fff" stroke-width="3.5"/>${un ? `<text y="5.5" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${vis ? '✓' : FOOD.indexOf(k) + 1}</text>`
      : '<path d="M-5 -1v-3a5 5 0 0 1 10 0v3" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="-7" y="-1" width="14" height="10" rx="2" fill="#fff"/>'}
      ${k === 'L5' ? `<text y="-24" text-anchor="middle" class="pl">Cape Island Café · Falmouth</text>` : ''}</g>`; }
  h += `<g id="me"><circle r="18" fill="${T[st.start][1]}" opacity=".35"><animate attributeName="r" values="13;22;13" dur="1.6s" repeatCount="indefinite"/></circle><circle r="11" fill="${T[st.start][1]}" stroke="#fff" stroke-width="3.5"/><circle cy="-3" r="3.2" fill="#0f3a52"/></g>`;
  ov.innerHTML = h; placeMe();
}
function placeMe() { const g = $('#me'); if (g) g.setAttribute('transform', `translate(${player.x},${player.y})`); }

/* ---------- movement ---------- */
let walk = null;
function goTo(node, onArrive) { const p = path(st.node, node); walk = { p, i: 0, onArrive, last: performance.now() };
  $('#trail').setAttribute('points', p.map(i => N[i].join(',')).join(' ')); requestAnimationFrame(stepWalk); }
function stepWalk(now) { if (!walk) return; const dt = Math.min(.05, (now - walk.last) / 1000); walk.last = now; let move = 190 * dt;
  while (move > 0 && walk.i < walk.p.length - 1) { const [tx, ty] = N[walk.p[walk.i + 1]], dx = tx - player.x, dy = ty - player.y, d = Math.hypot(dx, dy);
    if (d <= move) { player.x = tx; player.y = ty; walk.i++; move -= d; st.node = walk.p[walk.i]; } else { player.x += dx / d * move; player.y += dy / d * move; move = 0; } }
  if (Math.random() < .12) SFX.play('step'); placeMe();
  const sx = player.x * cam.s + cam.x, sy = player.y * cam.s + cam.y, w = vp.clientWidth, h = vp.clientHeight;
  if (sx < w * .25 || sx > w * .75 || sy < h * .25 || sy > h * .75) { cam.x += (w / 2 - sx) * .08; cam.y += (h / 2 - sy) * .08; clampCam(); applyCam(); }
  if (walk.i >= walk.p.length - 1) { const cb = walk.onArrive; walk = null; $('#trail').setAttribute('points', ''); cb && cb(); return; }
  requestAnimationFrame(stepWalk); }
function tapBoard(x, y, target) {
  const el = target && target.closest && target.closest('[data-k]'); if (el) return pickBiz(el.dataset.k);
  for (const k of FOOD) { const p = PIN[k]; if (Math.hypot(p.x - x, p.y - y) < 26) return pickBiz(k); }
  const [mx, my, mw, mh] = M.mapRect; if (x < mx || y < my || x > mx + mw || y > my + mh) return;
  SFX.play('tap'); goTo(nearest(x, y));
}
function pickBiz(k) { SFX.play('tap'); const b = BIZ[k];
  if (!D[k]) return toast(`${b.name} is a wellness partner on the map, not a flavor stop.`);
  if (!unlocked(k)) { SFX.play('no'); return toast(`🔒 ${D[k].name} unlocks after ${NEED[k]} new grid cell${NEED[k] > 1 ? 's' : ''} (you have ${filledN()}).`); }
  if (st.node === b.node) return arrive(k);
  toast(k === 'L5' ? 'Heading up Woods Hole Road toward Falmouth…' : `Walking to ${D[k].name}…`); goTo(b.node, () => arrive(k)); }
function arrive(k) {
  if (k === 'L5' && !st.visited.has('L5')) return modal(`<span class="t-lane">Shining Sea Bikeway · 3.3 mi</span><h2>On to Falmouth</h2><p class="q-p">You ride the old railroad bed along Vineyard Sound, past Nobska and Surf Drive, into Falmouth Village and up Gifford Street.</p><p class="q-p"><b>Cape Island Café</b> · 316 Gifford St. Log one dish here to finish Leg 1.</p><button class="big-btn" id="mOk">Arrive at Cape Island Café</button>`, () => openRestaurant(k));
  openRestaurant(k); }

/* ---------- sheet: 5x5 grid + guidance ---------- */
function gridSheet() { st.open = null; st.view = 'grid';
  let g = '<div class="grid"><div></div>' + ORDER.map(t => `<div class="gh">${icon(t, 18)}</div>`).join('');
  ORDER.forEach((a, i) => { g += `<div class="gh">${icon(a, 18)}</div>`; ORDER.forEach((b, j) => { const c = i === j ? a : key(a, b), f = st.filled.has(c), av = avail(c);
    const bg = f ? (i === j ? T[a][1] : `linear-gradient(135deg,${T[a][1]} 50%,${T[b][1]} 50%)`) : '';
    g += `<button class="cell ${f ? 'f' : av ? 'av' : 'lk'} ${st.sel === c ? 'sel' : ''} ${i === j ? 'diag' : ''}" data-c="${c}" style="${bg ? 'background:' + bg : ''}" aria-label="${label(c)}">${f ? '✓' : av ? '+' : ''}</button>`; }); });
  g += '</div>';
  const avs = cells().filter(avail);
  let guide = '';
  if (st.sel && avail(st.sel)) { const pv = providers(st.sel);
    guide = `<h4>${label(st.sel)}: where to find it</h4><div class="prov">${pv.map(k => { const un = unlocked(k), n = D[k].dishes.filter(d => fits(d[1], st.sel));
      return `<button class="pv ${un ? '' : 'lk'}" data-k="${k}"><b>${un ? '' : '🔒 '}${D[k].name}</b><small>${un ? n.slice(0, 2).map(d => d[0]).join(' · ') + (n.length > 2 ? ` +${n.length - 2} more` : '') : `unlocks at ${NEED[k]} cells`}</small></button>`; }).join('') || '<p class="muted">No mapped dish yet. Try another cell.</p>'}</div>`; }
  else guide = `<p class="muted">Tap a glowing <b>+</b> cell to pick your next flavor. The map lights up the restaurants that serve it.</p>`;
  const next = STOPS.find(([k, n]) => n > filledN());
  $('#sheet').innerHTML = `<div class="gwrap">${g}<div class="ginfo"><div class="q-h"><span class="tag">Leg 1</span><h3>Woods Hole → Falmouth</h3></div>
    <p class="q-p">${st.done ? 'Leg 1 complete. Keep filling the grid.' : `Cells filled: <b>${filledN()}</b>. ${next ? `Next unlock: <b>${D[next[0]].name}</b> at ${next[1]}.` : 'Cape Island Café is open, head up Woods Hole Road.'}`}</p>
    <p class="muted">${avs.length} flavor${avs.length === 1 ? '' : 's'} open next.</p></div></div>${guide}`;
  $('#sheet').querySelectorAll('.cell').forEach(el => el.onclick = () => { const c = el.dataset.c; if (!avail(c)) { SFX.play('no'); return toast(st.filled.has(c) ? `${label(c)} is already filled` : `${label(c)} is locked. Fill a neighbour in its row first.`); }
    SFX.play('taste', c.split('-')[0]); st.sel = c; gridSheet(); drawOverlay(); });
  $('#sheet').querySelectorAll('.pv').forEach(el => el.onclick = () => pickBiz(el.dataset.k));
}
function openRestaurant(k) { st.open = k; st.view = 'rest'; const r = D[k], b = BIZ[k]; SFX.play('log');
  const ck = st.checked.has(k), avs = cells().filter(avail);
  const rows = r.dishes.map(([n, c, sug], i) => { const ts = tastes(c), gives = avs.filter(x => fits(c, x)), hit = st.sel && gives.includes(st.sel);
    const lg = st.logs.some(l => l.slot === k && l.dish === n);
    return `<button class="dish ${hit ? 'fits' : ''} ${lg ? 'logged' : ''}" data-i="${i}" data-combo="${c}"><span class="pips">${ts.map(t => icon(t, 16)).join('')}</span><span class="dn">${n}<small>${cname(c)}${sug ? ' · suggested, confirm on menu' : ''}${lg ? ' · logged' : ''}</small></span>${gives.length ? `<span class="gv">fills ${gives.length}</span>` : ''}</button>`; }).join('');
  $('#sheet').innerHTML = `<div class="r-head"><h3>${r.name}<small>${r.addr}${b.tag ? ' · ' + b.tag : ''}</small></h3><button class="x" id="rClose">×</button></div>
    ${st.sel ? `<p class="muted">Looking for <b>${label(st.sel)}</b>. Highlighted dishes fill it.</p>` : ''}
    <button class="qr ${ck ? 'done' : ''}" id="qrBtn">${qrSvg()}<span>${ck ? '<b>Checked in</b> · blue anchor verified' : '<b>Scan the table QR to check in</b> (+5). Check in before you log.'}</span></button>
    <div class="dishes">${rows}</div><p class="muted">Dish tastes from ${r.src === 'CSV' ? 'the FlavorQuest restaurant sheet' : 'the Syren Harbour menu in FlavorQuest'}.</p>`;
  $('#rClose').onclick = () => gridSheet();
  $('#qrBtn').onclick = () => { if (!st.checked.has(k)) scanQR(k); };
  $('#sheet').querySelectorAll('.dish').forEach(el => el.onclick = () => logDish(k, +el.dataset.i));
  $('#sheet').scrollTop = 0; }
function scanQR(k) { SFX.play('scan'); $('#modal').hidden = false;
  $('#modal').innerHTML = `<div class="m-card"><h2>QR check-in</h2><p class="muted">${D[k].name}</p><div class="scan">${qrSvg()}<i></i></div><p class="muted">Scanning the counter code…</p></div>`;
  setTimeout(() => { st.checked.add(k); addPts(5); SFX.play('scan'); $('#modal').hidden = true; toast('Checked in · +5'); openRestaurant(k); }, 900); }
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
  addPts(gained); hud();
  const newly = FOOD.filter(unlocked).filter(x => !before.includes(x));
  if (k === 'L5') return finish();
  drawOverlay();
  if (newly.length) setTimeout(() => { SFX.play('quest'); modal(`<span class="t-lane">Unlocked</span><h2>${newly.map(x => D[x].name).join(' & ')}</h2><p class="q-p">${newly.includes('L5') ? 'Woods Hole Road is open. Ride to <b>Cape Island Café</b> in Falmouth to finish the leg.' : 'New pins are open on the map. Pick your next flavor on the grid.'}</p><button class="big-btn" id="mOk">Back to the grid</button>`, () => { gridSheet(); drawOverlay(); }); }, 650);
  else setTimeout(() => { if (!st.open || st.open === k) gridSheet(); }, 900);
}
function finish() { st.done = true; const ms = Date.now() - st.t0; const prev = JSON.parse(localStorage.getItem('flavorRace.leg1.best') || 'null');
  const nb = !prev || ms < prev.ms; if (nb) localStorage.setItem('flavorRace.leg1.best', JSON.stringify({ ms, pts: st.pts }));
  setTimeout(() => { SFX.play('quest'); modal(`<span class="t-lane">Leg 1 complete</span><h2>You reached Cape Island Café!</h2>
    <div class="stat"><span>Time</span><b>${fmt(ms)}</b></div><div class="stat"><span>Best</span><b>${fmt(nb ? ms : prev.ms)}${nb ? ' · new best' : ''}</b></div>
    <div class="stat"><span>Points</span><b>${st.pts}</b></div><div class="stat"><span>Grid cells</span><b>${st.filled.size} / 15</b></div><div class="stat"><span>Dishes logged</span><b>${st.logs.length}</b></div>
    <p class="muted">Promo: 5% off any FlavorQuest-taste item at Cape Island Café (redeem after a verified log).</p>
    <button class="big-btn" id="mOk">Keep filling the grid</button>`, () => { gridSheet(); drawOverlay(); }); }, 700); }

/* ---------- ui helpers ---------- */
function hud() { $("#pts").textContent = st.pts; $("#cmb").textContent = st.filled.size;
  $('#meter').innerHTML = ORDER.map(t => `<div class="mt ${st.filled.has(t) ? 'on' : ''}" style="--c:${T[t][1]}" title="${T[t][0]}">${icon(t, 18)}</div>`).join(''); }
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
$('#btnSnd').onclick = () => $('#btnSnd').classList.toggle('off', !SFX.toggle());

/* ---------- start ---------- */
function begin() {
  $('#title').classList.remove('on'); $('#game').classList.add('on'); st.t0 = Date.now(); st.filled.add(st.start);
  layoutPins();
  const sy = BIZ.T1.pin; st.node = nearest(sy[0] + 34, sy[1] + 30); if (st.node === BIZ.T1.node) st.node = nearest(sy[0] + 60, sy[1] + 40);
  [player.x, player.y] = N[st.node]; hud(); gridSheet(); drawOverlay();
  requestAnimationFrame(() => centerOn(player.x, player.y, Math.max(1.3, vp.clientWidth / 460)));
  toast(`${T[st.start][0]} is on your grid. Tap a glowing + cell for your next flavor.`);
}
window.addEventListener('resize', () => { if (st.start) { clampCam(); applyCam(); } });
window.addEventListener('error', e => errs.push(String(e.message)));
window.FR = { state: () => ({ start: st.start, node: st.node, filled: [...st.filled], sel: st.sel, pts: st.pts, open: st.open, done: st.done, checked: [...st.checked], visited: [...st.visited], walking: !!walk, unlocked: FOOD.filter(unlocked), avail: cells().filter(avail) }),
  biz: BIZ, dishes: D, providers, pickBiz, errs, select: c => { st.sel = c; gridSheet(); drawOverlay(); } };
})();
