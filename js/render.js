// 그래픽 — Kenney 스프라이트 재색칠 + 경기장 렌더러
'use strict';
const HEAD_TPL = [[187, 128, 68], [126, 81, 37], [255, 224, 177], [196, 162, 111]]; // 0번 몸통: 머리, 머리 그림자, 피부, 피부 그림자
const GFX = {
  bodies: [], ball: null, cache: new Map(), flags: {},
  load(cb) {
    let n = SPRITES.bodies.length + 1;
    const done = () => { if (--n === 0) cb(); };
    SPRITES.bodies.forEach((src, i) => { const im = new Image(); im.onload = done; im.onerror = done; im.src = src; this.bodies[i] = im; });
    this.ball = new Image(); this.ball.onload = done; this.ball.onerror = done; this.ball.src = SPRITES.ball;
  },
  flag(code) {
    const T = TEAMS[code];
    if (T.club) { // 클럽: 엠블럼 대신 유니폼 색 배지 + 약칭
      if (!this.flags[code]) { const c = document.createElement('canvas'); c.width = 60; c.height = 42; const x = c.getContext('2d'); x.fillStyle = T.kit; x.fillRect(0, 0, 60, 42); if (T.pattern && T.pattern.startsWith('stripe:')) { x.fillStyle = T.pattern.slice(7); for (let i = 8; i < 60; i += 16) x.fillRect(i, 0, 8, 42); } x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 26, 60, 16); x.fillStyle = '#fff'; x.font = '800 13px sans-serif'; x.textAlign = 'center'; x.fillText(code, 30, 39); c.complete = true; c.naturalWidth = 60; this.flags[code] = c; }
      return this.flags[code];
    }
    const f = T.flag;
    if (!this.flags[f]) { const im = new Image(); im.src = 'assets/flags/' + f + '.svg'; this.flags[f] = im; }
    return this.flags[f];
  },
  // 주황 유니폼 픽셀(채도 높고 색상 0.03~0.085)을 국가 색으로 바꿈
  kit(look, color, pat) {
    const key = look + color + (pat || '');
    if (this.cache.has(key)) return this.cache.get(key);
    const im = this.bodies[0]; // 0번 몸통을 틀로 쓰고 피부·머리색을 팔레트 교체
    const c = document.createElement('canvas');
    c.width = SPRITE_SIZE[0]; c.height = SPRITE_SIZE[1];
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    try {
      const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      const main = U.hex2rgb(color);
      const lum = (main[0] * .3 + main[1] * .59 + main[2] * .11) / 255;
      const dk = main.map((v) => Math.round(v * (lum > .8 ? .62 : .58)));
      const stp = pat && pat.startsWith('stripe:') ? U.hex2rgb(pat.slice(7)) : null; // 세로 줄무늬(유벤투스·아틀레티코·바르사·뉴캐슬)
      const wm = stp || [242, 242, 242], wd = wm.map((v) => Math.round(v * .62)); // 체크무늬 흰 칸 / 줄무늬 색
      const lc = U.lookCols(look), tgt = [lc.hair, lc.hairD, lc.skin, lc.skinD].map(U.hex2rgb);
      const head = (i) => { // 틀의 머리·피부색과 가장 가까운 색이면 선수 팔레트로 교체
        let bi = -1, bd = 3600;
        for (let k = 0; k < 4; k++) {
          const q = HEAD_TPL[k], d = (a[i] - q[0]) ** 2 + (a[i + 1] - q[1]) ** 2 + (a[i + 2] - q[2]) ** 2;
          if (d < bd) { bd = d; bi = k; }
        }
        if (bi >= 0) { a[i] = tgt[bi][0]; a[i + 1] = tgt[bi][1]; a[i + 2] = tgt[bi][2]; }
      };
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 3] === 0) continue;
        const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx, s = mx ? (mx - mn) / mx : 0;
        if (s < 0.78 || mx === mn) { head(i); continue; }
        let h;
        if (mx === r) h = ((g - b) / (mx - mn)) / 6; else if (mx === g) h = (2 + (b - r) / (mx - mn)) / 6; else h = (4 + (r - g) / (mx - mn)) / 6;
        if (h < 0) h += 1;
        if (h < 0.03 || h > 0.085) { head(i); continue; }
        const t = U.clamp((v - 0.55) / (0.92 - 0.55), 0, 1);
        const q = i >> 2, wh = stp ? (((q % c.width) / 9) | 0) % 2 === 1 : pat === 'check' && ((((q % c.width) / 7) | 0) + (((q / c.width) / 7) | 0)) % 2 === 1;
        const M = wh ? wm : main, D = wh ? wd : dk;
        a[i] = D[0] + (M[0] - D[0]) * t; a[i + 1] = D[1] + (M[1] - D[1]) * t; a[i + 2] = D[2] + (M[2] - D[2]) * t;
      }
      x.putImageData(d, 0, 0);
    } catch (e) { /* file:// 등에서 실패하면 원본 유지 */ }
    // 축소용 중간 크기
    const h2 = document.createElement('canvas');
    h2.width = 41; h2.height = 62;
    const y = h2.getContext('2d'); y.imageSmoothingQuality = 'high';
    y.drawImage(c, 0, 0, 41, 62);
    const out = { full: c, half: h2 };
    this.cache.set(key, out);
    return out;
  },
};

