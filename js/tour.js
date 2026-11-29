// 토너먼트 진행·시뮬레이션·피로
'use strict';
const ROUND_NAMES = ['16강', '8강', '4강', '결승'];
const TEAM_STYLE = { KOR: '전방압박', MEX: '전방압박', CAN: '역습형', SUI: '밀집수비', USA: '전방압박', BRA: '측면공격', ARG: '점유형', COL: '측면공격', PAR: '밀집수비', FRA: '역습형', ENG: '전방압박', ESP: '점유형', POR: '측면공격', BEL: '점유형', NOR: '역습형', MAR: '밀집수비', EGY: '역습형' };
const STYLE_FORM = { '점유형': ['2-1-2', '1-3-1'], '역습형': ['3-1-1', '2-1-2'], '전방압박': ['1-2-2', '2-1-2'], '측면공격': ['1-3-1', '1-2-2'], '밀집수비': ['3-1-1', '2-1-2'] };

function formCounts(f) { const [d, m, w] = f.split('-').map(Number); return { DF: d, MF: m, FW: w }; }
// 자동 선발: pool(번호 배열)에서 선발 6 + 교체 nSub
function autoLineup(code, pool, formation, cond, nSub) {
  const sc = (p) => p.ovr * (cond ? (0.7 + 0.3 * ((cond[p.idx] != null ? cond[p.idx] : 100) / 100)) : 1);
  const infos = pool.map((i) => playerInfo(code, i));
  const gks = infos.filter((p) => p.isGK).sort((a, b) => sc(b) - sc(a));
  const field = infos.filter((p) => !p.isGK).sort((a, b) => sc(b) - sc(a));
  const need = formCounts(formation);
  const st = [];
  for (const pos of ['DF', 'MF', 'FW']) {
    let n = need[pos];
    for (const p of field) { if (n <= 0) break; if (p.pos === pos && !st.includes(p)) { st.push(p); n--; } }
  }
  for (const p of field) { if (st.length >= 5) break; if (!st.includes(p)) st.push(p); }
  const rest = field.filter((p) => !st.includes(p));
  const subs = rest.slice(0, nSub == null ? 4 : nSub);
  return { starters: [gks[0] ? gks[0].idx : st.pop().idx].concat(st.slice(0, 5).map((p) => p.idx)), subs: subs.map((p) => p.idx) };
}
function autoEntry(code) {
  const infos = TEAMS[code].players.map((_, i) => playerInfo(code, i));
  const by = (pos) => infos.filter((p) => p.pos === pos).sort((a, b) => b.ovr - a.ovr);
  const pick = [].concat(by('GK').slice(0, 2), by('DF').slice(0, 3), by('MF').slice(0, 3), by('FW').slice(0, 2));
  const rest = infos.filter((p) => !p.isGK && !pick.includes(p)).sort((a, b) => b.ovr - a.ovr);
  while (pick.length < 12 && rest.length) pick.push(rest.shift());
  return pick.map((p) => p.idx);
}
function aiTactic(code) {
  const style = TEAM_STYLE[code] || '점유형';
  return { style, formation: U.pick(STYLE_FORM[style]) };
}
function teamFit(code, starters, formation, style) {
  const field = starters.map((i) => playerInfo(code, i)).filter((p) => !p.isGK);
  if (!field.length) return 50;
  const key = STYLES[style].key;
  const avg = field.reduce((a, p) => a + p.stats[key], 0) / field.length;
  const need = formCounts(formation);
  let mis = 0;
  for (const pos of ['DF', 'MF', 'FW']) mis += Math.abs(need[pos] - field.filter((p) => p.pos === pos).length);
  return Math.round(U.clamp(42 + (avg - 62) * 1.7 - mis * 3, 30, 99));
}
function poisson(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }

