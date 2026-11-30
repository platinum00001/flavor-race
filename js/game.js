/* Flavor Race — Leg 1: Woods Hole. Walk the real street graph (OSM) on the Woods Hole Flavor Map, check in, log real dishes, build combos. */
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
const FOOD = Object.keys(D);
const QUESTS = [
  { id: 'q1', tag: 'Quest 1', name: 'Harbor Hello', text: s => `Walk to <b>Syren Harbour</b> by the Eel Pond drawbridge, check in, and log a <b>two-taste</b> dish with your <b>${T[s][0]}</b> to make your first hybrid combo.`,
    at: ['T1'], ok: (s, l) => l.slot === 'T1' && tastes(l.combo).length === 2 && tastes(l.combo).includes(s) },
  { id: 'q2', tag: 'Quest 2', name: 'Water Street Triple', text: s => `Cross Water Street to any other spot and log a <b>three-taste</b> dish that carries your <b>${T[s][0]}</b>. Bonus +15 if you do it within 2 minutes.`,
    at: FOOD.filter(k => k !== 'T1' && k !== 'L5'), ok: (s, l) => l.slot !== 'T1' && tastes(l.combo).length === 3 && tastes(l.combo).includes(s), timer: 120 },
  { id: 'q3', tag: 'Quest 3', name: 'Five on the Dock', text: () => 'Taste all five flavors across your Woods Hole logs. Your meter at the top shows what you still need.',
    at: FOOD.filter(k => k !== 'L5'), ok: (s, l, st) => ORDER.every(t => st.meter[t] > 0) }
];
const st = { start: null, node: 0, logs: [], combos: new Set(), meter: {}, pts: 0, q: 0, qStart: 0, checked: new Set(), visited: new Set(), open: null, t0: 0, done: false };
ORDER.forEach(t => st.meter[t] = 0);
const errs = [];

/* ---------- title ---------- */
$('#flavorPick').innerHTML = ORDER.map(t => `<button class="fl" data-t="${t}" style="--c:${T[t][1]}">${icon(t, 30)}${T[t][0]}</button>`).join('');
$('#flavorPick').onclick = e => { const b = e.target.closest('.fl'); if (!b) return; SFX.init(); SFX.play('taste', b.dataset.t);
  document.querySelectorAll('.fl').forEach(x => x.classList.toggle('sel', x === b)); st.start = b.dataset.t; $('#btnStart').disabled = false; };
const best = JSON.parse(localStorage.getItem('flavorRace.leg1.best') || 'null');
if (best) $('#bestLine').textContent = `Best Woods Hole run: ${fmt(best.ms)} · ${best.pts} pts`;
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

/* ---------- overlay ---------- */
function drawOverlay() {
  let h = '';
  for (const [k, b] of Object.entries(BIZ)) { const [x, y, w, hh] = b.slot; h += `<rect class="slot ${D[k] ? 'food' : ''}" data-k="${k}" x="${x}" y="${y}" width="${w}" height="${hh}" rx="10"/>`; }
  h += '<polyline id="trail" fill="none" stroke="#c8323a" stroke-width="3.5" stroke-dasharray="7 6" stroke-linecap="round" points=""/>';
  for (const k of FOOD) { const b = BIZ[k]; if (!b || !b.pin) continue; const [x, y] = b.pin;
    h += `<g class="pin" data-k="${k}" transform="translate(${x},${y})"><circle class="halo" r="10"/><circle r="11" fill="#fff" stroke="#0f3a52" stroke-width="2.5"/><circle r="6.5" fill="${st.visited.has(k) ? '#5fb7a8' : '#c8323a'}"/></g>`; }
  h += `<g id="me"><circle r="16" fill="${T[st.start][1]}" opacity=".35"><animate attributeName="r" values="12;20;12" dur="1.6s" repeatCount="indefinite"/></circle><circle r="10" fill="${T[st.start][1]}" stroke="#fff" stroke-width="3"/><circle cy="-3" r="3" fill="#0f3a52"/></g>`;
  ov.innerHTML = h; markQuest(); placeMe();
}
function markQuest() { const q = QUESTS[st.q]; ov.querySelectorAll('.pin,.slot').forEach(el => el.classList.toggle('quest', !!q && q.at.includes(el.dataset.k) && (st.q !== 0 || el.dataset.k === 'T1'))); }
function placeMe() { const g = $('#me'); if (g) g.setAttribute('transform', `translate(${player.x},${player.y})`); }

