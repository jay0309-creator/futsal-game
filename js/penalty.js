// 승부차기 — 키커 뒤 시점 (탑뷰 아님). 실제 비율: 골대 3×2m, 선수 약 1.8m, 공은 잘 보이게 약간 키움
'use strict';
// 골대 252×168px (3:2 비율 유지, 이전보다 크게)
const PK_N = 3; // 5:5 풋살: 3명씩 차고 동점이면 서든데스
const PKG = { x0: 296, x1: 548, y0: 58, y1: 226, cx: 422, sx: 422, sy: 316 };
const PKW = PKG.x1 - PKG.x0, PKH = PKG.y1 - PKG.y0;
const OUTLINE = 'rgba(8,14,12,.62)';
const GK_SC = 1.62, KICK_SC = 1.9; // 그림 단위 → px

function pkGrad(g, x0, y0, x1, y1, base, hi, lo) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, shade(base, hi == null ? 0.2 : hi));
  gr.addColorStop(1, shade(base, lo == null ? -0.28 : lo));
  return gr;
}
function shortsColor(kit) { return lum(kit) < 0.28 ? '#EDEFF0' : '#1E2433'; }
function rrPath(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// 굵기가 변하는 팔다리 (원통 음영)
function limbG(g, a, b, w1, w2, col) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001;
  let nx = -dy / L, ny = dx / L;
  const an = Math.atan2(ny, nx);
  g.beginPath();
  g.moveTo(a.x + nx * w1 / 2, a.y + ny * w1 / 2);
  g.lineTo(b.x + nx * w2 / 2, b.y + ny * w2 / 2);
  g.arc(b.x, b.y, w2 / 2, an, an - Math.PI, true);
  g.lineTo(a.x - nx * w1 / 2, a.y - ny * w1 / 2);
  g.arc(a.x, a.y, w1 / 2, an + Math.PI, an, true);
  g.closePath();
  if (nx + ny > 0) { nx = -nx; ny = -ny; }
  const w = Math.max(w1, w2);
  const gr = g.createLinearGradient(a.x + nx * w / 2, a.y + ny * w / 2, a.x - nx * w / 2, a.y - ny * w / 2);
  gr.addColorStop(0, shade(col, 0.22)); gr.addColorStop(0.45, col); gr.addColorStop(1, shade(col, -0.32));
  g.fillStyle = gr; g.fill();
  g.strokeStyle = OUTLINE; g.lineWidth = 0.85; g.stroke();
}
const lp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const P2 = (x, y) => ({ x, y });

