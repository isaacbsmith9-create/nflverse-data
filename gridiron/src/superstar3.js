// ============================================================
// Gridiron Dynasty - Superstar mode, part 3: road to the league
// (bowl game, combine mini-games, draft night), earning the starting
// job (backup series rotation + depth battle), your contract / free
// agency / trade requests, player-lock camera, live game goals,
// superstar vision (reads, open space, assignments) and equippable perks.
// ============================================================
'use strict';

function ss3(L) {
  const s = ssS(L); if (!s) return null;
  if (s.role == null) Object.assign(s, { role: 'starter', battle: 0, perks: [], lockCam: true, vision: true, fa: null, tradeAsked: null });
  return s;
}
const SS_GROUP = p => p.pos === 'QB' ? 'QB' : p.pos === 'RB' ? 'RB' : ['WR', 'TE'].includes(p.pos) ? 'REC' : ['DL', 'LB'].includes(p.pos) ? 'FRONT' : 'DB';

// ---------------- perks ----------------
const PERKS = {
  QB: [['pocket', 'Pocket Presence', 'Feels pressure, slips sacks', ['awr', 'btk'], 'pa', [100, 300, 800]], ['dime', 'Dime Dropper', 'Deep balls land in stride', ['tha', 'thp'], 'py', [1500, 5000, 12000]], ['scramble', 'Scrambler', 'Dangerous on the move', ['spd', 'agi'], 'ry', [150, 500, 1200]], ['general', 'Field General', 'Reads the field faster', ['awr', 'tha'], 'ptd', [10, 30, 75]]],
  RB: [['truck', 'Truck Stick', 'Runs defenders over', ['str', 'btk'], 'ra', [60, 200, 500]], ['ankle', 'Ankle Breaker', 'Jukes that work', ['agi', 'spd'], 'btk', [5, 20, 50]], ['hands', 'Safe Hands', 'Reliable out of the backfield', ['cat'], 'rec', [15, 50, 120]], ['homerun', 'Home Run Hitter', 'Gone if he gets a crease', ['spd'], 'rtd', [3, 12, 30]]],
  REC: [['sure', 'Sure Hands', 'Catches everything', ['cat'], 'rec', [20, 70, 180]], ['route', 'Route Runner', 'Separation at the break', ['rte', 'agi'], 'rcy', [300, 1200, 3000]], ['yac', 'YAC Monster', 'Hard to bring down after the catch', ['btk', 'agi'], 'btk', [4, 15, 40]], ['deep', 'Deep Threat', 'Runs past corners', ['spd'], 'rctd', [3, 12, 30]]],
  FRONT: [['edge', 'Edge Speed', 'Wins around the corner', ['prs', 'spd'], 'sk', [2, 8, 20]], ['tackler', 'Sure Tackler', 'Wraps up every time', ['tkl'], 'tk', [30, 120, 300]], ['bull', 'Bull Rush', 'Walks blockers back', ['str', 'prs'], 'tk', [20, 90, 220]], ['instinct', 'Instincts', 'Diagnoses plays early', ['awr'], 'tk', [40, 150, 350]]],
  DB: [['shut', 'Shutdown', 'Sticks in coverage', ['cov'], 'pd', [4, 15, 40]], ['hawk', 'Ballhawk', 'Turns breakups into picks', ['cat', 'awr'], 'dint', [1, 5, 14]], ['enforcer', 'Enforcer', 'Big hits, sure tackles', ['tkl', 'str'], 'tk', [20, 80, 200]], ['closing', 'Closing Speed', 'Closes on the ball fast', ['spd'], 'pd', [3, 12, 30]]],
};
const TIER = ['—', 'Bronze', 'Silver', 'Gold'];
function perkTier(p, perk) { const t = ssTot(p), v = t[perk[4]] || 0; return perk[5].filter(n => v >= n).length; }
const _mkEntSS3 = LiveGame.prototype.mkEnt;
LiveGame.prototype.mkEnt = function (p, side, role, x, y) {
  const e = _mkEntSS3.call(this, p, side, role, x, y);
  if (p && p.star && this.L && this.L.superstar) {
    const s = ss3(this.L), list = PERKS[SS_GROUP(p)];
    for (const id of s.perks) { const pk = list.find(x => x[0] === id); if (!pk) continue; const t = perkTier(p, pk); for (const k of pk[3]) e.r[k] = Math.min(110, e.r[k] + t * 3); if (pk[3].includes('spd')) e.maxV += t * 0.18; }
  }
  return e;
};

