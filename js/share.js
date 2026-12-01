// 우승 결과: 우승 화면과 공유 이미지(1600×900 PNG)가 같이 쓰는 데이터·그리기·저장
const SHARE_URL = 'jay0309-creator.github.io/futsal-game';
const AW = [
  { k: 'mvp', t: '골든볼', s: '대회 MVP', c: '#F5C542', line: (e) => `${e.g}골 ${e.a}도움` },
  { k: 'boot', t: '골든부츠', s: '득점왕', c: '#F5C542', line: (e) => `${e.g}골 ${e.a}도움` },
  { k: 'ast', t: '도움왕', s: '어시스트 1위', c: '#C9D6CF', line: (e) => `${e.a}도움 ${e.g}골` },
  { k: 'pm', t: '플레이메이커', s: '킬패스 1위', c: '#8FD3FF', line: (e) => `킬패스 ${e.kp}` },
  { k: 'def', t: '최우수 수비수', s: '태클·가로채기', c: '#9FE0B0', line: (e) => `태클 ${e.tk} · 가로채기 ${e.itc}` },
  { k: 'glove', t: '골든글러브', s: '최우수 골키퍼', c: '#7FD3FF', line: (e) => `${e.games}경기 ${e.conceded}실점` },
];

function champData(tr) {
  const A = Tour.awards(tr), path = [];
  let w = 0, d = 0, l = 0, gf = 0, ga = 0;
  tr.rounds.forEach((r, ri) => {
    const m = r.find((q) => q.a === tr.team || q.b === tr.team);
    if (!m || m.sa == null) return;
    const meA = m.a === tr.team, my = meA ? m.sa : m.sb, op = meA ? m.sb : m.sa;
    const pk = m.pa != null ? (meA ? [m.pa, m.pb] : [m.pb, m.pa]) : null;
    gf += my; ga += op;
    if (my > op) w++; else if (my < op) l++; else d++;
    path.push({ round: ROUND_NAMES[ri], opp: meA ? m.b : m.a, my, op, pk });
  });
  // 기록 배지: 전승(승부차기 없이) · 무실점 · 대회 최다 득점
  const badges = [];
  if (path.length === 4 && d === 0) badges.push('전승 우승');
  const cs = path.filter((q) => q.op === 0).length;
  if (path.length === 4 && ga === 0) badges.push('무실점 우승'); else if (cs >= 2) badges.push(`무실점 ${cs}경기`);
  const tg = {};
  tr.rounds.forEach((r) => r.forEach((m) => { if (m.sa == null) return; tg[m.a] = (tg[m.a] || 0) + m.sa; tg[m.b] = (tg[m.b] || 0) + m.sb; }));
  if (gf > 0 && Object.keys(tg).every((c) => c === tr.team || tg[c] < gf)) badges.push('대회 최다 득점');
  path.reverse(); // 결승이 맨 위, 16강이 맨 아래
  const club = !!TEAMS[tr.team].club, legIdx = tr.legend && tr.leg ? tr.leg[tr.team] : null;
  return {
    A, path, n: path.length, w, d, l, gf, ga, club,
    title: club ? '2026-27 클럽 대항전 토너먼트' : '2026 국가대항전 토너먼트',
    date: tr.date || today(),
    chips: [tr.mode === 'manager' ? '감독 모드' : '직접 플레이', tr.type === 'challenge' ? `도전 · 난이도 ${tr.level}→${Math.min(MAX_LV, tr.level + 3)}` : `일반 · 난이도 ${tr.level}`],
    leg: legIdx != null ? playerInfo(tr.team, legIdx).name : null,
    // 두 번째 줄: [글자, 종류] — nth 금색, tac 기본, badge 라임
    extra: (tr.nth ? [[`통산 ${tr.nth}번째 우승`, 'nth']] : [])
      .concat(tr.tactic ? [[`${tr.tactic.formation} · ${tr.tactic.style}`, 'tac']] : [])
      .concat(badges.map((b) => [b, 'badge'])),
  };
}