/* ---------- movement ---------- */
let walk = null;
function goTo(node, onArrive) { const p = path(st.node, node); walk = { p, i: 0, onArrive, last: performance.now() };
  $('#trail').setAttribute('points', p.map(i => N[i].join(',')).join(' ')); if (st.open) closeRestaurant(); requestAnimationFrame(stepWalk); }
function stepWalk(now) { if (!walk) return; const dt = Math.min(.05, (now - walk.last) / 1000); walk.last = now; let move = 170 * dt;
  while (move > 0 && walk.i < walk.p.length - 1) { const [tx, ty] = N[walk.p[walk.i + 1]], dx = tx - player.x, dy = ty - player.y, d = Math.hypot(dx, dy);
    if (d <= move) { player.x = tx; player.y = ty; walk.i++; move -= d; st.node = walk.p[walk.i]; } else { player.x += dx / d * move; player.y += dy / d * move; move = 0; } }
  if (Math.random() < .12) SFX.play('step'); placeMe();
  const sx = player.x * cam.s + cam.x, sy = player.y * cam.s + cam.y, w = vp.clientWidth, h = vp.clientHeight;
  if (sx < w * .2 || sx > w * .8 || sy < h * .2 || sy > h * .8) { cam.x += (w / 2 - sx) * .08; cam.y += (h / 2 - sy) * .08; clampCam(); applyCam(); }
  if (walk.i >= walk.p.length - 1) { const cb = walk.onArrive; walk = null; $('#trail').setAttribute('points', ''); cb && cb(); return; }
  requestAnimationFrame(stepWalk); }
function tapBoard(x, y, target) {
  const el = target && target.closest && target.closest('[data-k]'); if (el) return pickBiz(el.dataset.k);
  for (const k of FOOD) { const b = BIZ[k]; if (b && b.pin && Math.hypot(b.pin[0] - x, b.pin[1] - y) < 16 / Math.min(1, cam.s)) return pickBiz(k); }
  const [mx, my, mw, mh] = M.mapRect; if (x < mx || y < my || x > mx + mw || y > my + mh) return;
  SFX.play('tap'); goTo(nearest(x, y));
}
function pickBiz(k) { SFX.play('tap'); const b = BIZ[k];
  if (!D[k]) return toast(`${b.name} is a wellness partner on the map, not a flavor stop.`);
  if (!b.pin) return toast(`${b.name} (${b.addr}) is on the Falmouth leg. It opens after Woods Hole.`);
  if (st.node === b.node) return openRestaurant(k);
  toast(`Walking to ${D[k].name}…`); goTo(b.node, () => openRestaurant(k)); }

/* ---------- sheet: quest log / restaurant ---------- */
function questSheet() { st.open = null; const q = QUESTS[st.q];
  const steps = QUESTS.map((x, i) => `<span class="${i < st.q ? 'done' : ''}">${i < st.q ? '✓ ' : ''}${x.name}</span>`).join('');
  $('#sheet').innerHTML = q ? `<div class="q-h"><span class="tag">${q.tag}</span><h3>${q.name}</h3></div><p class="q-p">${q.text(st.start)}</p>
    ${q.timer && st.qStart ? `<p class="muted" id="qtimer"></p>` : ''}<div class="q-list">${steps}</div>
    <p class="muted">Tap the map to walk the streets, or tap a red pin or a border ad to head straight there.</p>`
    : `<div class="q-h"><span class="tag">Leg 1</span><h3>Woods Hole cleared</h3></div><p class="q-p">Every quest is done. Keep logging to grow your combos, or wait for the Falmouth leg.</p><div class="q-list">${steps}</div>`; }
