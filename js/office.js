/* ─────────────────────────────────────────────────────────────
   픽셀 사무실 장면 (Canvas 2D · 외부 라이브러리 없음)
   - 240px 폭의 논리 해상도에 그린 뒤 확대해서 픽셀 느낌 유지
   - 무대 크기에 맞춰 방의 세로 길이(H)가 늘고 줄어듦
   - 캐릭터 상태: idle(대기 중) / working(작성 중) / call(@호출 확인)
   - 세 비서: 피클(민트·오렌지) · 뮤즈(라벤더·네이비) · 지피(스카이·코랄)
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var canvas = document.getElementById('office-canvas');
  var stage = document.getElementById('stage');
  if (!canvas || !stage) return;

  var W = 240;
  var H = 150;

  var view = canvas.getContext('2d');
  var buf = document.createElement('canvas');
  var b = buf.getContext('2d');

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dpr = Math.min(window.devicePixelRatio || 1, 3);

  /* ── 팔레트 ─────────────────────────────────────────────── */
  var C = {
    wall: '#EBDFCC',
    wall1: '#E7DAC6',
    wallTop: '#F4EBDB',
    base: '#C8B394',
    baseTop: '#D6C4A6',
    floor: '#CDA477',
    floorLine: '#BE9169',
    wood: '#B07C48',
    woodLight: '#D2A470',
    woodDark: '#8A5F35',
    metal: '#3B465C',
    metalDark: '#2A3245',
    metalLight: '#5A6982',
    mint: '#20B2AA',
    mintLight: '#5ADCD2',
    mintDark: '#148079',
    orange: '#FF8C42',
    violet: '#8B7CF6',
    violetLight: '#B3A7FF',
    navy: '#242B45',
    navyLight: '#333C5C',
    gold: '#F0C05A',
    sky: '#4FB6DC',
    skyLight: '#96DFF3',
    skyDark: '#2C86AC',
    coral: '#FF7A63',
    coralDark: '#D8503A',
    ink: '#2B3140',
    cream: '#FCF9F2',
    leaf: '#4E9F6B',
    leafDark: '#3B7B52',
    leafLight: '#74C48C',
    pot: '#C9744B',
    sky1: '#151C36',
    sky2: '#2E3C63',
    moon: '#F6E7AF'
  };

  var L = {};
  var stars = [];
  var motes = [];

  (function seed() {
    var i;
    for (i = 0; i < 24; i++) {
      stars.push({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28, s: Math.random() < 0.22 ? 2 : 1 });
    }
    for (i = 0; i < 12; i++) {
      motes.push({ x: Math.random() * W, y: Math.random(), p: Math.random() * 6.28, v: 0.35 + Math.random() * 0.5 });
    }
  })();

  /* ── 그리기 도우미 ──────────────────────────────────────── */
  function px(x, y, w, h, c) {
    b.fillStyle = c;
    b.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function ell(cx, cy, rx, ry, c, alpha) {
    if (alpha !== undefined) b.globalAlpha = alpha;
    b.fillStyle = c;
    var RY = Math.max(1, Math.round(ry));
    var RX = Math.max(1, Math.round(rx));
    for (var dy = -RY; dy <= RY; dy++) {
      var k = 1 - (dy * dy) / (RY * RY + 0.0001);
      var span = Math.round(RX * Math.sqrt(Math.max(0, k)));
      b.fillRect(Math.round(cx - span), Math.round(cy + dy), span * 2 + 1, 1);
    }
    if (alpha !== undefined) b.globalAlpha = 1;
  }

  function rrect(x, y, w, h, r, c) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); r = Math.round(r);
    b.fillStyle = c;
    for (var i = 0; i < h; i++) {
      var inset = 0;
      if (i < r) {
        var d1 = r - i - 1;
        inset = r - Math.floor(Math.sqrt(Math.max(0, r * r - d1 * d1)));
      } else if (i >= h - r) {
        var d2 = i - (h - r);
        inset = r - Math.floor(Math.sqrt(Math.max(0, r * r - d2 * d2)));
      }
      b.fillRect(x + inset, y + i, Math.max(1, w - inset * 2), 1);
    }
  }

  function mix(c1, c2, t) {
    function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
    var a = hex(c1), d = hex(c2);
    var r = Math.round(a[0] + (d[0] - a[0]) * t);
    var g = Math.round(a[1] + (d[1] - a[1]) * t);
    var bl = Math.round(a[2] + (d[2] - a[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  /* ── 캐릭터 상태 ────────────────────────────────────────── */
  var S = {
    pickle: { status: 'idle', until: 0, blinkUntil: 0, nextBlink: 2.4, nextIdle: 16 },
    muse: { status: 'idle', until: 0, blinkUntil: 0, nextBlink: 3.6, nextIdle: 24 },
    gp: { status: 'idle', until: 0, blinkUntil: 0, nextBlink: 3.1, nextIdle: 20 }
  };
  var WHO = ['pickle', 'muse', 'gp'];

  var LABEL = { idle: '대기 중', working: '작성 중', call: '@호출 확인' };

  function paintStatus(who) {
    var st = S[who].status;
    var label = LABEL[st] || LABEL.idle;

    var chip = document.getElementById('chip-' + who);
    if (chip) chip.setAttribute('data-status', st);

    var stateEl = document.getElementById('state-' + who);
    if (stateEl) stateEl.textContent = label;

    var card = document.querySelector('.member[data-who="' + who + '"]');
    if (card) card.setAttribute('data-status', st);

    var cardState = document.getElementById('member-state-' + who);
    if (cardState) cardState.textContent = label;
  }

  function setStatus(who, status, ms) {
    var s = S[who];
    if (!s) return;
    s.status = status;
    s.until = ms ? (performance.now() / 1000 + ms / 1000) : 0;
    if (status === 'idle') {
      s.nextIdle = performance.now() / 1000 + 18 + Math.random() * 22;
    }
    paintStatus(who);
  }

  /* ── 레이아웃 ───────────────────────────────────────────── */
  function computeLayout() {
    L.wall = Math.max(44, Math.min(Math.round(H * 0.45), H - 52));
    L.deskTop = L.wall + Math.round(Math.min(22, (H - L.wall) * 0.33));
    L.charY = L.deskTop + 5;

    /* 책상 3개: 폭 50, 양끝 여백 28, 사이 간격 17 → 28 / 95 / 162 */
    var dw = 50, margin = 28, gap = 17;
    L.desks = [
      { x: margin, w: dw, cx: margin + dw / 2, who: 'pickle', accent: C.mint, glow: 'rgba(90,220,210,0.9)', monitor: 'left' },
      { x: margin + dw + gap, w: dw, cx: margin + dw + gap + dw / 2, who: 'muse', accent: C.violet, glow: 'rgba(179,167,255,0.9)', monitor: 'right' },
      { x: margin + (dw + gap) * 2, w: dw, cx: margin + (dw + gap) * 2 + dw / 2, who: 'gp', accent: C.sky, glow: 'rgba(150,223,243,0.9)', monitor: 'left' }
    ];

    L.win = {
      x: Math.round(W / 2 - 26),
      y: Math.round(L.wall * 0.14),
      w: 52,
      h: Math.max(22, Math.round(L.wall * 0.52))
    };

    /* 벽 장식 · 가구 위치 (폭에 맞춰 배치) */
    L.posterL = 28;
    L.posterR = W - 44;
    L.clock = Math.round(W * 0.70);
    L.coffee = { x: 2, w: 20 };
    L.plantCx = W - 14;
    L.console = { x: Math.round(W / 2 - 12), w: 24 };

    var rugY = Math.min(H - 27, L.deskTop + 32);
    var rugW = Math.min(112, W - 40);
    L.rug = { x: Math.round((W - rugW) / 2), y: rugY, w: rugW, h: 21 };
    L.showRug = rugY >= L.deskTop + 14 && rugY + 8 < H - 4;
  }

  /* ── 배경: 벽과 바닥 ────────────────────────────────────── */
  function drawWall() {
    px(0, 0, W, L.wall, C.wall);
    for (var x = 0; x < W; x += 8) px(x, 0, 4, L.wall, C.wall1);
    for (var dy = 6; dy < L.wall - 8; dy += 7) {
      for (var dx = (dy % 14 === 6 ? 4 : 8); dx < W; dx += 9) px(dx, dy, 1, 1, 'rgba(255,255,255,0.35)');
    }
    px(0, 0, W, 3, C.wallTop);
    px(0, 3, W, 1, 'rgba(255,255,255,0.55)');
    px(0, L.wall - 6, W, 6, C.base);
    px(0, L.wall - 7, W, 1, C.baseTop);
    px(0, L.wall - 1, W, 1, 'rgba(90,62,34,0.10)');
    px(0, L.wall, W, 2, 'rgba(90,62,34,0.14)');
  }

  function drawFloor() {
    px(0, L.wall, W, H - L.wall, C.floor);
    var step = 7;
    for (var y = L.wall + step; y < H; y += step) {
      var row = Math.round((y - L.wall) / step);
      b.globalAlpha = row % 2 ? 0.04 : 0.02;
      px(0, y - step, W, step, row % 2 ? '#FFFFFF' : '#7A4E26');
      b.globalAlpha = 0.40;
      px(0, y, W, 1, C.floorLine);
      b.globalAlpha = 1;
      var off = (row % 2) ? 18 : 0;
      b.globalAlpha = 0.24;
      for (var x = off; x < W; x += 44) px(x, y - step + 1, 1, step - 1, C.floorLine);
      b.globalAlpha = 1;
    }
    for (var i = 0; i < 10; i++) {
      b.globalAlpha = 0.07 * (1 - i / 10);
      px(0, L.wall + 2 + i, W, 1, '#5F3E20');
      b.globalAlpha = 1;
    }
    ell(L.win.x + L.win.w / 2, L.wall + 26, 34, 11, 'rgba(205,238,236,0.13)');
  }

  /* ── 창문 ───────────────────────────────────────────────── */
  function drawWindow(t) {
    var w = L.win;
    px(w.x - 4, w.y - 4, w.w + 8, w.h + 8, '#D8C5A6');
    px(w.x - 3, w.y - 3, w.w + 6, w.h + 6, '#C3AC8B');

    for (var i = 0; i < w.h; i++) px(w.x, w.y + i, w.w, 1, mix(C.sky1, C.sky2, i / Math.max(1, w.h - 1)));

    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var a = 0.25 + 0.6 * Math.abs(Math.sin(t * 0.7 + st.p));
      b.globalAlpha = reduced ? 0.5 : a;
      px(w.x + 2 + st.x * (w.w - 4), w.y + 2 + st.y * (w.h * 0.6), st.s, st.s, '#FBF0C4');
      b.globalAlpha = 1;
    }

    ell(w.x + w.w - 13, w.y + 11, 7, 7, '#FFF3C4', 0.10);
    ell(w.x + w.w - 13, w.y + 11, 4.5, 4.5, C.moon);
    ell(w.x + w.w - 15, w.y + 9, 1.6, 1.6, '#FFFBEA', 0.85);

    var base = w.y + w.h - 1;
    var heights = [8, 13, 6, 10, 15, 7, 11, 5, 12, 8, 14, 6, 9, 11, 7];
    var bx = w.x + 1, n = 0;
    while (bx < w.x + w.w - 1) {
      var bw = Math.min(3 + (n % 3), w.x + w.w - 1 - bx);
      var bh = heights[n % heights.length];
      px(bx, base - bh, bw, bh, '#0E1428');
      for (var wy = base - bh + 2; wy < base - 1; wy += 3) {
        for (var wx = bx + 1; wx < bx + bw - 1; wx += 2) {
          if ((wx + wy + n) % 5 === 0) px(wx, wy, 1, 1, 'rgba(255,214,130,0.6)');
        }
      }
      bx += bw + 2;
      n++;
    }

    px(w.x + Math.floor(w.w / 2) - 1, w.y, 2, w.h, '#C3AC8B');
    px(w.x, w.y + Math.floor(w.h * 0.55), w.w, 2, '#C3AC8B');
    px(w.x - 5, w.y + w.h, w.w + 10, 3, '#DCC9AC');
    px(w.x - 5, w.y + w.h + 3, w.w + 10, 1, '#BFA984');

    b.globalAlpha = 0.09;
    px(w.x + 5, w.y + 4, 1, w.h - 10, '#FFFFFF');
    px(w.x + 7, w.y + 6, 1, w.h - 14, '#FFFFFF');
    b.globalAlpha = 1;
  }

  /* ── 벽 장식 ────────────────────────────────────────────── */
  function poster(x, y, w, h, kind) {
    px(x - 1, y - 1, w + 2, h + 2, '#BFA98B');
    px(x, y, w, h, '#F8F3E8');
    if (kind === 'pickle') {
      ell(x + w / 2, y + h * 0.56, w * 0.25, h * 0.24, C.mint, 0.9);
      ell(x + w / 2 - 3, y + h * 0.5, h * 0.07, h * 0.08, '#FFFFFF');
      ell(x + w / 2 + 3, y + h * 0.5, h * 0.07, h * 0.08, '#FFFFFF');
      px(x + w / 2 - 1, y + h * 0.72, w * 0.14, 1, C.orange);
    } else if (kind === 'muse') {
      ell(x + w / 2, y + h * 0.52, w * 0.23, h * 0.22, C.violetLight, 0.9);
      px(x + w / 2 - 3, y + h * 0.46, 2, 3, '#FFFFFF');
      px(x + w / 2 + 2, y + h * 0.46, 2, 3, '#FFFFFF');
      px(x + w / 2 - 1, y + h * 0.6, 3, 1, C.gold);
      px(x + 3, y + h - 5, w - 6, 1, C.violet, 0.45);
    } else if (kind === 'gp') {
      ell(x + w / 2, y + h * 0.58, w * 0.24, h * 0.23, C.sky, 0.9);
      px(x + w / 2 - 3, y + h * 0.52, 2, 3, '#FFFFFF');
      px(x + w / 2 + 2, y + h * 0.52, 2, 3, '#FFFFFF');
      px(x + w / 2 - 4, y + h * 0.85, w * 0.36, 1, C.coral);
    } else {
      px(x + 3, y + 3, w - 6, 2, C.gold, 0.7);
      for (var r = 0; r < 3; r++) px(x + 4, y + 8 + r * 3, w - 8, 1, '#D9CFBB');
    }
  }

  function drawWallDecor() {
    var top = Math.round(L.wall * 0.26);
    if (L.wall >= 46) {
      poster(L.posterL, top, 20, 18, 'pickle');
      poster(L.posterR, top, 20, 18, 'gp');
    }
    var cxk = L.clock, cyk = top + 8;
    ell(cxk, cyk, 6, 6, '#C7B294', 0.9);
    ell(cxk, cyk, 5, 5, '#F7F2E6');
    px(cxk, cyk - 3, 1, 4, '#5B5346');
    px(cxk, cyk, 3, 1, '#5B5346');
    px(cxk, cyk - 1, 1, 1, '#8B8172');
  }

  /* ── 창 아래 낮은 수납장 ────────────────────────────────── */
  function drawConsole() {
    var x = L.console.x, w = L.console.w, top = L.deskTop - 8;
    ell(x + w / 2, top + 17, w / 2 - 2, 2.5, 'rgba(65,42,20,0.14)');
    px(x - 1, top, w + 2, 2, C.woodLight);
    px(x, top + 2, w, 14, C.wood);
    px(x, top + 2, w, 1, '#C08C56');
    px(x + 2, top + 4, w - 4, 4, C.woodLight);
    px(x + w / 2 - 2, top + 6, 4, 1, C.woodDark);
    px(x + 2, top + 10, w - 4, 4, C.woodLight);
    px(x + w / 2 - 2, top + 12, 4, 1, C.woodDark);
    px(x, top + 15, w, 1, 'rgba(60,38,18,0.18)');
    // 책
    px(x + 3, top - 3, 7, 1, '#D9614F');
    px(x + 3, top - 4, 7, 1, '#F0C05A');
    px(x + 4, top - 5, 6, 1, '#7C9BD1');
    // 미니 화분
    var potX = x + 16;
    px(potX, top - 3, 5, 3, C.pot);
    px(potX, top - 3, 5, 1, '#DB8B60');
    ell(potX + 2.5, top - 6, 3, 2.4, C.leaf);
    ell(potX + 1.5, top - 8, 2, 1.6, C.leafLight);
  }

  /* ── 탕비실(커피) ───────────────────────────────────────── */
  function drawCoffeeCorner(t) {
    var x = L.coffee.x, w = L.coffee.w;
    var top = L.deskTop - 17;

    // 캐비닛
    ell(x + w / 2, top + 17.5, w / 2 - 1, 2.5, 'rgba(65,42,20,0.16)');
    px(x, top, w, 17, C.metal);
    px(x, top, w, 1, C.metalLight);
    px(x + 2, top + 3, w - 4, 5, '#465470');
    px(x + 2, top + 10, w - 4, 5, '#465470');
    px(x + 8, top + 5, 5, 1, C.mintLight);
    px(x + 8, top + 12, 5, 1, C.mintLight);
    px(x + 2, top + 9, w - 4, 1, '#232B3E');
    px(x, top + 16, w, 1, '#232B3E');

    // 커피머신 (에스프레소)
    var mx = x + 3, my = top - 13, mw = 14, mh = 13;
    px(mx, my + 1, mw, mh - 1, '#E3DCCC');
    px(mx, my + 1, mw, 1, '#F7F3EA');
    px(mx + 1, my + 5, mw - 2, 8, '#2A3245');
    px(mx, my, mw - 3, 5, '#D5CCB9');
    px(mx, my, mw - 3, 1, '#F7F3EA');
    px(mx + 2, my + 2, 2, 1, '#FF6B4A');
    px(mx + 5, my + 2, 2, 1, C.mintLight);
    px(mx + 8, my + 2, 1, 1, '#9AA6BA');
    px(mx + 2, my + 6, 5, 1, C.metalLight);
    px(mx + 3, my + 8, 3, 2, '#141A28');
    px(mx + 4, my + 8, 1, 3, '#0A0E16');
    px(mx + 7, my + 9, 5, 2, '#F7F3EA');
    px(mx + 8, my + 8, 3, 1, '#FFFFFF');
    px(mx + mw - 3, my + 4, 3, 4, '#C9C0AD');

    if (!reduced) {
      for (var i = 0; i < 3; i++) {
        var p = ((t * 0.45 + i * 0.33) % 1);
        var sy = my - 1 - p * 8;
        var sx = mx + 5 + i * 2 + Math.sin(p * 6.2 + i) * 1.4;
        b.globalAlpha = (1 - p) * 0.5;
        px(sx, sy, 1, 2, '#F5F9FA');
        b.globalAlpha = 1;
      }
    }
  }

  /* ── 화분 ───────────────────────────────────────────────── */
  function drawPlant(t) {
    var cx = L.plantCx, potTop = L.deskTop - 9;
    ell(cx, potTop + 9, 8, 2, 'rgba(70,45,25,0.16)');
    rrect(cx - 7, potTop, 14, 9, 2, C.pot);
    px(cx - 7, potTop, 14, 2, '#DB8B60');
    px(cx - 5, potTop + 3, 2, 4, 'rgba(255,255,255,0.14)');

    var sway = reduced ? 0 : Math.round(Math.sin(t * 0.9) * 1);
    var leaves = [
      [-8, -16, 4, 3], [-2, -21, 4.5, 3], [5, -23, 4, 3], [9, -17, 3.5, 2.6],
      [-1, -13, 5, 3], [7, -12, 4, 2.6], [-6, -10, 4, 2.6]
    ];
    for (var i = 0; i < leaves.length; i++) {
      var lf = leaves[i];
      var dx = lf[0] + (i % 2 ? sway : -sway);
      var col = i % 3 === 0 ? C.leafDark : (i % 3 === 1 ? C.leaf : '#5CAE78');
      ell(cx + dx, potTop + lf[1], lf[2], lf[3], col);
    }
    px(cx - 3 + sway, potTop - 21, 2, 1, C.leafLight);
    px(cx - 1, potTop - 10, 2, 8, C.leafDark);
  }

  /* ── 러그 & 회의 테이블 ─────────────────────────────────── */
  function drawRug() {
    var r = L.rug;
    rrect(r.x, r.y, r.w, r.h, 9, '#6FB3A2');
    rrect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 8, '#8ACDBD');
    rrect(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 6, '#83C6B6');
    for (var x = r.x + 8; x < r.x + r.w - 6; x += 8) px(x, r.y + 4, 1, 1, 'rgba(255,255,255,0.35)');
    for (var x2 = r.x + 11; x2 < r.x + r.w - 6; x2 += 8) px(x2, r.y + r.h - 5, 1, 1, 'rgba(255,255,255,0.22)');
  }

  function drawMeetingTable(t) {
    var cx = Math.round(W / 2);
    var ty = L.rug.y + 8;

    ell(cx, ty + 9, 15, 3, 'rgba(70,45,25,0.14)');
    px(cx - 8, ty + 3, 2, 7, C.woodDark);
    px(cx + 7, ty + 3, 2, 6, C.woodDark);

    ell(cx, ty + 2, 14, 4.6, '#8A5F35');
    ell(cx, ty + 1, 13, 4, C.wood);
    ell(cx, ty, 12.5, 3.6, C.woodLight);
    ell(cx - 4, ty - 1, 5.5, 1.6, '#E2B98A', 0.75);

    // 컵 두 개
    px(cx - 8, ty - 4, 3, 2, '#FBF6EA');
    px(cx - 8, ty - 4, 3, 1, '#FFFDF7');
    px(cx - 5, ty - 3, 1, 1, '#FBF6EA');
    px(cx + 5, ty - 4, 3, 2, '#FBF6EA');
    px(cx + 8, ty - 3, 1, 1, '#FBF6EA');
    // 노트
    px(cx - 2, ty - 3, 5, 2, '#FFFDF6');
    px(cx - 1, ty - 2, 3, 1, C.mint, 0.5);

    if (!reduced) {
      var p = (t * 0.7) % 1;
      b.globalAlpha = (1 - p) * 0.3;
      px(cx - 7 + Math.sin(p * 6) * 1, ty - 5 - p * 4, 1, 1, '#FFFFFF');
      b.globalAlpha = 1;
    }
  }

  function drawStools() {
    var y = L.rug.y + 17;
    [Math.round(W / 2) - 20, Math.round(W / 2) + 20].forEach(function (cx) {
      ell(cx, y + 2, 4, 1.2, 'rgba(70,45,25,0.12)');
      px(cx - 3, y + 1, 1, 3, C.woodDark);
      px(cx + 2, y + 1, 1, 3, C.woodDark);
      ell(cx, y, 4.5, 2, '#7A5330');
      ell(cx, y - 1, 4, 1.6, '#C99C6F');
    });
  }

  /* ── 책상 ───────────────────────────────────────────────── */
  function drawDeskShadow(d) {
    ell(d.x + d.w / 2, L.deskTop + 24, d.w / 2 - 2, 4, 'rgba(65,42,20,0.14)');
  }

  function drawChair(cx, baseY) {
    ell(cx, baseY - 10, 11, 10, '#333C57');
    ell(cx, baseY - 12, 10, 8, '#3B465F');
    px(cx - 8, baseY - 10, 2, 7, '#2A3145');
    px(cx + 7, baseY - 10, 2, 7, '#2A3145');
    px(cx - 5, baseY - 16, 11, 2, '#4A5572');
  }

  function drawDesk(d) {
    var x = d.x, w = d.w, top = L.deskTop;
    px(x + 5, top + 13, 4, 10, C.woodDark);
    px(x + w - 9, top + 13, 4, 10, C.woodDark);
    px(x - 2, top, w + 4, 4, C.woodLight);
    px(x - 2, top, w + 4, 1, '#E2B98A');
    px(x - 2, top + 3, w + 4, 1, C.woodDark);
    px(x, top + 4, w, 10, C.wood);
    px(x, top + 4, w, 1, '#C08C56');
    px(x + w - 22, top + 6, 18, 5, C.woodLight);
    px(x + w - 15, top + 8, 4, 1, C.woodDark);
    px(x + 3, top + 6, 8, 2, 'rgba(255,255,255,0.16)');
  }

  function drawDeskItems(d) {
    var top = L.deskTop;
    var mx = d.monitor === 'left' ? d.x + 3 : d.x + d.w - 17;

    // 모니터
    px(mx + 6, top - 3, 4, 3, C.metal);
    px(mx + 2, top - 1, 11, 1, C.metalDark);
    px(mx, top - 12, 14, 10, C.metalDark);
    px(mx + 1, top - 11, 12, 7, '#0F1626');
    px(mx + 2, top - 10, 4, 1, d.accent);
    px(mx + 2, top - 8, 7, 1, 'rgba(255,255,255,0.45)');
    px(mx + 2, top - 6, 3, 1, d.accent, 0.8);
    px(mx + 6, top - 6, 4, 1, 'rgba(255,255,255,0.3)');
    ell(mx + 7, top - 8, 9, 7, d.glow, 0.06);

    // 머그컵
    var cx = d.monitor === 'left' ? d.x + d.w - 12 : d.x + 6;
    px(cx, top - 4, 4, 4, '#FBF6EA');
    px(cx + 4, top - 3, 1, 2, '#FBF6EA');
    px(cx + 1, top - 4, 2, 1, d.accent, 0.85);

    // 서류
    px(cx + 6, top - 2, 6, 1, '#FFFDF6');
    px(cx + 6, top - 3, 6, 1, '#EFE6D3');
    px(cx + 7, top - 4, 4, 1, '#FFFDF6');
  }

  /* ── 피클 ───────────────────────────────────────────────── */
  function drawPickle(cx, baseY, t) {
    var s = S.pickle;
    var working = s.status === 'working';
    var calling = s.status === 'call';
    var bob = reduced ? 0 : Math.round(Math.sin(t * 2.1) * 0.9);
    var y = baseY + bob + (calling ? -2 : 0);
    var blink = t < s.blinkUntil;

    if (calling) {
      var p = (Math.sin(t * 5) + 1) / 2;
      ell(cx, y - 12, 17, 15, C.orange, 0.04 + 0.04 * p);
      ell(cx, y - 12, 14, 12, C.orange, 0.05 + 0.05 * p);
    } else {
      ell(cx, y - 12, 14.5, 12.5, C.orange, 0.10);
      ell(cx, y - 12, 11.5, 10, C.orange, 0.06);
    }

    // 몸통
    ell(cx, y - 12, 10, 10, C.mint);
    ell(cx, y - 7, 8.5, 4.5, C.mintDark, 0.22);
    ell(cx - 4, y - 17, 3, 2.4, C.mintLight, 0.6);

    // 귀
    ell(cx - 7, y - 21, 2.8, 3.4, C.mint);
    ell(cx + 7, y - 21, 2.8, 3.4, C.mint);
    ell(cx - 7, y - 21, 1.1, 1.9, C.mintDark, 0.45);
    ell(cx + 7, y - 21, 1.1, 1.9, C.mintDark, 0.45);

    // 팔
    if (working && !reduced) {
      var a = Math.sin(t * 11) > 0 ? 0 : 1;
      px(cx - 11, y - 12 - a, 3, 3, C.mint);
      px(cx + 8, y - 12 - (1 - a), 3, 3, C.mint);
    } else if (calling) {
      px(cx + 9, y - 24, 3, 9, C.mintDark);
      ell(cx + 10.5, y - 25, 2.2, 2, C.mintLight);
      px(cx + 9, y - 16, 3, 2, C.mint);
    } else {
      px(cx - 11, y - 10, 3, 3, C.mint);
      px(cx + 8, y - 10, 3, 3, C.mint);
    }

    // 주둥이 살짝
    ell(cx, y - 8, 5.5, 3.6, C.mintLight, 0.18);

    // 눈
    if (blink) {
      px(cx - 6, y - 14, 4, 1, '#0E4642');
      px(cx + 2, y - 14, 4, 1, '#0E4642');
    } else {
      ell(cx - 4, y - 14, 2.5, 2.7, '#FFFFFF');
      ell(cx + 4, y - 14, 2.5, 2.7, '#FFFFFF');
      var look = working ? 1 : 0;
      px(cx - 5 + look, y - 15, 2, 3, '#123C38');
      px(cx + 3 + look, y - 15, 2, 3, '#123C38');
      px(cx - 4 + look, y - 16, 1, 1, '#FFFFFF');
      px(cx + 4 + look, y - 16, 1, 1, '#FFFFFF');
    }

    // 볼 · 입
    ell(cx - 7.5, y - 8.5, 1.6, 1, C.orange, 0.35);
    ell(cx + 7.5, y - 8.5, 1.6, 1, C.orange, 0.35);

    if (calling) {
      ell(cx, y - 7, 1.8, 2, '#0E4642');
    } else {
      px(cx - 2, y - 8, 1, 1, '#0E4642');
      px(cx - 1, y - 7, 3, 1, '#0E4642');
      px(cx + 2, y - 8, 1, 1, '#0E4642');
    }

    if (calling && !reduced) drawSparkles(cx + 12, y - 25, t, C.orange);
  }

  /* ── 뮤즈 ───────────────────────────────────────────────── */
  function drawMuse(cx, baseY, t) {
    var s = S.muse;
    var working = s.status === 'working';
    var calling = s.status === 'call';
    var bob = reduced ? 0 : Math.round(Math.sin(t * 1.8 + 1.4) * 0.8);
    var y = baseY + bob + (calling ? -1 : 0);
    var blink = t < s.blinkUntil;

    if (calling) {
      var p = (Math.sin(t * 5) + 1) / 2;
      ell(cx, y - 18, 15, 15, C.violet, 0.04 + 0.04 * p);
      ell(cx, y - 18, 12, 12, C.violet, 0.05 + 0.05 * p);
    } else {
      ell(cx, y - 20, 12, 13, C.violet, 0.05);
    }

    // 목
    px(cx - 2, y - 20, 4, 3, '#EFCBB4');

    // 몸통 (네이비 재킷 + 골드 포인트)
    rrect(cx - 9, y - 18, 18, 17, 5, C.navy);
    ell(cx, y - 17, 9.5, 3.2, C.navy);
    px(cx - 9, y - 9, 18, 3, C.navyLight);
    px(cx - 3, y - 18, 6, 3, '#F4EEE3');
    px(cx - 2, y - 15, 4, 2, C.violetLight);
    px(cx - 4, y - 18, 1, 4, C.violetLight, 0.85);
    px(cx + 3, y - 18, 1, 4, C.violetLight, 0.85);
    px(cx - 1, y - 17, 2, 2, C.gold);
    px(cx - 1, y - 12, 2, 2, C.gold);

    // 머리
    ell(cx, y - 26, 8, 8, '#9E92F2');
    px(cx - 8, y - 27, 3, 9, '#9E92F2');
    px(cx + 5, y - 27, 3, 9, '#9E92F2');
    ell(cx, y - 26.5, 5.5, 5.5, '#F6DAC6');
    ell(cx, y - 30.5, 7, 4, '#A99CF7');
    px(cx - 6, y - 30, 2, 5, '#A99CF7');
    px(cx + 4, y - 30, 2, 5, '#A99CF7');

    if (blink) {
      px(cx - 4, y - 26, 3, 1, '#3A2F4E');
      px(cx + 2, y - 26, 3, 1, '#3A2F4E');
    } else {
      px(cx - 4, y - 27, 3, 3, '#33294A');
      px(cx + 2, y - 27, 3, 3, '#33294A');
      px(cx - 4, y - 27, 1, 1, '#FFFFFF');
      px(cx + 3, y - 27, 1, 1, '#FFFFFF');
    }

    ell(cx - 5, y - 23, 1.6, 1, '#F0A98C', 0.45);
    ell(cx + 5, y - 23, 1.6, 1, '#F0A98C', 0.45);
    px(cx - 1, y - 22.5, 2, 1, '#C4696E');

    px(cx + 4, y - 31, 4, 1, C.gold);
    px(cx + 7, y - 30, 1, 2, C.gold);
    px(cx - 7, y - 22, 1, 2, C.gold);

    if (working && !reduced) {
      var a = Math.sin(t * 10) > 0 ? 0 : 1;
      px(cx - 11, y - 14 - a, 3, 4, C.navy);
      px(cx + 8, y - 14 - (1 - a), 3, 4, C.navy);
      px(cx - 11, y - 11 - a, 2, 2, '#EFCBB4');
      px(cx + 9, y - 11 - (1 - a), 2, 2, '#EFCBB4');
    } else if (calling) {
      px(cx + 8, y - 30, 3, 13, C.navy);
      px(cx + 8, y - 26, 3, 1, C.gold);
      ell(cx + 9.5, y - 31, 2.2, 2, '#EFCBB4');
    } else {
      px(cx - 11, y - 13, 3, 6, C.navy);
      px(cx + 8, y - 13, 3, 6, C.navy);
      px(cx - 11, y - 8, 3, 2, '#EFCBB4');
      px(cx + 8, y - 8, 3, 2, '#EFCBB4');
    }

    if (calling && !reduced) drawSparkles(cx + 13, y - 35, t, C.violetLight);
  }

  /* ── 지피 ───────────────────────────────────────────────── */
  function drawGp(cx, baseY, t) {
    var s = S.gp;
    var working = s.status === 'working';
    var calling = s.status === 'call';
    var bob = reduced ? 0 : Math.round(Math.sin(t * 2.4 + 0.6) * 0.9);
    var y = baseY + bob + (calling ? -2 : 0);
    var blink = t < s.blinkUntil;

    if (calling) {
      var p = (Math.sin(t * 5) + 1) / 2;
      ell(cx, y - 12, 17, 15, C.coral, 0.04 + 0.04 * p);
      ell(cx, y - 12, 14, 12, C.coral, 0.05 + 0.05 * p);
    } else {
      ell(cx, y - 12, 14.5, 12.5, C.skyLight, 0.16);
      ell(cx, y - 12, 11.5, 10, C.skyLight, 0.10);
    }

    // 귀 (뾰족한 고양이 귀)
    drawTri(cx - 7, y - 25, y - 18, 2.6, C.sky);
    drawTri(cx + 7, y - 25, y - 18, 2.6, C.sky);
    drawTri(cx - 7, y - 23, y - 19, 1.1, C.coral, 0.75);
    drawTri(cx + 7, y - 23, y - 19, 1.1, C.coral, 0.75);

    // 몸통 (하늘색 · 코랄 스카프)
    ell(cx, y - 11, 10, 9.5, C.sky);
    ell(cx, y - 6.5, 8.5, 4, C.skyDark, 0.22);
    ell(cx - 4, y - 16, 3, 2.4, C.skyLight, 0.55);
    ell(cx, y - 9.5, 6.2, 4.2, C.cream, 0.30);

    // 꼬리 (책상 뒤로 빼꼼)
    px(cx + 9, y - 7, 3, 2, C.skyDark);
    px(cx + 11, y - 9, 2, 3, C.skyDark);

    // 팔
    if (working && !reduced) {
      var a = Math.sin(t * 11) > 0 ? 0 : 1;
      px(cx - 11, y - 11 - a, 3, 3, C.sky);
      px(cx + 8, y - 11 - (1 - a), 3, 3, C.sky);
    } else if (calling) {
      px(cx + 9, y - 24, 3, 9, C.skyDark);
      ell(cx + 10.5, y - 25, 2.2, 2, C.skyLight);
      px(cx + 9, y - 16, 3, 2, C.sky);
    } else {
      px(cx - 11, y - 9, 3, 3, C.sky);
      px(cx + 8, y - 9, 3, 3, C.sky);
    }

    // 스카프
    px(cx - 8, y - 10, 16, 2, C.coral);
    px(cx - 8, y - 10, 16, 1, '#FF9C89');
    px(cx + 2, y - 8, 4, 2, C.coralDark);

    // 눈
    if (blink) {
      px(cx - 6, y - 14, 4, 1, '#1C5468');
      px(cx + 2, y - 14, 4, 1, '#1C5468');
    } else {
      ell(cx - 4, y - 14, 2.4, 2.6, '#FFFFFF');
      ell(cx + 4, y - 14, 2.4, 2.6, '#FFFFFF');
      var look = working ? 1 : 0;
      px(cx - 5 + look, y - 15, 2, 3, '#1C5468');
      px(cx + 3 + look, y - 15, 2, 3, '#1C5468');
      px(cx - 4 + look, y - 16, 1, 1, '#FFFFFF');
      px(cx + 4 + look, y - 16, 1, 1, '#FFFFFF');
    }

    // 볼 · 입
    ell(cx - 7.5, y - 8.5, 1.7, 1, C.coral, 0.40);
    ell(cx + 7.5, y - 8.5, 1.7, 1, C.coral, 0.40);

    if (calling) {
      ell(cx, y - 7, 1.8, 2, '#1C5468');
    } else {
      px(cx - 2, y - 8, 1, 1, '#1C5468');
      px(cx - 1, y - 7, 3, 1, '#1C5468');
      px(cx + 2, y - 8, 1, 1, '#1C5468');
    }

    if (calling && !reduced) drawSparkles(cx + 12, y - 26, t, C.skyLight);
  }

  /* 꼭짓점 위·아래가 뾰족한 픽셀 삼각형(귀) */
  function drawTri(cx, tipY, baseY, halfW, col, alpha) {
    if (alpha !== undefined) b.globalAlpha = alpha;
    var rows = Math.max(1, Math.round(baseY - tipY));
    for (var i = 0; i <= rows; i++) {
      var w = Math.max(1, Math.round(halfW * 2 * (i / rows)));
      px(cx - w / 2, tipY + i, w, 1, col);
    }
    if (alpha !== undefined) b.globalAlpha = 1;
  }

  function drawSparkles(x, y, t, col) {
    for (var i = 0; i < 4; i++) {
      var ang = t * 2 + i * 1.57;
      var r = 3 + Math.sin(t * 3 + i) * 2;
      var sx = x + Math.cos(ang) * r;
      var sy = y + Math.sin(ang) * r * 0.8;
      b.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 4 + i));
      px(sx, sy, 1, 1, col);
      if (i % 2 === 0) px(sx - 1, sy, 3, 1, col);
      b.globalAlpha = 1;
    }
  }

  /* ── 공기 중 먼지 ───────────────────────────────────────── */
  function drawMotes(t) {
    if (reduced) return;
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i];
      var yy = L.wall + ((m.y * (H - L.wall) + t * m.v * 5) % (H - L.wall));
      var xx = m.x + Math.sin(t * 0.6 + m.p) * 2.5;
      b.globalAlpha = 0.08 + 0.08 * Math.abs(Math.sin(t * 0.8 + m.p));
      px(xx, yy, 1, 1, '#FFF6E2');
      b.globalAlpha = 1;
    }
  }

  /* ── 조명 ───────────────────────────────────────────────── */
  function drawLight() {
    var g = b.createRadialGradient(W * 0.5, L.wall * 0.4, 8, W * 0.5, L.wall * 0.4, 118);
    g.addColorStop(0, 'rgba(255,240,208,0.16)');
    g.addColorStop(0.55, 'rgba(255,236,200,0.04)');
    g.addColorStop(1, 'rgba(20,16,30,0.14)');
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);
  }

  /* ── 상태 갱신 ──────────────────────────────────────────── */
  function tickStatus(t) {
    WHO.forEach(function (key) {
      var s = S[key];
      if (s.until && t > s.until) {
        s.status = 'idle';
        s.until = 0;
        s.nextIdle = t + 18 + Math.random() * 26;
        paintStatus(key);
      }
      if (t > s.nextBlink) {
        s.blinkUntil = t + 0.11;
        s.nextBlink = t + 2.2 + Math.random() * 3.6;
      }
      if (!reduced && s.status === 'idle' && t > s.nextIdle) {
        s.status = 'working';
        s.until = t + 2 + Math.random() * 2.2;
        s.nextIdle = s.until + 14 + Math.random() * 18;
        paintStatus(key);
      }
    });
  }

  /* ── 프레임 ─────────────────────────────────────────────── */
  function scene(t) {
    b.clearRect(0, 0, W, H);
    drawWall();
    drawFloor();
    drawWindow(t);
    drawWallDecor();
    drawCoffeeCorner(t);
    drawPlant(t);
    drawConsole();
    if (L.showRug) {
      drawRug();
      drawMeetingTable(t);
      drawStools();
    }

    for (var i = 0; i < L.desks.length; i++) drawDeskShadow(L.desks[i]);

    for (var c = 0; c < L.desks.length; c++) drawChair(L.desks[c].cx, L.charY);
    drawPickle(L.desks[0].cx, L.charY - 3, t);
    drawMuse(L.desks[1].cx, L.charY, t);
    drawGp(L.desks[2].cx, L.charY - 2, t);

    for (var j = 0; j < L.desks.length; j++) {
      drawDesk(L.desks[j]);
      drawDeskItems(L.desks[j]);
    }

    drawMotes(t);
    drawLight();
  }

  /* ── 화면 매핑 / 크기 ───────────────────────────────────── */
  function placeChips() {
    if (!L.desks) return;
    var rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var scale = Math.max(rect.width / W, rect.height / H);
    var ox = (rect.width - W * scale) / 2;
    var oy = (rect.height - H * scale) / 2;

    var chips = [
      { id: 'chip-pickle', x: L.desks[0].cx, y: L.charY - 28 },
      { id: 'chip-muse', x: L.desks[1].cx, y: L.charY - 44 },
      { id: 'chip-gp', x: L.desks[2].cx, y: L.charY - 28 }
    ];
    for (var i = 0; i < chips.length; i++) {
      var el = document.getElementById(chips[i].id);
      if (!el) continue;
      el.style.left = ((ox + chips[i].x * scale) / rect.width * 100).toFixed(2) + '%';
      el.style.top = ((oy + chips[i].y * scale) / rect.height * 100).toFixed(2) + '%';
    }
  }

  function resize() {
    var rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 3);

    var aspect = rect.width / rect.height;
    H = Math.round(W / aspect);
    H = Math.max(96, Math.min(190, H));

    buf.width = W;
    buf.height = H;
    b.imageSmoothingEnabled = false;

    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));

    computeLayout();
    placeChips();
  }

  var last = 0;
  var loopWarned = false;
  function loop(now) {
    /* 한 번 그리기가 실패해도(예: 잠금 화면에서 무대 크기가 0일 때)
       애니메이션 루프가 멈추지 않도록 항상 다음 프레임을 예약합니다. */
    try {
      if (now - last > 1000 / 30 && canvas.width > 1 && canvas.height > 1) {
        last = now;
        var t = now / 1000;
        tickStatus(t);
        scene(t);
        view.imageSmoothingEnabled = false;
        view.clearRect(0, 0, canvas.width, canvas.height);
        view.drawImage(buf, 0, 0, canvas.width, canvas.height);
      }
    } catch (e) {
      if (!loopWarned) {
        loopWarned = true;
        console.warn('[office]', e);
      }
    }
    requestAnimationFrame(loop);
  }

  /* ── 공개 API ───────────────────────────────────────────── */
  window.OfficeScene = {
    setStatus: setStatus,
    call: function (who, ms) { setStatus(who, 'call', ms || 8000); },
    work: function (who, ms) { setStatus(who, 'working', ms || 4000); },
    idle: function (who) { setStatus(who, 'idle'); },
    place: placeChips
  };

  if (window.ResizeObserver) {
    new ResizeObserver(function () { resize(); }).observe(stage);
  } else {
    window.addEventListener('resize', resize);
  }
  window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

  resize();
  WHO.forEach(function (who) { paintStatus(who); });
  requestAnimationFrame(loop);
})();