// 관절 좌표(골반 원점, 1단위 ≈ 2.6cm)로 선수 그리기. view: 'back'(키커) | 'front'(골키퍼)
function drawFigure(g, x, y, sc, rot, P, J, view) {
  const L = U.lookCols(P.look), kit = P.kit, shorts = P.shorts || shortsColor(kit), sock = P.sock || kit, gk = !!P.gk;
  g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(sc, sc); g.lineJoin = 'round'; g.lineCap = 'round';
  // 다리
  for (const S of ['L', 'R']) {
    const h = J['hip' + S], k = J['knee' + S], a = J['ank' + S];
    limbG(g, h, k, 7.4, 5.8, L.skin);
    limbG(g, k, a, 5.6, 4.0, L.skin);
    const s0 = lp(k, a, 0.16);
    limbG(g, s0, a, 6.0, 4.6, sock);
    const bd = lp(k, a, 0.3); const dx = a.x - k.x, dy = a.y - k.y, LL = Math.hypot(dx, dy) || 1;
    g.strokeStyle = shade(sock, lum(sock) > 0.6 ? -0.35 : 0.45); g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(bd.x - dy / LL * 2.9, bd.y + dx / LL * 2.9); g.lineTo(bd.x + dy / LL * 2.9, bd.y - dx / LL * 2.9); g.stroke();
    // 축구화
    const lift = J['lift' + S] || 0, side = a.x < 0 ? -1 : 1;
    g.save(); g.translate(a.x, a.y + 1.6);
    const bootG = g.createLinearGradient(-4, -3, 4, 3); bootG.addColorStop(0, '#3A3F45'); bootG.addColorStop(1, '#0E1012');
    g.fillStyle = bootG; g.strokeStyle = OUTLINE; g.lineWidth = 0.8;
    if (view === 'back') {
      g.beginPath(); g.ellipse(0, 0, 3.9, lift > 0.3 ? 3.4 : 2.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      if (lift > 0.3) { g.fillStyle = '#2B2F34'; g.beginPath(); g.ellipse(0, 0.4, 3.1, 2.4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#C8F04A'; for (const sx of [-1.4, 1.4]) { g.beginPath(); g.arc(sx, 0.3, 0.6, 0, 7); g.fill(); } }
      else { g.fillStyle = 'rgba(200,240,74,.9)'; g.fillRect(-2.6, -1.9, 5.2, 0.9); }
    } else {
      g.beginPath(); g.ellipse(side * 1.2, 0.2, 4.6, 2.5, side * 0.15, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(side * 2.2, -0.6, 1.8, 0.8, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  // 반바지
  {
    const hL = J.hipL, hR = J.hipR, oL = lp(hL, J.kneeL, 0.42), oR = lp(hR, J.kneeR, 0.42);
    const perp = (h, k, out) => { const dx = k.x - h.x, dy = k.y - h.y, LL = Math.hypot(dx, dy) || 1; let nx = -dy / LL, ny = dx / LL; if (nx * out < 0) { nx = -nx; ny = -ny; } return { nx, ny }; };
    const pL = perp(hL, J.kneeL, -1), pR = perp(hR, J.kneeR, 1);
    const cy = (oL.y + oR.y) / 2 - 3;
    g.beginPath();
    g.moveTo(-10.8, -5);
    g.quadraticCurveTo(-12, -1, oL.x + pL.nx * 4.4, oL.y + pL.ny * 4.4);
    g.lineTo(oL.x - pL.nx * 4.2, oL.y - pL.ny * 4.2);
    g.quadraticCurveTo(-1, cy + 2, 0, cy);
    g.quadraticCurveTo(1, cy + 2, oR.x - pR.nx * 4.2, oR.y - pR.ny * 4.2);
    g.lineTo(oR.x + pR.nx * 4.4, oR.y + pR.ny * 4.4);
    g.quadraticCurveTo(12, -1, 10.8, -5);
    g.closePath();
    g.fillStyle = pkGrad(g, -11, -6, 11, 10, shorts, 0.16, -0.32); g.fill();
    g.strokeStyle = OUTLINE; g.lineWidth = 0.9; g.stroke();
    g.strokeStyle = shade(kit, 0.05); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-11, -4); g.lineTo(oL.x + pL.nx * 4, oL.y + pL.ny * 4 - 0.5); g.moveTo(11, -4); g.lineTo(oR.x + pR.nx * 4, oR.y + pR.ny * 4 - 0.5); g.stroke();
  }
  // 상의
  const torso = () => {
    g.beginPath();
    g.moveTo(-4.6, -24.8); g.quadraticCurveTo(-10.2, -24.8, -12.6, -20.6);
    g.quadraticCurveTo(-13, -12, -10.9, -3.4); g.quadraticCurveTo(0, -1.8, 10.9, -3.4);
    g.quadraticCurveTo(13, -12, 12.6, -20.6); g.quadraticCurveTo(10.2, -24.8, 4.6, -24.8);
    g.closePath();
  };
  torso();
  g.fillStyle = pkGrad(g, -13, -25, 13, -2, kit, 0.24, -0.3); g.fill();
  g.save(); torso(); g.clip();
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(6.5, -26, 8, 26);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(-13, -26, 5, 26);
  if (gk) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-13, -15.5, 26, 2.4); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(-13, -13.1, 26, 1.2); }
  g.restore();
  torso(); g.strokeStyle = OUTLINE; g.lineWidth = 1; g.stroke();
  if (view === 'back') {
    g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, -22.5); g.lineTo(0, -4); g.stroke();
    g.fillStyle = shade(kit, -0.4); g.beginPath(); g.ellipse(0, -24.4, 5, 1.5, 0, Math.PI, 0); g.fill();
    if (P.num) {
      g.font = '11px "Black Han Sans", "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 1.2; g.strokeStyle = lum(kit) > 0.6 ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.35)'; g.strokeText(String(P.num), 0, -12.5);
      g.fillStyle = lum(kit) > 0.6 ? '#1C2433' : '#FFFFFF'; g.fillText(String(P.num), 0, -12.5);
    }
  } else {
    g.fillStyle = shade(kit, -0.4); g.beginPath(); g.moveTo(-4.4, -24.8); g.quadraticCurveTo(0, -20.2, 4.4, -24.8); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); rrPath(g, -8.6, -19.6, 3.2, 3.6, 0.8); g.fill();
  }
  // 팔
  for (const S of ['L', 'R']) {
    const sh = J['sh' + S], el = J['el' + S], wr = J['wr' + S];
    if (gk) {
      limbG(g, sh, el, 6.4, 5.4, kit);
      limbG(g, el, wr, 5.4, 4.6, kit);
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(el.x, el.y, 2.2, 0, 7); g.fill();
      const dx = wr.x - el.x, dy = wr.y - el.y, LL = Math.hypot(dx, dy) || 1, ux = dx / LL, uy = dy / LL;
      const tip = P2(wr.x + ux * 5, wr.y + uy * 5);
      limbG(g, wr, tip, 6.2, 7.4, '#F2F5F3');
      g.strokeStyle = '#C8F04A'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(wr.x - uy * 3, wr.y + ux * 3); g.lineTo(wr.x + uy * 3, wr.y - ux * 3); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 0.6;
      for (const f of [-1.6, 0, 1.6]) { g.beginPath(); g.moveTo(tip.x - uy * f - ux * 2.4, tip.y + ux * f - uy * 2.4); g.lineTo(tip.x - uy * f + ux * 1.8, tip.y + ux * f + uy * 1.8); g.stroke(); }
    } else {
      limbG(g, sh, el, 5.4, 4.6, L.skin);
      limbG(g, el, wr, 4.5, 3.6, L.skin);
      limbG(g, sh, lp(sh, el, 0.62), 7, 6.2, kit);
      g.fillStyle = L.skin; g.strokeStyle = OUTLINE; g.lineWidth = 0.8;
      const dx = wr.x - el.x, dy = wr.y - el.y, LL = Math.hypot(dx, dy) || 1;
      g.beginPath(); g.arc(wr.x + dx / LL * 1.6, wr.y + dy / LL * 1.6, 2.3, 0, 7); g.fill(); g.stroke();
    }
  }
  // 목·머리
  limbG(g, P2(0, -23), P2(0, -28.5), 6.4, 6, L.skin);
  const hy = -33.6;
  g.fillStyle = L.skin; g.strokeStyle = OUTLINE; g.lineWidth = 0.8;
  for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * 7.2, hy + 0.6, 1.6, 2.4, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
  if (view === 'back') {
    g.fillStyle = pkGrad(g, -7, hy - 8, 7, hy + 6, L.hair, 0.2, -0.28);
    g.beginPath(); g.arc(0, hy, 7.4, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = L.skin; g.beginPath(); g.moveTo(-4.6, hy + 5.6); g.quadraticCurveTo(0, hy + 3.4, 4.6, hy + 5.6); g.quadraticCurveTo(0, hy + 8, -4.6, hy + 5.6); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.1; g.beginPath(); g.arc(-1.4, hy - 1.4, 4.6, Math.PI * 1.1, Math.PI * 1.55); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 0.6;
    for (const k of [-3, 0, 3]) { g.beginPath(); g.moveTo(k, hy - 6.5); g.quadraticCurveTo(k * 1.3, hy, k * 0.9, hy + 4); g.stroke(); }
  } else {
    g.fillStyle = pkGrad(g, -7, hy - 7, 7, hy + 7, L.skin, 0.14, -0.2);
    g.beginPath(); g.arc(0, hy, 7.3, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = pkGrad(g, -7, hy - 9, 7, hy - 1, L.hair, 0.16, -0.24);
    g.beginPath(); g.moveTo(-7.4, hy + 0.6); g.quadraticCurveTo(-8.2, hy - 9.2, 0, hy - 8.6); g.quadraticCurveTo(8.2, hy - 9.2, 7.4, hy + 0.6);
    g.quadraticCurveTo(6.2, hy - 3.6, 2, hy - 4.2); g.quadraticCurveTo(-3, hy - 3.2, -6.2, hy - 3.6); g.quadraticCurveTo(-7.2, hy - 1.6, -7.4, hy + 0.6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#FFFFFF'; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * 2.7, hy + 0.5, 1.35, 0.95, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#1A1A1A'; for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * 2.7, hy + 0.6, 0.72, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = shade(L.hair, -0.2); g.lineWidth = 0.75;
    g.beginPath(); g.moveTo(-4.2, hy - 1.6); g.quadraticCurveTo(-2.7, hy - 2.4, -1.3, hy - 1.7); g.moveTo(4.2, hy - 1.6); g.quadraticCurveTo(2.7, hy - 2.4, 1.3, hy - 1.7); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.ellipse(0.5, hy + 2.8, 1, 0.8, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(90,40,30,.7)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-1.7, hy + 4.7); g.quadraticCurveTo(0, hy + (P.mouth || 5.4), 1.7, hy + 4.7); g.stroke();
  }
  g.restore();
}
// 키커 관절 (뒤에서 본 모습, 화면 왼쪽 = 선수 왼쪽)
function kickerJ(run, ra, kick, foot) {
  const ks = foot === 'L' ? -1 : 1, J = {};
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'L' : 'R';
    let knee = P2(s * 5.6, 13), ank = P2(s * 5.8, 26), lift = 0;
    if (ra > 0) {
      const sw = Math.sin(run + (s < 0 ? 0 : Math.PI)), back = Math.max(0, sw) * ra, fwd = Math.max(0, -sw) * ra;
      knee = P2(s * 5.6, 13 - back * 2 - fwd * 3); ank = P2(s * (5.8 - fwd * 0.8), 26 - back * 10 - fwd * 5); lift = back;
    }
    if (kick > 0) {
      if (s === ks) {
        if (kick < 0.4) { const b = kick / 0.4; knee = P2(s * 6, 13 - b); ank = P2(s * 6.4, 26 - b * 13); lift = b; }
        else { const f = Math.min(1, (kick - 0.4) / 0.35); knee = P2(s * (6 - f * 2), 12 - f * 5); ank = P2(s * (6.4 - f * 4.5), 13 - f * 10); lift = 1 - f * 0.5; }
      } else { knee = P2(s * 7.6, 13); ank = P2(s * 8.4, 26); lift = 0; }
    }
    J['hip' + S] = P2(s * 5.2, 0); J['knee' + S] = knee; J['ank' + S] = ank; J['lift' + S] = lift;
    const asw = ra * Math.sin(run + (s < 0 ? Math.PI : 0));
    let el = P2(s * 13.8, -11 + asw * 2.5), wr = P2(s * 14.6, -2 + asw * 4);
    if (kick > 0) { if (s !== ks) { el = P2(s * 17, -17); wr = P2(s * 22, -13); } else { el = P2(s * 15, -9); wr = P2(s * 13.5, 0); } }
    J['sh' + S] = P2(s * 11.8, -21.5); J['el' + S] = el; J['wr' + S] = wr;
  }
  return J;
}
// 골키퍼 관절 (앞에서 본 모습). mode: ready | side | up | low, e: 준비자세→동작 0~1
function keeperJ(mode, e, side) {
  const R = {
    hipL: P2(-5.5, 0), hipR: P2(5.5, 0), kneeL: P2(-9, 11), kneeR: P2(9, 11), ankL: P2(-10.5, 22), ankR: P2(10.5, 22),
    shL: P2(-11.8, -21.5), shR: P2(11.8, -21.5), elL: P2(-17, -12), elR: P2(17, -12), wrL: P2(-20.5, -4), wrR: P2(20.5, -4),
  };
  if (mode === 'ready' || e <= 0) return R;
  let T;
  if (mode === 'side') {
    const lead = side > 0 ? 'R' : 'L', trail = side > 0 ? 'L' : 'R';
    T = { hipL: P2(-4.6, 0), hipR: P2(4.6, 0), shL: P2(-11, -21.5), shR: P2(11, -21.5), elL: P2(-7.5, -37), elR: P2(7.5, -37), wrL: P2(-5.5, -50), wrR: P2(5.5, -50) };
    T['knee' + lead] = P2(side * 5, 13); T['ank' + lead] = P2(side * 5.4, 26);
    T['knee' + trail] = P2(-side * 6.5, 11.5); T['ank' + trail] = P2(-side * 11, 21);
  } else if (mode === 'up') {
    T = { hipL: P2(-4.8, 0), hipR: P2(4.8, 0), kneeL: P2(-4.4, 13), kneeR: P2(4.4, 13), ankL: P2(-4.8, 25), ankR: P2(4.8, 25), shL: P2(-11, -21.5), shR: P2(11, -21.5), elL: P2(-8.5, -37), elR: P2(8.5, -37), wrL: P2(-6.5, -51), wrR: P2(6.5, -51) };
  } else {
    T = { hipL: P2(-5.8, 0), hipR: P2(5.8, 0), kneeL: P2(-12.5, 9), kneeR: P2(12.5, 9), ankL: P2(-18, 19), ankR: P2(18, 19), shL: P2(-11.8, -21), shR: P2(11.8, -21), elL: P2(-17, -8), elR: P2(17, -8), wrL: P2(-20, 2), wrR: P2(20, 2) };
  }
  const J = {};
  for (const k of Object.keys(R)) J[k] = lp(R[k], T[k], e);
  return J;
}
function drawPkBall(g, x, y, r, rot) {
  g.save(); g.translate(x, y);
  const gr = g.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r);
  gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.7, '#E9EEEC'); gr.addColorStop(1, '#AEB6B2');
  g.fillStyle = gr; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = Math.max(0.7, r * 0.08);
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
  g.save(); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.clip();
  g.rotate(rot || 0); g.fillStyle = '#1A1A1A';
  const pent = (cx, cy, rr) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  pent(0, 0, r * .36);
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5 + Math.PI / 5; pent(Math.cos(a) * r * .95, Math.sin(a) * r * .95, r * .3); }
  g.restore();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-r * .35, -r * .42, r * .28, r * .18, -0.6, 0, Math.PI * 2); g.fill();
  g.restore();
}

