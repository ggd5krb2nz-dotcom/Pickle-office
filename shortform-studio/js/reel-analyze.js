/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 🔍 터진 릴스 뜯어보기 (4단계)
   ─────────────────────────────────────────────────────────────
   · 릴스 링크 + 업종 + 좋아요·댓글·팔로워(선택)를 넣어 분석을 요청하고,
     그 요청을 이 브라우저(localStorage)에 저장합니다.
   · 피클이 실제 릴스를 뜯어 준 결과(JSON)를 '분석 결과 붙여넣기'로 넣으면
     아래 7가지가 채워집니다.
       ① 첫 3초 후킹 ② 장면 구조 ③ 자막·대사 ④ 소리(음성·BGM·효과음)
       ⑤ 댓글 반응 ⑥ 왜 터졌는지 한 줄 결론 ⑦ 업종별 기획안 초안(→ 14단계 위자드)
   · 지표 원칙: 다른 계정의 조회수는 공개 지표로 확정할 수 없으면 비워 두고
     '확인 불가/비공개'로 표시합니다. 판단은 좋아요·댓글·팔로워 대비 반응으로.
   · 결과가 오기 전에도 '기본 구조 프리뷰'(4단계 뼈대)를 보여 줍니다.
   ───────────────────────────────────────────────────────────── */
