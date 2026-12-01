// 시작·입력·화면 맞춤·게임 루프
'use strict';
// 화면 좌표 → 게임 화면(844×390) 좌표. 세로로 들고 있으면 게임 화면을 90° 돌려 보여주므로 거꾸로 돌려 계산
function toStage(cx, cy) {
  const k = App.scale, r = App.stage.getBoundingClientRect();
  if (App.rot) { const mx = r.left + r.width / 2, my = r.top + r.height / 2; return { x: 422 + (cy - my) / k, y: (App.SH || 390) / 2 - (cx - mx) / k }; }
  return { x: (cx - r.left) / k, y: (cy - r.top) / k };
}
function stagePt(e) { return toStage(e.clientX, e.clientY); }
const Input = {
  keys: {}, latch: { pass: false, shoot: false }, tj: { id: null, cx: 0, cy: 0, x: 0, y: 0 }, tb: { pass: false, shoot: false, run: false },
  init() {
    const map = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, KeyS: 1, KeyD: 1, KeyE: 1 };
    addEventListener('keydown', (e) => {
      if (map[e.code]) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (e.code === 'KeyS') this.latch.pass = true;
      if (e.code === 'KeyD') this.latch.shoot = true;
      SFX.init();
      if (e.code === 'Escape' || e.code === 'KeyP') App.togglePause();
      if ((e.code === 'KeyD' || e.code === 'Space' || e.code === 'Enter') && App.ov.querySelector('.goal')) App.endGoal();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('blur', () => this.reset());
  },
  reset() { this.keys = {}; this.latch = { pass: false, shoot: false }; this.tj.id = null; this.tj.x = this.tj.y = 0; this.tb = { pass: false, shoot: false, run: false }; },
  read() {
    const k = this.keys;
    let mx = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), my = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0);
    const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    if (this.tj.id != null) { mx = this.tj.x; my = this.tj.y; }
    // 아주 짧게 눌러도 한 프레임은 눌린 것으로 처리
    const pass = !!k.KeyS || this.tb.pass || this.latch.pass, shoot = !!k.KeyD || this.tb.shoot || this.latch.shoot;
    this.latch.pass = false; this.latch.shoot = false;
    return { mx, my, pass, shoot, sprint: !!k.KeyE || this.tb.run };
  },
  bindTouch(root) {
    const jz = $('#jz', root), joy = $('#joy', root);
    if (jz && joy) {
      const knob = joy.querySelector('i');
      const R = 46;
      const upd = (p) => {
        let dx = p.x - this.tj.cx, dy = p.y - this.tj.cy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx = dx / d * R; dy = dy / d * R; }
        knob.style.transform = `translate(${dx}px,${dy}px)`;
        const mg = Math.min(1, d / R);
        this.tj.x = mg < 0.12 ? 0 : dx / R; this.tj.y = mg < 0.12 ? 0 : dy / R;
      };
      jz.addEventListener('pointerdown', (e) => {
        e.preventDefault(); SFX.init();
        try { jz.setPointerCapture(e.pointerId); } catch (er) {}
        const p = stagePt(e);
        this.tj.id = e.pointerId;
        this.tj.cx = U.clamp(p.x, 62, 330); this.tj.cy = U.clamp(p.y, 112, 330);
        joy.style.left = this.tj.cx + 'px'; joy.style.top = (this.tj.cy - 46) + 'px';
        joy.classList.add('act'); upd(p);
      });
      jz.addEventListener('pointermove', (e) => { if (e.pointerId === this.tj.id) upd(stagePt(e)); });
      const end = (e) => {
        if (e.pointerId !== this.tj.id) return;
        this.tj.id = null; this.tj.x = this.tj.y = 0;
        knob.style.transform = ''; joy.classList.remove('act');
        joy.style.left = '80px'; joy.style.top = '270px';
      };
      jz.addEventListener('pointerup', end); jz.addEventListener('pointercancel', end); jz.addEventListener('lostpointercapture', end);
    }
    const bind = (id, key) => {
      const b = $('#' + id, root); if (!b) return;
      let pid = null;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); SFX.init(); pid = e.pointerId; try { b.setPointerCapture(pid); } catch (er) {} this.tb[key] = true; if (this.latch[key] !== undefined) this.latch[key] = true; b.classList.add('dn'); });
      const up = (e) => { if (e.pointerId !== pid) return; pid = null; this.tb[key] = false; b.classList.remove('dn'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bind('b-pass', 'pass'); bind('b-shoot', 'shoot'); bind('b-run', 'run');
  },
};