// ---------------- depth chart: starter or backup ----------------
function ssPosStarter(L, p) { const t = L.teams[p.tid]; return (t.depth[p.pos] || []).map(id => L.players[id]).filter(x => x && x.id !== p.id && !x.inj)[STARTERS[p.pos] - 1] || null; }
function ssPlaceDepth(L) {
  const p = ssPlayer(L), s = ss3(L); if (!p || p.tid == null || p.tid < 0) return;
  const t = L.teams[p.tid], list = (t.depth[p.pos] || []).filter(id => id !== p.id);
  t.depth[p.pos] = s.role === 'starter' || p.inj ? [p.id, ...list] : [...list.slice(0, STARTERS[p.pos]), p.id, ...list.slice(STARTERS[p.pos])];
}
function ssSetRole(L, role, why) {
  const s = ss3(L), p = ssPlayer(L); if (s.role === role) return;
  s.role = role; if (role === 'starter') { s.battle = 100; s.trust = clamp(s.trust + 8, 0, 100); } else s.battle = 35;
  ssPlaceDepth(L);
  addNews(L, role === 'starter' ? `⭐ ${pname(p)} wins the starting ${p.pos} job${why ? ' — ' + why : ''}!` : `⬇️ ${pname(p)} has been moved to backup ${p.pos}.`);
  if (typeof toast === 'function') toast(role === 'starter' ? `You won the starting job! ${why || ''}` : 'Benched: you are the backup now. Earn it back.', 3500);
}
const ssRotation = s => clamp(0.22 + s.battle / 260 + (s.trust - 50) / 300, 0.12, 0.62);
function ssSwap(lg, on) {
  const p = ssPlayer(lg.L), lu = lg.gs.lu[lg.user], arr = lu && lu[p.pos]; if (!arr) return;
  const slot = STARTERS[p.pos] - 1;
  if (on) { if (arr[slot] === p) return; const i = arr.indexOf(p); lg._ssOrig = arr[slot]; if (i >= 0) arr[i] = lg._ssOrig; arr[slot] = p; }
  else if (lg._ssOrig && arr[slot] === p) { arr[slot] = lg._ssOrig; lg._ssOrig = null; }
}
const _nextSS3 = LiveGame.prototype.next;
LiveGame.prototype.next = function () {
  const gs = this.gs, L = this.L, p = L && ssPlayer(L), s = p && ss3(L);
  if (!p || this.user < 0 || this.two || this.practice || gs.over || gs.retPending || gs.onsideMsg || gs.patPending || gs.twoTry || p.inj || p.tid !== this.teamOf(this.user).id || s.role !== 'backup') return _nextSS3.call(this);
  const mine = SS_OFF.includes(p.pos) ? gs.poss === this.user : gs.poss !== this.user;
  if (!mine) return _nextSS3.call(this);
  const key = gs.drives + ':' + gs.poss;
  if (this._ssDrive !== key) {
    this._ssDrive = key; this._ssIn = chance(ssRotation(s)); ssSwap(this, this._ssIn);
    this.h.toast && this.h.toast(this._ssIn ? '🔥 Coach is sending you in this series!' : '🪑 The starter has this series. Watch and learn.', 2200);
  }
  if (!this._ssIn) { this.ents = []; this.ball = null; this.phase = 'call'; simDrive(gs); this.h.update && this.h.update(); setTimeout(() => this.next(), 60); return; }
  return _nextSS3.call(this);
};

// ---------------- live game goals ----------------
const SS_GOALT = {
  QB: [['py', 'Pass for {n} yds', [200, 280]], ['ptd', '{n} TD passes', [2, 3]], ['noint', 'No interceptions', [0]], ['ry', 'Run for {n} yds', [25, 45]], ['comp', 'Complete {n}% of passes', [62, 70]]],
  RB: [['ry', 'Rush for {n} yds', [60, 100]], ['td', 'Score {n} TD', [1, 2]], ['rec', 'Catch {n} passes', [2, 4]], ['btk', 'Break {n} tackles', [2, 4]]],
  WR: [['rec', 'Catch {n} passes', [4, 6]], ['rcy', '{n} receiving yds', [60, 100]], ['rctd', 'Catch {n} TD', [1]], ['long', 'A catch of {n}+ yds', [20, 30]]],
  TE: [['rec', 'Catch {n} passes', [3, 5]], ['rcy', '{n} receiving yds', [40, 70]], ['rctd', 'Catch {n} TD', [1]]],
  DL: [['tk', 'Make {n} tackles', [3, 5]], ['sk', 'Get {n} sack', [1]], ['ff', 'Force a fumble', [1]]],
  LB: [['tk', 'Make {n} tackles', [5, 8]], ['sk', 'Get {n} sack', [1]], ['pd', 'Defend {n} pass', [1]]],
  CB: [['pd', 'Defend {n} passes', [1, 2]], ['dint', 'Grab {n} INT', [1]], ['tk', 'Make {n} tackles', [3, 5]]],
  S: [['tk', 'Make {n} tackles', [4, 7]], ['pd', 'Defend {n} pass', [1]], ['dint', 'Grab {n} INT', [1]]],
};
function goalVal(k, b) {
  if (k === 'td') return (b.rtd || 0) + (b.rctd || 0); if (k === 'comp') return (b.pa || 0) >= 8 ? Math.round((b.pc || 0) / b.pa * 100) : 0;
  if (k === 'noint') return (b.pint || 0) === 0 ? 1 : -1; if (k === 'long') return b.long || 0; return b[k] || 0;
}
function goalMet(g, b, final) { const v = goalVal(g.k, b); return g.k === 'noint' ? final && v === 1 && (b.pa || 0) >= 5 : v >= g.n; }
function ssMakeGoals(p, s) {
  const T = SS_GOALT[p.pos].slice(); shuffle(T);
  const hard = p.ovr >= 82 || s.role === 'starter' && s.trust > 70;
  return T.slice(0, 3).map(([k, txt, ns]) => { const n = ns[hard && ns.length > 1 ? 1 : 0]; return { k, n, txt: txt.replace('{n}', n), done: false }; });
}
const _startLiveSS3 = startLiveGame;
startLiveGame = function (hid, aid, userTid, opts = {}) {
  _startLiveSS3(hid, aid, userTid, opts);
  const L = LEAGUE, p = L && ssPlayer(L); if (!GAME || !p || opts.exhibition || p.tid !== (L.teams[userTid] || {}).id) return;
  const s = ss3(L); ssPlaceDepth(L);
  s.liveGoals = ssMakeGoals(p, s); GAME.live.ssGoals = s.liveGoals;
  toast(`🎯 Today's goals: ${s.liveGoals.map(g => g.txt).join(' · ')}`, 4200);
};
// biggest catch tracking (for the "long" goal)
const _endPlaySS3 = LiveGame.prototype.endPlay;
LiveGame.prototype.endPlay = function (kind, msg) {
  const c = this.carrier(), pl = this.play, los = this.los;
  const r = _endPlaySS3.call(this, kind, msg);
  if (c && pl && pl.caught && c.p && c.p.star) { const y = Math.round((kind === 'td' ? 110 : c.x) - los); const b = this.gs.box[c.p.id] || (this.gs.box[c.p.id] = {}); b.long = Math.max(b.long || 0, y); }
  if (this.ssGoals) { const p = ssPlayer(this.L), b = p && this.gs.box[p.id]; if (b) for (const g of this.ssGoals) if (!g.done && g.k !== 'noint' && goalMet(g, b, false)) { g.done = true; this.h.toast && this.h.toast(`🎯 Goal complete: ${g.txt} (+120 XP)`, 2600); } }
  return r;
};
const _updateHUDSS3 = updateHUD;
updateHUD = function () {
  _updateHUDSS3();
  const el = document.getElementById('ssGoals'); if (!el) return;
  const lg = GAME && GAME.live, goals = lg && lg.ssGoals;
  if (!goals || lg.phase === 'call' && !document.getElementById('playcall').hidden) { el.hidden = true; return; }
  const p = ssPlayer(LEAGUE), b = (p && lg.gs.box[p.id]) || {};
  el.hidden = false;
  const k = goals.map(g => g.k + g.done + goalVal(g.k, b)).join('|'); if (el._k === k) return; el._k = k;
  el.innerHTML = '<b>🎯 Goals</b>' + goals.map(g => `<div class="${g.done ? 'done' : ''}">${g.done ? '✅' : '◻️'} ${esc(g.txt)} <span>${g.k === 'noint' ? '' : g.k === 'comp' ? goalVal(g.k, b) + '%' : goalVal(g.k, b) + '/' + g.n}</span></div>`).join('');
};

