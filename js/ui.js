// 화면·메뉴·HUD
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const IC = {
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  trophy: (s, c) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c || 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>`,
  clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C8F04A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/></svg>',
};
const LV_NAME = ['', '입문', '쉬움', '보통', '조금 어려움', '어려움', '매우 어려움', '최상'];
// 선수 목록에 보여줄 핵심 능력치 3개: 전술 스타일별 / (엔트리처럼 전술 전이면) 포지션별
const STYLE_STATS = { '점유형': ['pas', 'drb', 'sta'], '역습형': ['spd', 'sho', 'pas'], '전방압박': ['sta', 'def', 'spd'], '측면공격': ['drb', 'spd', 'pas'], '밀집수비': ['def', 'sta', 'pas'], '피보 플레이': ['sho', 'drb', 'pas'], '하프 압박': ['def', 'sta', 'spd'], '빠른 원터치': ['pas', 'spd', 'drb'] };
const POS_STATS = { DF: ['def', 'spd', 'pas'], MF: ['pas', 'drb', 'sta'], FW: ['sho', 'spd', 'drb'] };
// 상대(컴퓨터) 팀 스타일별 세부 지시 [패스 거리, 슛 빈도]
const STYLE_PLAN = { '점유형': ['short', 'low'], '역습형': ['long', 'mid'], '전방압박': ['mid', 'high'], '측면공격': ['mid', 'mid'], '밀집수비': ['long', 'low'], '피보 플레이': ['mid', 'high'], '하프 압박': ['mid', 'mid'], '빠른 원터치': ['short', 'mid'] };
const STAT_NAMES = { spd: '속도', drb: '드리블', pas: '패스', sho: '슛', def: '수비', sta: '체력', rea: '반응', gpos: '위치', kick: '킥' };
const STYLE_KEY_TXT = { pas: '패스', spd: '속도', sta: '체력', drb: '드리블', def: '수비', sho: '슛' };
const coarse = () => !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
// 클럽은 엠블럼 대신 유니폼 색 배지 + 약칭
const clubBadge = (code, w, h) => { const T = TEAMS[code], sw = Math.max(3, Math.round(w / 7)), bg = T.pattern && T.pattern.startsWith('stripe:') ? `background:repeating-linear-gradient(90deg,${T.kit} 0 ${sw}px,${T.pattern.slice(7)} ${sw}px ${sw * 2}px)` : `background:${T.kit}`; const light = !T.pattern && U.hex2rgb(T.kit).reduce((a, v, i) => a + v * [.3, .59, .11][i], 0) > 150; return `<span class="cbadge" style="width:${w}px;height:${h}px;${bg};font-size:${Math.round(h * 0.4)}px"><b style="color:${light ? '#141a17' : '#fff'}${T.pattern ? ';background:rgba(0,0,0,.6);padding:1px 3px;border-radius:3px' : ''}">${code}</b></span>`; };
const flag = (code, w, h) => TEAMS[code].club ? clubBadge(code, w, h) : `<img class="flagimg" src="assets/flags/${TEAMS[code].flag}.svg" alt="" draggable="false" style="width:${w}px;height:${h}px">`;
const posChip = (pos) => `<span class="chip pos ${pos}">${pos}</span>`;
// 이름 표시: 레전드는 금색
const nmH = (p) => { const L = p.legend || (p.info && p.info.legend) || (p.idx != null && p.idx >= LEG_BASE); const n = U.esc(p.name || (p.info && p.info.name) || ''); return L ? `<span class="lgd">${n}</span>` : n; };
// 레전드 카드 (국가 선택 화면): 금색 이름 · 포지션·역할 · 장기(94 이상) · 전용 특성
function legCard(code, idx, on, pickable, three) {
  const p = playerInfo(code, idx);
  if (three) {
    const top = Object.entries(p.stats).sort((a, b) => b[1] - a[1])[0];
    return `<div class="lgc ${on ? 'on' : ''}" ${pickable ? `data-a="leg" data-v="${idx}"` : ''}><b class="lgd">${U.esc(p.name)}</b><span class="sg">${p.pos} · ${STAT_NAMES[top[0]]} ${top[1]}${p.fk && !p.isGK ? ' · 프리킥' : ''}</span>${p.desc ? `<span class="ds">${U.esc(p.desc)}</span>` : ''}<button class="lgtr" data-a="ltrait" data-t="${U.esc(p.traits[0])}">${U.esc(p.traits[0].replace('전설의 ', ''))}</button></div>`;
  }
  const sig = Object.entries(p.stats).filter((e) => e[1] >= 94).sort((a, b) => b[1] - a[1]).slice(0, 2).map((e) => `${STAT_NAMES[e[0]]} ${e[1]}`).join(' · ');
  return `<div class="lgc ${on ? 'on' : ''}" ${pickable ? `data-a="leg" data-v="${idx}"` : ''}><b class="lgd">${U.esc(p.name)}</b><span>${p.pos} · ${U.esc(p.role)}${p.fk && !p.isGK ? ' · 프리킥' : ''}</span><span class="sg">${sig}</span>${p.desc ? `<span class="ds">${U.esc(p.desc)}</span>` : ''}<button class="lgtr" data-a="ltrait" data-t="${U.esc(p.traits[0])}">${U.esc(p.traits[0])}</button></div>`;
}
const condColor = (v) => (v >= 80 ? '#C8F04A' : v >= 60 ? '#F5C542' : '#FF9F43');
const stamColor = (v) => (v >= 50 ? '#C8F04A' : '#FF9F43');
const shoOf = (p) => (p.isGK ? Math.round(p.stats.kick * 0.55) : p.stats.sho);
const pkKey = (p) => shoOf(p) + (p.traits.includes('세트피스 키커') ? 15 : 0);
const today = () => { const d = new Date(); return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'); };
function formSvg(f, sp) {
  const kd = sp ? SPACE_K[sp[1]] || 1 : 1, kw = sp ? SPACE_K[sp[0]] || 1 : 1, C = formCenter(f), cm = (C[0] + C[1]) / 2;
  const S = FORMATIONS[f].slots.map((s) => [cm + ((s[0] + s[1]) / 2 - cm) * kd, cm + ((s[0] + s[1]) / 2 - cm) * kd, U.clamp(0.5 + (s[2] - 0.5) * kw, 0.06, 0.94)]);
  return `<svg width="70" height="40" viewBox="0 0 70 40" aria-hidden="true"><rect x="1" y="1" width="68" height="38" rx="3" fill="#1E7A46" stroke="rgba(255,255,255,.5)"/><line x1="35" y1="1" x2="35" y2="39" stroke="rgba(255,255,255,.35)"/><circle cx="5.5" cy="20" r="2.6" fill="#F5C542"/>${S.map((s) => `<circle cx="${(6 + (U.lerp(s[0], s[1], .5) - .2) / .55 * 58).toFixed(1)}" cy="${(4 + s[2] * 32).toFixed(1)}" r="2.8" fill="#C8F04A"/>`).join('')}</svg>`;
}
function gkColor(gk, a, b) {
  const opts = [gk, '#39B54A', '#9AA4AE', '#3A3A3A', '#E87D2A', '#F5C542', '#8E44AD'];
  return opts.find((c) => U.colorDist(c, a) > 120 && U.colorDist(c, b) > 120) || gk;
}

// 감독 모드 세부 지시 (패스 거리 · 슛 빈도) 버튼 묶음. act = data-a 이름
// 포메이션 간격 (좌우 · 앞뒤) — 직접 플레이·감독 모드 공통
function spaceSeg(act, spW, spD) {
  const seg = (k, map, cur) => `<div class="seg pseg">${Object.keys(map).map((v) => `<button data-a="${act}" data-k="${k}" data-v="${v}" class="${cur === v ? 'on' : ''}">${map[v]}</button>`).join('')}</div>`;
  return `<div class="plan"><span>좌우</span>${seg('spW', SPACE_W, spW)}</div><div class="plan"><span>앞뒤</span>${seg('spD', SPACE_D, spD)}</div>`;
}
function planSeg(act, passLen, shotFreq) {
  const seg = (k, map, cur) => `<div class="seg pseg">${Object.keys(map).map((v) => `<button data-a="${act}" data-k="${k}" data-v="${v}" class="${cur === v ? 'on' : ''}">${map[v]}</button>`).join('')}</div>`;
  return `<div class="plan"><span>패스</span>${seg('passLen', PASS_LEN, passLen)}</div><div class="plan"><span>슛</span>${seg('shotFreq', SHOT_FREQ, shotFreq)}</div>`;
}
const App = {
  st: { mode: 'play', type: 'friendly', level: 4, tourType: 'normal' }, A: {}, match: null, sh: null, scene: 'menu', speed: 1, rk: 1,
  init() {
    this.stage = $('#stage'); this.ui = $('#ui'); this.hud = $('#hud'); this.ov = $('#ov'); this.cv = $('#cv');
    this.ren = new Renderer(this.cv);
    this.settings = U.store.get('settings', { sound: true });
    SFX.on = this.settings.sound !== false;
    const sm = U.store.get('menu', {});
    if (!sm.lvDef4) { if (sm.level === 3) sm.level = 4; sm.lvDef4 = 1; } // 기본 난이도 3 → 4: 예전 기본값 3으로 저장돼 있으면 한 번만 4로 올림
    Object.assign(this.st, sm);
    this.stage.addEventListener('click', (e) => {
      const el = e.target.closest('[data-a]');
      if (!el || !this.stage.contains(el) || el.disabled) return;
      const f = this.A[el.dataset.a];
      if (f) { SFX.init(); SFX.play('click'); f(el.dataset, el, e); }
    });
    this.cv.addEventListener('pointerdown', (e) => {
      if (this.scene === 'pk' && this.sh) { const p = stagePt(e); this.sh.tap(p.x, p.y); }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.scene === 'match' && this.match && !this.match.paused && (this.match.phase === 'play' || this.match.phase === 'restart')) this.openPanel('pause');
    });
    this.main();
  },
  set(html, A) {
    this.scene = 'menu'; this.match = null; this.sh = null;
    if (this.fitScene !== 'menu' && typeof fit === 'function') fit(); // 메뉴는 화면 비율에 맞춰 틀 높이가 달라짐
    this.cv.style.display = 'none'; this.ui.style.display = '';
    this.hud.innerHTML = ''; this.ov.innerHTML = '';
    this.ui.innerHTML = html; this.A = A || {};
    const sc = this.ui.querySelector('.scroll'); if (sc) sc.scrollTop = 0;
    this.stage.scrollTop = 0; this.stage.scrollLeft = 0; this.ui.scrollTop = 0;
  },
  settingsModal() {
    const S = this.settings, items = [['sound', '소리'], ['vibe', '진동 (안드로이드)'], ['replay', '골 리플레이'], ['cast', '중계 문구']];
    const on = (k) => (k === 'sound' ? SFX.on : S[k] !== false);
    const draw = () => {
      const d = document.createElement('div'); d.className = 'dim'; d.style.zIndex = 30;
      d.innerHTML = `<div class="modal" style="width:320px;gap:8px"><b class="disp" style="font-size:18px">설정</b>
        ${items.map(([k, n]) => `<button class="hb" data-a="sg.t" data-k="${k}" style="justify-content:space-between;width:100%">${n} <span class="tog ${on(k) ? 'on' : ''}"><i></i></span></button>`).join('')}
        <div style="display:flex;justify-content:flex-end"><button class="btn sm pri" data-a="sg.c">닫기</button></div></div>`;
      const old = $('.dim', this.stage); if (old) old.remove();
      this.stage.appendChild(d);
    };
    this.A['sg.t'] = (x) => { if (x.k === 'sound') { SFX.on = !SFX.on; S.sound = SFX.on; } else S[x.k] = !on(x.k); U.store.set('settings', S); draw(); };
    this.A['sg.c'] = () => { const d = $('.dim', this.stage); if (d) d.remove(); };
    draw();
  },
  vib(pat) { if (this.settings.vibe !== false && navigator.vibrate) { try { navigator.vibrate(pat); } catch (e) {} } },
  // 중계 문구 (화면 아래 한 줄, 1.8초)
  cast(txt) {
    if (this.settings.cast === false) return;
    const el = $('#cast', this.hud); if (!el) return;
    el.textContent = txt; el.classList.add('on');
    clearTimeout(this.castT); this.castT = setTimeout(() => el.classList.remove('on'), 1800);
  },
  // 30초 연습: 이동 → 패스 → 슛 → 수비 (상대는 느리고 태클 안 함, 시간 안 흐름)
  startPractice() {
    const code = this.st.team || 'KOR', opp = TEAM_ORDER.filter((c) => c !== code).sort((a, b) => TEAMS[a].ovr - TEAMS[b].ovr)[0];
    const lu = autoLineup(code, TEAMS[code].players.map((_, i) => i), '2-2', null, 3, '점유형');
    this.startMatch({ mode: 'play', level: 1, team: code, opp, starters: lu.starters, subs: lu.subs, formation: '2-2', style: '점유형', practice: true });
    const m = this.match;
    this.prac = { step: 0, dist: 0, px: null, py: null, pass: m.stats.passOk[0], shots: m.stats.shots[0] };
    this.pracDraw();
  },
  pracDraw() {
    const P = this.prac; if (!P) return;
    const crs = coarse();
    const steps = [
      ['움직이기', crs ? '왼쪽 화면을 끌어서 선수 움직이기' : '방향키로 선수 움직이기'],
      ['패스', crs ? '패스 버튼: 가려는 방향 쪽 동료에게' : 'S: 가려는 방향 쪽 동료에게 패스'],
      ['슛', crs ? '슛 버튼으로 바로 슛 (위·아래로 구석)' : 'D: 바로 슛 (방향키 위·아래로 구석 고르기)'],
      ['수비', crs ? '상대에게 붙어 슛 버튼 = 태클 · 패스 버튼 = 선수 바꾸기' : '상대에게 붙어 D = 태클 · S = 선수 바꾸기'],
    ];
    let el = $('#prac', this.hud);
    if (!el) { el = document.createElement('div'); el.id = 'prac'; el.className = 'prac'; this.hud.appendChild(el); }
    if (P.step >= steps.length) {
      el.innerHTML = '<b>연습 끝!</b><span>이제 친선전이나 토너먼트로</span><button class="btn sm pri" data-a="prac.end">메인으로</button>';
      this.A['prac.end'] = () => { this.prac = null; this.main(); };
      return;
    }
    el.innerHTML = `<i>${P.step + 1}/${steps.length}</i><b>${steps[P.step][0]}</b><span>${steps[P.step][1]}</span>`;
  },
  pracTick() {
    const P = this.prac, m = this.match; if (!P || !m || P.step >= 4) return;
    const c = m.ctrl, b = m.ball;
    if (P.step === 0 && c) { if (P.px != null) P.dist += U.dist(c.x, c.y, P.px, P.py); P.px = c.x; P.py = c.y; if (P.dist > 4) P.step = 1; }
    else if (P.step === 1 && m.stats.passOk[0] > P.pass) { P.step = 2; P.shots = m.stats.shots[0]; }
    else if (P.step === 2 && m.stats.shots[0] > P.shots) {
      P.step = 3; P.wait = 1.2;
    } else if (P.step === 3) {
      // 수비 연습: 잠시 뒤 상대에게 공을 줌 → 다시 뺏으면 끝
      if (P.wait > 0) { P.wait -= 0.1; if (P.wait <= 0 && m.phase === 'play' && c) { const o = m.teams[1].players.filter((p) => !p.isGK).sort((p1, p2) => U.dist(p1.x, p1.y, c.x, c.y) - U.dist(p2.x, p2.y, c.x, c.y))[0]; if (o) { b.owner = null; m.gainBall(o); P.given = true; } } }
      else if (P.given && b.owner && b.owner.t.i === 0) P.step = 4;
      else if (P.given && m.phase !== 'play') P.wait = 1.2;
    } else return;
    this.pracDraw();
  },
  // 작은 설명 말풍선 (특성 등). 다시 누르거나 3.5초 뒤 닫힘
  popTip(el, title, text) {
    const old = $('.tpop', this.stage); if (old) { old.remove(); if (old.dataset.k === title) return; }
    const r = el.getBoundingClientRect(), c = toStage(r.left + r.width / 2, r.top + r.height / 2);
    const d = document.createElement('div'); d.className = 'tpop'; d.dataset.k = title;
    d.innerHTML = `<b>${U.esc(title)}</b>${U.esc(text)}`;
    const x = U.clamp(c.x - 30, 8, 844 - 268), y = c.y + 12;
    d.style.left = x + 'px'; d.style.top = (y > 300 ? c.y - 76 : y) + 'px';
    d.onclick = () => d.remove();
    this.stage.appendChild(d);
    setTimeout(() => d.remove(), 3500);
  },
  toast(msg, ms, cls) {
    const old = $('.toast', this.stage); if (old) old.remove();
    const d = document.createElement('div'); d.className = 'toast' + (cls ? ' ' + cls : ''); d.textContent = msg;
    this.stage.appendChild(d);
    setTimeout(() => d.remove(), ms || 1600);
  },
  confirm(msg, yes) {
    const d = document.createElement('div'); d.className = 'dim'; d.style.zIndex = 40;
    d.innerHTML = `<div class="modal" style="width:360px"><div style="font-size:12.5px;font-weight:700;line-height:1.5">${msg}</div><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-a="cf.no">취소</button><button class="btn pri" data-a="cf.yes">확인</button></div></div>`;
    this.stage.appendChild(d);
    this.A['cf.no'] = () => d.remove();
    this.A['cf.yes'] = () => { d.remove(); yes(); };
  },
  saveMenu() { U.store.set('menu', { mode: this.st.mode, type: this.st.type, level: this.st.level, tourType: this.st.tourType, team: this.st.team, legend: !!this.st.legend, legPick: this.st.legPick || {}, league: this.st.league || 'nation', teams: this.st.teams || {}, lvDef4: 1 }); },
  // 레전드 모드에서 내 팀 레전드 번호 (고른 적 없으면 첫째 = 공격형)
  myLeg(code) { if (!this.st.legend) return null; const L = legIdxs(code); if (!L.length) return null; const k = (this.st.legPick || {})[code]; return L.includes(k) ? k : L[0]; },
  // 국가대항전 / 클럽 대항전: 팀 목록·저장 키를 나눔 (기록·토너먼트·빠른 시작 따로)
  isClub(lg) { return (lg || this.st.league) === 'club'; },
  teamList(lg) { return this.isClub(lg) ? CLUB_ORDER : TEAM_ORDER; },
  lgSuf(lg) { return this.isClub(lg) ? '_club' : ''; },
  rec(mode, lg) { return U.store.get('rec_' + mode + this.lgSuf(lg), { w: 0, d: 0, l: 0, tp: 0, champs: [] }); },
  tryFull(force) {
    if (!coarse() && !force) return;
    const d = document.documentElement;
    // 전체 화면이 되면 가로로 고정 시도 (안드로이드 크롬 등. 안 되는 기기는 화면을 눕혀서 보여줌)
    const lock = () => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
    try { const f = d.requestFullscreen || d.webkitRequestFullscreen; if (f && !document.fullscreenElement) { const r = f.call(d); if (r && r.then) r.then(lock, () => {}); else lock(); } else lock(); } catch (e) {}
  },

  // ───── 메인 ─────
  main() {
    const st = this.st;
    const draw = () => {
      const tk = 'tour_' + st.mode + this.lgSuf();
      let tr = U.store.get(tk, null);
      if (tr && tr.v !== 2) { U.store.set(tk, null); tr = null; } // 6:6 시절 저장은 버림
      const cont = tr && tr.status === 'on';
      const last = this.getLast();
      const rec = this.rec(st.mode);
      const club = this.isClub();
      const q = last ? `${TEAMS[last.team].name} vs ${TEAMS[last.opp].name} · ${last.formation} ${last.style} · 난이도 ${last.level}` : club ? '무작위 클럽 · 무작위 상대 · 난이도 4' : '대한민국 · 무작위 상대 · 난이도 4';
      const fsOk = coarse() && !document.fullscreenElement && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
      const tg = (act, v, cur, label, sub) => `<button class="${cur === v ? 'on' : ''}" data-a="${act}" data-v="${v}"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
      this.set(`<div class="scr main">
        <div class="l">
          <div class="ttl-s">${club ? '2026-27 클럽 대항전' : '2026 국가대항전'}</div>
          <div class="ttl disp">5:5 풋살</div>
          <div class="sub">${club ? `${CLUB_ORDER.length}개 클럽 · EA FC 27 명단` : `${TEAM_ORDER.length}개국 실제 대표팀`} · 한 판 4분 아케이드</div>
          <div class="cup">${IC.trophy(15)} 우승 기록 ${rec.champs.length}회 · ${st.mode === 'play' ? '직접 플레이' : '감독 모드'}</div>
          <div class="mini"><button class="btn sm" data-a="rec">기록</button><button class="btn sm" data-a="prac">30초 연습</button><button class="btn sm" data-a="setg">설정</button><button class="btn sm" data-a="credits">크레딧</button>${fsOk ? '<button class="btn sm" data-a="fs">전체화면</button>' : ''}</div>
        </div>
        <div class="r">
          <div class="opt"><span class="lbl">대회</span><div class="seg tgl">${tg('lg', 'nation', club ? 'club' : 'nation', '국가대항전', `${TEAM_ORDER.length}개국 대표팀`)}${tg('lg', 'club', club ? 'club' : 'nation', '클럽 대항전', `${CLUB_ORDER.length}개 빅클럽`)}</div></div>
          <div class="opt"><span class="lbl">경기 종류</span><div class="seg tgl">${tg('type', 'friendly', st.type, '친선전', '한 경기')}${tg('type', 'tour', st.type, '토너먼트', '16강부터 우승까지')}</div></div>
          <div class="opt"><span class="lbl">조작 방식</span><div class="seg tgl">${tg('mode', 'play', st.mode, '직접 플레이', '조이스틱 · 자동 전환 가능')}${tg('mode', 'manager', st.mode, '감독 모드', '전술·교체로 승부 · 기록 따로')}</div></div>
          <div class="opt"><span class="lbl">레전드</span><div class="seg tgl">${tg('lgm', 0, st.legend ? 1 : 0, '끔', club ? '실제 클럽 명단 그대로' : '실제 대표팀 그대로')}${tg('lgm', 1, st.legend ? 1 : 0, '<span class="lgd">켬</span>', club ? '클럽별 전설 1명 합류 · 상대도' : '나라별 전설 1명 합류 · 상대도')}</div></div>
          ${cont ? `<button class="btn" data-a="cont" style="justify-content:space-between">${flag(tr.team, 22, 16)}<span style="flex:1;text-align:left">이어하기 · ${ROUND_NAMES[tr.round]} · ${TEAMS[tr.team].name}${tr.legend ? ' <span class="lgt">레전드</span>' : ''}</span><span style="color:var(--acc)">▶</span></button>` : ''}
          <div class="go">
            <button class="btn" data-a="quick" style="flex:1.3;flex-direction:column;gap:1px;align-items:flex-start;padding:0 12px"><span>빠른 시작 · 친선전</span><small style="font-size:9px;color:var(--mut);font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:210px">${U.esc(q)}${st.legend && !club ? ' · 레전드' : ''}</small></button>
            <button class="btn pri" data-a="start" style="flex:1">시작 →</button>
          </div>
        </div>
      </div>`, {
        lgm: (d) => { st.legend = d.v === '1'; this.saveMenu(); draw(); },
        lg: (d) => { if ((st.league || 'nation') === d.v) return; st.teams = st.teams || {}; st.teams[st.league || 'nation'] = st.team; st.league = d.v; st.team = st.teams[d.v] || null; st.opp = null; st.sel = null; this.saveMenu(); draw(); },
        fs: () => { this.tryFull(true); setTimeout(draw, 400); },
        mode: (d) => { st.mode = d.v; this.saveMenu(); draw(); },
        type: (d) => { st.type = d.v; this.saveMenu(); draw(); },
        prac: () => { this.tryFull(); this.startPractice(); },
        setg: () => this.settingsModal(),
        rec: () => this.records(st.mode),
        credits: () => this.credits(),
        cont: () => { this.tryFull(); this.tour = U.store.get(tk, null); this.bracket(); },
        quick: () => { this.tryFull(); this.quickStart(); },
        start: () => {
          this.tryFull();
          if (st.type === 'tour' && cont) this.confirm('진행 중인 토너먼트가 있어요. 새로 시작하면 지난 진행은 사라져요.', () => this.nation('my'));
          else this.nation('my');
        },
      });
    };
    draw();
  },
  quickStart() {
    const st = this.st;
    let last = this.getLast();
    // 레전드 모드 켬/끔이 지난 명단과 다르면 명단을 새로 자동 선발
    const legOk = (l) => { const all = l.starters.concat(l.subs), leg = this.myLeg(l.team); return leg != null ? all.includes(leg) : !all.some((i) => i >= LEG_BASE); };
    if (!last || !legOk(last)) {
      const L = this.teamList(), team = last ? last.team : this.isClub() ? U.pick(L) : 'KOR', opp = last ? last.opp : U.pick(L.filter((c) => c !== team));
      const formation = last ? last.formation : '2-2', style = last ? last.style : '전방압박', leg = this.myLeg(team);
      const lu = legStart(team, autoLineup(team, teamPool(team, leg), formation, null, N_SUB_FRIENDLY, style), leg);
      if (leg != null && !lu.starters.includes(leg) && !lu.subs.includes(leg)) lu.subs[lu.subs.length - 1] = leg;
      last = { team, opp, level: last ? last.level : st.level, starters: lu.starters, subs: lu.subs, formation, style, passLen: last && last.passLen, shotFreq: last && last.shotFreq, spW: last && last.spW, spD: last && last.spD };
    }
    const oppLeg = st.legend ? aiLegend(last.opp) : null;
    this.startMatch({ league: st.league || 'nation', mode: st.mode, level: last.level, team: last.team, opp: last.opp, starters: last.starters, subs: last.subs, formation: last.formation, style: last.style, slotted: !!last.slotted, passLen: last.passLen, shotFreq: last.shotFreq, spW: last.spW, spD: last.spD, oppLeg, legend: !!st.legend });
  },

  // ───── 국가 선택 ─────
  nation(kind) {
    const st = this.st, tourFlow = st.type === 'tour';
    const LIST = this.teamList(), club = this.isClub();
    if (kind === 'my' && (!st.team || !LIST.includes(st.team))) { st.team = club ? LIST[0] : 'KOR'; st.sel = null; }
    if (kind === 'opp' && (st.opp === st.team || (st.opp && !LIST.includes(st.opp)))) st.opp = null;
    const ranks = LIST.slice().sort((a, b) => TEAMS[b].ovr - TEAMS[a].ovr);
    const draw = () => {
      const sel = kind === 'my' ? st.team : st.opp;
      const steps = tourFlow ? [club ? '클럽' : '국가', '엔트리', '대진'] : [club ? '클럽' : '국가', '상대', '전술', '선수'];
      const cur = kind === 'my' ? 0 : 1;
      let side = '';
      // 대회 + 레전드 카드까지 들어가면 패널이 넘쳐서 머리·난이도 줄을 압축
      const compact = !!(st.legend && sel && legIdxs(sel).length && (kind === 'opp' || tourFlow) && (this.SH || 390) < 470);
      if (sel && compact) {
        const T = TEAMS[sel], rank = ranks.indexOf(sel) + 1;
        side = `<div style="display:flex;align-items:center;gap:9px">${flag(sel, 40, 30)}<div style="min-width:0"><div class="disp" style="font-size:17px;line-height:1.1">${T.name}</div><div style="font-size:9.5px;color:var(--mut2)">${LIST.length}${club ? '팀' : '개국'} 중 ${rank}위 · 팀 전력 <b style="color:var(--acc)">${T.ovr}</b></div></div></div>`;
      } else if (sel) {
        const T = TEAMS[sel], rank = ranks.indexOf(sel) + 1;
        const two = T.players.filter((r) => r[3].length >= 2).length;
        const nT = LIST.length, tier = rank <= Math.round(nT * 0.24) ? '최상위권' : rank <= Math.round(nT * 0.53) ? '상위권' : rank <= Math.round(nT * 0.76) ? '중위권' : '하위권';
        side = `<div style="display:flex;align-items:center;gap:10px">${flag(sel, 64, 48)}<div><div class="disp" style="font-size:20px;line-height:1.1">${T.name}</div><div style="font-size:10px;color:var(--mut2)">${LIST.length}${club ? '팀' : '개국'} 중 ${rank}위 · ${tier}</div></div></div>
          <div style="display:flex;gap:16px;align-items:flex-end;font-size:10px;color:var(--mut2)"><div>팀 전력<br><b class="disp" style="font-size:23.5px;color:var(--acc);line-height:1">${T.ovr}</b></div><div>특성 2개 선수<br><b style="font-size:13.5px;color:var(--tx)">${two}명</b></div></div>`;
      } else side = `<div style="height:84px;border:1.5px dashed var(--line2);border-radius:10px"></div>`;
      const lvBlock = `<div class="lbl">난이도</div><div class="seg">${[1, 2, 3, 4, 5, 6, 7].map((l) => `<button data-a="lv" data-v="${l}" class="${st.level === l ? 'on' : ''}">${l}</button>`).join('')}</div><div style="font-size:10px;color:var(--mut)">${st.level} ${LV_NAME[st.level]} · ${st.mode === 'manager' ? '양 팀 AI 수준' : '상대 AI 수준 (우리 팀 동료는 고정)'}</div>`;
      const ttBlock = `<div class="lbl">진행 방식</div><div class="seg"><button data-a="tt" data-v="normal" class="${st.tourType === 'normal' ? 'on' : ''}">일반</button><button data-a="tt" data-v="challenge" class="${st.tourType === 'challenge' ? 'on' : ''}">도전</button></div><div style="font-size:10px;color:var(--mut)">${st.tourType === 'normal' ? '모든 경기 같은 난이도' : '라운드마다 난이도 +1 (최대 5)'}</div>`;
      let extra = '';
      const lvC = `<div class="lbl">난이도 <span style="font-weight:500">· ${st.level} ${LV_NAME[st.level]}</span></div><div class="seg sm">${[1, 2, 3, 4, 5, 6, 7].map((l) => `<button data-a="lv" data-v="${l}" class="${st.level === l ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      if (kind === 'opp') extra = compact ? lvC : lvBlock;
      if (kind === 'my' && tourFlow) extra = compact
        ? `${lvC}
           <div class="lbl">진행 방식 <span style="font-weight:500">· ${st.tourType === 'normal' ? '모든 경기 같은 난이도' : '라운드마다 +1'}</span></div><div class="seg sm"><button data-a="tt" data-v="normal" class="${st.tourType === 'normal' ? 'on' : ''}">일반</button><button data-a="tt" data-v="challenge" class="${st.tourType === 'challenge' ? 'on' : ''}">도전</button></div>`
        : lvBlock + ttBlock;
      // 레전드 카드: 내 팀은 고르기(둘이면), 상대는 컴퓨터가 고른 한 명
      let legBlock = '';
      if (st.legend && sel && legIdxs(sel).length) {
        const L = legIdxs(sel);
        if (kind === 'my') {
          const cur = this.myLeg(sel);
          legBlock = `<div class="lbl" style="display:flex;justify-content:space-between">레전드${L.length > 1 ? ' 선택' : ''}<span style="font-weight:500">${L.length > 1 ? (tourFlow ? '대회 내내 유지' : '명단 1자리 고정') : '1명 · 자동 포함'}</span></div>
            <div class="lgrid ${L.length > 2 ? 'three' : L.length > 1 ? '' : 'one'}">${L.map((i) => legCard(sel, i, i === cur, L.length > 1, L.length > 2)).join('')}</div>`;
        } else legBlock = `<div class="lbl">상대 레전드 · 컴퓨터 선택</div><div class="lgrid one">${legCard(sel, aiLegend(sel), true, false)}</div>`;
      }
      const nextLbl = kind === 'opp' ? '전술 고르기' : tourFlow ? '엔트리 고르기' : '상대 고르기';
      this.set(`<div class="scr">
        <div class="hdr"><button class="back" data-a="back" aria-label="뒤로">${IC.back}</button><h2>${kind === 'my' ? (club ? '클럽 선택' : '국가 선택') : '상대 선택'}</h2>
          ${kind === 'opp' ? '<button class="btn sm" data-a="rnd" style="margin-left:8px">무작위</button>' : ''}
          <div class="steps">${steps.map((s, i) => `<span class="${i === cur ? 'on' : ''}">${i + 1} ${s}</span>`).join('')}</div></div>
        <div style="flex:1;display:flex;gap:12px;min-height:0">
          <div class="ngrid ${club ? 'club' : ''}" style="flex:1">${LIST.map((c) => `<button class="nf ${c === sel ? 'on' : ''} ${kind === 'opp' && c === st.team ? 'dis' : ''}" data-a="pick" data-v="${c}" aria-label="${TEAMS[c].name}">${flag(c, 48, 36)}<span class="nfn">${TEAMS[c].name}</span></button>`).join('')}</div>
          <div class="card side">${side}${legBlock}${extra}<button class="btn pri" data-a="next" style="margin-top:auto" ${sel ? '' : 'disabled'}>${nextLbl} →</button></div>
        </div></div>`, {
        back: () => (kind === 'my' ? this.main() : this.nation('my')),
        pick: (d) => { if (kind === 'my') { if (st.team !== d.v) st.sel = null; st.team = d.v; } else st.opp = d.v; draw(); },
        rnd: () => { st.opp = U.pick(LIST.filter((c) => c !== st.team && c !== st.opp)); draw(); },
        lv: (d) => { st.level = +d.v; this.saveMenu(); draw(); },
        tt: (d) => { st.tourType = d.v; this.saveMenu(); draw(); },
        leg: (d) => { st.legPick = st.legPick || {}; st.legPick[st.team] = +d.v; st.sel = null; this.saveMenu(); draw(); },
        ltrait: (d, el, e) => { e.stopPropagation(); this.popTip(el, d.t, TRAITS[d.t] || ''); },
        next: () => {
          this.saveMenu();
          st.sel = null; st.tacSet = false; st.planSet = false;
          if (kind === 'my') { if (tourFlow) this.squad('entry'); else this.nation('opp'); }
          else this.tactic('friendly');
        },
      });
    };
    draw();
  },

  // ───── 선수 선택 (친선 8명 / 대회 엔트리 10명 / 대회 경기 엔트리 10명 전원) ─────
  squad(kind) {
    const st = this.st, tr = this.tour;
    const code = kind === 'tmatch' ? tr.team : st.team;
    const myLeg = kind === 'tmatch' ? (tr.legend && tr.leg ? tr.leg[tr.team] : null) : this.myLeg(code);
    const pool = kind === 'tmatch' ? tr.entry.slice() : teamPool(code, myLeg);
    const infos = pool.map((i) => playerInfo(code, i));
    const cond = kind === 'tmatch' ? tr.cond : null;
    if (!FORMATIONS[st.formation]) st.formation = '2-2';
    if (!STYLES[st.style]) st.style = '점유형';
    const nSub = kind === 'tmatch' ? pool.length - 1 - N_FIELD : Math.min(N_SUB_FRIENDLY, pool.length - 1 - N_FIELD);
    const key = kind + code + (myLeg != null ? 'L' + myLeg : '') + (kind === 'tmatch' ? tr.round + ':' + tr.started : '');
    const autoPick = () => {
      st.sel = {};
      if (kind === 'entry') autoEntry(code, null, myLeg).forEach((i) => { st.sel[i] = 1; });
      else {
        const lu = legStart(code, autoLineup(code, pool, st.formation, cond, nSub, st.style, kind === 'tmatch' ? 0.6 : 0.3), myLeg); lu.starters.forEach((i) => { st.sel[i] = 1; }); lu.subs.forEach((i) => { st.sel[i] = 2; });
        // 친선: 레전드는 명단에 꼭 들어감 (자동 선발에서 빠지면 마지막 교체 자리에)
        if (myLeg != null && !st.sel[myLeg]) { if (lu.subs.length) delete st.sel[lu.subs[lu.subs.length - 1]]; st.sel[myLeg] = 2; }
      }
    };
    let pref = null; // 저장된 자리 순서 (같은 포메이션일 때만)
    if (!st.sel || st.selKey !== key) {
      st.filter = 'ALL'; st.sort = 'ovr'; st.slots = null; st.pick = null;
      let lu = null;
      if (kind === 'friendly') { const last = this.getLast(); if (last && last.team === code) { const all = last.starters.concat(last.subs); if (myLeg != null ? all.includes(myLeg) : !all.some((i) => i >= LEG_BASE)) lu = last; } }
      if (kind === 'tmatch' && tr.lineup && tr.lineup.starters.length === 1 + N_FIELD && tr.lineup.starters.concat(tr.lineup.subs).length === pool.length && tr.lineup.starters.concat(tr.lineup.subs).every((i) => pool.includes(i))) lu = tr.lineup;
      if (lu) {
        st.sel = {}; lu.starters.forEach((i) => { st.sel[i] = 1; }); lu.subs.forEach((i) => { st.sel[i] = 2; });
        if (lu.slotted && lu.formation === st.formation) pref = lu.starters.filter((i) => !playerInfo(code, i).isGK);
      } else autoPick();
      st.selKey = key;
    }
    const sel = st.sel;
    // ── 포메이션 자리 배치 (st.slots[k] = 자리 k의 선수 번호) ──
    const syncSlots = () => {
      if (kind === 'entry') return;
      const F = infos.filter((p) => sel[p.idx] === 1 && !p.isGK).map((p) => p.idx);
      st.slots = (st.slots || []).slice(0, N_FIELD).map((i) => (F.includes(i) ? i : null));
      while (st.slots.length < N_FIELD) st.slots.push(null);
      const missing = F.filter((i) => !st.slots.includes(i));
      if (!missing.length) return;
      if (st.slots.every((v) => v == null)) { autoSlots(st.formation, missing.map((i) => playerInfo(code, i))).forEach((p, k) => { st.slots[k] = p ? p.idx : null; }); return; }
      for (const i of missing) {
        const free = st.slots.map((v, k) => (v == null ? k : -1)).filter((k) => k >= 0);
        if (!free.length) break;
        const pos = playerInfo(code, i).pos, k = free.find((k2) => slotRole(st.formation, k2) === pos);
        st.slots[k != null ? k : free[0]] = i;
      }
    };
    if (kind !== 'entry' && (st.slotForm !== st.formation || !st.slots || pref)) {
      st.slots = pref ? pref.slice(0, N_FIELD) : null; st.slotForm = st.formation; st.pick = null;
    }
    syncSlots();
    // 자리 k(또는 'gk')에 선수 i를 넣음. 원래 있던 선수는 교체로(친선은 자리 없으면 제외)
    const place = (i) => {
      const p = infos.find((x) => x.idx === i), k = st.pick; st.pick = null;
      const bench = (o, was) => {
        if (kind === 'tmatch' || was === 2 || cnt(2) < nSub) sel[o] = 2;
        else if (o === myLeg) { const out = infos.find((x) => sel[x.idx] === 2 && x.idx !== myLeg); if (out) delete sel[out.idx]; sel[o] = 2; } // 레전드는 빠지지 않고 교체로
        else delete sel[o];
      };
      if (k === 'gk') {
        if (!p.isGK) { this.toast('골키퍼 자리엔 골키퍼만 들어가요'); return; }
        const cur = infos.find((x) => x.isGK && sel[x.idx] === 1);
        if (cur && cur.idx === i) return;
        const was = sel[i] || 0; sel[i] = 1;
        if (cur) bench(cur.idx, was);
        return;
      }
      if (p.isGK) { this.toast('필드 자리엔 필드 선수만 들어가요'); return; }
      const o = st.slots[k], j = st.slots.indexOf(i);
      if (j >= 0) { st.slots[j] = o; st.slots[k] = i; return; }
      const was = sel[i] || 0; sel[i] = 1; st.slots[k] = i;
      if (o != null) bench(o, was);
    };
    const cnt = (v) => infos.filter((p) => sel[p.idx] === v).length;
    const cntF = (v, gk) => infos.filter((p) => sel[p.idx] === v && p.isGK === gk).length;
    const valid = () => (kind === 'entry' ? cnt(1) === N_ENTRY && cntF(1, true) >= 1 : cntF(1, true) === 1 && cntF(1, false) === N_FIELD && cnt(2) === nSub && st.slots.every((v) => v != null));
    const tog = (i) => {
      const p = infos.find((x) => x.idx === i);
      if (i === myLeg && kind !== 'tmatch') { // 레전드는 명단 고정: 선발 ↔ 교체만
        if (kind === 'entry') { this.toast('레전드는 엔트리에서 뺄 수 없어요'); return; }
        const cur = sel[i] || 0, canStart = p.isGK ? cntF(1, true) === 0 : cntF(1, false) < N_FIELD;
        if (cur === 1) { if (cnt(2) < nSub) sel[i] = 2; else this.toast(`교체 ${nSub}명이 찼어요 · 교체 선수를 먼저 빼세요`); }
        else if (canStart) sel[i] = 1; else this.toast('레전드는 명단에서 뺄 수 없어요 · 선발 선수를 먼저 교체로');
        return;
      }
      if (kind === 'entry') {
        if (sel[i]) delete sel[i];
        else if (cnt(1) < N_ENTRY) sel[i] = 1; else this.toast(`엔트리는 ${N_ENTRY}명까지예요`);
        return;
      }
      const canStart = p.isGK ? cntF(1, true) === 0 : cntF(1, false) < N_FIELD;
      const cur = sel[i] || 0;
      if (kind === 'tmatch') { // 엔트리 전원 출전 가능: 선발 ↔ 교체만
        if (cur === 1) sel[i] = 2;
        else if (canStart) sel[i] = 1;
        else this.toast(p.isGK ? '선발 골키퍼를 먼저 교체로 바꾸세요' : `선발 필드 ${N_FIELD}명이 찼어요 · 선발 선수를 먼저 교체로`);
        return;
      }
      const canSub = cnt(2) < nSub;
      if (cur === 0) { if (canStart) sel[i] = 1; else if (canSub) sel[i] = 2; else this.toast(`선발 ${1 + N_FIELD}명·교체 ${nSub}명이 다 찼어요`); }
      else if (cur === 1) { if (canSub) sel[i] = 2; else delete sel[i]; }
      else delete sel[i];
    };
    const draw = () => {
      let list = infos.slice();
      if (st.filter !== 'ALL') list = list.filter((p) => p.pos === st.filter);
      const showFit = kind !== 'entry'; // 대회 엔트리는 전술을 아직 안 골라서 적합도 대신 능력치만
      const keyStat = STYLES[st.style].key;
      const pf = (p) => playerFit(p, st.formation, st.style);
      if (!showFit && st.sort === 'fit') st.sort = 'ovr';
      list.sort((a, b) => (st.sort === 'pos' ? POS_RANK[a.pos] - POS_RANK[b.pos] : 0) || (st.sort === 'fit' ? (pf(b) || 0) - (pf(a) || 0) : 0) || b.ovr - a.ovr);
      const posCnt = (p) => infos.filter((x) => x.pos === p).length;
      const stLbl = (v) => (kind === 'entry' ? (v ? '선택' : '') : v === 1 ? '선발' : v === 2 ? '교체' : '');
      const row = (p) => {
        const v = sel[p.idx] || 0;
        const cls = v === 1 ? 's1' : v === 2 ? 's2' : '';
        const c = cond ? cond[p.idx] : null, f = showFit ? pf(p) : null;
        const keys = p.isGK ? ['rea', 'gpos', 'kick'] : showFit ? STYLE_STATS[st.style] : POS_STATS[p.pos];
        const stats = keys.map((k) => { const x = p.stats[k]; return `<span><i>${STAT_NAMES[k]}</i><b style="color:${x >= 85 ? '#C8F04A' : x >= 72 ? '#E6EDE9' : 'var(--mut)'}">${x}</b></span>`; }).join('');
        return `<div class="prow one ${cls}" data-a="tog" data-i="${p.idx}">
          <span class="chip st ${cls}">${stLbl(v)}</span>${posChip(p.pos)}<span class="nm">${nmH(p)}</span>${p.legend ? `<span class="lgt">레전드${kind !== 'tmatch' ? ' 고정' : ''}</span>` : ''}
          <span class="trs">${p.traits.map((t) => `<button class="trn" data-a="trait" data-t="${U.esc(t)}">${U.esc(t)}</button>`).join('')}</span>
          <span class="ks">${stats}</span>
          ${c != null ? `<span class="cd" style="color:${condColor(c)}">${c}%</span>` : ''}
          ${showFit ? `<span class="fi" style="color:${f == null ? 'var(--mut)' : f >= 80 ? '#C8F04A' : f >= 68 ? '#9BD06A' : 'var(--mut2)'}">${f == null ? '-' : f}</span>` : ''}
          <span class="ov">${p.ovr}</span><button class="ib" data-a="info" data-i="${p.idx}" aria-label="상세">i</button></div>`;
      };
      // 선발 · 교체 · 나머지 묶음으로 나눠 보여줌
      const groups = kind === 'entry' ? [['엔트리', 1], ['나머지', 0]] : kind === 'tmatch' ? [['선발', 1], ['교체', 2]] : [['선발', 1], ['교체', 2], ['나머지', 0]];
      const rows = groups.map(([g, val]) => {
        const arr = list.filter((p) => (sel[p.idx] || 0) === val);
        return arr.length ? `<div class="pgrp">${g} ${arr.length}</div>` + arr.map(row).join('') : '';
      }).join('');
      const mini = (arr) => arr.map((p) => `<div>${posChip(p.pos)}<b>${nmH(p)}</b>${cond ? `<span style="font-size:9px;color:${condColor(cond[p.idx])}">${cond[p.idx]}%</span>` : ''}<span style="font-weight:900">${p.ovr}</span></div>`).join('');
      const miniS = (arr) => arr.map((p) => `<div>${posChip(p.pos)}<b>${nmH(p)}</b><span style="font-weight:900;color:${cond ? condColor(cond[p.idx]) : 'inherit'}">${p.ovr}</span></div>`).join('');
      const S = infos.filter((p) => sel[p.idx] === 1).sort((a, b) => POS_RANK[a.pos] - POS_RANK[b.pos] || b.ovr - a.ovr);
      const B = infos.filter((p) => sel[p.idx] === 2).sort((a, b) => POS_RANK[a.pos] - POS_RANK[b.pos] || b.ovr - a.ovr);
      const gkS = S.find((p) => p.isGK);
      const slotted = kind !== 'entry' && st.slots.every((v) => v != null) && !!gkS;
      const fitIds = kind === 'entry' ? autoLineup(code, S.map((p) => p.idx), st.formation, null, 0, st.style).starters : slotted ? [gkS.idx].concat(st.slots) : S.map((p) => p.idx);
      const fit = S.length ? teamFit(code, fitIds, st.formation, st.style, slotted) : 0;
      const tacLine = `<div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:9px;background:var(--card2)">
          <div style="flex:1;min-width:0"><div style="font-size:9.5px;color:var(--mut)">${st.formation} ${FORMATIONS[st.formation].label} · ${st.style}</div><div style="font-size:10px;color:var(--mut2)">${kind === 'entry' ? '엔트리 최적 5명' : '선발 5명'} 전술 적합도</div></div>
          <b class="disp" style="font-size:21.5px;color:var(--acc);line-height:1">${fit}%</b></div>`;
      let side;
      if (kind === 'entry') {
        const comp = ['GK', 'DF', 'MF', 'FW'].map((ps) => ps + ' ' + S.filter((p) => p.pos === ps).length).join(' · ');
        const half = Math.ceil(S.length / 2);
        side = `<div style="display:flex;align-items:baseline;gap:6px"><span class="lbl">엔트리</span><b class="disp" style="font-size:18px;color:${S.length === N_ENTRY ? 'var(--acc)' : 'var(--tx)'}">${S.length}</b><span style="color:var(--mut)">/${N_ENTRY}</span><span style="margin-left:auto;font-size:9.5px;color:var(--mut2)">${comp}</span></div>
          <div style="display:flex;gap:8px"><div class="mlist" style="flex:1;min-width:0">${mini(S.slice(0, half))}</div><div class="mlist" style="flex:1;min-width:0">${mini(S.slice(half))}</div></div>
          <div style="font-size:9.5px;color:var(--mut);line-height:1.45">경기마다 ${N_ENTRY}명 전원 출전 가능 · 전술은 경기 전에</div>`;
      } else {
        // 미니 경기장: 포메이션 자리마다 선수 배치 (공격 방향 →)
        const FS = FORMATIONS[st.formation].slots;
        const chips = FS.map((f, k) => {
          const i = st.slots[k], p = i != null ? playerInfo(code, i) : null, role = slotRole(st.formation, k);
          const xf = (f[0] + f[1]) / 2, x = U.clamp(36 + (xf - 0.28) / 0.4 * 176, 36, 208), y = 10 + f[2] * 80;
          const cls = ['pchip', st.pick === k ? 'on' : '', !p ? 'empty' : p.pos !== role ? 'mis' : ''].join(' ');
          return `<button class="${cls}" data-a="slot" data-k="${k}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}%"><i>${role}</i>${p ? nmH(p) : '비어 있음'}</button>`;
        }).join('');
        const gkCls = ['pchip', 'gk', st.pick === 'gk' ? 'on' : ''].join(' ');
        side = `${tacLine}<div style="display:flex;gap:12px;font-size:11px"><span>선발 <b style="color:var(--acc)">${S.length}</b>/${1 + N_FIELD}</span><span>교체 <b style="color:#7FD3FF">${B.length}</b>/${nSub}</span><span style="margin-left:auto;font-size:9.5px;color:var(--mut)">공격 방향 →</span></div>
          <div class="mpitch">${chips}</div>
          <div style="display:flex;align-items:center;gap:6px"><button class="${gkCls}" data-a="slot" data-k="gk"><i>GK</i>${gkS ? nmH(gkS) : '비어 있음'}</button>
            <span style="font-size:9px;color:var(--mut);line-height:1.3">${st.pick != null ? '<b style="color:var(--acc)">넣을 선수를 목록에서 탭</b>' : '자리 탭 → 선수 탭 · 자리끼리 = 맞바꿈<br>주황 테두리 = 포지션 다름'}</span></div>
          <div style="font-size:9.5px;color:var(--mut2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">교체: ${B.map((p) => nmH(p)).join(' · ') || '-'}</div>
          <div style="font-size:9px;color:var(--mut)">${kind === 'tmatch' ? '못 뛴 선수 컨디션 +15' : ''}</div>`;
      }
      const title = kind === 'entry' ? '대회 엔트리' : kind === 'tmatch' ? `${ROUND_NAMES[tr.round]} 출전 명단` : '선수 선택';
      const legS = myLeg != null && kind !== 'tmatch' ? ` · 레전드 ${playerInfo(code, myLeg).name} 고정` : '';
      const subT = (kind === 'entry' ? `월드컵 26명 중 ${N_ENTRY}명` : kind === 'tmatch' ? `엔트리 ${N_ENTRY}명 · 선발 5 + 교체 ${nSub}` : `26명 중 ${1 + N_FIELD + nSub}명 (선발 5 + 교체 ${nSub})`) + legS;
      const steps = kind === 'entry' ? ['국가', '엔트리', '대진'] : kind === 'friendly' ? ['국가', '상대', '전술', '선수'] : null;
      const nextLbl = kind === 'entry' ? '대회 시작 →' : '경기 시작';
      this.set(`<div class="scr">
        <div class="hdr"><button class="back" data-a="back" aria-label="뒤로">${IC.back}</button><h2>${title}</h2><span style="font-size:11px;color:var(--mut)">${subT}</span>
        ${steps ? `<div class="steps">${steps.map((s, i) => `<span class="${i === (kind === 'entry' ? 1 : 3) ? 'on' : ''}">${i + 1} ${s}</span>`).join('')}</div>` : ''}</div>
        <div style="flex:1;display:flex;gap:12px;min-height:0">
          <div style="flex:1;display:flex;flex-direction:column;gap:6px;min-width:0">
            <div class="tabs">${['ALL', 'GK', 'DF', 'MF', 'FW'].map((f) => `<button data-a="flt" data-v="${f}" class="${st.filter === f ? 'on' : ''}">${f === 'ALL' ? '전체' : f} ${f === 'ALL' ? infos.length : posCnt(f)}</button>`).join('')}
              <button data-a="srt" style="margin-left:auto">${st.sort === 'pos' ? '포지션순' : st.sort === 'fit' ? '적합도순' : '종합순'} ⇅</button></div>
            <div class="scroll" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:1px;padding-right:4px">${rows}</div>
            <div style="font-size:9px;color:var(--mut)">탭: ${kind === 'entry' ? '선택 ↔ 해제' : kind === 'tmatch' ? '선발 ↔ 교체' : '선발 → 교체 → 해제'} · 노란 특성 탭 = 설명 · 능력치 = ${showFit ? st.style : '포지션'} 핵심${showFit ? ' · 초록 = 적합도' : ''} · 오른쪽 = 종합</div>
          </div>
          <div class="card side" style="width:268px;gap:6px;padding:10px 12px">${side}
            <div style="display:flex;gap:6px;margin-top:auto"><button class="btn sm" data-a="auto" style="flex:1">${kind === 'tmatch' ? '추천 명단' : '자동 선발'}</button><button class="btn pri sm" data-a="next" style="flex:1.4" ${valid() ? '' : 'disabled'}>${nextLbl}</button></div>
          </div>
        </div></div>`, {
        back: () => (kind === 'entry' ? this.nation('my') : this.tactic(kind)),
        tog: (d) => { const sc = $('.scroll', this.ui).scrollTop; if (st.pick != null && kind !== 'entry') place(+d.i); else tog(+d.i); syncSlots(); draw(); $('.scroll', this.ui).scrollTop = sc; },
        slot: (d) => {
          const k = d.k === 'gk' ? 'gk' : +d.k;
          if (st.pick === k) st.pick = null;
          else if (st.pick != null && st.pick !== 'gk' && k !== 'gk') { const a = st.slots[st.pick]; st.slots[st.pick] = st.slots[k]; st.slots[k] = a; st.pick = null; }
          else st.pick = k;
          draw();
        },
        info: (d) => this.pinfo(code, +d.i, cond),
        trait: (d, el) => this.popTip(el, d.t, TRAITS[d.t] || ''),
        flt: (d) => { st.filter = d.v; draw(); },
        srt: () => { st.sort = st.sort === 'ovr' ? (kind === 'entry' ? 'pos' : 'fit') : st.sort === 'fit' ? 'pos' : 'ovr'; draw(); },
        auto: () => {
          autoPick(); st.selKey = key; st.slots = null; st.pick = null; syncSlots(); draw();
          if (kind === 'tmatch') { // 컨디션 낮아 쉬게 한 선수 알려줌
            const rest = infos.filter((p) => !p.isGK && sel[p.idx] === 2 && cond[p.idx] < 80).map((p) => `${p.name} ${cond[p.idx]}%`);
            this.toast(rest.length ? `추천: 컨디션 낮은 ${rest.slice(0, 3).join(' · ')} 휴식` : '추천: 전술 적합도·컨디션 기준 선발', 2200);
          }
        },
        next: () => {
          if (!valid()) return;
          const tactic = { formation: st.formation, style: st.style, passLen: st.passLen, shotFreq: st.shotFreq, spW: st.spW, spD: st.spD };
          if (kind === 'entry') {
            const ts = TEAM_STYLE[code] || '점유형';
            Object.assign(tactic, { style: ts, formation: STYLE_FORM[ts][0], passLen: 'mid', shotFreq: 'mid', spW: 'mid', spD: 'mid' });
            const entry = infos.filter((p) => sel[p.idx] === 1).map((p) => p.idx);
            this.tour = Tour.create({ league: st.league || 'nation', mode: st.mode, type: st.tourType, level: st.level, team: code, entry, tactic, legend: myLeg != null, leg: myLeg });
            U.store.set('tour_' + st.mode + this.lgSuf(), this.tour);
            st.sel = null;
            this.bracket();
            return;
          }
          this.tryFull();
          // 선발 = [골키퍼, 자리0, 자리1, 자리2, 자리3] 순서 그대로 경기에 반영
          const starters = [gkS.idx].concat(st.slots), subs = B.map((p) => p.idx);
          if (kind === 'tmatch') {
            const opp = Tour.opp(tr), lvl = Tour.level(tr);
            tr.lineup = { starters, subs, formation: st.formation, slotted: true }; tr.tactic = tactic;
            U.store.set('tour_' + tr.mode + this.lgSuf(tr.league), tr);
            this.startMatch(Object.assign({ mode: tr.mode, level: lvl, team: tr.team, opp, starters, subs, cond: tr.cond, tour: true, oppTac: tr.tac[opp], slotted: true, oppLeg: tr.legend && tr.leg ? tr.leg[opp] : null }, tactic));
          } else {
            const oppLeg = st.legend ? aiLegend(st.opp) : null;
            U.store.set('last' + this.lgSuf(), Object.assign({ team: code, opp: st.opp, level: st.level, starters, subs, slotted: true, leg: myLeg, oppLeg }, tactic));
            this.startMatch(Object.assign({ mode: st.mode, level: st.level, team: code, opp: st.opp, starters, subs, slotted: true, oppLeg, legend: myLeg != null }, tactic));
          }
        },
      });
    };
    draw();
  },
  pinfo(code, idx, cond) {
    const p = playerInfo(code, idx);
    const keys = p.isGK ? ['rea', 'gpos', 'kick'] : ['spd', 'drb', 'pas', 'sho', 'def', 'sta'];
    const wf = p.foot === 'B' ? '' : ` · 약발 <span style="color:var(--gold);letter-spacing:1px">${'★'.repeat(p.wf)}${'☆'.repeat(5 - p.wf)}</span>`;
    const d = document.createElement('div'); d.className = 'dim'; d.style.zIndex = 30;
    d.innerHTML = `<div class="modal">
      <div style="display:flex;align-items:center;gap:10px">${posChip(p.pos)}<div style="flex:1"><div class="disp" style="font-size:21.5px;line-height:1.1">${nmH(p)}</div><div style="font-size:11px;color:var(--mut2)">${footLabel(p)}${wf}${cond ? ` · 컨디션 <b style="color:${condColor(cond[idx])}">${cond[idx]}%</b>` : ''}</div></div>
      <div style="text-align:center"><div class="lbl">종합</div><div class="disp" style="font-size:27px;color:var(--acc);line-height:1">${p.ovr}</div></div></div>
      <div class="sgrid">${keys.map((k) => `<div><span>${STAT_NAMES[k]}</span><div class="statbar"><i style="width:${p.stats[k]}%;background:${p.stats[k] >= 80 ? '#C8F04A' : p.stats[k] >= 65 ? '#9BD06A' : '#6E8A7C'}"></i></div><b>${p.stats[k]}</b></div>`).join('')}</div>
      <div class="scroll" style="display:flex;flex-direction:column;gap:6px;max-height:120px">${p.traits.map((t) => `<div class="trait"><b>${U.esc(t)}</b>${U.esc(TRAITS[t] || '')}</div>`).join('') || '<div style="font-size:11px;color:var(--mut)">특성 없음</div>'}</div>
      <div style="display:flex;align-items:center;gap:8px"><span style="flex:1;font-size:9px;color:var(--mut)">능력치·특성은 자체 추정치${p.footUnsure ? ' · 주발 정보는 확실하지 않음' : ''}</span><button class="btn sm" data-a="pi.close">닫기</button></div></div>`;
    this.stage.appendChild(d);
    this.A['pi.close'] = () => d.remove();
  },

  // ───── 전술 (선수 고르기 전에 먼저) ─────
  tactic(kind) {
    const st = this.st, tr = this.tour;
    const code = kind === 'tmatch' ? tr.team : st.team;
    if (kind === 'tmatch') { st.formation = st.formation && st.tacKey === tr.started ? st.formation : tr.tactic.formation; st.style = st.style && st.tacKey === tr.started ? st.style : tr.tactic.style; st.tacKey = tr.started; }
    else if (kind === 'friendly' && !st.tacSet) { const last = this.getLast(); if (last && last.team === code) { st.formation = last.formation; st.style = last.style; } st.tacSet = true; }
    if (!FORMATIONS[st.formation]) st.formation = '2-2';
    if (!STYLES[st.style]) st.style = '점유형';
    const pool = kind === 'tmatch' ? tr.entry.slice() : teamPool(code, this.myLeg(code));
    const cond = kind === 'tmatch' ? tr.cond : null;
    // 아직 선수를 안 골랐으니 '이 전술로 자동 선발하면' 기준 적합도
    const fitOf = (f, s) => teamFit(code, autoLineup(code, pool, f, cond, 0, s).starters, f, s);
    const opp = kind === 'tmatch' ? Tour.opp(tr) : kind === 'friendly' ? st.opp : null;
    const lvl = kind === 'tmatch' ? Tour.level(tr) : st.level;
    const steps = kind === 'entry' ? ['국가', '전술', '엔트리', '대진'] : kind === 'friendly' ? ['국가', '상대', '전술', '선수'] : null;
    const mgrMode = kind === 'tmatch' ? tr.mode === 'manager' : st.mode === 'manager';
    if (kind === 'tmatch' && st.tacKey2 !== tr.started) { st.passLen = tr.tactic.passLen; st.shotFreq = tr.tactic.shotFreq; st.spW = tr.tactic.spW; st.spD = tr.tactic.spD; st.tacKey2 = tr.started; }
    else if (kind === 'friendly' && !st.planSet) { const last = this.getLast(); if (last && last.team === code) { st.passLen = last.passLen; st.shotFreq = last.shotFreq; st.spW = last.spW; st.spD = last.spD; } st.planSet = true; }
    if (!SPACE_W[st.spW]) st.spW = 'mid';
    if (!SPACE_D[st.spD]) st.spD = 'mid';
    if (!PASS_LEN[st.passLen]) st.passLen = 'mid';
    if (!SHOT_FREQ[st.shotFreq]) st.shotFreq = 'mid';
    const draw = () => {
      const fit = fitOf(st.formation, st.style);
      const S = STYLES[st.style], need = formCounts(st.formation);
      const best = Object.keys(STYLES).map((s) => [s, fitOf(st.formation, s)]).sort((a, b) => b[1] - a[1])[0];
      const vs = opp ? `<div style="padding:7px 8px;border-radius:9px;background:var(--card2);display:flex;align-items:center;gap:8px">${flag(code, 26, 20)}<b style="font-size:11px">vs</b>${flag(opp, 26, 20)}<div style="font-size:10.5px"><b>${TEAMS[opp].name}</b><br><span style="color:var(--mut)">난이도 ${lvl} ${LV_NAME[lvl]}${kind === 'tmatch' ? ' · ' + ROUND_NAMES[tr.round] : ''}</span></div></div>`
        : `<div style="padding:7px 8px;border-radius:9px;background:var(--card2);display:flex;align-items:center;gap:8px">${flag(code, 26, 20)}<div style="font-size:10.5px"><b>${TEAMS[code].name}</b> · 토너먼트<br><span style="color:var(--mut)">난이도 ${lvl} ${LV_NAME[lvl]} · ${st.tourType === 'challenge' ? '도전' : '일반'}</span></div></div>`;
      const nextLbl = kind === 'entry' ? '엔트리 고르기' : kind === 'tmatch' ? '출전 명단' : '선수 고르기';
      this.set(`<div class="scr">
        <div class="hdr"><button class="back" data-a="back" aria-label="뒤로">${IC.back}</button><h2>전술</h2>
        ${steps ? `<div class="steps">${steps.map((s, i) => `<span class="${i === (kind === 'entry' ? 1 : 2) ? 'on' : ''}">${i + 1} ${s}</span>`).join('')}</div>` : ''}</div>
        <div style="flex:1;display:flex;gap:12px;min-height:0">
          <div style="flex:1;display:flex;flex-direction:column;gap:6px;min-width:0">
            <div class="lbl">포메이션 · 골키퍼 + 필드 4명</div>
            <div class="forms f5">${Object.keys(FORMATIONS).map((f) => `<button class="form ${st.formation === f ? 'on' : ''}" data-a="form" data-v="${f}">${formSvg(f, st.formation === f ? [st.spW, st.spD] : null)}<b>${f}</b><span>${FORMATIONS[f].label}</span></button>`).join('')}</div>
            <div class="plans">${spaceSeg('space', st.spW, st.spD)}</div>
            <div class="lbl">팀 스타일</div>
            <div class="styles s2">${Object.keys(STYLES).map((s) => `<button class="sty ${st.style === s ? 'on' : ''}" data-a="sty" data-v="${s}"><b>${s}</b><span>${STYLE_KEY_TXT[STYLES[s].key]}</span></button>`).join('')}</div>
            <div style="font-size:10.5px;color:var(--mut2);line-height:1.45"><b style="color:var(--tx)">${st.style}</b> · ${S.desc}</div>
          </div>
          <div class="card side" style="width:236px;gap:7px">
            <div class="lbl">전술 적합도 <span style="text-transform:none;letter-spacing:0;font-weight:500">(자동 선발 기준)</span></div>
            <div class="disp fit">${fit}%</div>
            <div style="font-size:10px;color:var(--mut2);line-height:1.5">${STYLE_KEY_TXT[S.key]} 좋은 선수가 많을수록 유리<br>${st.formation}: DF ${need.DF}${need.MF ? ' · MF ' + need.MF : ''} · FW ${need.FW} <span style="color:var(--mut)">(빈자리는 MF가 메움)</span>${best[0] !== st.style ? `<br>이 포메이션엔 <b style="color:var(--acc)">${best[0]}</b> ${best[1]}%가 가장 잘 맞음` : ''}</div>
            ${vs}
            ${mgrMode ? `<div class="lbl">세부 지시</div>${planSeg('plan', st.passLen, st.shotFreq)}` : ''}
            <button class="btn pri" data-a="next" style="margin-top:auto;height:44px">${nextLbl} →</button>
          </div>
        </div></div>`, {
        back: () => (kind === 'tmatch' ? this.bracket() : kind === 'entry' ? this.nation('my') : this.nation('opp')),
        form: (d) => { st.formation = d.v; draw(); },
        sty: (d) => { st.style = d.v; draw(); },
        plan: (d) => { st[d.k] = d.v; draw(); },
        space: (d) => { st[d.k] = d.v; draw(); },
        next: () => this.squad(kind),
      });
    };
    draw();
  },
  getLast() {
    const l = U.store.get('last' + this.lgSuf(), null);
    if (!l || !TEAMS[l.team] || !TEAMS[l.opp] || !!TEAMS[l.team].club !== this.isClub() || !!TEAMS[l.opp].club !== this.isClub() || !FORMATIONS[l.formation] || !STYLES[l.style] || !l.starters || l.starters.length !== 1 + N_FIELD || (l.subs || []).length > N_SUB_FRIENDLY) return null;
    return l;
  },

  // ───── 경기 ─────
  popFx(text, e, now, mine) {
    this.popT = this.popT || {};
    const grp = text === '킬패스!' ? 'kp' : 'def', gap = grp === 'def' ? 2500 : 1500;
    if (now - (this.popT[grp] || -9e9) < gap) return;
    this.popT[grp] = now;
    this.ren.addFx({ kind: 'text', text, x: e.x, y: e.y, color: e.team === 0 ? (mine || '#C8F04A') : '#C9D6CF', dur: 700 }, now);
  },
  startMatch(c) {
    this.prac = null; this.rep = null;
    c.league = TEAMS[c.team].club ? 'club' : 'nation'; // 기록을 국가대항전/클럽 대항전으로 나눠 저장
    const my = TEAMS[c.team], op = TEAMS[c.opp];
    const ot = c.oppTac || aiTactic(c.opp);
    const ol = c.tour && this.tour ? Tour.aiSquad(this.tour, c.opp) : legStart(c.opp, autoLineup(c.opp, teamPool(c.opp, c.oppLeg), ot.formation, null, N_SUB_FRIENDLY, ot.style), c.oppLeg);
    const oCond = c.tour && this.tour ? Object.assign({}, Tour.oppCond(this.tour, c.opp)) : {}; // 토너먼트: 상대도 지난 경기 체력 그대로
    let myKit = my.kit, opKit = op.kit;
    if (U.colorDist(myKit, opKit) < 120) opKit = op.alt;
    if (U.colorDist(myKit, opKit) < 120) myKit = my.alt;
    const myGk = gkColor(my.gk, myKit, opKit), opGk = gkColor(op.gk, myKit, opKit);
    this.mc = c;
    this.set('', {});
    this.ui.style.display = 'none';
    this.match = new Match({
      mode: c.mode, level: c.level, practice: !!c.practice, teams: [
        { code: c.team, lineup: c.starters, bench: c.subs, kit: myKit, gkKit: myGk, formation: c.formation, style: c.style, cond: c.cond ? Object.assign({}, c.cond) : {}, slotted: !!c.slotted, passLen: c.passLen, shotFreq: c.shotFreq, spW: c.spW, spD: c.spD },
        { code: c.opp, lineup: ol.starters, bench: ol.subs, passLen: (STYLE_PLAN[ot.style] || [])[0], shotFreq: (STYLE_PLAN[ot.style] || [])[1], kit: opKit, gkKit: U.colorDist(opGk, myGk) < 60 ? gkColor('#8E44AD', myKit, opKit) : opGk, formation: ot.formation, style: ot.style, cond: oCond },
      ],
    });
    this.used = c.starters.concat(c.subs);
    this.mStart = performance.now(); this.ptab = 'sub';
    this.scene = 'match'; this.speed = 1; fit();
    this.cv.style.display = 'block';
    this.buildHud();
    SFX.init(); SFX.play('whistle');
  },
  buildHud() {
    const m = this.match, mgr = m.auto, T0 = m.teams[0], T1 = m.teams[1];
    const fold = mgr && this.mgrFold; // 감독 패널 접으면 경기장을 직접 플레이처럼 크게
    this.ren.setView(mgr && !fold ? 12.4 : 15, mgr && !fold ? 22 : 92, mgr && !fold ? 80 : 54);
    const spd = `<div class="seg" style="width:92px;flex:none"><button data-a="m.spd" data-v="1" class="${this.speed === 1 ? 'on' : ''}">1x</button><button data-a="m.spd" data-v="2" class="${this.speed === 2 ? 'on' : ''}">2x</button></div>`;
    let h = `<div class="topbar">
      <button class="hb" data-a="m.panel">${IC.clip}전술·교체</button>
      <div class="score">${flag(T0.code, 24, 18)}<span>${T0.name}</span><span class="sc disp" id="h-sc">0 : 0</span><span>${T1.name}</span>${flag(T1.code, 24, 18)}<span class="tm" id="h-tm"></span><span class="fl" id="h-fl" title="팀 파울 (6번째부터 제2 페널티킥)"></span></div>
      ${mgr ? spd : ''}
      <button class="hb" data-a="m.auto" aria-pressed="${m.auto}" title="끄면 직접 플레이, 켜면 감독 모드(자동)">감독 모드 <span class="tog ${m.auto ? 'on' : ''}"><i></i></span></button>
    </div>`;
    if (fold) h += '<button class="mgrtab" data-a="m.fold">감독 패널</button>';
    else if (mgr) {
      h += `<div class="mgr">
        <button class="fold" data-a="m.fold">접기 ›</button>
        <div class="lbl">팀 지시 · 재사용 15초</div>
        <div class="orders">${Object.keys(ORDERS).map((k) => `<button data-a="m.ord" data-v="${k}" id="o-${k}">${ORDERS[k]}<i></i></button>`).join('')}</div>
        <div style="display:flex;align-items:center;gap:6px"><div style="flex:1;min-width:0;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" id="m-tac"></div><button class="btn sm" data-a="m.panel" style="height:26px">전술 변경</button></div>
        <div id="m-plan">${planSeg('m.plan', T0.passLen, T0.shotFreq)}</div>
        <div class="lbl">경기 체력 · 탭하면 교체</div>
        <div id="m-st" style="display:flex;flex-direction:column;gap:2px"></div>
        <div id="m-sub" style="font-size:10px;color:var(--mut2);margin-top:auto;line-height:1.4"></div>
      </div>`;
    } else {
      if (coarse()) {
        h += `<div class="ctl" id="ctl"><div class="jzone" id="jz"></div><div class="joy" id="joy" style="left:80px;top:270px"><i></i></div>
          <button class="abtn run" id="b-run">달리기</button><button class="abtn pass" id="b-pass">패스</button><button class="abtn shoot" id="b-shoot">슛</button></div>`;
      } else if (performance.now() - (this.mStart || 0) < 30000) {
        // 조작법 안내는 경기 시작 후 30초만
        h += '<div class="keys"><b>방향키</b> 이동 · <b>S</b> 패스/전환 · <b>D</b> 슛/태클 · <b>E</b> 달리기 · <b>Esc</b> 일시정지</div>';
        clearTimeout(this.keysTm);
        this.keysTm = setTimeout(() => { const k = $('.keys', this.hud); if (k && this.scene === 'match') { k.classList.add('fade'); setTimeout(() => k.remove(), 700); } }, 30000 - (performance.now() - (this.mStart || 0)));
      }
      h += `<div class="stam" id="h-stam" style="${coarse() ? '' : 'left:auto;right:12px;transform:none'}">경기 체력 <span class="bar"><i></i></span><span id="h-stv"></span></div>`;
    }
    h += '<div class="cast" id="cast"></div>';
    this.hud.innerHTML = h;
    if (this.prac) { this.pracDraw(); }
    Object.assign(this.A, {
      'm.panel': () => this.openPanel('pause'),
      'm.auto': () => { m.setAuto(!m.auto); this.speed = 1; Input.reset(); this.buildHud(); this.toast(m.auto ? '감독 모드 · 팀 지시와 전술로 운영' : '직접 플레이 · 공 가까운 선수를 조작', 1400); },
      'm.spd': (d) => { this.speed = +d.v; this.hud.querySelectorAll('[data-a="m.spd"]').forEach((b) => b.classList.toggle('on', +b.dataset.v === this.speed)); },
      'm.ord': (d) => { if (m.issueOrder(m.teams[0], d.v)) this.toast(ORDERS[d.v] + ' 지시', 1200); else this.toast('재사용 대기 중', 1000); },
      'm.sub': () => { this.ptab = 'sub'; this.openPanel('pause'); },
      'm.fold': () => { this.mgrFold = !this.mgrFold; this.buildHud(); },
      'm.plan': (d) => { m.setPlan(0, d.k, d.v); const el = $('#m-plan', this.hud); if (el) el.innerHTML = planSeg('m.plan', m.teams[0].passLen, m.teams[0].shotFreq); },
    });
    if (!mgr && coarse()) Input.bindTouch(this.hud);
    this.hudT = 0; this.updHud();
  },
  updHud() {
    const m = this.match; if (!m) return;
    if (this.prac) this.pracTick();
    const sc = $('#h-sc', this.hud); if (sc) sc.textContent = m.score[0] + ' : ' + m.score[1];
    const tm = $('#h-tm', this.hud); if (tm) tm.textContent = m.timeLabel();
    const t0 = m.teams[0];
    const fl = $('#h-fl', this.hud);
    if (fl) { const f0 = t0.fouls || 0, f1 = m.teams[1].fouls || 0; fl.innerHTML = `파울 <b style="color:${f0 >= 5 ? '#FF6B6B' : 'inherit'}">${f0}</b>·<b style="color:${f1 >= 5 ? '#FF6B6B' : 'inherit'}">${f1}</b>`; }
    if (!m.auto) {
      const c = m.ctrl;
      if (c) {
        const bar = $('#h-stam .bar i', this.hud), v = Math.round(c.stam);
        if (bar) { bar.style.width = v + '%'; bar.style.background = stamColor(v); }
        const sv = $('#h-stv', this.hud); if (sv) sv.textContent = v + '%';
      }
      const b = m.ball, att = (b.owner && b.owner.t === t0) || (!b.owner && b.target && b.target.t === t0) || !b.owner;
      const gk = c && c.isGK && b.owner === c;
      const bp = $('#b-pass', this.hud), bs = $('#b-shoot', this.hud);
      if (bp) bp.textContent = gk ? '짧게' : att ? '패스' : '전환';
      if (bs) bs.textContent = gk ? '길게' : att ? '슛' : '태클';
    } else {
      for (const k of Object.keys(ORDERS)) {
        const el = $('#o-' + k, this.hud); if (!el) continue;
        el.classList.toggle('on', t0.order === k);
        el.disabled = t0.orderCd > 0 && t0.order !== k;
        const bar = el.querySelector('i'); if (bar) bar.style.width = (t0.order === k ? t0.orderT / 12 * 100 : 0) + '%';
      }
      const tac = $('#m-tac', this.hud); if (tac) tac.textContent = t0.formation + ' · ' + t0.style;
      this.hud.querySelectorAll('[data-a="m.plan"]').forEach((el) => el.classList.toggle('on', t0[el.dataset.k] === el.dataset.v));
      const ms = $('#m-st', this.hud);
      if (ms) {
        ms.innerHTML = t0.players.slice().sort((a, b) => POS_RANK[a.info.pos] - POS_RANK[b.info.pos]).map((p) => {
          const v = Math.round(p.stam);
          return `<div class="srow" data-a="m.sub">${posChip(p.info.pos)}<b>${nmH(p)}</b><span class="bar"><i style="width:${v}%;background:${stamColor(v)}"></i></span><span class="pc">${v}%</span></div>`;
        }).join('');
      }
      const ss = $('#m-sub', this.hud);
      if (ss) ss.innerHTML = (t0.subs.length ? `<b style="color:var(--acc)">교체 예약 ${t0.subs.length}건</b> · 다음 경기 중단 때 적용<br>` : '') + '체력 50% 아래면 속도·정확도 -10%';
    }
  },
  handleEvents(now) {
    const m = this.match;
    const evs = m.ev.splice(0), oppSubs = [];
    for (const e of evs) {
      if (e.type === 'sfx') { if (e.name !== 'goal') SFX.play(e.name, e.v); }
      else if (e.type === 'goal') this.onGoal(e.g);
      else if (e.type === 'half') { this.updHud(); setTimeout(() => this.openPanel('half'), 600); }
      else if (e.type === 'end') { this.updHud(); m.paused = true; setTimeout(() => this.endMatch(), 900); }
      else if (e.type === 'save') { const g = m.gk(m.teams[e.team]); if (g) { this.ren.addFx({ kind: 'text', text: '선방!', x: g.x, y: g.y, color: e.team === 0 ? '#C8F04A' : '#FF9F43' }, now); this.cast(`${g.name} 선방!`); } }
      else if (e.type === 'post') { this.ren.addFx({ kind: 'text', text: '골대!', x: m.ball.x, y: m.ball.y, color: '#F5C542' }, now); this.cast('골대 맞고 나옵니다!'); }
      else if (e.type === 'tackle' && e.ok) { this.ren.addFx({ kind: 'burst', x: e.x, y: e.y, dur: 350, color: e.team === 0 ? '#C8F04A' : '#FF9F43' }, now); this.popFx('태클!', e, now); if (e.name) this.cast(`${e.name}, 공 뺏었습니다`); if (e.team === 0) this.vib(25); }
      else if (e.type === 'shot') {
        const where = e.ot ? '원터치 슛' : e.one ? '1:1 슛' : e.d >= 10 ? '중거리 슛' : e.d < 6 ? '골문 앞 슛' : '슛';
        const foot = e.foot === 'B' ? '' : (e.foot === 'L') !== !!e.weak ? '왼발 ' : '오른발 ';
        this.cast(`${e.name}, ${foot}${where}!`); if (e.team === 0) this.vib(12);
      }
      else if (e.type === 'defl') { this.ren.addFx({ kind: 'text', text: '굴절!', x: e.x, y: e.y, color: '#F5C542', dur: 700 }, now); this.cast('수비 맞고 굴절!'); }
      else if (e.type === 'sub' && e.team === 0) this.toast(`교체: ${e.out} → ${e.in}`, 1400);
      else if (e.type === 'sub') oppSubs.push(`${e.out} → ${e.in}`);
      else if (e.type === 'chip') { this.ren.addFx({ kind: 'text', text: '칩슛!', x: e.x, y: e.y, color: '#F5C542', dur: 900 }, now); if (e.name) this.cast(`${e.name}, 키퍼 키 넘기는 칩슛!`); }
      else if (e.type === 'oneshot') this.ren.addFx({ kind: 'text', text: '1:1', x: e.x, y: e.y, color: '#F5C542', dur: 700 }, now);
      else if (e.type === 'onetouch') this.ren.addFx({ kind: 'text', text: '원터치!', x: e.x, y: e.y, color: '#C8F04A', dur: 600 }, now);
      else if (e.type === 'intercept') this.popFx('가로채기!', e, now);
      else if (e.type === 'killpass') { this.popFx('킬패스!', e, now, '#F5C542'); if (e.name && e.team === 0) this.cast(`${e.name}의 킬패스!`); }
      else if (e.type === 'foul') {
        const T = m.teams[e.team];
        this.ren.addFx({ kind: 'text', text: '반칙', x: e.x, y: e.y, color: '#FF6B6B', dur: 900 }, now);
        // 알림은 중요한 것만: 페널티킥, 팀 파울 5개 경고
        const pen = e.pen === 'pk' ? '페널티킥!' : e.pen === 'pk2' ? '제2 페널티킥 (10m)!' : e.n === 5 ? `${T.name} 팀 파울 5 · 다음부터 제2 PK` : '';
        const kick = e.pen && e.team === 1 && !m.auto ? ' · D(슛)로 차기' : '';
        if (pen) this.toast(pen + kick, e.pen ? 2200 : 1500);
        this.updHud();
      } else if (e.type === 'gkdrop') this.toast('4초 지나 골키퍼가 공을 내려놨어요', 1400);
    }
    if (oppSubs.length) this.toast(`상대 교체 · ${oppSubs.join(', ')}`, 1800, 'opp');
  },
  onGoal(g) {
    const m = this.match;
    this.updHud();
    const mine = g.team === 0;
    const T = m.teams[g.team];
    let dur;
    if (!mine || g.own) dur = 1.5;
    else dur = { normal: 2.5, equal: 3, comeback: 3.5, theater: 4, hat: 4 }[g.kind] || 2.5;
    if (mine && Math.abs(g.score[0] - g.score[1]) >= 4) dur = 1.5;
    if (m.mode === 'manager' && g.kind === 'normal') dur = Math.min(dur, 1.6);
    SFX.play(mine ? 'goal' : 'groan');
    this.vib(mine && !g.own ? [70, 40, 70] : 160);
    const tagTxt = { equal: '동점골', comeback: '역전골', theater: '극장골', hat: '해트트릭' }[g.kind];
    const gold = g.kind === 'hat';
    let h;
    if (mine && !g.own) {
      h = `<div class="goal" data-a="g.skip">${tagTxt ? `<div class="tag disp ${gold ? 'gold' : ''}">${tagTxt}</div>` : ''}<div class="big disp">GOAL!</div>
        <div class="ban ${gold ? 'gold' : ''}">${flag(T.code, 40, 30)}<div><div class="nm disp">${g.scorerIdx >= LEG_BASE ? `<span class="lgd">${U.esc(g.scorer)}</span>` : U.esc(g.scorer)}</div><div class="meta">${g.label}${g.assist ? ' · 도움 ' + U.esc(g.assist) : ''}</div><div class="cnt">${T.name} ${g.nth}번째 골</div></div></div>
        <div class="skip">탭하면 넘기기</div></div>`;
    } else if (mine && g.own) {
      h = `<div class="goal" data-a="g.skip"><div class="big disp" style="font-size:54px">자책골!</div><div class="ban">${flag(m.teams[1].code, 32, 24)}<div><div class="nm disp" style="font-size:16px">${U.esc(g.scorer)}</div><div class="meta">${g.label}</div></div></div></div>`;
    } else {
      h = `<div class="goal opp" data-a="g.skip"><div class="big disp">${g.own ? '자책골' : '실점'}</div><div class="ban">${flag(g.own ? m.teams[0].code : T.code, 32, 24)}<div><div class="nm disp" style="font-size:16px">${U.esc(g.scorer)}</div><div class="meta">${g.label}${g.assist ? ' · 도움 ' + U.esc(g.assist) : ''}</div></div></div></div>`;
    }
    this.ov.innerHTML = h;
    if (mine && !g.own) {
      const gl = this.ov.querySelector('.goal');
      const cols = [T.kit, '#C8F04A', '#F2F5F3', gold ? '#F5C542' : T.kit];
      for (let i = 0; i < (gold ? 40 : 22); i++) {
        const c = document.createElement('i'); c.className = 'conf';
        c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
        c.style.animationDuration = (1.2 + Math.random() * 1.6) + 's'; c.style.animationDelay = Math.random() * 0.5 + 's';
        gl.appendChild(c);
      }
    }
    this.A['g.skip'] = () => this.endGoal();
    clearTimeout(this.goalT);
    this.goalT = setTimeout(() => this.endGoal(), dur * 1000);
  },
  endGoal() {
    clearTimeout(this.goalT);
    if (!this.ov.querySelector('.goal')) return;
    this.ov.innerHTML = '';
    const m = this.match;
    // 골 장면 다시 보기 (최근 2.5초를 0.6배속으로, 골문 쪽 확대). 탭하면 넘기기
    if (m && m.phase === 'goal' && m.hist && m.hist.length > 20 && this.settings.replay !== false) {
      const fr = m.hist.slice(-75), last = fr[fr.length - 1].b;
      this.rep = { fr, t: 0, cx: U.clamp(last.x, 18, 26), cy: U.clamp(last.y, 8.6, 13.4) };
      this.ov.innerHTML = '<div class="rep" data-a="rep.skip"><b class="disp">REPLAY</b><span>탭하면 넘기기</span></div>';
      this.A['rep.skip'] = () => this.endReplay();
      return;
    }
    if (m && m.phase === 'goal') { m.afterGoal(); this.updHud(); }
  },
  // 메인 루프에서 호출: 리플레이 한 장면 그리기, 끝나면 경기 재개
  drawReplay(dt, ts) {
    const r = this.rep; if (!r) return;
    r.t += dt * 30 * 0.6;
    const i = Math.min(r.fr.length - 1, Math.floor(r.t)), j = Math.min(r.fr.length - 1, i + 1), a = U.clamp(r.t - i, 0, 1);
    const f = r.fr[i], f2 = r.fr[j], m = this.match;
    // 기록 장면 사이를 이어서 그림 (리플레이도 뚝뚝 끊기지 않게)
    const ps = f.ps.map((q, k) => {
      const n = f2.ps[k], ok = n && n.ref === q.ref && Math.abs(n.x - q.x) + Math.abs(n.y - q.y) < 3;
      return Object.assign(Object.create(q.ref), { x: ok ? q.x + (n.x - q.x) * a : q.x, y: ok ? q.y + (n.y - q.y) * a : q.y, face: q.face, run: q.run, state: q.state, vx: q.vx, vy: q.vy, slide: q.slide, dive: q.dive });
    });
    const bb = f.b, nb = f2.b, bok = Math.abs(nb.x - bb.x) + Math.abs(nb.y - bb.y) < 4;
    const ball = Object.assign(Object.create(m.ball), bb, { owner: null }, bok ? { x: bb.x + (nb.x - bb.x) * a, y: bb.y + (nb.y - bb.y) * a, z: (bb.z || 0) + ((nb.z || 0) - (bb.z || 0)) * a } : null);
    const rm = { ps, ball, auto: true, ctrl: null, chg: null, phase: 'replay', rs: null, previewPass: () => null, openMates: () => [] };
    const s = 22;
    this.ren.setView(s, 422 - r.cx * s, 205 - r.cy * s);
    this.ren.draw(rm, ts);
    if (r.t >= r.fr.length + 12) this.endReplay();
  },
  endReplay() {
    if (!this.rep) return;
    this.rep = null; this.ov.innerHTML = '';
    const m = this.match;
    this.buildHud();
    if (m && m.phase === 'goal') { m.hist = []; m.afterGoal(); this.updHud(); }
  },

  // ───── 전술·교체 패널 ─────
  openPanel(kind) {
    const m = this.match; if (!m || $('.panel', this.ov)) return;
    if (this.ov.querySelector('.goal') || this.rep) return;
    m.paused = true; Input.reset();
    this.pk = kind; this.psel = null;
    this.drawPanel();
  },
  drawPanel() {
    const m = this.match, t = m.teams[0], kind = this.pk;
    const tab = this.ptab || (this.ptab = 'sub');
    const stOf = (idx) => Math.round(t.stam[idx] != null ? t.stam[idx] : (t.cond[idx] != null ? t.cond[idx] : 100));
    const ins = t.subs.map((s) => s.in);
    const fitOrd = [t.players.find((p) => p.isGK)].concat(t.players.filter((p) => !p.isGK).sort((a, b) => a.slot - b.slot)).filter(Boolean).map((p) => p.idx);
    const fit = teamFit(t.code, fitOrd, t.formation, t.style, true);
    let body;
    if (tab === 'tac') {
      body = `<div style="flex:1;display:flex;flex-direction:column;gap:6px;min-height:0">
          <div class="lbl">포메이션</div>
          <div class="forms f5">${Object.keys(FORMATIONS).map((f) => `<button class="form ${t.formation === f ? 'on' : ''}" data-a="p.form" data-v="${f}">${formSvg(f, t.formation === f ? [t.spW, t.spD] : null)}<b>${f}</b><span>${FORMATIONS[f].label}</span></button>`).join('')}</div>
          <div class="plans">${spaceSeg('p.space', t.spW, t.spD)}</div>
          <div class="lbl">팀 스타일</div>
          <div class="seg" style="flex-wrap:wrap">${Object.keys(STYLES).map((x) => `<button data-a="p.sty" data-v="${x}" class="${t.style === x ? 'on' : ''}" style="flex:1 0 22%;font-size:10.5px;padding:0 2px">${x}</button>`).join('')}</div>
          ${m.auto || m.mode === 'manager' ? `<div class="plans">${planSeg('p.plan', t.passLen, t.shotFreq)}</div>` : ''}
          <div style="display:flex;align-items:center;gap:10px;padding:5px 10px;border-radius:9px;background:var(--card)"><span class="lbl">적합도</span><b class="disp" style="font-size:18px;color:var(--acc)">${fit}%</b><span style="font-size:9.5px;color:var(--mut);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${STYLES[t.style].desc}</span></div>
        </div>`;
    } else {
      // 미니 경기장(크게): 교체·자리 예약까지 반영한 '다음 배치'. 칩 아래 줄 = 체력
      const FS = FORMATIONS[t.formation].slots;
      const on = this.planOf(t).map((p) => {
        const v = Math.round(p.stam), sel = this.psel === p.idx;
        let x = 52, y = 50, role = 'GK';
        if (!p.isGK) { const f = FS[p.slot] || [.3, .6, .5], xf = (f[0] + f[1]) / 2; x = U.clamp(160 + (xf - 0.28) / 0.4 * 250, 160, 400); y = 12 + f[2] * 76; role = slotRole(t.formation, p.slot); }
        const moved = p.kind === 'on' && t.pend && t.pend[p.idx] != null;
        const cls = ['pchip', 'p2', 'p3', p.isGK ? 'gkc' : '', sel ? 'on' : '', !p.isGK && p.info.pos !== role ? 'mis' : '', p.kind === 'in' ? 'inc' : ''].join(' ');
        return `<button class="${cls}" data-a="p.on" data-i="${p.idx}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}%"><i>${role}</i>${nmH(p)}${p.kind === 'in' ? '↑' : moved ? '↔' : ''}<em>${v}%</em><s style="width:${v}%;background:${stamColor(v)}"></s></button>`;
      }).join('');
      const bench = t.bench.map((i) => {
        const p = playerInfo(t.code, i), v = stOf(i), r = ins.includes(i);
        const ok = this.psel != null && !r && playerInfo(t.code, this.psel).isGK === p.isGK;
        return `<div class="srow" data-a="p.bench" data-i="${i}" style="height:24px;${ok ? 'outline:1.5px dashed #7FD3FF' : ''}${r ? ';opacity:.5' : ''}">${posChip(p.pos)}<b>${nmH(p)}${r ? ' ↑' : ''}</b><span class="bar"><i style="width:${v}%;background:${stamColor(v)}"></i></span><span class="pc">${v}%</span></div>`;
      }).join('');
      const resv = t.subs.map((x, k) => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:6px">${U.esc(playerInfo(t.code, x.out).name)} → ${U.esc(playerInfo(t.code, x.in).name)} <button class="chip" data-a="p.cancel" data-v="${k}">취소</button></span>`).join('');
      const hint = this.psel != null ? '<b style="color:var(--acc)">다른 선수 = 자리 바꿈 · 교체 명단 = 교체</b>' : '선수를 탭해서 고르세요';
      body = `<div style="flex:1;display:flex;gap:12px;min-height:0">
          <div style="flex:1;display:flex;flex-direction:column;gap:5px;min-width:0">
            <div style="display:flex;align-items:baseline;gap:8px"><span class="lbl">다음 배치 · 공격 →</span><span style="font-size:10px;color:var(--mut)">${hint}</span></div>
            <div class="mpitch huge">${on}</div>
          </div>
          <div style="width:262px;display:flex;flex-direction:column;gap:3px">
            <div class="lbl">교체 명단 ${t.bench.length}명</div>${bench}
            <div style="font-size:10px;color:var(--mut2);margin-top:auto;line-height:1.45">${t.subs.length ? `<b style="color:var(--acc)">교체 예약 ${t.subs.length}건</b> · ${kind === 'half' ? '후반 시작 때' : '공이 나가거나 골이 나면'} 적용<br>${resv}` : '골키퍼는 골키퍼끼리 · 횟수 무제한'}</div>
          </div>
        </div>`;
    }
    const d = document.createElement('div'); d.className = 'dim';
    d.innerHTML = `<div class="panel">
      <div style="display:flex;align-items:center;gap:10px"><b class="disp" style="font-size:18px">${kind === 'half' ? '하프타임' : '일시정지'}</b><span style="font-size:11px;color:var(--mut2)">${m.score[0]} : ${m.score[1]} · ${kind === 'half' ? '전반 종료' : m.timeLabel()}</span>
        <div class="seg ptabs"><button data-a="p.tab" data-v="sub" class="${tab === 'sub' ? 'on' : ''}">교체·자리</button><button data-a="p.tab" data-v="tac" class="${tab === 'tac' ? 'on' : ''}">전술</button></div>
        <button class="btn sm" data-a="p.quit" style="margin-left:auto">나가기</button><button class="btn pri sm" data-a="p.resume">${kind === 'half' ? '후반 시작' : '경기 재개'}</button></div>
      ${body}</div>`;
    const old = $('.dim', this.ov); if (old) old.remove();
    this.ov.appendChild(d);
    Object.assign(this.A, {
      'p.tab': (x) => { this.ptab = x.v; this.psel = null; this.drawPanel(); },
      'p.form': (x) => { m.setTactic(0, x.v, null); this.psel = null; this.drawPanel(); },
      'p.sty': (x) => { m.setTactic(0, null, x.v); this.drawPanel(); },
      'p.plan': (x) => { m.setPlan(0, x.k, x.v); this.drawPanel(); },
      'p.space': (x) => { m.setPlan(0, x.k, x.v); this.drawPanel(); },
      'p.on': (x) => {
        const i = +x.i, a = this.psel, P = this.planOf(t);
        const A = P.find((p) => p.idx === a), B = P.find((p) => p.idx === i);
        if (a === i) this.psel = null;
        else if (A && B && !A.isGK && !B.isGK) {
          // 둘 다 지금 뛰는 선수고 예약이 없으면 바로, 들어올 선수가 끼면 교체 때 함께 적용
          const live = A.kind === 'on' && B.kind === 'on' && !(t.pend && (t.pend[a] != null || t.pend[i] != null));
          if (live) m.swapSlots(0, a, i);
          else { const sa = A.slot, sb = B.slot; this.setPlanned(t, A, sb); this.setPlanned(t, B, sa); }
          this.psel = null; this.toast(`${A.info.name} ↔ ${B.info.name} 자리 바꿈${live ? '' : ' (교체 때 적용)'}`, 1300);
        } else this.psel = i;
        this.drawPanel();
      },
      'p.bench': (x) => {
        const i = +x.i;
        if (this.psel == null) { this.toast('먼저 경기장에서 뺄 선수를 고르세요'); return; }
        const A = this.planOf(t).find((p) => p.idx === this.psel);
        if (!A) return;
        if (playerInfo(t.code, i).isGK !== A.isGK) { this.toast('골키퍼는 골키퍼끼리만 교체돼요'); return; }
        if (t.subs.some((s) => s.in === i)) return;
        if (A.kind === 'in') t.subs.find((s) => s.in === A.idx).in = i; // 들어올 선수만 바꿈 (자리는 그대로)
        else { if (t.pend) delete t.pend[A.idx]; t.subs.push({ out: A.idx, in: i, slot: A.isGK ? null : A.slot }); }
        this.psel = null; this.drawPanel();
      },
      'p.cancel': (x) => {
        t.subs.splice(+x.v, 1);
        // 남은 예약 자리가 겹칠 수 있어 자리 예약은 처음으로
        const hadPend = t.pend && Object.keys(t.pend).length;
        t.pend = {}; for (const s of t.subs) s.slot = null;
        if (hadPend) this.toast('교체 취소 · 예약했던 자리 이동도 초기화', 1400);
        this.psel = null; this.drawPanel();
      },
      'p.resume': () => {
        this.ov.innerHTML = ''; m.paused = false;
        if (kind === 'half') m.secondHalf();
        this.updHud();
      },
      'p.quit': () => this.confirm(this.mc.tour ? '경기를 그만두고 메인으로 갈까요?<br><span style="font-size:11px;color:var(--mut2)">토너먼트는 이 경기 전 상태로 저장돼 있어요.</span>' : '경기를 그만두고 메인으로 갈까요?', () => this.main()),
    });
  },
  // 교체·자리 예약을 반영한 다음 배치: [{idx, info, isGK, stam, slot, kind: 'on' | 'in'}]
  planOf(t) {
    const outs = t.subs.map((s) => s.out), arr = [];
    for (const p of t.players) if (!outs.includes(p.idx)) arr.push({ idx: p.idx, info: p.info, isGK: p.isGK, stam: p.stam, slot: t.pend && t.pend[p.idx] != null ? t.pend[p.idx] : p.slot, kind: 'on' });
    for (const s of t.subs) {
      const info = playerInfo(t.code, s.in), old = t.players.find((p) => p.idx === s.out);
      const st = t.stam[s.in] != null ? t.stam[s.in] : (t.cond[s.in] != null ? t.cond[s.in] : 100);
      arr.push({ idx: s.in, info, isGK: info.isGK, stam: st, slot: s.slot != null ? s.slot : (old ? old.slot : 0), kind: 'in' });
    }
    return arr;
  },
  setPlanned(t, X, slot) {
    if (X.kind === 'in') { t.subs.find((s) => s.in === X.idx).slot = slot; return; }
    t.pend = t.pend || {};
    const p = t.players.find((q) => q.idx === X.idx);
    if (p && p.slot === slot) delete t.pend[X.idx]; else t.pend[X.idx] = slot;
  },
  togglePause() {
    if (this.scene !== 'match' || !this.match) return;
    const p = $('.panel', this.ov);
    if (p) { if (this.pk === 'pause') this.A['p.resume'](); }
    else if (this.match.phase === 'play' || this.match.phase === 'restart') this.openPanel('pause');
  },

  // ───── 경기 종료·승부차기·결과 ─────
  endMatch() {
    const m = this.match, c = this.mc;
    if (!m) return;
    if (c.tour && m.score[0] === m.score[1]) return this.pkOrder();
    this.finishMatch(null);
  },
  pkOrder() {
    const m = this.match, t0 = m.teams[0];
    const infos = t0.players.map((p) => p.info);
    const def = infos.slice().sort((a, b) => (a.isGK - b.isGK) || pkKey(b) - pkKey(a));
    let order = [];
    const draw = () => {
      const rows = def.map((p) => {
        const n = order.indexOf(p.idx);
        return `<div class="orow ${n >= 0 ? 'on' : ''}" data-a="k.tap" data-i="${p.idx}"><span class="no">${n >= 0 ? n + 1 : ''}</span>${posChip(p.pos)}<b>${nmH(p)}</b><span style="font-size:10px;color:var(--mut)">${footLabel(p)}${p.traits.includes('세트피스 키커') ? ' · 세트피스' : ''}</span><span style="font-size:11px;width:56px;text-align:right">슛 <b>${shoOf(p)}</b></span></div>`;
      }).join('');
      const d = document.createElement('div'); d.className = 'dim';
      d.innerHTML = `<div class="modal" style="width:520px;max-height:376px;gap:7px">
        <div style="display:flex;align-items:baseline;gap:10px"><b class="disp" style="font-size:20px">승부차기 키커 순서</b><span style="font-size:11px;color:var(--mut2)">${m.score[0]} : ${m.score[1]} 무승부</span></div>
        <div style="font-size:10px;color:var(--mut2)">탭한 순서대로 1~3번 키커 · 3명씩 차고, 동점이면 서든데스(남은 선수부터) · 오른발은 왼쪽, 왼발은 오른쪽이 편해요</div>
        <div style="display:flex;flex-direction:column;gap:3px">${rows}</div>
        <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn sm" data-a="k.clear">초기화</button><button class="btn sm" data-a="k.auto">자동</button><button class="btn pri sm" data-a="k.go" ${order.length >= 3 ? '' : 'disabled'}>승부차기 시작</button></div></div>`;
      this.ov.innerHTML = ''; this.ov.appendChild(d);
    };
    Object.assign(this.A, {
      'k.tap': (x) => { const i = +x.i, n = order.indexOf(i); if (n >= 0) order.splice(n, 1); else if (order.length < 5) order.push(i); draw(); },
      'k.clear': () => { order = []; draw(); },
      'k.auto': () => { order = def.slice(0, 3).map((p) => p.idx); draw(); },
      'k.go': () => { if (order.length >= 3) this.startPK(order); },
    });
    draw();
  },
  startPK(order) {
    const m = this.match;
    const build = (t, ord) => {
      const infos = t.players.map((p) => p.info);
      const sorted = infos.slice().sort((a, b) => (a.isGK - b.isGK) || pkKey(b) - pkKey(a));
      const first = ord ? ord.map((i) => infos.find((p) => p.idx === i)) : [];
      const list = first.concat(sorted.filter((p) => !first.includes(p)));
      return { code: t.code, name: t.name, flag: t.flag, kit: t.kit, gkKit: t.gkKit, kitPat: t.kitPat, order: list, gk: infos.find((p) => p.isGK) || infos[0] };
    };
    this.ov.innerHTML = '';
    this.sh = new Shootout({ teams: [build(m.teams[0], order), build(m.teams[1], null)], user: m.auto ? -1 : 0, level: m.level, sfx: (n) => SFX.play(n), onDone: (r) => this.finishMatch(r.pk) });
    this.sh.coarse = coarse();
    this.sh.resize(this.rk);
    this.scene = 'pk'; fit();
    let h = '';
    if (this.sh.o.user >= 0 && coarse()) h = '<div class="ctl" id="ctl"><div class="jzone" id="jz"></div><div class="joy" id="joy" style="left:80px;top:270px"><i></i></div><button class="abtn shoot" id="b-shoot" style="right:22px;bottom:24px;width:84px;height:84px;flex-direction:column;gap:1px"><span style="font-size:18px">슛</span><span style="font-size:9px">길게 눌러 세기</span></button></div>';
    else if (this.sh.o.user < 0) h = '<div class="keys">감독 모드 · 승부차기 자동 진행</div>';
    else h = '<div class="keys"><b>방향키</b> 조준 · <b>D</b> 길게 눌러 세기 · 수비 때 방향키+D 또는 클릭</div>';
    this.hud.innerHTML = h;
    Input.reset();
    if (coarse()) Input.bindTouch(this.hud);
  },
  finishMatch(pk) {
    const m = this.match, c = this.mc;
    const s = m.score;
    const res = { my: s[0], op: s[1], pk };
    const rec = this.rec(c.mode, c.league);
    if (c.tour) {
      const tr = this.tour;
      Tour.record(tr, res, Object.assign({}, m.minutes(0)), this.used, m.halfLen, m.goals.map((g) => Object.assign({}, g)), [m.teams[0].pst || {}, m.teams[1].pst || {}], Object.assign({}, m.minutes(1)));
      if (tr.status !== 'on' && !tr.recorded) {
        rec.tp++;
        if (tr.status === 'champ') { tr.date = today(); rec.champs.unshift({ team: tr.team, level: tr.level, type: tr.type, date: tr.date, legend: !!tr.legend }); tr.nth = rec.champs.length; }
        tr.recorded = true;
      }
      U.store.set('tour_' + tr.mode + this.lgSuf(tr.league), tr);
      U.store.set('rec_' + c.mode + this.lgSuf(c.league), rec);
      if (tr.status === 'champ') { SFX.play('goal'); return this.champion(); }
    } else {
      if (s[0] > s[1]) rec.w++; else if (s[0] < s[1]) rec.l++; else rec.d++;
      U.store.set('rec_' + c.mode + this.lgSuf(c.league), rec);
    }
    this.result(res);
  },
  result(res) {
    const m = this.match, c = this.mc, tr = this.tour;
    const T0 = m.teams[0], T1 = m.teams[1];
    const won = res.pk ? res.pk[0] > res.pk[1] : res.my > res.op, draw = !res.pk && res.my === res.op;
    const title = c.tour ? `${ROUND_NAMES[tr.last ? tr.last.round : 0]} ${won ? '승리' : '탈락'}` : won ? '승리' : draw ? '무승부' : '패배';
    const goalsLine = (ti) => m.goals.filter((g) => g.team === ti).map((g) => `${U.esc(g.scorer)}${g.own ? '(자책)' : ''} ${g.label.replace('전반 ', '전').replace('후반 ', '후')}`).join(', ');
    const RT = m.ratings();
    const all = RT[0].concat(RT[1]);
    const mom = all.slice().sort((a, b) => b.r - a.r)[0];
    const rCol = (r) => (r >= 8 ? '#C8F04A' : r >= 7 ? '#9BD06A' : r >= 6 ? '#C9D6CF' : '#FF9F43');
    const sc = (ti) => RT[ti].map((e) => {
      const s = e.s, bits = [];
      if (s.g) bits.push(s.g + '골'); if (s.a) bits.push(s.a + '도움');
      if (e.isGK) bits.push('선방 ' + s.sv); else { if (s.kp) bits.push('킬패스 ' + s.kp); if (s.tk) bits.push('태클 ' + s.tk); if (s.itc) bits.push('가로채기 ' + s.itc); if (s.ps) bits.push('패스 ' + s.pok + '/' + s.ps); }
      const isMom = mom && e === mom;
      return `<div style="display:flex;align-items:center;gap:5px;height:19px">${posChip(e.pos)}<b style="min-width:0;max-width:92px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10.5px">${nmH(e)}</b>${isMom ? '<span class="chip" style="background:var(--gold);color:#0F1A17;height:15px">MOM</span>' : ''}<span style="flex:1;font-size:9px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${bits.join(' · ')}</span><b style="width:26px;text-align:right;color:${rCol(e.r)}">${e.r.toFixed(1)}</b></div>`;
    }).join('') || '<div style="color:var(--mut)">-</div>';
    const pt = m.stats.poss[0] + m.stats.poss[1] || 1;
    const p0 = Math.round(m.stats.poss[0] / pt * 100);
    const row = (k, a, b) => `<b>${a}</b><span class="k">${k}</span><b>${b}</b>`;
    const stats = { shots: m.stats.shots.slice(), onT: m.stats.onT.slice(), passes: m.stats.passes.slice(), ok: m.stats.passOk.slice(), tk: m.stats.tackles.slice(), itc: (m.stats.itc || [0, 0]).slice(), kp: (m.stats.kp || [0, 0]).slice() };
    const pct = (i) => (stats.passes[i] ? Math.round(stats.ok[i] / stats.passes[i] * 100) + '%' : '-');
    const mc = this.mc;
    this.set(`<div class="scr" style="align-items:center">
      <div class="lbl" style="margin-top:4px">${c.mode === 'manager' ? '감독 모드' : '직접 플레이'} · ${c.tour ? '토너먼트' : '친선전'} · 난이도 ${c.level}</div>
      <div class="disp" style="font-size:21.5px;color:${won ? 'var(--acc)' : draw ? 'var(--tx)' : 'var(--warn)'}">${title}</div>
      <div class="res-score">
        <div style="display:flex;flex-direction:column;align-items:center;gap:3px;width:190px">${flag(T0.code, 48, 36)}<b>${T0.name}</b><span style="font-size:9px;color:var(--mut2);text-align:center;line-height:1.3">${goalsLine(0)}</span></div>
        <div style="text-align:center"><div class="disp n">${res.my} : ${res.op}</div>${res.pk ? `<div style="font-size:11px;color:var(--mut2)">승부차기 ${res.pk[0]} : ${res.pk[1]}</div>` : ''}</div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:3px;width:190px">${flag(T1.code, 48, 36)}<b>${T1.name}</b><span style="font-size:9px;color:var(--mut2);text-align:center;line-height:1.3">${goalsLine(1)}</span></div>
      </div>
      <div style="display:flex;gap:10px;width:100%;flex:1;min-height:0">
        <div class="card scroll" style="flex:1;min-width:0;padding:6px 10px;font-size:11px;display:flex;flex-direction:column;gap:1px"><div class="lbl">선수 평점</div>${sc(0)}</div>
        <div class="card stbl" style="width:220px;padding:8px 10px;align-content:start">${row('슈팅', stats.shots[0], stats.shots[1])}${row('유효 슈팅', stats.onT[0], stats.onT[1])}${row('점유율', p0 + '%', (100 - p0) + '%')}${row('패스', stats.passes[0], stats.passes[1])}${row('패스 성공', pct(0), pct(1))}${row('태클 성공', stats.tk[0], stats.tk[1])}${row('가로채기', stats.itc[0], stats.itc[1])}${row('킬패스', stats.kp[0], stats.kp[1])}</div>
        <div class="card scroll" style="flex:1;min-width:0;padding:6px 10px;font-size:11px;display:flex;flex-direction:column;gap:1px"><div class="lbl">선수 평점</div>${sc(1)}</div>
      </div>
      <div style="display:flex;gap:8px">${c.tour ? '<button class="btn pri" data-a="brk">대진표로</button>' : '<button class="btn" data-a="home">메인으로</button><button class="btn pri" data-a="again">다시 하기</button>'}</div>
    </div>`, {
      brk: () => this.bracket(),
      home: () => this.main(),
      again: () => this.startMatch(mc),
    });
  },

  // ───── 대진표 ─────
  bracket() {
    const tr = this.tour;
    if (!tr) return this.main();
    const X = [8, 118, 228, 370, 512, 622, 732], top = 22, H = 270, BW = 104, BH = 40;
    const cy = (r, i) => top + (i + 0.5) * H / (4 >> r);
    const boxes = [], lines = [];
    const teamRow = (code, s, p, w, ph) => {
      if (!code) return `<div><b style="color:var(--mut)">${ph}</b></div>`;
      const cls = w ? (w === code ? 'w' : 'l') : '';
      return `<div class="${cls}">${flag(code, 16, 12)}<b>${TEAMS[code].name}</b>${p != null ? `<span class="pk">(${p})</span>` : ''}<span class="s">${s != null ? s : '-'}</span></div>`;
    };
    const box = (m, x, y, ph) => {
      const me = m && (m.a === tr.team || m.b === tr.team);
      boxes.push(`<div class="bm ${me ? 'me' : ''}" style="left:${x}px;top:${y - BH / 2}px">${teamRow(m && m.a, m && m.sa, m && m.pa, m && m.w, ph)}${teamRow(m && m.b, m && m.sb, m && m.pb, m && m.w, ph)}</div>`);
    };
    const get = (r, i) => (tr.rounds[r] ? tr.rounds[r][i] : null);
    const ph = ['', '16강 승자', '8강 승자', '4강 승자'];
    for (let r = 0; r < 3; r++) {
      const n = 4 >> r;
      for (let i = 0; i < n; i++) {
        const yl = cy(r, i);
        box(get(r, i), X[r], yl, ph[r]);
        box(get(r, i + n), X[6 - r], yl, ph[r]);
        if (r < 2) {
          const yn = cy(r + 1, i >> 1);
          lines.push(`M${X[r] + BW} ${yl}H${X[r] + BW + 3}V${yn}H${X[r + 1]}`);
          lines.push(`M${X[6 - r]} ${yl}H${X[6 - r] - 3}V${yn}H${X[5 - r] + BW}`);
        } else {
          lines.push(`M${X[2] + BW} ${yl}H${X[3]}`);
          lines.push(`M${X[4]} ${yl}H${X[3] + BW}`);
        }
      }
    }
    box(get(3, 0), X[3], cy(2, 0), ph[3]);
    const fm = get(3, 0);
    const champ = fm && fm.w;
    const labels = ['16강', '8강', '4강', '결승', '4강', '8강', '16강'].map((l, i) => `<div class="rlab" style="left:${X[i]}px">${l}</div>`).join('');
    const um = tr.status === 'on' ? Tour.userMatch(tr) : null;
    const more = tr.status === 'out' && tr.rounds[tr.rounds.length - 1].length > 1;
    const nextName = more ? ROUND_NAMES[tr.rounds.length] : null;
    const opp = um ? Tour.opp(tr) : null;
    let status = '';
    if (tr.status === 'out') status = `<span style="color:var(--warn);font-weight:700">${ROUND_NAMES[tr.last.round]} 탈락</span>${champ ? `<span style="color:var(--gold);font-weight:700;margin-left:6px">· 우승 ${TEAMS[champ].name}</span>` : ''}`;
    else if (tr.status === 'champ') status = '<span style="color:var(--gold);font-weight:700">우승!</span>';
    this.set(`<div class="scr" style="gap:6px">
      <div class="hdr"><button class="back" data-a="home" aria-label="메인으로">${IC.back}</button><h2>토너먼트 · ${tr.status === 'on' ? ROUND_NAMES[tr.round] : '종료'}</h2>
        <span style="font-size:10.5px;color:var(--mut)">${tr.mode === 'manager' ? '감독 모드' : '직접 플레이'} · ${tr.type === 'challenge' ? '도전' : '일반'} · 난이도 ${Tour.level(tr)}${tr.legend ? ' · <span class="lgd">레전드</span>' : ''} · 자동 저장됨</span> ${status}
        <div style="margin-left:auto;display:flex;gap:6px">${tr.status === 'on' ? `<button class="btn pri sm" data-a="prep">${ROUND_NAMES[tr.round]} 준비 · vs ${TEAMS[opp].name}</button>` : `<button class="btn sm" data-a="home">메인으로</button>${tr.status === 'champ' ? '<button class="btn pri sm" data-a="cup">우승 화면</button>' : ''}${more ? `<button class="btn pri sm" data-a="nextr">다음 · ${nextName} 결과</button>` : ''}${Tour.finished(tr) ? '<button class="btn pri sm" data-a="awards">시상식</button>' : ''}`}</div></div>
      <div class="brk">
        <svg width="844" height="320" style="position:absolute;left:-16px;top:0;pointer-events:none" aria-hidden="true"><g transform="translate(16 0)"><path d="${lines.join(' ')}" fill="none" stroke="#3A4E44" stroke-width="1.5"/></g></svg>
        <div style="position:absolute;left:-16px;top:0;width:844px;height:320px">${labels}${boxes.join('')}
          <div style="position:absolute;left:${X[3]}px;top:${cy(2, 0) - 92}px;width:${BW}px;display:flex;flex-direction:column;align-items:center;gap:2px;color:${champ ? 'var(--gold)' : 'var(--mut)'}">${IC.trophy(34, champ ? '#F5C542' : '#5A6E64')}<span style="font-size:9px;font-weight:700">${champ ? TEAMS[champ].name + ' 우승' : '우승하면 기록 저장'}</span></div>
          ${tr.status === 'on' ? `<div style="position:absolute;left:${X[3] - 44}px;top:${cy(2, 0) + 36}px;width:192px;font-size:9.5px;color:var(--mut);display:flex;align-items:center;justify-content:center;gap:5px">${flag(tr.team, 16, 12)}<span>엔트리 평균 컨디션 <b style="color:var(--tx)">${Math.round(tr.entry.reduce((a, i) => a + tr.cond[i], 0) / tr.entry.length)}%</b></span></div>` : ''}
        </div>
      </div></div>`, {
      home: () => this.main(),
      prep: () => { this.st.sel = null; this.tactic('tmatch'); },
      nextr: () => { Tour.simNext(tr); U.store.set('tour_' + tr.mode + this.lgSuf(tr.league), tr); this.bracket(); },
      awards: () => this.awards(),
      cup: () => this.champion(),
    });
  },
  champion() {
    const tr = this.tour, T = TEAMS[tr.team], D = champData(tr);
    const awd = AW.map((a) => {
      const e = D.A[a.k], mine = e && e.code === tr.team;
      const h = `<div class="h"><b style="color:${a.c}">${a.t}</b><span>${a.s}</span></div>`;
      if (!e) return `<div class="cw">${h}<div class="na">해당 없음</div></div>`;
      const p = playerInfo(e.code, e.idx);
      return `<div class="cw ${mine ? 'me' : ''}">${h}${flag(e.code, 20, 14)}<div class="n"><b class="disp">${nmH(p)}</b><span>${TEAMS[e.code].name} · ${p.pos}</span></div><em>${a.line(e).replace(' · ', '<br>')}</em></div>`;
    }).join('');
    const top = D.A.top.map((e, i) => { const p = playerInfo(e.code, e.idx); return `<div class="tr ${e.code === tr.team ? 'me' : ''}"><b>${i + 1}</b>${flag(e.code, 18, 13)}<span class="nm">${nmH(p)} <small>· ${TEAMS[e.code].name}</small></span><b>${e.g}골</b><small>${e.a}도움</small></div>`; }).join('') || '<div class="na">득점 기록이 없어요</div>';
    const pkS = (q) => (q.pk ? `승부차기 ${q.pk[0]}:${q.pk[1]}` : '');
    const [fin, ...rest] = D.path;
    this.set(`<div class="scr chp">
      <div class="lc">
        <div class="hd"><b class="disp">5:5 풋살</b>${D.title} · ${D.date}</div>
        <div class="hero"><div class="disp big">${IC.trophy(34, '#F5C542')}우승</div>
          <div class="tm">${flag(tr.team, 32, 24)}<b class="disp">${T.name}</b></div>
          <div class="chips">${D.chips.map((c) => `<span>${c}</span>`).join('')}${D.leg ? `<span class="lg">레전드 · ${U.esc(D.leg)}</span>` : ''}</div>${D.extra.length ? `<div class="chips">${D.extra.map(([c, k]) => `<span class="${k}">${U.esc(c)}</span>`).join('')}</div>` : ''}</div>
        ${fin ? `<div class="fin"><div class="s">${flag(tr.team, 24, 18)}<b>${T.name}</b></div><div class="c"><small>결승${fin.pk ? ' · ' + pkS(fin) : ''}</small><b class="disp">${fin.my} : ${fin.op}</b></div><div class="s r"><b>${TEAMS[fin.opp].name}</b>${flag(fin.opp, 24, 18)}</div></div>` : ''}
        <div class="rds">${rest.map((q) => `<div><small>${q.round}</small>${flag(q.opp, 18, 13)}<b>${TEAMS[q.opp].name}</b>${q.pk ? `<em>${pkS(q)}</em>` : ''}<strong>${q.my} : ${q.op}</strong></div>`).join('')}</div>
      </div>
      <div class="rc">
        <div class="lbl">시상식 <span style="font-weight:500">· 대회 전체 기록</span></div>
        <div class="aw">${awd}</div>
        <div class="tp"><div class="lbl">득점 순위</div>${top}</div>
        <div class="ft"><span><b>${D.n}전 ${D.w}승${D.d ? ` ${D.d}무` : ''}</b> · ${D.gf}득점 ${D.ga}실점</span>
          <button class="btn sm" data-a="brk">대진표</button><button class="btn sm" data-a="rec">기록</button><button class="btn sm pri" data-a="img">이미지 저장</button><button class="btn sm" data-a="home">메인으로</button></div>
      </div>
    </div>`, { brk: () => this.bracket(), rec: () => this.records(tr.mode), img: () => save(), home: () => this.main() });
    // 공유 이미지는 미리 만들어 둠 (휴대폰 공유창은 누른 순간에 바로 열어야 해서)
    const name = `futsal-champion-${tr.team}-${D.date.replace(/\./g, '')}.png`;
    let blob = null;
    const prep = champImage(tr).then((cv) => new Promise((r) => cv.toBlob(r, 'image/png'))).then((b) => (blob = b)).catch(() => null);
    const save = async () => {
      if (!blob) { this.toast('이미지 만드는 중…', 1200); await prep; }
      if (!blob) return this.toast('이미지를 만들지 못했어요');
      const r = await saveBlob(blob, name);
      if (r === 'download') this.toast('이미지를 저장했어요');
    };
    const scr = $('.scr', this.ui);
    for (let i = 0; i < 46; i++) {
      const c = document.createElement('i'); c.className = 'conf';
      c.style.left = Math.random() * 100 + '%'; c.style.background = [T.kit, '#F5C542', '#C8F04A', '#F2F5F3'][i % 4];
      c.style.animationDuration = (1.6 + Math.random() * 2) + 's'; c.style.animationDelay = Math.random() * 1.2 + 's';
      scr.appendChild(c);
    }
  },

  // ───── 시상식 ─────
  awards() {
    const tr = this.tour;
    if (!tr || !Tour.finished(tr)) return this.bracket();
    const A = Tour.awards(tr);
    const mine = (e) => e && e.code === tr.team;
    const card = (title, sub, e, line, color) => {
      if (!e) return `<div class="card" style="padding:7px 10px"><div class="lbl">${title}</div><div style="color:var(--mut);font-size:11px;margin-top:8px">해당 없음</div></div>`;
      const p = playerInfo(e.code, e.idx);
      return `<div class="card" style="min-width:0;padding:7px 10px;display:flex;flex-direction:column;gap:3px;${mine(e) ? 'border-color:var(--acc);box-shadow:0 0 0 2px rgba(200,240,74,.2)' : ''}">
        <div style="display:flex;align-items:center;gap:6px;color:${color}">${IC.trophy(15, color)}<b style="font-size:11.5px">${title}</b><span style="font-size:9px;color:var(--mut)">${sub}</span></div>
        <div style="display:flex;align-items:center;gap:7px;margin-top:2px">${flag(e.code, 26, 20)}<div style="min-width:0"><div class="disp" style="font-size:16px;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${nmH(p)}</div><div style="font-size:9.5px;color:var(--mut2)">${TEAMS[e.code].name} · ${p.pos}</div></div></div>
        <div style="font-size:11px;font-weight:700;color:var(--tx)">${line}</div></div>`;
    };
    const top = A.top.map((e, i) => { const p = playerInfo(e.code, e.idx); return `<div style="display:flex;align-items:center;gap:7px;height:22px;font-size:11px;${mine(e) ? 'color:var(--acc)' : ''}"><b style="width:16px;text-align:right">${i + 1}</b>${flag(e.code, 18, 13)}<span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${nmH(p)} <span style="color:var(--mut)">· ${TEAMS[e.code].name}</span></span><b>${e.g}골</b><span style="color:var(--mut);width:34px;text-align:right">${e.a}도움</span></div>`; }).join('');
    this.set(`<div class="scr" style="gap:8px">
      <div class="hdr"><button class="back" data-a="brk" aria-label="대진표로">${IC.back}</button><h2>시상식</h2>
        <span style="font-size:11px;color:var(--mut2);display:flex;align-items:center;gap:6px">우승 ${flag(A.champ, 20, 15)} <b style="color:var(--gold)">${TEAMS[A.champ].name}</b></span>
        <button class="btn sm" data-a="home" style="margin-left:auto">메인으로</button></div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">
        ${AW.map((a) => card(a.t, a.s, A[a.k], A[a.k] ? a.line(A[a.k]) : '', a.c)).join('')}
      </div>
      <div class="card" style="flex:1;min-height:0;padding:8px 12px;display:flex;flex-direction:column;gap:2px">
        <div class="lbl" style="margin-bottom:2px">득점 순위</div>${top || '<div style="color:var(--mut);font-size:11px">득점 기록이 없어요</div>'}
        <div style="margin-top:auto;font-size:9px;color:var(--mut)">직접 한 경기는 실제 기록, 나머지 경기는 선수 능력치로 계산한 기록 · 골든볼은 득점·도움·킬패스·수비·팀 성적 종합</div>
      </div></div>`, { brk: () => this.bracket(), home: () => this.main() });
  },

  // ───── 기록·크레딧 ─────
  records(mode) {
    const draw = (md) => {
      const r = this.rec(md);
      const list = r.champs.map((c) => `<div style="display:flex;align-items:center;gap:8px;height:30px;padding:0 8px;border-radius:8px;background:var(--card);font-size:11px">${IC.trophy(14, '#F5C542')}${flag(c.team, 22, 16)}<b style="flex:1">${TEAMS[c.team].name}${c.legend ? ' <span class="lgt">레전드</span>' : ''}</b><span style="color:var(--mut)">${c.type === 'challenge' ? '도전' : '일반'} · 난이도 ${c.level}</span><span style="color:var(--mut2)">${c.date}</span></div>`).join('') || '<div style="color:var(--mut);font-size:11px">아직 우승 기록이 없어요</div>';
      this.set(`<div class="scr">
        <div class="hdr"><button class="back" data-a="home" aria-label="뒤로">${IC.back}</button><h2>${this.isClub() ? '클럽 대항전 기록' : '기록'}</h2>
          <div class="seg" style="width:240px;margin-left:12px"><button data-a="md" data-v="play" class="${md === 'play' ? 'on' : ''}">직접 플레이</button><button data-a="md" data-v="manager" class="${md === 'manager' ? 'on' : ''}">감독 모드</button></div>
          <span style="margin-left:auto;font-size:10px;color:var(--mut)">이 기기에만 저장돼요</span></div>
        <div style="display:flex;gap:12px">
          <div class="card" style="flex:1;padding:12px"><div class="lbl">친선전</div><div class="disp" style="font-size:23.5px">${r.w}승 ${r.d}무 ${r.l}패</div></div>
          <div class="card" style="flex:1;padding:12px"><div class="lbl">토너먼트 참가</div><div class="disp" style="font-size:23.5px">${r.tp}회</div></div>
          <div class="card" style="flex:1;padding:12px"><div class="lbl">우승</div><div class="disp" style="font-size:23.5px;color:var(--gold)">${r.champs.length}회</div></div>
        </div>
        <div class="lbl">우승 기록</div>
        <div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:4px;min-height:0">${list}</div></div>`, {
        home: () => this.main(), md: (d) => draw(d.v),
      });
    };
    draw(mode || 'play');
  },
  credits() {
    this.set(`<div class="scr">
      <div class="hdr"><button class="back" data-a="home" aria-label="뒤로">${IC.back}</button><h2>크레딧</h2></div>
      <div class="scroll" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;font-size:11px;line-height:1.55;color:var(--mut2)">
        <div class="card" style="padding:10px 12px"><b style="color:var(--tx)">캐릭터·공 그래픽</b><br>Sports Pack by Kenney Vleugels (<a href="https://www.kenney.nl" target="_blank" rel="noopener" style="color:var(--acc)">www.kenney.nl</a>) · CC0 1.0 퍼블릭 도메인<br>국가별 유니폼 색은 게임 안에서 다시 칠함</div>
        <div class="card" style="padding:10px 12px"><b style="color:var(--tx)">국기</b><br>flag-icons (<a href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener" style="color:var(--acc)">github.com/lipis/flag-icons</a>) · MIT License<br>Copyright (c) 2013 Panayiotis Lipiridis — 전체 라이선스 문구: <a href="assets/flags/LICENSE-flag-icons" target="_blank" style="color:var(--acc)">LICENSE-flag-icons</a></div>
        <div class="card" style="padding:10px 12px"><b style="color:var(--tx)">글꼴</b><br>Black Han Sans, Noto Sans KR · Google Fonts · SIL Open Font License 1.1</div>
        <div class="card" style="padding:10px 12px"><b style="color:var(--tx)">선수 명단·능력치</b><br>2026 월드컵 각국 최종 26인 명단 기준. 능력치·특성·주발은 게임용 자체 추정치이며 실제 선수 능력과 다를 수 있음</div>
        <div class="card" style="padding:10px 12px"><b style="color:var(--tx)">효과음</b><br>Web Audio로 게임 안에서 직접 합성</div>
        <div style="font-size:10px;color:var(--mut)">비공식 팬 제작 게임 · FIFA 및 각국 축구협회와 관계없음</div>
      </div></div>`, { home: () => this.main() });
  },
};