function fit() {
  // 실제로 보이는 영역(visualViewport) 기준: 브라우저 확대·글자 크기 설정, 아래 도구 막대가 있어도 한 화면에 들어오게
  const vv = window.visualViewport;
  const W = vv ? vv.width : window.innerWidth, H = vv ? vv.height : window.innerHeight;
  const ox = vv ? vv.offsetLeft : 0, oy = vv ? vv.offsetTop : 0;
  App.stage.style.left = (ox + W / 2) + 'px'; App.stage.style.top = (oy + H / 2) + 'px';
  // 확대된 채로 열렸으면 배율 1로 되돌리기 시도 (안 되는 브라우저는 위처럼 보이는 영역에 맞춤)
  if (vv && vv.scale > 1.05 && !App.vpReset) {
    App.vpReset = true;
    const mt = document.querySelector('meta[name=viewport]');
    if (mt) { const c = mt.getAttribute('content'); mt.setAttribute('content', c + ', minimum-scale=1'); setTimeout(() => mt.setAttribute('content', c), 300); }
  }
  // 폰을 세로로 들고 있으면 '돌려주세요' 대신 게임 화면을 옆으로 눕혀서 보여줌 → 폰만 돌리면 바로 가로 화면
  const rot = H > W * 1.05;
  // 메뉴 화면은 보이는 영역 비율에 맞춰 가로 틀 높이를 늘림 (폴드 안쪽·태블릿처럼 정사각형에 가까운 화면에서 위아래 검은 여백을 줄임)
  // 경기·승부차기는 경기장 비율 그대로 390 고정
  const Lg = rot ? H : W, Sh = rot ? W : H;
  const sh = App.scene === 'menu' ? Math.round(U.clamp(844 * Sh / Lg, 390, 780)) : 390;
  App.SH = sh; App.fitScene = App.scene;
  App.stage.style.height = sh + 'px';
  App.stage.classList.toggle('tall', sh >= 470);
  const k = Math.min(Lg / 844, Sh / sh);
  App.scale = k; App.rot = rot;
  App.stage.style.transform = `translate(-50%,-50%)${rot ? ' rotate(90deg)' : ''} scale(${k})`;
  const rk = Math.min(3, Math.max(1, k * (window.devicePixelRatio || 1)));
  App.rk = rk;
  App.ren.resize(rk);
  if (App.sh) App.sh.resize(rk);
}

let lastTs = 0, acc = 0;
// 화면 보간: 게임 계산(1초 60번) 사이의 위치를 이어서 그림.
// 120Hz 화면이나 프레임 타이밍이 어긋날 때 같은 장면이 두 번 나오거나 한 장면을 건너뛰어 덜컥거리던 것을 없앰
const Lerp = {
  keep: [],
  save(m) {
    for (const p of m.ps) { p._px = p.x; p._py = p.y; }
    const b = m.ball; b._px = b.x; b._py = b.y; b._pz = b.z || 0;
  },
  draw(m, a, ts) {
    const kp = this.keep, b = m.ball; kp.length = 0;
    for (const p of m.ps) {
      if (p._px == null) continue;
      const dx = p.x - p._px, dy = p.y - p._py;
      if (dx * dx + dy * dy > 4) continue; // 순간이동(재개 배치 등)은 보간하지 않음
      kp.push(p, p.x, p.y); p.x = p._px + dx * a; p.y = p._py + dy * a;
    }
    let bs = null;
    if (b._px != null) {
      const dx = b.x - b._px, dy = b.y - b._py;
      if (dx * dx + dy * dy <= 4) { bs = [b.x, b.y, b.z]; b.x = b._px + dx * a; b.y = b._py + dy * a; b.z = b._pz + ((b.z || 0) - b._pz) * a; }
    }
    try { App.ren.draw(m, ts); } finally {
      for (let i = 0; i < kp.length; i += 3) { kp[i].x = kp[i + 1]; kp[i].y = kp[i + 2]; }
      if (bs) { b.x = bs[0]; b.y = bs[1]; b.z = bs[2]; }
    }
  },
};
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (ts - lastTs) / 1000 || 0);
  lastTs = ts;
  if (App.scene === 'match' && App.match && App.rep) {
    App.drawReplay(dt, ts);
  } else if (App.scene === 'match' && App.match) {
    const m = App.match;
    if (!m.auto) m.input = Input.read();
    acc += dt * App.speed;
    let n = 0;
    while (acc >= 1 / 60 && n < 10) { Lerp.save(m); m.step(1 / 60); acc -= 1 / 60; n++; }
    if (n >= 10) acc = 0;
    App.handleEvents(ts);
    Lerp.draw(m, U.clamp(acc * 60, 0, 1), ts);
    App.hudT = (App.hudT || 0) + dt;
    if (App.hudT > 0.1) { App.hudT = 0; App.updHud(); }
  } else if (App.scene === 'pk' && App.sh) {
    const sh = App.sh;
    sh.input = Input.read();
    sh.update(dt);
    sh.draw(App.ren.ctx, ts);
    const ctl = $('#ctl', App.hud);
    if (ctl) ctl.style.display = sh.phase === 'aim' ? '' : 'none';
  }
}

// 홈 화면에 추가(PWA)·오프라인 실행용
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
window.addEventListener('DOMContentLoaded', () => {
  App.init();
  Input.init();
  fit();
  addEventListener('resize', fit);
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
  addEventListener('orientationchange', () => setTimeout(fit, 200));
  GFX.load(() => { requestAnimationFrame(loop); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (App.sh) App.sh.bg = null; App.ren.bg = null; });
});