// ---------------- results: goals, depth battle, demotion ----------------
const _recordGameSS3 = recordGame;
recordGame = function (L, g, res) {
  const s = L && ss3(L), p = s && ssPlayer(L), live = !!(s && s.liveGoals);
  const n0 = s ? s.games.length : 0;
  _recordGameSS3(L, g, res);
  if (!p || (g.h !== p.tid && g.a !== p.tid)) return;
  const b = (res.box && res.box[p.id]) || null;
  if (live && b) {
    const met = s.liveGoals.filter(gl => goalMet(gl, b, true));
    if (met.length) { ssGrant(L, met.length * 120, `${met.length} game goal${met.length > 1 ? 's' : ''}`); s.trust = clamp(s.trust + met.length, 0, 100); }
    if (s.recap) s.recap.goals = s.liveGoals.map(gl => ({ txt: gl.txt, ok: goalMet(gl, b, true) }));
  }
  s.liveGoals = null;
  // depth chart battle
  const row = s.games.length > n0 ? s.games[0] : null;
  if (s.role === 'backup') {
    const st = ssPosStarter(L, p);
    let d = row ? { 'A+': 26, A: 20, 'B+': 14, B: 10, C: 4, D: -3, F: -6 }[row.grade] : 3;
    d += { Gold: 10, Silver: 6, Bronze: 2 }[s.lastMedal] || 0; s.lastMedal = null;
    if (st) d += clamp((p.ovr - st.ovr) * 1.5, -6, 10);
    s.battle = clamp(s.battle + d, 0, 100);
    if (s.battle >= 100) ssSetRole(L, 'starter', 'he earned it in practice and on the field');
    else if (st && st.inj) ssSetRole(L, 'starter', 'the starter went down with an injury');
  } else if (row) {
    const last = s.games.slice(0, 3).map(x => x.grade);
    if (s.trust < 15 && last.length === 3 && last.every(x => x === 'D' || x === 'F')) ssSetRole(L, 'backup');
  }
};
const _trainFinishSS3 = trainFinish;
trainFinish = function () {
  if (TR && LEAGUE) { const pts = TR.reps.reduce((a, r) => a + ({ perfect: 40, good: 25, ok: 12, miss: 3 })[r], 0); ss3(LEAGUE).lastMedal = pts >= 110 ? 'Gold' : pts >= 70 ? 'Silver' : 'Bronze'; }
  return _trainFinishSS3();
};
// the front office respects your role on the depth chart
const _simWeekSS3 = simWeek;
simWeek = function (L, inc) { const r = _simWeekSS3(L, inc); if (L && ssPlayer(L)) ssPlaceDepth(L); return r; };