function shade(hex, amt) { // amt>0 밝게, <0 어둡게
  const c = U.hex2rgb(hex);
  const f = amt > 0 ? (v) => v + (255 - v) * amt : (v) => v * (1 + amt);
  return 'rgb(' + c.map((v) => Math.round(U.clamp(f(v), 0, 255))).join(',') + ')';
}
function lum(hex) { const c = U.hex2rgb(hex); return (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255; }

class Renderer {
  constructor(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.k = 1; this.fx = [];
    this.setView(15, 92, 54);
  }
  resize(k) {
    this.k = k;
    this.cv.width = Math.round(844 * k); this.cv.height = Math.round(390 * k);
    this.bg = null;
  }
  setView(s, ox, oy) { if (this.s !== s || this.ox !== ox || this.oy !== oy) { this.s = s; this.ox = ox; this.oy = oy; this.bg = null; } }
  X(x) { return this.ox + x * this.s; }
  Y(y) { return this.oy + y * this.s; }
  buildBg() {
    const c = document.createElement('canvas');
    c.width = this.cv.width; c.height = this.cv.height;
    const g = c.getContext('2d');
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    const s = this.s, X = (x) => this.X(x), Y = (y) => this.Y(y);
    g.fillStyle = '#0F1A17'; g.fillRect(0, 0, 844, 390);
    // 바깥 잔디
    g.fillStyle = '#1A6B3E';
    rr(g, X(-1.6), Y(-1.2), 47.2 * s, 24.4 * s, 12); g.fill();
    // 줄무늬
    for (let i = 0; i < 11; i++) { g.fillStyle = i % 2 ? '#21854C' : '#1E7A46'; g.fillRect(X(i * 4), Y(0), 4 * s, 22 * s); }
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
    g.strokeRect(X(0), Y(0), 44 * s, 22 * s);
    g.beginPath(); g.moveTo(X(22), Y(0)); g.lineTo(X(22), Y(22)); g.stroke();
    g.beginPath(); g.arc(X(22), Y(11), 3 * s, 0, Math.PI * 2); g.stroke();
    dot(g, X(22), Y(11), 2.5);
    for (const side of [0, 1]) {
      const sx = side ? -1 : 1, bx = side ? 44 : 0;
      g.beginPath();
      if (side) g.arc(X(bx), Y(9.5), 6 * s, Math.PI * 1.5, Math.PI, true);
      else g.arc(X(bx), Y(9.5), 6 * s, -Math.PI / 2, 0, false);
      g.lineTo(X(bx + sx * 6), Y(12.5));
      if (side) g.arc(X(bx), Y(12.5), 6 * s, Math.PI, Math.PI * 0.5, true);
      else g.arc(X(bx), Y(12.5), 6 * s, 0, Math.PI / 2, false);
      g.stroke();
      dot(g, X(bx + sx * 6), Y(11), 2.2); dot(g, X(bx + sx * 10), Y(11), 2.2);
      // 골대 (그물)
      const gx0 = side ? X(44) : X(-1.1), gw = 1.1 * s, gy0 = Y(9.5), gh = 3 * s;
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(gx0, gy0, gw, gh);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(gx0 + gw * k / 4, gy0); g.lineTo(gx0 + gw * k / 4, gy0 + gh); g.stroke(); }
      for (let k = 1; k < 9; k++) { g.beginPath(); g.moveTo(gx0, gy0 + gh * k / 9); g.lineTo(gx0 + gw, gy0 + gh * k / 9); g.stroke(); }
      g.strokeStyle = '#fff'; g.lineWidth = 2.5;
      g.beginPath();
      if (side) { g.moveTo(X(44), gy0); g.lineTo(gx0 + gw, gy0); g.lineTo(gx0 + gw, gy0 + gh); g.lineTo(X(44), gy0 + gh); }
      else { g.moveTo(X(0), gy0); g.lineTo(gx0, gy0); g.lineTo(gx0, gy0 + gh); g.lineTo(X(0), gy0 + gh); }
      g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(X(bx), gy0, 3, 0, 7); g.arc(X(bx), gy0 + gh, 3, 0, 7); g.fill();
    }
    // 코너 아크
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
    [[0, 0, 0], [44, 0, .5], [44, 22, 1], [0, 22, 1.5]].forEach(([x, y, a]) => { g.beginPath(); g.arc(X(x), Y(y), .3 * s, a * Math.PI, (a + .5) * Math.PI); g.stroke(); });
    this.bg = c;
  }
  draw(m, now) {
    const g = this.ctx;
    if (!this.bg) this.buildBg();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.bg, 0, 0);
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    const s = this.s;
    const ps = m.ps.slice().sort((a, b) => a.y - b.y);
    const user = !m.auto ? m.ctrl : null;
    // 조작 선수 표시 (발밑)
    if (user) {
      g.strokeStyle = '#C8F04A'; g.lineWidth = 2;
      g.beginPath(); g.arc(this.X(user.x), this.Y(user.y), 0.85 * s, 0, Math.PI * 2); g.stroke();
      const a = m.ball.owner === user ? m.userAim(user) : user.face;
      const r = 0.85 * s + 4, cx = this.X(user.x) + Math.cos(a) * r, cy = this.Y(user.y) + Math.sin(a) * r;
      g.fillStyle = '#C8F04A'; g.beginPath();
      g.moveTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5);
      g.lineTo(cx + Math.cos(a + 2.3) * 4, cy + Math.sin(a + 2.3) * 4);
      g.lineTo(cx + Math.cos(a - 2.3) * 4, cy + Math.sin(a - 2.3) * 4); g.fill();
    }
    // 받기 좋은 동료 (패스길 열림 + 주변 빔): 발밑 작은 링
    if (user) {
      g.save(); g.strokeStyle = 'rgba(200,240,74,.7)'; g.lineWidth = 2;
      for (const q of m.openMates()) { g.beginPath(); g.arc(this.X(q.x), this.Y(q.y), 0.68 * s, 0, 7); g.stroke(); }
      g.restore();
    }
    // 지금 패스하면 받을 동료 (발밑 점선 원)
    const pv = m.previewPass();
    if (pv && user) {
      g.save(); g.strokeStyle = 'rgba(242,245,243,.75)'; g.lineWidth = 1.5; g.setLineDash([3, 3]);
      g.beginPath(); g.arc(this.X(pv.x), this.Y(pv.y), 0.8 * s, 0, 7); g.stroke(); g.restore();
    }
    for (const p of ps) this.drawPlayer(g, p, m);
    // 이름표 + 달리기 게이지 (반투명, 공보다 먼저 그려서 공이 가려지지 않게)
    const bo = m.ball.owner;
    if (bo && bo !== user) this.label(g, bo, false, m.ball);
    if (user) this.label(g, user, true, m.ball);
    this.drawBall(g, m.ball);
    // 차지 게이지
    if (user && m.chg) {
      const k = m.chg.k, pw = U.clamp(m.chg.t / SHOT_FULL, 0, 1);
      const cx = this.X(user.x), cy = this.Y(user.y), r = 0.85 * s + 9;
      g.lineWidth = 4; g.strokeStyle = 'rgba(15,26,23,.7)';
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = pw > 0.88 ? '#FF9F43' : '#C8F04A';
      g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pw); g.stroke();
      if (k === 'shoot') {
        const a = -Math.PI / 2 + Math.PI * 2 * 0.88;
        g.strokeStyle = '#FF9F43'; g.lineWidth = 2; g.beginPath();
        g.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4)); g.lineTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); g.stroke();
      }
    }
    // 재개·골키퍼 안내
    const crs = window.matchMedia && matchMedia('(pointer:coarse)').matches;
    if (user && user.isGK && m.ball.owner === user) {
      const t = (crs ? '패스 짧게 · 슛 길게' : 'S 짧게 · D 길게') + (user.hands ? ' · ' + Math.max(1, Math.ceil(4 - (user.holdT || 0))) + '초' : '');
      this.bubble(g, U.clamp(this.X(user.x), 90, 754), this.Y(user.y) + 0.9 * s + 14, t);
    } else if (user && m.phase === 'restart' && m.rs && m.rs.taker === user && m.rs.ready) {
      const pen = m.rs && m.rs.type === 'pen2';
      this.bubble(g, this.X(user.x), this.Y(user.y) + 0.9 * s + 14, pen ? (crs ? '슛으로 차기' : 'D 슛') : crs ? '패스로 시작' : 'S 패스로 시작');
    }
    // 효과
    this.fx = this.fx.filter((f) => now - f.t0 < f.dur);
    for (const f of this.fx) {
      const k = (now - f.t0) / f.dur;
      g.globalAlpha = 1 - k;
      if (f.kind === 'text') {
        g.font = '900 11.5px "Noto Sans KR", sans-serif'; g.textAlign = 'center';
        g.lineWidth = 3; g.strokeStyle = 'rgba(15,26,23,.9)';
        const y = this.Y(f.y) - 20 - k * 12;
        g.strokeText(f.text, this.X(f.x), y); g.fillStyle = f.color || '#fff'; g.fillText(f.text, this.X(f.x), y);
      } else if (f.kind === 'burst') {
        g.strokeStyle = f.color || '#fff'; g.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2, r0 = 4 + k * 10, r1 = 8 + k * 14;
          g.beginPath(); g.moveTo(this.X(f.x) + Math.cos(a) * r0, this.Y(f.y) + Math.sin(a) * r0); g.lineTo(this.X(f.x) + Math.cos(a) * r1, this.Y(f.y) + Math.sin(a) * r1); g.stroke();
        }
      }
      g.globalAlpha = 1;
    }
  }
  addFx(f, now) { f.t0 = now; f.dur = f.dur || 800; this.fx.push(f); }
  drawPlayer(g, p, m) {
    const s = this.s, X = this.X(p.x), Y = this.Y(p.y);
    const spr = GFX.kit(p.info.look, p.isGK ? p.t.gkKit : p.t.kit, p.isGK ? null : p.t.kitPat);
    const w = 1.07 * s, h = 1.6 * s;
    g.save(); g.translate(X, Y);
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath(); g.ellipse(1.5, 2.5, 0.6 * s, 0.45 * s, 0, 0, Math.PI * 2); g.fill();
    let ang = p.face, scale = 1, off = 0, alpha = 1;
    if (p.dive) {
      const k = U.clamp(1 - p.dive.t / 0.6, 0, 1), e = Math.sin(Math.min(1, k * 1.6) * Math.PI / 2);
      g.translate(0, p.dive.side * e * 0.55 * s);
      ang = p.face + p.dive.side * e * 0.25; scale = 1 + e * 0.12;
    }
    if (p.state === 'fall') { ang += 0.6; scale = 1.08; off = 0.35 * s; alpha = 0.9; }
    else if (p.state === 'frz' || p.slide > 0) { off = 0.3 * s; }
    else if (p.state === 'stum') { ang += Math.sin(m.time * 40) * 0.15; }
    g.rotate(ang);
    g.translate(off, 0);
    g.globalAlpha = alpha;
    // 신발
    const moving = Math.hypot(p.vx, p.vy) > 0.5 && p.state === 'ok';
    const sw = moving ? Math.sin(p.run) * 0.24 * s : 0;
    g.fillStyle = '#16181a';
    const fw = 0.25 * s, fh = 0.15 * s;
    if (p.state === 'frz' || p.slide > 0) {
      g.beginPath(); g.ellipse(0.55 * s, -0.12 * s, fw, fh, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(0.2 * s, 0.22 * s, fw, fh, 0, 0, 7); g.fill();
    } else {
      g.beginPath(); g.ellipse(sw + 0.08 * s, -0.2 * s, fw, fh, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(-sw + 0.08 * s, 0.2 * s, fw, fh, 0, 0, 7); g.fill();
    }
    g.scale(scale, scale);
    g.drawImage(s * 1.6 * this.k > 40 ? spr.full : spr.half, -w / 2, -h / 2, w, h);
    g.restore();
  }
  drawBall(g, b) {
    const s = this.s, X = this.X(b.x), Y = this.Y(b.y);
    const r = 0.29 * s * (1 + b.z * 0.14);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath(); g.ellipse(X + 1 + b.z * 1.5, Y + 1.5 + b.z * 1.5, 0.28 * s, 0.2 * s, 0, 0, 7); g.fill();
    const yy = Y - b.z * s * 0.6;
    g.save(); g.translate(X, yy); g.rotate(b.roll * 2.2);
    g.drawImage(GFX.ball, -r, -r, r * 2, r * 2);
    g.restore();
  }
  label(g, p, me, ball) {
    const s = this.s, X = this.X(p.x), Y = this.Y(p.y) - 1.05 * s - 12;
    g.font = (me ? '700 10px' : '700 9px') + ' "Noto Sans KR", sans-serif';
    const tw = g.measureText(p.name).width + 10;
    // 공이 이름표 근처에 있으면 더 흐리게
    let al = 1;
    if (ball) {
      const bx = this.X(ball.x), by0 = this.Y(ball.y) - ball.z * s * 0.6;
      if (Math.abs(bx - X) < tw / 2 + 8 && by0 > Y - 14 && by0 < Y + 20) al = 0.35;
    }
    g.save(); g.globalAlpha = al;
    g.fillStyle = 'rgba(15,26,23,.5)';
    rr(g, X - tw / 2, Y - 7, tw, 14, 5); g.fill();
    g.fillStyle = p.legend ? '#F2C94C' : me ? 'rgba(242,245,243,.95)' : 'rgba(214,226,220,.85)'; g.textAlign = 'center'; g.textBaseline = 'middle'; // 레전드 = 금색 이름
    g.fillText(p.name, X, Y);
    g.textBaseline = 'alphabetic';
    if (me) {
      const bw = 40, by = Y + 10;
      g.fillStyle = 'rgba(15,26,23,.5)'; rr(g, X - bw / 2 - 2, by - 1, bw + 4, 6, 3); g.fill();
      g.fillStyle = p.glock ? '#FF9F43' : '#C8F04A'; rr(g, X - bw / 2, by, bw * p.gauge, 4, 2); g.fill();
    }
    g.restore();
  }
  bubble(g, x, y, text) {
    g.font = '700 9px "Noto Sans KR", sans-serif';
    const tw = g.measureText(text).width + 10;
    g.fillStyle = 'rgba(200,240,74,.82)'; rr(g, x - tw / 2, y - 7, tw, 14, 7); g.fill();
    g.fillStyle = '#0F1A17'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y); g.textBaseline = 'alphabetic';
  }
}
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function dot(g, x, y, r) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
