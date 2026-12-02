/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 🔥 터진 릴스 레퍼런스 화면
   ─────────────────────────────────────────────────────────────
   · 카드 그리드(9:16) + 검색 + 업종 칩 필터
   · 카드 → 상세 분석(4단계 구조 · 핵심 대사 · 적용 팁)
   · 상세의 [이 구조로 기획안 만들기] → 14단계 위자드로 이동하며
     레퍼런스 · 형식 · 길이 · 훅 스타일을 자동으로 채웁니다.
   ───────────────────────────────────────────────────────────── */
window.ReelLibrary = (function () {
  'use strict';

  var DATA = window.REEL_REFS || { categories: ['전체'], refs: [] };
  var CATS = DATA.categories || ['전체'];
  var REFS = DATA.refs || [];
  var RECO = window.RefReco || null;
  var state = { q: '', cat: '전체', type: '전체' };
  var bound = false;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nl2br(v) { return esc(v).replace(/\n/g, '<br>'); }
  function norm(v) { return String(v == null ? '' : v).toLowerCase().replace(/\s+/g, '').replace(/[.,'"“”‘’]/g, ''); }
  function byId(id) {
    for (var i = 0; i < REFS.length; i++) if (REFS[i].id === id) return REFS[i];
    return null;
  }
  function ui() { return window.StudioUI || {}; }
  function toast(msg, opts) { if (ui().toast) ui().toast(msg, opts); }

  /* ── 검색·필터 ───────────────────────────────────────────── */
  function haystack(r) {
    return [
      r.title, r.hook, r.cat, r.fmt, r.tone, r.src, r.tip,
      (r.tags || []).join(' '),
      (r.lines || []).join(' '),
      (r.steps || []).map(function (s) { return s.name + ' ' + s.line + ' ' + s.why; }).join(' ')
    ].join(' ');
  }
  function typeOf(r) { return String(r.subType || '') || (RECO ? RECO.typeOf(r) : '기준 알려주기형'); }
  function filtered() {
    var q = norm(state.q);
    return REFS.filter(function (r) {
      if (state.cat !== '전체' && r.cat !== state.cat) return false;
      if (state.type !== '전체' && typeOf(r) !== state.type) return false;
      if (!q) return true;
      return norm(haystack(r)).indexOf(q) >= 0;
    });
  }
  function typeCounts() {
    var out = { '전체': REFS.length };
    REFS.forEach(function (r) { var t = typeOf(r); out[t] = (out[t] || 0) + 1; });
    return out;
  }
  function countFor(cat) {
    if (cat === '전체') return REFS.length;
    return REFS.filter(function (r) { return r.cat === cat; }).length;
  }

  /* ── 카드 ────────────────────────────────────────────────── */
  function card(r) {
    var steps = (r.steps || []).map(function (s) {
      return '<i>' + esc(s.k) + ' ' + esc(s.name.split('/')[0]) + '</i>';
    }).join('');
    return '<button class="rref-card" data-rref-open="' + esc(r.id) + '" aria-label="' + esc(r.title) + ' 분석 보기">' +
      '<span class="rref-thumb" data-cat="' + esc(r.cat) + '">' +
        '<span class="rref-thumb__top">' +
          (r.top ? '<span class="rref-badge">TOP</span>' : '<span class="rref-badge rref-badge--ghost">' + esc(r.cat.split('·')[0]) + '</span>') +
          '<span class="rref-views">' + (r.views ? '조회 ' + esc(r.views) : '패턴 분석') + '</span>' +
        '</span>' +
        '<span class="rref-type">' + esc(typeOf(r)) + '</span>' +
        '<span class="rref-hook">' + nl2br(r.hook) + '</span>' +
        '<span class="rref-thumb__foot"><span>' + esc(r.scenes) + '장면 · ' + esc(r.len) + ' · ' + esc(r.fmt) + '</span><span class="rref-play" aria-hidden="true">▶</span></span>' +
      '</span>' +
      '<span class="rref-body">' +
        '<span class="rref-cat">' + esc(r.cat) + '</span>' +
        '<span class="rref-title">' + esc(r.title) + '</span>' +
        '<span class="rref-skel">' + steps + '</span>' +
      '</span>' +
    '</button>';
  }

  function gridHtml() {
    var list = filtered();
    if (!list.length) {
      return '<div class="empty"><div class="empty__icon">🔍</div>조건에 맞는 레퍼런스가 없어요.<br>검색어를 줄이거나 다른 업종을 골라 보세요.</div>';
    }
    return '<div class="rref-grid">' + list.map(card).join('') + '</div>';
  }

  /* ── 화면 ────────────────────────────────────────────────── */
  function render() {
    var main = document.getElementById('main');
    if (!main) return;
    if (ui().setCrumbs) ui().setCrumbs(['터진 릴스 레퍼런스']);
    if (ui().setNav) ui().setNav('reels');
    if (ui().setTopCount) ui().setTopCount('레퍼런스 ' + REFS.length);

    var chips = CATS.map(function (c) {
      var n = countFor(c);
      if (!n) return '';
      return '<button class="rref-chip' + (state.cat === c ? ' is-on' : '') + '" data-rref-cat="' + esc(c) + '">' +
        (c === '전체' ? '전체' : esc(c)) + '<span>' + n + '</span></button>';
    }).join('');

    var tc = typeCounts();
    var typeChips = (RECO ? RECO.TYPES : ['전체']).filter(function (t) { return t === '전체' || tc[t]; })
      .map(function (t) {
        return '<button class="rref-chip rref-chip--type' + (state.type === t ? ' is-on' : '') + '" data-rref-type="' + esc(t) + '">' +
          esc(t) + '<span>' + (tc[t] || 0) + '</span></button>';
      }).join('');

    main.innerHTML = '<div class="wrap rref-wrap">' +
      '<div class="detail__head">' +
        '<div>' +
          '<h1 class="detail__title">🔥 터진 릴스 레퍼런스</h1>' +
          '<p class="detail__sub"><span class="pill pill--soft">피클 큐레이션</span>' +
            '<span>' + REFS.length + '개 구조 · 4단계로 뜯어 둔 라이브러리</span></p>' +
        '</div>' +
        '<button class="btn btn--soft" data-rref-request="1">+ 새 레퍼런스 분석 요청하기</button>' +
      '</div>' +

      '<div class="rref-note">' +
        '<b>인스타를 자동으로 긁어오는 목록이 아니에요.</b> 윤영 님이 보내주신 릴스와 업종별로 검증된 구조를 피클이 ' +
        '<b>01 후킹 → 02 문제/공감 → 03 해결/증거 → 04 CTA</b> 네 단계로 정리해 두는 곳입니다. ' +
        '마음에 드는 카드를 열면 <b>7가지</b>(첫 3초 후킹 · 장면 구조 · 자막·대사 · 소리 · 댓글 반응 · 한 줄 결론 · 업종별 초안)로 볼 수 있어요.' +
      '</div>' +

      '<div id="rare-host">' + (window.ReelAnalyze ? window.ReelAnalyze.listHtml() : '') + '</div>' +

      '<div class="rref-toolbar">' +
        '<label class="rref-search">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="6.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
          '<input id="rref-q" type="search" value="' + esc(state.q) + '" placeholder="캡션·자막·장면·대사로 검색 (예: 견적, 리무빙, 3가지)" autocomplete="off" />' +
        '</label>' +
        '<span class="rref-count" id="rref-count">' + filtered().length + '개</span>' +
      '</div>' +

      '<div class="rref-chips">' + chips + '</div>' +
      '<p class="rref-typelabel">전문직·업종별 레퍼런스 유형</p>' +
      '<div class="rref-chips rref-chips--type">' + typeChips + '</div>' +
      (RECO ? RECO.panelHtml('library', {}, { count: 3 }) : '') +
      '<div id="rref-grid-host">' + gridHtml() + '</div>' +

      '<p class="hint" style="margin-top:18px">조회수는 확인된 사례만 적고, 나머지는 업종 패턴 분석으로 표시합니다 · 실제 영상 지표는 계정에서 확인해 주세요</p>' +
    '</div>';

    bind();
    main.scrollTop = 0;
  }

  function renderGrid() {
    var host = document.getElementById('rref-grid-host');
    if (host) host.innerHTML = gridHtml();
    var c = document.getElementById('rref-count');
    if (c) c.textContent = filtered().length + '개';
  }

  function refreshList() {
    var host = document.getElementById('rare-host');
    if (host && window.ReelAnalyze) host.innerHTML = window.ReelAnalyze.listHtml();
  }

  /* ── 상세 모달 — 7가지 항목 ───────────────────────────────── */
  function openDetail(id) {
    var r = byId(id);
    if (!r) return;

    var steps = (r.steps || []).map(function (s) {
      return '<li class="rref-step">' +
        '<span class="rref-step__k">' + esc(s.k) + '</span>' +
        '<div class="rref-step__b">' +
          '<p class="rref-step__name">' + esc(s.name) + '</p>' +
          '<p class="rref-step__line">' + esc(s.line) + '</p>' +
          '<p class="rref-step__why">' + esc(s.why) + '</p>' +
        '</div>' +
      '</li>';
    }).join('');

    var lines = (r.lines || []).map(function (l) {
      return '<li>' + esc(l) + '</li>';
    }).join('');

    var body = '';
    if (window.ReelAnalyze && window.ReelAnalyze.refBody) {
      body = '<div class="rare-detail">' + window.ReelAnalyze.refBody(r) + '</div>';
    } else {
    body = '<div class="rref-detail">' +
        '<div class="rref-detail__hero" data-cat="' + esc(r.cat) + '">' +
          '<div class="rref-detail__badges">' +
            (r.top ? '<span class="rref-badge">TOP</span>' : '') +
            '<span class="rref-badge rref-badge--ghost">' + esc(r.cat) + '</span>' +
            '<span class="rref-detail__views">' + (r.views ? '조회 ' + esc(r.views) : '패턴 분석') + '</span>' +
          '</div>' +
          '<p class="rref-detail__hook">' + nl2br(r.hook) + '</p>' +
          '<p class="rref-detail__meta">' + esc(r.scenes) + '장면 · ' + esc(r.len) + ' · ' + esc(r.fmt) + ' · ' + esc(r.tone) + ' 훅</p>' +
        '</div>' +

        '<p class="rref-detail__src">출처 · ' + esc(r.src) + (r.views ? ' · 조회 ' + esc(r.views) : '') + '</p>' +

        '<h3 class="rref-h3">4단계 구조</h3>' +
        '<ol class="rref-steps">' + steps + '</ol>' +

        '<h3 class="rref-h3">핵심 대사</h3>' +
        '<ul class="rref-lines">' + lines + '</ul>' +

        '<div class="rref-tipbox">' +
          '<p class="rref-tipbox__t">내 업종에 적용한다면</p>' +
          '<p class="rref-tipbox__d">' + esc(r.tip) + '</p>' +
        '</div>' +

        '<p class="hint" style="margin-top:14px">레퍼런스는 구조만 가져옵니다. 대사·장면은 우리 가게 상황으로 다시 써야 해요.</p>' +
      '</div>';
    }

    if (ui().openModal) {
      ui().openModal({
        title: r.title,
        sub: r.cat + ' · ' + r.len + ' · ' + r.fmt,
        body: body,
        foot: '<button class="btn btn--primary" data-rref-plan="' + esc(r.id) + '">이 구조로 기획안 만들기 →</button>' +
              '<button class="btn btn--line" data-close="1">닫기</button>'
      });
    }
  }

  function openRequest() {
    if (window.ReelAnalyze) { window.ReelAnalyze.openRequest(); return; }
    if (!ui().openModal) { toast('피클 채팅방에 릴스 링크나 캡처를 보내주세요'); return; }
    ui().openModal({
      title: '새 레퍼런스 분석 요청',
      sub: '피클이 4단계로 뜯어서 이 목록에 추가해 드려요',
      body: '<div class="rref-request">' +
        '<p>피클 채팅방에 <b>릴스 링크</b>나 <b>화면 캡처</b>를 보내주시면, 아래 네 단계로 정리해서 여기에 카드로 추가해 드립니다.</p>' +
        '<ol class="rref-reqsteps">' +
          '<li><b>01 후킹</b><span>첫 3초에 무슨 말로 붙잡았는지</span></li>' +
          '<li><b>02 문제/공감</b><span>어떤 상황을 짚어서 공감을 만들었는지</span></li>' +
          '<li><b>03 해결/증거</b><span>무엇을 보여줘서 믿게 했는지</span></li>' +
          '<li><b>04 CTA</b><span>마지막에 뭘 하라고 했는지</span></li>' +
        '</ol>' +
        '<p class="hint">보내실 때 같이 알려 주시면 좋아요 — 어떤 업종에 쓰고 싶은지, 우리 가게 이름</p>' +
      '</div>',
      foot: '<button class="btn btn--primary" data-close="1">알겠어요</button>'
    });
  }

  /* ── 이벤트 ──────────────────────────────────────────────── */
  function bind() {
    if (bound) return;
    bound = true;
    var main = document.getElementById('main');
    var root = document.getElementById('modal-root');

    if (RECO) RECO.setRerender('library', function () { if (document.getElementById('rref-grid-host')) render(); });
    document.addEventListener('reco:open', function (e) {
      if (!document.getElementById('rref-grid-host')) return;
      if (e.detail && e.detail.id) openDetail(e.detail.id);
    });
    document.addEventListener('reco:apply', function (e) {
      if (!document.getElementById('rref-grid-host')) return;
      if (!e.detail || !e.detail.ref) return;
      if (window.StudioStartFromRef) window.StudioStartFromRef(e.detail.ref);
      else toast('위자드를 불러오지 못했어요 · 새로고침해 주세요', { warn: true });
    });

    if (main) {
      main.addEventListener('click', function (e) {
        var cat = e.target.closest('[data-rref-cat]');
        if (cat) { state.cat = cat.getAttribute('data-rref-cat'); render(); return; }
        var typ = e.target.closest('[data-rref-type]');
        if (typ) { state.type = typ.getAttribute('data-rref-type'); render(); return; }
        if (e.target.closest('[data-rref-request]')) { openRequest(); return; }
        var open = e.target.closest('[data-rref-open]');
        if (open) { openDetail(open.getAttribute('data-rref-open')); return; }
      });
      main.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'rref-q') {
          state.q = e.target.value;
          renderGrid();
        }
      });
      main.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && e.target && e.target.id === 'rref-q') {
          if (state.q) { e.target.value = ''; state.q = ''; renderGrid(); }
        }
      });
    }

    if (root) {
      root.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-rref-plan]');
        if (!btn) return;
        var r = byId(btn.getAttribute('data-rref-plan'));
        if (!r) return;
        if (ui().closeModal) ui().closeModal();
        if (window.StudioStartFromRef) window.StudioStartFromRef(r);
        else toast('위자드를 불러오지 못했어요 · 새로고침해 주세요', { warn: true });
      });
    }
  }

  return { render: render, open: openDetail, refreshList: refreshList };
})();
