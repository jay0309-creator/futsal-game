// 경기 엔진 — 물리·AI·규칙
'use strict';
const PITCH = { L: 44, W: 22, CY: 11, GY0: 9.5, GY1: 12.5, GH: 2 };
const FR = 5.8; // 땅볼 감속 (m/s²)
const SHOT_FULL = 1 / 1.2; // (승부차기 외에는 안 씀)
const PASS_MUL = 1.44; // 패스 공 속도 배율 (처음 대비 1.2×1.2)
const SHOT_MUL = 1.4; // 슛 공 속도 배율
const GK_ADJ = 0.185; // 5:5 개편: 경기당 3~4골 목표로 키퍼 보정 (넓게 쓰기·빈 공간 침투 넣으면서 0.14 → 0.185, 경기당 골 유지)
const NO_REST = Object.freeze([]); // 잔류 수비 없음 (공용 빈 배열)
const ONE_BASE = 0.32; // 1:1이면 특성 없어도 키퍼 선방 확률을 이만큼 깎음
const AUTO_TK_DEF = 80; // 이 수비 능력치 이상이면 직접 조작 중에도 자동 태클
const USER_PASS_ERR = 0.7; // 직접 플레이 내 패스 방향 오차 배율
const SAVE_NEAR = 0.2, SAVE_MID = -0.03; // 거리별 키퍼 선방 보정 (10m 안 / 밖)
const AI_ONE_SAVE = 0.09; // 컴퓨터(상대 팀) 1:1 슛은 키퍼 선방 확률 +9% → 득점률 약 5%p 낮게

const FORMATIONS = {
  '2-2': { label: '박스', slots: [[.18, .46, .27], [.18, .46, .73], [.48, .8, .27], [.48, .8, .73]] },
  '1-2-1': { label: '다이아몬드', slots: [[.16, .42, .5], [.32, .62, .2], [.32, .62, .8], [.5, .84, .5]] },
  '3-1': { label: '수비', slots: [[.16, .4, .2], [.14, .38, .5], [.16, .4, .8], [.46, .8, .5]] },
  '2-1-1': { label: 'Y자', slots: [[.16, .42, .28], [.16, .42, .72], [.32, .6, .5], [.5, .84, .5]] },
  '1-1-2': { label: '공격', slots: [[.16, .42, .5], [.3, .58, .5], [.48, .82, .28], [.48, .82, .72]] },
};
const STYLES = {
  '점유형': { desc: '짧은 패스로 공을 오래 가지며 빈틈을 만들고, 기회가 나면 슛.', key: 'pas', line: 0, width: 1, press: 1, pressDist: 7, fwd: .25, safe: .25, shoot: -.06, drib: .7, lob: .5, wing: 0, tempo: 1.1, mv: { sup: .85, run: .95, third: .55, ovl: .4, wide: 1, chk: 1.2, lay: .4, trans: 'wide' } },
  '역습형': { desc: '내려서 기다리다 공을 뺏으면 빠르게 앞으로.', key: 'spd', line: -.05, width: .95, press: 1, pressDist: 6, fwd: .5, safe: .1, shoot: .05, drib: 1, lob: 1.1, wing: 0, tempo: .8, counter: 1, mv: { sup: 1.1, run: 1.1, third: .3, ovl: .25, wide: 0, chk: .6, lay: .3, trans: 'run', retreat: 1 } },
  '전방압박': { desc: '2~3명이 높은 곳에서 공 가진 상대를 바로 압박.', key: 'sta', line: .06, width: 1, press: 2, pressDist: 9, fwd: .4, safe: .15, shoot: 0, drib: 1, lob: 1, wing: 0, tempo: .9, mv: { sup: 1, run: 1.1, third: .4, ovl: .4, wide: .5, chk: 1, lay: .4, trans: 'run', gegen: 1 } },
  '측면공격': { desc: '좌우로 넓게 벌려 측면 돌파와 크로스로 공격.', key: 'drb', line: .02, width: 1.2, press: 1, pressDist: 7, fwd: .35, safe: .15, shoot: 0, drib: 1.1, lob: 1.1, wing: .25, tempo: 1, mv: { sup: 1, run: 1, third: .3, ovl: 1, wide: 1, chk: .8, lay: .3, trans: 'mid' } },
  '밀집수비': { desc: '라인을 내리고 좁게 서서 골문 앞을 단단히.', key: 'def', line: -.2, width: .78, press: 1, pressDist: 4, fwd: .4, safe: .15, shoot: -.02, drib: 1, lob: 1.2, wing: 0, tempo: .9, mv: { sup: 1, run: 1.1, third: .25, ovl: .2, wide: 0, chk: .6, lay: .3, trans: 'run', retreat: 1 } },
  '피보 플레이': { desc: '최전방 피보에게 공을 붙이고 2선이 달려듦.', key: 'sho', line: 0, width: 1, press: 1, pressDist: 7, fwd: .4, safe: .12, shoot: -.06, drib: .9, lob: 1, wing: 0, tempo: .9, pivot: .25, mv: { sup: 1, run: .8, third: .4, ovl: .3, wide: .5, chk: .8, lay: 1, trans: 'mid' } },
  '하프 압박': { desc: '하프라인 근처에서 2명이 압박, 뒤는 단단히.', key: 'def', line: -.04, width: .9, press: 2, pressDist: 8, pressZone: 26, fwd: .35, safe: .15, shoot: 0, drib: 1, lob: 1, wing: 0, tempo: .9, mv: { sup: 1, run: 1, third: .35, ovl: .4, wide: .5, chk: .9, lay: .4, trans: 'mid' } },
  '빠른 원터치': { desc: '짧고 빠른 패스로 템포를 끌어올림.', key: 'pas', line: .05, width: 1, press: 1, pressDist: 7, fwd: .35, safe: .15, shoot: .02, drib: .6, lob: .6, wing: 0, tempo: .8, mv: { sup: .8, run: 1.1, third: .6, ovl: .4, wide: .5, chk: 1.2, lay: .4, trans: 'mid' } },
};
// mv = 공 없는 동료 움직임 성향
//   sup 지원 거리 배율 · run 침투 빈도 · third 서드맨 런 확률 · ovl 오버/언더래핑 · wide 반대편 측면 폭(0~1)
//   chk 체크 무브 · lay 피보가 공 잡으면 주변으로 달려드는 정도 · trans 공 뺏은 직후(run 질주 / wide 벌리기 / mid)
//   gegen 공 뺏기면 3초 역압박 · retreat 공 뺏기면 빠른 복귀
const ORDERS = { attack: '전원 공격', keep: '볼 돌리기', press: '전방 압박', drop: '라인 내리기' };
// 세부 지시 (AI가 공 가졌을 때): 패스 거리 · 슛 빈도
const PASS_LEN = { short: '짧게', mid: '중간', long: '길게' };
// 포메이션 간격: 스타일의 폭·라인 위에 곱함 (좌우 = 가로 폭, 앞뒤 = 줄 사이 거리)
const SPACE_W = { narrow: '좁게', mid: '보통', wide: '넓게' };
const SPACE_D = { tight: '촘촘', mid: '보통', long: '길게' };
const SPACE_K = { narrow: 0.78, wide: 1.22, tight: 0.75, long: 1.3, mid: 1 };
const FORM_C = {};
function formCenter(f) { // 포메이션 자리들의 앞뒤 중심 (간격을 늘리고 줄일 기준점)
  if (!FORM_C[f]) { const S = FORMATIONS[f].slots; FORM_C[f] = [0, 1].map((i) => S.reduce((a, s) => a + s[i], 0) / S.length); }
  return FORM_C[f];
}
const SHOT_FREQ = { low: '아껴서', mid: '보통', high: '많이' };
// 난이도 7단계: 상대가 강해지는 건 주로 반응·판단(react)과 압박·태클(tackleRate, pressN/pressD)
const LEVELS = [null,
  { react: .58, passErr: 1.35, tackleRate: 0.78, pressN: 0, pressD: -2, speedMul: .96, shoot: .06, gk: -.08, tk: -0.04, sprD: 5, iq: .3 },
  { react: .47, passErr: 1.2, tackleRate: 1.23, pressN: 0, pressD: -1, speedMul: .98, shoot: .03, gk: -.04, tk: 0.02, sprD: 4, iq: .45 },
  { react: .38, passErr: 1.08, tackleRate: 1.76, pressN: 0, pressD: 0, speedMul: .99, shoot: .01, gk: -.01, tk: 0.08, sprD: 3, iq: .6 },
  { react: .31, passErr: 1.0, tackleRate: 2.34, pressN: 0, pressD: 1, speedMul: 1, shoot: 0, gk: 0, tk: 0.12, sprD: 2, iq: .75 },
  { react: .25, passErr: .93, tackleRate: 3.06, pressN: 1, pressD: 2, speedMul: 1.01, shoot: -.02, gk: .02, tk: 0.16, sprD: 1.5, iq: .85 },
  { react: .2, passErr: .86, tackleRate: 3.77, pressN: 1, pressD: 3, speedMul: 1.02, shoot: -.03, gk: .04, tk: 0.2, sprD: 1, iq: .93 },
  { react: .16, passErr: .8, tackleRate: 4.42, pressN: 1, pressD: 4, speedMul: 1.03, shoot: -.04, gk: .06, tk: 0.24, sprD: 0.6, iq: 1 },
];
const MAX_LV = 7;
// 직접 플레이 때 내 팀 AI 동료 수준 (난이도와 무관하게 고정)
const MATE_LV = { react: .32, passErr: 1.0, tackleRate: 1.5, pressN: 0, pressD: 0, speedMul: 1, shoot: 0, gk: 0, tk: 0, sprD: 3, iq: .9 };

// 풋살 박스: 골대 기둥 중심 반지름 6m 사분원 + 직선. f = 자기 골라인에서 거리
function inBoxF(f, y) {
  if (f < -0.5) return false;
  if (y >= PITCH.GY0 && y <= PITCH.GY1) return f <= 6;
  const py = y < PITCH.GY0 ? PITCH.GY0 : PITCH.GY1;
  return Math.hypot(Math.max(0, f), y - py) <= 6;
}
// 포메이션 자리 k의 역할 (자리 앞뒤 중간값 기준)
function slotRole(formation, k) {
  const s = FORMATIONS[formation].slots[k], m = (s[0] + s[1]) / 2;
  return m < 0.35 ? 'DF' : m < 0.55 ? 'MF' : 'FW';
}
// 자동 배치: 뒤 자리부터 DF→MF→FW, 같은 포지션이면 수비 능력치 높은 순. 반환 = 자리별 선수(info)
function autoSlots(formation, infos) {
  const F = FORMATIONS[formation].slots;
  const order = F.map((_, k) => k).sort((a, b) => F[a][0] - F[b][0] || F[a][1] - F[b][1]);
  const field = infos.filter((p) => !p.isGK).sort((a, b) => (POS_RANK[a.pos] - POS_RANK[b.pos]) || (b.stats.def - a.stats.def));
  const res = new Array(F.length).fill(null);
  field.forEach((p, k) => { if (k < order.length) res[order[k]] = p; });
  return res;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
  const t = U.clamp(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1);
  return { d: Math.hypot(px - ax - dx * t, py - ay - dy * t), t };
}

// 레전드 전용 특성 → 경기 안에서는 기존 특성 두 개를 합친 효과로 풀어 씀
function legTraits(info) {
  const tr = new Set(info.traits);
  if (info.fk) tr.add('세트피스 키커'); // 칠라베르트: 골문 20m 안 프리킥 직접
  for (const t of info.traits) {
    const add = (info.isGK && LEG_TR_GK[t]) || LEG_TR[t];
    if (add) add.forEach((x) => tr.add(x));
  }
  return tr;
}
class Match {
  constructor(cfg) {
    this.cfg = cfg;
    this.mode = cfg.mode;
    this.level = cfg.level; this.practice = !!cfg.practice;
    this.halfLen = cfg.halfLen || 120;
    this.auto = cfg.mode === 'manager';
    this.ev = [];
    this.input = { mx: 0, my: 0, sprint: false, pass: false, shoot: false };
    this.prevIn = { pass: false, shoot: false };
    this.chg = null; this.queued = null;
    this.time = 0; this.half = 1; this.clock = this.halfLen;
    this.score = [0, 0]; this.goals = []; this.trailed = [false, false];
    this.stats = { shots: [0, 0], onT: [0, 0], poss: [0, 0], passes: [0, 0], passOk: [0, 0], tackles: [0, 0], itc: [0, 0], kp: [0, 0] };
    this.teams = cfg.teams.map((tc, i) => this.mkTeam(tc, i));
    this.ps = this.all();
    this.ball = { x: 22, y: 11, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null, passer: null, target: null, shot: null, gap: .4, ph: 0, roll: 0, tested: new Set(), kt: 0 };
    this.ctrl = null; this.lastSwitch = -9; this.amT = 3;
    this.first = Math.random() < .5 ? 0 : 1;
    this.phase = 'restart'; this.rs = null; this.paused = false;
    this.kickoff(this.first);
  }

  // ───── 구성 ─────
  mkTeam(tc, i) {
    const T = TEAMS[tc.code];
    const t = {
      i, code: tc.code, name: T.name, flag: T.flag, kit: tc.kit, gkKit: tc.gkKit, kitPat: T.pattern && tc.kit === T.kit ? T.pattern : null, dir: i === 0 ? 1 : -1,
      formation: tc.formation, style: tc.style, cond: tc.cond || {}, stam: {}, mins: {}, bench: tc.bench.slice(),
      subs: [], order: null, orderT: 0, orderCd: 0, fouls: 0, passLen: PASS_LEN[tc.passLen] ? tc.passLen : 'mid', shotFreq: SHOT_FREQ[tc.shotFreq] ? tc.shotFreq : 'mid', spW: SPACE_W[tc.spW] ? tc.spW : 'mid', spD: SPACE_D[tc.spD] ? tc.spD : 'mid', players: [], ph: 'loose', pressers: [], chaser: null, supporter: null,
    };
    t.players = tc.lineup.map((idx) => this.mkPlayer(t, idx));
    // slotted: 선발 명단의 필드 선수 순서 = 포메이션 자리 순서 (사용자가 직접 배치)
    if (tc.slotted) t.players.filter((p) => !p.isGK).forEach((p, k) => { p.slot = k; });
    else this.assignSlots(t);
    return t;
  }
  mkPlayer(t, idx) {
    const info = playerInfo(t.code, idx);
    const s = info.isGK
      ? { spd: info.fk ? 64 : 58, drb: 45, pas: info.stats.kick, sho: info.fk ? info.stats.kick : 35, def: 55, sta: 75, rea: info.stats.rea, gpos: info.stats.gpos, kick: info.stats.kick } // 프리킥 차는 골키퍼는 슛 = 킥
      : Object.assign({ rea: 0, gpos: 0, kick: 0 }, info.stats);
    const base = t.cond[idx] != null ? t.cond[idx] : 100;
    const st = t.stam[idx] != null ? t.stam[idx] : base;
    if (t.mins[idx] == null) t.mins[idx] = 0;
    return {
      t, idx, info, s, isGK: info.isGK, tr: legTraits(info), name: info.name, legend: !!info.legend,
      x: 22, y: 11, vx: 0, vy: 0, face: t.dir > 0 ? 0 : Math.PI, aimFace: null, mx: 0, my: 0, spr: false, sprinting: false,
      stam: st, gauge: 1, glock: false, state: 'ok', st: 0, kcd: 0, ctl: 0, aiT: Math.random() * .3, decT: 0,
      tx: 22, ty: 11, run: Math.random() * 6, runT: 0, slot: 0, hands: false, dive: null, react: 0, diving: false,
      assist: null, carryT: 0, slide: 0,
    };
  }
  assignSlots(t) {
    const F = FORMATIONS[t.formation].slots;
    const field = t.players.filter((p) => !p.isGK);
    const res = autoSlots(t.formation, field.map((p) => p.info));
    field.forEach((p, k) => { const s = res.indexOf(p.info); p.slot = s >= 0 ? s : k % F.length; });
  }
  // 골 리플레이용 기록: 30프레임/초로 최근 3초
  record() {
    this.recT = (this.recT || 0) + 1;
    if (this.recT % 2) return;
    const h = this.hist || (this.hist = []);
    const b = this.ball;
    h.push({
      ps: this.ps.map((p) => ({ ref: p, x: p.x, y: p.y, face: p.face, run: p.run, state: p.state, vx: p.vx, vy: p.vy, slide: p.slide, dive: p.dive ? { t: p.dive.t, side: p.dive.side } : null })),
      b: { x: b.x, y: b.y, z: b.z, roll: b.roll },
    });
    if (h.length > 90) h.shift();
  }
  all() { return this.teams[0].players.concat(this.teams[1].players); }
  pst(p) { const t = p.t; t.pst = t.pst || {}; return t.pst[p.idx] || (t.pst[p.idx] = { g: 0, a: 0, sh: 0, ot: 0, ps: 0, pok: 0, tk: 0, tkf: 0, rec: 0, sv: 0 }); }
  other(t) { return this.teams[1 - t.i]; }
  gk(t) { return t.players.find((p) => p.isGK); }
  fx(t, x) { return t.dir > 0 ? x : PITCH.L - x; }
  wx(t, f) { return t.dir > 0 ? f : PITCH.L - f; }
  lvOf(t) { return (t.i === 1 || this.auto) ? LEVELS[U.clamp(this.level, 1, MAX_LV)] : MATE_LV; }
  losing(t) { return this.score[t.i] < this.score[1 - t.i]; }
  // 해결사: 후반 마지막 45초에 지거나 비기고 있을 때
  clutch(t) { return this.half === 2 && this.clock <= 45 && this.score[t.i] <= this.score[1 - t.i]; }
  stat(p, k) {
    if (p._clutch == null) p._clutch = p.tr.has('해결사') || p.tr.has('승부사') || p.tr.has('전설의 승부사');
    if (!p._clutch) return p.s[k];
    let v = p.s[k];
    // 전설의 승부사: 후반에 비기거나 지고 있으면 슛·패스·드리블 +5
    if ((k === 'sho' || k === 'drb' || k === 'pas') && p.tr.has('전설의 승부사') && this.half === 2 && this.score[p.t.i] <= this.score[1 - p.t.i]) v += 5;
    if ((k === 'sho' || k === 'drb' || k === 'pas') && p.tr.has('해결사') && this.clutch(p.t)) v += 6;
    if (k !== 'sta' && p.tr.has('승부사') && this.half === 2 && this.losing(p.t)) v += 3;
    return v;
  }
  // 공 가지고 방향 바꾸는 민첩성: 드리블 능력치 구간별 (몸 돌리는 속도 rad/s, 가속 배율)
  dribAgil(p) {
    const d = this.stat(p, 'drb');
    let turn, acc;
    if (d >= 88) { turn = 15; acc = 1.45; } else if (d >= 80) { turn = 13; acc = 1.3; } else if (d >= 70) { turn = 11; acc = 1.15; } else { turn = 9; acc = 1; }
    if (p.tr.has('드리블 마술사')) turn += 1;
    return { turn, acc };
  }
  // ───── 능력치 → 몸놀림 (평균 선수 ≈ 예전 값, 잘할수록 빠름) ─────
  // 출발 가속: 속도 능력치 (60 → 0.87배, 76 → 1배, 90 → 1.11배)
  accMul(p) { return p.isGK ? 1 : U.clamp(1 + (this.stat(p, 'spd') - 76) * 0.008, 0.82, 1.16); }
  // 급하게 방향 꺾을 때 가속: 드리블(민첩) 능력치 (60 → 0.89배, 90 → 1.22배)
  cutMul(p) { return p.isGK ? 1 : U.clamp(1 + (this.stat(p, 'drb') - 70) * 0.011, 0.85, 1.25); }
  // 공 없이 몸 돌리는 속도(rad/s): 드리블(민첩) 능력치 (60 → 10, 80 → 12, 90 → 13)
  turnRate(p) { return p.isGK ? 12 : U.clamp(10 + (this.stat(p, 'drb') - 60) * 0.1, 9.5, 14); }
  // 공 받고 다음 동작까지 걸리는 시간: 드리블(볼 컨트롤) 능력치 (60 → 0.21초, 70 → 0.18초, 80 → 0.15초, 90 → 0.12초), 원터치 특성은 0초
  // (한 박자 늦게 나가는 느낌이 들어 0.24~0.12초 → 0.21~0.12초로 좁힘)
  firstTouch(p) { return p.tr.has('원터치') ? 0 : p.isGK ? 0.15 : U.clamp(0.21 - (this.stat(p, 'drb') - 60) * 0.003, 0.08, 0.21); }
  // 패스 공 속도: 패스 능력치 (60 → 0.88배, 80 → 1배, 90 → 1.06배)
  passVel(p) { return U.clamp(0.84 + (this.stat(p, 'pas') - 60) * 0.008, 0.82, 1.12); } // 패스 70 → 0.92, 90 → 1.08
  // 공 몰 때 최고 속도: 드리블 능력치 (60 → 0.88배, 78 → 0.92배, 90 → 0.95배)
  carryMul(p) { return U.clamp(0.88 + (this.stat(p, 'drb') - 60) * 0.0024, 0.87, 0.96); }
  // 달리기 게이지 닳는 속도: 체력(피지컬) 능력치 (60 → 1.14배, 76 → 1배, 90 → 0.87배)
  sprDrain(p) { return U.clamp(1 + (76 - this.stat(p, 'sta')) * 0.009, 0.82, 1.2); }
  maxSpd(p, sprinting) {
    let v = p.isGK ? 4.6 : 4.6 + (p.s.spd - 60) * 0.045;
    v *= this.lvOf(p.t).speedMul;
    if (p.stam < 50) v *= 0.9;
    if (sprinting) v *= 1.33 * (p.tr.has('스피드스타') ? 1.03 : 1);
    if (this.ball.owner === p) v *= p.isGK ? 0.92 : this.carryMul(p);
    if (this.practice && p.t.i === 1) v *= 0.7;
    if (p.tr.has('측면 돌파') && this.ball.owner === p && (p.y < 4 || p.y > 18)) v *= 1.03;
    if (p.isGK && p.diving) v = (5.2 + p.s.rea / 100 * 1.4) * (this.ball.shot ? SHOT_MUL : 1);
    return v;
  }
  timeLabel() { return (this.half === 1 ? '전반 ' : '후반 ') + U.fmtTime(Math.min(this.halfLen, Math.max(0, this.halfLen - this.clock))); }
  sfx(name, v) { this.ev.push({ type: 'sfx', name, v }); }

