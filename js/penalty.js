// 승부차기 — 키커 뒤 시점 (탑뷰 아님)
'use strict';
const LOOKS = [
  { skin: '#F1C99D', hair: '#9A6532' }, { skin: '#F3CBA2', hair: '#A9472F' }, { skin: '#E3B286', hair: '#4A3627' },
  { skin: '#8D5B45', hair: '#1E1E1E' }, { skin: '#F4D3AE', hair: '#B9A45E' },
];
const PKG = { x0: 272, x1: 572, y0: 64, y1: 214, cx: 422, sx: 422, sy: 326 };
const OUTLINE = 'rgba(8,14,12,.6)';

function pkGrad(g, x0, y0, x1, y1, base, hi, lo) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, shade(base, hi == null ? 0.2 : hi));
  gr.addColorStop(1, shade(base, lo == null ? -0.28 : lo));
  return gr;
}
function limb(g, x0, y0, x1, y1, w, col) {
  g.lineCap = 'round';
  g.strokeStyle = OUTLINE; g.lineWidth = w + 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
}
function shortsColor(kit) { return lum(kit) < 0.28 ? '#EDEFF0' : '#1E2433'; }

// 등 뒤에서 본 키커. pose: {run(위상), runAmt(0~1), kick(0~1), foot('R'|'L')}
function drawKickerBack(g, x, y, sc, P, pose) {
  const L = LOOKS[P.look % 5], kit = P.kit, shorts = shortsColor(kit), sock = P.sock || kit;
  g.save(); g.translate(x, y); g.scale(sc, sc); g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(0, 0, 15, 3.6, 0, 0, Math.PI * 2); g.fill();
  const ph = pose.run || 0, ra = pose.runAmt || 0, kick = pose.kick || 0;
  const kickSide = pose.foot === 'L' ? -1 : 1;
  // 다리
  const legs = [-1, 1].map((side) => {
    let lift = ra * Math.max(0, Math.sin(ph + (side < 0 ? 0 : Math.PI)));
    let ax = side * 5.6, ay = -2 - lift * 9, kx = side * 5.4, ky = -13 - lift * 2;
    if (kick > 0 && side === kickSide) { ay = -2 - kick * 13; ax = side * (5.6 - kick * 3); ky = -13 - kick * 5; }
    if (kick > 0 && side !== kickSide) { ax = side * 7.5; kx = side * 6.5; }
    return { side, ax, ay, kx, ky, lift: Math.max(lift, kick > 0 && side === kickSide ? kick : 0) };
  });
  for (const l of legs) {
    const hx = l.side * 5.2, hy = -24;
    limb(g, hx, hy, l.kx, l.ky, 6.6, L.skin);
    limb(g, l.kx, l.ky, l.ax, l.ay - 1, 5.8, L.skin);
    // 양말
    limb(g, l.kx + (l.ax - l.kx) * .15, l.ky + (l.ay - l.ky) * .15, l.ax, l.ay - 1.5, 6, sock);
    g.strokeStyle = shade(sock, -0.35); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(l.kx + (l.ax - l.kx) * .2 - 3, l.ky + (l.ay - l.ky) * .2); g.lineTo(l.kx + (l.ax - l.kx) * .2 + 3, l.ky + (l.ay - l.ky) * .2); g.stroke();
    // 축구화 (뒤꿈치·밑창)
    g.fillStyle = '#15171A'; g.strokeStyle = OUTLINE; g.lineWidth = 1;
    g.beginPath(); g.ellipse(l.ax, l.ay + 0.5, 4.4, l.lift > 0.3 ? 3.4 : 2.4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    if (l.lift > 0.3) { g.fillStyle = '#C8F04A'; g.beginPath(); g.ellipse(l.ax, l.ay + 1, 3, 1.6, 0, 0, Math.PI * 2); g.fill(); }
  }
  // 반바지
  g.fillStyle = pkGrad(g, -11, -32, 11, -19, shorts, 0.15, -0.3);
  g.strokeStyle = OUTLINE; g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(-10.6, -31.5); g.lineTo(10.6, -31.5); g.quadraticCurveTo(11.8, -25, 11.4, -20.2);
  g.lineTo(1.6, -19.2); g.quadraticCurveTo(0, -22.5, -1.6, -19.2); g.lineTo(-11.4, -20.2); g.quadraticCurveTo(-11.8, -25, -10.6, -31.5);
  g.closePath(); g.fill(); g.stroke();
  // 팔 (상체 뒤쪽 먼저)
  const swing = ra * Math.sin(ph) * 3.2;
  const arm = (side) => {
    const sx = side * 11.6, sy = -45.5;
    const ex = side * (14.2 + (kick > 0 ? 3 : 0)), ey = -37 + side * swing * 0.6 - (kick > 0 && side !== kickSide ? 4 : 0);
    const hx = side * (15.2 + (kick > 0 ? 5 : 0)), hy = -29.5 + side * swing - (kick > 0 && side !== kickSide ? 8 : 0);
    limb(g, ex, ey, hx, hy, 4.4, L.skin);
    g.fillStyle = L.skin; g.strokeStyle = OUTLINE; g.lineWidth = 1;
    g.beginPath(); g.arc(hx, hy + 0.5, 2.4, 0, Math.PI * 2); g.fill(); g.stroke();
    limb(g, sx, sy, ex, ey, 5.8, kit);
  };
  arm(-1); arm(1);
  // 상의 (등)
  g.fillStyle = pkGrad(g, -13, -50, 13, -28, kit);
  g.strokeStyle = OUTLINE; g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-5, -50); g.quadraticCurveTo(-11.5, -50, -13, -46.5);
  g.quadraticCurveTo(-12.5, -38, -11, -29.5); g.quadraticCurveTo(0, -27.8, 11, -29.5);
  g.quadraticCurveTo(12.5, -38, 13, -46.5); g.quadraticCurveTo(11.5, -50, 5, -50);
  g.closePath(); g.fill(); g.stroke();
  // 등 음영·라인
  g.fillStyle = 'rgba(0,0,0,.12)';
  g.beginPath(); g.moveTo(4, -49); g.quadraticCurveTo(12, -46, 11, -30); g.quadraticCurveTo(7, -29.4, 5, -29.3); g.quadraticCurveTo(8, -40, 4, -49); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(0, -48); g.lineTo(0, -31); g.stroke();
  // 등번호
  if (P.num) {
    g.font = '900 11px "Black Han Sans", "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = lum(kit) > 0.6 ? 'rgba(20,28,40,.85)' : 'rgba(255,255,255,.92)';
    g.fillText(String(P.num), 0, -39.5);
  }
  // 목·머리
  g.fillStyle = L.skin; g.strokeStyle = OUTLINE; g.lineWidth = 1;
  g.beginPath(); rrPath(g, -3.4, -54, 6.8, 6, 2); g.fill(); g.stroke();
  g.fillStyle = shade(kit, -0.35); g.beginPath(); g.ellipse(0, -49.6, 5, 1.6, 0, 0, Math.PI * 2); g.fill();
  for (const sd of [-1, 1]) { g.fillStyle = L.skin; g.beginPath(); g.ellipse(sd * 7.4, -57.8, 1.7, 2.5, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
  g.fillStyle = pkGrad(g, -7, -66, 7, -51, L.hair, 0.18, -0.25);
  g.beginPath(); g.arc(0, -58.6, 7.6, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = L.skin; g.beginPath(); g.ellipse(0, -51.8, 3.6, 1.5, 0, Math.PI, 0); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.2;
  g.beginPath(); g.arc(-1.5, -60, 4.6, Math.PI * 1.1, Math.PI * 1.55); g.stroke();
  g.restore();
}
// 앞에서 본 골키퍼. pose: {dive:{dx,dy,rot,up,low}, k(0~1)}
function drawKeeperFront(g, x, y, sc, P, pose) {
  const L = LOOKS[P.look % 5], kit = P.kit, shorts = '#1C1F26', glove = '#F2F5F3';
  const d = pose.dive, k = pose.k || 0;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse((d ? d.dx * k : 0) * 0.6, 0, 16 * sc, 3.2 * sc, 0, 0, Math.PI * 2); g.fill();
  if (d) { g.translate(d.dx * k, d.dy * k); g.translate(0, -30 * sc); g.rotate(d.rot * k); g.translate(0, 30 * sc); }
  g.scale(sc, sc); g.lineJoin = 'round';
  const up = d && d.up ? k : 0, low = d && d.low ? k : 0, side = d && d.rot ? Math.abs(d.rot) / 1.45 * k : 0;
  const reach = Math.max(up, side);
  // 다리 (기마자세)
  for (const sd of [-1, 1]) {
    const hx = sd * 5.4, hy = -24, kx = sd * (9 + low * 5), ky = -12, ax = sd * (10 + low * 8 - side * 4), ay = -1;
    limb(g, hx, hy, kx, ky, 6.8, L.skin);
    limb(g, kx, ky, ax, ay - 1, 6, kit);
    g.fillStyle = '#15171A'; g.strokeStyle = OUTLINE; g.lineWidth = 1;
    g.beginPath(); g.ellipse(ax + sd * 1.2, ay + 0.3, 4.6, 2.4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.fillStyle = pkGrad(g, -11, -32, 11, -19, shorts, 0.18, -0.2);
  g.strokeStyle = OUTLINE; g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(-10.8, -31.5); g.lineTo(10.8, -31.5); g.quadraticCurveTo(12, -25, 11.6, -20); g.lineTo(1.6, -19); g.quadraticCurveTo(0, -22.5, -1.6, -19); g.lineTo(-11.6, -20); g.quadraticCurveTo(-12, -25, -10.8, -31.5);
  g.closePath(); g.fill(); g.stroke();
  // 팔 (긴소매 + 장갑)
  const armPt = (sd) => {
    const sx = sd * 11.8, sy = -45.5;
    let hx = sd * 19, hy = -33, ex = sd * 16.5, ey = -40;
    if (reach > 0) {
      const tx = sd * 7, ty = -74;
      hx = U.lerp(hx, tx, reach); hy = U.lerp(hy, ty, reach); ex = U.lerp(ex, sd * 10, reach); ey = U.lerp(ey, -60, reach);
    }
    if (low > 0) { hx = U.lerp(hx, sd * 22, low); hy = U.lerp(hy, -18, low); ex = U.lerp(ex, sd * 17, low); ey = U.lerp(ey, -32, low); }
    return { sx, sy, ex, ey, hx, hy };
  };
  for (const sd of [-1, 1]) {
    const a = armPt(sd);
    limb(g, a.sx, a.sy, a.ex, a.ey, 6, kit);
    limb(g, a.ex, a.ey, a.hx, a.hy, 5.4, kit);
  }
  // 상의
  g.fillStyle = pkGrad(g, -13, -50, 13, -28, kit, 0.22, -0.25);
  g.strokeStyle = OUTLINE; g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-5, -50); g.quadraticCurveTo(-11.5, -50, -13, -46.5); g.quadraticCurveTo(-12.5, -38, -11, -29.5); g.quadraticCurveTo(0, -27.8, 11, -29.5);
  g.quadraticCurveTo(12.5, -38, 13, -46.5); g.quadraticCurveTo(11.5, -50, 5, -50);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(-11, -44); g.lineTo(11, -44); g.lineTo(11, -41.5); g.lineTo(-11, -41.5); g.fill();
  g.fillStyle = shade(kit, -0.35); g.beginPath(); g.moveTo(-4.5, -50); g.quadraticCurveTo(0, -45.5, 4.5, -50); g.closePath(); g.fill();
  for (const sd of [-1, 1]) {
    const a = armPt(sd);
    g.fillStyle = glove; g.strokeStyle = OUTLINE; g.lineWidth = 1;
    g.beginPath(); g.ellipse(a.hx, a.hy, 3.6, 4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#C8F04A'; g.beginPath(); g.ellipse(a.hx, a.hy + (reach > .5 ? 3 : -3), 3.2, 1.1, 0, 0, Math.PI * 2); g.fill();
  }
  // 목·얼굴
  g.fillStyle = L.skin; g.strokeStyle = OUTLINE; g.lineWidth = 1;
  g.beginPath(); rrPath(g, -3.2, -54, 6.4, 5, 2); g.fill(); g.stroke();
  for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * 7.5, -58, 1.6, 2.4, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
  g.fillStyle = pkGrad(g, -7, -66, 7, -51, L.skin, 0.12, -0.18);
  g.beginPath(); g.arc(0, -58.6, 7.5, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = pkGrad(g, -7, -67, 7, -58, L.hair, 0.15, -0.2);
  g.beginPath(); g.moveTo(-7.6, -57.5); g.quadraticCurveTo(-8.4, -67.5, 0, -67); g.quadraticCurveTo(8.4, -67.5, 7.6, -57.5);
  g.quadraticCurveTo(6.4, -62, 2, -62.6); g.quadraticCurveTo(-3, -61.6, -6.2, -62); g.quadraticCurveTo(-7.4, -60, -7.6, -57.5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#1A1A1A';
  g.beginPath(); g.arc(-2.7, -57.8, 0.95, 0, Math.PI * 2); g.arc(2.7, -57.8, 0.95, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(40,20,10,.7)'; g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(-4, -60); g.lineTo(-1.6, -59.6); g.moveTo(4, -60); g.lineTo(1.6, -59.6); g.stroke();
  g.beginPath(); g.moveTo(-1.6, -54.2); g.quadraticCurveTo(0, -53.4, 1.6, -54.2); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(0.5, -56.3, 1, 0.8, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}
function rrPath(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawPkBall(g, x, y, r, rot) {
  g.save(); g.translate(x, y);
  const gr = g.createRadialGradient(-r * .35, -r * .35, r * .1, 0, 0, r);
  gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(1, '#C9CFCC');
  g.fillStyle = gr; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = Math.max(0.6, r * 0.09);
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
  g.rotate(rot || 0); g.fillStyle = '#1A1A1A';
  const pent = (cx, cy, rr) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  pent(0, 0, r * .38);
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5 + Math.PI / 5; pent(Math.cos(a) * r * .92, Math.sin(a) * r * .92, r * .28); }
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
  sudden() { return this.n[0] >= 5 && this.n[1] >= 5; }
  score(i) { return this.kicks[i].filter((x) => x).length; }
  userKicking() { return this.o.user === this.turn; }
  userKeeping() { return this.o.user === 1 - this.turn; }
  decided() {
    const a = this.score(0), b = this.score(1), na = this.n[0], nb = this.n[1];
    if (na <= 5 && nb <= 5 && !(na === 5 && nb === 5)) {
      if (a + (5 - na) < b || b + (5 - nb) < a) return true;
      return false;
    }
    return na === nb && a !== b;
  }
  natural(info) { return info.foot === 'L' ? 1 : -1; } // 오른발잡이는 골키퍼 기준 오른쪽(화면 왼쪽)이 자연스러움
  sho(info) { return info.isGK ? 45 : info.stats.sho; }
  wobbleAmp(info) {
    let a = 0.05 + (100 - this.sho(info)) / 100 * 0.35;
    if (this.sudden()) a *= 1.4;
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
      if (this.charging) this.pw = Math.min(1, this.pw + dt / 1.1);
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
      if (x >= PKG.x0 - 30 && x <= PKG.x1 + 30 && y >= PKG.y0 - 20 && y <= PKG.y1 + 10) {
        this.zone.c = U.clamp(Math.floor((x - PKG.x0) / 100), 0, 2);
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
      const sig = 0.06 + (100 - this.sho(info)) / 100 * 0.28 + (this.sudden() ? 0.04 : 0);
      u += U.randn() * sig; v += U.randn() * sig * 0.7;
      pw = U.clamp(0.5 + Math.random() * 0.3 + U.randn() * 0.05, 0.3, 0.92);
    }
    if (pw > 0.8) v += (pw - 0.8) * 2.6;
    if (pw < 0.25) v -= 0.08;
    v = Math.max(0.03, v);
    // 골키퍼 선택
    let gz;
    const col = (x) => x < -0.33 ? 0 : x > 0.33 ? 2 : 1, row = (y) => y > 0.5 ? 0 : 1;
    if (this.userKeeping() && this.userZone) gz = this.userZone;
    else {
      const lvl = this.o.user === 1 - this.turn ? 3 : this.o.level;
      const read = 0.06 + lvl * 0.035 + (gk.traits.includes('PK 장인') ? 0.1 : 0);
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
        p = (gz.r === br ? 0.58 : 0.26) - (pw - 0.5) * 0.4;
        if (bc !== 1) p -= Math.max(0, au - 0.6) / 0.4 * 0.3 + (br === 0 ? Math.max(0, v - 0.7) / 0.3 * 0.2 : 0);
      } else if (Math.abs(bc - gz.c) === 1) p = bc === 1 ? (br === 1 ? 0.18 : 0.05) - pw * 0.08 : 0.05;
      if (pw < 0.3 && Math.abs(bc - gz.c) <= 1) p += 0.25;
      const gkRea = gk.isGK ? gk.stats.rea : 50;
      p += (gkRea - 75) / 200;
      if (!this.userKeeping()) p += LEVELS[this.o.level].gk * (this.userKicking() ? 1 : 0.5);
      if (gk.traits.includes('PK 장인')) p += 0.15;
      saved = Math.random() < U.clamp(p, 0, 0.92);
    }
    let res;
    if (out === 'over' || out === 'wide') res = 'miss';
    else if (out === 'post_out') res = 'post';
    else res = saved ? 'save' : 'goal';
    const nat = this.natural(info);
    this.anim = { t: 0, u, v, pw, gz, res, out, flight: 0.5 - pw * 0.18, foot: info.foot === 'L' ? 'L' : 'R', from: info.foot === 'L' ? 1 : -1, nat };
    this.anim.end = 0.55 + this.anim.flight + 1.5;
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
    g.beginPath(); g.moveTo(-80, PKG.y1); g.quadraticCurveTo(70, 318, 206, PKG.sy); g.lineTo(638, PKG.sy); g.quadraticCurveTo(774, 318, 924, PKG.y1); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(PKG.sx, PKG.sy + 2, 8, 2.6, 0, 0, Math.PI * 2); g.fill();
    // 골대 — 그물
    const bx0 = 294, bx1 = 550, by0 = 84, by1 = 206;
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath(); g.moveTo(PKG.x0, PKG.y0); g.lineTo(PKG.x1, PKG.y0); g.lineTo(PKG.x1, PKG.y1); g.lineTo(PKG.x0, PKG.y1); g.closePath(); g.fill();
    g.save();
    g.beginPath(); g.moveTo(PKG.x0, PKG.y0); g.lineTo(PKG.x1, PKG.y0); g.lineTo(PKG.x1, PKG.y1); g.lineTo(PKG.x0, PKG.y1); g.closePath(); g.clip();
    g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 1;
    for (let x = bx0; x <= bx1; x += 9) { g.beginPath(); g.moveTo(x, by0); g.lineTo(x, by1); g.stroke(); }
    for (let y = by0; y <= by1; y += 9) { g.beginPath(); g.moveTo(bx0, y); g.lineTo(bx1, y); g.stroke(); }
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
    post(PKG.x0 - 8, PKG.y0 - 8, 8, PKG.y1 - PKG.y0 + 8, true);
    post(PKG.x1, PKG.y0 - 8, 8, PKG.y1 - PKG.y0 + 8, true);
    post(PKG.x0 - 8, PKG.y0 - 8, PKG.x1 - PKG.x0 + 16, 8, false);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
    g.strokeRect(PKG.x0 - 8, PKG.y0 - 8, PKG.x1 - PKG.x0 + 16, PKG.y1 - PKG.y0 + 8);
    this.bg = c;
  }
  gx(u) { return PKG.cx + u * 150; }
  gy(v) { return PKG.y1 - v * 150; }
  draw(g, now) {
    if (!this.bg) this.buildBg();
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, 0, 0);
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    const info = this.phase === 'intro' || this.phase === 'end' ? null : this.kicker();
    const kT = this.o.teams[this.turn], gT = this.o.teams[1 - this.turn];
    const gkInfo = this.keeper();
    const A = this.anim;
    // 골키퍼
    let gpose = { k: 0, d: null };
    let gkX = PKG.cx, gkSway = 0;
    if (A) {
      const ks = U.clamp((A.t - 0.5) / 0.42, 0, 1), e = 1 - Math.pow(1 - ks, 2.2);
      const c = A.gz.c - 1, top = A.gz.r === 0;
      let d;
      if (c !== 0) d = { dx: c * 92, dy: top ? -34 : 4, rot: c * (top ? 1.15 : 1.45) };
      else d = top ? { dx: 0, dy: -24, rot: 0, up: true } : { dx: 0, dy: 3, rot: 0, low: true };
      gpose = { k: e, d };
    } else if (this.phase !== 'intro') gkSway = Math.sin(now / 260) * 5;
    drawKeeperFront(g, gkX + gkSway, PKG.y1 - 1, 1.62, { look: gkInfo.look, kit: gT.gkKit }, gpose);
    // 수비 구역 선택
    if (this.phase === 'pick') {
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        const x = PKG.x0 + c * 100 + 3, y = PKG.y0 + r * 75 + 3, sel = this.zone.c === c && this.zone.r === r;
        g.fillStyle = sel ? 'rgba(200,240,74,.32)' : 'rgba(15,26,23,.25)';
        g.strokeStyle = sel ? '#C8F04A' : 'rgba(200,240,74,.55)'; g.lineWidth = sel ? 2.5 : 1.5;
        g.beginPath(); rrPath(g, x, y, 94, 69, 8); g.fill(); g.stroke();
      }
    }
    // 공
    const sx = PKG.sx, sy = PKG.sy - 6;
    let bx = sx, by = sy, br = 9, brot = 0, bvis = true;
    if (A) {
      const t0 = 0.55, F = A.flight, tt = A.t - t0;
      const tx = this.gx(A.u), ty = this.gy(A.v);
      if (tt > 0) {
        const tau = Math.min(1, tt / F), p = 1 - Math.pow(1 - tau, 1.5);
        bx = U.lerp(sx, tx, p); by = U.lerp(sy, ty, p) - Math.sin(Math.PI * tau) * (16 + A.v * 10); br = U.lerp(9, 4.4, p); brot = tt * 18;
        if (tau >= 1) {
          const a2 = tt - F;
          if (!this.resolved) { this.resolved = true; this.onResolve(); }
          if (A.res === 'goal') { const q = Math.min(1, a2 / 0.18); bx = U.lerp(tx, PKG.cx + (tx - PKG.cx) * 0.85, q); by = U.lerp(ty, ty + 8 + (PKG.y1 - ty) * 0.15, q) + Math.max(0, a2 - 0.18) * 30; by = Math.min(by, 192); br = 4.2; }
          else if (A.res === 'save') { bx = tx + Math.sign(A.u || 1) * a2 * 150; by = ty + a2 * 220 - Math.sin(Math.min(1, a2 * 2) * Math.PI) * 30; br = 4.4 + a2 * 6; if (a2 > 0.9) bvis = false; }
          else if (A.res === 'post') { bx = tx - Math.sign(A.u || 1) * a2 * 120; by = ty + a2 * 190; br = 4.4 + a2 * 5; if (a2 > 0.9) bvis = false; }
          else { bx = tx + (A.u - 0) * a2 * 140; by = ty - (A.out === 'over' ? a2 * 90 : -a2 * 10); br = Math.max(1, 4.4 - a2 * 3); if (a2 > 0.6) bvis = false; }
        }
      }
      if (A.res === 'goal' && tt > F) {
        const a2 = tt - F, q = Math.min(1, a2 / 0.35);
        g.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - q)) + ')'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(PKG.cx + (tx - PKG.cx) * 0.85, ty + 8, 8 + q * 22, 5 + q * 14, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    // 그림자
    if (bvis) {
      const shy = A && A.t > 0.55 ? Math.min(PKG.sy, U.lerp(PKG.sy, PKG.y1, Math.min(1, (A.t - 0.55) / A.flight))) : PKG.sy;
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(bx, shy, br * 1.1, br * .35, 0, 0, Math.PI * 2); g.fill();
    }
    // 키커 (공보다 앞이면 공 먼저)
    const drawBallNow = () => { if (bvis) drawPkBall(g, bx, by, br, brot); };
    if (info || A) {
      const kinfo = info || this.kicker();
      const from = kinfo.foot === 'L' ? 1 : -1;
      let kx = sx + from * 50, ky = 388, ksc = 2.25, pose = { run: 0, runAmt: 0, kick: 0, foot: kinfo.foot === 'L' ? 'L' : 'R' };
      if (A) {
        const r = U.clamp(A.t / 0.55, 0, 1);
        kx = U.lerp(sx + from * 50, sx + from * 15, r); ky = U.lerp(388, 352, r); ksc = U.lerp(2.25, 1.98, r);
        pose.run = A.t * 15; pose.runAmt = r < 1 ? 1 : 0;
        const kk = A.t - 0.42;
        if (kk > 0) pose.kick = kk < 0.14 ? kk / 0.14 : kk < 0.5 ? 1 : Math.max(0, 1 - (kk - 0.5) / 0.3);
      } else if (this.phase === 'aim' && this.charging) { pose.runAmt = 0; ky = 388 + Math.sin(now / 90) * 0.6; }
      if (A && A.t > 0.55) { drawKickerBack(g, kx, ky, ksc, { look: kinfo.look, kit: kT.kit, num: this.n[this.turn] + 1 }, pose); drawBallNow(); }
      else { drawBallNow(); drawKickerBack(g, kx, ky, ksc, { look: kinfo.look, kit: kT.kit, num: this.n[this.turn] + 1 }, pose); }
    } else drawBallNow();
    // 조준점
    if (this.phase === 'aim') {
      const Aw = this.wobbleAmp(info), tt = this.t;
      const u = this.aim.u + Aw * (Math.sin(tt * 2.3) + Math.sin(tt * 3.7 + 1)) / 2;
      const v = this.aim.v + Aw * 0.7 * (Math.sin(tt * 2.9 + 2) + Math.sin(tt * 1.7)) / 2;
      const x = this.gx(u), y = this.gy(v);
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.setLineDash([3, 6]); g.lineWidth = 2;
      g.beginPath(); g.moveTo(PKG.sx, PKG.sy - 10); g.quadraticCurveTo((PKG.sx + x) / 2, (PKG.sy + y) / 2 - 60, x, y); g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(200,240,74,.55)'; g.lineWidth = 1.5; g.setLineDash([4, 4]);
      g.beginPath(); g.arc(x, y, 13 + Aw * 60, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(200,240,74,.18)'; g.strokeStyle = '#C8F04A'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill(); g.stroke();
      g.lineWidth = 2; g.beginPath();
      g.moveTo(x, y - 19); g.lineTo(x, y - 8); g.moveTo(x, y + 8); g.lineTo(x, y + 19); g.moveTo(x - 19, y); g.lineTo(x - 8, y); g.moveTo(x + 8, y); g.lineTo(x + 19, y); g.stroke();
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
      const ks = this.kicks[i], tot = Math.max(5, ks.length + (this.phase !== 'end' && this.turn === i ? 1 : 0));
      const start = Math.max(0, tot - 5);
      for (let j = 0; j < 5; j++) {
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
    g.fillStyle = 'rgba(15,26,23,.88)'; g.beginPath(); rrPath(g, 262, 8, 320, info ? 46 : 30, 12); g.fill();
    g.fillStyle = '#F2F5F3'; g.font = '20px "Black Han Sans", "Noto Sans KR", sans-serif';
    g.fillText(this.sudden() && this.phase !== 'end' ? '서든데스' : '승부차기', 422, 30);
    if (info) {
      g.font = '500 11px "Noto Sans KR", sans-serif'; g.fillStyle = '#C9D6CF';
      const nth = this.n[this.turn] + 1;
      g.fillText(T[this.turn].name + ' ' + nth + '번째 키커 · ' + info.name + ' · ' + footLabel(info), 422, 46);
    }
    // 오른쪽 패널
    if (this.phase === 'aim') {
      const x = 800, y0 = 120, h = 150;
      g.fillStyle = '#0F1A17'; g.strokeStyle = '#3A4E44'; g.lineWidth = 1;
      g.beginPath(); rrPath(g, x, y0, 16, h, 8); g.fill(); g.stroke();
      g.save(); g.beginPath(); rrPath(g, x, y0, 16, h, 8); g.clip();
      g.fillStyle = 'rgba(255,159,67,.45)'; g.fillRect(x, y0, 16, h * 0.2);
      g.fillStyle = 'rgba(200,240,74,.28)'; g.fillRect(x, y0 + h * 0.2, 16, h * 0.5);
      g.fillStyle = this.pw > 0.8 ? '#FF9F43' : '#E6ECE8'; g.fillRect(x, y0 + h * (1 - this.pw), 16, h * this.pw);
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