function openRestaurant(k) { st.open = k; const r = D[k], b = BIZ[k], q = QUESTS[st.q]; SFX.play('log');
  const ck = st.checked.has(k);
  const rows = r.dishes.map(([n, c, sug], i) => { const ts = tastes(c), fits = q && q.at.includes(k) && q.ok(st.start, { slot: k, combo: c }, { meter: { ...st.meter, ...Object.fromEntries(ts.map(t => [t, 1])) } });
    const lg = st.logs.some(l => l.slot === k && l.dish === n);
    return `<button class="dish ${fits && ck ? 'fits' : ''} ${lg ? 'logged' : ''}" data-i="${i}" data-combo="${c}"><span class="pips">${ts.map(t => icon(t, 16)).join('')}</span><span class="dn">${n}<small>${cname(c)}${sug ? ' · suggested, confirm on menu' : ''}${lg ? ' · logged' : ''}</small></span></button>`; }).join('');
  $('#sheet').innerHTML = `<div class="r-head"><h3>${r.name}<small>${r.addr}${b.tag ? ' · ' + b.tag : ''}</small></h3><button class="x" id="rClose">×</button></div>
    <button class="qr ${ck ? 'done' : ''}" id="qrBtn">${qrSvg()}<span>${ck ? '<b>Checked in</b> · blue anchor verified' : '<b>Scan the table QR to check in</b> (+5). Check in before you log.'}</span></button>
    <div class="dishes">${rows}</div><p class="muted">Dish tastes from ${r.src === 'CSV' ? 'the FlavorQuest restaurant sheet' : 'the Syren Harbour menu in FlavorQuest'}.</p>`;
  $('#rClose').onclick = () => questSheet();
  $('#qrBtn').onclick = () => { if (!st.checked.has(k)) scanQR(k); };
  $('#sheet').querySelectorAll('.dish').forEach(el => el.onclick = () => logDish(k, +el.dataset.i));
  $('#sheet').scrollTop = 0; }
function closeRestaurant() { questSheet(); }
function scanQR(k) { SFX.play('scan'); $('#modal').hidden = false;
  $('#modal').innerHTML = `<div class="m-card"><h2>QR check-in</h2><p class="muted">${D[k].name}</p><div class="scan">${qrSvg()}<i></i></div><p class="muted">Scanning the counter code…</p></div>`;
  setTimeout(() => { st.checked.add(k); addPts(5, 'Check-in'); SFX.play('scan'); $('#modal').hidden = true; toast('Checked in · +5'); openRestaurant(k); }, 900); }
function logDish(k, i) {
  if (!st.checked.has(k)) { SFX.play('no'); toast('Check in with the QR first'); const q = $('#qrBtn'); q && q.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], 400); return; }
  const [n, c] = D[k].dishes[i], ts = tastes(c), l = { slot: k, dish: n, combo: c, at: Date.now() };
  st.logs.push(l); let gained = 1; SFX.play('log');
  if (!st.visited.has(k)) { st.visited.add(k); gained += 2; }
  ts.forEach(t => st.meter[t]++);
  const isNew = !st.combos.has(c); if (isNew) { st.combos.add(c); gained += 10; }
  addPts(gained, 'Log');
  if (isNew) { SFX.play('combo', ts); burst(ts); toast(`New combo: ${cname(c)} · +10`); } else toast(`Logged ${n} · +${gained}`);
  hud(); checkQuest(l); if (!st.done && st.open === k) openRestaurant(k); }