  // ───── 메인 루프 ─────
  step(dt) {
    if (this.paused || !(this.phase === 'play' || this.phase === 'restart')) return;
    this.time += dt;
    this.record();
    if (!(this.phase === 'restart' && this.rs && this.rs.type === 'kickoff') && !this.practice) this.clock -= dt;
    const b = this.ball;
    if (b.owner) this.stats.poss[b.owner.t.i] += dt;
    for (const t of this.teams) {
      if (t.orderT > 0) { t.orderT -= dt; if (t.orderT <= 0) t.order = null; }
      if (t.orderCd > 0) t.orderCd -= dt;
      t.captain = t.players.some((p) => p.tr.has('캡틴'));
      for (const p of t.players) t.mins[p.idx] += dt;
      for (const idx of t.bench) {
        if (t.stam[idx] != null) {
          const base = t.cond[idx] != null ? t.cond[idx] : 100;
          t.stam[idx] = Math.min(base, t.stam[idx] + 0.25 * dt);
        }
      }
    }
    this.aiManager(dt);
    this.computeRoles();
    this.userControl(dt);
    this.aiUpdate(dt);
    this.movePlayers(dt);
    this.updateBall(dt);
    if (this.phase === 'restart') this.updateRestart(dt);
    if (this.clock <= 0 && (this.phase === 'play' || this.phase === 'restart')) {
      if (this.phase === 'restart' || !b.shot || this.clock < -1.5) this.endHalf();
    }
  }

  computeRoles() {
    const b = this.ball;
    for (const t of this.teams) {
      let ph;
      if (b.owner) ph = b.owner.t === t ? 'att' : 'def';
      else if (b.target) ph = b.target.t === t ? 'att' : 'def';
      else ph = 'loose';
      t.ph = ph;
      // 공을 뺏은/뺏긴 순간 기록 (전환 움직임) + 이번 공격에서 '똑똑한 움직임'을 쓸 선수 정하기 (난이도 비례)
      if (ph === 'att' && t.lastPh !== 'att') {
        t.gainT = this.time;
        const iq = this.lvOf(t).iq;
        for (const p of t.players) { p.smart = Math.random() < iq; p.anc = p.slot; p.runT = 0; p.runK = null; }
      } else if (ph === 'def' && t.lastPh === 'att') t.loseT = this.time;
      if (ph !== 'loose') t.lastPh = ph;
      if (ph === 'def') for (const p of t.players) p.anc = p.slot;
      const [px, py] = this.predBall(0.35);
      let best = null, bt = 1e9;
      for (const p of t.players) {
        if (p.isGK || p.state !== 'ok') continue;
        const d = U.dist(p.x, p.y, px, py) / this.maxSpd(p, true);
        if (d < bt) { bt = d; best = p; }
      }
      t.chaser = best;
      t.pressers = []; t.cover = null;
      if (ph === 'def' && b.owner && !b.owner.hands) {
        const S = STYLES[t.style];
        let n = S.press, pd = S.pressDist;
        if (S.pressZone && this.fx(t, b.x) > S.pressZone) n = 1;
        if (t.style === '전방압박' && this.fx(t, b.x) > 28) n = 3;
        const lvP = this.lvOf(t); n += lvP.pressN || 0; pd += lvP.pressD || 0;
        if (S.mv.gegen && this.time - (t.loseT || -9) < 3) { n = Math.max(n, 2); pd = Math.max(pd, 9); } // 뺏기자마자 역압박
        if (t.order === 'press') { n = 3; pd = 12; } else if (t.order === 'drop') { n = 1; pd = 3; }
        // 직접 플레이: 내가 조작하는 선수와 별개로 AI 동료도 압박·자동 태클 (감독 모드처럼)
        const cand = t.players.filter((p) => !p.isGK && p.state === 'ok' && !(t.i === 0 && !this.auto && p === this.ctrl))
          .sort((a, c) => U.dist(a.x, a.y, b.x, b.y) - U.dist(c.x, c.y, b.x, b.y));
        cand.forEach((p, k) => { if (k === 0 || (k < n && U.dist(p.x, p.y, b.x, b.y) < pd)) t.pressers.push(p); });
        t.cover = t.pressers.length < 3 ? (cand.find((p) => !t.pressers.includes(p)) || null) : null;
      }
      t.interceptor = null;
      if (ph === 'def' && !b.owner && b.target) {
        let bd = 1e9;
        for (const p of t.players) {
          if (p.isGK || p.state !== 'ok') continue;
          const d = U.dist(p.x, p.y, b.target.x, b.target.y);
          if (d < bd) { bd = d; t.interceptor = p; }
        }
      }
      this.attRoles(t);
    }
  }
  // ───── 공격 때 역할: 잔류 수비 · 지원 · 최전방 · 반대편 ─────
  // 잔류 수비 인원: 전원 공격 0명 · 기본 1명 · 라인 내리기 2명
  restN(t) { return t.order === 'attack' ? 0 : t.order === 'drop' ? 2 : 1; }
  attRoles(t) {
    const b = this.ball;
    const ph = t.ph === 'loose' ? t.lastPh : t.ph;
    const car = ph !== 'att' ? null : b.owner && b.owner.t === t ? b.owner : (!b.owner && b.target && b.target.t === t ? b.target : null);
    // 역할은 공 가진 선수·공수 상태가 바뀔 때나 0.15초마다만 다시 계산 (매 프레임 새로 계산하면 휴대폰에서 메모리 정리가 잦아져 끊김)
    if (t.rest && car === t.car && ph === t.rolePh && this.time < (t.roleT || 0)) return;
    t.rolePh = ph; t.roleT = this.time + 0.15;
    t.supporter = null; t.rest = NO_REST; t.spear = null; t.weak = null; t.car = null; t.top = null;
    if (ph !== 'att') return;
    this.assignAnchors(t);
    t.car = car;
    if (!car) return;
    const others = t.players.filter((p) => !p.isGK && p !== car && p.state === 'ok');
    const F = FORMATIONS[t.formation].slots, af = (p) => F[p.anc] ? F[p.anc][0] + F[p.anc][1] : 1;
    // 가장 앞 자리 선수 (공 가진 선수 포함): 피보가 공 잡았는지 판단용
    t.top = t.players.filter((p) => !p.isGK).sort((a, c) => af(c) - af(a) || this.fx(t, c.x) - this.fx(t, a.x))[0] || null;
    // 잔류 수비: 자리(앵커)가 가장 뒤인 선수부터, 침투 중인 선수는 제외
    const back = others.filter((p) => !(p.runT > 0)).sort((a, c) => af(a) - af(c) || this.fx(t, a.x) - this.fx(t, c.x));
    t.rest = back.slice(0, Math.min(this.restN(t), Math.max(0, others.length - 1)));
    const free = others.filter((p) => !t.rest.includes(p));
    // 최전방(피보/스트라이커): 가장 앞 자리
    t.spear = free.slice().sort((a, c) => af(c) - af(a) || this.fx(t, c.x) - this.fx(t, a.x))[0] || null;
    // 지원: 공에서 가장 가까운 선수 (최전방·침투 중인 선수는 되도록 빼고)
    let bd = 1e9;
    for (const p of free) {
      if (p.runT > 0.4) continue;
      const d = U.dist(p.x, p.y, car.x, car.y) + (p === t.spear && free.length > 1 ? 6 : 0);
      if (d < bd) { bd = d; t.supporter = p; }
    }
    if (!t.supporter && t.rest.length) t.supporter = t.rest[0];
    const rem = free.filter((p) => p !== t.supporter && p !== t.spear);
    if (rem.length) t.weak = rem.sort((a, c) => Math.abs(c.y - b.y) - Math.abs(a.y - b.y))[0];
  }
  // 공격 중엔 선수 자리를 '가까운 사람이 맡는' 방식으로 잠깐씩 바꿈 (로테이션·빈자리 메우기). 수비로 바뀌면 원래 자리로
  assignAnchors(t) {
    if ((t.ancT || 0) > this.time) return;
    t.ancT = this.time + 0.25;
    const ps = t.players.filter((p) => !p.isGK && p.state === 'ok'), n = FORMATIONS[t.formation].slots.length;
    if (ps.length < 2) return;
    const A = []; for (let k = 0; k < n; k++) A.push(this.slotPos(t, k));
    const car = this.ball.owner && this.ball.owner.t === t ? this.ball.owner : null;
    let best = null, bc = 1e9;
    const use = new Array(n).fill(false), cur = [];
    const rec = (i, cost) => {
      if (cost >= bc) return;
      if (i === ps.length) { bc = cost; best = cur.slice(); return; }
      const p = ps[i];
      for (let k = 0; k < n; k++) {
        if (use[k]) continue;
        let c = U.dist(p.x, p.y, A[k][0], A[k][1]) * (p === car ? 2 : 1) + (k !== p.anc ? 2.5 : 0) + (k !== p.slot ? 0.6 : 0);
        use[k] = true; cur.push(k); rec(i + 1, cost + c); cur.pop(); use[k] = false;
      }
    };
    rec(0, 0);
    if (best) ps.forEach((p, i) => { p.anc = best[i]; });
  }
  predBall(k) {
    const b = this.ball;
    if (b.owner) return [b.x, b.y];
    const sp = Math.hypot(b.vx, b.vy);
    const tt = Math.min(k, sp / FR);
    return [b.x + b.vx * tt, b.y + b.vy * tt];
  }