window.ReelAnalyze = (function () {
  'use strict';

  var KEY = 'sfs.reelreq.v1';
  var DATA = window.REEL_REFS || { categories: ['전체'], refs: [] };
  var CATS = (DATA.categories || ['전체']).filter(function (c) { return c !== '전체'; });

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function S(v) { return v == null ? '' : String(v); }
  function A(v) { return Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]); }
  function O(v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function has(v) { return v != null && String(v).trim() !== '' && !(Array.isArray(v) && !v.length); }
  function nl2br(v) { return esc(v).replace(/\n/g, '<br>'); }
  function ui() { return window.StudioUI || {}; }
  function toast(msg, opts) { if (ui().toast) ui().toast(msg, opts); }
  function trim(v, n) { var s = S(v).trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* ── 저장 ──────────────────────────────────────────────────── */
  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      var arr = JSON.parse(raw || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  var state = { items: read() };
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(state.items)); } catch (e) {}
  }
  function list() {
    return state.items.slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }
  function get(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }
  function newId() { return 'rr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ── 숫자 읽기 ('1.2만' · '57만' · '12,345' · '3.4천') ───────── */
  function num(v) {
    var s = S(v).replace(/[,\s]/g, '');
    if (!s) return null;
    var m = s.match(/^([\d.]+)(만|천|억|k|m)?$/i);
    if (!m) return null;
    var n = parseFloat(m[1]);
    if (isNaN(n)) return null;
    var unit = S(m[2]).toLowerCase();
    if (unit === '만' || unit === 'm') n *= 10000;
    else if (unit === '천' || unit === 'k') n *= 1000;
    else if (unit === '억') n *= 100000000;
    return Math.round(n);
  }
  function reactionOf(item) {
    var m = O((item || {}).metrics || (item || {}).stats);
    var likes = num(m.likes), comments = num(m.comments), followers = num(m.followers);
    if (likes == null || !followers) return null;
    var act = likes + (comments || 0);
    return { rate: Math.round((act / followers) * 1000) / 10, likes: likes, comments: comments || 0, followers: followers };
  }
  function metricChips(item) {
    var m = O((item || {}).metrics || (item || {}).stats);
    var out = [];
    function chip(k, label) {
      var v = S(m[k]);
      if (v) out.push('<span class="rare-chip"><b>' + esc(label) + '</b> ' + esc(v) + '</span>');
      else if (k === 'views') out.push('<span class="rare-chip rare-chip--off"><b>조회수</b> 확인 불가/비공개</span>');
    }
    chip('views', '조회');
    chip('likes', '좋아요');
    chip('comments', '댓글');
    chip('followers', '팔로워');
    var r = reactionOf(item);
    if (r) out.push('<span class="rare-chip rare-chip--rate"><b>팔로워 대비 반응</b> ' + r.rate.toFixed(1) + '%</span>');
    return out.join('');
  }
  var METRIC_NOTE =
    '<div class="rare-metricnote">' +
      '<b>조회수는 확정하지 않습니다.</b> 다른 계정의 조회수는 공개 지표로 확인되지 않으면 비워 두고 <b>확인 불가/비공개</b>로 표시해요. ' +
      '터졌는지는 <b>좋아요·댓글·팔로워 대비 반응</b>으로 판단합니다. 숫자를 모르면 비워 두세요 — 지어내지 않습니다.' +
    '</div>';

  /* ── 요청 폼 ───────────────────────────────────────────────── */
  function openRequest() {
    if (!ui().openModal) { toast('화면을 불러오지 못했어요 · 새로고침해 주세요', { warn: true }); return; }
    var catOptions = CATS.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');

    ui().openModal({
      title: '새 레퍼런스 분석 요청',
      sub: '릴스 링크를 넣으면 피클이 7가지로 뜯어 이 목록에 채워 드려요',
      body: '<div class="rare-form">' +
        '<label class="rare-field">' +
          '<span class="rare-field__k">릴스 링크 <i>*</i></span>' +
          '<input class="input" id="rare-url" type="url" placeholder="https://www.instagram.com/reel/…" autocomplete="off" spellcheck="false" />' +
          '<span class="rare-field__h">인스타그램 릴스 주소를 그대로 붙여 주세요. (프로필에서 공유 → 링크 복사)</span>' +
        '</label>' +
        '<label class="rare-field">' +
          '<span class="rare-field__k">업종</span>' +
          '<select class="input" id="rare-cat">' + catOptions + '</select>' +
          '<span class="rare-field__h">어느 업종에 쓸 구조인지 고르면 초안도 그 업종으로 맞춰 드려요.</span>' +
        '</label>' +
        '<div class="rare-stats">' +
          '<label class="rare-field"><span class="rare-field__k">좋아요</span>' +
            '<input class="input" id="rare-likes" type="text" inputmode="numeric" placeholder="예: 8,200 / 1.2만" /></label>' +
          '<label class="rare-field"><span class="rare-field__k">댓글</span>' +
            '<input class="input" id="rare-comments" type="text" inputmode="numeric" placeholder="예: 310" /></label>' +
          '<label class="rare-field"><span class="rare-field__k">팔로워</span>' +
            '<input class="input" id="rare-followers" type="text" inputmode="numeric" placeholder="예: 2.1만" /></label>' +
          '<label class="rare-field"><span class="rare-field__k">조회수 <em>선택</em></span>' +
            '<input class="input" id="rare-views" type="text" inputmode="numeric" placeholder="모르면 비워 두세요" /></label>' +
        '</div>' +
        '<p class="rare-field__h rare-field__h--block">조회수는 화면에 보이는 값이 있을 때만 적어 주세요. 비워 두면 <b>확인 불가/비공개</b>로 두고 좋아요·댓글·팔로워 대비 반응으로 판단합니다.</p>' +
        '<label class="rare-field">' +
          '<span class="rare-field__k">참고 메모 / 릴스 본문 캡션 <em>추천</em></span>' +
          '<textarea class="textarea" id="rare-note" placeholder="예) 인스타 본문 글 복사해서 붙여넣기 / 첫 3초 손 나오는 장면이 좋았어요 / 이 구조 우리 샵 릴스에 쓰고 싶어요"></textarea>' +
          '<span class="rare-field__h">릴스 본문 캡션을 여기에 붙여넣거나, 챗GPT에 프롬프트를 넘길 때 릴스 캡처 사진 2~3장을 함께 첨부하면 챗GPT가 7가지를 정확하게 분석해 줍니다.</span>' +
        '</label>' +
        '<div class="rare-flow">' +
          '<p class="rare-flow__k">요청하면 이렇게 진행돼요</p>' +
          '<ol>' +
            '<li><b>1</b> 링크·업종·수치를 저장하고 목록에 <b>요청됨</b>으로 쌓아요</li>' +
            '<li><b>2</b> 피클이 영상을 뜯어 <b>7가지</b>(후킹·장면·자막·소리·댓글 반응·한 줄 결론·업종별 초안)를 채워요</li>' +
            '<li><b>3</b> 결과 JSON을 <b>분석 결과 붙여넣기</b>로 넣으면 바로 열려요 (기본 구조 프리뷰는 지금도 보여요)</li>' +
          '</ol>' +
        '</div>' +
      '</div>',
      foot: '<button class="btn btn--line" data-close="1">취소</button>' +
        '<button class="btn btn--soft" data-rare-chatgpt="form">🤖 챗GPT로 분석하기</button>' +
        '<button class="btn btn--primary" data-rare-submit="1">분석 요청 저장</button>'
    });
    setTimeout(function () {
      var el = document.getElementById('rare-url');
      if (el) el.focus();
    }, 80);
  }

  function readForm() {
    return {
      url: S((document.getElementById('rare-url') || {}).value).trim(),
      cat: S((document.getElementById('rare-cat') || {}).value) || CATS[0] || '',
      note: S((document.getElementById('rare-note') || {}).value).trim(),
      metrics: {
        views: S((document.getElementById('rare-views') || {}).value).trim(),
        likes: S((document.getElementById('rare-likes') || {}).value).trim(),
        comments: S((document.getElementById('rare-comments') || {}).value).trim(),
        followers: S((document.getElementById('rare-followers') || {}).value).trim()
      }
    };
  }

  function validUrl(url) {
    if (!url) { toast('릴스 링크를 넣어 주세요', { warn: true }); return false; }
    if (!/^https?:\/\//i.test(url)) { toast('http:// 또는 https:// 로 시작하는 링크를 넣어 주세요', { warn: true }); return false; }
    return true;
  }

  function createRequest(data) {
    var item = {
      id: newId(),
      createdAt: new Date().toISOString(),
      updatedAt: '',
      status: 'requested',
      url: data.url,
      cat: data.cat,
      note: data.note,
      metrics: data.metrics,
      analysis: null
    };
    state.items.push(item);
    write();
    return item;
  }

  function submitRequest() {
    var data = readForm();
    if (!validUrl(data.url)) return;
    var item = createRequest(data);
    if (ui().closeModal) ui().closeModal();
    openDetail(item.id);
    toast('분석 요청을 저장했어요 · 피클이 채우면 여기서 바로 볼 수 있어요', { ms: 3800 });
    if (window.ReelLibrary && window.ReelLibrary.refreshList) window.ReelLibrary.refreshList();
  }

  /* ── 🤖 챗GPT로 분석하기 (피클 토큰 0) ─────────────────────── */
  function chatGptFromForm() {
    var data = readForm();
    if (!validUrl(data.url)) return;
    var item = createRequest(data);
    if (ui().closeModal) ui().closeModal();
    openDetail(item.id);
    if (window.ReelLibrary && window.ReelLibrary.refreshList) window.ReelLibrary.refreshList();
    startChatGpt(item);
  }

  function startChatGpt(item) {
    if (!window.ChatGPTBridge) {
      toast('챗GPT 연동을 불러오지 못했어요 · 새로고침해 주세요', { warn: true });
      return;
    }
    window.ChatGPTBridge.openReel({
      item: item,
      apply: function (obj) { return saveAnalysis(item.id, obj); },
      onSaved: function () {
        openDetail(item.id);
        if (window.ReelLibrary && window.ReelLibrary.refreshList) window.ReelLibrary.refreshList();
        toast('🤖 챗GPT 분석을 넣었어요 · 7가지가 열렸습니다', { ms: 3400 });
      }
    });
  }

  /* ── 분석 결과 정규화 (여러 모양을 받아 줍니다) ──────────────── */
  function normalizeAnalysis(input, item) {
    var root = O(input);
    var a = O(root.analysis && typeof root.analysis === 'object' ? root.analysis : root);
    var out = {
      metrics: {},
      hook3s: { line: '', screen: '', caption: '', why: '' },
      scenes: [],
      captions: { lines: [], note: '' },
      sound: null,
      comments: null,
      verdict: '',
      drafts: []
    };

    ['views', 'likes', 'comments', 'followers'].forEach(function (k) {
      if (has(root[k])) out.metrics[k] = S(root[k]);
      else if (has(O(root.metrics)[k])) out.metrics[k] = S(root.metrics[k]);
      else if (has(O(root.stats)[k])) out.metrics[k] = S(root.stats[k]);
      else if (item && has(O(item.metrics)[k])) out.metrics[k] = S(O(item.metrics)[k]);
    });

    /* ① 첫 3초 후킹 */
    var hk = a.hook3s != null ? a.hook3s : (a.hook || a.first3s);
    if (typeof hk === 'string') out.hook3s.line = hk;
    else if (has(hk)) {
      hk = O(hk);
      out.hook3s = {
        line: S(hk.line || hk.say || hk.text),
        screen: S(hk.screen || hk.visual),
        caption: S(hk.caption || hk.subtitle),
        why: S(hk.why || hk.because || hk.reason)
      };
    } else if (A(a.steps).length && O(a.steps[0]).line) {
      out.hook3s.line = S(O(a.steps[0]).line);
      out.hook3s.why = S(O(a.steps[0]).why);
    }

    /* ② 장면 구조 */
    A(a.scenes && a.scenes.length ? a.scenes : a.steps).forEach(function (s, i) {
      s = (typeof s === 'string') ? { line: s } : O(s);
      out.scenes.push({
        no: S(s.no || s.k || (i + 1)),
        name: S(s.name || s.section || s.beat),
        time: S(s.time || s.len || s.duration),
        line: S(s.line || s.text || s.say),
        why: S(s.why || s.point || s.note)
      });
    });

    /* ③ 자막 · 대사 */
    var cp = a.captions != null ? a.captions : a.lines;
    if (typeof cp === 'string') out.captions.lines = cp.split(/\n+/).filter(Boolean);
    else if (Array.isArray(cp)) out.captions.lines = cp.map(function (x) { return S(O(x).text || x); }).filter(Boolean);
    else if (has(cp)) {
      cp = O(cp);
      out.captions.lines = A(cp.lines || cp.list).map(function (x) { return S(O(x).text || x); }).filter(Boolean);
      out.captions.note = S(cp.note || cp.rule);
    }

    /* ④ 소리 */
    var sd = a.sound != null ? a.sound : a.audio;
    if (typeof sd === 'string' && sd.trim()) out.sound = { voice: '', bgm: '', sfx: '', note: sd };
    else if (has(sd)) {
      sd = O(sd);
      out.sound = {
        voice: S(sd.voice || sd.narration || sd.talking),
        bgm: S(sd.bgm || sd.music),
        sfx: S(sd.sfx || sd.effect),
        note: S(sd.note)
      };
      if (!out.sound.voice && !out.sound.bgm && !out.sound.sfx && !out.sound.note) out.sound = null;
    }

    /* ⑤ 댓글 반응 */
    var cm = a.comments != null ? a.comments : a.comment_reactions;
    if (typeof cm === 'string' && cm.trim()) out.comments = { summary: cm, top: [] };
    else if (has(cm)) {
      cm = O(cm);
      out.comments = {
        summary: S(cm.summary || cm.note || cm.sentiment),
        top: A(cm.top || cm.list || cm.examples).map(function (x) { return S(O(x).text || x); }).filter(Boolean)
      };
      if (!out.comments.summary && !out.comments.top.length) out.comments = null;
    }

    /* ⑥ 한 줄 결론 */
    out.verdict = S(a.verdict || a.conclusion || a.one_line || a.why_hit);

    /* ⑦ 업종별 초안 */
    A(a.drafts || a.plan_drafts || a.ideas).forEach(function (d) {
      if (typeof d === 'string') { out.drafts.push({ cat: '', topic: d, format: '', length: '', hook: '', angle: '' }); return; }
      d = O(d);
      out.drafts.push({
        cat: S(d.cat || d.industry || d.category),
        topic: S(d.topic || d.title || d.idea),
        format: S(d.format),
        length: S(d.length),
        hook: S(d.hook),
        angle: S(d.angle || d.note || d.how)
      });
    });
    if (!out.drafts.length && has(a.plan)) {
      var p = O(a.plan);
      out.drafts.push({
        cat: S(p.cat), topic: S(p.topic || a.title), format: S(p.format),
        length: S(p.length), hook: S(p.hook), angle: S(a.tip)
      });
    }
    return out;
  }

  function saveAnalysis(id, raw) {
    var item = get(id);
    if (!item) return false;
    var obj;
    try { obj = (typeof raw === 'string') ? JSON.parse(raw) : raw; }
    catch (e) { toast('JSON 형식이 아니에요 · ' + e.message, { warn: true, ms: 5200 }); return false; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      toast('분석 결과는 { } 모양 객체여야 해요', { warn: true });
      return false;
    }
    item.analysis = normalizeAnalysis(obj, item);
    item.status = 'completed';
    item.updatedAt = new Date().toISOString();
    write();
    return true;
  }

  /* ── 붙여넣기 ──────────────────────────────────────────────── */
  var SAMPLE_JSON = {
    views: '',
    likes: '8,200',
    comments: '310',
    followers: '2.1만',
    hook3s: {
      line: '첫 3초에 말한 문장 그대로',
      screen: '첫 화면에 보이는 것',
      caption: '첫 자막',
      why: '왜 손을 멈추게 했는지'
    },
    scenes: [{ no: '01', name: '후킹', time: '0~3초', line: '대사', why: '역할' }],
    captions: { lines: ['화면에 남는 자막'], note: '자막 규칙(위치·길이)' },
    sound: { voice: '내레이션·현장음', bgm: 'BGM 분위기·볼륨', sfx: '효과음', note: '' },
    comments: { summary: '댓글에서 반복된 반응', top: ['대표 댓글 1', '대표 댓글 2'] },
    verdict: '왜 터졌는지 한 줄 결론',
    drafts: [{
      cat: '업종', topic: '우리 업종으로 바꾼 주제', format: '알려 주기',
      length: '30초', hook: '손해형', angle: '적용 포인트'
    }]
  };

  function openPaste(id) {
    var item = get(id);
    if (!item) return;
    var current = item.analysis ? JSON.stringify(item.analysis, null, 2) : '';
    ui().openModal({
      title: '분석 결과 붙여넣기',
      sub: '피클이 보내준 분석 JSON을 그대로 넣으면 7가지가 채워져요',
      body: '<div class="rare-form">' +
        '<textarea class="textarea rare-json" id="rare-json" spellcheck="false" placeholder="피클이 보낸 JSON을 여기에 붙여넣으세요">' + esc(current) + '</textarea>' +
        '<details class="rare-jsonhelp"><summary>어떤 모양으로 넣으면 되나요?</summary>' +
          '<pre class="sheet sheet--mini">' + esc(JSON.stringify(SAMPLE_JSON, null, 2)) + '</pre>' +
          '<p class="hint">키 이름은 달라도 됩니다 — hook3s · scenes · captions · sound · comments · verdict · drafts 중 있는 것만 채워요. ' +
          '조회수를 모르면 비우거나 넣지 마세요(확인 불가/비공개로 표시).</p>' +
        '</details>' +
      '</div>',
      foot: '<button class="btn btn--line" data-close="1">취소</button>' +
        '<button class="btn btn--primary" data-rare-paste-save="' + esc(id) + '">채우고 완료로 바꾸기</button>'
    });
  }

  /* ── 상세(7가지) ───────────────────────────────────────────── */
  function sec(no, title, inner, opts) {
    var o = opts || {};
    return '<section class="rare-sec' + (o.missing ? ' is-missing' : '') + '">' +
      '<div class="rare-sec__head"><span class="rare-sec__no">' + esc(no) + '</span>' +
        '<h3>' + esc(title) + '</h3>' + (o.right || '') + '</div>' +
      '<div class="rare-sec__body">' + inner + '</div>' +
    '</section>';
  }
  var MISS = function (what) {
    return '<p class="rare-miss"><span>확인 불가 · 비공개</span>' + esc(what) + '</p>';
  };

  function hookBlock(hk) {
    if (!has(hk.line) && !has(hk.screen) && !has(hk.caption)) {
      return MISS('첫 3초에 쓴 말·화면·자막은 영상을 직접 봐야 알 수 있어요. 화면 캡처나 링크를 보내 주시면 채워 드립니다.');
    }
    var rows = [
      ['말', hk.line, true],
      ['화면', hk.screen, false],
      ['자막', hk.caption, false]
    ].filter(function (r) { return has(r[1]); }).map(function (r) {
      return '<div class="rare-kv"><span>' + esc(r[0]) + '</span><p' + (r[2] ? ' class="is-strong"' : '') + '>' + nl2br(r[1]) + '</p></div>';
    }).join('');
    return rows + (has(hk.why) ? '<div class="rare-why"><b>왜 붙잡았나</b><p>' + nl2br(hk.why) + '</p></div>' : '');
  }

  function sceneBlock(a) {
    if (!a.scenes.length) {
      return '<div class="rare-skel">' +
        '<p class="rare-skel__k">기본 구조 프리뷰 <span>피클이 실제 장면 수·초 단위로 채웁니다</span></p>' +
        ['01 후킹 — 첫 3초에 손을 멈추게 하는 한 문장', '02 문제/공감 — 시청자가 겪은 일을 대신 말하기',
         '03 해결/증거 — 우리 기준·숫자를 화면으로 보여 주기', '04 CTA — 다음 행동 하나로 닫기']
          .map(function (t) { return '<div class="rare-skel__row">' + esc(t) + '</div>'; }).join('') +
      '</div>';
    }
    return '<ol class="rare-scenes">' + a.scenes.map(function (s) {
      return '<li>' +
        '<span class="rare-scenes__no">' + esc(s.no || '') + '</span>' +
        '<div class="rare-scenes__b">' +
          '<p class="rare-scenes__top">' + (has(s.name) ? '<b>' + esc(s.name) + '</b>' : '') +
            (has(s.time) ? '<span>' + esc(s.time) + '</span>' : '') + '</p>' +
          (has(s.line) ? '<p class="rare-scenes__line">' + nl2br(s.line) + '</p>' : '') +
          (has(s.why) ? '<p class="rare-scenes__why">' + nl2br(s.why) + '</p>' : '') +
        '</div>' +
      '</li>';
    }).join('') + '</ol>';
  }

  function captionBlock(a) {
    if (!a.captions.lines.length && !has(a.captions.note)) {
      return MISS('화면에 올라간 자막 문구는 캡처로는 잘리기 쉬워요. 영상을 보면 자막을 그대로 받아 적을 수 있습니다.');
    }
    return (a.captions.lines.length ? '<ul class="rare-lines">' + a.captions.lines.map(function (l) {
      return '<li>“' + esc(l) + '”</li>';
    }).join('') + '</ul>' : '') +
      (has(a.captions.note) ? '<p class="rare-note">' + nl2br(a.captions.note) + '</p>' : '');
  }

  function soundBlock(a) {
    var s = a.sound;
    if (!s) {
      return MISS('소리는 영상을 들어야만 확인됩니다. 링크를 보내 주시면 음성·BGM·효과음을 정리해 드려요. (캡처만으로는 추정하지 않습니다)');
    }
    var rows = [['음성', s.voice], ['BGM', s.bgm], ['효과음', s.sfx]].filter(function (r) { return has(r[1]); })
      .map(function (r) {
        return '<div class="rare-kv"><span>' + esc(r[0]) + '</span><p>' + nl2br(r[1]) + '</p></div>';
      }).join('');
    return rows + (has(s.note) ? '<p class="rare-note">' + nl2br(s.note) + '</p>' : '');
  }

  function commentBlock(a, item) {
    var c = a.comments;
    var head = '<div class="rare-metrics">' + metricChips(item) + '</div>';
    var body = '';
    if (!c) {
      body = MISS('댓글 반응은 릴스 화면에서 직접 확인해야 합니다. 댓글 수·대표 댓글을 알려 주시면 반응을 정리해 드려요.');
    } else {
      if (has(c.summary)) body += '<p class="rare-note">' + nl2br(c.summary) + '</p>';
      if (c.top.length) body += '<ul class="rare-lines rare-lines--quotes">' + c.top.map(function (t) {
        return '<li>“' + esc(t) + '”</li>';
      }).join('') + '</ul>';
    }
    var r = reactionOf(item);
    var foot = r
      ? '<p class="rare-calc">좋아요 ' + esc(String(r.likes)) + ' + 댓글 ' + esc(String(r.comments)) + ' ÷ 팔로워 ' + esc(String(r.followers)) +
        ' = <b>' + r.rate.toFixed(1) + '%</b> · 팔로워 대비 반응으로 봤을 때 ' +
        (r.rate >= 10 ? '매우 높은 편이에요.' : r.rate >= 3 ? '높은 편이에요.' : '무난한 편이에요.') + '</p>'
      : '<p class="rare-calc">좋아요·댓글·팔로워 중 일부만 알려 주시면 <b>팔로워 대비 반응</b>을 계산해 드려요. 조회수는 대신 쓰지 않습니다.</p>';
    return head + body + foot;
  }

  function draftBlock(a, item, applyFn) {
    var attr = applyFn || function (i) { return 'data-rare-plan="' + i + '" data-rare-id="' + esc(item.id) + '"'; };
    if (!a.drafts.length) {
      return MISS('업종별 초안은 분석이 끝나면 채워집니다. 지금 화면에서는 위 장면 구조만으로도 14단계 기획안을 시작할 수 있어요.') +
        '<div class="rare-actions"><button class="btn btn--soft btn--sm" ' + attr(0) + '>기본 구조로 기획안 시작 →</button></div>';
    }
    return '<div class="rare-drafts">' + a.drafts.map(function (d, i) {
      var chips = [
        d.cat && ('<span class="rare-draft__cat">' + esc(d.cat) + '</span>'),
        d.format && ('<span class="rare-chip">' + esc(d.format) + '</span>'),
        d.length && ('<span class="rare-chip">' + esc(d.length) + '</span>'),
        d.hook && ('<span class="rare-chip">' + esc(d.hook) + ' 훅</span>')
      ].filter(Boolean).join('');
      return '<div class="rare-draft">' +
        (chips ? '<div class="rare-draft__top">' + chips + '</div>' : '') +
        '<p class="rare-draft__topic">' + nl2br(has(d.topic) ? d.topic : '(주제 미정)') + '</p>' +
        (has(d.angle) ? '<p class="rare-draft__angle">' + nl2br(d.angle) + '</p>' : '') +
        '<button class="btn btn--primary btn--sm" ' + attr(i) + '>이 초안으로 기획안 만들기 →</button>' +
      '</div>';
    }).join('') + '</div>' +
      '<p class="hint" style="margin-top:8px">버튼을 누르면 14단계 위자드에 주제·형식·길이·훅·레퍼런스가 채워집니다. 업종·브랜드만 우리 걸로 바꿔 쓰세요.</p>';
  }

  function detailBody(item, opts) {
    var o = opts || {};
    var done = item.status === 'completed' && item.analysis;
    var a = done ? item.analysis : {
      metrics: O(item.metrics), hook3s: {}, scenes: [], captions: { lines: [], note: '' },
      sound: null, comments: null, verdict: '', drafts: []
    };
    var req = '<div class="rare-hero">' +
      '<div class="rare-hero__top">' +
        '<span class="pill ' + (done ? 'pill--ok' : 'pill--wait') + '"><i class="pill__dot"></i>' + (done ? '분석 완료' : '요청됨') + '</span>' +
        '<span class="rare-hero__cat">' + esc(item.cat || '업종 미지정') + '</span>' +
        (item.url ? '<a class="rare-hero__url" href="' + esc(item.url) + '" target="_blank" rel="noopener">원본 릴스 열기 ↗</a>' : '') +
      '</div>' +
      '<p class="rare-hero__t">' + esc(done && has(a.verdict) ? trim(a.verdict, 90) : (item.cat ? item.cat + ' 릴스 분석' : '릴스 분석')) + '</p>' +
      '<div class="rare-metrics">' + metricChips(item) + '</div>' +
      (has(item.note) ? '<p class="rare-hero__note">메모 · ' + nl2br(item.note) + '</p>' : '') +
    '</div>';

    var pendingNote = done ? '' :
      '<div class="rare-pending">' +
        '<b>지금은 요청만 저장된 상태예요.</b> 피클이 영상을 뜯어 아래 7가지를 채우면 이 화면이 바로 열립니다. ' +
        '아래 기본 구조는 실제 영상이 아니라 <b>4단계 뼈대</b>입니다.' +
      '</div>';

    var body =
      req + METRIC_NOTE + pendingNote +
      sec('01', '첫 3초 후킹', hookBlock(a.hook3s), { missing: !done || (!has(a.hook3s.line) && !has(a.hook3s.screen) && !has(a.hook3s.caption)) }) +
      sec('02', '장면 구조', sceneBlock(a), { missing: !a.scenes.length }) +
      sec('03', '자막 · 대사', captionBlock(a), { missing: !a.captions.lines.length && !has(a.captions.note) }) +
      sec('04', '소리 (음성 · BGM · 효과음)', soundBlock(a), { missing: !a.sound }) +
      sec('05', '댓글 반응', commentBlock(a, item), { missing: false }) +
      sec('06', '왜 터졌는지 한 줄 결론',
        has(a.verdict) ? '<p class="rare-verdict">' + nl2br(a.verdict) + '</p>'
          : MISS('결론은 장면·자막·소리·댓글을 다 본 뒤 한 줄로 정리합니다. 지금은 근거가 부족해 비워 둡니다.'),
        { missing: !has(a.verdict) }) +
      sec('07', '업종별로 바꿔 쓸 수 있는 기획안 초안', draftBlock(a, item), { missing: !a.drafts.length });

    return body;
  }

  function openDetail(id) {
    var item = get(id);
    if (!item) { toast('분석 요청을 찾지 못했어요', { warn: true }); return; }
    if (!ui().openModal) return;
    var done = item.status === 'completed';
    ui().openModal({
      title: '터진 릴스 뜯어보기',
      sub: (item.cat || '업종 미지정') + ' · ' + (done ? '7가지 분석' : '요청됨 · 기본 구조 프리뷰'),
      body: '<div class="rare-detail">' + detailBody(item) + '</div>',
      foot: '<button class="btn btn--line" data-rare-copy="' + esc(id) + '">요청 문구 복사</button>' +
        '<button class="btn btn--soft" data-rare-chatgpt="' + esc(id) + '">🤖 챗GPT로 분석하기</button>' +
        '<button class="btn btn--soft" data-rare-paste="' + esc(id) + '">분석 결과 붙여넣기</button>' +
        '<button class="btn btn--ghost btn--sm" data-rare-del="' + esc(id) + '">삭제</button>' +
        '<button class="btn btn--primary" data-close="1">닫기</button>'
    });
  }

  /* ── 목록(레퍼런스 화면 안) ─────────────────────────────────── */
  function listHtml() {
    var items = list();
    var head = '<div class="rare-list__head">' +
      '<div><h2 class="rare-list__t">내 분석 요청 <span>' + items.length + '</span></h2>' +
        '<p class="hint">링크만 넣어 두면 피클이 뜯어서 여기에 채웁니다 · 이 브라우저에 저장돼요</p></div>' +
      '<button class="btn btn--soft btn--sm" data-rare-new="1">+ 새 분석 요청</button>' +
    '</div>';

    if (!items.length) {
      return '<section class="rare-list">' + head +
        '<div class="rare-list__empty">' +
          '<p><b>아직 분석 요청이 없어요.</b> 마음에 걸린 릴스 링크를 넣어 보세요. ' +
          '7가지(첫 3초 후킹 · 장면 구조 · 자막·대사 · 소리 · 댓글 반응 · 한 줄 결론 · 업종별 초안)로 뜯어 드립니다.</p>' +
          '<button class="btn btn--line btn--sm" data-rare-new="1">+ 새 레퍼런스 분석 요청하기</button>' +
        '</div>' +
      '</section>';
    }

    return '<section class="rare-list">' + head +
      '<div class="rare-list__grid">' + items.map(function (it) {
        var done = it.status === 'completed';
        var r = reactionOf(it);
        return '<button class="rare-card" data-rare-open="' + esc(it.id) + '">' +
          '<span class="rare-card__top">' +
            '<span class="pill ' + (done ? 'pill--ok' : 'pill--wait') + '">' + (done ? '분석 완료' : '요청됨') + '</span>' +
            '<span class="rare-card__cat">' + esc(it.cat || '업종 미지정') + '</span>' +
          '</span>' +
          '<span class="rare-card__t">' + esc(done && has(it.analysis.verdict) ? trim(it.analysis.verdict, 54) : trim(it.url.replace(/^https?:\/\/(www\.)?/, ''), 46)) + '</span>' +
          '<span class="rare-card__meta">' + (r ? '팔로워 대비 반응 ' + r.rate.toFixed(1) + '%' : (has(O(it.metrics).views) ? '조회 ' + esc(it.metrics.views) : '조회수 확인 불가/비공개')) + '</span>' +
          '<span class="rare-card__go">' + (done ? '7가지 분석 보기' : '기본 구조 프리뷰 보기') + ' →</span>' +
        '</button>';
      }).join('') + '</div>' +
    '</section>';
  }

  function requestText(id) {
    var it = get(id);
    if (!it) return '';
    var m = O(it.metrics);
    var stat = [
      m.likes && ('좋아요 ' + m.likes), m.comments && ('댓글 ' + m.comments),
      m.followers && ('팔로워 ' + m.followers), m.views && ('조회수 ' + m.views)
    ].filter(Boolean).join(' · ');
    return '[터진 릴스 분석 요청]\n' +
      '· 링크: ' + S(it.url) + '\n' +
      '· 업종: ' + S(it.cat || '미지정') + '\n' +
      '· 지표: ' + (stat || '모름 (조회수는 확인 불가/비공개로 두고 좋아요·댓글·팔로워 대비 반응으로 판단)') + '\n' +
      (has(it.note) ? '· 메모: ' + S(it.note) + '\n' : '') +
      '\n피클, 이 릴스를 7가지로 뜯어 주세요.\n' +
      '1) 첫 3초 후킹(말·화면·자막, 왜 멈추게 했는지)\n' +
      '2) 장면 구조(초 단위)\n3) 자막·대사\n4) 소리(음성·BGM·효과음)\n' +
      '5) 댓글 반응(대표 댓글·반응 요약)\n6) 왜 터졌는지 한 줄 결론\n' +
      '7) 업종별로 바꿔 쓸 수 있는 기획안 초안\n' +
      '조회수는 공개 지표로 확정할 수 없으면 비워 두고, 좋아요·댓글·팔로워 대비 반응으로 판단해 주세요. ' +
      '결과는 이 요청의 "분석 결과 붙여넣기"에 그대로 넣을 수 있는 JSON으로 주세요.';
  }

  /* ── 초안 → 14단계 위자드 ──────────────────────────────────── */
  function applyDraft(id, idx) {
    var it = get(id);
    if (!it) return;
    var a = it.analysis || {};
    var d = (a.drafts || [])[parseInt(idx, 10)] || {
      cat: it.cat, topic: (it.cat || '릴스') + ' 레퍼런스 구조', format: '알려 주기', length: '30초', hook: '손해형', angle: ''
    };
    var ref = {
      id: 'analysis-' + it.id,
      title: has(d.topic) ? d.topic : (it.cat + ' 릴스 분석'),
      cat: d.cat || it.cat || '',
      subType: '터진 릴스 분석',
      views: S(O(it.metrics).views),
      fmt: S(d.format), tone: S(d.hook), len: S(d.length),
      tip: S(d.angle || a.verdict),
      plan: { topic: S(d.topic), format: S(d.format), length: S(d.length), hook: S(d.hook) }
    };
    if (ui().closeModal) ui().closeModal();
    if (window.StudioStartFromRef) {
      window.StudioStartFromRef(ref);
    } else {
      toast('위자드를 불러오지 못했어요 · 새로고침해 주세요', { warn: true });
    }
  }

  /* ── 레퍼런스(내장 카드)도 7가지로 보여 주기 ─────────────────── */
  function refAnalysis(r) {
    r = O(r);
    var steps = A(r.steps).map(function (s) {
      s = O(s);
      return { no: S(s.k), name: S(s.name), time: '', line: S(s.line), why: S(s.why) };
    });
    return {
      metrics: { views: S(r.views) },
      hook3s: {
        line: S(r.hook), screen: '', caption: '',
        why: steps.length ? S(steps[0].why) : ''
      },
      scenes: steps,
      captions: { lines: A(r.lines), note: '' },
      sound: null,
      comments: null,
      verdict: S(r.verdict),
      drafts: [{
        cat: S(r.cat), topic: S(O(r.plan).topic), format: S(O(r.plan).format || r.fmt || '알려 주기'),
        length: S(O(r.plan).length || r.len), hook: S(O(r.plan).hook || r.tone), angle: S(r.tip)
      }]
    };
  }

  function refBody(r) {
    var a = refAnalysis(r);
    var item = { id: 'ref-' + S(r.id), status: 'completed', cat: r.cat, url: '', metrics: { views: S(r.views) }, analysis: a, ref: true };
    var hero = '<div class="rare-hero rare-hero--ref" data-cat="' + esc(r.cat) + '">' +
      '<div class="rare-hero__top">' +
        '<span class="rare-hero__cat">' + esc(r.cat) + '</span>' +
        (has(r.subType) ? '<span class="rare-chip">' + esc(r.subType) + '</span>' : '') +
        (has(r.len) ? '<span class="rare-chip">' + esc(r.len) + '</span>' : '') +
      '</div>' +
      '<p class="rare-hero__t">' + nl2br(r.hook) + '</p>' +
      '<p class="rare-hero__src">출처 · ' + esc(r.src || '피클 큐레이션') + (has(r.views) ? ' · 조회 ' + esc(r.views) : ' · 조회수 확인 불가/비공개') + '</p>' +
    '</div>';

    return hero + METRIC_NOTE +
      sec('01', '첫 3초 후킹', hookBlock(a.hook3s), { missing: false }) +
      sec('02', '장면 구조', sceneBlock(a), { missing: !a.scenes.length }) +
      sec('03', '자막 · 대사', captionBlock(a), { missing: !a.captions.lines.length }) +
      sec('04', '소리 (음성 · BGM · 효과음)', soundBlock(a), { missing: !a.sound }) +
      sec('05', '댓글 반응', commentBlock(a, item), { missing: false }) +
      sec('06', '왜 터졌는지 한 줄 결론',
        has(a.verdict) ? '<p class="rare-verdict">' + nl2br(a.verdict) + '</p>' : MISS('아직 한 줄 결론을 정리하지 않았어요. 영상을 보면 채워 드립니다.'),
        { missing: !has(a.verdict) }) +
      sec('07', '업종별로 바꿔 쓸 수 있는 기획안 초안', draftBlock(a, item, function () { return 'data-rref-plan="' + esc(r.id) + '"'; }), { missing: false }) +
      (has(r.tip) && !(a.drafts[0] && S(a.drafts[0].angle) === S(r.tip)) ? '<div class="rare-tipbox"><b>내 업종에 적용한다면</b><p>' + nl2br(r.tip) + '</p></div>' : '');
  }

  /* ── 이벤트 ────────────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var sub = t.closest('[data-rare-submit]');
    if (sub) { e.preventDefault(); submitRequest(); return; }

    var cg = t.closest('[data-rare-chatgpt]');
    if (cg) {
      e.preventDefault();
      var who = cg.getAttribute('data-rare-chatgpt');
      if (who === 'form') { chatGptFromForm(); return; }
      var cgItem = get(who);
      if (!cgItem) { toast('분석 요청을 찾지 못했어요', { warn: true }); return; }
      startChatGpt(cgItem);
      return;
    }

    var nw = t.closest('[data-rare-new]');
    if (nw) { e.preventDefault(); openRequest(); return; }

    var open = t.closest('[data-rare-open]');
    if (open) { e.preventDefault(); openDetail(open.getAttribute('data-rare-open')); return; }

    var paste = t.closest('[data-rare-paste]');
    if (paste) { e.preventDefault(); openPaste(paste.getAttribute('data-rare-paste')); return; }

    var psave = t.closest('[data-rare-paste-save]');
    if (psave) {
      e.preventDefault();
      var id = psave.getAttribute('data-rare-paste-save');
      var raw = (document.getElementById('rare-json') || {}).value || '';
      if (!S(raw).trim()) { toast('붙여넣은 내용이 없어요', { warn: true }); return; }
      if (saveAnalysis(id, raw)) {
        if (ui().closeModal) ui().closeModal();
        openDetail(id);
        toast('분석 결과를 채웠어요 · 7가지가 모두 열렸습니다', { ms: 3200 });
        if (window.ReelLibrary && window.ReelLibrary.refreshList) window.ReelLibrary.refreshList();
      }
      return;
    }

    var cp = t.closest('[data-rare-copy]');
    if (cp) {
      e.preventDefault();
      var txt = requestText(cp.getAttribute('data-rare-copy'));
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          toast('피클에게 보낼 요청 문구를 복사했어요');
        }).catch(function () { toast('복사가 막혔어요 · 길게 눌러 선택해 주세요', { warn: true }); });
      } else {
        toast('복사가 막혔어요 · 길게 눌러 선택해 주세요', { warn: true });
      }
      return;
    }

    var del = t.closest('[data-rare-del]');
    if (del) {
      e.preventDefault();
      var did = del.getAttribute('data-rare-del');
      state.items = state.items.filter(function (x) { return x.id !== did; });
      write();
      if (ui().closeModal) ui().closeModal();
      if (window.ReelLibrary && window.ReelLibrary.refreshList) window.ReelLibrary.refreshList();
      toast('분석 요청을 지웠어요', { ms: 2200 });
      return;
    }

    var plan = t.closest('[data-rare-plan]');
    if (plan) {
      e.preventDefault();
      applyDraft(plan.getAttribute('data-rare-id'), plan.getAttribute('data-rare-plan'));
      return;
    }
  });

  return {
    openRequest: openRequest,
    openDetail: openDetail,
    listHtml: listHtml,
    detailBody: detailBody,
    refBody: refBody,
    refAnalysis: refAnalysis,
    normalizeAnalysis: normalizeAnalysis,
    saveAnalysis: saveAnalysis,
    requestText: requestText,
    count: function () { return state.items.length; }
  };
})();