function checkQuest(l) { const q = QUESTS[st.q]; if (!q || !q.ok(st.start, l, st)) return;
  let bonus = 20; if (q.timer && st.qStart && (Date.now() - st.qStart) / 1000 <= q.timer) bonus += 15;
  st.q++; st.qStart = Date.now(); addPts(bonus, 'Quest'); setTimeout(() => SFX.play('quest'), 400); markQuest();
  setTimeout(() => { if (st.q >= QUESTS.length) finish(); else modal(`<span class="t-lane">Quest complete · +${bonus}</span><h2>${q.name}</h2><p class="q-p">You logged <b>${l.dish}</b> (${cname(l.combo)}).</p><p class="q-p">Next up: <b>${QUESTS[st.q].name}</b></p><button class="big-btn" id="mOk">Keep going</button>`, () => { questSheet(); drawOverlay(); }); }, 700); }
function finish() { st.done = true; const ms = Date.now() - st.t0; const prev = JSON.parse(localStorage.getItem('flavorRace.leg1.best') || 'null');
  const nb = !prev || ms < prev.ms; if (nb) localStorage.setItem('flavorRace.leg1.best', JSON.stringify({ ms, pts: st.pts }));
  modal(`<span class="t-lane">Leg 1 complete</span><h2>Woods Hole cleared!</h2>
    <div class="stat"><span>Time</span><b id="rTime">${fmt(ms)}</b></div><div class="stat"><span>Best</span><b>${fmt(nb ? ms : prev.ms)}${nb ? ' · new best' : ''}</b></div>
    <div class="stat"><span>Points</span><b>${st.pts}</b></div><div class="stat"><span>Combos</span><b>${st.combos.size} / 31</b></div><div class="stat"><span>Dishes logged</span><b>${st.logs.length}</b></div>
    <p class="q-p">${[...st.combos].map(c => `<span class="pips" style="display:inline-flex;margin:2px">${tastes(c).map(t => icon(t, 14)).join('')}</span>`).join(' ')}</p>
    <p class="muted">Next leg: the Shining Sea Bikeway to Falmouth Village and Cape Island Café on Gifford Street.</p>
    <button class="big-btn" id="mOk">Keep exploring</button>`, () => { questSheet(); drawOverlay(); }); }

/* ---------- ui helpers ---------- */
function hud() { $('#pts').textContent = st.pts; $('#cmb').textContent = st.combos.size;
  $('#meter').innerHTML = ORDER.map(t => `<div class="mt ${st.meter[t] ? 'on' : ''}" style="--c:${T[t][1]}" title="${T[t][0]}">${icon(t, 18)}${st.meter[t] ? `<i>${st.meter[t]}</i>` : ''}</div>`).join(''); }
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
setInterval(() => { const el = $('#qtimer'), q = QUESTS[st.q]; if (el && q && q.timer) { const left = q.timer - Math.floor((Date.now() - st.qStart) / 1000); el.textContent = left > 0 ? `Lunch-rush bonus: ${left}s left for +15` : 'Lunch-rush bonus missed, the quest still counts.'; } }, 500);

/* ---------- start ---------- */
function begin() {
  $('#title').classList.remove('on'); $('#game').classList.add('on'); st.t0 = Date.now();
  const sy = BIZ.T1.pin; st.node = nearest(sy[0] + 34, sy[1] + 30); if (st.node === BIZ.T1.node) st.node = nearest(sy[0] + 60, sy[1] + 40);
  [player.x, player.y] = N[st.node]; hud(); questSheet(); drawOverlay();
  requestAnimationFrame(() => centerOn(player.x, player.y, Math.max(1.4, vp.clientWidth / 420)));
  toast(`You start by the drawbridge with ${T[st.start][0]}. Syren Harbour is right here.`);
}
window.addEventListener('resize', () => { if (st.start) { clampCam(); applyCam(); } });
window.addEventListener('error', e => errs.push(String(e.message)));
window.FR = { state: () => ({ ...st, combos: [...st.combos], checked: [...st.checked], visited: [...st.visited], walking: !!walk, quest: st.q }), biz: BIZ, dishes: D, quests: QUESTS, pickBiz, errs };
})();
