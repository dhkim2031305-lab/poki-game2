// 화면 그리기 — teams/2-디자인/ui.md · style-guide.md (시안 preview/index.html 그리기 함수를 가져왔어요)
// 좌표는 "기준 화면 844×390"에 맞춘 가상 픽셀이에요. 화면이 넓으면 VW가 844보다 커져요.
(() => {
  // iOS 15 이하 사파리엔 roundRect가 없어요 → 같은 모양으로 채워 넣어요
  if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { const q = Math.max(0, Math.min(typeof r === 'number' ? r : (r && r[0]) || 0, w / 2, h / 2)); this.moveTo(x + q, y); this.arcTo(x + w, y, x + w, y + h, q); this.arcTo(x + w, y + h, x, y + h, q); this.arcTo(x, y + h, x, y, q); this.arcTo(x, y, x + w, y, q); this.closePath(); };
  }
  const COL = {
    bg: '#0F1116', side: '#0A0B0F', fg: '#F2E3C6', muted: '#B1A599', panel: 'rgba(24,22,26,.94)', frame: '#8C6B32',
    gold: '#D9AE4F', glow: '#FFD166', shot: '#FFE08A', pink: '#FF4FD8', red: '#FF5A5F', amber: '#F4B860',
    btn2: '#2C2A30', hp: '#3DDC97', empty: '#24365A', icon: '#1A1410', adBg: '#2A2218', purple: '#B14DFF', green: '#8EBB2E',
  };
  const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif';

  const UI = { COL, hits: [], x: null, VW: 844, VH: 390 };

  // ---- 기본 도형 ----
  UI.txt = (s, px, py, size, color, align = 'center', weight = 700, maxW, minSize = 9) => {   // minSize: 폭을 넘을 때 줄어드는 글자 크기 아래 끝 (기본 9)
    const x = UI.x; x.font = `${weight} ${size}px ${FONT}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle';
    if (maxW) { const w = x.measureText(s).width; if (w > maxW) { x.font = `${weight} ${Math.max(Math.min(minSize, size), size * maxW / w)}px ${FONT}`; } }
    const pd = x.direction; if (window.I18N && I18N.lang === 'he') x.direction = 'rtl';   // 히브리어: 오른쪽 → 왼쪽 (외침 rtl과 같은 방식)
    x.fillText(s, px, py); x.direction = pd;
  };
  UI.textW = (s, size, weight = 700) => { const x = UI.x; x.font = `${weight} ${size}px ${FONT}`; return x.measureText(s).width; };   // 글자 폭 재기
  // 여러 줄 글자 (폭을 넘으면 줄바꿈)
  UI.para = (s, px, py, size, color, maxW, lineH = size * 1.35, weight = 600) => {
    const x = UI.x; x.font = `${weight} ${size}px ${FONT}`;
    const words = s.split(' '), lines = []; let cur = '';
    const cjk = /[぀-ヿ一-鿿]/.test(s) && words.length < 3;
    if (cjk) { for (const ch of s) { if (x.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch; } }
    else for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    const y0 = py - (lines.length - 1) * lineH / 2;
    lines.forEach((l, i) => UI.txt(l, px, y0 + i * lineH, size, color, 'center', weight));
    return lines.length;
  };
  UI.rr = (px, py, w, h, r, fill, stroke, lw = 2) => {
    const x = UI.x; x.beginPath(); if (x.roundRect) x.roundRect(px, py, w, h, r); else { const q = Math.min(r, w / 2, h / 2); x.moveTo(px + q, py); x.arcTo(px + w, py, px + w, py + h, q); x.arcTo(px + w, py + h, px, py + h, q); x.arcTo(px, py + h, px, py, q); x.arcTo(px, py, px + w, py, q); x.closePath(); }   // iOS 15 이하엔 roundRect가 없어요
    if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); }
  };
  UI.circ = (px, py, r, fill, stroke, lw = 2) => {
    const x = UI.x; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2);
    if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); }
  };
  UI.panel = (px, py, w, h) => UI.nine('ui-panel-a', px, py, w, h, 32, 22, .94, 32, 9) || UI.rr(px, py, w, h, 14, COL.panel, COL.frame, 2);   // 디자인 금 테두리 판 (EDDIE-78 ⑦)
  // 누를 수 있는 곳 등록 (매 프레임 새로)
  UI.hit = (id, px, py, w, h) => UI.hits.push({ id, x: px, y: py, w, h });
  UI.hitAt = (px, py) => { for (let i = UI.hits.length - 1; i >= 0; i--) { const h = UI.hits[i]; if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) return h.id; } return null; };

  // ---- 아이콘 (글자 없이 뜻이 통하게) ----
  const I = UI.I = {
    play(cx, cy, s, c) { const x = UI.x; x.beginPath(); x.moveTo(cx - s * .3, cy - s * .42); x.lineTo(cx + s * .45, cy); x.lineTo(cx - s * .3, cy + s * .42); x.closePath(); x.fillStyle = c; x.fill(); },
    back(cx, cy, s, c) { const x = UI.x; x.beginPath(); x.moveTo(cx + s * .3, cy - s * .38); x.lineTo(cx - s * .35, cy); x.lineTo(cx + s * .3, cy + s * .38); x.closePath(); x.fillStyle = c; x.fill(); },
    heart(cx, cy, s, c) { const x = UI.x; x.save(); x.translate(cx, cy); x.scale(s / 20, s / 20); x.beginPath(); x.moveTo(0, 7); x.bezierCurveTo(-12, -1, -8, -11, 0, -5); x.bezierCurveTo(8, -11, 12, -1, 0, 7); x.fillStyle = c; x.fill(); x.restore(); },
    sword(cx, cy, s, c) { const x = UI.x; x.save(); x.translate(cx, cy); x.rotate(-Math.PI / 4); x.fillStyle = c; x.fillRect(-s * .05, -s * .5, s * .1, s * .7); x.fillRect(-s * .22, s * .18, s * .44, s * .08); x.fillRect(-s * .05, s * .2, s * .1, s * .28); x.restore(); },
    arrow(cx, cy, s, c) { const x = UI.x; x.save(); x.translate(cx, cy); x.rotate(-Math.PI / 4); x.strokeStyle = c; x.fillStyle = c; x.lineWidth = s * .08; x.lineCap = 'round'; x.beginPath(); x.moveTo(-s * .45, 0); x.lineTo(s * .3, 0); x.stroke(); x.beginPath(); x.moveTo(s * .48, 0); x.lineTo(s * .22, -s * .14); x.lineTo(s * .22, s * .14); x.fill(); x.beginPath(); x.moveTo(-s * .45, 0); x.lineTo(-s * .55, -s * .12); x.moveTo(-s * .45, 0); x.lineTo(-s * .55, s * .12); x.stroke(); x.restore(); },
    shield(cx, cy, s, c) { const x = UI.x; x.beginPath(); x.moveTo(cx, cy - s * .45); x.lineTo(cx + s * .38, cy - s * .3); x.quadraticCurveTo(cx + s * .36, cy + s * .25, cx, cy + s * .48); x.quadraticCurveTo(cx - s * .36, cy + s * .25, cx - s * .38, cy - s * .3); x.closePath(); x.fillStyle = c; x.fill(); },
    speed(cx, cy, s, c) { const x = UI.x; x.strokeStyle = c; x.lineWidth = s * .13; x.lineCap = 'round'; for (const d of [-.22, .12]) { x.beginPath(); x.moveTo(cx + d * s - s * .12, cy - s * .3); x.lineTo(cx + d * s + s * .14, cy); x.lineTo(cx + d * s - s * .12, cy + s * .3); x.stroke(); } },
    bolt(cx, cy, s, c) { const x = UI.x; x.beginPath(); x.moveTo(cx + s * .12, cy - s * .5); x.lineTo(cx - s * .28, cy + s * .06); x.lineTo(cx - s * .02, cy + s * .06); x.lineTo(cx - s * .14, cy + s * .5); x.lineTo(cx + s * .28, cy - s * .08); x.lineTo(cx + s * .02, cy - s * .08); x.closePath(); x.fillStyle = c; x.fill(); },
    lock(cx, cy, s, c, open) { const x = UI.x; x.fillStyle = c; x.strokeStyle = c; x.lineWidth = s * .1; x.beginPath(); if (open) x.arc(cx + s * .2, cy - s * .08, s * .16, Math.PI, 0); else x.arc(cx, cy - s * .08, s * .16, Math.PI, 0); x.stroke(); x.fillRect(cx - s * .26, cy - s * .08, s * .52, s * .4); },   // 화면 고정 단추 (닫힌·열린 자물쇠, 2026-12-13)
    pause(cx, cy, s, c) { const x = UI.x; x.fillStyle = c; x.fillRect(cx - s * .28, cy - s * .32, s * .18, s * .64); x.fillRect(cx + s * .1, cy - s * .32, s * .18, s * .64); },
    speaker(cx, cy, s, c, off) { const x = UI.x; x.fillStyle = c; x.beginPath(); x.moveTo(cx - s * .4, cy - s * .14); x.lineTo(cx - s * .18, cy - s * .14); x.lineTo(cx + s * .06, cy - s * .36); x.lineTo(cx + s * .06, cy + s * .36); x.lineTo(cx - s * .18, cy + s * .14); x.lineTo(cx - s * .4, cy + s * .14); x.fill(); x.strokeStyle = c; x.lineWidth = s * .08; x.lineCap = 'round';
      if (off) { x.beginPath(); x.moveTo(cx + s * .18, cy - s * .16); x.lineTo(cx + s * .44, cy + s * .16); x.moveTo(cx + s * .44, cy - s * .16); x.lineTo(cx + s * .18, cy + s * .16); x.stroke(); }
      else { x.beginPath(); x.arc(cx + s * .08, cy, s * .22, -.9, .9); x.stroke(); x.beginPath(); x.arc(cx + s * .08, cy, s * .38, -.9, .9); x.stroke(); } },
    wave(cx, cy, s, c) { const x = UI.x; x.strokeStyle = c; x.lineWidth = s * .09; x.lineCap = 'round'; for (const d of [-.18, .18]) { x.beginPath(); for (let i = 0; i <= 12; i++) { const px = cx - s * .4 + i * s * .8 / 12, py = cy + d * s + Math.sin(i * 1.05) * s * .1; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); } },
    star(cx, cy, s, c) { const x = UI.x; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .2 : s * .48; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fillStyle = c; x.fill(); },
    retry(cx, cy, s, c) { const x = UI.x; x.strokeStyle = c; x.lineWidth = s * .11; x.lineCap = 'round'; x.beginPath(); x.arc(cx, cy, s * .3, -Math.PI * .15, Math.PI * 1.45); x.stroke(); const a = -Math.PI * .15, ex = cx + Math.cos(a) * s * .3, ey = cy + Math.sin(a) * s * .3; x.fillStyle = c; x.beginPath(); x.moveTo(ex + s * .16, ey - s * .02); x.lineTo(ex - s * .1, ey - s * .14); x.lineTo(ex - s * .02, ey + s * .14); x.fill(); },
    flag(cx, cy, s, c) { const x = UI.x; x.fillStyle = c; x.fillRect(cx - s * .32, cy - s * .45, s * .07, s * .9); x.beginPath(); x.moveTo(cx - s * .25, cy - s * .42); x.quadraticCurveTo(cx, cy - s * .52, cx + s * .36, cy - s * .36); x.lineTo(cx + s * .36, cy - s * .02); x.quadraticCurveTo(cx, cy - s * .18, cx - s * .25, cy - s * .06); x.fill(); },
    flags2(cx, cy, s, c) { I.flag(cx - s * .16, cy - s * .06, s * .75, c); I.flag(cx + s * .2, cy + s * .1, s * .75, c); },
    trophy(cx, cy, s, c) { const x = UI.x; x.fillStyle = c; x.beginPath(); x.moveTo(cx - s * .3, cy - s * .4); x.lineTo(cx + s * .3, cy - s * .4); x.quadraticCurveTo(cx + s * .3, cy + s * .08, cx, cy + s * .1); x.quadraticCurveTo(cx - s * .3, cy + s * .08, cx - s * .3, cy - s * .4); x.fill(); x.fillRect(cx - s * .05, cy + s * .08, s * .1, s * .2); x.fillRect(cx - s * .22, cy + s * .28, s * .44, s * .1); x.strokeStyle = c; x.lineWidth = s * .07; x.beginPath(); x.arc(cx - s * .3, cy - s * .22, s * .13, Math.PI * .5, Math.PI * 1.5); x.stroke(); x.beginPath(); x.arc(cx + s * .3, cy - s * .22, s * .13, -Math.PI * .5, Math.PI * .5); x.stroke(); },
    video(cx, cy, s, c) { UI.rr(cx - s * .42, cy - s * .26, s * .6, s * .52, s * .08, c); const x = UI.x; x.beginPath(); x.moveTo(cx + s * .2, cy - s * .04); x.lineTo(cx + s * .44, cy - s * .2); x.lineTo(cx + s * .44, cy + s * .2); x.lineTo(cx + s * .2, cy + s * .04); x.fillStyle = c; x.fill(); },
    check(cx, cy, s, c) { const x = UI.x; x.strokeStyle = c; x.lineWidth = s * .14; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(cx - s * .32, cy); x.lineTo(cx - s * .08, cy + s * .24); x.lineTo(cx + s * .34, cy - s * .26); x.stroke(); },
    globe(cx, cy, s, c) { const x = UI.x; x.strokeStyle = c; x.lineWidth = s * .08; UI.circ(cx, cy, s * .4, null, c, s * .08); x.beginPath(); x.ellipse(cx, cy, s * .16, s * .4, 0, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.moveTo(cx - s * .4, cy); x.lineTo(cx + s * .4, cy); x.stroke(); },
    alien(cx, cy, s, c) { const x = UI.x; x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, s * .36, s * .3, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#0F1116'; x.beginPath(); x.ellipse(cx - s * .14, cy - s * .02, s * .09, s * .12, -.4, 0, Math.PI * 2); x.ellipse(cx + s * .14, cy - s * .02, s * .09, s * .12, .4, 0, Math.PI * 2); x.fill(); x.strokeStyle = c; x.lineWidth = s * .06; x.beginPath(); x.moveTo(cx - s * .12, cy - s * .26); x.lineTo(cx - s * .22, cy - s * .48); x.moveTo(cx + s * .12, cy - s * .26); x.lineTo(cx + s * .22, cy - s * .48); x.stroke(); },
    coin(cx, cy, s, sym, cracked) { UI.circ(cx, cy, s / 2, COL.gold); UI.circ(cx, cy, s / 2 - s * .08, null, '#A07A26', s * .05); UI.txt(sym, cx, cy + 1, s * (sym.length > 1 ? .3 : .5), '#5E420E', 'center', 800);
      if (cracked) { const x = UI.x; x.strokeStyle = '#2A1A08'; x.lineWidth = s * .05; x.beginPath(); x.moveTo(cx - s * .1, cy - s * .5); x.lineTo(cx + s * .04, cy - s * .15); x.lineTo(cx - s * .08, cy + s * .08); x.lineTo(cx + s * .1, cy + s * .5); x.stroke(); } },
    phone(cx, cy, s, c, t) { const x = UI.x; const a = Math.min(1, Math.max(0, Math.sin(t * 1.6) * 1.2 + .2)) * Math.PI / 2; x.save(); x.translate(cx, cy); x.rotate(-a); UI.rr(-s * .22, -s * .4, s * .44, s * .8, s * .07, null, c, s * .05); UI.circ(0, s * .3, s * .03, c); x.restore(); },
  };

  // 버튼
  UI.btnMain = (id, cx, cy, r, icon) => { if (UI.cell('ui-buttons', 0, cx, cy, 2 * r * 512 / 383)) { I[icon](cx, cy, r * 1.05, COL.fg); UI.hit(id, cx - r, cy - r, r * 2, r * 2); return; }   // 디자인 둥근 버튼 (ui-buttons 1칸, 지름 = 칸 .75)
    UI.circ(cx, cy, r, COL.gold); UI.circ(cx, cy, r - 3, null, 'rgba(255,255,255,.35)', 1.5); I[icon](cx, cy, r * 1.05, COL.icon); UI.hit(id, cx - r, cy - r, r * 2, r * 2); };
  UI.btnSub = (id, cx, cy, s, icon, arg) => { if (UI.cell('ui-buttons', 0, cx, cy, s * 512 / 383)) { I[icon](cx, cy, s * .62, COL.fg, arg); UI.hit(id, cx - s / 2, cy - s / 2, s, s); return; }
    UI.rr(cx - s / 2, cy - s / 2, s, s, 12, COL.btn2, '#4A4450', 1.5); I[icon](cx, cy, s * .62, COL.fg, arg); UI.hit(id, cx - s / 2, cy - s / 2, s, s); };
  // 글자 붙은 긴 버튼 (다시하기·이어하기 같은 크기)
  UI.btnWide = (id, cx, cy, w, h, icon, label, kind) => {
    const ad = kind === 'ad';
    const art = UI.nine(kind === 'sub' ? 'ui-panel-b' : 'ui-panel-a', cx - w / 2, cy - h / 2, w, h, 32, 18, 1, 32, 9);   // 디자인 판 (EDDIE-78 ⑦): 다시하기·광고 = 금 테두리, 나머지 = 테두리 없음
    if (art && kind === 'main') { UI.x.save(); UI.x.globalCompositeOperation = 'lighter'; UI.nine('ui-panel-a', cx - w / 2, cy - h / 2, w, h, 32, 18, .45, 32, 9); UI.x.restore(); }   // 다시하기는 테두리를 한 번 더 밝게
    if (!art) UI.rr(cx - w / 2, cy - h / 2, w, h, 14, ad ? COL.adBg : kind === 'main' ? COL.gold : COL.btn2, ad ? COL.gold : kind === 'main' ? null : '#4A4450', ad ? 2.5 : 1.5);
    const ic = kind === 'main' ? (art ? COL.glow : COL.icon) : ad ? COL.gold : COL.fg;
    I[icon](cx - w / 2 + 26, cy, 28, ic);
    // 글자가 길면 두 줄로 (아이콘과 겹치지 않게)
    const col = kind === 'main' ? (art ? COL.glow : COL.icon) : COL.fg, avail = w - 64;
    UI.x.font = `700 14px ${FONT}`;
    if (UI.x.measureText(label).width <= avail) UI.txt(label, cx + 14, cy, 14, col, 'center', 700);
    else UI.para(label, cx + 14, cy, 12, col, avail, 14, 700);
    if (ad) { const b = UI.cell('ui-buttons', 2, cx + w / 2 - 13, cy - h / 2, 26 * 512 / 383); if (!b) UI.rr(cx + w / 2 - 30, cy - h / 2 - 8, 30, 16, 5, COL.gold); UI.txt('AD', cx + w / 2 - (b ? 13 : 15), cy - h / 2, 10, b ? '#FFFFFF' : COL.icon, 'center', 800); }   // AD 배지 = 디자인 붉은 배지
    UI.hit(id, cx - w / 2, cy - h / 2, w, h);
  };
  UI.toggle = (id, px, py, on) => {   // 켜고 끄기: 디자인 금 테두리 판(끔 = 흐리게) + 점(켬 = 금 · 끔 = 남색) (EDDIE-78)
    if (UI.nine('ui-panel-a', px, py, 46, 24, 32, 12, on ? 1 : .55, 32, 9) && UI.dot(on ? 'past' : 'todo', px + (on ? 34 : 12), py + 12, 8)) { UI.hit(id, px - 120, py - 8, 176, 40); return; }
    UI.rr(px, py, 46, 24, 12, on ? COL.gold : '#3A3640'); UI.circ(px + (on ? 34 : 12), py + 12, 9, on ? COL.icon : COL.muted); UI.hit(id, px - 120, py - 8, 176, 40); };
  UI.bar = (px, py, w, h, v, col = COL.glow, prev) => {
    const fi = UI.img['extra/bar-boss-fill'];   // 디자인 막대 (EDDIE-78 ⑨): 판 bar-hp-frame(양 끝 둥근 부분은 그대로, 가운데만 늘림) + 채움 bar-boss-fill을 막대 색으로 (명암은 그대로)
    if (fi?.naturalWidth && UI.nine('bar-hp-frame', px, py, w, h, 90, h / 2, 1, 90, 4)) {
      const ins = Math.max(1.5, h * .16), ih = h - 2 * ins, seg = (val, c) => UI.nine(UI.recolor(fi, c), px + ins, py + ins, Math.max(ih, (w - 2 * ins) * Math.min(1, val)), ih, 55, ih / 2, 1, 55, 4);
      if (prev != null && prev > v) seg(prev, COL.amber); if (v > 0) seg(v, col); return;
    }
    // 예비 도형 (그림이 없을 때만 — EDDIE-60): 막대
    UI.rr(px, py, w, h, h / 2, COL.empty);
    if (prev != null && prev > v) UI.rr(px, py, Math.max(h, w * Math.min(1, prev)), h, h / 2, COL.amber);
    if (v > 0) UI.rr(px, py, Math.max(h, w * Math.min(1, v)), h, h / 2, col);
  };

  // ---- 그림 ----
  UI.img = {};                  // 이름 → Image
  // 디자인 UI 아이콘 (EDDIE-65 8묶음, extra/ui-icons-a~d · ui-buttons 6칸 512, 아이콘 = 칸의 70%): 코드 아이콘 대신 — 그림이 없으면 코드 예비
  UI.cell = (name, frame, cx, cy, size, rot = 0, alpha = 1) => {
    const im = UI.img['extra/' + name]; if (!im || !im.naturalWidth) return false;
    const x = UI.x, cw = im.naturalWidth / 6; x.save(); x.globalAlpha *= alpha; x.translate(cx, cy); if (rot) x.rotate(rot);
    x.drawImage(im, frame * cw, 0, cw, im.naturalHeight, -size / 2, -size / 2, size, size); x.restore(); return true;
  };
  // 가로 한 줄 시트에서 칸 하나 (EDDIE-78 그림: 칸 수가 6이 아닌 시트·직사각형 칸). 그림이 없으면 false → 부른 쪽이 코드 예비
  UI.strip = (name, n, frame, cx, cy, w, h = w, rot = 0, alpha = 1, add = false) => {
    const im = UI.img['extra/' + name]; if (!im || !im.naturalWidth) return false;
    const x = UI.x, cw = im.naturalWidth / n, f = Math.max(0, Math.min(n - 1, frame | 0)); x.save(); x.globalAlpha *= alpha; if (add) x.globalCompositeOperation = 'lighter'; x.translate(cx, cy); if (rot) x.rotate(rot);
    x.drawImage(im, f * cw, 0, cw, im.naturalHeight, -w / 2, -h / 2, w, h); x.restore(); return true;
  };
  // 9칸 자르기 판 (EDDIE-78 ui-panel-a·b 256, 모서리 32 · 보스 막대 판은 좌우만 고정): 모서리는 그대로, 가운데만 늘려요
  UI.nine = (name, px, py, w, h, c = 32, dc = c, alpha = 1, cx = c, ins = 0) => {   // ins: 그림 둘레 투명 여백(px)은 빼고 잘라요
    const im = typeof name === 'string' ? UI.img['extra/' + name] : name; if (!im || !(im.naturalWidth || im.width) || w <= 0 || h <= 0) return false;
    const x = UI.x, W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, cy = c - ins, cx2 = cx - ins, dcx = dc * cx2 / cy, k = Math.min(1, w / (2 * dcx), h / (2 * dc)), dx = dcx * k, dy = dc * k;
    const sx = [ins, cx, W - cx, W - ins], sy = [ins, c, H - c, H - ins], tx = [px, px + dx, px + w - dx, px + w], ty = [py, py + dy, py + h - dy, py + h];
    x.save(); x.globalAlpha *= alpha;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const sw = sx[i + 1] - sx[i], sh = sy[j + 1] - sy[j], tw = tx[i + 1] - tx[i], th = ty[j + 1] - ty[j]; if (sw > 0 && sh > 0 && tw > 0 && th > 0) x.drawImage(im, sx[i], sy[j], sw, sh, tx[i], ty[j], tw + .4, th + .4); }   // +.4: 조각 사이 실금 안 보이게
    x.restore(); return true;
  };  // EDDIE-78 ⑦⑧ 디자인 판·점 — 그림이 없으면 코드 예비
  const alphaOf = f => { const m = /rgba\([^)]*,\s*([\d.]+)\)\s*$/.exec(f || ''); return m ? +m[1] : 1; };
  UI.darkRR = (px, py, w, h, r, fill, stroke, lw) => {   // 어두운 둥근 판: 테두리 있으면 ui-panel-a(금 테두리), 없으면 ui-panel-b · 투명도는 원래 채움 색의 알파
    if (UI.nine(stroke ? 'ui-panel-a' : 'ui-panel-b', px, py, w, h, 32, Math.max(8, r * 1.5), alphaOf(fill), 32, 9)) return;
    UI.rr(px, py, w, h, r, fill, stroke, lw);
  };
  const DOT_F = { past: 0, now: 1, todo: 2, card: 3, load: 4, loadDim: 5 };   // ui-dots 6칸 64: 0 지난(금) · 1 지금(흰 고리) · 2 아직(남색) · 3 카드 점 · 4 로딩 점 · 5 흐린 로딩 점
  UI.dot = (kind, cx, cy, r, alpha = 1) => { const f = DOT_F[kind], d = 2 * r * (f < 3 ? 64 / 40 : 64 / 30); return UI.strip('ui-dots', 6, f, cx, cy, d, d, 0, alpha); };
  UI.disc = (cx, cy, r, alpha = 1) => UI.cell('ui-buttons', 3, cx, cy, 2 * r * 512 / 383, 0, alpha);   // 둥근 어두운 판 = ui-buttons 4칸(원판, 지름 = 칸 .75)


  const ICON_ART = { play: ['a', 0], back: ['a', 1], heart: ['a', 2], sword: ['a', 3], arrow: ['a', 4], shield: ['a', 5], speed: ['b', 0], bolt: ['b', 1], pause: ['b', 2],
    speaker: ['b', 3], wave: ['b', 5], star: ['c', 0], retry: ['c', 1], flag: ['c', 2], trophy: ['c', 3], video: ['c', 4], check: ['c', 5], globe: ['d', 0], alien: ['d', 1], coin: ['d', 2], phone: ['d', 3] };
  for (const [k, [sheet, f]] of Object.entries(ICON_ART)) {
    const code = I[k]; if (!code) continue;
    I[k] = (cx, cy, s, c, arg) => { if (!UI.cell('ui-icons-' + sheet, k === 'speaker' && arg ? 4 : f, cx, cy, s * 1.4)) code(cx, cy, s, c, arg); };
  }
  UI.draw = (name, px, py, w, h) => { const im = UI.img[name]; if (im && im.complete && im.naturalWidth) UI.x.drawImage(im, px, py, w, h); };
  // 장수 전신 (발이 footY)
  UI.hero = (key, cx, footY, h, mo = {}) => {
    const im = UI.img['hero/' + key]; if (!im || !im.naturalWidth) return;
    const x = UI.x, w = im.naturalWidth * h / im.naturalHeight;
    x.save(); x.translate(cx, footY); if (mo.rot) x.rotate(mo.rot); x.scale(mo.flip ? -1 : 1, mo.sy || 1);
    if (mo.alpha != null) x.globalAlpha = mo.alpha; x.drawImage(im, -w / 2, -h, w, h); x.restore();
  };
  // ---- iOS·옛 사파리 대응: canvas filter가 없으면 같은 모양을 다른 방법으로 (팀장 "iOS라 안 돌아간다") ----
  // 검사 결과는 UI.FILTER_OK. 주소에 ?nofilter 를 붙이면 일부러 없는 척해서 시험할 수 있어요
  UI.FILTER_OK = (() => { try { if (/[?&]nofilter/.test(location.search)) return false; const c = document.createElement('canvas').getContext('2d'); c.filter = 'brightness(2)'; return c.filter === 'brightness(2)'; } catch { return false; } })();
  const tintCache = new WeakMap();
  // 그림 모양 그대로 한 색으로 칠한 사본 (그림자 = 검정, 외곽선 = 몸 색) — 그림·색마다 한 번만 만들어요
  // 명암은 그대로 두고 색만 바꿔요 (막대 채움 등) — 그림마다·색마다 한 번 만들어 둬요
  const recolorCache = new WeakMap();
  UI.recolor = (im, color) => {
    let m = recolorCache.get(im); if (!m) recolorCache.set(im, m = {}); if (m[color]) return m[color];
    const c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'color'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); return (m[color] = c);
  };
  UI.tinted = (im, color) => {
    let m = tintCache.get(im); if (!m) tintCache.set(im, m = {});
    if (m[color]) return m[color];
    const c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return (m[color] = c);
  };
  // 색상 돌리기(hue-rotate)를 픽셀로 (filter가 없을 때, 그림마다 한 번)
  UI.hueRotate = (im, deg) => {
    const c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    const g = c.getContext('2d');
    if (UI.FILTER_OK) { g.filter = `hue-rotate(${deg}deg)`; g.drawImage(im, 0, 0); }
    else {
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data, a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
      const M = [.213 + co * .787 - si * .213, .715 - co * .715 - si * .715, .072 - co * .072 + si * .928,
        .213 - co * .213 + si * .143, .715 + co * .285 + si * .140, .072 - co * .072 - si * .283,
        .213 - co * .213 - si * .787, .715 - co * .715 + si * .715, .072 + co * .928 + si * .072];
      for (let i = 0; i < p.length; i += 4) { const r = p[i], gg = p[i + 1], b = p[i + 2]; p[i] = r * M[0] + gg * M[1] + b * M[2]; p[i + 1] = r * M[3] + gg * M[4] + b * M[5]; p[i + 2] = r * M[6] + gg * M[7] + b * M[8]; }
      g.putImageData(d, 0, 0);
    }
    c.naturalWidth = c.width; c.naturalHeight = c.height; return c;
  };
  const blitCrops = new WeakMap();
  function cropBlit(im, x, y, w, h) {
    let cells = blitCrops.get(im);
    if (!cells) blitCrops.set(im, cells = new Map());
    const key = [x, y, w, h].join('/');
    if (cells.has(key)) return cells.get(key);
    const c = document.createElement('canvas');
    c.width = Math.round(w); c.height = Math.round(h);
    c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, c.width, c.height);
    cells.set(key, c);
    return c;
  }
  // 한 칸 그리기: 그림자(검정)·맞음 흰 번쩍·몸 색 외곽선을 filter 있든 없든 같은 모양으로
  function blit(x, im, sx, sy, sw, sh, dx, dy, dw, dh, mo, bright = 2.4) {
    // 필터 없는 기기에서도 큰 시트의 색칠 사본은 쓸 칸만 만들어요.
    if (!UI.FILTER_OK && (mo.shadow || mo.white || mo.edge) && (im.naturalWidth || im.width) > 4096 && sw <= 4096) {
      im = cropBlit(im, sx, sy, sw, sh);
      sx = sy = 0; sw = im.width; sh = im.height;
    }
    if (mo.shadow) { if (UI.FILTER_OK) { x.filter = 'brightness(0)'; x.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); } else x.drawImage(UI.tinted(im, '#000'), sx, sy, sw, sh, dx, dy, dw, dh); return; }
    if (mo.white) {
      if (UI.FILTER_OK) { x.filter = `brightness(${bright})`; x.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); }
      else { x.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); x.globalCompositeOperation = 'lighter'; x.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); x.globalAlpha *= .7; x.drawImage(UI.tinted(im, '#fff'), sx, sy, sw, sh, dx, dy, dw, dh); }
      return;
    }
    if (mo.edge) {
      if (UI.FILTER_OK) { x.filter = `drop-shadow(0 0 1.5px ${mo.edge}) drop-shadow(0 0 0.5px ${mo.edge})`; x.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); }
      else { const t = UI.tinted(im, mo.edge), o = 1.4; for (const [ox, oy] of [[-o, 0], [o, 0], [0, -o], [0, o]]) x.drawImage(t, sx, sy, sw, sh, dx + ox, dy + oy, dw, dh); x.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); }
      return;
    }
    x.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  UI.blit = blit;
  const begin = (x, cx, footY, mo) => {
    x.save(); x.translate(cx + (mo.ox || 0), footY + (mo.oy || 0)); if (mo.shadow) { x.transform(1, 0, -0.55, -0.3, 0, 0); x.globalAlpha = mo.shadow; } if (mo.rot) x.rotate(mo.rot);
    x.scale((mo.flip ? -1 : 1) * (mo.sx || 1), mo.sy || 1); if (mo.alpha != null && !mo.shadow) x.globalAlpha = mo.alpha;
  };
  // 동작 시트: 7칸 가로 한 줄, 발은 칸 아래 2px, 서 있는 키 = 칸 높이 × 124/160 (style-guide.md)
  // 칸 크기는 그림에서 읽어요 (지금 116×93, 키 약 72px) · 0 서기 · 1~4 걷기 · 5 공격 준비 · 6 공격
  UI.frame = (key, f, cx, footY, h, mo = {}) => {
    const im = UI.img['sheet/' + key]; if (!im || !im.naturalWidth) return;
    const x = UI.x, cw = im.naturalWidth / 7, ch = im.naturalHeight, k = h / (ch * 124 / 160);   // 디자인팀 권장식
    begin(x, cx, footY, mo);
    blit(x, im, f * cw, 0, cw, ch, -cw * k / 2, -(ch - 2) * k, cw * k, ch * k, { white: mo.white }, 2.2); x.restore();
  };
  // 8방향 몸 (7차): 5칸 = 아래·오른쪽아래·오른쪽·오른쪽위·위, 왼쪽은 좌우 뒤집기. 서 있는 키 = 칸 높이 × 0.875, 발 = 칸 아래 칸 높이 × 0.03125 (칸 크기는 그림에서 읽어요)
  // folder = 'dir'(5칸, 서기) 또는 'walk'(10칸, 방향마다 걷기 A·B) · 16방향 그림은 9칸·18칸 (칸 수는 폭÷높이로 읽어요)
  UI.dirBody = (key, cell, cx, footY, h, mo = {}, folder = 'dir') => {
    const im = UI.img[folder + '/' + key]; if (!im || !im.naturalWidth) return false;
    const x = UI.x, cols = Math.round(im.naturalWidth / im.naturalHeight), cw = im.naturalWidth / (folder === 'walk' ? (cols >= 18 ? 18 : 10) : folder === 'react2' ? cols : (cols >= 9 ? 9 : 5)), ch = im.naturalHeight, k = h / (ch * 112 / 128);
    begin(x, cx, footY, mo);
    blit(x, im, cell * cw, 0, cw, ch, -cw * k / 2, -(ch - ch * 0.03125) * k, cw * k, ch * k, { shadow: mo.shadow, white: mo.white }, 2.2); x.restore();   // 발 = 칸 아래 칸 높이×0.03125
    return true;
  };
  UI.sprite = (name, cx, footY, h, mo = {}) => {
    const im = UI.img[name]; if (!im || !im.naturalWidth) return;
    const x = UI.x, w = im.naturalWidth * h / im.naturalHeight;
    begin(x, cx, footY, mo);
    blit(x, im, 0, 0, im.naturalWidth, im.naturalHeight, -w / 2, -h, w, h, mo); x.restore();   // 피격 뒤 몸 색 외곽선 = mo.edge
  };
  // 칸 시트 한 칸 (외계인 8방향 11차: 15칸 = 방향 5 × 서기·A·B) · h = 칸 높이, 발 = 칸 아래에서 칸 높이 × 0.03125
  UI.cellSprite = (name, n, cell, cx, footY, h, mo = {}) => {
    const im = UI.img[name]; if (!im || !im.naturalWidth) return false;
    const x = UI.x, cw = im.naturalWidth / n, ch = im.naturalHeight, w = h * cw / ch;
    begin(x, cx, footY, mo);
    blit(x, im, cell * cw, 0, cw, ch, -w / 2, -h * (1 - 0.03125), w, h, mo); x.restore();
    return true;
  };
  UI.flag = (iso, px, py, w, h) => { UI.draw('flag/' + iso, px, py, w, h); UI.x.strokeStyle = 'rgba(0,0,0,.5)'; UI.x.lineWidth = 1; UI.x.strokeRect(px, py, w, h); };   // 게임 2 국기는 테두리가 그림에 없어요 — 코드 선 그대로
  UI.money = (c, m) => c.sym + (Math.max(0, m)).toFixed(1);
  UI.stars = t => { const x = UI.x; for (let i = 0; i < 70; i++) { const sx = (i * 137.5 + t * (6 + i % 5 * 3)) % UI.VW, sy = (i * 71.3) % UI.VH; x.globalAlpha = .25 + (i % 4) * .15; if (!UI.dot('card', sx, sy, i % 7 ? 1 : 1.6)) UI.circ(sx, sy, i % 7 ? 1 : 1.6, '#fff'); } x.globalAlpha = 1; };

  window.UI = UI;
})();