// ---------------- your contract, free agency, trade requests ----------------
function ssOffer(L, p, tid, mult) {
  const t = L.teams[tid], best = (t.depth[p.pos] || []).map(id => L.players[id]).filter(x => x && x.id !== p.id)[STARTERS[p.pos] - 1];
  return { tid, sal: Math.round(marketSalary(p) * mult * 100) / 100, yrs: randi(2, 5), starter: !best || p.ovr >= best.ovr - 1, ovr: teamOvr(L, t).ovr };
}
const _beginOffSS3 = beginOffseason;
beginOffseason = function (L) {
  _beginOffSS3(L);
  const p = ssPlayer(L); if (!p || p.tid == null || p.tid < 0) return;
  const s = ss3(L); s.tradeAsked = null;
  if (p.con.yrs <= 0) {
    const others = shuffle(L.teams.filter(t => t.id !== p.tid).map(t => t.id)).slice(0, 3);
    s.fa = [ssOffer(L, p, p.tid, s.trust >= 25 ? 0.95 + s.trust / 600 : 0.85), ...others.map(tid => ssOffer(L, p, tid, rand(0.9, 1.28)))];
    addNews(L, `📝 ${pname(p)}'s contract is up. Offers are on the table — pick your next team.`);
  }
};
const _finishResignSS3 = finishResign;
finishResign = function (L) { const s = L && ss3(L); if (s && s.fa) ssSign(L, s.fa[0]); return _finishResignSS3(L); };
function ssMove(L, tid, why) {
  const p = ssPlayer(L), s = ss3(L), old = L.teams[p.tid];
  if (tid !== p.tid) { removeFromTeam(L, p); addToTeam(L, p, tid); }
  L.userTid = tid;
  const st = ssPosStarter(L, p); s.role = !st || p.ovr >= st.ovr - 1 ? 'starter' : 'backup'; s.battle = s.role === 'starter' ? 100 : 30;
  if (tid !== (old && old.id)) { s.trust = 45; addNews(L, `🚚 ${pname(p)} ${why || 'joins'} the ${teamName(L.teams[tid])}.`); }
  ssPlaceDepth(L);
}
function ssSign(L, o) { const p = ssPlayer(L), s = ss3(L); p.con = { sal: o.sal, yrs: o.yrs }; s.fa = null; ssMove(L, o.tid, `signs a ${o.yrs}-year, ${fmtMoney(o.sal)}/yr deal with`); }
function ssCanTrade(L, s) { return s.trust < 35 && s.tradeAsked !== L.season && (L.phase === 'regular' ? L.week <= 10 : ['resign', 'fa', 'recap', 'draft'].includes(L.phase)); }

