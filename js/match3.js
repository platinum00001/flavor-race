/* Flavor Match — 7×7 match-3. Tiles match BY FLAVOR (not exact icon). */
window.FlavorMatch = (() => {
  const $ = s => document.querySelector(s);
  const F = ['sweet', 'sour', 'salty', 'bitter', 'umami'];
  const COL = { sweet: '#F4A62A', sour: '#A9C92E', salty: '#4FA8DC', bitter: '#D2602F', umami: '#A86A3D' };
  const LAB = { sweet: 'Sweet', sour: 'Sour', salty: 'Salty', bitter: 'Bitter', umami: 'Umami' };
  const ITEMS = {
    sweet: [['hotchoc', '🍵', 'Hot chocolate'], ['cupcake', '🧁', 'Cupcake'], ['honey', '🍯', 'Honey']],
    sour: [['cider', '🍎', 'Apple cider'], ['lemon', '🍋', 'Lemon'], ['cranberry', '🍒', 'Cranberry']],
    salty: [['pretzel', '🥨', 'Pretzel'], ['oyster', '🦪', 'Oyster'], ['fries', '🍟', 'Fries']],
    bitter: [['coffee', '☕', 'Coffee'], ['darkchoco', '🍫', 'Dark chocolate'], ['kale', '🥬', 'Kale']],
    umami: [['pizza', '🍕', 'Pizza'], ['mushroom', '🍄', 'Mushroom'], ['chowder', '🥣', 'Clam chowder']]
  };
  const ALL = F.flatMap(f => ITEMS[f].map(it => ({ f, id: it[0], emoji: it[1], name: it[2] })));
  const byId = Object.fromEntries(ALL.map(t => [t.id, t]));
  const N = 7, MOVES0 = 20, TARGET = 1600, QUIZ_BONUS = 3;
  const Qs = [
    ['cider', 'What flavor is apple cider?'],
    ['pretzel', 'What flavor is a pretzel?'],
    ['hotchoc', 'What flavor is hot chocolate?'],
    ['coffee', 'What flavor is coffee?'],
    ['pizza', 'What flavor is pizza?']
  ];

  let grid, score, moves, hints, busy, sel, cascade, won, lost, quizN, quizOk, quizSkip, bonus, onWin, onClose, raf;
  const SFX = () => window.SFX;
  const play = (n, a) => { try { SFX() && SFX().play(n, a); } catch (e) {} };
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, RM ? Math.min(ms, 40) : ms));

  function randTile(forbid) {
    for (let i = 0; i < 24; i++) {
      const t = ALL[Math.floor(Math.random() * ALL.length)];
      if (!forbid || t.f !== forbid) return { ...t };
    }
    return { ...ALL[Math.floor(Math.random() * ALL.length)] };
  }
  function newBoard() {
    grid = Array.from({ length: N }, () => Array(N).fill(null));
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const h = c >= 2 && grid[r][c - 1].f === grid[r][c - 2].f ? grid[r][c - 1].f : null;
      const v = r >= 2 && grid[r - 1][c].f === grid[r - 2][c].f ? grid[r - 1][c].f : null;
      /* avoid both a horizontal and vertical opening match */
      let t, n = 0;
      do { t = randTile(h || v); n++; } while (n < 16 && ((h && t.f === h) || (v && t.f === v)));
      if ((h && t.f === h) || (v && t.f === v)) t = randTile(h || v);
      grid[r][c] = t;
    }
    if (matches().length || !hasMove()) newBoard();
  }
  function matches() {
    const hit = new Set();
    for (let r = 0; r < N; r++) {
      let i = 0;
      while (i < N) {
        let j = i + 1; const f = grid[r][i] && grid[r][i].f;
        while (f && j < N && grid[r][j] && grid[r][j].f === f) j++;
        if (f && j - i >= 3) for (let k = i; k < j; k++) hit.add(r + ',' + k);
        i = j;
      }
    }
    for (let c = 0; c < N; c++) {
      let i = 0;
      while (i < N) {
        let j = i + 1; const f = grid[i][c] && grid[i][c].f;
        while (f && j < N && grid[j][c] && grid[j][c].f === f) j++;
        if (f && j - i >= 3) for (let k = i; k < j; k++) hit.add(k + ',' + c);
        i = j;
      }
    }
    return [...hit].map(s => s.split(',').map(Number));
  }
  function clone() { return grid.map(row => row.map(t => t && { ...t })); }
  function swapCells(a, b) { const t = grid[a[0]][a[1]]; grid[a[0]][a[1]] = grid[b[0]][b[1]]; grid[b[0]][b[1]] = t; }
  function wouldMatch(a, b) { swapCells(a, b); const m = matches(); swapCells(a, b); return m.length > 0; }
  function hasMove() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (c + 1 < N && wouldMatch([r, c], [r, c + 1])) return true;
      if (r + 1 < N && wouldMatch([r, c], [r + 1, c])) return true;
    }
    return false;
  }

  function show(id) {
    ['m3quiz', 'm3legend', 'm3play', 'm3end'].forEach(k => { const el = $('#' + k); if (el) el.hidden = k !== id; });
  }
  function hud() {
    const sc = $('#m3score'), mv = $('#m3moves'), tg = $('#m3target');
    if (sc) sc.textContent = score;
    if (mv) mv.textContent = moves;
    if (tg) tg.textContent = TARGET;
    const bar = $('#m3bar'); if (bar) bar.style.width = Math.min(100, score / TARGET * 100) + '%';
  }
  function tileHtml(t, r, c) {
    if (!t) return `<div class="m3t empty" data-r="${r}" data-c="${c}"></div>`;
    return `<div class="m3t ${hints ? 'hint' : ''}" data-r="${r}" data-c="${c}" data-f="${t.f}" data-id="${t.id}" style="--fc:${COL[t.f]}" title="${t.name} · ${LAB[t.f]}">
      <span class="m3e">${t.emoji}</span>${hints ? `<i class="m3b">${LAB[t.f][0]}</i>` : ''}</div>`;
  }
  function drawBoard(extra) {
    const el = $('#m3board'); if (!el) return;
    el.style.setProperty('--n', N);
    el.innerHTML = grid.map((row, r) => row.map((t, c) => tileHtml(t, r, c)).join('')).join('');
    if (sel) {
      const n = el.querySelector(`[data-r="${sel[0]}"][data-c="${sel[1]}"]`);
      if (n) n.classList.add('sel');
    }
    if (extra) extra(el);
    bindTiles(el);
  }
  function bindTiles(el) {
    el.querySelectorAll('.m3t').forEach(n => {
      n.addEventListener('pointerdown', onDown);
      n.addEventListener('pointermove', onMove);
      n.addEventListener('pointerup', onUp);
      n.addEventListener('pointercancel', () => { ptr = null; });
    });
  }

  let ptr = null;
  function onDown(e) {
    if (busy || won || lost) return;
    const n = e.currentTarget, r = +n.dataset.r, c = +n.dataset.c;
    if (Number.isNaN(r)) return;
    n.setPointerCapture && n.setPointerCapture(e.pointerId);
    ptr = { r, c, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  }
  function onMove(e) {
    if (!ptr || ptr.moved || busy) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    if (Math.hypot(dx, dy) < 22) return;
    ptr.moved = true;
    const horiz = Math.abs(dx) >= Math.abs(dy);
    const a = [ptr.r, ptr.c], b = horiz ? [ptr.r, ptr.c + (dx > 0 ? 1 : -1)] : [ptr.r + (dy > 0 ? 1 : -1), ptr.c];
    if (b[0] < 0 || b[0] >= N || b[1] < 0 || b[1] >= N) return;
    trySwap(a, b);
  }
  function onUp(e) {
    if (!ptr) return;
    const p = ptr; ptr = null;
    if (p.moved) return;
    const n = e.target.closest && e.target.closest('.m3t');
    if (!n || n.classList.contains('empty')) return;
    const r = +n.dataset.r, c = +n.dataset.c;
    if (!sel) { sel = [r, c]; play('tap'); drawBoard(); return; }
    if (sel[0] === r && sel[1] === c) { sel = null; drawBoard(); return; }
    if (Math.abs(sel[0] - r) + Math.abs(sel[1] - c) === 1) { const a = sel; sel = null; trySwap(a, [r, c]); return; }
    sel = [r, c]; play('tap'); drawBoard();
  }

  function trySwap(a, b) {
    if (busy) return Promise.resolve(false);
    if (!wouldMatch(a, b)) {
      play('no');
      flashSwap(a, b, true);
      return Promise.resolve(false);
    }
    return doMove(a, b);
  }
  function flashSwap(a, b, revert) {
    /* brief visual nudge */
    const el = $('#m3board'); if (!el) return;
    const A = el.querySelector(`[data-r="${a[0]}"][data-c="${a[1]}"]`);
    const B = el.querySelector(`[data-r="${b[0]}"][data-c="${b[1]}"]`);
    if (A) A.classList.add('shake'); if (B) B.classList.add('shake');
    setTimeout(() => { A && A.classList.remove('shake'); B && B.classList.remove('shake'); }, 220);
  }

  async function doMove(a, b) {
    busy = true; sel = null; moves--; hud();
    play('tap');
    swapCells(a, b);
    drawBoard();
    await wait(140);
    cascade = 0;
    await resolve();
    if (score >= TARGET && !won) { win(); return true; }
    if (moves <= 0 && score < TARGET && !lost) { lose(); return true; }
    if (!hasMove()) reshuffle();
    busy = false; drawBoard(); hud();
    return true;
  }
  async function resolve() {
    for (;;) {
      const m = matches();
      if (!m.length) return;
      cascade++;
      const flavs = [...new Set(m.map(([r, c]) => grid[r][c] && grid[r][c].f).filter(Boolean))];
      const base = m.length >= 5 ? 200 : m.length === 4 ? 120 : 60;
      const gain = Math.round((base + (m.length - 3) * 30) * cascade);
      score += gain;
      hud();
      play(cascade > 1 ? 'combo' : 'log', flavs);
      /* pop */
      m.forEach(([r, c]) => {
        const n = $('#m3board') && $('#m3board').querySelector(`[data-r="${r}"][data-c="${c}"]`);
        if (n) n.classList.add('pop');
      });
      await wait(220);
      m.forEach(([r, c]) => { grid[r][c] = null; });
      /* gravity */
      for (let c = 0; c < N; c++) {
        const col = [];
        for (let r = N - 1; r >= 0; r--) if (grid[r][c]) col.push(grid[r][c]);
        for (let r = N - 1; r >= 0; r--) grid[r][c] = col[N - 1 - r] || null;
      }
      drawBoard();
      await wait(80);
      /* fill */
      for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) if (!grid[r][c]) grid[r][c] = randTile();
      drawBoard(el => el.querySelectorAll('.m3t').forEach(n => { if (n.dataset.r && grid[+n.dataset.r][+n.dataset.c]) n.classList.add('fall'); }));
      await wait(200);
    }
  }
  function reshuffle() {
    newBoard(); toast('No more moves — board shuffled');
  }

  function toast(m) { const t = $('#m3toast'); if (!t) return; t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1800); }

  function win() {
    won = true; busy = false;
    play('quest');
    const best = Math.max(score, +(localStorage.getItem('flavorRace.match3.best') || 0));
    localStorage.setItem('flavorRace.match3.best', String(best));
    showEnd(true, best);
    onWin && onWin({ score, moves, quizOk, quizSkip, bonus, best });
  }
  function lose() {
    lost = true; busy = false;
    play('no');
    const best = +(localStorage.getItem('flavorRace.match3.best') || 0);
    showEnd(false, best);
  }
  function showEnd(ok, best) {
    show('m3end');
    $('#m3end').innerHTML = `<div class="m3card">
      <div class="t-lane">${ok ? 'Flavor Match · You win' : 'Flavor Match · Out of moves'}</div>
      <h2>${ok ? 'Sweet finish!' : 'So close'}</h2>
      <div class="m3stats"><div><span>Score</span><b>${score}</b></div><div><span>Target</span><b>${TARGET}</b></div><div><span>Best</span><b>${best || score}</b></div></div>
      <p class="muted">${ok ? 'Syren Harbour is checked in, and every pin on the map is open. Log a dish any time to fill a flavor cell.' : 'Retry the match, or head back and scan the QR / log a dish at Syren instead.'}</p>
      <button class="big-btn" id="m3retry">Retry</button>
      <button class="t-ghost" id="m3back">${ok ? 'Back to the map' : 'Back to the map'}</button>
    </div>`;
    $('#m3retry').onclick = () => { play('tap'); startPlay(); };
    $('#m3back').onclick = () => { play('tap'); close(); };
  }

  /* ----- quiz + legend ----- */
  function startQuiz() {
    quizN = 0; quizOk = 0; quizSkip = false;
    show('m3quiz'); renderQuiz();
  }
  function renderQuiz() {
    if (quizN >= Qs.length) { finishQuiz(); return; }
    const [id, q] = Qs[quizN], item = byId[id];
    $('#m3quiz').innerHTML = `<div class="m3card">
      <div class="t-lane">Flavor quiz · ${quizN + 1} / ${Qs.length}</div>
      <h2>${q}</h2>
      <div class="m3qitem"><span class="m3e big">${item.emoji}</span><b>${item.name}</b></div>
      <div class="m3qbtns">${F.map(f => `<button class="m3qf" data-f="${f}" style="--fc:${COL[f]}">${LAB[f]}</button>`).join('')}</div>
      <p class="m3fb" id="m3fb" hidden></p>
      <button class="t-ghost" id="m3qskip">Skip quiz</button>
    </div>`;
    $('#m3quiz').querySelectorAll('.m3qf').forEach(b => b.onclick = () => answer(b.dataset.f, item.f, b));
    $('#m3qskip').onclick = () => { play('tap'); quizSkip = true; startLegend(); };
  }
  function answer(pick, right, btn) {
    const ok = pick === right;
    if (ok) { quizOk++; play('taste', pick); } else play('no');
    $('#m3quiz').querySelectorAll('.m3qf').forEach(b => {
      b.disabled = true;
      if (b.dataset.f === right) b.classList.add('ok');
      if (b === btn && !ok) b.classList.add('bad');
    });
    const fb = $('#m3fb'); fb.hidden = false; fb.textContent = ok ? `Yes — ${LAB[right]}.` : `It's ${LAB[right]}.`;
    setTimeout(() => { quizN++; renderQuiz(); }, 700);
  }
  function finishQuiz() {
    bonus = (!quizSkip && quizOk === Qs.length) ? QUIZ_BONUS : 0;
    startLegend(true);
  }
  function startLegend(fromQuiz) {
    show('m3legend');
    const groups = F.map(f => `<div class="m3lg"><h3 style="--fc:${COL[f]}">${LAB[f]}</h3>${ITEMS[f].map(it => `<span><b>${it[1]}</b> ${it[2]}</span>`).join('')}</div>`).join('');
    const note = fromQuiz ? (bonus ? `<p class="m3fb ok">Perfect quiz! +${QUIZ_BONUS} extra moves.</p>` : (quizSkip ? '' : `<p class="muted">You got ${quizOk} / ${Qs.length}. No move bonus this time.</p>`)) : '';
    const mid = !!(grid && !won && !lost && !fromQuiz);
    $('#m3legend').innerHTML = `<div class="m3card">
      <div class="t-lane">Flavor Match · Legend</div>
      <h2>Match by flavor</h2>
      <p class="muted">Three or more of the <b>same flavor</b> in a row or column clear — even if the foods are different. Hot chocolate + cupcake + honey all count as Sweet.</p>
      ${note}
      <div class="m3legend">${groups}</div>
      <button class="big-btn" id="m3go">${mid ? 'Back to game' : 'Play'}</button>
    </div>`;
    $('#m3go').onclick = () => { play('quest'); if (mid) { show('m3play'); drawBoard(); hud(); } else startPlay(); };
  }
  function startPlay() {
    score = 0; moves = MOVES0 + (bonus || 0); won = false; lost = false; busy = false; sel = null; cascade = 0;
    newBoard();
    show('m3play');
    const root = $('#m3play');
    root.innerHTML = `
      <div class="m3hud">
        <button class="m3x" id="m3close" aria-label="Back to map">←</button>
        <div class="m3stat"><span>Score</span><b id="m3score">0</b></div>
        <div class="m3stat"><span>Moves</span><b id="m3moves">${moves}</b></div>
        <div class="m3stat"><span>Target</span><b id="m3target">${TARGET}</b></div>
      </div>
      <div class="m3prog"><i id="m3bar"></i></div>
      <div class="m3tools">
        <label class="m3hints"><input type="checkbox" id="m3hint" ${hints ? 'checked' : ''}> Show flavor hints</label>
        <button class="m3legbtn" id="m3leg">Legend</button>
      </div>
      <div id="m3board" class="m3board"></div>
      <div id="m3toast" class="m3toast"></div>
      <p class="m3tip">Swipe or tap two neighbors. A swap must make a match.</p>`;
    hud(); drawBoard();
    $('#m3hint').onchange = e => { hints = e.target.checked; try { localStorage.setItem('flavorRace.match3.hints', hints ? '1' : '0'); } catch (err) {} drawBoard(); };
    $('#m3close').onclick = () => { play('tap'); close(); };
    $('#m3leg').onclick = () => { play('tap'); startLegend(false); };
  }

  function open(opts = {}) {
    SFX() && SFX().init && SFX().init();
    onWin = opts.onWin || null;
    onClose = opts.onClose || null;
    hints = opts.hints !== undefined ? !!opts.hints : (localStorage.getItem('flavorRace.match3.hints') === '0' ? false : true);
    bonus = 0; quizOk = 0; quizSkip = false; won = false; lost = false; busy = false; sel = null; grid = null;
    const root = $('#match3');
    root.hidden = false;
    document.body.classList.add('m3on');
    if (opts.skipQuiz && opts.skipLegend) startPlay();
    else if (opts.skipQuiz) startLegend(false);
    else startQuiz();
  }
  function close() {
    try { localStorage.setItem('flavorRace.match3.hints', hints ? '1' : '0'); } catch (e) {}
    $('#match3').hidden = true;
    document.body.classList.remove('m3on');
    const cb = onClose; onClose = null; onWin = null;
    cb && cb({ score, won, lost });
  }

  /* pointer listeners on the overlay (delegation for move/up) */
  function bindChrome() {
    const root = $('#match3');
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', () => { ptr = null; });
  }

  function state() {
    return {
      score, moves, target: TARGET, hints, busy, won, lost, bonus, quizOk, quizN, quizSkip,
      screen: ['m3quiz', 'm3legend', 'm3play', 'm3end'].find(id => { const e = $('#' + id); return e && !e.hidden; }) || null,
      grid: grid && grid.map(row => row.map(t => t && { f: t.f, id: t.id })),
      sel, cascade, hasMove: grid && hasMove()
    };
  }
  function setGrid(cells) {
    /* cells: 7×7 of item ids or {f,id} */
    grid = cells.map(row => row.map(v => {
      if (!v) return null;
      if (typeof v === 'string') return { ...byId[v] };
      if (v.id && byId[v.id]) return { ...byId[v.id] };
      const it = ITEMS[v.f] && ITEMS[v.f][0];
      return it ? { f: v.f, id: it[0], emoji: it[1], name: it[2] } : randTile();
    }));
    drawBoard(); hud();
  }

  function setScore(n){ score=+n||0; hud(); }
  return { open, close, state, setGrid, setScore, swap: trySwap, doMove, startPlay, startQuiz, startLegend, win, lose,
    ITEMS, F, TARGET, MOVES0, COL, byId, bindChrome };
})();
