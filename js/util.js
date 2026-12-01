// 공통 도우미
const U = {
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a = 0, b = 1) => a + Math.random() * (b - a),
  randn() {
    let u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  },
  dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
  angDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  },
  hex2rgb(h) {
    h = h.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  },
  colorDist(a, b) {
    const x = U.hex2rgb(a), y = U.hex2rgb(b);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  },
  pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },
  fmtTime(s) {
    s = Math.max(0, Math.ceil(s));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  },
  esc: (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  store: {
    get(k, def) {
      try { const v = localStorage.getItem('futsal.' + k); return v ? JSON.parse(v) : def; } catch (e) { return def; }
    },
    set(k, v) { try { localStorage.setItem('futsal.' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('futsal.' + k); } catch (e) {} },
  },
};

// 선수 외형: look = 피부(0 밝음~4 어두움)×10 + 머리(0 검정,1 짙은갈색,2 갈색,3 금발,4 붉은색,5 삭발)
U.SKIN = [['#F5D3B3', '#D2AC88'], ['#EDC69E', '#C9A178'], ['#D2A077', '#AA7A54'], ['#9A6848', '#764C33'], ['#654131', '#4A2E22']];
U.HAIR = [['#2B2626', '#171414'], ['#4B3527', '#30211A'], ['#7A5232', '#563820'], ['#D0B26A', '#A38646'], ['#B25E30', '#7F4120']];
U.lookCols = (look) => {
  const v = Math.max(0, look | 0), sk = U.SKIN[Math.min(4, Math.floor(v / 10) % 10)], hi = v % 10;
  const dk = (h) => '#' + U.hex2rgb(h).map((c) => Math.round(c * 0.8).toString(16).padStart(2, '0')).join('');
  const hr = U.HAIR[hi] || [sk[1], dk(sk[1])];
  return { skin: sk[0], skinD: sk[1], hair: hr[0], hairD: hr[1] };
};

// 선수 데이터 래퍼
// 레전드는 번호 100번부터 (LEGENDS[code][idx - 100])
function isLeg(idx) { return idx >= LEG_BASE; }
function legIdxs(code) { return (LEGENDS[code] || []).map((_, k) => LEG_BASE + k); }
function playerInfo(code, idx) {
  const leg = idx >= LEG_BASE;
  const r = leg ? LEGENDS[code][idx - LEG_BASE] : TEAMS[code].players[idx];
  const isGK = r[0] === 'GK';
  const s = r[2];
  return {
    code, idx, pos: r[0], name: r[1], isGK,
    stats: isGK ? { rea: s[0], gpos: s[1], kick: s[2] } : { spd: s[0], drb: s[1], pas: s[2], sho: s[3], def: s[4], sta: s[5] },
    raw: s, traits: r[3], foot: r[4], wf: r[5], footUnsure: !!r[6], bench: !!r[7], look: r[8],
    ovr: playerOvr(r), legend: leg, role: leg ? r[10] : null, fk: leg && !!r[11], desc: leg ? r[12] || null : null,
  };
}
function playerOvr(r) {
  if (r[9] != null) return r[9]; // 종합 능력치: EA SPORTS FC 27 기준 고정값
  const W = { DF: [.20, .05, .15, 0, .45, .15], MF: [.15, .20, .30, .10, .10, .15], FW: [.25, .25, .10, .30, 0, .10], GK: [.5, .35, .15] };
  const w = W[r[0]];
  return Math.round(r[2].reduce((a, v, i) => a + v * w[i], 0));
}
function footLabel(p) {
  const f = p.foot === 'B' ? '양발' : p.foot === 'L' ? '왼발' : '오른발';
  return f + (p.footUnsure ? '?' : '');
}
const POS_RANK = { GK: 0, DF: 1, MF: 2, FW: 3 };