  // ───── 사용자 조작 ─────
  setCtrl(p, allowGK) { if (!p || (p.isGK && !allowGK)) return; if (this.ctrl && this.ctrl !== p) { this.ctrl.mx = 0; this.ctrl.my = 0; this.ctrl.spr = false; } if (this.ctrl !== p) { p.runT = 0; p.runK = null; } this.ctrl = p; this.lastSwitch = this.time; }
  nearestMine(excl) {
    const b = this.ball; let best = null, bd = 1e9;
    for (const p of this.teams[0].players) {
      if (p.isGK || p === excl) continue;
      const d = U.dist(p.x, p.y, b.x, b.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  switchCtrl() { const p = this.nearestMine(this.ctrl); if (p) this.setCtrl(p); }
  pickCtrl() {
    const b = this.ball;
    if (b.owner && b.owner.t.i === 0) this.setCtrl(b.owner, true);
    else this.setCtrl(this.nearestMine(null));
  }
  setAuto(on) {
    this.auto = on; this.chg = null; this.queued = null;
    for (const p of this.teams[0].players) { p.mx = 0; p.my = 0; p.spr = false; p.aiT = 0; p.decT = Math.min(p.decT, .3); }
    if (!on) this.pickCtrl();
  }
  userControl(dt) {
    const inp = this.input, pv = this.prevIn;
    const passDown = inp.pass && !pv.pass, passUp = !inp.pass && pv.pass;
    const shootDown = inp.shoot && !pv.shoot, shootUp = !inp.shoot && pv.shoot;
    pv.pass = inp.pass; pv.shoot = inp.shoot;
    if (this.auto) { this.chg = null; return; }
    const b = this.ball;
    let c = this.ctrl;
    if (!c || !this.teams[0].players.includes(c) || (c.isGK && b.owner !== c)) { this.pickCtrl(); c = this.ctrl; }
    if (!c) return;
    const gkBall = c.isGK && b.owner === c;
    // 골키퍼가 손으로 4초 넘게 들고 있으면 공을 내려놓음 → 상대가 뺏으러 옴
    if (gkBall) {
      c.holdT = (c.holdT || 0) + dt;
      if (c.hands && c.holdT > 4) {
        c.hands = false;
        if (this.phase === 'restart') { this.phase = 'play'; this.rs = null; }
        this.ev.push({ type: 'gkdrop' });
      }
    }
    const m = Math.hypot(inp.mx, inp.my);
    const taker = this.phase === 'restart' && this.rs && this.rs.taker === c;
    const incoming = !b.owner && b.target === c;
    if (taker) {
      if (this.rs.ready && m > 0.3) c.aimFace = Math.atan2(inp.my, inp.mx);
    } else if (gkBall && c.hands) {
      c.mx = 0; c.my = 0; c.spr = false;
      if (m > 0.3) c.aimFace = Math.atan2(inp.my, inp.mx);
    } else if (incoming) {
      this.recvMove(c); c.aimFace = null;
    } else {
      c.mx = inp.mx; c.my = inp.my; c.spr = inp.sprint; c.aimFace = null;
    }
    if (this.chg) this.chg.t += dt;
    const mine = b.owner === c;
    // 원터치: 공이 오는 중에 미리 누르면 받는 순간 바로 패스·슛
    if (passDown) {
      if (mine && c.ctl <= 0 && !(taker && !this.rs.ready)) this.userKick(c, 'pass', 0);
      else if (incoming) { this.queued = { k: 'pass', pw: 0, t: 0.8, one: true }; this.chg = null; }
      else if (mine || taker) this.queued = { k: 'pass', pw: 0, t: 0.8 };
      else if (!(this.phase === 'restart' && this.rs && this.rs.t === c.t)) this.switchCtrl();
    }
    if (shootDown) {
      if (gkBall) { if (c.ctl <= 0 && !(taker && !this.rs.ready)) this.userKick(c, 'long', 0); else this.queued = { k: 'long', pw: 0, t: 0.8 }; }
      else if (mine && c.ctl <= 0 && !(taker && !this.rs.ready)) this.userKick(c, 'shoot', 0);
      else if (incoming) { this.queued = { k: 'shoot', pw: 0, t: 0.8, one: true }; this.chg = null; }
      else if (mine || taker || (!b.owner && U.dist(c.x, c.y, b.x, b.y) < 3)) this.queued = { k: 'shoot', pw: 0, t: 0.8 };
      else if (b.owner && b.owner.t !== c.t) this.tackle(c);
    }
    // 수비 능력치 높은 선수는 태클 키 없이도 공 가진 상대 앞에 붙으면 알아서 뺏으려 함
    if (b.owner && b.owner.t !== c.t && !b.owner.hands && !c.isGK && c.state === 'ok' && c.kcd <= 0 && this.phase === 'play') {
      const df = this.stat(c, 'def');
      if (df >= AUTO_TK_DEF && U.dist(c.x, c.y, b.x, b.y) <= this.tackleRange(c) && this.isFront(c, b.owner)) {
        const rate = 0.8 + (df - AUTO_TK_DEF) / 10 * 1.2; // 초당 시도 (수비 80 → 0.8회, 90 → 2.0회)
        if (Math.random() < rate * dt) this.tackle(c);
      }
    }
    if (this.chg && b.owner && b.owner.t !== c.t) this.chg = null;
    if (this.chg && shootUp && this.chg.k === 'shoot') {
      const k = 'shoot';
      const pw = U.clamp(this.chg.t / SHOT_FULL, 0.15, 1);
      const one = !!this.chg.one;
      this.chg = null;
      if (b.owner === c && (c.ctl <= 0 || one) && !(taker && !this.rs.ready)) this.userKick(c, k, pw);
      else this.queued = { k, pw, t: 0.8, one: one || incoming };
    }
    if (this.queued) {
      const q = this.queued;
      // 원터치 예약은 공이 이 선수에게 오는 동안 계속 유지
      if (!(q.one && incoming)) q.t -= dt;
      if (q.t <= 0 || (q.one && !incoming && b.owner !== c)) this.queued = null;
      else if (b.owner === c && (c.ctl <= 0 || q.one) && !(taker && !this.rs.ready)) { this.userKick(c, q.k, q.pw); this.queued = null; }
    }
    // 루즈볼: 공에서 훨씬 가까운 동료로 자동 전환
    if (!b.owner && !b.target && this.phase === 'play' && this.time - this.lastSwitch > 1.2) {
      const n = this.nearestMine(null);
      if (n && n !== c && U.dist(c.x, c.y, b.x, b.y) - U.dist(n.x, n.y, b.x, b.y) > 3) this.setCtrl(n);
    }
  }
  userAim(c) {
    const inp = this.input, m = Math.hypot(inp.mx, inp.my);
    if (this.phase === 'restart' && c.aimFace != null) return c.aimFace;
    return m > 0.3 ? Math.atan2(inp.my, inp.mx) : c.face;
  }
  userKick(c, k, pw) {
    const inp = this.input;
    const aim = this.userAim(c);
    if (k === 'pass' || k === 'long') {
      const mode = c.isGK ? (k === 'long' ? 'long' : 'short') : null;
      const tgt = this.pickPassTarget(c, aim, mode);
      if (tgt) {
        const o = this.other(c.t), d = U.dist(c.x, c.y, tgt.x, tgt.y);
        const lob = mode === 'long' ? (this.laneOpen(c, tgt, o) < 0.5 || d > 18) : mode === 'short' ? false : this.laneOpen(c, tgt, o) < 0.3 && d > 10;
        this.passTo(c, tgt, lob, USER_PASS_ERR);
        if (!tgt.isGK) this.setCtrl(tgt); else this.setCtrl(this.nearestMine(c));
        if (this.ctrl !== c) this.passMove(c, tgt); // 내가 패스한 선수도 AI로 패스 앤 고
      } else { this.passDir(c, aim, mode === 'long' ? 24 : 10, mode === 'long'); this.setCtrl(this.nearestMine(c)); }
    } else {
      let ty;
      const ins = this.aimInset(c);
      if (Math.abs(inp.my) > 0.35) ty = inp.my < 0 ? 9.5 + ins : 12.5 - ins;
      else { const g = this.gk(this.other(c.t)); ty = g && g.y > 11 ? 9.5 + ins : 12.5 - ins; }
      this.shoot(c, this.autoPower(c), ty, 1);
    }
  }
  // 누르면 바로: 방향(조이스틱/바라보는 쪽)과 패스 길·빈 공간을 함께 보고 가장 좋은 동료를 고름
  pickPassTarget(c, aim, mode) {
    const o = this.other(c.t), inp = this.input;
    const steer = Math.hypot(inp.mx, inp.my) > 0.3 ? 1.5 : 0.8;
    const wide = c.tr.has('킬패스') ? 0.9 : 1;
    let best = null, bs = 1e9;
    for (const m of c.t.players) {
      if (m === c) continue;
      const a = Math.abs(U.angDiff(Math.atan2(m.y - c.y, m.x - c.x), aim));
      const d = U.dist(c.x, c.y, m.x, m.y);
      let sc = a * steer * wide + (1 - this.laneOpen(c, m, o)) * 1.0 + (1 - U.clamp((this.nearestOpp(m, o) - 0.8) / 4, 0, 1)) * 0.4;
      if (mode === 'short') { if (d > 15) sc += (d - 15) / 5; }
      else if (mode === 'long') { if (d < 13) sc += (13 - d) / 5; }
      else if (d > 20) sc += (d - 20) / 10;
      if (d < 2.5) sc += 0.6;
      if (m.isGK) sc += 0.9;
      if (sc < bs) { bs = sc; best = m; }
    }
    return best;
  }
  // 공을 가진 동안 표시용: 지금 누르면 받을 동료
  previewPass() {
    const c = this.ctrl;
    if (!c || this.auto || this.ball.owner !== c || this.chg) return null;
    const m = this.pickPassTarget(c, this.userAim(c), c.isGK ? 'short' : null);
    return m ? { x: m.x, y: m.y, p: m } : null;
  }

  // ───── 킥 ─────
  wfMul(p, ang) {
    if (p.info.foot === 'B') return 1;
    const da = U.angDiff(ang, p.face);
    const weak = p.info.foot === 'R' ? da > 0.87 : da < -0.87;
    return weak ? 1 + (5 - p.info.wf) * 0.12 : 1;
  }
  pressure(p) {
    let m = 99;
    for (const q of this.other(p.t).players) { const d = U.dist(p.x, p.y, q.x, q.y); if (d < m) m = d; }
    return m;
  }
  passErr(p, ang, d, lob, target) {
    let e = 0.5 + (100 - this.stat(p, 'pas')) * 0.09; // 패스 90 → 1.4, 80 → 2.3, 70 → 3.2
    if (p.oneT > 0 && !p.tr.has('원터치')) e *= 1.2;
    e *= 1 + d / 40;
    e *= this.wfMul(p, ang);
    if (p.stam < 50) e *= 1.1;
    const fwd = Math.cos(ang) * p.t.dir > 0.3;
    const pm = [];
    if (p.tr.has('빌드업 수비수') && fwd) pm.push(0.92);
    if (p.tr.has('패스 마스터')) pm.push(0.92);
    if (p.tr.has('킬패스') && target && Math.hypot(target.vx, target.vy) > 3) pm.push(0.9);
    e *= this.stackMul(pm);
    const calm = p.tr.has('빌드업 수비수') || p.tr.has('패스 마스터') || p.tr.has('탈압박');
    if (this.pressure(p) < 1.6) e *= calm ? 1.2 : 1.35;
    if (lob) e *= p.tr.has('크로스 장인') ? 1.1 : 1.25;
    if (p.isGK && p.tr.has('롱킥 키퍼')) e *= 0.92;
    return e;
  }
  // 받는 선수가 가던 방향으로 계속 뛰고, 공은 둘이 만나는 지점으로 보냄 (리드 패스)
  passTo(p, m, lob, lvMul) {
    const b = this.ball, o = this.other(p.t);
    const meet = (V) => {
      let t = U.dist(b.x, b.y, m.x, m.y) / 14, tx = m.x, ty = m.y;
      for (let i = 0; i < 4; i++) {
        tx = U.clamp(m.x + V.vx * t, 2, 42); ty = U.clamp(m.y + V.vy * t, 2, 20);
        const d = Math.max(1, U.dist(b.x, b.y, tx, ty));
        if (lob) { const vz = 4.2 + d * 0.09; t = 2 * vz / 9.8 * 1.05; }
        else { const v0 = Math.min(32, PASS_MUL * Math.sqrt(25 + 2 * FR * d)); t = (v0 - Math.sqrt(Math.max(0, v0 * v0 - 2 * FR * d))) / FR; }
      }
      return { tx, ty, t, run: U.dist(m.x, m.y, tx, ty) };
    };
    // 달릴 방향 후보: 지금 움직이는 방향 / 가려던 자리 / 상대 골 쪽 / 제자리
    const jog = this.maxSpd(m, false) * 0.65, cands = [];
    const sp = Math.hypot(m.vx, m.vy);
    if (!m.isGK) {
      if (sp > 1.2) cands.push({ vx: m.vx * 0.8, vy: m.vy * 0.8, pref: 0.3 });
      const dT = Math.hypot(m.tx - m.x, m.ty - m.y), running = m.runT > 0 && m !== this.ctrl;
      // 침투 중인 동료에겐 뛰는 방향 앞으로 (리드 패스)
      if (m !== this.ctrl && dT > 1.5) cands.push({ vx: (m.tx - m.x) / dT * (running ? this.maxSpd(m, true) * 0.8 : jog), vy: (m.ty - m.y) / dT * (running ? this.maxSpd(m, true) * 0.8 : jog), pref: running ? 0.45 : 0.25, far: running });
      const gx = m.t.dir > 0 ? 44 : 0; let fx = gx - m.x, fy = (11 - m.y) * 0.35; const fl = Math.hypot(fx, fy) || 1;
      cands.push({ vx: fx / fl * jog, vy: fy / fl * jog, pref: -0.1 });
    }
    cands.push({ vx: 0, vy: 0, pref: 0 });
    let best = null, bs = -1e9;
    for (const V of cands) {
      const M = meet(V);
      if (M.run > (V.far ? 8 : 5)) continue;
      // 받는 선수가 상대보다 먼저 도착하는지 (여유 시간)
      let margin = 9;
      for (const q of o.players) {
        if (q.isGK && !inBoxF(this.fx(o, M.tx), M.ty)) continue;
        margin = Math.min(margin, U.dist(q.x, q.y, M.tx, M.ty) / this.maxSpd(q, true) - M.t);
      }
      const sc = Math.min(margin, 1.0) + V.pref;
      if (sc > bs) { bs = sc; best = { V, M }; }
    }
    let { tx, ty } = best.M;
    if (lob && p.tr.has('크로스 장인')) { tx = U.lerp(tx, m.x, .2); ty = U.lerp(ty, m.y, .2); }
    m.recv = { x: tx, y: ty, T: this.time + best.M.t, moving: best.M.run > 0.5 };
    this.kickTo(p, tx, ty, lob, lvMul, m);
    this.passMove(p, m);
    this.thirdMan(p, m, best.M);
  }
  // 패스 받는 선수 이동: 만나는 지점에 도착 시간에 맞춰 달리고, 마지막에 공 쪽으로 미세 조정
  recvMove(p) {
    const b = this.ball, r = p.recv;
    const rem = r ? r.T - this.time : 0;
    if (!r || rem < 0.22 || U.dist(p.x, p.y, b.x, b.y) < 2.2) {
      const [tx, ty] = this.receiveTarget(p);
      const d = U.dist(p.x, p.y, tx, ty);
      p.mx = d > 0.15 ? (tx - p.x) / d * Math.min(1, d / 0.8) : 0; p.my = d > 0.15 ? (ty - p.y) / d * Math.min(1, d / 0.8) : 0;
      p.spr = d > 2 && p.gauge > 0.2;
      return;
    }
    const d = U.dist(p.x, p.y, r.x, r.y);
    if (d < 0.1) { p.mx = p.my = 0; return; }
    const need = d / rem, walk = this.maxSpd(p, false);
    p.spr = need > walk && p.gauge > 0.2;
    const mag = U.clamp(need / this.maxSpd(p, p.spr), r.moving ? 0.55 : 0, 1);
    p.mx = (r.x - p.x) / d * mag; p.my = (r.y - p.y) / d * mag;
  }
  passDir(p, ang, D, lob) {
    const b = this.ball;
    this.kickTo(p, b.x + Math.cos(ang) * D, b.y + Math.sin(ang) * D, lob, 1, null);
  }
  kickTo(p, tx, ty, lob, lvMul, target) {
    const b = this.ball;
    const d = Math.max(1, U.dist(b.x, b.y, tx, ty));
    let ang = Math.atan2(ty - b.y, tx - b.x);
    const err = this.passErr(p, ang, d, lob, target) * lvMul;
    ang += U.randn() * err * Math.PI / 180;
    let v, vz = 0;
    if (lob) { vz = 4.2 + d * 0.09; const fl = 2 * vz / 9.8; v = Math.min(22, d / (fl * 1.12)); }
    else v = Math.min(32, PASS_MUL * Math.sqrt(5 * 5 + 2 * FR * d) * (p.isGK ? 1 : this.passVel(p)));
    if (p.isGK && p.hands && !lob) v = Math.min(v, 22);
    v *= 1 + U.randn() * 0.035 * Math.min(2, err / 3);
    this.kick(p, Math.cos(ang) * v, Math.sin(ang) * v, vz, 'pass', target);
  }
  // 1:1: 슛하는 선수 앞에 골키퍼만 남은 상황 (12m 안, 슛 길목·주변 1.5m에 수비 없음)
  oneOnOne(p) {
    const o = this.other(p.t), gx = p.t.dir > 0 ? 44 : 0, b = this.ball;
    if (U.dist(b.x, b.y, gx, 11) > 12) return false;
    for (const q of o.players) {
      if (q.isGK) continue;
      if (U.dist(q.x, q.y, b.x, b.y) < 1.5) return false;
      const sd = segDist(q.x, q.y, b.x, b.y, gx, 11);
      if (sd.d < 1.8 && sd.t > 0.05) return false;
    }
    return true;
  }
  // 같은 계열 특성 여러 개: 가장 큰 효과 + 나머지는 절반만 (배율은 1에서 줄어드는 양 기준)
  stackMul(fs) { if (!fs.length) return 1; const s = fs.slice().sort((a, b) => a - b); return s.reduce((m, f, i) => m * (i ? 1 - (1 - f) / 2 : f), 1); }
  stackAdd(xs) { if (!xs.length) return 0; const s = xs.slice().sort((a, b) => b - a); return s.reduce((m, x, i) => m + (i ? x / 2 : x), 0); }
  // 1:1 특성 보너스 = 골키퍼 선방 확률 감소량 (1:1 상황에서만)
  oneBonus(p) {
    const xs = [];
    if (p.tr.has('피니셔')) xs.push(0.05);
    if (p.tr.has('1:1 강자')) xs.push(0.06);
    return Math.min(0.08, this.stackAdd(xs));
  }
  // 프리킥·제2 페널티킥을 직접 차는 중인지
  setPieceShot(p) { return this.phase === 'restart' && this.rs && this.rs.taker === p && (this.rs.type === 'free' || this.rs.type === 'pen2'); }
  // 슛 세기 자동: 멀수록 세게, 슛 능력치가 높을수록 세게 (넘어갈 만큼 세게는 안 참)
  autoPower(p) {
    const gx = p.t.dir > 0 ? 44 : 0, d = U.dist(this.ball.x, this.ball.y, gx, 11);
    return U.clamp(0.55 + d / 45 + (this.stat(p, 'sho') - 70) / 300, 0.55, 0.85);
  }
  shoot(p, pw, ty, lvMul) {
    const b = this.ball, o = this.other(p.t);
    const gx = p.t.dir > 0 ? PITCH.L : 0;
    const d = U.dist(b.x, b.y, gx, ty);
    const inBox = inBoxF(this.fx(o, b.x), b.y);
    let ang = Math.atan2(ty - b.y, gx - b.x);
    let e = 0.8 + (100 - this.stat(p, 'sho')) * 0.165; // 슛 90 → 2.45, 80 → 4.1, 70 → 5.75 (예전 2.35 · 3.8 · 5.25)
    e *= 1 + d / 32;
    if (p.oneT > 0) e *= p.tr.has('원터치') ? 0.9 : 0.95; // 받자마자 차는 슛은 오히려 정확하게
    e *= this.wfMul(p, ang);
    if (p.stam < 50) e *= 1.1;
    const fm = [];
    if (d < 10 && p.tr.has('피니셔')) fm.push(0.93);
    if (d >= 10 && p.tr.has('중거리포')) fm.push(0.94);
    if (d >= 8 && d <= 18 && p.tr.has('감아차기')) fm.push(0.93);
    if (this.setPieceShot(p) && p.tr.has('세트피스 키커')) fm.push(0.8);
    e *= this.stackMul(fm);
    if (Math.abs(U.angDiff(ang, p.face)) > 1.7) e *= 1.6;
    if (this.pressure(p) < 1.3) e *= 1.2;
    e *= lvMul;
    ang += U.randn() * e * Math.PI / 180;
    let v = (12 + pw * 16) * SHOT_MUL * U.clamp(0.78 + (this.stat(p, 'sho') - 45) / 50 * 0.34, 0.75, 1.15); // 슛 45 → 0.78배, 95 → 1.12배
    if (d >= 10 && p.tr.has('중거리포')) v *= 1.03;
    v *= 1 + U.randn() * 0.03;
    // 1:1 상황 (골키퍼만 남음)
    const trait = this.oneBonus(p);
    const one = this.oneOnOne(p), ob = one ? ONE_BASE + trait : 0;
    const g0 = this.gk(o);
    const chipper = p.tr.has('칩슛 장인');
    if (one && g0 && this.fx(o, g0.x) > 2 && d > 5 && d < (chipper ? 14 : 12) && (chipper || trait > 0 || this.stat(p, 'sho') >= 85) && Math.random() < (chipper ? 0.65 : 0.45)) {
      // 칩슛: 앞으로 나온 골키퍼 머리 위로 넘겨 골문 안으로
      const dg = Math.max(1, U.dist(b.x, b.y, g0.x, g0.y)), dl = d;
      // 실제 공 물리(중력·공기저항)로 날려보며 골키퍼 위 2.6m, 골라인 1.2m 를 지나는 세기 찾기
      const fly = (vh, vz0) => {
        let x = 0, z = 0.02, h = vh, vzz = vz0, zg = null;
        for (let i = 0; i < 240; i++) {
          vzz -= 9.8 / 60; z += vzz / 60; h *= Math.pow(0.86, 1 / 60); x += h / 60;
          if (zg == null && x >= dg) zg = z;
          if (x >= dl) return [zg, z];
          if (z < 0) return [zg, -1];
        }
        return [zg, -1];
      };
      let bestV = null, be = 1e9;
      for (let vh = 6; vh <= 22; vh += 0.5) for (let vzc = 3; vzc <= 10; vzc += 0.25) {
        const [zg, zl] = fly(vh, vzc);
        if (zg == null || zl < 0) continue;
        const err = Math.abs(zg - 2.7) + Math.abs(zl - 1.2) * 1.5;
        if (err < be) { be = err; bestV = [vh, vzc]; }
      }
      if (!bestV) bestV = [12, 6];
      const [vh, vzc] = bestV;
      const aiM = p.t.i === 1 && this.level <= 3 ? 1.2 : 1; // 쉬운 난이도(1~3)에서 컴퓨터 칩슛은 조금 더 부정확
      const cm = aiM * (chipper ? 0.8 : 1);
      const ca = ang + U.randn() * e * 0.6 * cm * Math.PI / 180;
      const vhn = vh * (1 + U.randn() * 0.05 * cm);
      this.kick(p, Math.cos(ca) * vhn, Math.sin(ca) * vhn, vzc * (1 + U.randn() * (0.05 + (100 - this.stat(p, 'sho')) / 100 * 0.15) * cm), 'shot', null);
      b.shot.one = true; b.shot.ob = ob; b.shot.chip = true; b.shot.ai = p.t.i === 1 && this.level <= 3;
      this.stats.shots[p.t.i]++;
      this.ev.push({ type: 'chip', x: b.x, y: b.y, team: p.t.i, name: p.name });
      return;
    }
    // 골라인 도착 높이: 기본 낮게 깔리는 슛, 능력치 낮을수록 높이가 흔들려 뜨기도 함
    const h = U.clamp(0.3 + pw * 0.8 + U.randn() * (0.12 + (100 - this.stat(p, 'sho')) / 100 * 0.75) + (pw > 0.85 ? (pw - 0.85) * 12 : 0), 0.08, 4);
    const T = d / (v * 0.97);
    const vz = (h + 4.9 * T * T) / T;
    this.kick(p, Math.cos(ang) * v, Math.sin(ang) * v, vz, 'shot', null);
    b.shot.d = d; b.shot.one = one; b.shot.ob = ob; b.shot.ai = one && p.t.i === 1 && this.level <= 3; b.shot.ot = p.oneT > 0;
    this.ev.push({ type: 'shot', team: p.t.i, name: p.name, d, one, ot: p.oneT > 0, weak: p.info.foot !== 'B' && this.wfMul(p, ang) > 1, foot: p.info.foot });
    const kq = this.kpPend;
    if (kq && kq.t === p.t && this.time - kq.time <= 3 && kq.passer !== p) {
      this.stats.kp[p.t.i]++; this.pst(kq.passer).kp = (this.pst(kq.passer).kp || 0) + 1;
      this.ev.push({ type: 'killpass', team: p.t.i, x: kq.passer.x, y: kq.passer.y, name: kq.passer.name });
    }
    this.kpPend = null;
    if (one && trait > 0) this.ev.push({ type: 'oneshot', x: b.x, y: b.y, trait: true });
    this.stats.shots[p.t.i]++;
    const g = this.gk(o);
    if (g) {
      let r = 0.2 + (90 - g.s.rea) / 250;
      r *= Math.pow(this.lvOf(o).react / 0.32, 0.4);
      if (g.tr.has('반사신경') && d < 9) r *= 0.92;
      g.react = Math.max(0.04, r / SHOT_MUL);
    }
  }
  kick(p, vx, vy, vz, type, target) {
    const b = this.ball;
    b.owner = null; p.hands = false;
    b.vx = vx; b.vy = vy; b.vz = vz; if (vz > 0) b.z = Math.max(b.z, 0.02);
    b.last = p; b.passer = type === 'pass' ? p : null; b.target = target || null;
    if (type === 'pass') b.kpx = this.fx(p.t, p.x);
    b.shot = type === 'shot' ? { by: p } : null;
    b.wasShot = type === 'shot';
    b.shotBy = type === 'shot' ? p : null;
    if (type === 'pass') this.pst(p).ps++; else if (type === 'shot') this.pst(p).sh++;
    b.tested.clear(); b.kt = 0;
    p.kcd = 0.28; p.carryT = 0;
    if (type === 'pass') this.stats.passes[p.t.i]++;
    if (this.phase === 'restart') { this.phase = 'play'; this.rs = null; }
    this.sfx('kick', Math.hypot(vx, vy));
  }

  // ───── 태클 ─────
  tackleRange(p) { return U.clamp(1.02 + (this.stat(p, 'def') - 70) / 100, 0.8, 1.3) + (p.tr.has('철벽') ? 0.04 : 0); }
  isFront(p, c) { return Math.abs(U.angDiff(Math.atan2(p.y - c.y, p.x - c.x), c.face)) < 2.1; }
  tackle(p) {
    const b = this.ball, c = b.owner;
    if (p.state !== 'ok' || p.kcd > 0 || this.phase !== 'play') return;
    p.kcd = 0.3; p.slide = 0.35;
    const a = Math.atan2(b.y - p.y, b.x - p.x);
    p.face = a; p.vx += Math.cos(a) * 3.5; p.vy += Math.sin(a) * 3.5;
    this.sfx('tackle');
    const fallT = p.tr.has('철벽') ? 0.8 : 1.0;
    if (!c || c.t === p.t) {
      if (!c && U.dist(p.x, p.y, b.x, b.y) < 1.1 && b.z < 0.5) {
        b.vx = Math.cos(a) * 5; b.vy = Math.sin(a) * 5; b.last = p; b.target = b.passer = b.shot = null; b.tested.clear();
        p.state = 'frz'; p.st = 0.6;
      } else { p.state = 'fall'; p.st = fallT; }
      return;
    }
    const d = U.dist(p.x, p.y, b.x, b.y);
    const ok = !c.hands && d <= this.tackleRange(p) && this.isFront(p, c);
    // 몸싸움: 피지컬 차이 30점 → 성공 확률 10%p
    const pr = 0.55 + this.lvOf(p.t).tk + (this.stat(p, 'def') - this.stat(c, 'drb')) / 110 + (c.isGK || p.isGK ? 0 : (this.stat(p, 'sta') - this.stat(c, 'sta')) / 300) - this.stackAdd([c.tr.has('몸싸움 장사') ? 0.04 : 0, c.tr.has('탈압박') ? 0.035 : 0, c.tr.has('드리블 마술사') ? 0.03 : 0].filter((x) => x)) + (b.gap - 0.45) * 0.6;
    if (ok && Math.random() < U.clamp(pr, 0.08, 0.95)) {
      const ad = a + (Math.random() < .5 ? 1 : -1) * (0.5 + Math.random() * 0.8);
      const sp = 3 + Math.random() * 2.5;
      b.owner = null; b.vx = Math.cos(ad) * sp; b.vy = Math.sin(ad) * sp; b.vz = 0;
      b.last = p; b.passer = b.target = b.shot = null; b.tested.clear(); b.kt = 0;
      p.state = 'frz'; p.st = 0.6;
      c.state = 'stum'; c.st = 0.35; c.kcd = 0.35; c.carryT = 0; // 뺏긴 쪽 비틀거림 (0.45 → 0.35초)
      this.stats.tackles[p.t.i]++; this.pst(p).tk++;
      this.ev.push({ type: 'tackle', ok: true, team: p.t.i, x: b.x, y: b.y, name: p.name });
    } else {
      p.state = 'fall'; p.st = fallT; this.pst(p).tkf++;
      this.ev.push({ type: 'tackle', ok: false, team: p.t.i, x: p.x, y: p.y });
      // 누적 파울 (간단 버전): 뒤에서 밀거나 몸이 닿은 태클 실패는 반칙
      const contact = d < 1.05, behind = !this.isFront(p, c);
      const fp = behind && d < 1.4 ? 0.85 : contact ? 0.3 : 0;
      if (!c.hands && Math.random() < fp) this.foul(p, c);
    }
  }
  foul(p, c) {
    const t = p.t, ct = c.t;
    t.fouls = (t.fouls || 0) + 1;
    c.state = 'ok';
    // 자기 페널티 지역(골문 6m) 안 반칙 → 6m 페널티킥, 6번째부터는 10m 제2 페널티킥
    const inBox = inBoxF(this.fx(t, c.x), c.y);
    this.ev.push({ type: 'foul', team: t.i, n: t.fouls, x: c.x, y: c.y, by: p.name, pen: inBox ? 'pk' : t.fouls >= 6 ? 'pk2' : null });
    if (inBox) this.startRestart('pen2', ct, this.wx(ct, 38), 11);
    else if (t.fouls >= 6) this.startRestart('pen2', ct, this.wx(ct, 34), 11);
    else this.startRestart('free', ct, U.clamp(c.x, 0.6, 43.4), U.clamp(c.y, 0.6, 21.4));
  }
  aiTackle(p, dt) {
    const b = this.ball, c = b.owner;
    if (this.practice && p.t.i === 1) return;
    if (!c || c.hands || p.kcd > 0 || p.state !== 'ok') return;
    const d = U.dist(p.x, p.y, b.x, b.y);
    const range = this.tackleRange(p);
    if (d > range * 1.15) return;
    const lv = this.lvOf(p.t);
    let rate = lv.tackleRate * (p.t.pressers.includes(p) ? 1 : 0.5);
    if (!this.isFront(p, c)) rate *= (p.t.i === 1 && this.level <= 2) ? 0.3 : 0.04;
    if (d > range) rate *= 0.15;
    if (Math.random() < rate * dt) this.tackle(p);
  }

  // ───── AI ─────
  // 컴퓨터 팀 교체 (경기당 최대 3번): 후반 시작 2명 + 후반 막판 점수 교체 1명, 그 사이 체력 65% 아래면 교체.
  // 레전드는 체력 50% 아래가 아니면 빼지 않음. mode: tired(체력) · att(지고 있음: 공격수 투입) · def(이기고 있음: 수비수 투입) · half(후반 시작)
  aiPickSub(t, mode, used) {
    const stOf = (i) => (t.stam[i] != null ? t.stam[i] : (t.cond[i] != null ? t.cond[i] : 100));
    const can = (p) => !p.isGK && p.state !== 'off' && !(used && used.has(p.idx)) && (!p.legend || p.stam < 50);
    const bench = t.bench.filter((i) => !(used && used.has(i))).map((i) => ({ info: playerInfo(t.code, i), st: stOf(i) })).filter((c) => !c.info.isGK);
    let outs = t.players.filter(can);
    if (mode === 'tired') outs = outs.filter((p) => p.stam < 65);
    if (mode === 'att') outs = outs.filter((p) => p.info.pos !== 'FW');
    if (mode === 'def') outs = outs.filter((p) => p.info.pos === 'FW');
    outs.sort((a, c) => (mode === 'att' ? (c.info.pos === 'DF') - (a.info.pos === 'DF') : 0) || a.stam - c.stam);
    for (const out of outs) {
      let cs = bench.filter((c) => c.st >= (mode === 'tired' ? out.stam + 20 : mode === 'half' ? out.stam + 5 : 60));
      if (mode === 'att') cs = cs.filter((c) => c.info.pos === 'FW' || c.info.pos === 'MF');
      if (mode === 'def') cs = cs.filter((c) => c.info.pos === 'DF' || c.info.pos === 'MF');
      const want = mode === 'att' ? 'FW' : mode === 'def' ? 'DF' : out.info.pos;
      const c = cs.sort((a, b) => ((b.info.pos === want) - (a.info.pos === want)) || b.info.ovr - a.info.ovr)[0];
      if (c) return { out: out.idx, in: c.info.idx };
    }
    return null;
  }
  aiManager(dt) {
    this.amT -= dt; if (this.amT > 0) return; this.amT = 3;
    // (예전엔 공격 중 선수 둘이 자리를 영구히 바꿔서, 정해 둔 포메이션 자리가 경기 끝날 때쯤 4명 중 3명꼴로 뒤섞였음 → 없앰)
    const ts = [this.teams[1]];
    for (const t of ts) {
      t.aiSubN = t.aiSubN || 0;
      const late = this.half === 2 && this.clock < 45, diff = this.score[t.i] - this.score[1 - t.i];
      if (!t.subs.length && this.phase !== 'goal' && t.aiSubN < 3) {
        let s = null;
        if (late && diff !== 0 && !t.aiTacSub) { s = this.aiPickSub(t, diff < 0 ? 'att' : 'def'); if (s) t.aiTacSub = true; }
        else if (this.half === 1 ? t.aiSubN < 1 : (late || t.aiSubN < 2)) s = this.aiPickSub(t, 'tired'); // 후반 시작 교체·막판 점수 교체 몫은 남겨 둠
        if (s) { t.subs.push(s); t.aiSubN++; }
      }
      if (this.half === 2 && this.clock < 45 && t.orderCd <= 0) {
        const diff = this.score[t.i] - this.score[1 - t.i];
        if (diff < 0) this.issueOrder(t, 'attack');
        else if (diff > 0 && this.clock < 30) this.issueOrder(t, 'drop');
      }
    }
  }
  // 경기 중 자리 바꾸기 (일시정지 화면)
  swapSlots(ti, a, b) {
    const t = this.teams[ti], pa = t.players.find((p) => p.idx === a), pb = t.players.find((p) => p.idx === b);
    if (!pa || !pb || pa.isGK || pb.isGK) return;
    const s0 = pa.slot; pa.slot = pb.slot; pb.slot = s0; pa.aiT = pb.aiT = 0;
  }
  setPlan(ti, k, v) {
    const t = this.teams[ti];
    if (k === 'passLen' && PASS_LEN[v]) t.passLen = v;
    if (k === 'shotFreq' && SHOT_FREQ[v]) t.shotFreq = v;
    if (k === 'spW' && SPACE_W[v]) t.spW = v;
    if (k === 'spD' && SPACE_D[v]) t.spD = v;
  }
  issueOrder(t, id) {
    if (t.orderCd > 0) return false;
    t.order = id; t.orderT = 12; t.orderCd = 15;
    this.ev.push({ type: 'order', team: t.i, id });
    return true;
  }
  aiUpdate(dt) {
    const b = this.ball;
    for (const p of this.ps) {
      if (p === this.ctrl && !this.auto) continue;
      if (p.runT > 0) p.runT -= dt;
      if (p.state !== 'ok') { p.mx = p.my = 0; continue; }
      const lv = this.lvOf(p.t);
      if (b.owner === p) {
        p.carryT += dt; p.decT -= dt;
        if (this.phase === 'restart') {
          p.mx = p.my = 0;
          if (this.rs && this.rs.ready && this.rs.t0 > 0.9 && p.decT <= 0) this.restartKick(p);
          continue;
        }
        if (p.ctl > 0) continue;
        if (p.hands) { p.mx = p.my = 0; if (p.decT <= 0) this.gkDistribute(p); continue; }
        if (p.isGK) { if (p.decT <= 0) this.gkDistribute(p); continue; }
        if (this.pressure(p) < 1.1 && p.decT > lv.react * 0.5) p.decT = lv.react * 0.5;
        if (p.y < 1.2 || p.y > 20.8 || this.fx(p.t, p.x) > 42.5) p.decT = Math.min(p.decT, 0.05);
        if (p.decT <= 0) this.decideCarrier(p);
        continue;
      }
      if (p.isGK && this.phase === 'restart' && this.rs && this.rs.taker === p && !p.hands) { p.tx = b.x; p.ty = b.y; p.spr = true; this.steer(p); continue; } // 프리킥 차러 가는 골키퍼
      if (p.isGK) { this.gkUpdate(p, dt); this.steer(p); this.gkSmother(p, dt); continue; }
      if (this.phase === 'restart' && this.rs && this.rs.type === 'kickoff') { p.mx = p.my = 0; continue; }
      // 받을 공·루즈볼은 매 프레임 추적
      if (!b.owner && this.phase === 'play' && (b.target === p || (p.t.ph !== 'att' && p.t.chaser === p) || (p.t.ph === 'att' && !b.target && p.t.chaser === p))) {
        if (b.target === p) { this.recvMove(p); continue; }
        const [tx, ty] = this.predBall(0.45);
        p.tx = tx; p.ty = ty;
        p.spr = U.dist(p.x, p.y, tx, ty) > 2.5 && p.gauge > 0.2;
        this.steer(p);
        continue;
      }
      p.aiT -= dt;
      if (p.aiT <= 0) { p.aiT = lv.react * (0.4 + Math.random() * 0.3); this.think(p); }
      this.steer(p);
      if (b.owner && b.owner.t !== p.t && this.phase === 'play') this.aiTackle(p, dt);
    }
  }
  steer(p) {
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
    if (d < 0.15) { p.mx = p.my = 0; return; }
    const mg = Math.min(1, d / 1.2);
    p.mx = dx / d * mg; p.my = dy / d * mg;
  }
  receiveTarget(p) {
    const b = this.ball;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 0.5) return [b.x, b.y];
    const ux = b.vx / sp, uy = b.vy / sp;
    if (b.z > 0.5) {
      const tl = (b.vz + Math.sqrt(b.vz * b.vz + 19.6 * b.z)) / 9.8;
      return [U.clamp(b.x + b.vx * tl, 0, 44), U.clamp(b.y + b.vy * tl, 0, 22)];
    }
    let t = (p.x - b.x) * ux + (p.y - b.y) * uy;
    t = Math.min(Math.max(t, 0.5), sp * sp / (2 * FR));
    return [b.x + ux * t, b.y + uy * t];
  }
  formPos(p) {
    const t = p.t, ph = t.ph === 'loose' ? (t.lastPh || 'loose') : t.ph;
    return this.slotPos(t, ph === 'att' && p.anc != null ? p.anc : p.slot);
  }
  slotPos(t, k) {
    const b = this.ball, S = STYLES[t.style], ord = t.order;
    let F = FORMATIONS[t.formation].slots[k] || [.3, .6, .5];
    const kd = SPACE_K[t.spD] || 1;
    if (kd !== 1) { const C = formCenter(t.formation); F = [C[0] + (F[0] - C[0]) * kd, C[1] + (F[1] - C[1]) * kd, F[2]]; }
    const bf = this.fx(t, b.x);
    const ph = t.ph === 'loose' ? (t.lastPh || 'loose') : t.ph; // 루즈볼 땐 직전 모양 유지
    let af, w;
    if (ph === 'att') {
      af = U.clamp(0.42 + bf / 44 * 0.65, 0.4, 1) + (ord === 'attack' ? 0.2 : ord === 'keep' ? -0.05 : 0);
      w = S.width * 1.12; // 아래에서 ws로 조정
      if (S.mv.trans === 'wide' && this.time - (t.gainT || -9) < 2) w *= 1.12; // 뺏자마자 넓게 벌려 패스길 확보
    } else if (ph === 'def') {
      af = U.clamp(bf / 44 * 0.55 - 0.05 + S.line, 0, 0.7) + (ord === 'drop' ? -0.25 : ord === 'press' ? 0.15 : 0);
      w = Math.min(S.width, 1.05) * 0.9 * (ord === 'drop' ? 0.85 : 1);
    } else { af = U.clamp(bf / 44 * 0.7, 0.1, 0.8); w = S.width; }
    af = U.clamp(af, 0, 1.15);
    w *= SPACE_K[t.spW] || 1;
    // 공격 땐 앞선수는 더 높게, 뒷선수는 조금 낮게 → 세로로 길게
    if (ph === 'att') af = U.clamp(af + (F[1] - 0.62) * 0.6, 0, 1.15);
    let f = U.lerp(F[0], F[1], af) * 44;
    // 공격 땐 좌우로 넓게(가로폭 약 17m), 수비 땐 좁게. 공격 땐 공 쪽으로 덜 끌려가게(5%)
    const ws = ph === 'att' ? 1.8 : 0.95;
    let y = 11 + (F[2] - 0.5) * 22 * w / 1.12 * ws;
    y += (b.y - y) * (ph === 'def' ? 0.28 : 0.05);
    if (ph === 'def') f = Math.min(f, bf - 1.5 + (F[0] > 0.4 ? 4 : 0));
    f = U.clamp(f, 2, 42.5); y = U.clamp(y, 1.5, 20.5);
    return [this.wx(t, f), y];
  }
  think(p) {
    const t = p.t, b = this.ball, o = this.other(t), S = STYLES[t.style];
    if (this.phase === 'restart') return this.thinkRestart(p);
    p.spr = false;
    let [tx, ty] = this.formPos(p);
    if (t.ph === 'att') {
      [tx, ty] = p.smart === false ? this.attLegacy(p, tx, ty) : this.attMove(p, tx, ty);
    } else if (t.ph === 'def') {
      if (t.pressers.includes(p) && b.owner) {
        const ogx = t.dir > 0 ? 0 : 44;
        const ux = ogx - b.x, uy = 11 - b.y, L = Math.hypot(ux, uy) || 1;
        tx = b.x + ux / L * 0.9; ty = b.y + uy / L * 0.9;
        p.spr = U.dist(p.x, p.y, tx, ty) > this.lvOf(t).sprD && p.gauge > 0.3; // 높은 난이도일수록 가까이서도 질주로 붙음
      } else if (!b.owner && b.target && t.interceptor === p) {
        const ogx = t.dir > 0 ? 0 : 44, r = b.target;
        const ux = ogx - r.x, uy = 11 - r.y, L = Math.hypot(ux, uy) || 1;
        tx = r.x + ux / L * 1.0; ty = r.y + uy / L * 1.0; p.spr = true;
      } else if (t.cover === p && b.owner) {
        // 커버: 압박하는 동료 뒤, 공과 우리 골문 사이
        const ogx = t.dir > 0 ? 0 : 44;
        const ux = ogx - b.x, uy = 11 - b.y, L = Math.hypot(ux, uy) || 1, k = Math.min(5.5, L * 0.5);
        tx = b.x + ux / L * k; ty = U.lerp(b.y + uy / L * k, 11, 0.15);
      } else {
        // 지역 수비: 내 구역(5m 안)에 들어온 상대만 느슨하게 막음
        let mk = null, md = 5;
        for (const q of o.players) {
          if (q.isGK || q === b.owner) continue;
          const d = U.dist(tx, ty, q.x, q.y);
          if (d < md) { md = d; mk = q; }
        }
        if (mk) {
          const ogx = t.dir > 0 ? 0 : 44;
          const ux = ogx - mk.x, uy = 11 - mk.y, L = Math.hypot(ux, uy) || 1;
          let gx = mk.x + ux / L * 1.8, gy = mk.y + uy / L * 1.8;
          if (p.tr.has('커버 장인') && b.owner) { gx = U.lerp(b.x, mk.x, 0.6); gy = U.lerp(b.y, mk.y, 0.6); }
          tx = U.lerp(tx, gx, 0.45); ty = U.lerp(ty, gy, 0.45);
        }
        // 압박·커버가 아니면 공에서 떨어져 자기 구역 유지 (우리 골문 앞에서만 촘촘하게)
        const ogx = t.dir > 0 ? 0 : 44;
        const R0 = this.fx(t, b.x) < 10 ? 3.5 : 6;
        const d = U.dist(tx, ty, b.x, b.y);
        if (d < R0) {
          let ux = tx - b.x, uy = ty - b.y;
          if (d < 0.1) { ux = ogx - b.x; uy = 11 - b.y; }
          const L = Math.hypot(ux, uy) || 1;
          tx = b.x + ux / L * R0; ty = b.y + uy / L * R0;
        }
      }
    }
    // 공 뺏긴 직후 빠른 복귀 스타일: 공보다 앞에 있던 선수는 3초간 전력 복귀
    if (t.ph === 'def' && S.mv.retreat && this.time - (t.loseT || -9) < 3 && !t.pressers.includes(p) && this.fx(t, p.x) > this.fx(t, b.x) - 2) p.spr = p.gauge > 0.25;
    // 동료와 간격
    for (const q of t.players) {
      if (q === p || q.isGK) continue;
      const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy);
      if (d < 2.5 && d > 0.01) { tx += dx / d * (2.5 - d) * 0.6; ty += dy / d * (2.5 - d) * 0.6; }
    }
    p.tx = U.clamp(tx, 0.3, 43.7); p.ty = U.clamp(ty, 0.3, 21.7);
    // 자리에서 많이 벗어났으면 달려서 대형 회복
    if (!p.spr && U.dist(p.x, p.y, p.tx, p.ty) > 7 && p.gauge > 0.6) p.spr = true;
  }
  // ───── 공 없는 공격 움직임 ─────
  // 예전 방식 (낮은 난이도 상대가 이번 공격에서 '똑똑한 움직임'을 안 쓰기로 뽑혔을 때)
  attLegacy(p, tx, ty) {
    const t = p.t, b = this.ball, o = this.other(t), S = STYLES[t.style];
    const F = FORMATIONS[t.formation].slots[p.anc != null ? p.anc : p.slot] || [0, 0, 0];
    if (p.runT > 0) { p.spr = p.gauge > 0.2; return [p.tx, p.ty]; }
    if (t.supporter === p) { const r = this.supportPosOld(p); p.spr = U.dist(p.x, p.y, r[0], r[1]) > 5 && p.gauge > 0.4; return r; }
    if (b.owner && b.owner !== p && (F[1] >= 0.75 || p.tr.has('침투 장인'))) {
      const chance = 0.12 * (p.tr.has('침투 장인') ? 1.5 : 1) * (S.counter ? 1.4 : 1) * (t.order === 'attack' ? 1.5 : 1);
      if (Math.random() < chance) {
        let deep = 0;
        for (const q of o.players) if (!q.isGK) deep = Math.max(deep, this.fx(t, q.x));
        const f = Math.min(41, Math.max(this.fx(t, p.x) + 2, deep + 3));
        p.runK = 'run';
        return this.startRun(p, 'run', this.wx(t, f), U.clamp(p.y + (11 - p.y) * 0.4 + U.randn() * 2, 2, 20), 0.4);
      }
    }
    return this.findSpace(p, tx, ty);
  }
  // 똑똑한 방식: 진행 중인 움직임 → 특수 움직임(달려들기·질주·오버래핑·미끼·침투) → 역할별 자리 → 체크 무브
  attMove(p, ax, ay) {
    const t = p.t, b = this.ball, o = this.other(t), M = STYLES[t.style].mv, car = t.car;
    if (p.runT > 0) { p.spr = p.runK !== 'chk1' && p.gauge > 0.15; return [p.tx, p.ty]; }
    if (p.runK === 'chk1' && p.next) { const [x, y] = p.next; p.next = null; return this.startRun(p, 'chk2', x, y, 0.2); }
    p.runK = null;
    if (!car || car === p) return this.findSpace(p, ax, ay);
    if (t.rest.includes(p)) return this.restPos(p, ax, ay);
    const cf = this.fx(t, car.x), pf = this.fx(t, p.x), pr = this.pressure(car);
    const busy = (k) => t.players.some((q) => q !== p && q.runT > 0 && q.runK === k);
    // 1) 최전방이 상대 골 앞에서 공을 잡으면 주변으로 달려들어 내준 공을 받음
    if (car === t.top && b.owner === car && cf > 26 && Math.random() < M.lay * 0.6 && t.players.filter((q) => q.runK === 'lay' && q.runT > 0).length < 2) {
      const side = p.y < car.y ? -1 : 1;
      return this.startRun(p, 'lay', this.wx(t, U.clamp(cf - 3.5 - Math.random() * 2, pf, 38)), car.y + side * (2.5 + Math.random() * 2), 0.25);
    }
    // 2) 공 뺏은 직후(2초) 역습 스타일: 바로 앞 공간으로 질주
    if (M.trans === 'run' && this.time - (t.gainT || -9) < 2 && p !== t.supporter && pf > cf - 6 && !busy('run') && Math.random() < 0.5) {
      const r = this.runTarget(p);
      if (r) return this.startRun(p, 'run', r[0], r[1], 0.3);
    }
    // 3) 측면에서 공 가진 동료 뒤에 있으면 앞질러 달려나감 (바깥이 비면 오버래핑, 안쪽이 비면 언더래핑)
    if ((car.y < 6.5 || car.y > 15.5) && cf > 12 && cf < 36 && cf - pf > 1.5 && cf - pf < 10 && Math.abs(p.y - car.y) < 7 && !busy('ovl') && Math.random() < M.ovl * 0.3) {
      const r = this.overlapTarget(p, car);
      if (r) return this.startRun(p, 'ovl', r[0], r[1], 0.2);
    }
    // 4) 미끼: 수비 2명 이상이 나한테 몰려 있으면 데리고 빠져서 동료에게 공간을 만들어 줌
    if (pr > 2 && !busy('decoy') && Math.random() < 0.2) {
      let n = 0;
      for (const q of o.players) if (!q.isGK && U.dist(p.x, p.y, q.x, q.y) < 3.5) n++;
      if (n >= 2) return this.startRun(p, 'decoy', this.wx(t, U.clamp(pf + 3, 4, 40)), p.y + (b.y < 11 ? 5 : -5), 0.2);
    }
    // 5) 침투: 내 마크맨이 공을 쳐다보는 순간 대각선으로 수비 뒤 공간에 (공 가진 동료가 여유 있을 때만)
    if (pr > 1.6 && !busy('run')) {
      const spear = p === t.spear, runner = p.tr.has('침투 장인') || this.stat(p, 'spd') >= 82;
      let ch = (spear ? 0.16 : 0.06) * M.run * (runner ? 1.5 : 1) * (t.order === 'attack' ? 1.5 : t.order === 'keep' ? 0.5 : 1);
      if (spear && !runner && p.tr.has('몸싸움 장사')) ch *= 0.6;
      if (Math.random() < ch && this.watching(p)) {
        const r = this.runTarget(p);
        if (r) return this.startRun(p, 'run', r[0], r[1], 0.3);
      }
    }
    // 7) 빈 공간 침투: 근처 10m 안에 주변 5m가 텅 빈 공간이 생기면(수비가 압박하러 빠져나간 자리 등) 가장 가까운 동료가 바로 뛰어듦
    if (pr > 1.6 && !busy('space') && Math.random() < 0.2) {
      const r = this.openSpace(p, car);
      if (r) return this.startRun(p, 'space', r[0], r[1], 0.2);
    }
    // 역할별 자리
    let tgt;
    if (p === t.supporter) tgt = this.supportPos(p);
    else if (p === t.spear) tgt = this.spearPos(p, ax, ay);
    else if (p === t.weak) tgt = this.weakPos(p, ax, ay);
    else tgt = this.findSpace(p, ax, ay);
    // 6) 체크 무브: 자리를 잡았는데 바짝 마크당하면 상대 골 쪽으로 한 번 붙었다가 공 쪽으로 빠지며 받음
    if (U.dist(p.x, p.y, tgt[0], tgt[1]) < 2 && Math.hypot(p.vx, p.vy) < 2 && this.nearestOpp(p, o) < 3.5 && Math.random() < M.chk * 0.2) {
      p.next = [U.lerp(tgt[0], car.x, 0.15), U.lerp(tgt[1], car.y, 0.15)];
      const r = this.startRun(p, 'chk1', p.x + t.dir * 2.2, p.y + (p.y < car.y ? -0.6 : 0.6), 0);
      p.runT = 0.45; p.spr = false;
      return r;
    }
    p.spr = U.dist(p.x, p.y, tgt[0], tgt[1]) > (p === t.supporter ? 4 : 6) && p.gauge > 0.4;
    return tgt;
  }
  openSpace(p, car) {
    const t = p.t, o = this.other(t), pf = this.fx(t, p.x);
    let best = null, bs = 0;
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      for (const r of [6, 8.5]) {
        const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r, f = this.fx(t, x);
        if (y < 2 || y > 20 || f < pf - 1 || f > 40.5 || f < 8) continue;
        let od = 9;
        for (const q of o.players) od = Math.min(od, U.dist(x, y, q.x, q.y));
        if (od < 5) continue;
        let near = true;
        for (const q of t.players) {
          if (q === p || q.isGK) continue;
          const dq = U.dist(x, y, q.x, q.y);
          if (dq < 4 || (q !== car && dq < r)) { near = false; break; } // 동료가 이미 있거나 더 가까우면 그 동료 몫
        }
        if (!near) continue;
        let lane = 9;
        for (const q of o.players) { const s2 = segDist(q.x, q.y, car.x, car.y, x, y); if (s2.t > .1 && s2.t < .95) lane = Math.min(lane, s2.d); }
        if (lane < 1) continue;
        const sc = Math.min(od, 8) / 8 + (f - pf) / 20 + Math.min(lane, 3) / 6 - Math.abs(y - 11) / 40;
        if (sc > bs) { bs = sc; best = [x, y]; }
      }
    }
    return best;
  }
  startRun(p, k, x, y, extra) {
    x = U.clamp(x, 1, 43); y = U.clamp(y, 1.2, 20.8);
    p.runK = k; p.tx = x; p.ty = y;
    p.runT = Math.min(2.6, U.dist(p.x, p.y, x, y) / this.maxSpd(p, true) + (extra || 0));
    p.spr = p.gauge > 0.15;
    return [x, y];
  }
  // 내 마크맨이 공 쪽을 보고 있나 (= 등 뒤로 빠질 타이밍)
  watching(p) {
    const o = this.other(p.t), b = this.ball;
    let m = null, md = 99;
    for (const q of o.players) { if (q.isGK) continue; const d = U.dist(p.x, p.y, q.x, q.y); if (d < md) { md = d; m = q; } }
    if (!m || md > 5) return true;
    const a = Math.abs(U.angDiff(Math.atan2(this.ball.y - m.y, this.ball.x - m.x), Math.atan2(p.y - m.y, p.x - m.x)));
    return a > 1.9 || U.dist(m.x, m.y, b.x, b.y) < md * 1.2;
  }
  // 침투 목표: 마지막 수비수 뒤, 수비 사이 틈을 대각선(옆으로 2.5~7m)으로
  runTarget(p) {
    const t = p.t, o = this.other(t), car = t.car || this.ball.owner;
    let last = 0;
    for (const q of o.players) if (!q.isGK) last = Math.max(last, this.fx(t, q.x));
    const pf = this.fx(t, p.x), f = Math.min(40.5, Math.max(last + 2.5, pf + 4));
    if (f - pf < 3) return null;
    const x = this.wx(t, f);
    let best = null, bs = -9;
    for (let y = 2.5; y <= 19.5; y += 1.5) {
      let gap = 9;
      for (const q of o.players) if (!q.isGK) gap = Math.min(gap, U.dist(x, y, q.x, q.y));
      const dy = Math.abs(y - p.y);
      let sc = Math.min(gap, 5) / 5 + (dy >= 2.5 && dy <= 7 ? 0.3 : 0) - Math.max(0, dy - 9) * 0.1 - Math.abs(y - 11) / 11 * 0.4;
      if (car && car !== p) {
        let lane = 9;
        for (const q of o.players) { if (q.isGK) continue; const s2 = segDist(q.x, q.y, car.x, car.y, x, y); if (s2.t > .1 && s2.t < .95) lane = Math.min(lane, s2.d); }
        sc += U.clamp(lane / 2, 0, 1) * 0.3;
      }
      for (const q of t.players) if (q !== p && !q.isGK && U.dist(x, y, q.x, q.y) < 3) sc -= 0.4;
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    return best;
  }
  overlapTarget(p, car) {
    const t = p.t, o = this.other(t), f = Math.min(39, this.fx(t, car.x) + 5), x = this.wx(t, f);
    const out = [x, U.lerp(car.y, car.y < 11 ? 1.6 : 20.4, 0.7)];
    const inn = [x, U.clamp(car.y + (car.y < 11 ? 4 : -4), 3, 19)];
    const sp = (pt) => { let d = 9; for (const q of o.players) if (!q.isGK) d = Math.min(d, U.dist(pt[0], pt[1], q.x, q.y)); return d; };
    const so = sp(out), si = sp(inn);
    if (Math.max(so, si) < 1.8) return null;
    return so >= si ? out : inn;
  }
  // 잔류 수비: 공보다 6m 뒤, 우리 골에 가장 가까운 상대보다 골 쪽. 공 가진 동료가 압박받으면 백패스 각을 열어 줌
  restPos(p, ax, ay) {
    const t = p.t, b = this.ball, o = this.other(t), car = t.car, bf = this.fx(t, b.x);
    let lo = 44;
    for (const q of o.players) if (!q.isGK) lo = Math.min(lo, this.fx(t, q.x));
    let f = U.clamp(Math.min(this.fx(t, ax), bf - 6, lo - 1.5), 4, 24), y = U.lerp(11, b.y, 0.35);
    if (car && p === t.rest[0] && this.pressure(car) < 2.4) {
      const ff = U.clamp(this.fx(t, car.x) - 6, 3, 30), x = this.wx(t, ff);
      let bs = -9;
      for (const dy of [0, -3, 3, -5.5, 5.5]) {
        const yy = U.clamp(car.y + dy, 1.5, 20.5);
        let lane = 9;
        for (const q of o.players) { const s2 = segDist(q.x, q.y, car.x, car.y, x, yy); if (s2.t > .1 && s2.t < .95) lane = Math.min(lane, s2.d); }
        const sc = Math.min(lane, 2.5) - Math.abs(dy) * 0.05;
        if (sc > bs) { bs = sc; f = ff; y = yy; }
      }
    }
    const x = this.wx(t, f);
    p.spr = U.dist(p.x, p.y, x, y) > 5 && p.gauge > 0.4;
    return [x, y];
  }
  // 최전방: 마지막 수비수 바로 앞, 패스길이 열린 높이. 등지고 버티는 유형은 바짝 붙으면 살짝 내려와 받음
  spearPos(p, ax, ay) {
    const t = p.t, o = this.other(t), car = t.car;
    let last = 0;
    for (const q of o.players) if (!q.isGK) last = Math.max(last, this.fx(t, q.x));
    const bf = this.fx(t, this.ball.x);
    let f = U.clamp(last - 1, bf + 3, 39);
    const hold = p.tr.has('몸싸움 장사') || (this.stat(p, 'spd') < 80 && !p.tr.has('침투 장인'));
    if (hold && this.nearestOpp(p, o) < 1.8) f = Math.max(bf + 3, f - 1.5);
    const x = this.wx(t, f);
    let best = [x, ay], bs = -9;
    for (const y of [ay, 11, 8, 14, 5.5, 16.5]) {
      let od = 9;
      for (const q of o.players) od = Math.min(od, U.dist(x, y, q.x, q.y));
      // 가운데를 조금 선호하되, 공 반대쪽에 서서 수비를 좌우로 벌림
      let sc = Math.min(od, 4) / 4 - Math.abs(y - 11) / 11 * 0.2 + Math.min(Math.abs(y - this.ball.y), 9) / 9 * 0.25 - Math.abs(y - p.y) / 20;
      if (car) {
        let lane = 9;
        for (const q of o.players) { const s2 = segDist(q.x, q.y, car.x, car.y, x, y); if (s2.t > .1 && s2.t < .95) lane = Math.min(lane, s2.d); }
        sc += U.clamp((lane - 0.4) / 1.8, 0, 1) * 0.8;
      }
      for (const q of t.players) if (q !== p && !q.isGK && U.dist(x, y, q.x, q.y) < 3.5) sc -= 0.4;
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    return best;
  }
  // 반대편: 스타일 폭(mv.wide)만큼 터치라인 쪽으로 벌려 방향 전환 패스를 기다림
  weakPos(p, ax, ay) {
    const t = p.t, b = this.ball, M = STYLES[t.style].mv, bf = this.fx(t, b.x);
    const y = U.lerp(ay, b.y < 11 ? 19.4 : 2.6, Math.min(1, M.wide + 0.35)); // 스타일 차이는 유지하고 전체적으로 한 단계 넓게
    const f = U.clamp(U.lerp(this.fx(t, ax), bf + 2, 0.5), 6, 38);
    return this.findSpace(p, this.wx(t, f), y, 0.5);
  }
  // 서드맨 런: 패스가 출발하는 순간, 받는 동료의 다음 패스를 예상하고 그 앞 공간으로 미리 뜀
  thirdMan(p, m, mt) {
    const t = p.t, o = this.other(t), S = STYLES[t.style];
    if (m.isGK || Math.random() > S.mv.third * 0.6 * this.lvOf(t).iq) return;
    const fm = this.fx(t, mt.tx);
    if (fm < 10 || fm > 37) return;
    let best = null, bt = null, bs = 0;
    for (const c of t.players) {
      if (c === p || c === m || c.isGK || c.state !== 'ok' || (t.rest && t.rest.includes(c)) || (c === this.ctrl && !this.auto) || c.runT > 0.3) continue;
      const side = c.y < mt.ty ? -1 : 1;
      const x = this.wx(t, Math.min(40, Math.max(fm + 6, this.fx(t, c.x) + 3))), y = U.clamp(mt.ty + side * (3 + Math.random() * 3), 2.5, 19.5);
      let gap = 9;
      for (const q of o.players) if (!q.isGK) gap = Math.min(gap, U.dist(x, y, q.x, q.y));
      const sc = Math.min(gap, 5) / 5 - U.dist(c.x, c.y, x, y) / 15;
      if (sc > bs) { bs = sc; best = c; bt = [x, y]; }
    }
    if (best) this.startRun(best, 'third', bt[0], bt[1], 0.4);
  }
  // 공 가진 내 선수 기준, 패스길이 열리고 주변이 빈 동료 (발밑 링 표시)
  openMates() {
    const c = this.ctrl, b = this.ball;
    if (!c || this.auto || b.owner !== c || c.isGK) return [];
    const o = this.other(c.t), res = [];
    for (const m of c.t.players) {
      if (m === c || m.isGK) continue;
      const d = U.dist(c.x, c.y, m.x, m.y);
      if (d < 2.5 || d > 22) continue;
      if (this.laneOpen(c, m, o) >= 0.7 && this.nearestOpp(m, o) >= 2.2) res.push(m);
    }
    return res;
  }
  thinkRestart(p) {
    const rs = this.rs, b = this.ball;
    if (!rs) return;
    let [tx, ty] = this.formPos(p);
    if (p === rs.taker) { tx = b.x; ty = b.y; }
    else if (p.t === rs.t && p.t.supporter === p) { [tx, ty] = this.supportPos(p); }
    if (rs.type === 'pen2' && p !== rs.taker) {
      const lim = this.fx(rs.t, b.x) - 5;
      if (this.fx(rs.t, tx) > lim) tx = this.wx(rs.t, lim);
    } else if (p.t !== rs.t) {
      const md = rs.type === 'free' ? 5 : 4, d = U.dist(tx, ty, b.x, b.y);
      if (d < md) { const k = md / Math.max(d, 0.01); tx = b.x + (tx - b.x) * k; ty = b.y + (ty - b.y) * k; }
    }
    p.tx = U.clamp(tx, 0.3, 43.7); p.ty = U.clamp(ty, 0.3, 21.7); p.spr = false;
  }
  // 자기 자리 주변 25곳(3·5.5·8m 고리) 중 상대와 멀고, 공 가진 동료와 패스 길이 열리고, 앞으로 나아가고, 동료와 안 겹치는(한 줄로 안 서는) 곳
  findSpace(p, bx, by, rk) {
    const t = p.t, o = this.other(t), b = this.ball, c = t.car || (b.owner && b.owner.t === t ? b.owner : null);
    rk = rk || 1;
    if (!this.spOff) {
      this.spOff = [[0, 0]];
      for (const r of [3, 5.5, 8]) for (let k = 0; k < 8; k++) this.spOff.push([Math.cos(k * Math.PI / 4 + (r === 8 ? Math.PI / 8 : 0)) * r, Math.sin(k * Math.PI / 4 + (r === 8 ? Math.PI / 8 : 0)) * r]);
    }
    let best = 0, bs = -1e9;
    const mates = [];
    for (const q of t.players) if (q !== p && !q.isGK && q !== c) mates.push([q.x, q.y, c ? Math.atan2(q.y - c.y, q.x - c.x) : 0, c ? U.dist(c.x, c.y, q.x, q.y) : 0]);
    for (let k = 0; k < this.spOff.length; k++) {
      const dx = this.spOff[k][0], dy = this.spOff[k][1];
      const x = bx + dx * rk, y = by + dy * rk;
      if (x < 1.5 || x > 42.5 || y < 1.2 || y > 20.8) continue;
      let od = 9;
      for (const q of o.players) od = Math.min(od, U.dist(x, y, q.x, q.y));
      let sc = Math.min(od, 5) / 5;
      if (c && c !== p) {
        let lane = 9;
        for (const q of o.players) { const s2 = segDist(q.x, q.y, c.x, c.y, x, y); if (s2.t > .1 && s2.t < .95) lane = Math.min(lane, s2.d); }
        sc += U.clamp((lane - 0.5) / 2, 0, 1) * (p.smart === false ? 0.7 : 1);
        const dc = U.dist(c.x, c.y, x, y);
        if (dc < 4) sc -= 0.4; else if (dc > 20) sc -= (dc - 20) / 10;
        if (p.smart !== false) {
          const ac = Math.atan2(y - c.y, x - c.x);
          for (const m of mates) if (Math.abs(U.angDiff(ac, m[2])) < 0.45 && m[3] < dc + 3) sc -= 0.3;
        }
      }
      sc += (this.fx(t, x) - this.fx(t, bx)) / 10 * (p.smart === false ? 0.25 : 0.35);
      for (const m of mates) if (U.dist(x, y, m[0], m[1]) < 5) sc -= 0.45;
      sc -= Math.hypot(dx, dy) * rk / 18;
      if (k === p.spo) sc += 0.12;
      if (sc > bs) { bs = sc; best = k; }
    }
    p.spo = best;
    return [bx + this.spOff[best][0] * rk, by + this.spOff[best][1] * rk];
  }
  // 패스 앤 고: 패스하고 앞이 비었으면 수비를 지나 앞 공간으로 뛰어 다시 받을 준비 (막혔으면 돌려받을 자리로 남음)
  passMove(p, m) {
    if (p.isGK || (p === this.ctrl && !this.auto)) return;
    const t = p.t, f = this.fx(t, p.x);
    if (f > 39) return;
    const N = this.restN(t);
    if (N > 0) {
      const back = t.players.filter((q) => !q.isGK && q !== m).sort((a, c) => this.fx(t, a.x) - this.fx(t, c.x));
      if (back.indexOf(p) < N) return; // 뒤에 남아야 하는 선수
    }
    if (p.smart !== false && this.spaceAhead(p, this.other(t)) < 3) return;
    const [x, y] = this.findSpace(p, this.wx(t, Math.min(39, f + 6)), p.y + (11 - p.y) * 0.25);
    this.startRun(p, 'go', x, y, 0.3);
  }
  // 지원: 공 가진 동료가 압박받을수록 가깝게(4.5m)·뒤 대각선, 여유 있으면 멀게(8.5m)·앞 대각선.
  // 상대가 가린 패스길은 피하고, 다른 동료와 한 줄로 서지 않게(삼각형)
  supportPos(p) {
    const t = p.t, c = t.car || this.ball.owner || p, o = this.other(t), M = STYLES[t.style].mv;
    if (c === p) return [p.x, p.y];
    const gx = t.dir > 0 ? 44 : 0, base = Math.atan2(11 - c.y, gx - c.x);
    const pr = this.pressure(c), pk = U.clamp((3.5 - pr) / 2.5, 0, 1);
    const R = U.clamp(3.6 + pr * 1.15, 4.5, 8.5) * M.sup, pref = U.lerp(40, 115, pk);
    let best = [p.x, p.y], bs = -1e9, ba = null;
    const mates = [];
    for (const q of t.players) if (q !== p && q !== c && !q.isGK) mates.push([q.x, q.y, Math.atan2(q.y - c.y, q.x - c.x)]);
    for (let off = -150; off <= 150; off += 20) {
      for (const rr of [0.9, 1.12]) {
        const a = base + off * Math.PI / 180, x = c.x + Math.cos(a) * R * rr, y = c.y + Math.sin(a) * R * rr;
        if (x < 1 || x > 43 || y < 1 || y > 21) continue;
        let od = 9, lane = 9;
        for (const q of o.players) {
          od = Math.min(od, U.dist(x, y, q.x, q.y));
          const s2 = segDist(q.x, q.y, c.x, c.y, x, y); if (s2.t > .1 && s2.t < .95) lane = Math.min(lane, s2.d);
        }
        let sc = Math.min(od, 5) / 5 * 0.8 + U.clamp((lane - 0.4) / 1.8, 0, 1) * 1.3 - Math.abs(Math.abs(off) - pref) / 90 * 0.5
          + (this.fx(t, x) - this.fx(t, c.x)) / 10 * 0.15 * (1 - pk) - U.dist(p.x, p.y, x, y) / 20;
        const ac = a; // 공 가진 선수 기준 각도 = 후보 방향 그대로
        for (const m of mates) {
          if (U.dist(x, y, m[0], m[1]) < 4) sc -= 0.4;
          else if (Math.abs(U.angDiff(ac, m[2])) < 0.5) sc -= 0.3;
        }
        if (p.supA != null && Math.abs(off - p.supA) <= 20) sc += 0.08;
        if (sc > bs) { bs = sc; best = [x, y]; ba = off; }
      }
    }
    p.supA = ba;
    return best;
  }
  supportPosOld(p) {
    const t = p.t, c = this.ball.owner || p, o = this.other(t);
    const gx = t.dir > 0 ? 44 : 0;
    const base = Math.atan2(11 - c.y, gx - c.x);
    let best = [p.x, p.y], bs = -9;
    for (const off of [-70, -40, -15, 15, 40, 70, 110, -110]) {
      const a = base + off * Math.PI / 180;
      const x = c.x + Math.cos(a) * 6.5, y = c.y + Math.sin(a) * 6.5;
      if (x < 1 || x > 43 || y < 1 || y > 21) continue;
      let od = 9;
      for (const q of o.players) od = Math.min(od, U.dist(x, y, q.x, q.y));
      let lane = 9;
      for (const q of o.players) { const s = segDist(q.x, q.y, c.x, c.y, x, y); if (s.t > .1 && s.t < .95) lane = Math.min(lane, s.d); }
      const prog = (this.fx(t, x) - this.fx(t, c.x)) / 10;
      const sc = Math.min(od, 5) / 5 + Math.min(lane, 2.5) / 2.5 * 0.6 + prog * 0.25 - U.dist(p.x, p.y, x, y) / 25;
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    return best;
  }
  laneOpen(p, m, o) {
    let md = 9;
    for (const q of o.players) {
      const s = segDist(q.x, q.y, p.x, p.y, m.x, m.y);
      if (s.t > 0.08 && s.t < 0.95) md = Math.min(md, s.d);
    }
    return U.clamp((md - 0.5) / 2, 0, 1);
  }
  nearestOpp(m, o) { let d = 99; for (const q of o.players) d = Math.min(d, U.dist(m.x, m.y, q.x, q.y)); return d; }
  spaceAhead(p, o) {
    const gx = p.t.dir > 0 ? 44 : 0;
    const a = Math.atan2(11 - p.y, gx - p.x);
    let d = 10;
    for (const q of o.players) {
      const dq = U.dist(p.x, p.y, q.x, q.y);
      if (Math.abs(U.angDiff(Math.atan2(q.y - p.y, q.x - p.x), a)) < 0.9) d = Math.min(d, dq);
    }
    return d;
  }
  shotQ(p) {
    const o = this.other(p.t), b = this.ball, gx = p.t.dir > 0 ? 44 : 0;
    const d = U.dist(b.x, b.y, gx, 11);
    // 상대 골키퍼가 골문을 크게 비웠으면 먼 거리에서도 빈 골문 노림
    const og = this.gk(o);
    if (og && this.fx(o, og.x) > 8 && d < 30) {
      let cl = 1;
      for (const q2 of o.players) { const s = segDist(q2.x, q2.y, b.x, b.y, gx, 11); if (s.d < 1 && s.t > 0.05) cl *= 0.4; }
      return 0.95 * cl;
    }
    const far = p.tr.has('중거리포');
    if (d > (far ? 22 : 20)) return 0;
    const a1 = Math.atan2(9.5 - b.y, gx - b.x), a2 = Math.atan2(12.5 - b.y, gx - b.x);
    const open = Math.abs(U.angDiff(a1, a2));
    let q = Math.min(1, open / 0.35) * U.clamp(1.15 - d / (far ? 24 : 17), 0, 1) * (0.6 + this.stat(p, 'sho') / 250);
    for (const q2 of o.players) {
      if (q2.isGK) continue;
      const s = segDist(q2.x, q2.y, b.x, b.y, gx, 11);
      if (s.d < 0.9 && s.t > 0.03) q *= 0.55;
    }
    const inBox = inBoxF(this.fx(o, b.x), b.y);
    if (!inBox && p.tr.has('중거리포')) q *= 1.25;
    if (inBox && p.tr.has('피니셔')) q *= 1.1;
    if (d >= 8 && d <= 18 && p.tr.has('감아차기')) q *= 1.12;
    if (this.setPieceShot(p) && p.tr.has('세트피스 키커')) q *= 1.3;
    return q;
  }
  // 자동 조준 여유: 슛 능력치 높을수록 구석(기둥 안쪽 0.4m), 낮으면 안쪽(0.95m)
  aimInset(p) { return U.clamp(0.95 - (this.stat(p, 'sho') - 60) / 35 * 0.55 - (p.tr.has('감아차기') ? 0.05 : 0), 0.32, 0.95); }
  spKey(p) { return this.stat(p, 'sho') + (p.tr.has('세트피스 키커') ? 15 : 0); }
  aiShotAim(p) {
    const o = this.other(p.t), g = this.gk(o);
    const lvl = p.t.i === 1 || this.auto ? this.level : 4;
    const ins = this.aimInset(p);
    let ty = g && g.y > 11 ? 9.5 + ins + Math.random() * 0.4 : 12.5 - ins - Math.random() * 0.4;
    ty = U.lerp(ty, 11, Math.max(0, 4 - lvl) * 0.07);
    return ty;
  }
  decideCarrier(p) {
    const t = p.t, o = this.other(t), lv = this.lvOf(t), S = STYLES[t.style], ord = t.order;
    const thr = 0.44 + (t.shotFreq === 'low' ? 0.09 : t.shotFreq === 'high' ? -0.15 : 0) + S.shoot + lv.shoot + (ord === 'attack' ? -0.06 : ord === 'keep' ? 0.12 : 0) - Math.min(0.15, p.carryT * 0.04);
    const q = this.shotQ(p);
    if (q > thr) {
      this.shoot(p, this.autoPower(p), this.aiShotAim(p), Math.sqrt(lv.passErr));
      return;
    }
    const pr = this.pressure(p);
    let best = null, bs = -9;
    for (const m of t.players) {
      if (m === p) continue;
      const d = U.dist(p.x, p.y, m.x, m.y);
      if (d < 2.5 || d > 30) continue;
      if (m.isGK && pr > 2) continue;
      const lane = this.laneOpen(p, m, o);
      const space = U.clamp((this.nearestOpp(m, o) - 0.8) / 4, 0, 1);
      const prog = (this.fx(t, m.x) - this.fx(t, p.x)) / 12;
      let sc = 0.4 * lane + 0.3 * space + prog * S.fwd * (ord === 'attack' ? 1.4 : ord === 'keep' ? 0.5 : 1) - (d > 18 ? (d - 18) / 15 : 0);
      if (S.wing && (m.y < 5 || m.y > 17)) sc += S.wing * 0.6;
      if (m.isGK) sc -= 0.35;
      if (S.pivot && !m.isGK) { const F2 = FORMATIONS[t.formation].slots[m.anc != null ? m.anc : m.slot]; if (F2 && F2[1] >= 0.8) sc += S.pivot; }
      if (m.runT > 0) sc += m.runK === 'decoy' ? -0.05 : m.runK === 'chk1' ? 0 : 0.18; // 침투·서드맨·오버래핑 중인 동료 우선
      if (prog > 0.4 && lane > 0.35) { // 킬패스 시야: 상대 2명 이상을 지나는 전진 패스
        const f0 = this.fx(t, p.x), f1 = this.fx(t, m.x);
        if (o.players.filter((q) => !q.isGK && this.fx(t, q.x) > f0 + 0.3 && this.fx(t, q.x) < f1 - 0.3).length >= 2) sc += (this.stat(p, 'pas') - 75) / 100 * 0.9 + (p.tr.has('패스 마스터') ? 0.05 : 0);
      }
      // 패스 거리 지시: 짧게 = 7m 안팎 선호, 길게 = 16m 안팎·전진 선호
      if (t.passLen === 'short') sc -= Math.max(0, d - 8) * 0.045 - (d < 8 ? 0.06 : 0);
      else if (t.passLen === 'long') sc -= Math.max(0, 15 - d) * 0.05 - Math.max(0, prog) * 0.2;
      sc += S.safe * lane * (ord === 'keep' ? 1.5 : 1);
      sc += U.randn() * 0.06 * lv.passErr;
      if (sc > bs) { bs = sc; best = m; }
    }
    const ahead = this.spaceAhead(p, o);
    let ds = U.clamp(ahead / 6, 0, 1) * 0.55 * (this.stat(p, 'drb') / 78) * S.drib;
    if (pr < 1.4) ds *= 0.5;
    if (ord === 'keep') ds *= 0.6;
    if (p.carryT > 2.5) ds *= 0.5;
    if (best && bs > ds && bs > 0.2) {
      const lob = this.laneOpen(p, best, o) < 0.35 && U.dist(p.x, p.y, best.x, best.y) > 9 && Math.random() < 0.6 * S.lob * (t.passLen === 'long' ? 1.4 : t.passLen === 'short' ? 0.6 : 1);
      this.passTo(p, best, lob, lv.passErr);
      return;
    }
    this.setDribble(p, ahead);
    p.decT = 0.25 + Math.random() * 0.3;
  }
  setDribble(p, ahead) {
    const t = p.t, o = this.other(t), S = STYLES[t.style], gx = t.dir > 0 ? 44 : 0;
    let dx = gx - p.x, dy = 11 - p.y;
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    if ((S.wing || p.tr.has('측면 돌파')) && this.fx(t, p.x) < 34 && (p.y < 6 || p.y > 16)) { dx = t.dir; dy *= 0.2; }
    let ax = dx, ay = dy;
    for (const q of o.players) {
      const rx = q.x - p.x, ry = q.y - p.y, d = Math.hypot(rx, ry);
      if (d > 4.5 || d < 0.01) continue;
      if ((rx * dx + ry * dy) / d < -0.2) continue;
      const cross = rx * -dy + ry * dx;
      const w = (4.5 - d) / 4.5 * 1.2;
      if (cross > 0) { ax += dy * w; ay += -dx * w; } else { ax += -dy * w; ay += dx * w; }
    }
    if (p.y < 2 && ay < 0) ay = 0.3;
    if (p.y > 20 && ay > 0) ay = -0.3;
    const M = Math.hypot(ax, ay) || 1;
    p.mx = ax / M; p.my = ay / M;
    p.spr = ahead > 5 && p.gauge > 0.3 && (S.counter || Math.random() < (p.tr.has('스피드스타') ? 0.7 : 0.4));
  }
  restartKick(p) {
    const t = p.t, o = this.other(t), lv = this.lvOf(t);
    const rt = this.rs && this.rs.type;
    if (p.isGK && !(p.info.fk && this.setPieceShot(p))) return this.gkDistribute(p);
    if (rt === 'pen2' || (rt === 'free' && (this.shotQ(p) > 0.3 || (p.info.fk && this.setPieceShot(p) && (p.isGK || U.dist(this.ball.x, this.ball.y, p.t.dir > 0 ? PITCH.L : 0, 11) < 20))))) { this.shoot(p, this.autoPower(p), this.aiShotAim(p), Math.sqrt(lv.passErr)); return; } // 칠라베르트는 올라왔으면 무조건 직접 슛
    let best = null, bs = -9;
    for (const m of t.players) {
      if (m === p || m.isGK) continue;
      const d = U.dist(p.x, p.y, m.x, m.y);
      if (d < 2 || d > 26) continue;
      const sc = this.laneOpen(p, m, o) * 0.5 + U.clamp((this.nearestOpp(m, o) - 0.8) / 4, 0, 1) * 0.4 + (this.fx(t, m.x) - this.fx(t, p.x)) / 30 + Math.random() * 0.1;
      if (sc > bs) { bs = sc; best = m; }
    }
    if (!best) best = t.players.find((m) => m !== p);
    this.passTo(p, best, false, lv.passErr);
  }
  gkDistribute(p) {
    const t = p.t, o = this.other(t), lv = this.lvOf(t);
    const maxD = p.tr.has('롱킥 키퍼') ? 32 : 24;
    let best = null, bs = -9;
    for (const m of t.players) {
      if (m === p) continue;
      const d = U.dist(p.x, p.y, m.x, m.y);
      if (d > maxD || d < 3) continue;
      let sc = this.laneOpen(p, m, o) * 0.45 + U.clamp((this.nearestOpp(m, o) - 1) / 4, 0, 1) * 0.45 + this.fx(t, m.x) / 44 * 0.4 + Math.random() * 0.1;
      if (t.passLen === 'short') sc -= Math.max(0, d - 10) * 0.03; else if (t.passLen === 'long') sc += Math.max(0, d - 12) * 0.02;
      if (sc > bs) { bs = sc; best = m; }
    }
    if (!best) {
      let bd = 1e9;
      for (const m of t.players) { if (m === p) continue; const d = U.dist(p.x, p.y, m.x, m.y); if (d < bd) { bd = d; best = m; } }
    }
    const lob = this.laneOpen(p, best, o) < 0.4 && U.dist(p.x, p.y, best.x, best.y) > 12;
    p.hands = false;
    this.passTo(p, best, lob, lv.passErr);
  }
  // 박스 안에서 드리블하는 상대에게 몸을 던져 공 잡기
  gkSmother(p, dt) {
    const b = this.ball, c = b.owner;
    if (!c || c.t === p.t || p.state !== 'ok' || p.kcd > 0 || this.phase !== 'play') return;
    if (!inBoxF(this.fx(p.t, b.x), b.y)) return;
    const d = U.dist(p.x, p.y, b.x, b.y);
    if (d > 1.15) return;
    const lv = this.lvOf(p.t);
    const touch = d < 0.6; // 공이 키퍼 몸에 닿음
    if (Math.random() > (touch ? 14 : 4 + lv.gk * 15) * dt) return;
    p.kcd = 0.3;
    p.dive = { t: 0.5, side: Math.sign(b.y - p.y) || 1 };
    const pr = 0.5 + (touch ? 0.3 : 0) + (p.s.rea - this.stat(c, 'drb')) / 150 + lv.gk + (b.gap - 0.45) * 0.5 - (c.tr.has('드리블 마술사') ? 0.06 : 0);
    if (Math.random() < U.clamp(pr, 0.15, 0.9)) {
      c.state = 'stum'; c.st = 0.4; c.kcd = 0.4;
      this.gainBall(p);
      this.ev.push({ type: 'save', team: p.t.i });
    } else { p.state = 'fall'; p.st = 0.8; }
  }
  gkUpdate(p, dt) {
    const t = p.t, b = this.ball, o = this.other(t), ogx = t.dir > 0 ? 0 : 44;
    p.spr = false;
    const bf = this.fx(t, b.x);
    const sp = Math.hypot(b.vx, b.vy);
    const toward = !b.owner && (ogx - b.x) * b.vx > 0;
    if (toward && sp > 8 && bf < 22) {
      if (p.react > 0) { p.react -= dt; p.tx = p.x; p.ty = p.y; p.diving = false; return; }
      if (Math.abs(b.vx) > 0.1) {
        const tt = (p.x - b.x) / b.vx;
        if (tt > 0) { p.tx = p.x; p.ty = U.clamp(b.y + b.vy * tt, 8.4, 13.6); p.diving = true; return; }
      }
    }
    p.diving = false; p.react = 0;
    const sweep = p.tr.has('스위퍼 키퍼') ? 1.15 : 1;
    if (!b.owner && bf < 6 * sweep && sp < 14 && (inBoxF(bf, b.y) || sweep > 1)) {
      const oc = o.chaser, dg = U.dist(p.x, p.y, b.x, b.y), dOp = oc ? U.dist(oc.x, oc.y, b.x, b.y) : 99;
      if (dg < dOp + 1) { const [px, py] = this.predBall(0.25); p.tx = px; p.ty = py; p.spr = true; return; }
    }
    let ax = b.x - ogx, ay = b.y - 11;
    const L = Math.hypot(ax, ay) || 1;
    let dd = U.clamp(0.5 + L * 0.06, 0.5, 1.8);
    if (t.ph === 'att') dd *= 1.6;
    if (b.owner && b.owner.t !== t && bf < 9 * sweep && L < 10 * sweep) dd = Math.min(L - 1.2, 2.2 * sweep);
    let tx = ogx + ax / L * dd, ty = 11 + ay / L * dd;
    if (t.dir > 0) tx = Math.max(0.4, tx); else tx = Math.min(43.6, tx);
    p.tx = tx; p.ty = U.clamp(ty, 9.2, 12.8);
  }

  // ───── 이동 ─────
  movePlayers(dt) {
    const b = this.ball;
    for (const p of this.ps) {
      if (p.kcd > 0) p.kcd -= dt;
      if (p.ctl > 0) p.ctl -= dt;
      if (p.oneT > 0) p.oneT -= dt;
      if (p.slide > 0) p.slide -= dt;
      if (p.dive) { p.dive.t -= dt; if (p.dive.t <= 0) p.dive = null; }
      if (p.state !== 'ok') {
        p.st -= dt; if (p.st <= 0) p.state = 'ok';
        const k = Math.pow(0.03, dt); p.vx *= k; p.vy *= k;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.sprinting = false;
        continue;
      }
      let mx = p.mx, my = p.my;
      const m = Math.hypot(mx, my);
      if (m > 1) { mx /= m; my /= m; }
      if (this.phase === 'restart' && this.rs && this.rs.taker === p && this.rs.ready) { mx = 0; my = 0; }
      const want = p.spr && m > 0.3;
      if (p.glock && p.gauge > 0.25) p.glock = false;
      const sprinting = want && !p.glock && p.gauge > 0;
      p.sprinting = sprinting;
      const iron = p.tr.has('강철 체력');
      if (sprinting) { p.gauge -= dt * 0.15 * (iron ? 0.65 : 1) * (p.isGK ? 1 : this.sprDrain(p)); if (p.gauge <= 0) { p.gauge = 0; p.glock = true; } }
      else p.gauge = Math.min(1, p.gauge + dt * 0.15 * (iron ? 1.2 : 1) * (0.4 + p.stam / 160));
      const sp0 = Math.hypot(p.vx, p.vy);
      if (!p.isGK) {
        let dr = 0.06 + (sp0 > 3 ? 0.03 : 0) + (sprinting ? 0.25 : 0);
        dr *= 1.3 - this.stat(p, 'sta') / 200;
        if (iron) dr *= 0.65;
        if (p.t.captain) dr *= 0.9;
        if (p.tr.has('압박 장인') && p.t.pressers.includes(p)) dr *= 0.85;
        p.stam = Math.max(5, p.stam - dr * dt);
      } else p.stam = Math.max(5, p.stam - 0.03 * dt);
      const vmax = this.maxSpd(p, sprinting);
      const dvx = mx * vmax - p.vx, dvy = my * vmax - p.vy, dv = Math.hypot(dvx, dvy);
      const ag = b.owner === p && !p.isGK ? this.dribAgil(p) : null;
      // 꺾는 방향(원하는 속도와 지금 속도가 60도 넘게 다름)이면 민첩성 배율
      const cut = !p.isGK && sp0 > 1.5 && (mx * p.vx + my * p.vy) < Math.hypot(mx, my) * sp0 * 0.5;
      // 내가 조작하는 선수는 능력치 배율 폭을 3/4로 줄여 손에 덜 굼뜨게 (느린 선수 0.82 → 0.87배, 빠른 선수 1.16 → 1.12배)
      const uk = p === this.ctrl && !this.auto ? 0.75 : 1;
      const acc = (p.isGK ? (p.diving && this.ball.shot ? 22 * SHOT_MUL * 2 : 22) : 16 * (1 + (this.accMul(p) - 1) * uk) * (cut ? 1 + (this.cutMul(p) - 1) * uk : 1)) * (sprinting && p.tr.has('스피드스타') ? 1.15 : 1) * (ag ? ag.acc : 1) * dt;
      if (dv > acc) { p.vx += dvx / dv * acc; p.vy += dvy / dv * acc; } else { p.vx += dvx; p.vy += dvy; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const sp = Math.hypot(p.vx, p.vy);
      let tf = null;
      if (p.aimFace != null && sp < 0.6) tf = p.aimFace;
      else if (sp > 0.4) tf = Math.atan2(p.vy, p.vx);
      else if (b.owner !== p && !(p === this.ctrl && !this.auto)) tf = Math.atan2(b.y - p.y, b.x - p.x);
      if (tf != null) {
        const turn = (ag ? ag.turn : this.turnRate(p)) * dt;
        const da = U.angDiff(tf, p.face);
        p.face += U.clamp(da, -turn, turn);
      }
      p.run += sp * dt * 2.6;
      p.x = U.clamp(p.x, -0.8, 44.8); p.y = U.clamp(p.y, -0.8, 22.8);
    }
    // 겹침 방지
    const ps = this.ps;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], c = ps[j];
        const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
        if (d < 0.72 && d > 0.001) {
          // 부딪히면 피지컬 약한 쪽이 더 밀림 (60 대 90이면 약 45:55)
          const wa = a.isGK ? 1.35 : 0.6 + a.s.sta / 100, wc = c.isGK ? 1.35 : 0.6 + c.s.sta / 100, ov = 0.72 - d;
          const pa = ov * wc / (wa + wc), pc = ov * wa / (wa + wc);
          a.x -= dx / d * pa; a.y -= dy / d * pa; c.x += dx / d * pc; c.y += dy / d * pc;
        }
      }
    }
  }

  // ───── 공 ─────
  updateBall(dt) {
    const b = this.ball;
    if (b.owner) {
      const p = b.owner;
      if (p.hands) {
        b.x = p.x + Math.cos(p.face) * 0.3; b.y = p.y + Math.sin(p.face) * 0.3; b.z = 0.7;
        b.vx = p.vx; b.vy = p.vy; b.vz = 0; return;
      }
      const sp = Math.hypot(p.vx, p.vy);
      let amp = 0.16 + (92 - this.stat(p, 'drb')) / 260;
      if (p.sprinting) amp *= 1.75;
      amp *= this.stackMul([p.tr.has('드리블 마술사') ? 0.88 : 1, p.tr.has('측면 돌파') && (p.y < 4 || p.y > 18) ? 0.93 : 1].filter((x) => x < 1));
      if (!p.tr.has('탈압박')) for (const q of this.other(p.t).players) if (q.tr.has('압박 장인') && U.dist(p.x, p.y, q.x, q.y) < 2.2) { amp *= 1.08; break; }
      const sf = Math.min(1, sp / 5);
      b.ph += dt * (4 + sp * 1.8);
      const gap = 0.3 + amp * (0.5 + 0.5 * Math.sin(b.ph)) * (0.25 + 0.75 * sf);
      b.gap = gap;
      const tx = p.x + Math.cos(p.face) * gap, ty = p.y + Math.sin(p.face) * gap;
      const k = 1 - Math.exp(-22 * dt);
      b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; b.z = 0;
      b.vx = p.vx; b.vy = p.vy; b.vz = 0;
      b.roll += sp * dt;
      if (this.phase === 'play') this.boundCheck(b.x);
      return;
    }
    b.kt += dt;
    const px = b.x;
    if (b.z > 0 || b.vz > 0) {
      b.vz -= 9.8 * dt; b.z += b.vz * dt;
      const dr = Math.pow(0.86, dt); b.vx *= dr; b.vy *= dr;
      if (b.z <= 0) {
        b.z = 0;
        if (b.vz < -1.5) { b.vz = -b.vz * 0.45; b.vx *= 0.86; b.vy *= 0.86; } else b.vz = 0;
      }
    } else {
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0) { const ns = Math.max(0, sp - FR * dt); b.vx *= ns / sp; b.vy *= ns / sp; }
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.roll += Math.hypot(b.vx, b.vy) * dt;
    if (b.shot && Math.hypot(b.vx, b.vy) < (b.shot.chip ? 3 : 8)) b.shot = null;
    if (b.target && b.kt > 3) b.target = null;
    if (this.phase !== 'play' && this.phase !== 'restart') return;
    this.gkCheck(px);
    if (!b.owner) this.blockCheck();
    if (!b.owner) this.pickupCheck();
    if (!b.owner) this.boundCheck(px);
  }
  gkCheck(px) {
    const b = this.ball;
    if (b.owner) return;
    for (const t of this.teams) {
      const g = this.gk(t);
      if (!g || g.state !== 'ok' || g.kcd > 0) continue;
      const ogx = t.dir > 0 ? 0 : 44;
      if ((ogx - b.x) * b.vx <= 0) continue;
      if ((px - g.x) * (b.x - g.x) > 0) continue;
      if (this.fx(t, b.x) > 8) continue;
      const gap = Math.abs(b.y - g.y);
      const sp = Math.hypot(b.vx, b.vy);
      const aiOne = !!(b.shot && b.shot.one && b.shot.ai);
      const reach = (1.0 + g.s.rea / 100 * 0.85) * (b.shot && SHOT_MUL > 1 ? 1.13 : 1) * (aiOne ? 1.06 : 1); // 빨라진 슛만큼 다이빙 뻗기 보정
      if (b.shot && gap < reach + 1.2 && b.z < 2.8 && gap > 0.35) g.dive = { t: 0.6, side: Math.sign(b.y - g.y) || 1 };
      if (gap > reach || b.z > 2.35) continue;
      const lv = this.lvOf(t);
      const isShot = !!b.shot;
      const counted = !!b.wasShot;
      let pr;
      if (!isShot && sp < 20) pr = 0.97;
      else pr = 0.95 - gap / reach * 0.55 - Math.max(0, sp / (isShot ? SHOT_MUL : 1) - 15) / 28 - (b.z > 1.5 ? 0.1 : 0) + lv.gk + GK_ADJ + (g.s.gpos - 72) / 250 - (b.shot && b.shot.ob ? b.shot.ob : 0);
      if (isShot && b.shot) {
        const sd = b.shot.d || 0;
        if (!b.shot.one) pr += sd < 10 ? -SAVE_NEAR : SAVE_MID; // 1:1 아닌 슛: 가까우면 덜 막고, 멀면 조금 더 들어가게
        if (b.shot.ot) pr -= 0.06; // 원터치 슛은 키퍼가 자세 잡기 어려움
        if (b.shot.defl) pr -= 0.25; // 굴절된 공
      }
      if (aiOne) pr = U.clamp(pr, 0, 1) + AI_ONE_SAVE; // 특성이 많아 선방 확률이 0인 선수도 똑같이 낮아지게
      if (Math.random() < pr) {
        if (counted) { this.stats.onT[1 - t.i]++; b.wasShot = false; if (b.shotBy) this.pst(b.shotBy).ot++; this.pst(g).sv++; }
        if (isShot) this.ev.push({ type: 'save', team: t.i });
        b.x = px;
        if (!isShot || sp / SHOT_MUL < 12 || Math.random() < 0.15) {
          b.shot = null; b.target = null;
          this.gainBall(g);
        } else {
          // 앞으로 흘리는 리바운드 (페널티 지역 안쪽에 떨어지게)
          b.vx = -b.vx * (0.22 + Math.random() * 0.12); b.vy = (Math.sign(b.y - g.y) || (Math.random() < .5 ? 1 : -1)) * (1 + Math.random() * 3) + U.randn() * 0.8;
          b.vz = 1 + Math.random() * 2.5; b.z = Math.max(b.z, 0.2);
          b.last = g; b.shot = null; b.target = null; b.passer = null; g.kcd = 0.5;
          this.sfx('kick', 10);
        }
        return;
      }
    }
  }
  blockCheck() {
    const b = this.ball;
    if (!b.shot || b.z > 1.1) return;
    const sh = b.shot.by;
    for (const q of this.other(sh.t).players) {
      if (q.isGK || q.state !== 'ok' || b.tested.has(q)) continue;
      if (U.dist(q.x, q.y, b.x, b.y) < 0.5) {
        b.tested.add(q);
        if (Math.random() < 0.5) {
          if (Math.random() < 0.3) { // 굴절: 방향이 살짝 꺾여 그대로 골문 쪽으로, 키퍼는 반대로 움직이다 늦음
            const a = Math.atan2(b.vy, b.vx) + (Math.random() - 0.5) * 0.35, sp = Math.hypot(b.vx, b.vy) * 0.8;
            b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.shot.defl = true; b.last = q;
            const g = this.gk(q.t); if (g) g.react = 0.25;
            this.ev.push({ type: 'defl', x: b.x, y: b.y });
          } else this.deflect(q, 0.45);
        }
      }
    }
  }
  deflect(q, keep) {
    const b = this.ball;
    const sp = Math.hypot(b.vx, b.vy) * keep;
    const a = Math.atan2(b.vy, b.vx) + U.randn() * 1.3 + (Math.random() < .3 ? Math.PI : 0);
    b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.vz = Math.random() * 2.2; b.z = Math.max(b.z, 0.05);
    b.shot = null; b.target = null; b.passer = null; b.last = q; q.kcd = 0.2; b.wasShot = false;
    this.sfx('kick', sp);
  }
  pickupCheck() {
    const b = this.ball;
    if (b.z > 2.4) return;
    const sp = Math.hypot(b.vx, b.vy);
    let best = null, bd = 9;
    for (const p of this.ps) {
      if (p.state !== 'ok' || p.kcd > 0) continue;
      if (this.phase === 'restart' && (!this.rs || p !== this.rs.taker)) continue;
      const gkHands = p.isGK && inBoxF(this.fx(p.t, b.x), b.y);
      if (b.shot && p.isGK) continue;
      const opp = b.last && b.last.t !== p.t;
      // 직접 플레이: 내 팀 패스는 상대가 덜 끊음 (패스 성공률 약 90% 목표)
      const myPass = !this.auto && b.passer && b.passer.t.i === 0;
      const ast = opp && myPass && !gkHands;
      if (ast && b.kt < 0.18) continue; // 막 찬 공을 바로 앞 수비가 낚아채지 않게
      const r = gkHands ? 0.85 : b.target === p ? (myPass ? 0.95 : 0.8) : (p.tr.has('커버 장인') && opp ? 0.68 : 0.62) * (ast ? 0.8 : 1) * (opp && !p.isGK ? U.clamp(0.8 + (this.stat(p, 'def') - 60) / 100, 0.75, 1.15) : 1);
      const zmax = gkHands ? 2.3 : (p.tr.has('제공권') ? 1.35 : 0.95);
      if (b.z > zmax) continue;
      const d = U.dist(p.x, p.y, b.x, b.y);
      if (d > r || d > bd) continue;
      let ok;
      if (b.target === p) ok = sp < 34;
      else if (!opp) ok = sp < 26;
      else ok = sp < (ast ? 3 + this.stat(p, 'def') / 8 : 7 + this.stat(p, 'def') / 8) + (gkHands ? 12 : 0);
      if (!ok) {
        if (opp && !b.tested.has(p)) { b.tested.add(p); if (Math.random() < (ast ? 0.22 : 0.4)) { this.deflect(p, 0.5); return; } }
        continue;
      }
      best = p; bd = d;
    }
    if (best) this.gainBall(best);
  }
  gainBall(p) {
    const b = this.ball;
    const wasTeam = b.owner ? b.owner.t : (b.last ? b.last.t : null);
    if (b.passer && b.passer !== p && b.passer.t === p.t && !b.owner) {
      this.stats.passOk[p.t.i]++; this.pst(b.passer).pok++;
      // 킬패스 후보: 7m 이상 전진, 상대 필드 선수 2명 이상을 지나, 상대 진영 깊숙이(27m 이후)에서 받고, 받은 선수와 골문 사이 수비가 1명 이하.
      // 3초 안에 같은 팀 슛으로 이어져야 킬패스로 셈 (shoot 쪽에서 확정)
      const f1 = this.fx(p.t, p.x);
      if (this.phase === 'play' && b.kpx != null && f1 - b.kpx >= 7 && f1 >= 27 && this.other(p.t).players.filter((q) => !q.isGK && q.state !== 'off' && this.fx(p.t, q.x) > b.kpx + 0.3 && this.fx(p.t, q.x) < f1 - 0.3).length >= 2
        && this.other(p.t).players.filter((q) => !q.isGK && q.state !== 'off' && this.fx(p.t, q.x) > f1).length <= 1) { // 받은 뒤 골문 사이 수비가 1명 이하 = 수비 라인을 깬 패스
        this.kpPend = { t: p.t, passer: b.passer, time: this.time };
      }
    }
    // 가로채기: 상대 패스를 필드 선수가 잘라 냄
    if (b.passer && b.passer.t !== p.t && !b.owner && !b.shot && !p.isGK && this.phase === 'play') {
      this.stats.itc[p.t.i]++; this.pst(p).itc = (this.pst(p).itc || 0) + 1;
      this.ev.push({ type: 'intercept', team: p.t.i, x: p.x, y: p.y, name: p.name });
    }
    if (wasTeam && wasTeam !== p.t && this.phase === 'play') this.pst(p).rec++;
    if (this.kpPend && this.kpPend.t !== p.t) this.kpPend = null; // 공을 뺏기면 킬패스 후보 취소
    if (b.last !== p) p.assist = (b.last && b.last.t === p.t && b.passer === b.last) ? b.last : null;
    b.owner = p; b.z = 0; b.vz = 0; b.shot = null; b.wasShot = false; b.tested.clear();
    for (const q of this.ps) q.recv = null;
    b.last = p; b.target = null; b.passer = null;
    p.ctl = this.firstTouch(p);
    p.carryT = 0; p.runT = 0; p.runK = null;
    const lv = this.lvOf(p.t);
    p.decT = lv.react * (0.6 + Math.random() * 0.6) * STYLES[p.t.style].tempo + p.ctl;
    p.hands = p.isGK && inBoxF(this.fx(p.t, b.x), b.y);
    if (p.hands) p.decT = 0.8 + Math.random() * 0.7;
    p.holdT = 0;
    if (!this.auto && p === this.ctrl && ((this.queued && this.queued.one) || (this.chg && this.chg.one))) {
      p.ctl = 0; p.oneT = 0.35;
      this.ev.push({ type: 'onetouch', x: p.x, y: p.y });
    }
    if (!this.auto) {
      if (p.t.i === 0) this.setCtrl(p, true);
      else if (p.t.i === 1 && wasTeam !== p.t && this.time - this.lastSwitch > 0.3) { const n = this.nearestMine(null); if (n) this.setCtrl(n); }
    }
    if (this.phase === 'restart' && this.rs && p === this.rs.taker) { this.rs.ready = true; this.rs.t0 = 0; }
  }
  boundCheck(px) {
    const b = this.ball;
    if (b.y < -0.15 || b.y > 22.15) {
      const t = b.last ? this.other(b.last.t) : this.teams[0];
      return this.startRestart('kickin', t, U.clamp(b.x, 0.4, 43.6), b.y < 0 ? 0.05 : 21.95);
    }
    if (b.x < 0 || b.x > 44) {
      const side = b.x < 0 ? 0 : 44;
      // 골대·크로스바
      const post = b.z < 2.1 && (Math.abs(b.y - 9.5) < 0.14 || Math.abs(b.y - 12.5) < 0.14);
      const bar = b.y > 9.5 && b.y < 12.5 && Math.abs(b.z - 2.03) < 0.1;
      if ((post || bar) && Math.abs(b.vx) > 2 && !b.owner) {
        b.x = side === 0 ? 0.05 : 43.95; b.vx = -b.vx * 0.55; b.vy += U.randn() * 2;
        if (bar) b.vz = -Math.abs(b.vz) * 0.5;
        b.shot = null;
        this.sfx('post'); this.ev.push({ type: 'post' });
        return;
      }
      const def = this.teams.find((t) => (t.dir > 0 ? 0 : 44) === side);
      const att = this.other(def);
      if (b.y > 9.5 && b.y < 12.5 && b.z < 2) return this.scoreGoal(att, def);
      if (b.last && b.last.t === def) return this.startRestart('corner', att, side === 0 ? 0.3 : 43.7, b.y < 11 ? 0.3 : 21.7);
      return this.startRestart('goalkick', def, 0, 11);
    }
  }

  // ───── 재개 ─────
  startRestart(type, t, x, y) {
    const b = this.ball;
    b.owner = null; b.vx = b.vy = b.vz = 0; b.z = 0; b.shot = null; b.target = null; b.passer = null;
    this.phase = 'restart';
    this.chg = null; this.queued = null;
    this.applySubs();
    let taker;
    if (type === 'goalkick') {
      taker = this.gk(t);
      const gx = t.dir > 0 ? 1.2 : 42.8;
      taker.x = gx; taker.y = 11; taker.vx = taker.vy = 0; taker.state = 'ok';
      taker.face = t.dir > 0 ? 0 : Math.PI;
      b.x = gx; b.y = 11;
      this.rs = { type, t, x: gx, y: 11, taker, t0: 0, ready: false };
      this.gainBall(taker); taker.hands = true; taker.decT = 1.0 + Math.random() * 0.5;
      if (taker === this.ctrl) taker.aimFace = taker.face;
    } else {
      b.x = x; b.y = y;
      let bd = 1e9;
      if (type === 'pen2') {
        // 제2 페널티킥: 슛 가장 좋은 필드 선수가 10m 지점에서, 나머지는 공 뒤 5m 밖
        taker = t.players.filter((p) => !p.isGK).sort((a2, c2) => this.spKey(c2) - this.spKey(a2))[0];
        const o = this.other(t), gk = this.gk(o), lim = this.fx(t, x) - 5;
        for (const p of this.ps) {
          if (p === taker || p === gk) continue;
          const f = this.fx(t, p.x);
          if (f > lim) p.x = this.wx(t, lim - Math.random() * 3);
        }
        if (gk) { gk.x = this.wx(o, 0.5); gk.y = 11; gk.vx = gk.vy = 0; }
        taker.x = x - t.dir * 0.7; taker.y = 11; taker.vx = taker.vy = 0; taker.face = t.dir > 0 ? 0 : Math.PI;
      } else {
        for (const p of t.players) { if (p.isGK) continue; const d = U.dist(p.x, p.y, x, y); if (d < bd) { bd = d; taker = p; } }
        // 골문 20m 안 프리킥은 세트피스 키커가 직접 참
        const kk = type === 'free' && U.dist(x, y, t.dir > 0 ? PITCH.L : 0, 11) < 20 && t.players.find((p) => (!p.isGK || p.info.fk) && p.tr.has('세트피스 키커'));
        if (kk) taker = kk; // 직접 걸어가서 참 (칠라베르트는 골문을 비우고 올라옴)
      }
      this.rs = { type, t, x, y, taker, t0: 0, ready: false };
      if (t.i === 0 && !this.auto) this.setCtrl(taker);
      for (const p of this.ps) p.aiT = Math.random() * 0.1; // 다음 판단을 0.1초에 나눠서 (한 프레임에 몰리지 않게)
    }
    this.sfx('whistle');
    this.ev.push({ type: 'restart', kind: type, team: t.i });
  }
  updateRestart(dt) {
    const rs = this.rs; if (!rs) return;
    rs.t0 += dt;
    const p = rs.taker, b = this.ball;
    if (!rs.ready) {
      const d = U.dist(p.x, p.y, b.x, b.y);
      if (d < 0.6 || rs.t0 > (p.isGK ? 5.5 : 3)) { // 골키퍼가 멀리서 올라오면 조금 더 기다림
        if (d >= 0.6) { const a = Math.atan2(p.y - b.y, p.x - b.x); p.x = b.x + Math.cos(a) * 0.5; p.y = b.y + Math.sin(a) * 0.5; }
        p.state = 'ok';
        this.gainBall(p);
        const inward = rs.type === 'pen2' ? (rs.t.dir > 0 ? 0 : Math.PI) : Math.atan2(11 - b.y, 22 - b.x);
        p.face = inward; p.aimFace = p === this.ctrl ? inward : null;
        b.x = rs.x; b.y = rs.y;
      } else if (p === this.ctrl && !this.auto) {
        p.mx = (b.x - p.x) / d; p.my = (b.y - p.y) / d; p.spr = d > 3;
      }
    } else {
      b.x = rs.x; b.y = rs.y;
      if (p.hands) { b.x = p.x + Math.cos(p.face) * .3; b.y = p.y + Math.sin(p.face) * .3; }
      if (p === this.ctrl && !this.auto && !p.isGK && rs.t0 > 7) this.restartKick(p);
    }
  }
  kickoff(ti) {
    const b = this.ball;
    this.applySubs();
    for (const t of this.teams) {
      const F = FORMATIONS[t.formation].slots;
      for (const p of t.players) {
        let f, y;
        if (p.isGK) { f = 1.0; y = 11; } else { const s = F[p.slot]; f = Math.min(19.5, s[0] * 44 + 2); y = 11 + (s[2] - 0.5) * 22 * 0.85; }
        p.x = this.wx(t, f); p.y = y; p.vx = p.vy = 0; p.face = t.dir > 0 ? 0 : Math.PI;
        p.state = 'ok'; p.dive = null; p.runT = 0; p.hands = false; p.aimFace = null; p.mx = p.my = 0; p.react = 0; p.diving = false;
        p.tx = p.x; p.ty = p.y;
      }
    }
    const t = this.teams[ti];
    const FS = FORMATIONS[t.formation].slots;
    const fw = t.players.filter((p) => !p.isGK).sort((a, c) => FS[c.slot][1] - FS[a.slot][1]);
    const tk = fw[0], mate = fw[1];
    tk.x = this.wx(t, 21.55); tk.y = 11;
    mate.x = this.wx(t, 19.3); mate.y = 13.6;
    for (const p of this.other(t).players) {
      const d = U.dist(p.x, p.y, 22, 11);
      if (d < 3.4) { const k = 3.4 / Math.max(d, 0.01); p.x = 22 + (p.x - 22) * k; p.y = 11 + (p.y - 11) * k; }
      if (this.fx(p.t, p.x) > 21.5) p.x = this.wx(p.t, 21.5);
    }
    b.owner = null; b.x = 22; b.y = 11; b.z = 0; b.vx = b.vy = b.vz = 0;
    b.shot = b.target = b.passer = null; b.last = null;
    this.chg = null; this.queued = null;
    this.phase = 'restart';
    this.rs = { type: 'kickoff', t, x: 22, y: 11, taker: tk, t0: 0, ready: false };
    if (!this.auto) { if (t.i === 0) this.setCtrl(tk); else this.setCtrl(this.nearestMine(null)); }
    this.gainBall(tk);
    tk.face = t.dir > 0 ? Math.PI * 0.85 : -Math.PI * 0.15;
    if (tk === this.ctrl) tk.aimFace = tk.face;
    tk.decT = 0.9 + Math.random() * 0.4;
    this.ev.push({ type: 'kickoff', team: ti });
  }
  applySubs() {
    for (const t of this.teams) {
      if (!t.subs.length) continue;
      for (const s of t.subs) {
        const k = t.players.findIndex((p) => p.idx === s.out);
        const bi = t.bench.indexOf(s.in);
        if (k < 0 || bi < 0) continue;
        const old = t.players[k];
        t.stam[old.idx] = old.stam;
        const np = this.mkPlayer(t, s.in);
        np.x = old.x; np.y = old.y; np.face = old.face; np.slot = s.slot != null ? s.slot : old.slot;
        t.players[k] = np;
        t.bench.splice(bi, 1, old.idx);
        if (this.ctrl === old) this.ctrl = np;
        if (this.ball.owner === old) this.ball.owner = np;
        if (this.ball.last === old) this.ball.last = np;
        this.ev.push({ type: 'sub', team: t.i, out: old.name, in: np.name });
      }
      t.subs = [];
      // 교체하면서 자리도 바꾼 경우: 남아 있던 선수들의 예약된 자리 이동
      if (t.pend) {
        for (const k of Object.keys(t.pend)) { const p = t.players.find((q) => q.idx === +k); if (p && !p.isGK) p.slot = t.pend[k]; }
        t.pend = {};
      }
      const fs = t.players.filter((p) => !p.isGK).map((p) => p.slot);
      if (new Set(fs).size !== fs.length) this.assignSlots(t);
      for (const p of t.players) p.aiT = Math.random() * 0.1;
    }
    this.ps = this.all();
  }
  setTactic(ti, formation, style) {
    const t = this.teams[ti];
    if (formation) t.formation = formation;
    if (style) t.style = style;
    if (formation) { this.assignSlots(t); t.pend = {}; for (const s of t.subs) s.slot = null; }
  }

  // ───── 골·하프 ─────
  scoreGoal(att, def) {
    const b = this.ball;
    const own = !!(b.last && b.last.t === def);
    const scorer = b.last;
    const assist = !own && scorer && scorer.assist ? scorer.assist : null;
    const before = this.score.slice();
    this.score[att.i]++;
    if (!own && b.wasShot) { this.stats.onT[att.i]++; if (b.shotBy) this.pst(b.shotBy).ot++; }
    b.wasShot = false;
    if (!own && scorer) this.pst(scorer).g++;
    if (assist) this.pst(assist).a++;
    const side = b.x < 22 ? 0 : 44;
    b.x = side === 0 ? -0.6 : 44.6; b.vx = b.vy = b.vz = 0; b.z = 0; b.owner = null; b.shot = null;
    const el = Math.max(0, Math.min(this.halfLen, this.halfLen - this.clock));
    const g = {
      team: att.i, own, scorer: scorer ? scorer.name : '-', scorerIdx: scorer ? scorer.idx : -1, scorerTeam: scorer ? scorer.t.i : att.i,
      assist: assist ? assist.name : null, assistIdx: assist ? assist.idx : -1, half: this.half, el, label: (this.half === 1 ? '전반 ' : '후반 ') + U.fmtTime(el),
      score: this.score.slice(), before,
    };
    const me = att.i, op = 1 - me, s = this.score;
    const nth = this.goals.filter((x) => x.team === me).length + 1;
    const hat = !own && this.goals.filter((x) => !x.own && x.team === me && x.scorerIdx === g.scorerIdx).length === 2;
    let kind = 'normal';
    if (s[me] === s[op]) kind = 'equal';
    if (hat) kind = 'hat';
    if (s[me] === s[op] + 1 && this.trailed[me]) kind = 'comeback';
    if (this.half === 2 && this.clock <= 10 && s[me] >= s[op]) kind = 'theater';
    g.kind = kind; g.nth = nth; g.hat = hat;
    this.goals.push(g);
    if (s[0] < s[1]) this.trailed[0] = true;
    if (s[1] < s[0]) this.trailed[1] = true;
    this.phase = 'goal';
    this.concede = def.i;
    this.chg = null; this.queued = null;
    this.ev.push({ type: 'goal', g });
    this.sfx('goal');
  }
  afterGoal() {
    if (this.phase !== 'goal') return;
    if (this.clock <= 0) { this.phase = 'play'; this.endHalf(); return; }
    this.kickoff(this.concede);
  }
  endHalf() {
    this.sfx('whistleEnd');
    this.chg = null; this.queued = null;
    if (this.half === 1) { this.phase = 'halftime'; this.ev.push({ type: 'half' }); }
    else { this.phase = 'end'; this.ev.push({ type: 'end' }); }
  }
  secondHalf() {
    this.half = 2; this.clock = this.halfLen;
    // 컴퓨터 팀: 후반 시작 때 가장 지친 선수 2명 교체 (예약해 둔 교체가 있으면 그것 포함 2명까지)
    const at = this.teams[1];
    if (at) {
      at.aiSubN = at.aiSubN || 0;
      const used = new Set(at.subs.flatMap((s) => [s.out, s.in]));
      for (let k = at.subs.length; k < 2 && at.aiSubN < 3; k++) { const s = this.aiPickSub(at, 'half', used); if (!s) break; at.subs.push(s); used.add(s.out); used.add(s.in); at.aiSubN++; }
    }
    for (const t of this.teams) t.fouls = 0;
    for (const t of this.teams) t.dir = -t.dir;
    this.kickoff(1 - this.first);
  }
  // 선수별 평점 (10점 만점, 기본 6.0)
  ratings() {
    const out = [[], []];
    const diff = this.score[0] - this.score[1];
    for (const t of this.teams) {
      const conc = this.score[1 - t.i], res = Math.sign(t.i === 0 ? diff : -diff);
      for (const k of Object.keys(t.mins)) {
        const min = t.mins[k]; if (min < 5) continue;
        const info = playerInfo(t.code, +k);
        const s = (t.pst && t.pst[k]) || { g: 0, a: 0, sh: 0, ot: 0, ps: 0, pok: 0, tk: 0, tkf: 0, rec: 0, sv: 0 };
        const share = Math.min(1, min / (this.halfLen * 2));
        let r = 6.0 + s.g * 1.0 + s.a * 0.6 + s.ot * 0.12 - (s.sh - s.ot) * 0.05 + s.pok * 0.03 - (s.ps - s.pok) * 0.08 + s.tk * 0.25 - s.tkf * 0.05 + s.rec * 0.06 + (s.itc || 0) * 0.06 + (s.kp || 0) * 0.3;
        if (info.isGK) r += s.sv * 0.35 - conc * 0.3 + (conc === 0 ? 0.6 : 0);
        else if (info.pos === 'DF') r += conc === 0 ? 0.4 * share : -conc * 0.08 * share;
        r += res * 0.3 * share;
        r = Math.round(U.clamp(r, 3, 10) * 10) / 10;
        out[t.i].push({ idx: +k, name: info.name, pos: info.pos, isGK: info.isGK, r, s, min });
      }
      out[t.i].sort((a, b) => b.r - a.r);
    }
    return out;
  }
  // 경기 후 출전 시간 기록 (토너먼트 피로)
  minutes(ti) { return this.teams[ti].mins; }
}