class Shootout {
  // o: {teams:[{code,name,flag,kit,gkKit,order:[info],gk:info}], user:0|-1, level, onDone}
  constructor(o) {
    this.o = o; this.k = 1;
    this.kicks = [[], []]; this.n = [0, 0];
    this.first = Math.random() < .5 ? 0 : 1;
    this.turn = this.first;
    this.phase = 'intro'; this.t = 0;
    this.aim = { u: 0, v: 0.4 }; this.pw = 0; this.charging = false;
    this.zone = { c: 1, r: 1 }; this.anim = null; this.banner = null;
    this.prevShoot = false; this.bg = null; this.done = false;
    this.input = { mx: 0, my: 0, shoot: false };
    this.crowd = [];
    for (let y = 10; y < 150; y += 8.5) for (let x = -4; x < 850; x += 7.5 + Math.random() * 2) this.crowd.push([x + Math.random() * 3, y + Math.random() * 3, Math.random()]);
  }
  resize(k) { this.k = k; this.bg = null; }
  kicker() { const T = this.o.teams[this.turn]; const ord = T.order; return ord[this.n[this.turn] % ord.length]; }
  keeper() { return this.o.teams[1 - this.turn].gk; }
  sudden() { return this.n[0] >= PK_N && this.n[1] >= PK_N; }
  score(i) { return this.kicks[i].filter((x) => x).length; }
  userKicking() { return this.o.user === this.turn; }
  userKeeping() { return this.o.user === 1 - this.turn; }
  decided() {
    const a = this.score(0), b = this.score(1), na = this.n[0], nb = this.n[1];
    if (na <= PK_N && nb <= PK_N && !(na === PK_N && nb === PK_N)) {
      if (a + (PK_N - na) < b || b + (PK_N - nb) < a) return true;
      return false;
    }
    return na === nb && a !== b;
  }
  natural(info) { return info.foot === 'L' ? 1 : -1; } // 오른발잡이는 골키퍼 기준 오른쪽(화면 왼쪽)이 자연스러움
  sho(info) { return info.isGK ? 45 : info.stats.sho; }
  // 넘어가기 시작하는 세기: 슛 능력치가 높을수록 세게 차도 안 넘어감
  overT(info) { return 0.72 + this.sho(info) / 100 * 0.14; }
  wobbleAmp(info) {
    let a = 0.03 + (100 - this.sho(info)) / 100 * 0.5;
    if (this.sudden()) a *= info.traits.includes('해결사') ? 1.15 : 1.4;
    if (info.traits.includes('세트피스 키커')) a *= 0.7;
    else if (info.traits.includes('피니셔')) a *= 0.85;
    if (this.keeper().traits.includes('PK 장인')) a *= 1.25;
    if (info.foot !== 'B' && Math.sign(this.aim.u) === -this.natural(info) && Math.abs(this.aim.u) > 0.3) a *= 1 + (5 - info.wf) * 0.06;
    return a;
  }
  update(dt) {
    this.t += dt;
    const inp = this.input;
    const sd = inp.shoot && !this.prevShoot, su = !inp.shoot && this.prevShoot;
    this.prevShoot = inp.shoot;
    if (this.phase === 'intro') { if (this.t > 1.6) this.nextKick(); return; }
    if (this.phase === 'aim') {
      const sp = this.charging ? 0.7 : 1.5;
      this.aim.u = U.clamp(this.aim.u + inp.mx * sp * dt, -1.25, 1.25);
      this.aim.v = U.clamp(this.aim.v - inp.my * sp * dt, 0, 1.3);
      if (sd) { this.charging = true; this.pw = 0; }
      if (this.charging) this.pw = Math.min(1, this.pw + dt / (1.1 / 1.2));
      if (su && this.charging) { this.charging = false; this.release(); }
      return;
    }
    if (this.phase === 'pick') {
      if (Math.hypot(inp.mx, inp.my) > 0.4) {
        this.zone.c = inp.mx < -0.35 ? 0 : inp.mx > 0.35 ? 2 : 1;
        this.zone.r = inp.my < -0.35 ? 0 : inp.my > 0.35 ? 1 : this.zone.r;
      }
      if (sd || this.t > 4) this.confirmZone();
      return;
    }
    if (this.phase === 'wait') { if (this.t > 0.7) this.release(); return; }
    if (this.phase === 'anim') {
      this.anim.t += dt;
      if (this.anim.t > this.anim.end) this.finishKick();
      return;
    }
    if (this.phase === 'end') { if (this.t > 2.6 && !this.done) { this.done = true; this.o.onDone(this.result); } }
  }
  tap(x, y) {
    if (this.phase === 'pick') {
      if (x >= PKG.x0 - 70 && x <= PKG.x1 + 70 && y >= PKG.y0 - 50 && y <= PKG.y1 + 30) {
        this.zone.c = x < PKG.cx - PKW / 6 ? 0 : x > PKG.cx + PKW / 6 ? 2 : 1;
        this.zone.r = y < (PKG.y0 + PKG.y1) / 2 ? 0 : 1;
        this.confirmZone();
      }
    }
  }
  nextKick() {
    if (this.decided()) return this.finish();
    this.t = 0; this.pw = 0; this.charging = false; this.anim = null; this.banner = null;
    this.aim = { u: 0, v: 0.4 };
    if (this.userKicking()) this.phase = 'aim';
    else if (this.userKeeping()) { this.phase = 'pick'; this.zone = { c: 1, r: 1 }; }
    else this.phase = 'wait';
  }
  confirmZone() { this.userZone = { c: this.zone.c, r: this.zone.r }; this.release(); }
  release() {
    const info = this.kicker(), gk = this.keeper();
    let u, v, pw;
    if (this.phase === 'aim') {
      const A = this.wobbleAmp(info), tt = this.t;
      u = this.aim.u + A * (Math.sin(tt * 2.3) + Math.sin(tt * 3.7 + 1)) / 2 + U.randn() * A * 0.3;
      v = this.aim.v + A * 0.7 * (Math.sin(tt * 2.9 + 2) + Math.sin(tt * 1.7)) / 2 + U.randn() * A * 0.2;
      pw = this.pw;
    } else {
      const nat = this.natural(info), r = Math.random();
      const side = r < 0.45 ? nat : r < 0.8 ? -nat : 0;
      u = side * (0.45 + Math.random() * 0.4) + (side === 0 ? U.randn() * 0.15 : 0);
      v = 0.12 + Math.random() * 0.65;
      const sig = 0.04 + (100 - this.sho(info)) / 100 * 0.32 + (this.sudden() ? 0.04 : 0);
      u += U.randn() * sig; v += U.randn() * sig * 0.7;
      pw = U.clamp(this.overT(info) - 0.12 + U.randn() * (0.04 + (100 - this.sho(info)) / 100 * 0.15), 0.3, 0.95);
    }
    if (pw > this.overT(info)) v += (pw - this.overT(info)) * 3.2;
    if (pw < 0.25) v -= 0.08;
    v = Math.max(0.03, v);
    // 골키퍼 선택
    let gz;
    const col = (x) => x < -0.33 ? 0 : x > 0.33 ? 2 : 1, row = (y) => y > 0.5 ? 0 : 1;
    if (this.userKeeping() && this.userZone) gz = this.userZone;
    else {
      const lvl = this.o.user === 1 - this.turn ? 3 : this.o.level;
      const read = 0.06 + lvl * 0.025 + (gk.traits.includes('PK 장인') ? 0.1 : 0) + ((gk.isGK ? gk.stats.gpos : 50) - 75) / 300;
      if (Math.random() < read) gz = { c: col(u), r: row(v) };
      else { const r = Math.random(); gz = { c: r < 0.38 ? 0 : r < 0.62 ? 1 : 2, r: Math.random() < .5 ? 0 : 1 }; }
    }
    // 결과
    const au = Math.abs(u);
    let out;
    if (au > 1.04 || v > 1.04) out = v > 1.04 && au <= 1.04 ? 'over' : 'wide';
    else if (au > 0.96 || v > 0.97) out = Math.random() < 0.45 ? 'post_in' : 'post_out';
    else out = 'on';
    let saved = false;
    if (out === 'on' || out === 'post_in') {
      const bc = col(u), br = row(v);
      let p = 0;
      if (bc === gz.c) {
        p = (gz.r === br ? 0.68 : 0.34) - (pw - 0.5) * 0.4;
        if (bc !== 1) p -= Math.max(0, au - 0.6) / 0.4 * 0.3 + (br === 0 ? Math.max(0, v - 0.7) / 0.3 * 0.2 : 0);
      } else if (Math.abs(bc - gz.c) === 1) p = bc === 1 ? (br === 1 ? 0.18 : 0.05) - pw * 0.08 : 0.05;
      const far = Math.abs(bc - gz.c) === 2; // 반대쪽으로 날았으면 못 막음
      if (pw < 0.3 && Math.abs(bc - gz.c) <= 1) p += 0.25;
      const gkRea = gk.isGK ? gk.stats.rea : 50, gkPos = gk.isGK ? gk.stats.gpos : 50;
      p += (gkRea - 75) / 200 + (gkPos - 75) / 250;
      p -= (this.sho(info) - 75) / 220; // 슛 좋은 키커는 더 구석·더 세게
      if (!this.userKeeping()) p += LEVELS[this.o.level].gk * (this.userKicking() ? 1 : 0.5);
      if (gk.traits.includes('PK 장인')) p += 0.15;
      saved = !far && Math.random() < U.clamp(p, 0, 0.92);
    }
    let res;
    if (out === 'over' || out === 'wide') res = 'miss';
    else if (out === 'post_out') res = 'post';
    else res = saved ? 'save' : 'goal';
    const nat = this.natural(info);
    this.anim = { t: 0, u, v, pw, gz, res, out, flight: 0.5 - pw * 0.18, foot: info.foot === 'L' ? 'L' : 'R', from: info.foot === 'L' ? 1 : -1, nat };
    this.anim.end = 0.55 + this.anim.flight + 1.5;
    this.planKeeper();
    this.phase = 'anim'; this.t = 0;
    this.resolved = false;
  }
  finishKick() {
    const ok = this.anim.res === 'goal';
    this.kicks[this.turn].push(ok);
    this.n[this.turn]++;
    // 교대
    if (this.n[0] === this.n[1]) this.turn = this.first;
    else this.turn = 1 - this.turn;
    this.nextKick();
  }
  finish() {
    const a = this.score(0), b = this.score(1);
    this.result = { winner: a > b ? 0 : 1, pk: [a, b] };
    this.phase = 'end'; this.t = 0;
    if (this.o.sfx) this.o.sfx(this.result.winner === this.o.user || this.o.user < 0 ? 'goal' : 'groan');
  }
  // ───── 그리기 ─────
  buildBg() {
    const c = document.createElement('canvas'); c.width = Math.round(844 * this.k); c.height = Math.round(390 * this.k);
    const g = c.getContext('2d'); g.setTransform(this.k, 0, 0, this.k, 0, 0);
    let gr = g.createLinearGradient(0, 0, 0, 180); gr.addColorStop(0, '#0A120F'); gr.addColorStop(1, '#16271F');
    g.fillStyle = gr; g.fillRect(0, 0, 844, 180);
    const T = this.o.teams, cols = ['#3A4E44', '#5A6E64', '#7B8C84', T[0].kit, T[1].kit, '#F2F5F3', '#2A3B33'];
    for (const [x, y, r] of this.crowd) {
      g.globalAlpha = 0.1 + y / 150 * 0.22; g.fillStyle = cols[Math.floor(r * cols.length)];
      g.beginPath(); g.arc(x, y, 2.4 + r * 0.8, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x, y + 4, 3.2, Math.PI, 0); g.fill();
    }
    g.globalAlpha = 1;
    // 광고판
    g.fillStyle = '#0F1A17'; g.fillRect(0, 150, 844, 30);
    gr = g.createLinearGradient(0, 152, 0, 178); gr.addColorStop(0, '#1C2E26'); gr.addColorStop(1, '#13211B');
    g.fillStyle = gr; g.fillRect(0, 152, 844, 26);
    g.font = '18px "Black Han Sans", "Noto Sans KR", sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (let x = -30, i = 0; x < 844; x += 150, i++) { g.fillStyle = i % 2 ? 'rgba(200,240,74,.55)' : 'rgba(242,245,243,.35)'; g.fillText(i % 2 ? '5:5 FUTSAL' : '2026 국가대항전', x, 166); }
    g.fillStyle = 'rgba(200,240,74,.5)'; g.fillRect(0, 177, 844, 1.5);
    // 바닥 (원근 줄무늬)
    const ys = [178, 190, 204, 222, 244, 272, 306, 346, 390];
    for (let i = 0; i < ys.length - 1; i++) { g.fillStyle = i % 2 ? '#21854C' : '#1D7644'; g.fillRect(0, ys[i], 844, ys[i + 1] - ys[i]); }
    gr = g.createLinearGradient(0, 178, 0, 240); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 178, 844, 62);
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, PKG.y1); g.lineTo(844, PKG.y1); g.stroke();
    g.beginPath(); g.moveTo(-20, PKG.y1); g.quadraticCurveTo(110, PKG.sy - 6, 268, PKG.sy); g.lineTo(576, PKG.sy); g.quadraticCurveTo(734, PKG.sy - 6, 864, PKG.y1); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(PKG.sx, PKG.sy + 1, 7, 2.2, 0, 0, Math.PI * 2); g.fill();
    // 골대 — 그물
    const bx0 = PKG.x0 + 12, bx1 = PKG.x1 - 12, by0 = PKG.y0 + 12, by1 = PKG.y1 - 7;
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath(); g.moveTo(PKG.x0, PKG.y0); g.lineTo(PKG.x1, PKG.y0); g.lineTo(PKG.x1, PKG.y1); g.lineTo(PKG.x0, PKG.y1); g.closePath(); g.fill();
    g.save();
    g.beginPath(); g.moveTo(PKG.x0, PKG.y0); g.lineTo(PKG.x1, PKG.y0); g.lineTo(PKG.x1, PKG.y1); g.lineTo(PKG.x0, PKG.y1); g.closePath(); g.clip();
    g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 1;
    for (let x = bx0; x <= bx1; x += 7) { g.beginPath(); g.moveTo(x, by0); g.lineTo(x, by1); g.stroke(); }
    for (let y = by0; y <= by1; y += 7) { g.beginPath(); g.moveTo(bx0, y); g.lineTo(bx1, y); g.stroke(); }
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      g.beginPath(); g.moveTo(PKG.x0, U.lerp(PKG.y0, PKG.y1, t)); g.lineTo(bx0, U.lerp(by0, by1, t)); g.stroke();
      g.beginPath(); g.moveTo(PKG.x1, U.lerp(PKG.y0, PKG.y1, t)); g.lineTo(bx1, U.lerp(by0, by1, t)); g.stroke();
    }
    for (let i = 0; i <= 18; i++) { const t = i / 18; g.beginPath(); g.moveTo(U.lerp(PKG.x0, PKG.x1, t), PKG.y0); g.lineTo(U.lerp(bx0, bx1, t), by0); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.5;
    g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
    g.restore();
    // 골대 프레임
    const post = (x, y, w, h, vert) => {
      const gg = vert ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
      gg.addColorStop(0, '#FFFFFF'); gg.addColorStop(0.6, '#E6ECE8'); gg.addColorStop(1, '#AEB8B3');
      g.fillStyle = gg; g.fillRect(x, y, w, h);
    };
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(PKG.x0, PKG.y1 + 2, 9, 2.5, 0, 0, 7); g.ellipse(PKG.x1, PKG.y1 + 2, 9, 2.5, 0, 0, 7); g.fill();
    post(PKG.x0 - 6, PKG.y0 - 6, 6, PKH + 6, true);
    post(PKG.x1, PKG.y0 - 6, 6, PKH + 6, true);
    post(PKG.x0 - 6, PKG.y0 - 6, PKW + 12, 6, false);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
    g.strokeRect(PKG.x0 - 6, PKG.y0 - 6, PKW + 12, PKH + 6);
    this.bg = c;
  }
  gx(u) { return PKG.cx + u * PKW / 2; }
  gy(v) { return PKG.y1 - v * PKH; }
  // 골키퍼 위치·자세 (날아가서 막는 동작 포함)
  keeperPose(now) {
    const A = this.anim;
    if (!A) {
      const base = { x: PKG.cx, y: PKG.y1 - 25 * GK_SC }, sway = this.phase === 'intro' ? 0 : Math.sin(now / 260) * 4;
      return { x: base.x + sway, y: base.y + Math.abs(Math.sin(now / 130)) * 0.8, rot: 0, J: keeperJ('ready', 0), air: 0, streak: 0 };
    }
    return this.gkPose(A, A.t);
  }
  // 시각 t의 다이빙 자세. A.gzA = 날아가는 구역, A.reach = 뻗는 정도, A.off = 다 뻗었을 때 몸 위치 보정(px), A.late = 늦게 반응(초)
  gkPose(A, t) {
    t -= A.late || 0;
    const base = { x: PKG.cx, y: PKG.y1 - 25 * GK_SC }, z = A.gzA || A.gz, sr = A.reach == null ? 1 : A.reach;
    const k = U.clamp((t - 0.5) / 0.42, 0, 1), e = 1 - Math.pow(1 - k, 2.2), es = e * sr;
    const ox = (A.off ? A.off.x : 0) * e, oy = (A.off ? A.off.y : 0) * e;
    const dip = t > 0.42 && t < 0.52 ? Math.sin((t - 0.42) / 0.1 * Math.PI) * 3 : 0;
    const c = z.c - 1, top = z.r === 0;
    if (c !== 0) {
      const ty = top ? PKG.y1 - PKH * 0.6 : PKG.y1 - 13 * GK_SC;
      let x = base.x + c * PKW * 0.17 * es + ox, y = U.lerp(base.y, ty, e) - Math.sin(Math.PI * k) * (top ? 12 : 5) + dip + oy;
      let rot = c * (top ? 1.2 : 1.48) * es;
      const f = U.clamp((t - 0.94) / 0.3, 0, 1);
      if (f > 0) { y = U.lerp(y, PKG.y1 - 9 * GK_SC, f * f); rot = c * U.lerp((top ? 1.2 : 1.48) * sr, 1.56, f); }
      return { x, y, rot, J: keeperJ('side', es, c), air: (base.y - y) / 40 + 0.4 * e, streak: k > 0.1 && k < 1 ? c : 0 };
    }
    if (top) {
      const up = Math.sin(Math.min(1, k) * Math.PI * 0.5) * 30 * sr - U.clamp((t - 0.95) / 0.3, 0, 1) * 30 * sr;
      return { x: base.x + ox, y: base.y - up + dip + oy, rot: 0, J: keeperJ('up', es), air: up / 30, streak: 0 };
    }
    return { x: base.x + ox, y: base.y + 6 * e + dip + oy, rot: 0, J: keeperJ('low', es), air: 0, streak: 0 };
  }
  // 골키퍼 몸을 캡슐(선분+반지름) 목록으로 — 공이 닿는지 판단용
  gkCaps(pose) {
    const { x, y, rot, J } = pose, cs = Math.cos(rot), sn = Math.sin(rot);
    const T = (q) => ({ x: x + (q.x * cs - q.y * sn) * GK_SC, y: y + (q.x * sn + q.y * cs) * GK_SC });
    const cap = (a, b, r) => [T(a), T(b), r * GK_SC];
    const out = [cap(P2(0, -3), P2(0, -21), 11), cap(P2(0, -33.6), P2(0, -33.6), 7.4)];
    for (const S of ['L', 'R']) {
      const el = J['el' + S], wr = J['wr' + S], dx = wr.x - el.x, dy = wr.y - el.y, L = Math.hypot(dx, dy) || 1;
      out.push(cap(J['sh' + S], el, 2.8), cap(el, wr, 2.7), cap(wr, P2(wr.x + dx / L * 5, wr.y + dy / L * 5), 3.7));
      const an = J['ank' + S];
      out.push(cap(J['hip' + S], J['knee' + S], 4.2), cap(J['knee' + S], an, 3), cap(an, P2(an.x, an.y + 1.6), 4));
    }
    return out;
  }
  // 점(공 중심)과 몸 표면 사이 거리 (음수 = 겹침) + 가장 가까운 몸 위 점
  gkGap(pose, px, py) {
    let best = { d: 1e9, qx: px, qy: py };
    for (const [a, b, r] of this.gkCaps(pose)) {
      const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
      const tt = L2 ? U.clamp(((px - a.x) * dx + (py - a.y) * dy) / L2, 0, 1) : 0;
      const qx = a.x + dx * tt, qy = a.y + dy * tt, d = Math.hypot(px - qx, py - qy) - r;
      if (d < best.d) best = { d, qx, qy };
    }
    return best;
  }
  // 결과에 맞는 다이빙: 선방이면 공이 장갑·몸에 닿게, 골·골대·빗나감이면 공이 몸을 비켜가게
  planKeeper() {
    const A = this.anim, tc = 0.55 + A.flight, R = 8.2;
    const tx = this.gx(A.u), ty = this.gy(A.v) - R * 0.3;
    const gap = () => this.gkGap(this.gkPose(A, tc), tx, ty);
    A.gzA = A.gz; A.reach = 1; A.off = { x: 0, y: 0 }; A.late = 0;
    if (A.res === 'save') {
      const fit = (z) => {
        A.gzA = z; A.off = { x: 0, y: 0 };
        const g = gap(), need = g.d + R * 0.4; // 공이 장갑에 살짝 겹칠 만큼
        if (need > 0) { const dx = tx - g.qx, dy = ty - g.qy, L = Math.hypot(dx, dy) || 1; A.off = { x: dx / L * need, y: dy / L * need }; }
        return Math.max(0, need);
      };
      const n1 = fit(A.gz);
      if (n1 > (this.userKeeping() ? 60 : 28)) { // 고른 쪽에서 너무 멀면 공 쪽으로 반응해서 막는 모습 (직접 고른 구역은 웬만하면 유지)
        const keep = { z: A.gzA, off: A.off };
        const n2 = fit({ c: this.gx(A.u) < PKG.cx - PKW / 6 ? 0 : this.gx(A.u) > PKG.cx + PKW / 6 ? 2 : 1, r: A.v > 0.5 ? 0 : 1 });
        if (n2 >= n1) { A.gzA = keep.z; A.off = keep.off; }
      }
      return;
    }
    const need = R + 7;
    if (gap().d >= need) return;
    let best = null;
    for (const lt of [0, 0.08, 0.16]) for (const sr of [1, 0.85, 0.7, 0.55]) for (const oy of [0, 10, -10, 20, -20, 30, -30]) for (const ox of [0, 10, -10, 20, -20]) {
      A.late = lt; A.reach = sr; A.off = { x: ox, y: oy };
      if (this.gkPose(A, tc).y > PKG.y1 - 9 * GK_SC + 2) continue; // 땅 밑으로 꺼지지 않게
      const d = gap().d, cost = lt * 120 + (1 - sr) * 60 + Math.abs(oy) + Math.abs(ox) * 1.3;
      const sc = d >= need ? cost : 1000 - d;
      if (!best || sc < best.sc) best = { sc, lt, sr, ox, oy };
    }
    A.late = best.lt; A.reach = best.sr; A.off = { x: best.ox, y: best.oy };
  }
  draw(g, now) {
    if (!this.bg) this.buildBg();
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, 0, 0);
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    const info = this.phase === 'intro' || this.phase === 'end' ? null : this.kicker();
    const kT = this.o.teams[this.turn], gT = this.o.teams[1 - this.turn];
    const gkInfo = this.keeper();
    const A = this.anim;
    // 공 (실제보다 약 1.4배 크게 — 잘 보이게)
    const sx = PKG.sx, sy = PKG.sy - 10, R0 = 10.5, R1 = 8.2;
    let bx = sx, by = sy, br = R0, brot = 0, bvis = true, shy = PKG.sy, inNet = false, ripple = null;
    if (A) {
      const t0 = 0.55, F = A.flight, tt = A.t - t0;
      const tx = this.gx(A.u), ty = this.gy(A.v) - R1 * 0.3;
      if (tt > 0) {
        const tau = Math.min(1, tt / F), p = 1 - Math.pow(1 - tau, 1.5);
        bx = U.lerp(sx, tx, p); by = U.lerp(sy, ty, p) - Math.sin(Math.PI * tau) * (10 + A.v * 8); br = U.lerp(R0, R1, p); brot = tt * 18;
        shy = U.lerp(PKG.sy, PKG.y1 + 2, p);
        if (tau >= 1) {
          const a2 = tt - F;
          if (!this.resolved) { this.resolved = true; this.onResolve(); }
          if (A.res === 'goal') {
            const q = Math.min(1, a2 / 0.16); inNet = true;
            bx = U.lerp(tx, PKG.cx + (tx - PKG.cx) * 0.88, q); by = Math.min(PKG.y1 - 9 - br, U.lerp(ty, ty + 6, q) + Math.max(0, a2 - 0.16) * 60); br = R1 * 0.92; shy = PKG.y1 - 6;
          } else if (A.res === 'save') { bx = tx + Math.sign(A.u || 1) * a2 * 120; by = ty + a2 * 200 - Math.sin(Math.min(1, a2 * 2) * Math.PI) * 26; br = R1 + a2 * 4; shy = PKG.y1 + 4 + a2 * 120; if (a2 > 0.9) bvis = false; }
          else if (A.res === 'post') { bx = tx - Math.sign(A.u || 1) * a2 * 110; by = ty + a2 * 170; br = R1 + a2 * 4; shy = PKG.y1 + 4 + a2 * 100; if (a2 > 0.9) bvis = false; }
          else { bx = tx + A.u * a2 * 120; by = ty - (A.out === 'over' ? a2 * 80 : -a2 * 6); br = Math.max(1, R1 - a2 * 4); if (a2 > 0.6) bvis = false; }
        }
      }
      if (A.res === 'goal' && tt > F) ripple = { x: PKG.cx + (tx - PKG.cx) * 0.88, y: ty + 4, q: Math.min(1, (tt - F) / 0.35) };
    }
    // 그물 안에 들어간 공은 골키퍼 뒤에 그림 (골라인 너머)
    if (inNet) {
      if (ripple) { g.strokeStyle = 'rgba(255,255,255,' + (0.65 * (1 - ripple.q)) + ')'; g.lineWidth = 2; g.beginPath(); g.ellipse(ripple.x, ripple.y, 6 + ripple.q * 18, 4 + ripple.q * 12, 0, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(bx + 2, Math.max(by + br * 0.8, shy), br * 1.05, br * 0.32, 0, 0, Math.PI * 2); g.fill();
      drawPkBall(g, bx, by, br, brot);
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx - br - 2, by); g.lineTo(bx + br + 2, by); g.moveTo(bx, by - br - 2); g.lineTo(bx, by + br + 2); g.stroke();
      bvis = false;
    }
    // 골키퍼
    const kp = this.keeperPose(now);
    g.fillStyle = 'rgba(0,0,0,' + (0.3 - Math.min(0.18, kp.air * 0.12)) + ')';
    g.beginPath(); g.ellipse(kp.x + Math.sin(kp.rot) * 20, PKG.y1 + 1, 17 + Math.abs(Math.sin(kp.rot)) * 14, 3.4, 0, 0, Math.PI * 2); g.fill();
    if (kp.streak) {
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const yy = kp.y - 20 + i * 14; g.beginPath(); g.moveTo(kp.x - kp.streak * (30 + i * 6), yy); g.lineTo(kp.x - kp.streak * (52 + i * 6), yy + 2); g.stroke(); }
    }
    drawFigure(g, kp.x, kp.y, GK_SC, kp.rot, { look: gkInfo.look, kit: gT.gkKit, shorts: '#1C1F26', sock: gT.gkKit, gk: true, mouth: A && A.t > 0.5 ? 6.4 : 5.4 }, kp.J, 'front');
    // 수비 구역 선택
    if (this.phase === 'pick') {
      const cw = PKW / 3, rh = PKH / 2;
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        const x = PKG.x0 + c * cw + 2, y = PKG.y0 + r * rh + 2, sel = this.zone.c === c && this.zone.r === r;
        g.fillStyle = sel ? 'rgba(200,240,74,.32)' : 'rgba(15,26,23,.22)';
        g.strokeStyle = sel ? '#C8F04A' : 'rgba(200,240,74,.6)'; g.lineWidth = sel ? 2.5 : 1.5;
        g.beginPath(); rrPath(g, x, y, cw - 4, rh - 4, 7); g.fill(); g.stroke();
      }
    }
    if (bvis) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(bx + 2, Math.max(by + br * 0.8, shy), br * 1.05, br * 0.32, 0, 0, Math.PI * 2); g.fill(); }
    const drawBallNow = () => { if (bvis) drawPkBall(g, bx, by, br, brot); };
    // 키커
    if (info || A) {
      const kinfo = info || this.kicker();
      const from = kinfo.foot === 'L' ? 1 : -1;
      let kx = sx + from * 44, ky = 384, ksc = KICK_SC, run = 0, ra = 0, kick = 0;
      if (A) {
        const r = U.clamp(A.t / 0.55, 0, 1);
        kx = U.lerp(sx + from * 44, sx + from * 13, r); ky = U.lerp(384, 350, r); ksc = U.lerp(KICK_SC, KICK_SC * 0.93, r);
        run = A.t * 15; ra = r < 1 ? 1 : 0;
        const kk = A.t - 0.42;
        if (kk > 0) kick = kk < 0.14 ? kk / 0.14 * 0.45 : kk < 0.5 ? 0.45 + Math.min(0.55, (kk - 0.14) / 0.2 * 0.55) : Math.max(0, 1 - (kk - 0.5) / 0.3);
      } else if (this.phase === 'aim' && this.charging) ky = 384 + Math.sin(now / 90) * 0.6;
      const J = kickerJ(run, ra, kick, kinfo.foot === 'L' ? 'L' : 'R');
      const py = ky - 29 * ksc - (ra ? Math.abs(Math.sin(run)) * 2 : 0);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(kx, ky, 16 * ksc / KICK_SC, 3.6, 0, 0, Math.PI * 2); g.fill();
      const P = { look: kinfo.look, kit: kT.kit, num: this.n[this.turn] + 1 };
      if (A && A.t > 0.55) { drawFigure(g, kx, py, ksc, 0, P, J, 'back'); drawBallNow(); }
      else { drawBallNow(); drawFigure(g, kx, py, ksc, 0, P, J, 'back'); }
    } else drawBallNow();
    // 조준점
    if (this.phase === 'aim') {
      const Aw = this.wobbleAmp(info), tt = this.t;
      const u = this.aim.u + Aw * (Math.sin(tt * 2.3) + Math.sin(tt * 3.7 + 1)) / 2;
      const v = this.aim.v + Aw * 0.7 * (Math.sin(tt * 2.9 + 2) + Math.sin(tt * 1.7)) / 2;
      const x = this.gx(u), y = this.gy(v);
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.setLineDash([3, 6]); g.lineWidth = 2;
      g.beginPath(); g.moveTo(PKG.sx, PKG.sy - 14); g.quadraticCurveTo((PKG.sx + x) / 2, (PKG.sy + y) / 2 - 40, x, y); g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(200,240,74,.55)'; g.lineWidth = 1.5; g.setLineDash([4, 4]);
      g.beginPath(); g.arc(x, y, 10 + Aw * PKW * 0.2, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(200,240,74,.18)'; g.strokeStyle = '#C8F04A'; g.lineWidth = 2.2;
      g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); g.stroke();
      g.lineWidth = 2; g.beginPath();
      g.moveTo(x, y - 16); g.lineTo(x, y - 6); g.moveTo(x, y + 6); g.lineTo(x, y + 16); g.moveTo(x - 16, y); g.lineTo(x - 6, y); g.moveTo(x + 6, y); g.lineTo(x + 16, y); g.stroke();
    }
    this.drawHud(g, now, info);
  }
  onResolve() {
    const A = this.anim, me = this.o.user;
    const txt = { goal: '골!', save: '선방!', miss: A.out === 'over' ? '넘어감' : '빗나감', post: '골대!' }[A.res];
    const good = me < 0 ? A.res === 'goal' : (this.turn === me ? A.res === 'goal' : A.res !== 'goal');
    this.banner = { text: txt, good, t0: performance.now() };
    if (this.o.sfx) {
      if (A.res === 'goal') this.o.sfx(good ? 'goal' : 'groan');
      else if (A.res === 'post') this.o.sfx('post');
      else this.o.sfx(good ? 'cheer' : 'groan');
      this.o.sfx('kick');
    }
  }
  drawHud(g, now, info) {
    const T = this.o.teams;
    // 점수판
    const W = 236, H = 58;
    g.fillStyle = 'rgba(15,26,23,.92)'; g.strokeStyle = '#2A3B33'; g.lineWidth = 1;
    g.beginPath(); rrPath(g, 14, 10, W, H, 12); g.fill(); g.stroke();
    for (let i = 0; i < 2; i++) {
      const y = 25 + i * 26;
      const fl = GFX.flag(T[i].code);
      if (fl.complete && fl.naturalWidth) g.drawImage(fl, 24, y - 7.5, 20, 15);
      g.fillStyle = '#F2F5F3'; g.font = '700 12px "Noto Sans KR", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(T[i].name, 50, y);
      const ks = this.kicks[i], tot = Math.max(PK_N, ks.length + (this.phase !== 'end' && this.turn === i ? 1 : 0));
      const show = Math.min(tot, 5), start = tot - show;
      for (let j = 0; j < show; j++) {
        const kidx = start + j, x = 128 + j * 17, val = ks[kidx];
        g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2);
        if (val === true) { g.fillStyle = '#C8F04A'; g.fill(); }
        else if (val === false) { g.fillStyle = '#FF9F43'; g.fill(); g.strokeStyle = '#0F1A17'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 2.5, y - 2.5); g.lineTo(x + 2.5, y + 2.5); g.moveTo(x + 2.5, y - 2.5); g.lineTo(x - 2.5, y + 2.5); g.stroke(); }
        else if (kidx === ks.length && this.turn === i && this.phase !== 'end') { g.strokeStyle = '#C8F04A'; g.lineWidth = 2; g.stroke(); }
        else { g.strokeStyle = '#3A4E44'; g.lineWidth = 1.5; g.stroke(); }
      }
      g.fillStyle = '#F2F5F3'; g.font = '16px "Black Han Sans", sans-serif'; g.textAlign = 'right';
      g.fillText(String(this.score(i)), W + 4, y + 1);
    }
    // 가운데 제목
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = 'rgba(15,26,23,.88)'; g.beginPath(); rrPath(g, 262, 3, 320, info ? 44 : 30, 12); g.fill();
    g.fillStyle = '#F2F5F3'; g.font = '20px "Black Han Sans", "Noto Sans KR", sans-serif';
    g.fillText(this.sudden() && this.phase !== 'end' ? '서든데스' : '승부차기', 422, 25);
    if (info) {
      g.font = '500 11px "Noto Sans KR", sans-serif'; g.fillStyle = '#C9D6CF';
      const nth = this.n[this.turn] + 1;
      const tr = info.traits.filter((x) => x === '세트피스 키커' || x === '피니셔' || x === '해결사');
      g.fillText(T[this.turn].name + ' ' + nth + '번째 키커 · ' + info.name + ' · ' + footLabel(info) + ' · 슛 ' + this.sho(info) + (tr.length ? ' · ' + tr.join('·') : ''), 422, 40);
      // 골키퍼 능력치
      const gk = this.keeper(), gt = gk.isGK ? '반응 ' + gk.stats.rea + ' · 위치 ' + gk.stats.gpos : '';
      const gtxt = 'GK ' + gk.name + (gt ? ' · ' + gt : '') + (gk.traits.includes('PK 장인') ? ' · PK 장인' : '');
      g.font = '700 10px "Noto Sans KR", sans-serif';
      const gw = g.measureText(gtxt).width + 14;
      g.fillStyle = 'rgba(15,26,23,.85)'; g.beginPath(); rrPath(g, 422 - gw / 2, PKG.y1 + 6, gw, 16, 8); g.fill();
      g.fillStyle = gk.traits.includes('PK 장인') ? '#F5C542' : '#C9D6CF'; g.textBaseline = 'middle'; g.fillText(gtxt, 422, PKG.y1 + 14); g.textBaseline = 'alphabetic';
    }
    // 오른쪽 패널
    if (this.phase === 'aim') {
      const x = 800, y0 = 120, h = 150;
      g.fillStyle = '#0F1A17'; g.strokeStyle = '#3A4E44'; g.lineWidth = 1;
      g.beginPath(); rrPath(g, x, y0, 16, h, 8); g.fill(); g.stroke();
      g.save(); g.beginPath(); rrPath(g, x, y0, 16, h, 8); g.clip();
      const oT = this.overT(info);
      g.fillStyle = 'rgba(255,159,67,.45)'; g.fillRect(x, y0, 16, h * (1 - oT));
      g.fillStyle = 'rgba(200,240,74,.28)'; g.fillRect(x, y0 + h * (1 - oT), 16, h * (oT - 0.3));
      g.fillStyle = this.pw > oT ? '#FF9F43' : '#E6ECE8'; g.fillRect(x, y0 + h * (1 - this.pw), 16, h * this.pw);
      g.restore();
      g.font = '700 9px "Noto Sans KR", sans-serif'; g.textAlign = 'right';
      g.fillStyle = '#FF9F43'; g.fillText('넘어감', x - 5, y0 + 12);
      g.fillStyle = '#C8F04A'; g.fillText('적정', x - 5, y0 + h * 0.45);
      g.fillStyle = '#9FB3A9'; g.fillText('약함', x - 5, y0 + h - 4);
      if (!this.coarse) { g.textAlign = 'center'; g.fillStyle = '#C9D6CF'; g.font = '500 10px "Noto Sans KR", sans-serif'; g.fillText('방향키 조준 · D 길게', 760, y0 + h + 22); }
    } else if (this.phase === 'pick') {
      g.fillStyle = 'rgba(15,26,23,.92)'; g.strokeStyle = '#2A3B33'; g.lineWidth = 1;
      g.beginPath(); rrPath(g, 662, 10, 168, 60, 12); g.fill(); g.stroke();
      g.textAlign = 'left'; g.fillStyle = '#9FB3A9'; g.font = '700 10px "Noto Sans KR", sans-serif'; g.fillText('수비 차례 · 우리 골키퍼', 674, 28);
      g.fillStyle = '#F2F5F3'; g.font = '700 12px "Noto Sans KR", sans-serif'; g.fillText('6구역 중 막을 곳 탭', 674, 46);
      g.fillStyle = '#2A3B33'; g.fillRect(674, 56, 144, 4);
      g.fillStyle = '#C8F04A'; g.fillRect(674, 56, 144 * Math.max(0, 1 - this.t / 4), 4);
    }
    if (this.phase === 'intro') {
      g.fillStyle = 'rgba(15,26,23,.85)'; g.beginPath(); rrPath(g, 272, 150, 300, 70, 14); g.fill();
      g.fillStyle = '#F2F5F3'; g.font = '22px "Black Han Sans", sans-serif'; g.textAlign = 'center';
      g.fillText('승부차기', 422, 182);
      g.font = '500 12px "Noto Sans KR", sans-serif'; g.fillStyle = '#C9D6CF';
      g.fillText(T[this.first].name + ' 먼저 찹니다', 422, 204);
    }
    if (this.banner) {
      const age = (performance.now() - this.banner.t0) / 1000;
      if (age < 1.4) {
        const s = 1 + Math.max(0, 0.25 - age) * 1.6;
        g.save(); g.translate(422, 262); g.scale(s, s);
        g.font = '44px "Black Han Sans", "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 6; g.strokeStyle = 'rgba(15,26,23,.9)'; g.strokeText(this.banner.text, 0, 0);
        g.fillStyle = this.banner.good ? '#C8F04A' : '#FF9F43'; g.fillText(this.banner.text, 0, 0);
        g.restore();
      }
    }
    if (this.phase === 'end' && this.result) {
      g.fillStyle = 'rgba(15,26,23,.88)'; g.beginPath(); rrPath(g, 252, 130, 340, 110, 16); g.fill();
      g.strokeStyle = '#C8F04A'; g.lineWidth = 2; g.stroke();
      const w = this.result.winner;
      g.textAlign = 'center'; g.fillStyle = '#F2F5F3';
      g.font = '30px "Black Han Sans", sans-serif'; g.fillText(T[w].name + ' 승리', 422, 178);
      g.font = '700 14px "Noto Sans KR", sans-serif'; g.fillStyle = '#C9D6CF';
      g.fillText('승부차기 ' + this.result.pk[0] + ' : ' + this.result.pk[1], 422, 210);
    }
  }
}
