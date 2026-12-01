// 승부차기 선수 그림(2D 다듬기)과 동작
// - 몸을 근육 윤곽이 있는 한 덩어리로 그리고, 부위별 레이어에 안쪽 그림자(가장자리 어둡게·그림자 쪽·조명 쪽 테두리 빛)를 넣어 입체감
// - 사파리에서도 되도록 캔버스 그림자 + 합성(source-atop)으로만 구현
// - 키커: 도움닫기 → 디딤발·백스윙 → 임팩트 → 팔로스루, 키퍼: 스플릿 스텝 → 웅크림 → 도약 → 다이빙. 결과(골/선방)에 맞춰 다이빙 목표점을 정함
'use strict';
const PKF = (() => {
  const P = (x, y) => ({ x, y });
  const lerp = (a, b, t) => a + (b - a) * t;
  const lp = (a, b, t) => P(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
  const nrm = (x, y) => { const l = Math.hypot(x, y) || 1; return P(x / l, y / l); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ── 경로 (그리면서 범위도 기록)
  let BB = null;
  const track = (p) => { if (p.x < BB[0]) BB[0] = p.x; if (p.y < BB[1]) BB[1] = p.y; if (p.x > BB[2]) BB[2] = p.x; if (p.y > BB[3]) BB[3] = p.y; };
  function smooth(pts, closed) {
    const path = new Path2D(), n = pts.length;
    const get = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    pts.forEach(track);
    path.moveTo(pts[0].x, pts[0].y);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      path.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
    }
    if (closed) path.closePath();
    return path;
  }
  function ell(c, rx, ry, rot) { const p = new Path2D(); p.ellipse(c.x, c.y, rx, ry, rot || 0, 0, Math.PI * 2); track(P(c.x - rx, c.y - rx)); track(P(c.x + rx, c.y + rx)); track(P(c.x - ry, c.y - ry)); track(P(c.x + ry, c.y + ry)); return p; }

  // 세 관절(a-b-c)을 따라 굵기 프로필로 윤곽 점. prof: [t(0~2), 바깥 반폭, 안쪽 반폭]
  function limbSides(a, b, c, prof, s, flip, t0, t1) {
    const d1 = nrm(b.x - a.x, b.y - a.y), d2 = nrm(c.x - b.x, c.y - b.y), n1 = P(-d1.y, d1.x), n2 = P(-d2.y, d2.x);
    const at = (t) => (t <= 1 ? lp(a, b, t) : lp(b, c, t - 1));
    const nAt = (t) => { const k = clamp((t - 0.82) / 0.36, 0, 1); return nrm(lerp(n1.x, n2.x, k), lerp(n1.y, n2.y, k)); };
    const wAt = (t) => {
      for (let i = 0; i < prof.length - 1; i++) if (t <= prof[i + 1][0]) { const u = (t - prof[i][0]) / (prof[i + 1][0] - prof[i][0]); return [lerp(prof[i][1], prof[i + 1][1], u), lerp(prof[i][2], prof[i + 1][2], u)]; }
      const l = prof[prof.length - 1]; return [l[1], l[2]];
    };
    const out = [], inn = [], N = 16, sg = flip ? -1 : 1;
    for (let i = 0; i <= N; i++) {
      const t = lerp(t0, t1, i / N), p = at(t), n = nAt(t), w = wAt(t);
      out.push(P(p.x + n.x * w[0] * s * sg, p.y + n.y * w[0] * s * sg));
      inn.push(P(p.x - n.x * w[1] * s * sg, p.y - n.y * w[1] * s * sg));
    }
    return { out, inn };
  }
  const limbPath = (a, b, c, prof, s, flip, t0 = 0, t1 = 2) => { const L = limbSides(a, b, c, prof, s, flip, t0, t1); return smooth(L.out.concat(L.inn.slice().reverse()), true); };
  const LEG = [[0, 9.6, 8.6], [0.25, 10, 8.4], [0.6, 8.8, 7.6], [0.92, 6.7, 6.2], [1, 6.3, 5.9], [1.12, 6.8, 6.1], [1.3, 7.4, 6.6], [1.6, 5.4, 4.8], [1.85, 4, 3.7], [2, 3.8, 3.5]];
  const ARM = [[0, 7.2, 6.6], [0.2, 6.9, 6.1], [0.6, 5.7, 5.2], [0.95, 4.5, 4.3], [1.15, 5.1, 4.7], [1.5, 4.3, 3.9], [2, 3.3, 3.1]];
  const sp = (pr, k) => pr.map(([t, a, b]) => [t, a * k, b * k]);

  // 몸통 (어깨선·골반선 사이 곡선)
  function torso(J, s, pad) {
    const sh = lp(J.shL, J.shR, 0.5), hp = lp(J.hipL, J.hipR, 0.5);
    const ax = nrm(sh.x - hp.x, sh.y - hp.y), px = P(-ax.y, ax.x);
    const sl = Math.sign((J.shL.x - sh.x) * px.x + (J.shL.y - sh.y) * px.y) || 1;
    const ext = (p, c, k) => { const d = nrm(p.x - c.x, p.y - c.y); return P(p.x + d.x * k * s, p.y + d.y * k * s); };
    const up = (p, k) => P(p.x + ax.x * k * s, p.y + ax.y * k * s);
    const side = (L) => {
      const shp = L ? J.shL : J.shR, hpp = L ? J.hipL : J.hipR, sg = L ? sl : -sl;
      const shTip = up(ext(shp, sh, 4 + (pad || 0)), 1.5), hipE = ext(hpp, hp, 7.5);
      const inward = (p, k) => P(p.x - px.x * sg * k * s, p.y - px.y * sg * k * s);
      return { neck: up(lp(sh, shp, 0.16), 9), trap: up(lp(sh, shp, 0.45), 6.5), shTip, arm: inward(lp(shTip, hipE, 0.16), 1.5), lat: inward(lp(shTip, hipE, 0.42), 0.6), waist: inward(lp(shTip, hipE, 0.74), 2.2), hipE };
    };
    const A = side(true), B = side(false), hem = P(hp.x - ax.x * 6 * s, hp.y - ax.y * 6 * s);
    const pts = [A.neck, A.trap, A.shTip, A.arm, A.lat, A.waist, A.hipE, lp(A.hipE, hem, 0.5), hem, lp(B.hipE, hem, 0.5), B.hipE, B.waist, B.lat, B.arm, B.shTip, B.trap, B.neck, up(sh, 7.5)];
    return { path: smooth(pts, true), pts, sh, hp, ax, px, H: Math.hypot(sh.x - hp.x, sh.y - hp.y) / s };
  }
  function headShape(c, ax, px, s, front) {
    const q = (dx, dy) => P(c.x + (px.x * dx + ax.x * dy) * s, c.y + (px.y * dx + ax.y * dy) * s);
    const pts = front
      ? [q(0, 12.4), q(6.6, 10.8), q(9.4, 5.4), q(9.2, -0.6), q(7.8, -6.2), q(4.6, -10), q(0, -11.8), q(-4.6, -10), q(-7.8, -6.2), q(-9.2, -0.6), q(-9.4, 5.4), q(-6.6, 10.8)]
      : [q(0, 12.8), q(7.2, 11), q(10, 5.2), q(9.8, -1.5), q(8.2, -7), q(5, -10.6), q(0, -11.4), q(-5, -10.6), q(-8.2, -7), q(-9.8, -1.5), q(-10, 5.2), q(-7.2, 11)];
    return { path: smooth(pts, true), q };
  }
  // 신발: 발목에서 다리 방향으로
  function boot(k, a, s, len, w) {
    const d = nrm(a.x - k.x, a.y - k.y), toe = P(a.x + d.x * len * s, a.y + d.y * len * s);
    const path = smooth([P(a.x - d.y * w * s, a.y + d.x * w * s), P(toe.x - d.y * (w - 0.6) * s, toe.y + d.x * (w - 0.6) * s), P(toe.x + d.x * 2.6 * s, toe.y + d.y * 2.6 * s), P(toe.x + d.y * (w - 0.6) * s, toe.y - d.x * (w - 0.6) * s), P(a.x + d.y * w * s, a.y - d.x * w * s), P(a.x - d.x * 2 * s, a.y - d.y * 2 * s)], true);
    return { path, d, toe };
  }

  // ── 레이어: 납작하게 칠한 뒤 안쪽 그림자 3가지 + 바깥 그림자로 합성
  let CL = null, CO = null;
  function canv(w, h) {
    const mk = () => { const c = document.createElement('canvas'); c.width = 8; c.height = 8; return c; };
    if (!CL) { CL = mk(); CO = mk(); }
    for (const c of [CL, CO]) if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  }
  const FX = [[-2.6, -3.4, 6, 'rgba(3,14,10,.62)'], [1.4, 1.8, 1.1, 'rgba(255,243,214,.6)']]; // 그림자 쪽(가장자리 포함) · 조명 쪽 테두리 빛
  let Q = 2; // 그림 품질: 2 전부, 1 음영 1번·저해상도, 0 음영 없음 (느린 기기면 자동으로 낮춤)
  function begin() { BB = [1e9, 1e9, -1e9, -1e9]; return []; }
  // 체크무늬 상의(크로아티아): 팀 색 + 흰 칸, 8px 격자
  const CHK = {};
  function chkPat(ctx, col) {
    if (!CHK[col]) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 16, 16); x.fillStyle = '#F2F2F2'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8); CHK[col] = c; }
    return ctx.createPattern(CHK[col], 'repeat');
  }
  // 세로 줄무늬 유니폼
  const STR = {};
  function strPat(ctx, col, sc) {
    const k = col + sc;
    if (!STR[k]) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 16, 16); x.fillStyle = sc; x.fillRect(8, 0, 8, 16); STR[k] = c; }
    return ctx.createPattern(STR[k], 'repeat');
  }
  function flush(G, k0, items, opt) {
    if (!items.length || BB[0] > BB[2]) return;
    const k = Math.min(k0, Q >= 2 ? 2 : 1.25); // 사람 그림은 최대 2배 해상도로 (휴대폰 부담 줄이기)
    const pad = 9, bx = Math.floor(BB[0] - pad), by = Math.floor(BB[1] - pad);
    const bw = Math.ceil(BB[2] - BB[0] + pad * 2), bh = Math.ceil(BB[3] - BB[1] + pad * 2);
    const W = Math.ceil(bw * k), H = Math.ceil(bh * k);
    canv(W, H);
    const l = CL.getContext('2d'), o = CO.getContext('2d');
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.shadowColor = 'rgba(0,0,0,0)'; l.clearRect(0, 0, W, H);
    l.setTransform(k, 0, 0, k, -bx * k, -by * k);
    for (const it of items) {
      l.globalAlpha = it.alpha == null ? 1 : it.alpha;
      if (it.text) {
        l.save(); l.translate(it.x, it.y); l.rotate(it.rot || 0); if (it.sx) l.scale(it.sx, 1);
        l.font = it.font; l.fillStyle = it.fill; l.textAlign = 'center'; l.textBaseline = 'middle'; l.fillText(it.text, 0, 0); l.restore();
      } else if (it.stroke) { l.strokeStyle = it.stroke; l.lineWidth = it.lw; l.lineCap = 'round'; l.stroke(it.p); }
      else { l.fillStyle = it.fill.chk ? chkPat(l, it.fill.chk) : it.fill.str ? strPat(l, it.fill.str[0], it.fill.str[1]) : it.fill; l.fill(it.p); }
    }
    l.globalAlpha = 1;
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H); o.fillStyle = '#000'; o.fillRect(0, 0, W, H);
    o.globalCompositeOperation = 'destination-out'; o.setTransform(k, 0, 0, k, -bx * k, -by * k);
    for (const it of items) if (it.p && it.fill && !it.thin) o.fill(it.p);
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over';
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-atop';
    for (const [dx, dy, bl, col] of (Q >= 2 ? FX : Q === 1 ? FX.slice(0, 1) : [])) { l.shadowColor = col; l.shadowBlur = bl * k; l.shadowOffsetX = dx * k; l.shadowOffsetY = dy * k; l.drawImage(CO, 0, 0, W, H, 0, 0, W, H); }
    l.shadowColor = 'rgba(0,0,0,0)'; l.shadowBlur = 0; l.shadowOffsetX = 0; l.shadowOffsetY = 0; l.globalCompositeOperation = 'source-over';
    G.save();
    if (opt && opt.alpha != null) G.globalAlpha = opt.alpha;
    if (Q >= 2 && (!opt || opt.ds !== false)) { G.shadowColor = 'rgba(0,0,0,.4)'; G.shadowBlur = 3 * k0; G.shadowOffsetX = 1.5 * k0; G.shadowOffsetY = 2.5 * k0; }
    G.drawImage(CL, 0, 0, W, H, bx, by, W / k, H / k);
    G.restore();
  }

  // ── 포즈: 키프레임 사이를 속도가 끊기지 않게 보간
  function poseAt(keys, t) {
    const n = keys.length;
    if (t <= keys[0].t) return keys[0];
    if (t >= keys[n - 1].t) return keys[n - 1];
    let i = 0; while (keys[i + 1].t < t) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
    const dt = k2.t - k1.t, u = (t - k1.t) / dt, u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const tan = (a, b, va, vb) => (b.t > a.t ? (vb - va) / (b.t - a.t) : 0);
    const H = (v0, v1, v2, v3) => {
      const m1 = i === 0 || k1.hold ? 0 : tan(k0, k2, v0, v2) * 0.85, m2 = i + 2 >= n || k2.hold ? 0 : tan(k1, k3, v1, v3) * 0.85;
      return h00 * v1 + h10 * dt * m1 + h01 * v2 + h11 * dt * m2;
    };
    const j = {};
    for (const k of Object.keys(k1.j)) j[k] = [H(k0.j[k][0], k1.j[k][0], k2.j[k][0], k3.j[k][0]), H(k0.j[k][1], k1.j[k][1], k2.j[k][1], k3.j[k][1])];
    const r = {}; for (const k of ['x', 'y', 'rot', 's']) r[k] = H(k0.root[k], k1.root[k], k2.root[k], k3.root[k]);
    if (k2.arc) r.y -= Math.sin(Math.PI * u) * k2.arc;
    return { root: r, j, back: (u < 0.5 ? k1 : k2).back };
  }
  function toScreen(pose) {
    const { x, y, rot, s } = pose.root, c = Math.cos(rot), n = Math.sin(rot), J = {};
    for (const k in pose.j) { const [lx, ly] = pose.j[k]; J[k] = P(x + (lx * c - ly * n) * s, y + (lx * n + ly * c) * s); }
    return J;
  }
  const mod = (b, ch) => Object.assign({}, b, ch);
  // 좌우 반전 (이름의 L/R 바꾸고 x 부호 반대)
  function mirJ(j) { const o = {}; for (const n in j) { const m = n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n; o[m] = [-j[n][0], j[n][1]]; } return o; }

  // ── 골키퍼 자세들 (화면 왼쪽으로 날 때 기준, 오른쪽은 반전)
  const G_READY = { hipL: [-10, 0], hipR: [10, 0], kneeL: [-18, 31], kneeR: [18, 31], ankL: [-16.5, 56], ankR: [16.5, 56], shL: [-19, -50], shR: [19, -50], elL: [-33, -25], elR: [33, -25], wrL: [-30, -7], wrR: [30, -7], head: [0, -70] };
  const G_SPLIT = mod(G_READY, { kneeL: [-15, 32], kneeR: [15, 32], ankL: [-14, 58], ankR: [14, 58], elL: [-36, -27], elR: [36, -27], wrL: [-36, -9], wrR: [36, -9] });
  const G_LOAD = mod(G_READY, { kneeL: [-23, 24], kneeR: [22, 25], ankL: [-20, 49], ankR: [19, 49], shL: [-19, -46], shR: [19, -46], head: [0, -65], elL: [-35, -19], elR: [34, -19], wrL: [-33, 1], wrR: [32, 1] });
  const G_PUSH = mod(G_READY, { kneeL: [-17, 26], ankL: [-22, 47], kneeR: [16, 32], ankR: [20, 60], shL: [-18, -50], shR: [18, -50], elL: [-30, -62], wrL: [-36, -84], elR: [22, -66], wrR: [18, -90], head: [-3, -70] });
  const G_DIVE = mod(G_READY, { shL: [-17, -53], shR: [17, -53], elL: [-11, -79], elR: [11, -79], wrL: [-7, -100], wrR: [7, -100], head: [-1, -71], kneeR: [9, 31], ankR: [8, 60], kneeL: [-13, 28], ankL: [-6, 51] });
  const G_FALL = mod(G_READY, { shL: [-17, -52], shR: [17, -52], elL: [-16, -76], elR: [8, -77], wrL: [-15, -95], wrR: [4, -96], head: [-2, -71], kneeR: [11, 31], ankR: [8, 58], kneeL: [-14, 28], ankL: [-6, 50] });
  const G_LAND = mod(G_READY, { shL: [-17, -52], shR: [17, -52], elL: [-20, -74], elR: [10, -76], wrL: [-22, -92], wrR: [6, -94], head: [-3, -70], kneeR: [14, 30], ankR: [6, 56], kneeL: [-14, 30], ankL: [-10, 54] });
  const G_UP = mod(G_READY, { kneeL: [-12, 30], kneeR: [12, 30], ankL: [-11, 56], ankR: [12, 57], shL: [-17, -52], shR: [17, -52], elL: [-13, -78], elR: [13, -78], wrL: [-8, -99], wrR: [8, -99], head: [0, -71] });
  const G_CHEST = mod(G_READY, { kneeL: [-17, 30], kneeR: [17, 30], ankL: [-16, 55], ankR: [16, 55], elL: [-24, -36], elR: [24, -36], wrL: [-9, -50], wrR: [9, -50], head: [0, -69] });
  const G_BLOCK = mod(G_READY, { kneeL: [-26, 16], kneeR: [26, 16], ankL: [-30, 34], ankR: [30, 34], shL: [-18, -45], shR: [18, -45], head: [0, -63], elL: [-26, -14], elR: [26, -14], wrL: [-13, 10], wrR: [13, 10] });
  const GLOVE = { dive: 107, up: 106, chest: 56, block: -18 }; // 골반에서 장갑까지 (위쪽 +)
  const GK0 = P(422, 164); // 준비 자세 골반 위치
  const sideJ = (j, side) => (side > 0 ? mirJ(j) : j);

  // 장갑을 G에 가져가는 다이빙(측면) 골반 위치·기울기
  function diveRoot(G, launch) {
    const side = G.x >= GK0.x ? 1 : -1, S = P(GK0.x, GK0.y + 8);
    let u = nrm(G.x - S.x, G.y - S.y);
    let th = clamp(Math.atan2(u.x, -u.y), -1.6, 1.6);
    u = P(Math.sin(th), -Math.cos(th));
    let x = G.x - u.x * GLOVE.dive, y = G.y - u.y * GLOVE.dive;
    // 팔만 뻗지 않고 몸 전체가 날아가게: 골반도 옆으로 최소 38px, 높은 공이면 뛰어오름
    if (launch) {
      if (side * (x - GK0.x) < launch) x = GK0.x + side * launch;
      if (G.y < GK0.y - 40) y = Math.min(y, GK0.y - 8);
    }
    x = clamp(x, GK0.x - 84, GK0.x + 84); y = clamp(y, 118, 206);
    if (launch) th = clamp(Math.atan2(G.x - x, -(G.y - y)), -1.6, 1.6);
    return { x, y, rot: th, s: 1 };
  }
  // 결과(선방/골)에 맞춘 키퍼 키프레임. tc = 공이 골라인에 닿는 시각
  function keeperKeys(G, tc, late, cw, launch) {
    const dx = G.x - GK0.x, center = Math.abs(dx) < (cw || 34);
    const side = dx >= 0 ? 1 : -1, L = late || 0;
    const R0 = { x: GK0.x, y: GK0.y, rot: 0, s: 1 };
    const K = [
      { t: 0, root: R0, j: G_READY, hold: true },
      { t: 0.37, root: R0, j: mod(G_READY, { wrL: [-31, -5], wrR: [31, -5] }) },
      { t: 0.45, root: { x: GK0.x, y: GK0.y - 7, rot: 0, s: 1 }, j: G_SPLIT },
      { t: 0.54 + L * 0.4, root: { x: GK0.x + (center ? 0 : side * 3), y: GK0.y + 8, rot: center ? 0 : side * 0.04, s: 1 }, j: G_LOAD },
    ];
    if (center) {
      let pose, ry;
      if (G.y < 150) { pose = G_UP; ry = clamp(G.y + GLOVE.up, 120, GK0.y - 2); }
      else if (G.y < 192) { pose = G_CHEST; ry = clamp(G.y + GLOVE.chest, 150, GK0.y + 2); }
      else { pose = G_BLOCK; ry = clamp(G.y + GLOVE.block, GK0.y + 10, GK0.y + 22); }
      const rx = clamp(G.x, GK0.x - 22, GK0.x + 22), rot = clamp(dx * 0.004, -0.12, 0.12);
      K.push({ t: tc - 0.08 + L, root: { x: lerp(GK0.x, rx, 0.7), y: lerp(GK0.y + 4, ry, 0.75), rot: rot * 0.6, s: 1 }, j: pose, arc: pose === G_UP ? 4 : 0 });
      K.push({ t: tc + L, root: { x: rx, y: ry, rot, s: 1 }, j: pose, hold: true });
      K.push({ t: tc + 0.32 + L, root: { x: rx, y: GK0.y + (pose === G_BLOCK ? 12 : 4), rot: 0, s: 1 }, j: pose === G_BLOCK ? G_BLOCK : G_LOAD });
      K.push({ t: tc + 0.7 + L, root: { x: rx, y: GK0.y + 2, rot: 0, s: 1 }, j: G_READY, hold: true });
      K.push({ t: tc + 3, root: { x: rx, y: GK0.y + 2, rot: 0, s: 1 }, j: G_READY, hold: true });
      for (let i = 1; i < K.length; i++) if (K[i].t < K[i - 1].t + 0.03) K[i].t = K[i - 1].t + 0.03;
      return { keys: K, side: 0 };
    }
    const D = diveRoot(G, launch), sj = (j) => sideJ(j, side);
    const push = { x: lerp(GK0.x, D.x, 0.22), y: GK0.y + 12, rot: D.rot * 0.4, s: 1 };
    K.push({ t: 0.63 + L, root: push, j: sj(G_PUSH) });
    const ext = { x: D.x - Math.sin(D.rot) * 5, y: D.y + Math.cos(D.rot) * 5, rot: D.rot * 0.93, s: 1 };
    K.push({ t: Math.max(0.7 + L, tc - 0.06 + L), root: ext, j: sj(G_DIVE), arc: 6 });
    K.push({ t: tc + L, root: D, j: sj(G_DIVE), hold: true });
    const fr = clamp(Math.abs(D.rot) * 1.08, 0.9, 1.5) * side;
    K.push({ t: tc + 0.12 + L, root: { x: D.x - side * 3, y: Math.min(206, D.y + 12), rot: fr, s: 1 }, j: sj(G_FALL) });
    const landY = 207 - (Math.abs(fr) < 1.2 ? 8 : 0);
    K.push({ t: tc + 0.3 + L, root: { x: D.x - side * 6, y: Math.max(D.y, landY - 10), rot: side * 1.45, s: 1 }, j: sj(G_FALL) });
    K.push({ t: tc + 0.46 + L, root: { x: D.x - side * 7, y: landY, rot: side * 1.52, s: 1 }, j: sj(G_LAND), hold: true });
    K.push({ t: tc + 3, root: { x: D.x - side * 7, y: landY, rot: side * 1.52, s: 1 }, j: sj(G_LAND), hold: true });
    for (let i = 1; i < K.length; i++) if (K[i].t < K[i - 1].t + 0.03) K[i].t = K[i - 1].t + 0.03;
    return { keys: K, side };
  }
  // 몸 캡슐 (충돌 확인용, 화면 좌표)
  function caps(pose) {
    const J = toScreen(pose), s = pose.root.s, sh = lp(J.shL, J.shR, 0.5), hp = lp(J.hipL, J.hipR, 0.5), o = [];
    o.push([lp(hp, sh, 0.05), lp(hp, sh, 0.95), 15 * s], [J.head, J.head, 11 * s]);
    for (const S of ['L', 'R']) {
      const el = J['el' + S], wr = J['wr' + S], d = nrm(wr.x - el.x, wr.y - el.y);
      o.push([J['sh' + S], el, 6.5 * s], [el, wr, 5.5 * s], [P(wr.x + d.x * 7.5 * s, wr.y + d.y * 7.5 * s), P(wr.x + d.x * 7.5 * s, wr.y + d.y * 7.5 * s), 9 * s]);
      o.push([J['hip' + S], J['knee' + S], 8.5 * s], [J['knee' + S], J['ank' + S], 6.5 * s]);
    }
    return o;
  }
  function gap(pose, px, py) {
    let best = 1e9;
    for (const [a, b, r] of caps(pose)) {
      const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy, t = L2 ? clamp(((px - a.x) * dx + (py - a.y) * dy) / L2, 0, 1) : 0;
      best = Math.min(best, Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t)) - r);
    }
    return best;
  }
  function gloveAt(pose) {
    const J = toScreen(pose), s = pose.root.s, g = (S) => { const el = J['el' + S], wr = J['wr' + S], d = nrm(wr.x - el.x, wr.y - el.y); return P(wr.x + d.x * 7.5 * s, wr.y + d.y * 7.5 * s); };
    return lp(g('L'), g('R'), 0.5);
  }
  // 결과에 맞는 다이빙 계획: 선방이면 장갑이 공에, 아니면 공이 몸을 비켜가게
  // geo: {tx, ty, R(공 반지름), x0, x1, y0, y1}, gz: 고른 구역 {c, r}
  function planKeeper(res, tc, geo, gz) {
    const { tx, ty, R } = geo, W = geo.x1 - geo.x0, Hh = geo.y1 - geo.y0;
    const col = (x) => (x < geo.x0 + W / 3 ? 0 : x > geo.x1 - W / 3 ? 2 : 1);
    if (res === 'save') {
      let G = P(tx, ty);
      const cw = 20;
      for (let i = 0; i < 4; i++) { // 장갑이 공에 닿게 보정
        const pl = keeperKeys(G, tc, 0, cw), pose = poseAt(pl.keys, tc), gl = gloveAt(pose);
        const ex = tx - gl.x, ey = ty - gl.y; if (Math.hypot(ex, ey) < 4 || (gap(pose, tx, ty) < 0 && Math.abs(tx - GK0.x) < cw)) return pl;
        G = P(G.x + ex * 0.8, G.y + ey * 0.8);
      }
      return keeperKeys(G, tc, 0, cw);
    }
    const zone = (z) => P(z.c === 0 ? geo.x0 + W * 0.18 : z.c === 2 ? geo.x1 - W * 0.18 : (geo.x0 + geo.x1) / 2, z.r === 0 ? geo.y0 + Hh * 0.3 : geo.y1 - Hh * 0.2);
    const need = R + 6, side = tx >= (geo.x0 + geo.x1) / 2 ? 1 : -1;
    let cands;
    // 반대로 날았으면: 일찍 날아가 버린 모습(음수 = 먼저)까지 후보 — 낮은 가운데 공이 남은 다리에 걸리지 않게
    if (gz && gz.c !== col(tx)) { cands = []; for (const L of [38, 58]) for (const lt of [0, -0.1, -0.18]) cands.push([zone(gz), lt, L], [zone({ c: gz.c, r: 1 - gz.r }), lt, L]); }
    else {
      const high = ty < geo.y0 + Hh * 0.5;
      const base = high ? [[0, 42], [-side * 20, 52], [-side * 46, 30]] : [[-side * 44, 0], [-side * 34, -36], [-side * 60, -10]];
      cands = [];
      for (const [ox, oy] of base) for (const lt of [0, 0.08, 0.16]) cands.push([P(tx + ox, ty + oy), lt, 0]);
      const opp = col(tx) === 1 ? (tx < (geo.x0 + geo.x1) / 2 ? 2 : 0) : 2 - col(tx);
      for (const L of [38, 58]) cands.push([zone({ c: opp, r: gz ? gz.r : 1 }), 0, L], [zone({ c: opp, r: gz ? 1 - gz.r : 0 }), -0.1, L]);
    }
    let best = null;
    for (const [G, lt, L] of cands) {
      const pl = keeperKeys(P(clamp(G.x, geo.x0 - 10, geo.x1 + 10), clamp(G.y, geo.y0 + 4, geo.y1 - 2)), tc, lt, 34, L);
      const d = gap(poseAt(pl.keys, tc), tx, ty);
      if (d >= need) return pl;
      if (!best || d > best.d) best = { pl, d };
    }
    return best.pl;
  }

  // ── 키커 (뒷모습). 공 위치 기준 상대좌표, 오른발잡이(왼쪽에서 달려옴) 기준
  const K_READY = { hipL: [-14, 0], hipR: [14, 0], kneeL: [-16, 45], kneeR: [16, 45], ankL: [-15.5, 79], ankR: [15.5, 79], shL: [-33, -100], shR: [33, -100], elL: [-45, -42], elR: [46, -42], wrL: [-42, -8], wrR: [44, -8], head: [0, -137] };
  const KS = 0.55 / 0.6; // 임팩트를 0.55초에 맞춤
  const KK = [
    [0, -90, -12, 0, 1, K_READY],
    [0.10, -85, -16, 0.02, 0.99, mod(K_READY, { shL: [-33, -98], shR: [33, -98], head: [0, -135] })],
    [0.22, -66, -36, 0.03, 0.95, mod(K_READY, { kneeR: [12, 38], ankR: [10, 68], kneeL: [-17, 42], ankL: [-21, 62], elL: [-38, -50], wrL: [-28, -64], elR: [48, -40], wrR: [55, -12], shL: [-33, -98], shR: [33, -98], head: [0, -135] })],
    [0.36, -41, -54, -0.02, 0.91, mod(K_READY, { kneeL: [-12, 38], ankL: [-10, 68], kneeR: [17, 42], ankR: [21, 62], elR: [38, -50], wrR: [28, -64], elL: [-48, -40], wrL: [-55, -12], shL: [-33, -98], shR: [33, -98], head: [0, -135] })],
    [0.50, -16, -64, -0.1, 0.87, mod(K_READY, { kneeL: [-12, 44], ankL: [-14, 78], kneeR: [21, 40], ankR: [31, 21], elL: [-62, -70], wrL: [-86, -52], elR: [48, -46], wrR: [53, -14], shL: [-33, -96], shR: [33, -100], head: [-2, -134] })],
    [0.60, -16, -64, -0.08, 0.87, mod(K_READY, { kneeL: [-12, 44], ankL: [-14, 78], kneeR: [17, 44], ankR: [22, 75], elL: [-62, -62], wrL: [-84, -40], elR: [56, -56], wrR: [70, -36], shL: [-33, -97], shR: [33, -99], head: [-2, -134] })],
    [0.73, -14, -66, -0.12, 0.87, mod(K_READY, { kneeL: [-12, 44], ankL: [-14, 76], kneeR: [4, 26], ankR: [-36, 6], elL: [-60, -80], wrL: [-80, -72], elR: [52, -52], wrR: [62, -28], shL: [-33, -94], shR: [33, -98], head: [-3, -131] }), ['legR']],
    [0.95, -10, -69, -0.04, 0.86, mod(K_READY, { kneeR: [12, 38], ankR: [14, 66], kneeL: [-14, 44], ankL: [-17, 76], elL: [-48, -46], wrL: [-48, -12], elR: [47, -42], wrR: [45, -8], shL: [-33, -99], shR: [33, -99], head: [-1, -136] })],
    [2.6, -10, -69, 0, 0.86, mod(K_READY, { kneeR: [13, 40], ankR: [14, 70], kneeL: [-14, 44], ankL: [-16, 78] })],
  ];
  // bx,by = 공 중심, dir = 1 오른발(왼쪽에서), -1 왼발(오른쪽에서)
  function kickerKeys(bx, by, dir) {
    return KK.map(([t, dx, dy, rot, s, j, back]) => ({
      t: t * KS, root: { x: bx + dx * dir, y: by + dy, rot: rot * dir, s }, j: dir > 0 ? j : mirJ(j),
      back: back ? (dir > 0 ? back : back.map((b) => b.slice(0, -1) + (b.endsWith('R') ? 'L' : 'R'))) : null,
    }));
  }
  function kickerIdle(bx, by, dir, now) {
    const b = Math.sin(now / 420) * 1.2, j = mod(K_READY, { shL: [-33, -100 + b], shR: [33, -100 + b], head: [0, -137 + b * 1.2] });
    return { root: { x: bx - 90 * dir, y: by - 12, rot: 0, s: 1 }, j: dir > 0 ? j : mirJ(j) };
  }
  function keeperIdle(now, sway) {
    const k = Math.abs(Math.sin(now / 130)) * 0.8;
    return { root: { x: GK0.x + (sway ? Math.sin(now / 260) * 4 : 0), y: GK0.y + k, rot: 0, s: 1 }, j: G_READY };
  }

  // ── 그리기
  function drawKeeper(G, pose, C, k) {
    const J = toScreen(pose), s = pose.root.s;
    // 그림자
    const low = Math.max(J.ankL.y, J.ankR.y, J.hipL.y), air = Math.max(0, 228 - low - 6), cx = (J.hipL.x + J.hipR.x) / 2;
    G.save(); G.globalAlpha = Math.max(0.12, 0.4 - air / 260); G.fillStyle = '#000';
    G.beginPath(); G.ellipse(cx + 8, 229, 36 + air * 0.3, 5, 0, 0, Math.PI * 2); G.fill(); G.restore();
    let it = begin();
    for (const S of ['L', 'R']) {
      const h = J['hip' + S], kn = J['knee' + S], a = J['ank' + S], fl = S === 'R';
      it.push({ p: limbPath(h, kn, a, LEG, s, fl), fill: C.skin });
      it.push({ p: limbPath(h, kn, a, sp(LEG, 1.06), s, fl, 1.3, 2), fill: C.kit });
      it.push({ p: limbPath(h, kn, a, sp(LEG, 1.08), s, fl, 1.3, 1.36), fill: '#ffffff', alpha: 0.85 });
      const bt = boot(kn, a, s, 8, 4.6);
      it.push({ p: bt.path, fill: '#15171B' });
    }
    flush(G, k, it, { ds: false });
    const T = torso(J, s);
    it = begin();
    const sL = limbSides(J.hipL, J.kneeL, J.ankL, sp(LEG, 1.14), s, false, 0, 0.42), sR = limbSides(J.hipR, J.kneeR, J.ankR, sp(LEG, 1.14), s, true, 0, 0.42);
    const crotch = P(T.hp.x - T.ax.x * 8 * s, T.hp.y - T.ax.y * 8 * s), wst = (p) => P(p.x + T.ax.x * 8 * s, p.y + T.ax.y * 8 * s);
    it.push({ p: smooth([wst(sL.out[0])].concat(sL.out, [sL.inn[sL.inn.length - 1], crotch, sR.inn[sR.inn.length - 1]], sR.out.slice().reverse(), [wst(sR.out[0])]), true), fill: '#16181D' });
    flush(G, k, it, { ds: false });
    it = begin(); T.pts.forEach(track);
    it.push({ p: T.path, fill: C.kit });
    const q = (dx, dy) => P(T.hp.x + (T.px.x * dx + T.ax.x * dy) * s, T.hp.y + (T.px.y * dx + T.ax.y * dy) * s);
    const band = new Path2D(); [q(-15, 40), q(15, 40), q(15, 36.5), q(-15, 36.5)].forEach((p, i) => (i ? band.lineTo(p.x, p.y) : band.moveTo(p.x, p.y))); band.closePath();
    it.push({ p: band, fill: '#ffffff', alpha: 0.2, thin: true });
    const vn = new Path2D(); vn.moveTo(q(-6, 53).x, q(-6, 53).y); vn.lineTo(q(0, 47).x, q(0, 47).y); vn.lineTo(q(6, 53).x, q(6, 53).y);
    it.push({ p: vn, stroke: 'rgba(0,0,0,.45)', lw: 1.6 * s });
    const fold = new Path2D(); fold.moveTo(q(-13, 30).x, q(-13, 30).y); fold.quadraticCurveTo(q(-4, 22).x, q(-4, 22).y, q(-6, 8).x, q(-6, 8).y); fold.moveTo(q(12, 28).x, q(12, 28).y); fold.quadraticCurveTo(q(6, 16).x, q(6, 16).y, q(9, 4).x, q(9, 4).y);
    it.push({ p: fold, stroke: 'rgba(0,0,0,.28)', lw: 1.4 * s });
    const num = q(5, 42);
    it.push({ text: '1', x: num.x, y: num.y, rot: Math.atan2(T.ax.y, T.ax.x) + Math.PI / 2, font: `700 ${(9 * s).toFixed(1)}px "Noto Sans KR", sans-serif`, fill: 'rgba(255,255,255,.85)' });
    flush(G, k, it);
    // 목·머리
    it = begin();
    const hs = headShape(J.head, T.ax, T.px, s, true);
    it.push({ p: smooth([hs.q(-5.4, -8), hs.q(-6.2, -16), hs.q(-9, -21), hs.q(9, -21), hs.q(6.2, -16), hs.q(5.4, -8)], true), fill: C.skin });
    it.push({ p: ell(hs.q(-9.4, 0), 1.9 * s, 3.1 * s, Math.atan2(T.ax.y, T.ax.x) + Math.PI / 2), fill: C.skin });
    it.push({ p: ell(hs.q(9.4, 0), 1.9 * s, 3.1 * s, Math.atan2(T.ax.y, T.ax.x) + Math.PI / 2), fill: C.skin });
    it.push({ p: hs.path, fill: C.skin });
    it.push({ p: smooth([hs.q(-9.4, 4.5), hs.q(-8.8, 9), hs.q(-5.5, 12.2), hs.q(0, 13.2), hs.q(5.5, 12.2), hs.q(8.8, 9), hs.q(9.4, 4.5), hs.q(6, 7.2), hs.q(0, 7.8), hs.q(-6, 7.2)], true), fill: C.hair });
    const face = new Path2D();
    face.moveTo(hs.q(-6, 3.4).x, hs.q(-6, 3.4).y); face.quadraticCurveTo(hs.q(-3.5, 4.4).x, hs.q(-3.5, 4.4).y, hs.q(-1.4, 3.4).x, hs.q(-1.4, 3.4).y);
    face.moveTo(hs.q(1.4, 3.4).x, hs.q(1.4, 3.4).y); face.quadraticCurveTo(hs.q(3.5, 4.4).x, hs.q(3.5, 4.4).y, hs.q(6, 3.4).x, hs.q(6, 3.4).y);
    it.push({ p: face, stroke: 'rgba(20,10,6,.75)', lw: 1.2 * s });
    for (const sx of [-1, 1]) it.push({ p: ell(hs.q(sx * 3.6, 1.2), 1.7 * s, 0.95 * s, Math.atan2(T.ax.y, T.ax.x) + Math.PI / 2), fill: 'rgba(18,10,7,.85)', thin: true });
    const mouth = new Path2D(); mouth.moveTo(hs.q(-3.2, -7.2).x, hs.q(-3.2, -7.2).y); mouth.quadraticCurveTo(hs.q(0, -6.6).x, hs.q(0, -6.6).y, hs.q(3.2, -7.2).x, hs.q(3.2, -7.2).y);
    it.push({ p: mouth, stroke: 'rgba(42,18,12,.7)', lw: 1 * s });
    flush(G, k, it);
    // 팔 + 장갑
    it = begin();
    for (const S of ['L', 'R']) {
      const sh = J['sh' + S], el = J['el' + S], wr = J['wr' + S], fl = S === 'R';
      it.push({ p: limbPath(sh, el, wr, sp(ARM, 1.12), s, fl), fill: C.kit });
      it.push({ p: limbPath(sh, el, wr, sp(ARM, 1.2), s, fl, 1.78, 2), fill: C.cuff });
      const d = nrm(wr.x - el.x, wr.y - el.y), n = P(-d.y, d.x), gc = P(wr.x + d.x * 7.5 * s, wr.y + d.y * 7.5 * s);
      const g = (a, b) => P(gc.x + (n.x * a + d.x * b) * s, gc.y + (n.y * a + d.y * b) * s);
      it.push({ p: smooth([g(-5.5, -6.5), g(-7.2, -1), g(-7, 5), g(-4.6, 9.2), g(0, 10.4), g(4.6, 9.4), g(7.2, 5.4), g(8.6, 0.5), g(7, -3.4), g(5.6, -6.5)], true), fill: '#F2F5F3' });
      const fg = new Path2D(); for (const [a0, a1, b1] of [[-2.4, -2.6, 9.4], [0.8, 0.9, 10.2], [3.8, 4.2, 9.2]]) { fg.moveTo(g(a0, 2).x, g(a0, 2).y); fg.lineTo(g(a1, b1).x, g(a1, b1).y); }
      it.push({ p: fg, stroke: 'rgba(130,145,138,.9)', lw: 0.7 * s });
      const cf = new Path2D(); cf.moveTo(g(-5.8, -4.2).x, g(-5.8, -4.2).y); cf.lineTo(g(5.8, -4.2).x, g(5.8, -4.2).y);
      it.push({ p: cf, stroke: '#1b1d22', lw: 2.2 * s });
    }
    flush(G, k, it);
  }
  function drawKicker(G, pose, C, k, opts) {
    const J = toScreen(pose), s = pose.root.s, back = pose.back || [];
    const gy = pose.root.y + 90 * s;
    G.save(); G.globalAlpha = 0.34; G.fillStyle = '#000'; G.beginPath(); G.ellipse((J.ankL.x + J.ankR.x) / 2 + 6, gy + 2, 52 * s, 7.5 * s, 0, 0, Math.PI * 2); G.fill(); G.restore();
    const legItems = (S, it) => {
      const h = J['hip' + S], kn = J['knee' + S], a = J['ank' + S], fl = S === 'R';
      it.push({ p: limbPath(h, kn, a, sp(LEG, 1.12), s, fl), fill: C.skin });
      it.push({ p: limbPath(h, kn, a, sp(LEG, 1.17), s, fl, 1.28, 2), fill: C.kit });
      it.push({ p: limbPath(h, kn, a, sp(LEG, 1.19), s, fl, 1.28, 1.34), fill: '#ffffff', alpha: 0.85 });
      const bt = boot(kn, a, s, 5, 5);
      it.push({ p: bt.path, fill: '#14161A' });
      const ac = new Path2D(), d = bt.d, hl = bt.toe; ac.moveTo(hl.x - d.y * 4.4 * s, hl.y + d.x * 4.4 * s); ac.lineTo(hl.x + d.y * 4.4 * s, hl.y - d.x * 4.4 * s);
      it.push({ p: ac, stroke: '#C8F04A', lw: 1.6 * s });
    };
    const armItems = (S, it) => {
      const sh = J['sh' + S], el = J['el' + S], wr = J['wr' + S], fl = S === 'R';
      it.push({ p: limbPath(sh, el, wr, sp(ARM, 1.18), s, fl), fill: C.skin });
      const d = nrm(wr.x - el.x, wr.y - el.y);
      it.push({ p: ell(P(wr.x + d.x * 4.5 * s, wr.y + d.y * 4.5 * s), 4.6 * s, 6.4 * s, Math.atan2(d.y, d.x) - Math.PI / 2), fill: C.skin });
      it.push({ p: limbPath(sh, el, wr, sp(ARM, 1.42), s, fl, 0, 0.5), fill: C.pat === 'check' ? { chk: C.kit } : C.pat && C.pat.startsWith('stripe:') ? { str: [C.kit, C.pat.slice(7)] } : C.kit });
    };
    let it;
    const backLegs = ['L', 'R'].filter((S) => back.includes('leg' + S)), frontLegs = ['L', 'R'].filter((S) => !back.includes('leg' + S));
    if (backLegs.length) { it = begin(); backLegs.forEach((S) => legItems(S, it)); flush(G, k, it); }
    for (const S of ['L', 'R']) if (back.includes('arm' + S)) { it = begin(); armItems(S, it); flush(G, k, it); }
    it = begin(); frontLegs.forEach((S) => legItems(S, it)); flush(G, k, it, { ds: false });
    const T = torso(J, s, 1);
    // 반바지
    it = begin();
    const sL = limbSides(J.hipL, J.kneeL, J.ankL, sp(LEG, 1.24), s, false, 0, 0.44), sR = limbSides(J.hipR, J.kneeR, J.ankR, sp(LEG, 1.24), s, true, 0, 0.44);
    const crotch = P(T.hp.x - T.ax.x * 9 * s, T.hp.y - T.ax.y * 9 * s), wst = (p) => P(p.x + T.ax.x * 9 * s, p.y + T.ax.y * 9 * s);
    it.push({ p: smooth([wst(sL.out[0])].concat(sL.out, [sL.inn[sL.inn.length - 1], crotch, sR.inn[sR.inn.length - 1]], sR.out.slice().reverse(), [wst(sR.out[0])]), true), fill: C.shorts });
    it.push({ p: smooth(sL.out.slice(2, 14), false), stroke: 'rgba(255,255,255,.5)', lw: 1.3 * s });
    it.push({ p: smooth(sR.out.slice(2, 14), false), stroke: 'rgba(255,255,255,.5)', lw: 1.3 * s });
    flush(G, k, it);
    // 상의 + 이름·번호
    it = begin(); T.pts.forEach(track);
    const q = (dx, dy) => P(T.hp.x + (T.px.x * dx + T.ax.x * dy) * s, T.hp.y + (T.px.y * dx + T.ax.y * dy) * s), H = T.H;
    it.push({ p: T.path, fill: C.pat === 'check' ? { chk: C.kit } : C.pat && C.pat.startsWith('stripe:') ? { str: [C.kit, C.pat.slice(7)] } : C.kit });
    const col = new Path2D(); col.moveTo(q(-9, H + 3).x, q(-9, H + 3).y); col.quadraticCurveTo(q(0, H + 1).x, q(0, H + 1).y, q(9, H + 3).x, q(9, H + 3).y);
    it.push({ p: col, stroke: 'rgba(0,0,0,.4)', lw: 2.6 * s });
    const fold = new Path2D();
    fold.moveTo(q(-27, H - 22).x, q(-27, H - 22).y); fold.quadraticCurveTo(q(-14, H - 40).x, q(-14, H - 40).y, q(-20, H - 70).x, q(-20, H - 70).y);
    fold.moveTo(q(26, H - 18).x, q(26, H - 18).y); fold.quadraticCurveTo(q(14, H - 44).x, q(14, H - 44).y, q(22, 14).x, q(22, 14).y);
    it.push({ p: fold, stroke: 'rgba(0,0,0,.22)', lw: 2.2 * s });
    const ang = Math.atan2(T.ax.y, T.ax.x) + Math.PI / 2, nm = q(0, H - 17), nb = q(0, H - 52), light = lum(C.kit) > 0.6 || C.pat === 'check', tc = light ? 'rgba(20,24,30,.9)' : 'rgba(255,255,255,.93)';
    if (opts.name) it.push({ text: opts.name, x: nm.x, y: nm.y, rot: ang, font: `700 ${(Math.min(11, 62 / opts.name.length) * s).toFixed(1)}px "Noto Sans KR", sans-serif`, fill: tc });
    it.push({ text: String(opts.num || ''), x: nb.x, y: nb.y, rot: ang, sx: 0.86, font: `${(42 * s).toFixed(1)}px "Black Han Sans", "Noto Sans KR", sans-serif`, fill: tc });
    flush(G, k, it);
    // 목·뒤통수
    it = begin();
    const hs = headShape(J.head, T.ax, T.px, s * 1.42, false), ha = Math.atan2(T.ax.y, T.ax.x) + Math.PI / 2;
    it.push({ p: smooth([q(-10, H - 2), q(-8, H + 9), hs.q(-5, -8), hs.q(5, -8), q(8, H + 9), q(10, H - 2)], true), fill: C.skin });
    it.push({ p: ell(hs.q(-9.9, -0.5), 2.2 * s, 4.2 * s, ha), fill: C.skin });
    it.push({ p: ell(hs.q(9.9, -0.5), 2.2 * s, 4.2 * s, ha), fill: C.skin });
    it.push({ p: hs.path, fill: C.hair });
    it.push({ p: smooth([hs.q(-7.6, -6.8), hs.q(-4.4, -10.4), hs.q(0, -11.2), hs.q(4.4, -10.4), hs.q(7.6, -6.8), hs.q(4, -8.4), hs.q(0, -9), hs.q(-4, -8.4)], true), fill: C.skin });
    const hl = new Path2D(); for (const [a, b, c2] of [[-6, -4, -5], [-1, 1, 0], [5, 5, 5]]) { hl.moveTo(hs.q(a, 9).x, hs.q(a, 9).y); hl.quadraticCurveTo(hs.q(b, 2).x, hs.q(b, 2).y, hs.q(c2, -6).x, hs.q(c2, -6).y); }
    it.push({ p: hl, stroke: 'rgba(255,255,255,.09)', lw: 0.9 * s });
    flush(G, k, it);
    for (const S of ['L', 'R']) if (!back.includes('arm' + S)) { it = begin(); armItems(S, it); flush(G, k, it); }
  }

  return { get q() { return Q; }, set q(v) { Q = v; }, poseAt, toScreen, keeperKeys, planKeeper, kickerKeys, kickerIdle, keeperIdle, drawKeeper, drawKicker, gap, gloveAt, GK0 };
})();