// ---------------- road to the league: bowl, combine, draft night ----------------
const BOWLS = ['Sunshine Bowl', 'Gulf Coast Bowl', 'Mountain Classic', 'Lakeshore Bowl', 'Desert Bowl', 'Bayou Bowl'];
const SCHOOLS = ['Northern State', 'Pacific Tech', 'Southern A&M', 'Great Plains', 'Coastal Carolina State', 'Ozark University', 'Lone Star Tech', 'Midwest State'];
function ssRoadInit(L) { const p = ssPlayer(L); L.ssRoad = { stage: 'bowl', school: pick(SCHOOLS), opp: pick(SCHOOLS.filter(x => x !== 'x')), bowl: pick(BOWLS), stock: 0, combine: {} }; p.age = 21; ss3(L).role = 'starter'; }
function bowlLine(p, perf) {
  const k = perf / 10;
  if (p.pos === 'QB') return `${Math.round(14 + 10 * k)}/${Math.round(24 + 6 * k)}, ${Math.round(160 + 140 * k)} yds, ${Math.max(0, Math.round(1 + 2 * k))} TD, ${k < 0.6 ? 2 : k < 1 ? 1 : 0} INT`;
  if (p.pos === 'RB') return `${Math.round(14 + 6 * k)} car, ${Math.round(50 + 90 * k)} yds, ${Math.max(0, Math.round(2 * k))} TD`;
  if (SS_OFF.includes(p.pos)) return `${Math.round(3 + 5 * k)} rec, ${Math.round(40 + 90 * k)} yds, ${Math.max(0, Math.round(1.6 * k))} TD`;
  return `${Math.round(3 + 6 * k)} tkl, ${p.pos === 'DL' || p.pos === 'LB' ? Math.max(0, Math.round(1.8 * k - 0.4)) + ' sk' : Math.max(0, Math.round(1.4 * k - 0.4)) + ' INT'}`;
}
function viewRoad() {
  const L = LEAGUE, R = L.ssRoad, p = ssPlayer(L);
  const steps = ['bowl', 'combine', 'draft'].map((k, i) => `<div class="road-step ${R.stage === k ? 'on' : ['bowl', 'combine', 'draft'].indexOf(R.stage) > i ? 'done' : ''}">${i + 1}. ${['Bowl game', 'Combine', 'Draft night'][i]}</div>`).join('');
  let body = '';
  if (R.stage === 'bowl') body = R.bowlRes ? `<h2>${esc(R.bowl)} — ${R.bowlRes.won ? 'WIN' : 'loss'} ${R.bowlRes.score}</h2><p class="big-line">${esc(bowlLine(p, R.bowlRes.perf))}</p><p>Scouts' take: <b>${R.bowlRes.perf >= 14 ? 'Stock rising fast' : R.bowlRes.perf >= 9 ? 'Solid showing' : 'Some questions now'}</b></p><button class="btn primary" data-act="road-next">On to the combine</button>`
    : `<h2>${esc(R.bowl)}</h2><p>${esc(R.school)} vs ${esc(R.opp)} — your last college game, with every scout watching. How do you play it?</p>
      <div class="drills"><button class="drill" data-act="road-bowl" data-k="safe"><b>Play it safe</b><span>Steady game, low risk</span></button><button class="drill" data-act="road-bowl" data-k="normal"><b>Play your game</b><span>Balanced</span></button><button class="drill" data-act="road-bowl" data-k="risky"><b>Go for broke</b><span>Big plays or big mistakes</span></button></div>`;
  if (R.stage === 'combine') {
    const c = R.combine, need = { forty: '40-yard dash', bench: 'Bench press', drill: 'Position drill' };
    body = `<h2>The Combine</h2><p>Three tests. Tap fast for the dash and the bench; time the drill.</p><div class="drills">${Object.entries(need).map(([k, n]) => `<button class="drill" data-act="road-test" data-k="${k}" ${c[k] != null ? 'disabled' : ''}><b>${n}</b><span>${c[k] != null ? (k === 'forty' ? c[k].toFixed(2) + 's' : k === 'bench' ? c[k] + ' reps' : c[k]) : 'Not done'}</span></button>`).join('')}</div>
      ${Object.keys(need).every(k => c[k] != null) ? '<button class="btn primary" data-act="road-next">Go to draft night</button>' : ''}`;
  }
  if (R.stage === 'draft') body = R.pick ? `<div class="draft-reveal"><div class="eyebrow">Round ${R.round}, Pick #${R.pick}</div><div class="emb-big">${emblemSVG(L.teams[R.tid])}</div><h2>The ${esc(teamName(L.teams[R.tid]))} select</h2><div class="hub-title">${p.pos} ${esc(pname(p))}</div><p>${esc(R.school)}</p><p>${R.role === 'starter' ? 'You walk in as the <b>starter</b>.' : 'You start as the <b>backup</b> — earn the job.'}</p><button class="btn primary" data-act="road-done">Start your career</button></div>`
    : `<h2>Draft night</h2><p>Your draft stock: <b>${R.stock >= 8 ? 'First-round buzz' : R.stock >= 3 ? 'Day 2 pick' : 'Day 3 sleeper'}</b>. Sit down with your family and watch the picks come in.</p><div class="ticker-list" id="draftTicker"></div><button class="btn primary" data-act="road-draft" id="roadDraftBtn">Watch the draft</button>`;
  return `<div class="card"><div class="row road-steps">${steps}</div></div><div class="card road">${body}</div>`;
}
function tapTest(title, secs, onDone) {
  let taps = 0, left = secs, started = false, iv = null;
  modal(`<div class="modal-head"><h2>${title}</h2></div><p class="small">Tap the button as fast as you can when it says GO.</p><div class="tap-count" id="tapCount">Ready…</div><button class="btn primary tr-go tap-big" id="tapBtn" data-act="tap-hit">WAIT</button>`);
  const btn = document.getElementById('tapBtn'), cnt = document.getElementById('tapCount');
  const hit = e => { e && e.preventDefault(); if (!started) return; taps++; cnt.textContent = `${taps} taps · ${left.toFixed(1)}s`; };
  btn.addEventListener('pointerdown', hit); document.addEventListener('keydown', TAPKEY = e => { if (e.code === 'Space') hit(e); });
  setTimeout(() => { cnt.textContent = 'Set…'; }, 600);
  setTimeout(() => { started = true; btn.textContent = 'GO! TAP!'; const t0 = performance.now(); iv = setInterval(() => { left = Math.max(0, secs - (performance.now() - t0) / 1000); cnt.textContent = `${taps} taps · ${left.toFixed(1)}s`; if (left <= 0) { clearInterval(iv); started = false; document.removeEventListener('keydown', TAPKEY); btn.disabled = true; setTimeout(() => onDone(taps), 400); } }, 50); }, 1400);
}
let TAPKEY = null;
function timingTest(onDone) {
  let pos = 0, reps = [], t0 = performance.now(), run = true;
  modal(`<div class="modal-head"><h2>Position drill</h2></div><p class="small">Tap GO (or Space) when the marker is in the gold zone. 3 reps.</p><div class="tr-bar"><div class="tr-zone" style="left:42%;width:16%"></div><div class="tr-perfect" style="left:47.5%;width:5%"></div><div class="tr-mark" id="ctMark"></div></div><div class="tr-reps" id="ctReps"></div><button class="btn primary tr-go" id="ctGo">GO</button>`);
  const loop = () => { if (!run) return; pos = (Math.sin((performance.now() - t0) / 1000 * (2.6 + reps.length * 0.5)) + 1) / 2; const m = document.getElementById('ctMark'); if (m) m.style.left = pos * 100 + '%'; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const hit = () => { if (!run) return; const off = Math.abs(pos - 0.5), q = off <= 0.025 ? 'perfect' : off <= 0.08 ? 'good' : off <= 0.16 ? 'ok' : 'miss'; reps.push(q); document.getElementById('ctReps').innerHTML = reps.map(r => `<span class="tr-rep ${r}">${r.toUpperCase()}</span>`).join(''); if (reps.length >= 3) { run = false; document.removeEventListener('keydown', key); setTimeout(() => onDone(reps), 500); } };
  const key = e => { if (e.code === 'Space') { e.preventDefault(); hit(); } };
  document.getElementById('ctGo').addEventListener('pointerdown', e => { e.preventDefault(); hit(); }); document.addEventListener('keydown', key);
}
const _renderHubSS3 = renderHub;
renderHub = function () {
  _renderHubSS3();
  const L = LEAGUE; if (!L || !L.ssRoad || L.ssRoad.stage === 'done') return;
  $('#tabs').innerHTML = '<button class="tab on">⭐ Road to the League</button>';
  $('#panel').innerHTML = viewRoad();
};
function roadDraft() {
  const L = LEAGUE, R = L.ssRoad, p = ssPlayer(L);
  const stock = p.ovr + R.stock;
  const pk = clamp(Math.round(230 - (stock - 60) * 11 + gauss(0, 10)), 1, 224);
  const order = draftOrder(L), tid = order[(pk - 1) % 32];
  R.pick = pk; R.round = Math.ceil(pk / 32); R.tid = tid;
  const tick = document.getElementById('draftTicker'), btn = document.getElementById('roadDraftBtn'); if (btn) btn.disabled = true;
  let i = Math.max(1, pk - 14);
  const iv = setInterval(() => {
    if (!tick) { clearInterval(iv); return; }
    if (i >= pk) { clearInterval(iv); finishDraft(); return; }
    const t = L.teams[order[(i - 1) % 32]];
    tick.insertAdjacentHTML('afterbegin', `<div class="small">#${i} ${esc(t.abbr)} — ${pick(POSITIONS.filter(x => x !== 'K' && x !== 'P'))} ${pick(FIRST)} ${pick(LAST)}</div>`); i++;
  }, 220);
  function finishDraft() {
    const sal = R.round === 1 ? Math.max(3, 11.5 - (pk - 1) * 0.27) : R.round === 2 ? 2.2 : 1.0 + (7 - R.round) * 0.08;
    p.con = { sal: Math.round(sal * 100) / 100, yrs: 4 }; p.draft = { season: L.season, round: R.round, pick: pk, tid }; p.col = R.school;
    ssMove(L, tid, 'is drafted by');
    R.role = ss3(L).role; save(); renderHub();
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || !LEAGUE) return;
  const L = LEAGUE, a = el.dataset.act, R = L.ssRoad, p = ssPlayer(L);
  if (a === 'road-bowl' && R) {
    const k = el.dataset.k, base = 6 + (p.ovr - 68) * 0.5, perf = clamp(gauss(base + (k === 'risky' ? 1.5 : k === 'safe' ? -0.5 : 0), k === 'risky' ? 6 : k === 'safe' ? 2 : 4), 0, 22);
    const won = chance(0.4 + perf / 40), us = randi(17, 38), them = won ? randi(10, us - 1) : us + randi(1, 10);
    R.bowlRes = { perf, won, score: `${won ? us : them}-${won ? them : us}` }; R.stock += clamp((perf - 8) / 2.2, -3, 5); save(); renderHub();
  }
  if (a === 'road-next' && R) { R.stage = R.stage === 'bowl' ? 'combine' : 'draft'; save(); renderHub(); }
  if (a === 'road-test' && R) {
    const k = el.dataset.k;
    if (k === 'forty') tapTest('40-yard dash', 4, taps => { R.combine.forty = clamp(4.95 - p.r.spd * 0.0066 - taps * 0.005, 4.22, 5.45); R.stock += clamp((4.75 - R.combine.forty) * 8, -2, 3); closeModal(); save(); renderHub(); toast(`40 time: ${R.combine.forty.toFixed(2)}s`); });
    if (k === 'bench') tapTest('Bench press (225)', 8, taps => { R.combine.bench = clamp(Math.round(p.r.str * 0.22 - 6 + taps * 0.12), 3, 42); R.stock += clamp((R.combine.bench - 18) / 6, -1.5, 2); closeModal(); save(); renderHub(); toast(`${R.combine.bench} reps`); });
    if (k === 'drill') timingTest(reps => { const pts = reps.reduce((s, r) => s + ({ perfect: 3, good: 2, ok: 1, miss: 0 })[r], 0); R.combine.drill = pts >= 8 ? 'Elite' : pts >= 6 ? 'Good' : pts >= 4 ? 'Average' : 'Rough'; R.stock += (pts - 4) * 0.6; closeModal(); save(); renderHub(); });
  }
  if (a === 'road-draft' && R) roadDraft();
  if (a === 'road-done' && R) { R.stage = 'done'; TAB = 'star'; save(); renderHub(); toast('Welcome to the league!'); }
  if (a === 'ss-sign') { const s = ss3(L), o = s.fa && s.fa[+el.dataset.i]; if (o) { ssSign(L, o); save(); renderHub(); toast(`Signed with the ${L.teams[o.tid].name}!`); } }
  if (a === 'ss-trade') { const s = ss3(L); if (!ssCanTrade(L, s)) return; if (!confirm('Ask for a trade? You will be moved to a new team.')) return; s.tradeAsked = L.season; const tid = pick(L.teams.filter(t => t.id !== p.tid)).id; ssMove(L, tid, 'is traded to'); save(); renderHub(); toast(`Traded to the ${L.teams[tid].name}.`); }
  if (a === 'ss-cam') { const s = ss3(L); s.lockCam = !s.lockCam; save(); toast(s.lockCam ? 'Camera follows your player.' : 'Camera follows the ball.', 1500); if (!GAME) renderHub(); }
  if (a === 'ss-vision') { const s = ss3(L); s.vision = !s.vision; save(); renderHub(); }
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || el.dataset.act !== 'ss-perk' || !LEAGUE) return;
  const s = ss3(LEAGUE), id = el.dataset.id;
  if (el.checked) { if (s.perks.length >= 3) { el.checked = false; return toast('You can equip 3 perks. Unequip one first.'); } s.perks.push(id); } else s.perks = s.perks.filter(x => x !== id);
  save(); renderHub();
});
// creation with the road
const _setupGoSS3 = setupGo;
setupGo = function () {
  const road = document.getElementById('setSS') && document.getElementById('setSS').checked && document.getElementById('ssRoad') && document.getElementById('ssRoad').checked && SETUP.mode === 'franchise';
  _setupGoSS3();
  if (road && LEAGUE && LEAGUE.superstar) { ssRoadInit(LEAGUE); save(); renderHub(); }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act="ss-create"]'); if (!el || !LEAGUE) return;
  setTimeout(() => { const cb = document.getElementById('ssRoad2'); if (LEAGUE.superstar && !LEAGUE.ssRoad && cb && cb.checked) { ssRoadInit(LEAGUE); save(); renderHub(); } }, 0);
});