async function champImage(tr) {
  const D = champData(tr), T = TEAMS[tr.team];
  const W = 1600, H = 900, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const BG = '#0F1A17', CARD = '#18261F', CARD2 = '#22362C', LINE = '#2A3B33', LINE2 = '#3A4E44';
  const ACC = '#C8F04A', GOLD = '#F5C542', LGOLD = '#F2C94C', TX = '#F2F5F3', MUT = '#9FB3A9', MUT2 = '#C9D6CF';
  const DISP = '"Black Han Sans", "Noto Sans KR", sans-serif', BODY = '"Noto Sans KR", sans-serif';
  try { await Promise.race([Promise.all([document.fonts.load(`40px ${DISP}`, '우승'), document.fonts.load(`700 20px ${BODY}`, '가'), document.fonts.load(`900 20px ${BODY}`, '가')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* 글꼴 없으면 기본 글꼴 */ }
  // 국기·배지 미리 불러오기
  const codes = new Set([tr.team]);
  D.path.forEach((p) => codes.add(p.opp));
  AW.forEach((a) => D.A[a.k] && codes.add(D.A[a.k].code));
  D.A.top.forEach((e) => codes.add(e.code));
  await Promise.all([...codes].map((c) => {
    const im = GFX.flag(c);
    if (im.complete && im.naturalWidth) return null;
    return new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); setTimeout(r, 2000); });
  }));

  const font = (w, s, f) => { x.font = `${w ? w + ' ' : ''}${s}px ${f || BODY}`; };
  const tx = (s, px, py, o) => {
    let size = o.s; font(o.w, size, o.f);
    if (o.max) while (x.measureText(s).width > o.max && size > 10) font(o.w, --size, o.f);
    x.fillStyle = o.c || TX; x.textAlign = o.a || 'left'; x.textBaseline = 'middle';
    x.fillText(s, px, py);
    return x.measureText(s).width;
  };
  const rr = (px, py, w, h, r, fill, stroke, lw) => {
    x.beginPath();
    x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 2; x.stroke(); }
  };
  const fl = (c, px, py, w, h) => {
    const C = TEAMS[c];
    if (C.club) { // 클럽: 색 배지 + 약칭 (줄무늬 유니폼은 줄무늬)
      x.save(); rr(px, py, w, h, Math.round(h * 0.2)); x.clip();
      x.fillStyle = C.kit; x.fillRect(px, py, w, h);
      if (C.pattern && C.pattern.startsWith('stripe:')) { x.fillStyle = C.pattern.slice(7); const sw = w / 7.5; for (let i = sw; i < w; i += sw * 2) x.fillRect(px + i, py, sw, h); }
      x.restore();
      const fs = Math.round(h * 0.42); font(900, fs); const cw = x.measureText(c).width;
      rr(px + w / 2 - cw / 2 - 4, py + h * 0.22, cw + 8, h * 0.56, 3, 'rgba(0,0,0,.35)');
      tx(c, px + w / 2, py + h / 2 + 1, { w: 900, s: fs, c: '#fff', a: 'center' });
      return;
    }
    try { x.drawImage(GFX.flag(c), px, py, w, h); } catch (e) { rr(px, py, w, h, 3, CARD2); }
  };
  const trophy = (cx, cy, s, c) => {
    x.save(); x.translate(cx - s / 2, cy - s / 2); x.scale(s / 24, s / 24);
    x.strokeStyle = c; x.lineWidth = 2; x.lineCap = 'round'; x.lineJoin = 'round';
    x.stroke(new Path2D('M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z')); x.stroke(new Path2D('M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3'));
    x.restore();
  };

  // 배경 + 색종이
  x.fillStyle = BG; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(360, 270, 0, 360, 270, 480);
  g.addColorStop(0, '#2A3416'); g.addColorStop(1, 'rgba(15,26,23,0)');
  x.fillStyle = g; x.fillRect(0, 0, 780, H);
  const CC = [T.kit, GOLD, ACC, TX];
  [[78, 170, 13, 26, 24, 0], [150, 290, 11, 22, -38, 1], [70, 400, 13, 24, 62, 2], [190, 205, 10, 20, -14, 3], [560, 160, 13, 26, -28, 2], [612, 290, 11, 22, 48, 0], [676, 400, 13, 24, -60, 1], [522, 228, 10, 20, 18, 3], [250, 130, 12, 22, 40, 0], [470, 120, 11, 22, -50, 3]].forEach(([cx, cy, w, h, deg, ci]) => {
    x.save(); x.translate(cx, cy); x.rotate(deg * Math.PI / 180); rr(-w / 2, -h / 2, w, h, 3, CC[ci]); x.restore();
  });

  // 왼쪽: 우승 팀 · 결승 · 4강 → 16강
  const hw = tx('5:5 풋살', 60, 70, { f: DISP, s: 32, c: ACC });
  tx(`${D.title} · ${D.date}`, 60 + hw + 14, 72, { s: 20, c: MUT });
  trophy(360, 140, 68, GOLD);
  tx('우승', 360, 232, { f: DISP, s: 100, c: GOLD, a: 'center' });
  font(0, 54, DISP);
  const nw = Math.min(x.measureText(T.name).width, 470), tw = 66 + 16 + nw, sx = 360 - tw / 2;
  fl(tr.team, sx, 306, 66, 44);
  tx(T.name, sx + 82, 330, { f: DISP, s: 54, max: 470 });
  const CHIP = { meta: [CARD2, MUT2], leg: ['rgba(242,201,76,.16)', LGOLD], nth: ['rgba(245,197,66,.16)', GOLD], tac: [CARD2, MUT2], badge: ['rgba(200,240,74,.14)', ACC] };
  let cy = 372;
  const chipRow = (list) => {
    if (!list.length) return;
    let fs = 18, cws;
    for (;;) { font(700, fs); cws = list.map(([c]) => x.measureText(c).width + fs * 1.5); if (cws.reduce((a, b) => a + b, 0) + 8 * (list.length - 1) <= 600 || fs <= 13) break; fs--; }
    let cx0 = 360 - (cws.reduce((a, b) => a + b, 0) + 8 * (list.length - 1)) / 2;
    list.forEach(([c, k], i) => {
      rr(cx0, cy, cws[i], 36, 18, CHIP[k][0]);
      tx(c, cx0 + cws[i] / 2, cy + 19, { w: 700, s: fs, c: CHIP[k][1], a: 'center' });
      cx0 += cws[i] + 8;
    });
    cy += 44;
  };
  chipRow(D.chips.map((c) => [c, 'meta']).concat(D.leg ? [[`레전드 · ${D.leg}`, 'leg']] : []));
  chipRow(D.extra);
  const fy = cy + 12, [fin, ...rest] = D.path;
  if (fin) {
    rr(60, fy, 600, 104, 22, CARD, LINE2, 2);
    fl(tr.team, 88, fy + 38, 48, 32);
    tx(T.name, 148, fy + 55, { w: 900, s: 26, max: 130 });
    fl(fin.opp, 584, fy + 38, 48, 32);
    tx(TEAMS[fin.opp].name, 572, fy + 55, { w: 900, s: 26, c: MUT2, a: 'right', max: 130 });
    tx(`결승${fin.pk ? ` · 승부차기 ${fin.pk[0]}:${fin.pk[1]}` : ''}`, 360, fy + 26, { w: 700, s: 16, c: MUT, a: 'center' });
    tx(`${fin.my} : ${fin.op}`, 360, fy + 68, { f: DISP, s: 54, a: 'center' });
  }
  const ry0 = fy + 116, step = Math.min(58, (778 - ry0 + 8) / 3), rh = step - 8;
  rest.forEach((p, i) => {
    const y = ry0 + i * step, m = y + rh / 2 + 1;
    rr(60, y, 600, rh, 14, CARD);
    tx(p.round, 82, m, { w: 700, s: 18, c: MUT });
    fl(p.opp, 140, m - 11, 33, 22);
    tx(TEAMS[p.opp].name, 186, m, { w: 700, s: 21, max: 250 });
    const sw = tx(`${p.my} : ${p.op}`, 636, m, { w: 900, s: 22, a: 'right' });
    if (p.pk) tx(`승부차기 ${p.pk[0]}:${p.pk[1]}`, 636 - sw - 14, m, { s: 17, c: MUT, a: 'right' });
  });

  // 오른쪽: 시상 4개 + 득점 순위
  const aw = tx('시상식', 708, 72, { w: 700, s: 26 });
  tx('대회 전체 기록', 708 + aw + 12, 74, { s: 18, c: MUT });
  AW.forEach((a, i) => {
    const cx = 708 + (i % 2) * 423, cy = 100 + Math.floor(i / 2) * 118, e = D.A[a.k], mine = e && e.code === tr.team;
    rr(cx, cy, 409, 108, 18, CARD, mine ? ACC : LINE, 2);
    trophy(cx + 33, cy + 27, 22, a.c);
    const t1 = tx(a.t, cx + 52, cy + 28, { w: 700, s: 20, c: a.c });
    tx(a.s, cx + 52 + t1 + 10, cy + 29, { s: 15, c: MUT });
    if (mine) { rr(cx + 409 - 22 - 70, cy + 15, 70, 24, 12, ACC); tx('우리 팀', cx + 409 - 22 - 35, cy + 27, { w: 900, s: 13, c: BG, a: 'center' }); }
    if (!e) { tx('해당 없음', cx + 22, cy + 74, { s: 17, c: MUT }); return; }
    const p = playerInfo(e.code, e.idx);
    fl(e.code, cx + 22, cy + 56, 42, 28);
    const sw = tx(a.line(e), cx + 409 - 22, cy + 72, { w: 900, s: 21, a: 'right' });
    const mx = 409 - 78 - 22 - sw - 12;
    tx(p.name, cx + 78, cy + 64, { f: DISP, s: 28, c: p.legend ? LGOLD : TX, max: mx });
    tx(`${TEAMS[e.code].name} · ${p.pos}${p.legend ? ' · 레전드' : ''}`, cx + 78, cy + 91, { s: 14, c: MUT2, max: mx });
  });
  rr(708, 460, 832, 318, 20, CARD);
  tx('득점 순위', 732, 490, { w: 700, s: 16, c: MUT });
  if (!D.A.top.length) tx('득점 기록이 없어요', 732, 540, { s: 18, c: MUT });
  D.A.top.forEach((e, i) => {
    const ry = 536 + i * 52, p = playerInfo(e.code, e.idx), col = e.code === tr.team ? ACC : TX;
    tx(String(i + 1), 756, ry, { w: 700, s: 21, c: col, a: 'right' });
    fl(e.code, 772, ry - 12, 36, 24);
    const pw = tx(p.name, 822, ry, { w: 500, s: 21, c: p.legend ? LGOLD : col, max: 380 });
    tx(` · ${TEAMS[e.code].name}`, 822 + pw, ry, { s: 21, c: MUT, max: 1330 - 822 - pw });
    tx(`${e.g}골`, 1430, ry, { w: 900, s: 21, c: col, a: 'right' });
    tx(`${e.a}도움`, 1516, ry, { s: 21, c: MUT, a: 'right' });
  });

  // 아래: 전적 + 게임 주소
  x.fillStyle = LINE; x.fillRect(60, 806, 1480, 1.5);
  const rw = tx(`${D.n}전 ${D.w}승${D.d ? ` ${D.d}무` : ''}`, 60, 832, { w: 700, s: 18 });
  tx(` · ${D.gf}득점 ${D.ga}실점`, 60 + rw, 832, { s: 18, c: MUT2 });
  tx(SHARE_URL, 1540, 832, { s: 18, c: MUT, a: 'right' });
  return cv;
}

// 저장: 휴대폰은 공유창(사진 저장·카톡 보내기), 아니면 파일 다운로드
async function saveBlob(blob, name) {
  const file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
  if (file && coarse() && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'share'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'download';
}
