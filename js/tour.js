// 토너먼트 진행·시뮬레이션·피로
'use strict';
const ROUND_NAMES = ['16강', '8강', '4강', '결승'];
const TEAM_STYLE = { KOR: '전방압박', MEX: '하프 압박', CAN: '역습형', SUI: '밀집수비', USA: '전방압박', BRA: '측면공격', ARG: '점유형', COL: '측면공격', PAR: '밀집수비', FRA: '역습형', ENG: '하프 압박', ESP: '빠른 원터치', POR: '피보 플레이', BEL: '점유형', NOR: '피보 플레이', MAR: '하프 압박', EGY: '역습형', GER: '점유형', NED: '측면공격', JPN: '전방압박', CRO: '점유형', URU: '전방압박', SWE: '역습형' };
// 클럽 전술 스타일: 실제 팀 성향 기준(추정)
for (const c of CLUB_ORDER) TEAM_STYLE[c] = CLUBS[c].style;
const STYLE_FORM = {
  '점유형': ['1-2-1', '2-2'], '역습형': ['3-1', '2-1-1'], '전방압박': ['2-2', '1-1-2'], '측면공격': ['1-2-1', '2-2'],
  '밀집수비': ['3-1', '2-1-1'], '피보 플레이': ['2-1-1', '1-2-1'], '하프 압박': ['2-2', '2-1-1'], '빠른 원터치': ['1-2-1', '2-2'],
};
const N_FIELD = 4, N_SUB_FRIENDLY = 3, N_ENTRY = 10;