// ---------------- player-lock camera ----------------
const _updateCamSS3 = LiveGame.prototype.updateCam;
LiveGame.prototype.updateCam = function (dt) {
  _updateCamSS3.call(this, dt);
  const L = this.L, s = L && L.superstar && ss3(L); if (!s || !s.lockCam || this.user < 0 || this.two) return;
  const e = this.starEnt && this.starEnt(); if (!e || !['pre', 'live', 'post'].includes(this.phase)) return;
  const b = this.ball, bx = b ? b.x : e.x, by = b ? b.y : e.y;
  const tx = e.x * 0.6 + bx * 0.4 + 2, ty = e.y * 0.65 + by * 0.35, k = 1 - Math.exp(-dt * 4.5);
  this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
};

// ---------------- superstar vision (3D view overlay) ----------------
const _renderGLSS3 = LiveGame.prototype.renderGL;
LiveGame.prototype.renderGL = function (ctx, W, H) {
  const r = _renderGLSS3.call(this, ctx, W, H);
  const L = this.L, s = L && L.superstar && ss3(L), P = this._glP;
  if (!s || !s.vision || !P || this.user < 0 || this.two || !['pre', 'live'].includes(this.phase)) return r;
  const e = this.starEnt && this.starEnt(); if (!e) return r;
  const pl = this.play || {}, b = this.ball, t = this.t2 || 0, pulse = 0.5 + Math.sin(t * 6) * 0.5;
  const tag = (x, y, txt, col) => { const q = P(x, y, 2.9); if (!q) return; ctx.font = "800 13px 'Saira Condensed', system-ui"; const w = ctx.measureText(txt).width + 10; ctx.fillStyle = col; roundRect(ctx, q.x - w / 2, q.y - 30, w, 18, 4); ctx.fill(); ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, q.x, q.y - 21); };
  const ring = (x, y, col, rr) => { const q = P(x, y, 0.05); if (!q) return; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = 0.6 + pulse * 0.4; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.k * rr, q.k * rr * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; };
  const arrow = (x1, y1, x2, y2, col) => { const a = P(x1, y1, 0.1), c = P(x2, y2, 0.1); if (!a || !c) return; ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); ctx.setLineDash([]); const ang = Math.atan2(c.y - a.y, c.x - a.x); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x - 12 * Math.cos(ang - 0.45), c.y - 12 * Math.sin(ang - 0.45)); ctx.lineTo(c.x - 12 * Math.cos(ang + 0.45), c.y - 12 * Math.sin(ang + 0.45)); ctx.fill(); };
  if (e.side === 'O' && e === this.passer && this.passReady && !pl.thrown && this.eligible && this.eligible.length) {
    // QB: best read
    let best = null, bs = -1e9; for (const rcv of this.eligible) { const sc = Math.min(this.openness(rcv), 6) * 0.9 + Math.min(rcv.x - this.los, 25) * 0.12; if (sc > bs) { bs = sc; best = rcv; } }
    if (best && this.phase === 'live' && this.t > 0.6) { ring(best.x, best.y, '#3dff8a', 1.6); tag(best.x, best.y, 'READ', '#3dff8a'); }
  } else if (e.side === 'O' && b && b.state === 'air' && pl.target === e) {
    ring(b.tx, b.ty, '#ffd23f', 1.4); tag(b.tx, b.ty, 'CATCH HERE', '#ffd23f');
  } else if (e.side === 'O' && e.task && e.task.k === 'route' && b && b.state === 'held' && b.holder === this.passer && this.phase === 'live') {
    // receiver: find open grass ahead
    let bx = e.x, byy = e.y, bd = -1;
    for (let a = -70; a <= 70; a += 20) for (const d of [4, 7]) { const ang = a * Math.PI / 180, x = e.x + Math.cos(ang) * d, y = clamp(e.y + Math.sin(ang) * d, 2, FIELD_W - 2); let m = 99; for (const df of this.ents) if (df.side === 'D') m = Math.min(m, Math.hypot(df.x - x, df.y - y)); if (m > bd) { bd = m; bx = x; byy = y; } }
    if (bd > 2.5) arrow(e.x, e.y, bx, byy, 'rgba(61,255,138,.9)');
    if (this.openness(e) > 2.2) tag(e.x, e.y, 'OPEN', '#3dff8a');
  } else if (e.side === 'D' && !pl.thrown && !pl.handoff) {
    const tk = e.task || {};
    if (tk.k === 'man' && tk.tgt) { arrow(e.x, e.y, tk.tgt.x, tk.tgt.y, 'rgba(255,120,80,.9)'); tag(tk.tgt.x, tk.tgt.y, 'YOUR MAN', '#ff8a5c'); }
    else if (tk.k === 'zone') { ring(tk.x, tk.y, '#59b7ff', tk.deep ? 4 : 3); tag(tk.x, tk.y, tk.deep ? 'DEEP ZONE' : 'ZONE', '#59b7ff'); }
    else if (tk.k === 'rush' && this.passer) { arrow(e.x, e.y, this.passer.x, this.passer.y, 'rgba(255,80,80,.9)'); tag(e.x, e.y, 'RUSH', '#ff6b6b'); }
    else if (tk.k === 'fill' && this.O && this.O.RB) { arrow(e.x, e.y, this.O.RB.x + 3, this.O.RB.y, 'rgba(255,200,80,.9)'); tag(e.x, e.y, 'RUN FIT', '#ffc850'); }
  }
  return r;
};