const Tour = {
  create(cfg) {
    const others = U.shuffle(TEAM_ORDER.filter((c) => c !== cfg.team)).slice(0, 15);
    const teams = [cfg.team].concat(others);
    const sorted = teams.slice().sort((a, b) => TEAMS[b].ovr - TEAMS[a].ovr || Math.random() - .5);
    const seeds = sorted.slice(0, 4), rest = U.shuffle(sorted.slice(4));
    const slots = new Array(16).fill(null);
    const s34 = Math.random() < .5 ? [8, 7] : [7, 8];
    slots[0] = seeds[0]; slots[15] = seeds[1]; slots[s34[0]] = seeds[2]; slots[s34[1]] = seeds[3];
    for (let i = 0; i < 16; i++) if (!slots[i]) slots[i] = rest.shift();
    const r0 = [];
    for (let i = 0; i < 8; i++) r0.push({ a: slots[i * 2], b: slots[i * 2 + 1] });
    const tac = {};
    for (const c of teams) tac[c] = aiTactic(c);
    return {
      v: 1, mode: cfg.mode, type: cfg.type, level: cfg.level, team: cfg.team, entry: cfg.entry.slice(),
      cond: Object.fromEntries(cfg.entry.map((i) => [i, 100])), lineup: null, tactic: cfg.tactic || { formation: '2-1-2', style: '점유형' },
      rounds: [r0], round: 0, status: 'on', tac, started: Date.now(), last: null,
    };
  },
  level(tr) { return tr.type === 'challenge' ? Math.min(5, tr.level + tr.round) : tr.level; },
  userMatch(tr) { return tr.rounds[tr.round].find((m) => m.a === tr.team || m.b === tr.team); },
  opp(tr) { const m = this.userMatch(tr); return m.a === tr.team ? m.b : m.a; },
  sim(a, b) {
    const ra = TEAMS[a].ovr, rb = TEAMS[b].ovr;
    const sa = poisson(1.7 * Math.exp((ra - rb) / 9)), sb = poisson(1.7 * Math.exp((rb - ra) / 9));
    const r = { sa, sb, pa: null, pb: null, w: null };
    if (sa === sb) {
      let x = 0, y = 0, n = 0;
      const pA = 0.75 + (ra - rb) / 200, pB = 0.75 + (rb - ra) / 200;
      for (; n < 5; n++) { x += Math.random() < pA; y += Math.random() < pB; }
      while (x === y) { x += Math.random() < pA; y += Math.random() < pB; }
      r.pa = x; r.pb = y; r.w = x > y ? a : b;
    } else r.w = sa > sb ? a : b;
    return r;
  },
  // 탈락 뒤: 다음 라운드를 결과만 계산
  simNext(tr) {
    const cur = tr.rounds[tr.rounds.length - 1];
    if (cur.length <= 1 || cur.some((m) => !m.w)) return false;
    const next = [];
    for (let i = 0; i < cur.length; i += 2) next.push({ a: cur[i].w, b: cur[i + 1].w });
    for (const x of next) Object.assign(x, this.sim(x.a, x.b));
    tr.rounds.push(next);
    return true;
  },
  // res: {my, op, pk:[my,op]|null}, mins: {idx: 초}, used: [출전 명단 10명]
  record(tr, res, mins, used, half) {
    const m = this.userMatch(tr);
    const meA = m.a === tr.team;
    m.sa = meA ? res.my : res.op; m.sb = meA ? res.op : res.my;
    if (res.pk) { m.pa = meA ? res.pk[0] : res.pk[1]; m.pb = meA ? res.pk[1] : res.pk[0]; }
    const won = res.pk ? res.pk[0] > res.pk[1] : res.my > res.op;
    m.w = won ? tr.team : (meA ? m.b : m.a);
    for (const x of tr.rounds[tr.round]) {
      if (x === m) continue;
      Object.assign(x, this.sim(x.a, x.b));
    }
    // 피로: 풀타임 -20, 일부 출전 -10, 미출전·휴식 +15, 골키퍼 -5
    const full = half * 2;
    for (const idx of tr.entry) {
      const t = mins[idx] || 0, info = playerInfo(tr.team, idx);
      let d;
      if (t <= 0.5) d = 15;
      else if (info.isGK) d = -5;
      else d = t >= full * 0.75 ? -20 : -10;
      tr.cond[idx] = U.clamp((tr.cond[idx] != null ? tr.cond[idx] : 100) + d, 30, 100);
    }
    tr.last = { round: tr.round, res, opp: meA ? m.b : m.a };
    if (!won) { tr.status = 'out'; return; }
    if (tr.round === 3) { tr.status = 'champ'; return; }
    const prev = tr.rounds[tr.round], next = [];
    for (let i = 0; i < prev.length; i += 2) next.push({ a: prev[i].w, b: prev[i + 1].w });
    tr.rounds.push(next);
    tr.round++;
  },
};