// '2-2' → DF2·FW2, '1-2-1' → DF1·MF2·FW1
function formCounts(f) {
  const a = f.split('-').map(Number);
  return a.length === 2 ? { DF: a[0], MF: 0, FW: a[1] } : { DF: a[0], MF: a[1], FW: a[2] };
}
// 포지션 어긋남 수: 같은 포지션 우선, 남은 수비·공격 자리를 MF가 메우면 반만 감점
function posMismatch(need, field) {
  const rem = Object.assign({}, need), left = { DF: 0, MF: 0, FW: 0 };
  field.forEach((p) => { left[p.pos]++; });
  for (const k of ['DF', 'MF', 'FW']) { const m = Math.min(rem[k], left[k]); rem[k] -= m; left[k] -= m; }
  let mis = 0;
  for (const k of ['DF', 'FW']) { const m = Math.min(rem[k], left.MF); rem[k] -= m; left.MF -= m; mis += m * 0.5; }
  return mis + rem.DF + rem.MF + rem.FW;
}
// 능력치별 기준값(처음 17개국 주전급 필드 선수 평균·표준편차) — 스타일마다 핵심 능력치 높낮이가 달라서 표준화
let STAT_BASE = null;
function statBase() {
  if (STAT_BASE) return STAT_BASE;
  const all = [];
  for (const c of TEAM_ORDER) all.push(...TEAMS[c].players.map((_, i) => playerInfo(c, i)).filter((p) => !p.isGK).sort((a, b) => b.ovr - a.ovr).slice(0, 8));
  STAT_BASE = {};
  for (const k of ['pas', 'spd', 'sta', 'drb', 'def', 'sho']) {
    const v = all.map((p) => p.stats[k]), m = v.reduce((a, b) => a + b, 0) / v.length;
    STAT_BASE[k] = { m, sd: Math.max(3, Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length)) };
  }
  return STAT_BASE;
}
function keyZ(info, key) { const b = statBase()[key]; return (info.stats[key] - b.m) / b.sd; }
// 선수 한 명의 전술 적합도 (스타일 핵심 능력치 + 종합 + 포메이션에 맞는 포지션인지)
function playerFit(info, formation, style) {
  if (info.isGK) return null;
  const key = STYLES[style].key, need = formCounts(formation);
  const posF = need[info.pos] > 0 ? 1 : info.pos === 'MF' ? 0.93 : 0.85;
  return Math.round(U.clamp((66 + keyZ(info, key) * 9 + (info.ovr - 80) * 0.7) * posF, 20, 99));
}
// 자동 선발: pool(번호 배열)에서 선발 5(GK+4) + 교체 nSub. style이 있으면 그 스타일 핵심 능력치 비중↑
// condW: 컨디션 반영 비중 (기본 0.3, 대회 '추천 명단'은 0.6 → 지친 선수는 쉬게)
function autoLineup(code, pool, formation, cond, nSub, style, condW) {
  const key = style && STYLES[style] ? STYLES[style].key : null, cw = condW || 0.3;
  const sc = (p) => (key && !p.isGK ? p.ovr + keyZ(p, key) * 4 : p.ovr) * (cond ? (1 - cw + cw * ((cond[p.idx] != null ? cond[p.idx] : 100) / 100)) : 1);
  const infos = pool.map((i) => playerInfo(code, i));
  const gks = infos.filter((p) => p.isGK).sort((a, b) => sc(b) - sc(a));
  const field = infos.filter((p) => !p.isGK).sort((a, b) => sc(b) - sc(a));
  const need = formCounts(formation);
  const st = [];
  for (const pos of ['DF', 'MF', 'FW']) {
    let n = need[pos];
    for (const p of field) { if (n <= 0) break; if (p.pos === pos && !st.includes(p)) { st.push(p); n--; } }
    need[pos] = n;
  }
  for (const pos of ['DF', 'FW']) {
    for (const p of field) { if (need[pos] <= 0) break; if (p.pos === 'MF' && !st.includes(p)) { st.push(p); need[pos]--; } }
  }
  for (const p of field) { if (st.length >= N_FIELD) break; if (!st.includes(p)) st.push(p); }
  const rest = field.filter((p) => !st.includes(p)).concat(gks.slice(1));
  const subs = rest.slice(0, nSub == null ? N_SUB_FRIENDLY : nSub);
  return { starters: [gks[0] ? gks[0].idx : st.pop().idx].concat(st.slice(0, N_FIELD).map((p) => p.idx)), subs: subs.map((p) => p.idx) };
}
// 컴퓨터 팀 레전드: 레전드가 둘이면 팀 스타일 핵심 능력치가 더 높은 쪽 (전방압박 → 활동량형, 점유형 → 패스형 …)
function aiLegend(code) {
  const L = legIdxs(code);
  if (L.length <= 1) return L.length ? L[0] : null;
  const key = STYLES[TEAM_STYLE[code] || '점유형'].key;
  const v = (i) => { const p = playerInfo(code, i); return p.isGK ? 0 : p.stats[key]; };
  return L.slice().sort((a, b) => v(b) - v(a))[0];
}
// 레전드는 늘 선발로: 자동 선발에서 빠지면 같은 포지션 중 종합이 가장 낮은 선발(없으면 필드 최하위, 골키퍼면 골키퍼)과 맞바꿈
function legStart(code, lu, leg) {
  if (leg == null || lu.starters.includes(leg)) return lu;
  const info = (i) => playerInfo(code, i), L = info(leg), f = lu.starters.slice(1);
  const low = (arr) => arr.slice().sort((a, b) => info(a).ovr - info(b).ovr)[0];
  const same = f.filter((i) => info(i).pos === L.pos);
  const out = L.isGK ? lu.starters[0] : same.length ? low(same) : low(f);
  const starters = lu.starters.map((i) => (i === out ? leg : i));
  const subs = [out].concat(lu.subs.filter((i) => i !== leg)).slice(0, Math.max(lu.subs.length, 1));
  return { starters, subs };
}
// 선수 풀: 26명 + (레전드 모드면) 그 팀 레전드 한 명
function teamPool(code, leg) { const a = TEAMS[code].players.map((_, i) => i); if (leg != null) a.push(leg); return a; }
function autoEntry(code, style, leg) {
  if (leg != null) { // 레전드가 한 자리 고정 → 나머지 9명 (레전드가 골키퍼면 둘째 골키퍼, 아니면 종합 가장 낮은 필드 선수가 빠짐)
    const base = autoEntry(code, style), info = (i) => playerInfo(code, i);
    const gks = base.filter((i) => info(i).isGK), field = base.filter((i) => !info(i).isGK);
    const drop = info(leg).isGK ? gks[gks.length - 1] : field.slice().sort((x, y) => info(x).ovr - info(y).ovr)[0];
    return [leg].concat(base.filter((i) => i !== drop));
  }
  const infos = TEAMS[code].players.map((_, i) => playerInfo(code, i));
  const key = style && STYLES[style] ? STYLES[style].key : null;
  const sc = (p) => (key && !p.isGK ? p.ovr + keyZ(p, key) * 4 : p.ovr);
  const by = (pos) => infos.filter((p) => p.pos === pos).sort((a, b) => sc(b) - sc(a));
  const pick = [].concat(by('GK').slice(0, 2), by('DF').slice(0, 3), by('MF').slice(0, 3), by('FW').slice(0, 2));
  const rest = infos.filter((p) => !p.isGK && !pick.includes(p)).sort((a, b) => sc(b) - sc(a));
  while (pick.length < N_ENTRY && rest.length) pick.push(rest.shift());
  return pick.map((p) => p.idx);
}
function aiTactic(code) {
  const style = TEAM_STYLE[code] || '점유형';
  // 스타일에 맞는 포메이션 중 우리 선수들로 가장 잘 맞는 것 (주전이 벤치에 앉지 않게)
  const pool = TEAMS[code].players.map((_, i) => i);
  let best = null, bs = -1;
  for (const f of STYLE_FORM[style]) {
    const st = autoLineup(code, pool, f, null, 0, style).starters, field = st.map((i) => playerInfo(code, i)).filter((p) => !p.isGK);
    const avg = field.reduce((a, p) => a + p.ovr, 0) / field.length;
    const s = avg + teamFit(code, st, f, style) * 0.3 + Math.random() * 0.3;
    if (s > bs) { bs = s; best = f; }
  }
  return { style, formation: best };
}
// slotted: starters의 필드 선수 순서 = 포메이션 자리 순서 → 자리별 역할과 포지션 비교
function slotMismatch(formation, field) {
  let mis = 0;
  field.forEach((p, k) => {
    const role = slotRole(formation, k);
    if (p.pos !== role) mis += p.pos === 'MF' || role === 'MF' ? 0.5 : 1;
  });
  return mis;
}
function teamFit(code, starters, formation, style, slotted) {
  const field = starters.map((i) => playerInfo(code, i)).filter((p) => !p.isGK);
  if (!field.length) return 50;
  const key = STYLES[style].key;
  const z = field.reduce((a, p) => a + keyZ(p, key), 0) / field.length;
  const ovr = field.reduce((a, p) => a + p.ovr, 0) / field.length;
  const mis = slotted ? slotMismatch(formation, field) : posMismatch(formCounts(formation), field);
  return Math.round(U.clamp(64 + z * 13 + (ovr - 80) * 0.9 - mis * 4, 30, 99));
}
function poisson(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }

const Tour = {
  create(cfg) {
    const pool = cfg.league === 'club' ? CLUB_ORDER : TEAM_ORDER; // 클럽 대항전은 16팀 전부
    const others = U.shuffle(pool.filter((c) => c !== cfg.team)).slice(0, 15);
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
    // 레전드 모드: 내 팀은 고른 레전드, 나머지는 팀 스타일에 맞춰 자동
    const leg = {};
    if (cfg.legend) for (const c of teams) leg[c] = c === cfg.team ? (cfg.leg != null ? cfg.leg : aiLegend(c)) : aiLegend(c);
    return {
      v: 2, league: cfg.league || 'nation', mode: cfg.mode, type: cfg.type, level: cfg.level, team: cfg.team, entry: cfg.entry.slice(), legend: !!cfg.legend, leg,
      cond: Object.fromEntries(cfg.entry.map((i) => [i, 100])), lineup: null, tactic: cfg.tactic || { formation: '2-2', style: '점유형' },
      rounds: [r0], round: 0, status: 'on', tac, started: Date.now(), last: null,
    };
  },
  level(tr) { return tr.type === 'challenge' ? Math.min(MAX_LV, tr.level + tr.round) : tr.level; },
  userMatch(tr) { return tr.rounds[tr.round].find((m) => m.a === tr.team || m.b === tr.team); },
  opp(tr) { const m = this.userMatch(tr); return m.a === tr.team ? m.b : m.a; },
  // 개인 기록 (득점·도움·태클·가로채기·킬패스). key = 'CODE:idx'
  addStat(tr, code, idx, k, n) {
    if (idx == null || idx < 0 || n === 0) return;
    tr.stats = tr.stats || {};
    const key = code + ':' + idx;
    const e = tr.stats[key] || (tr.stats[key] = { code, idx, g: 0, a: 0 });
    e[k] = (e[k] || 0) + (n == null ? 1 : n);
  },
  // 시뮬레이션 경기의 태클·가로채기·킬패스: 수비/패스 능력치·포지션 비중으로 나눠 줌 (직접 한 경기는 실제 기록)
  simDef(tr, code) {
    const lu = this.aiSquad(tr, code);
    const pool = lu.starters.concat(lu.subs).map((i) => playerInfo(code, i)).filter((p) => !p.isGK);
    const wpick = (wf) => { const ws = pool.map(wf), tot = ws.reduce((x, y) => x + y, 0); let r = Math.random() * tot; for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; } return pool[pool.length - 1]; };
    const on = (p) => (lu.starters.includes(p.idx) ? 1 : 0.45);
    const dW = { DF: 1, MF: 0.75, FW: 0.2 }, kW = { MF: 1, FW: 0.6, DF: 0.3 };
    for (let k = poisson(3.5); k > 0; k--) this.addStat(tr, code, wpick((p) => Math.pow(p.stats.def / 70, 4) * dW[p.pos] * on(p)).idx, 'tk');
    for (let k = poisson(11); k > 0; k--) this.addStat(tr, code, wpick((p) => Math.pow(p.stats.def / 70, 4) * dW[p.pos] * on(p)).idx, 'itc');
    for (let k = poisson(1.5); k > 0; k--) this.addStat(tr, code, wpick((p) => Math.pow(p.stats.pas / 70, 4) * kW[p.pos] * on(p)).idx, 'kp');
  },
  // 시뮬레이션 경기 득점자: 선발+교체 중 슛 능력치·포지션 비중으로 뽑음
  simScorers(tr, code, n) {
    const lu = this.aiSquad(tr, code);
    const pool = lu.starters.concat(lu.subs).map((i) => playerInfo(code, i)).filter((p) => !p.isGK);
    const wpick = (arr, wf) => { const ws = arr.map(wf), tot = ws.reduce((x, y) => x + y, 0); let r = Math.random() * tot; for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; } return arr[arr.length - 1]; };
    const sW = { FW: 1, MF: 0.5, DF: 0.18 }, aW = { MF: 1, FW: 0.7, DF: 0.4 };
    for (let k = 0; k < n; k++) {
      const sc = wpick(pool, (p) => Math.pow(p.stats.sho / 70, 3) * sW[p.pos] * (lu.starters.includes(p.idx) ? 1 : 0.45));
      this.addStat(tr, code, sc.idx, 'g');
      if (Math.random() < 0.7) {
        const as = wpick(pool.filter((p) => p !== sc), (p) => Math.pow(p.stats.pas / 70, 3) * aW[p.pos] * (lu.starters.includes(p.idx) ? 1 : 0.45));
        this.addStat(tr, code, as.idx, 'a');
      }
    }
  },
  simFull(tr, x) {
    Object.assign(x, this.sim(x.a, x.b));
    this.simScorers(tr, x.a, x.sa); this.simScorers(tr, x.b, x.sb);
    this.simDef(tr, x.a); this.simDef(tr, x.b);
    // 체력: 시뮬 경기는 출전 시간 기록이 없어서 선발 = 풀타임, 교체 명단 앞 3명 = 일부 출전, 나머지 = 휴식으로 셈
    for (const code of [x.a, x.b]) {
      if (code === tr.team) continue;
      const lu = this.aiSquad(tr, code), played = {};
      lu.starters.forEach((i) => { played[i] = 'full'; });
      lu.subs.filter((i) => !playerInfo(code, i).isGK).slice(0, 3).forEach((i) => { played[i] = 'part'; });
      this.tire(tr, code, played);
    }
  },
  // 상대 팀 체력(컨디션) — 우리 팀과 같은 규칙: 풀타임 −12, 일부 출전 −6, 미출전 +15, 골키퍼 출전 −3 (30~100)
  oppCond(tr, code) { tr.oc = tr.oc || {}; return tr.oc[code] || (tr.oc[code] = {}); },
  tire(tr, code, played) {
    const c = this.oppCond(tr, code), lg = tr.legend && tr.leg ? tr.leg[code] : null;
    for (const idx of teamPool(code, lg)) {
      const k = played[idx], info = playerInfo(code, idx);
      const d = !k ? 15 : info.isGK ? -3 : k === 'full' ? -12 : -6;
      c[idx] = U.clamp((c[idx] != null ? c[idx] : 100) + d, 30, 100);
    }
  },
  // 컴퓨터 팀의 이번 경기 명단: 우리 팀 '추천 명단'처럼 체력을 반영해 지친 선수는 쉬게 함
  aiSquad(tr, code) {
    const tac = (tr.tac && tr.tac[code]) || aiTactic(code), lg = tr.legend && tr.leg ? tr.leg[code] : null;
    return legStart(code, autoLineup(code, teamPool(code, lg), tac.formation, this.oppCond(tr, code), 5, tac.style, 0.6), lg);
  },
  finished(tr) { const r = tr.rounds[tr.rounds.length - 1]; return tr.rounds.length === 4 && r.length === 1 && !!r[0].w; },
  // 시상: 골든볼(MVP)·골든부츠(득점왕)·도움왕·플레이메이커(킬패스 1위)·최우수 수비수·골든글러브(최우수 골키퍼)
  awards(tr) {
    const st = Object.values(tr.stats || {});
    const reach = {};
    tr.rounds.forEach((r, ri) => r.forEach((m) => { for (const c of [m.a, m.b]) reach[c] = Math.max(reach[c] || 0, ri); }));
    const champ = tr.rounds[3][0].w;
    const prog = (c) => (c === champ ? 4 : reach[c] || 0); // 16강 0, 8강 1, 4강 2, 결승 3, 우승 4
    const ovr = (e) => playerInfo(e.code, e.idx).ovr;
    const boot = st.slice().sort((x, y) => y.g - x.g || y.a - x.a || prog(y.code) - prog(x.code) || ovr(y) - ovr(x))[0] || null;
    const ast = st.slice().sort((x, y) => y.a - x.a || y.g - x.g || prog(y.code) - prog(x.code) || ovr(y) - ovr(x))[0] || null;
    const n0 = (v) => v || 0;
    const mvpScore = (e) => e.g * 3 + e.a * 2 + n0(e.kp) + (n0(e.tk) + n0(e.itc)) * 0.3 + prog(e.code) * 1.5 + ovr(e) / 25;
    const mvp = st.slice().sort((x, y) => mvpScore(y) - mvpScore(x))[0] || null;
    // 골든글러브: 4강 이상 팀 중 경기당 실점이 가장 적은 팀의 주전 골키퍼
    const conc = {}, games = {};
    tr.rounds.forEach((r) => r.forEach((m) => {
      if (m.sa == null) return;
      conc[m.a] = (conc[m.a] || 0) + m.sb; conc[m.b] = (conc[m.b] || 0) + m.sa;
      games[m.a] = (games[m.a] || 0) + 1; games[m.b] = (games[m.b] || 0) + 1;
    }));
    const semis = Object.keys(reach).filter((c) => reach[c] >= 2);
    semis.sort((x, y) => conc[x] / games[x] - conc[y] / games[y] || prog(y) - prog(x));
    const gc = semis[0];
    let gkIdx;
    if (gc === tr.team && tr.lineup) gkIdx = tr.lineup.starters.find((i) => playerInfo(gc, i).isGK);
    if (gkIdx == null) { const tac = (tr.tac && tr.tac[gc]) || { formation: '2-2' }; gkIdx = autoLineup(gc, teamPool(gc, tr.legend && tr.leg ? tr.leg[gc] : null), tac.formation, null, 5).starters[0]; }
    const glove = { code: gc, idx: gkIdx, conceded: conc[gc], games: games[gc] };
    // 무실점 경기 수 (팀)
    const cs = {};
    tr.rounds.forEach((r) => r.forEach((m) => { if (m.sa == null) return; if (m.sb === 0) cs[m.a] = (cs[m.a] || 0) + 1; if (m.sa === 0) cs[m.b] = (cs[m.b] || 0) + 1; }));
    // 최우수 수비수: 수비수 중 태클 + 가로채기 + 무실점 경기×2
    const defScore = (e) => n0(e.tk) + n0(e.itc) + n0(cs[e.code]) * 2;
    const dfs = st.filter((e) => playerInfo(e.code, e.idx).pos === 'DF' && n0(e.tk) + n0(e.itc) > 0);
    const dfb = dfs.sort((x, y) => defScore(y) - defScore(x) || prog(y.code) - prog(x.code) || ovr(y) - ovr(x))[0];
    const def = dfb ? Object.assign({}, dfb, { tk: n0(dfb.tk), itc: n0(dfb.itc), cs: n0(cs[dfb.code]) }) : null;
    // 플레이메이커: 킬패스 1위 (같으면 도움, 팀 성적)
    const pmb = st.filter((e) => n0(e.kp) > 0).sort((x, y) => n0(y.kp) - n0(x.kp) || y.a - x.a || prog(y.code) - prog(x.code) || ovr(y) - ovr(x))[0];
    const pm = pmb ? Object.assign({}, pmb, { kp: n0(pmb.kp) }) : null;
    const top = st.filter((e) => e.g > 0).sort((x, y) => y.g - x.g || y.a - x.a).slice(0, 5);
    return { mvp, boot, ast, glove, top, champ, def, pm };
  },
  sim(a, b) {
    const ra = TEAMS[a].ovr, rb = TEAMS[b].ovr;
    const sa = poisson(1.7 * Math.exp((ra - rb) / 9)), sb = poisson(1.7 * Math.exp((rb - ra) / 9));
    const r = { sa, sb, pa: null, pb: null, w: null };
    if (sa === sb) {
      let x = 0, y = 0, n = 0;
      const pA = 0.75 + (ra - rb) / 200, pB = 0.75 + (rb - ra) / 200;
      for (; n < 3; n++) { x += Math.random() < pA; y += Math.random() < pB; }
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
    for (const x of next) this.simFull(tr, x);
    tr.rounds.push(next);
    return true;
  },
  // res: {my, op, pk:[my,op]|null}, mins: {idx: 초}, used: [출전 명단 = 엔트리 10명]
  record(tr, res, mins, used, half, goals, pst, oppMins) {
    const m = this.userMatch(tr);
    const meA = m.a === tr.team;
    const oppCode = meA ? m.b : m.a;
    if (oppMins) { const played = {}; for (const idx in oppMins) { const t = oppMins[idx] || 0; if (t > 0.5) played[idx] = t >= half * 2 * 0.75 ? 'full' : 'part'; } this.tire(tr, oppCode, played); }
    (pst || []).forEach((P, ti) => { for (const idx in P || {}) for (const k of ['tk', 'itc', 'kp']) this.addStat(tr, ti === 0 ? tr.team : oppCode, +idx, k, P[idx][k] || 0); });
    for (const g of goals || []) {
      if (g.own) continue;
      const code = g.team === 0 ? tr.team : oppCode;
      this.addStat(tr, code, g.scorerIdx, 'g');
      if (g.assistIdx != null && g.assistIdx >= 0) this.addStat(tr, code, g.assistIdx, 'a');
    }
    m.sa = meA ? res.my : res.op; m.sb = meA ? res.op : res.my;
    if (res.pk) { m.pa = meA ? res.pk[0] : res.pk[1]; m.pb = meA ? res.pk[1] : res.pk[0]; }
    const won = res.pk ? res.pk[0] > res.pk[1] : res.my > res.op;
    m.w = won ? tr.team : (meA ? m.b : m.a);
    for (const x of tr.rounds[tr.round]) {
      if (x === m) continue;
      this.simFull(tr, x);
    }
    // 피로(약하게): 풀타임 -12, 일부 출전 -6, 미출전·휴식 +15, 골키퍼 -3
    const full = half * 2;
    for (const idx of tr.entry) {
      const t = mins[idx] || 0, info = playerInfo(tr.team, idx);
      let d;
      if (t <= 0.5) d = 15;
      else if (info.isGK) d = -3;
      else d = t >= full * 0.75 ? -12 : -6;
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