// ---------------- My Player + Home additions ----------------
const _viewStarSS3 = viewStar;
viewStar = function () {
  const L = LEAGUE, p = ssPlayer(L), h = _viewStarSS3();
  if (!p) return h.replace('data-act="ss-create">Create my player</button>', 'data-act="ss-create">Create my player</button><label class="row small" style="gap:6px"><input type="checkbox" id="ssRoad2" checked> Road to the league (bowl, combine, draft night)</label>');
  const s = ss3(L), st = ssPosStarter(L, p);
  const role = `<div class="card"><h2>Depth chart: ${s.role === 'starter' ? '<span class="pill green">Starter</span>' : '<span class="pill amber">Backup</span>'}</h2>
    ${s.role === 'backup' ? `<div class="ssmeter"><span>Job battle</span><div class="ssm-track"><div class="ssm-fill" style="width:${s.battle}%"></div></div><b>${Math.round(s.battle)}</b></div><p class="small muted">You play about ${Math.round(ssRotation(s) * 100)}% of series. Good grades, training medals and out-rating ${st ? esc(pshort(st)) + ' (' + st.ovr + ')' : 'the starter'} fill the meter — at 100 the job is yours.</p>` : `<p class="small muted">Keep your grades up — three bad games with low coach trust and you'll be benched.</p>`}
    <h2 style="margin-top:10px">Contract</h2><p class="small">${fmtMoney(p.con.sal)}/yr · ${p.con.yrs} yr${p.con.yrs === 1 ? '' : 's'} left${p.draft ? ` · drafted R${p.draft.round} #${p.draft.pick}` : ''}</p>
    ${ssCanTrade(L, s) ? '<button class="btn sm" data-act="ss-trade">Request a trade</button>' : `<p class="small muted">${s.trust < 35 ? 'Trade requests are closed right now.' : 'Trade requests open if coach trust falls below 35.'}</p>`}
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn sm ${s.lockCam ? 'primary' : ''}" data-act="ss-cam">🎥 Camera: ${s.lockCam ? 'follows you' : 'follows ball'}</button><button class="btn sm ${s.vision ? 'primary' : ''}" data-act="ss-vision">👁 Superstar vision: ${s.vision ? 'on' : 'off'}</button></div></div>`;
  const list = PERKS[SS_GROUP(p)], tot = ssTot(p);
  const perks = `<div class="card"><h2>Perks <span class="muted small">equip up to 3 · ${s.perks.length}/3</span></h2><div class="perks">${list.map(pk => { const t = perkTier(p, pk), nxt = pk[5][t]; return `<label class="perk t${t} ${s.perks.includes(pk[0]) ? 'eq' : ''}"><input type="checkbox" data-act="ss-perk" data-id="${pk[0]}" ${s.perks.includes(pk[0]) ? 'checked' : ''} ${t ? '' : 'disabled'}><b>${pk[1]}</b><span class="tier">${TIER[t]}</span><span class="small muted">${pk[2]} · +${t * 3} ${pk[3].map(k => SS_NAMES[k]).join('/')}</span><span class="small muted">${nxt ? `${(tot[pk[4]] || 0)}/${nxt} ${pk[4]} for ${TIER[t + 1]}` : 'Maxed'}</span></label>`; }).join('')}</div></div>`;
  const i = h.indexOf('<div class="card"><h2>Training camp');
  return i >= 0 ? h.slice(0, i) + `<div class="cols">${role}${perks}</div>` + h.slice(i) : h + role + perks;
};
const _viewHomeSS3 = viewHome;
viewHome = function () {
  const L = LEAGUE, h = _viewHomeSS3(), s = L && L.superstar && ss3(L); if (!s || !s.fa) return h;
  const p = ssPlayer(L);
  const offers = s.fa.map((o, i) => `<div class="offer"><div class="row"><span class="emb sm">${emblemSVG(L.teams[o.tid])}</span><b class="grow">${esc(teamName(L.teams[o.tid]))}${o.tid === p.tid ? ' <span class="pill">current team</span>' : ''}</b></div><div class="small">${fmtMoney(o.sal)}/yr × ${o.yrs} yrs · Team OVR ${o.ovr} · ${o.starter ? '<b style="color:#7ee2a8">Starter</b>' : '<span style="color:#ffb347">Backup</span>'}</div><button class="btn sm primary" data-act="ss-sign" data-i="${i}">Sign</button></div>`).join('');
  return `<div class="card"><h2>📝 Your contract is up — choose your team</h2><div class="offers">${offers}</div></div>` + h;
};
