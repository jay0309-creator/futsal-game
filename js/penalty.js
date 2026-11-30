// 승부차기 — 키커 뒤 시점 (탑뷰 아님). 실제 비율: 골대 3×2m, 선수 약 1.8m, 공은 잘 보이게 약간 키움
'use strict';
// 골대 252×168px (3:2 비율 유지, 이전보다 크게)
const PK_N = 3; // 5:5 풋살: 3명씩 차고 동점이면 서든데스
const PKG = { x0: 296, x1: 548, y0: 58, y1: 226, cx: 422, sx: 372, sy: 351 }; // sx·sy = 페널티 마크 (중계 카메라가 키커 오른쪽 뒤라 공이 골문 중앙보다 왼쪽에 보임)
const PKW = PKG.x1 - PKG.x0, PKH = PKG.y1 - PKG.y0;
const OUTLINE = 'rgba(8,14,12,.62)';

const PK_BG = new Image(); PK_BG.src = 'assets/pk_stadium.webp'; // 야간 스타디움 (골대 위치 = PKG)
function shortsColor(kit) { return lum(kit) < 0.28 ? '#EDEFF0' : '#1E2433'; }
function rrPath(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const lp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const P2 = (x, y) => ({ x, y });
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
    if (this.keeper().traits.includes('PK 장인')) a *= 1.1;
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
      const read = 0.06 + lvl * 0.025 + (gk.traits.includes('PK 장인') ? 0.05 : 0) + ((gk.isGK ? gk.stats.gpos : 50) - 75) / 300;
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
      if (gk.traits.includes('PK 장인')) p += 0.06;
      saved = !far && Math.random() < U.clamp(p, 0, 0.92);
    }
    let res;
    if (out === 'over' || out === 'wide') res = 'miss';
    else if (out === 'post_out') res = 'post';
    else res = saved ? 'save' : 'goal';
    const nat = this.natural(info);
    this.anim = { t: 0, u, v, pw, gz, res, out, flight: 0.5 - pw * 0.18, foot: info.foot === 'L' ? 'L' : 'R', from: info.foot === 'L' ? 1 : -1, nat };
    this.anim.end = 0.55 + this.anim.flight + 1.5;
    // 키커 동작 + 결과에 맞춘 키퍼 다이빙 (선방이면 장갑이 공에, 아니면 공이 몸을 비켜감)
    const A = this.anim, R1 = 8.2;
    A.kKeys = PKF.kickerKeys(PKG.sx, PKG.sy - 11, info.foot === 'L' ? -1 : 1);
    A.gk = PKF.planKeeper(res, 0.55 + A.flight, { tx: this.gx(u), ty: this.gy(v) - R1 * 0.3, R: R1, x0: PKG.x0, x1: PKG.x1, y0: PKG.y0, y1: PKG.y1 }, gz);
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
    this.bgReal = !!(PK_BG.complete && PK_BG.naturalWidth);
    if (this.bgReal) { g.drawImage(PK_BG, 0, 0, 844, 390); this.bg = c; return; }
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
  // 골키퍼·키커 자세 (관절 키프레임)
  keeperPose(now) {
    const A = this.anim;
    return A && A.gk ? PKF.poseAt(A.gk.keys, A.t) : PKF.keeperIdle(now, this.phase !== 'intro');
  }
  kickerPose(now, info) {
    const A = this.anim;
    if (A && A.kKeys) return PKF.poseAt(A.kKeys, A.t);
    return PKF.kickerIdle(PKG.sx, PKG.sy - 11, info.foot === 'L' ? -1 : 1, now);
  }
  draw(g, now) {
    if (!this.bg || (!this.bgReal && PK_BG.complete && PK_BG.naturalWidth)) this.buildBg();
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
    const tFig = performance.now(); // 사람 그림 시간 재서 느리면 품질 자동으로 낮춤
    const kp = this.keeperPose(now), Lk = U.lookCols(gkInfo.look);
    PKF.drawKeeper(g, kp, { kit: gT.gkKit, cuff: '#C8F04A', skin: Lk.skin, hair: Lk.hair }, this.k);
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
    // 키커 (차기 전엔 공이 발 앞, 찬 뒤엔 날아가는 공이 잘 보이게 공을 위에)
    if (info || A) {
      const kinfo = info || this.kicker(), Lc = U.lookCols(kinfo.look), kp2 = this.kickerPose(now, kinfo);
      const drawK = () => PKF.drawKicker(g, kp2, { kit: kT.kit, pat: kT.kitPat, shorts: shortsColor(kT.kit), skin: Lc.skin, hair: Lc.hair }, this.k, { name: kinfo.name, num: this.n[this.turn] + 1 });
      if (A && A.t > 0.55) { drawK(); drawBallNow(); } else { drawBallNow(); drawK(); }
    } else drawBallNow();
    {
      const dt = performance.now() - tFig;
      this.figT = this.figT == null ? dt : this.figT * 0.9 + dt * 0.1;
      if (++this.figN > 40 && this.figT > 14 && PKF.q > 0) { PKF.q--; this.figN = 0; this.figT = null; }
    }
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
  // 중계 화면 스타일 HUD: 왼쪽 위 점수판 · 가운데 위 표시 · 오른쪽 위 골키퍼 · 왼쪽 아래 키커 자막 · 오른쪽 세기 게이지
  drawHud(g, now, info) {
    const T = this.o.teams, glass = 'rgba(6,10,12,.84)';
    const pill = (x, y, w, h, r, col) => { g.fillStyle = col || glass; g.beginPath(); rrPath(g, x, y, w, h, r); g.fill(); };
    g.textBaseline = 'middle';
    // 점수판
    pill(14, 12, 244, 57, 6);
    for (let i = 0; i < 2; i++) {
      const y = 26 + i * 29;
      g.fillStyle = T[i].kit; g.fillRect(14, y - 14 + (i ? 0.5 : 0), 5, 28);
      const fl = GFX.flag(T[i].code);
      if (fl.complete && fl.naturalWidth) g.drawImage(fl, 27, y - 7, 20, 14);
      g.fillStyle = '#F2F5F3'; g.font = '700 12px "Noto Sans KR", sans-serif'; g.textAlign = 'left';
      g.fillText(T[i].name, 54, y + 0.5);
      const ks = this.kicks[i], tot = Math.max(PK_N, ks.length + (this.phase !== 'end' && this.turn === i ? 1 : 0));
      const show = Math.min(tot, 5), start = tot - show;
      for (let j = 0; j < show; j++) {
        const kidx = start + j, x = 140 + j * 16, val = ks[kidx];
        if (val === true) { g.fillStyle = '#C8F04A'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
        else if (val === false) { g.strokeStyle = '#FF6B6B'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); }
        else { const cur = kidx === ks.length && this.turn === i && this.phase !== 'end'; g.strokeStyle = cur ? '#F2F5F3' : 'rgba(242,245,243,.4)'; g.lineWidth = cur ? 1.8 : 1.3; g.beginPath(); g.arc(x, y, 4.4, 0, Math.PI * 2); g.stroke(); }
      }
      g.fillStyle = '#F2F5F3'; g.font = '19px "Black Han Sans", sans-serif'; g.textAlign = 'right';
      g.fillText(String(this.score(i)), 246, y + 1);
      if (!i) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(19, 40, 239, 1); }
    }
    // 가운데 위
    const sudden = this.sudden() && this.phase !== 'end';
    const title = sudden ? '서든데스' : '승부차기', sub = info ? ' · ' + (this.n[this.turn] + 1) + '번째 키커' : '';
    g.font = '500 12px "Noto Sans KR", sans-serif'; const tw = g.measureText(title + sub).width;
    g.font = '700 11px "Noto Sans KR", sans-serif'; const lw = g.measureText('PENALTY').width;
    const pw0 = tw + lw + 34; pill(422 - pw0 / 2, 12, pw0, 26, 13, 'rgba(6,10,12,.74)');
    g.textAlign = 'left'; g.fillStyle = sudden ? '#FF9F43' : '#C8F04A'; g.fillText('PENALTY', 422 - pw0 / 2 + 13, 25.5);
    g.fillStyle = '#F2F5F3'; g.font = '500 12px "Noto Sans KR", sans-serif'; g.fillText(title + sub, 422 - pw0 / 2 + 21 + lw, 25.5);
    // 오른쪽 위: 골키퍼 / 수비 차례 안내
    if (this.phase === 'pick') {
      pill(640, 12, 190, 52, 6);
      g.textAlign = 'left'; g.fillStyle = '#9FB3A9'; g.font = '700 10.5px "Noto Sans KR", sans-serif'; g.fillText('수비 차례 · 우리 골키퍼', 652, 28);
      g.fillStyle = '#F2F5F3'; g.font = '700 12.5px "Noto Sans KR", sans-serif'; g.fillText('6구역 중 막을 곳 탭', 652, 45);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(652, 56, 166, 3);
      g.fillStyle = '#C8F04A'; g.fillRect(652, 56, 166 * Math.max(0, 1 - this.t / 4), 3);
    } else if (info) {
      const gk = this.keeper(), pkj = gk.traits.includes('PK 장인');
      const parts = [['GK', '#8FD8B0', '700 11px'], [gk.name, '#F2F5F3', '700 11.5px'], [gk.isGK ? '반응 ' + gk.stats.rea + ' · 위치 ' + gk.stats.gpos : '', '#DDE4E0', '500 11px'], [pkj ? 'PK 장인' : '', '#F5C542', '700 11px']].filter((x) => x[0]);
      let w = 20; for (const [t, , f] of parts) { g.font = f + ' "Noto Sans KR", sans-serif'; w += g.measureText(t).width + 7; }
      pill(830 - w, 12, w, 26, 6, 'rgba(6,10,12,.74)');
      let x = 830 - w + 10; g.textAlign = 'left';
      for (const [t, c, f] of parts) { g.font = f + ' "Noto Sans KR", sans-serif'; g.fillStyle = c; g.fillText(t, x, 25.5); x += g.measureText(t).width + 7; }
    }
    // 왼쪽 아래: 키커 자막
    if (info && this.phase !== 'end' && this.phase !== 'intro') {
      const tr = info.traits.filter((x) => x === '세트피스 키커' || x === '피니셔' || x === '해결사');
      const sub2 = T[this.turn].name + ' · ' + footLabel(info) + ' · 슛 ' + this.sho(info) + (tr.length ? ' · ' + tr.join('·') : '');
      g.font = '700 16px "Noto Sans KR", sans-serif'; const nw = g.measureText(info.name).width;
      g.font = '500 11px "Noto Sans KR", sans-serif'; const sw = g.measureText(sub2).width;
      const w = 5 + 46 + 12 + Math.max(nw, sw) + 16, y = 390 - 14 - 52;
      pill(14, y, w, 52, 6);
      g.fillStyle = T[this.turn].kit; g.fillRect(14, y, 5, 52);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(19, y, 46, 52);
      g.fillStyle = '#F2F5F3'; g.font = '30px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.fillText(String(this.n[this.turn] + 1), 42, y + 27);
      g.textAlign = 'left'; g.font = '700 16px "Noto Sans KR", sans-serif'; g.fillText(info.name, 77, y + 18);
      g.fillStyle = '#C9D2CD'; g.font = '500 11px "Noto Sans KR", sans-serif'; g.fillText(sub2, 77, y + 37);
    }
    // 오른쪽: 세기 게이지 (직접 찰 때)
    if (this.phase === 'aim') {
      const x = 812, y0 = 104, h = 170, oT = this.overT(info);
      g.fillStyle = '#F2F5F3'; g.font = '700 11px "Noto Sans KR", sans-serif'; g.textAlign = 'right'; g.fillText('세기', 826, y0 - 12);
      g.save(); g.beginPath(); rrPath(g, x, y0, 10, h, 5); g.clip();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y0, 10, h);
      g.fillStyle = 'rgba(255,106,78,.5)'; g.fillRect(x, y0, 10, h * (1 - oT));
      g.fillStyle = 'rgba(200,240,74,.28)'; g.fillRect(x, y0 + h * (1 - oT), 10, h * (oT - 0.3));
      const gr = g.createLinearGradient(0, y0 + h, 0, y0 + h * (1 - this.pw));
      gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, this.pw > oT ? '#FF6A4E' : '#C8F04A');
      g.fillStyle = gr; g.fillRect(x, y0 + h * (1 - this.pw), 10, h * this.pw);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); rrPath(g, x, y0, 10, h, 5); g.stroke();
      if (this.pw > 0) { g.fillStyle = '#fff'; g.fillRect(x - 4, y0 + h * (1 - this.pw) - 1, 18, 2); }
      g.font = '500 10.5px "Noto Sans KR", sans-serif';
      g.fillStyle = '#FFB27A'; g.fillText('넘어감', x - 7, y0 + h * (1 - oT) / 2);
      g.fillStyle = '#C8F04A'; g.fillText('적정', x - 7, y0 + h * (1 - (oT + 0.3) / 2));
      g.fillStyle = '#DDE4E0'; g.fillText('약함', x - 7, y0 + h * 0.85);
      if (!this.coarse) {
        g.font = '500 11px "Noto Sans KR", sans-serif'; const t = '방향키 조준 · D 길게 눌러 세기', w = g.measureText(t).width + 20;
        pill(830 - w, 390 - 16 - 24, w, 24, 12, 'rgba(6,10,12,.6)'); g.fillStyle = '#DDE4E0'; g.textAlign = 'center'; g.fillText(t, 830 - w / 2, 390 - 16 - 12);
      }
    }
    if (this.phase === 'intro') {
      pill(272, 150, 300, 72, 8);
      g.fillStyle = '#C8F04A'; g.fillRect(272, 150, 300, 3);
      g.fillStyle = '#F2F5F3'; g.font = '24px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.fillText('승부차기', 422, 180);
      g.font = '500 12px "Noto Sans KR", sans-serif'; g.fillStyle = '#C9D2CD'; g.fillText(T[this.first].name + ' 먼저 찹니다', 422, 204);
    }
    // 결과 자막 (오른쪽 아래)
    if (this.banner && this.phase !== 'end') {
      const age = (performance.now() - this.banner.t0) / 1000;
      if (age < 1.5) {
        const A = this.anim, sub3 = A && A.res === 'save' ? 'GK ' + this.keeper().name : info ? info.name : '';
        const a = Math.min(1, age / 0.12), slide = (1 - a) * 30, w = 210, y = 390 - 14 - 62;
        g.save(); g.globalAlpha = Math.min(1, (1.5 - age) / 0.25, a);
        pill(830 - w + slide, y, w, 62, 6);
        g.fillStyle = this.banner.good ? '#C8F04A' : '#FF9F43'; g.fillRect(830 - w + slide, y, 6, 62);
        g.textAlign = 'left'; g.font = '32px "Black Han Sans", "Noto Sans KR", sans-serif'; g.fillStyle = this.banner.good ? '#C8F04A' : '#FF9F43';
        g.fillText(this.banner.text, 830 - w + slide + 20, y + 27);
        g.fillStyle = '#C9D2CD'; g.font = '500 11.5px "Noto Sans KR", sans-serif'; g.fillText(sub3, 830 - w + slide + 22, y + 50);
        g.restore();
      }
    }
    if (this.phase === 'end' && this.result) {
      pill(252, 130, 340, 110, 8);
      g.fillStyle = '#C8F04A'; g.fillRect(252, 130, 340, 3);
      const w2 = this.result.winner;
      g.textAlign = 'center'; g.fillStyle = '#F2F5F3';
      g.font = '30px "Black Han Sans", sans-serif'; g.fillText(T[w2].name + ' 승리', 422, 176);
      g.font = '700 14px "Noto Sans KR", sans-serif'; g.fillStyle = '#C9D2CD';
      g.fillText('승부차기 ' + this.result.pk[0] + ' : ' + this.result.pk[1], 422, 208);
    }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  }
}
