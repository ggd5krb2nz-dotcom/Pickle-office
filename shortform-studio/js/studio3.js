/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 3단계 모듈
   ─────────────────────────────────────────────────────────────
   ① 14단계 위자드 : 선택지 카드 + 직접 입력 + 말로 하기(음성 인식)
   ② 대본 5단계 생성 진행 표시 · 미리보기(시뮬레이션)
   ③ 대본 인라인 수정 표 (시간·자막 자동 재계산)
   ④ 훅 바꾸기 (5유형 · 비교표 · 앞 장면 재작성)
   ⑤ 촬영·편집 외주서 / 규격·검사 탭
   app.js 가 window.Studio3 로 불러 씁니다.
   ───────────────────────────────────────────────────────────── */
window.Studio3 = (function () {
  'use strict';

  var API = {
    toast: function () {},
    copyText: function () {},
    openModal: function () {},
    closeModal: function () {},
    current: function () { return null; },
    rerender: function () {},
    savePlan: function () { return false; },
    goSaved: function () {}
  };

  function init(opts) {
    if (opts) Object.keys(opts).forEach(function (k) { if (opts[k] != null) API[k] = opts[k]; });
  }

  /* ── 유틸 ─────────────────────────────────────────────────── */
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
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(d) { d = d || new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function trim(v, n) { var s = S(v).trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function firstClause(v, n) {
    var s = S(v).trim().split(/[,.\n·]/)[0].trim();
    return trim(s || S(v).trim(), n || 16);
  }
  function hasBatchim(w) {
    var s = S(w).trim();
    if (!s) return false;
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return false;
    return (c - 0xAC00) % 28 !== 0;
  }
  function josa(w, pair) {
    var p = pair.split('/');
    return S(w) + (hasBatchim(w) ? p[0] : p[1]);
  }
  function josaRo(w) {
    var s = S(w).trim();
    var c = s.charCodeAt(s.length - 1);
    var batchim = (c >= 0xAC00 && c <= 0xD7A3) ? (c - 0xAC00) % 28 : 0;
    return S(w) + ((batchim === 0 || batchim === 8) ? '로' : '으로');
  }
  function planOf(item) { return O((item || {}).plan); }
  function summaryOf(item) {
    var p = planOf(item);
    return (typeof p.summary === 'string') ? { core_message: p.summary } : O(p.summary);
  }
  function lengthSec(item) {
    var m = S(O((item || {}).brief).length).match(/\d+/);
    return m ? Math.max(10, parseInt(m[0], 10)) : 30;
  }

  /* ════════════════════════════════════════════════════════════
     ① 14단계 위자드 — 선택지 카드 · 직접 입력 · 말로 하기
     ════════════════════════════════════════════════════════════ */
  var CHOICE_EMOJI = { '손해형': '⚠️', '공감형': '🤝', '지적형': '🧐', '수치형': '🔢', '비밀형': '🤫', 'AI 추천': '🥒' };

  function stepNoteHtml(step) {
    var n = step && step.note;
    if (!n) return '';
    var title = S(n.title), body = S(n.body), items = A(n.items);
    return '<div class="qnote">' +
      (title ? '<p class="qnote__t">' + esc(title) + '</p>' : '') +
      (body ? '<p class="qnote__d">' + esc(body) + '</p>' : '') +
      (items.length ? '<ul class="qnote__list">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
    '</div>';
  }

  function wizardBody(step, value) {
    var v = S(value);
    var cards = '';
    var label = '';

    function cardOf(o) {
      var on = v === o.v;
      return '<button type="button" class="choice' + (on ? ' is-on' : '') + '" data-choose="' + esc(o.v) + '">' +
        '<span class="choice__emoji">' + (o.e || '') + '</span>' +
        '<span><span style="display:block">' + esc(o.v) + '</span>' +
        (o.d ? '<span style="display:block;font-size:11.8px;font-weight:500;color:' + (on ? '#7A6BE0' : '#8D89A3') + ';margin-top:1px">' + esc(o.d) + '</span>' : '') +
        '</span>' +
        '<span class="choice__check"><svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M5 12.6l4.2 4.2L19 7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
      '</button>';
    }

    if (step.type === 'choice') {
      label = '선택지 카드 <span>고르면 아래 칸에 그대로 들어가요 · 고쳐도 됩니다</span>';
      var groups = [];
      step.options.forEach(function (o) {
        var g = S(o.g);
        var last = groups[groups.length - 1];
        if (!last || last.g !== g) groups.push({ g: g, items: [o] });
        else last.items.push(o);
      });
      cards = groups.map(function (gr) {
        return (gr.g ? '<p class="choices__group">' + esc(gr.g) + '</p>' : '') +
          '<div class="choices' + (gr.items.length > 1 ? ' choices--grid' : '') + '">' + gr.items.map(cardOf).join('') + '</div>';
      }).join('');
    } else if (step.suggests && step.suggests.length) {
      label = '선택지 카드 <span>하나를 고르면 아래 칸에 들어가요 · 여러 개는 이어서 누르면 됩니다</span>';
      cards = '<div class="choices choices--grid choices--pick">' +
        step.suggests.map(function (s) {
          return '<button type="button" class="choice choice--pick" data-suggest="' + esc(s) + '">' +
            '<span class="choice__emoji">＋</span><span>' + esc(s) + '</span>' +
          '</button>';
        }).join('') + '</div>';
    }

    if (step.key === 'reference') {
      var refs = refCards();
      if (refs) {
        label = label || '선택지 카드 <span>지금 조건에 맞는 레퍼런스예요 · 고르면 아래 칸에 들어가요</span>';
        cards = refs;
      }
    }

    var field = step.type === 'choice' ? step.key : step.key;
    var control = (step.type === 'textarea')
      ? '<textarea class="textarea" data-field="' + field + '" placeholder="' + esc(step.placeholder || '') + '">' + esc(v) + '</textarea>'
      : '<input class="input" data-field="' + field + '" type="text" value="' + esc(v) + '" placeholder="' + esc(step.placeholder || '') + '" />';

    var fieldLabel = step.type === 'choice' ? '직접 입력 · 위 카드를 고치거나 새로 써도 됩니다' : '직접 입력';
    var extraHint = step.type === 'choice' ? '' : '';

    /* 한 단계 안에 덧붙이는 칸 (예: 타겟 단계의 '고객 속마음 한 문장') */
    var answers = window.StudioWizardAnswers || {};
    var extraFields = A(step.extraFields).map(function (f) {
      var fv = S(answers[f.key]);
      var ctrl = f.multiline
        ? '<textarea class="textarea" data-field="' + esc(f.key) + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(fv) + '</textarea>'
        : '<input class="input" data-field="' + esc(f.key) + '" type="text" value="' + esc(fv) + '" placeholder="' + esc(f.placeholder || '') + '" />';
      return '<div class="wfield wfield--extra">' +
        '<div class="wfield__top"><span class="wfield__label">' + esc(f.label || f.key) + '</span></div>' +
        ctrl +
        (f.hint ? '<p class="wfield__hint" style="display:block">' + esc(f.hint) + '</p>' : '') +
      '</div>';
    }).join('');

    return stepNoteHtml(step) + (label ? '<p class="pick__label">' + label + '</p>' + cards : '') +
      '<div class="wfield">' +
        '<div class="wfield__top">' +
          '<span class="wfield__label">' + esc(fieldLabel) + '</span>' +
          '<button type="button" class="mic" data-mic="' + field + '" aria-pressed="false" title="말로 하기 (음성 인식)">' +
            '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.6 21h6.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>' +
            '<span class="mic__text">말로 하기</span>' +
          '</button>' +
        '</div>' +
        control +
        '<p class="wfield__hint" data-mic-hint="' + field + '" hidden></p>' +
        extraHint +
      '</div>' +
      extraFields;
  }

  function refCards() {
    var RECO = window.RefReco;
    if (!RECO || !RECO.recommend) return '';
    var st = (window.StudioWizardAnswers || {});
    var prefs = RECO.prefsFromBrief({ brand: st.brand, topic: st.topic, format: st.format, hook: st.hook, tone: st.tone });
    prefs.audience = st.audience || '';
    var res = RECO.recommend(prefs, 0, 3);
    if (!res || !res.items || !res.items.length) return '';
    return '<div class="choices choices--grid choices--pick">' + res.items.map(function (it) {
      var ref = it.ref || {};
      var val = S(ref.title) + ' · ' + S(ref.subType || ref.cat || '구조');
      return '<button type="button" class="choice choice--pick choice--ref" data-suggest="' + esc(val) + '">' +
        '<span class="choice__emoji">🎬</span>' +
        '<span><span style="display:block">' + esc(ref.title) + '</span>' +
          '<span style="display:block;font-size:11.6px;font-weight:500;color:#8D89A3;margin-top:2px">' + esc((ref.subType || '') + ' · ' + (ref.cat || '') + ' · ' + (ref.len || '')) + '</span>' +
        '</span>' +
      '</button>';
    }).join('') + '</div>';
  }

  /* ── 말로 하기 (Web Speech API) ───────────────────────────── */
  var speech = { rec: null, field: null, base: '', active: false };

  function micNote(field) {
    return document.querySelector('[data-mic-hint="' + field + '"]');
  }
  function setMicState(on, msg) {
    document.querySelectorAll('.mic').forEach(function (b) {
      var same = speech.field && b.getAttribute('data-mic') === speech.field;
      b.classList.toggle('is-live', !!on && same);
      b.setAttribute('aria-pressed', (!!on && same) ? 'true' : 'false');
      var t = b.querySelector('.mic__text');
      if (t) t.textContent = (!!on && same) ? '듣는 중…' : '말로 하기';
    });
    if (msg && speech.field) {
      var n = micNote(speech.field);
      if (n) { n.hidden = false; n.textContent = msg; }
    }
  }
  function stopMic() {
    if (speech.rec) { try { speech.rec.stop(); } catch (e) {} }
    speech.rec = null;
    speech.active = false;
    setMicState(false);
  }
  function toggleMic(field) {
    if (speech.active && speech.field === field) { stopMic(); return; }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var note = micNote(field);
    if (!SR) {
      if (note) {
        note.hidden = false;
        note.textContent = '이 브라우저는 말로 하기를 지원하지 않아요. Chrome·Edge·Safari 최신에서 마이크를 쓸 수 있어요. 지금은 입력칸에 직접 적어 주세요.';
      }
      API.toast('이 브라우저는 말로 하기를 지원하지 않아요 · 직접 입력해 주세요', { warn: true, ms: 4200 });
      return;
    }
    var input = document.querySelector('.qcard__body [data-field="' + field + '"]');
    if (!input) return;
    if (speech.rec) { try { speech.rec.stop(); } catch (e) {} }
    speech.field = field;
    speech.base = input.value || '';
    speech.active = true;

    var rec = new SR();
    rec.lang = 'ko-KR';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onstart = function () {
      setMicState(true, '듣고 있어요 · 말을 마치면 자동으로 입력됩니다');
    };
    rec.onresult = function (ev) {
      var text = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) text += ev.results[i][0].transcript;
      var joined = (speech.base ? speech.base.replace(/[\s,]+$/, '') + ' ' : '') + text.trim();
      input.value = joined;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    rec.onerror = function (ev) {
      var code = ev && ev.error;
      var msg = code === 'not-allowed' || code === 'service-not-allowed'
        ? '마이크 권한이 막혀 있어요 · 주소창의 마이크 아이콘에서 허용해 주세요'
        : code === 'no-speech'
          ? '말이 잘 안 들렸어요 · 마이크에 조금 가까이 대고 다시 눌러 주세요'
          : '음성 인식이 잠시 멈췄어요 · 다시 눌러 주세요';
      var n = micNote(field);
      if (n) { n.hidden = false; n.textContent = msg; }
    };
    rec.onend = function () {
      speech.active = false;
      speech.rec = null;
      setMicState(false, '입력칸에 들어갔어요 · 고친 뒤 다음으로 넘어가세요');
    };
    speech.rec = rec;
    try { rec.start(); } catch (e) { speech.active = false; }
  }

  /* ════════════════════════════════════════════════════════════
     ② 대본 5단계 생성 진행 표시
     ════════════════════════════════════════════════════════════ */
  var GEN = [
    { t: '레퍼런스 보고 각도·첫 문장 정하기', s: '각도·첫 문장', sec: 25, pct: 20 },
    { t: '대본 쓰기', s: '대본 쓰기', sec: 50, pct: 40 },
    { t: '흐름 다듬기', s: '흐름 다듬기', sec: 30, pct: 60 },
    { t: '지어낸 말·금액 검사', s: '말·금액 검사', sec: 25, pct: 80 },
    { t: '맞춤법·길이 맞추기', s: '맞춤법·길이', sec: 20, pct: 100 }
  ];
  var GEN_TOTAL = GEN.reduce(function (n, g) { return n + g.sec; }, 0);

  function progressState(item) {
    var done = !!(item && item.plan && typeof item.plan === 'object' && Object.keys(item.plan).length) && item.status === 'completed';
    var out = { done: done, overall: done ? 100 : 0, idx: done ? GEN.length : 0, steps: [], waiting: false, savedAt: '' };

    if (done) {
      GEN.forEach(function (g) { out.steps.push({ t: g.t, s: g.s, pct: 100, eta: '완료', state: 'done' }); });
      return out;
    }

    var created = Date.parse(item && item.created_at || '');
    var elapsed = isNaN(created) ? 0 : Math.max(0, (Date.now() - created) / 1000);
    var cap = GEN_TOTAL - 6;
    if (elapsed > cap) elapsed = cap;
    out.waiting = isNaN(created) || elapsed < 3;

    var acc = 0;
    var idx = GEN.length - 1;
    var frac = 0;
    for (var i = 0; i < GEN.length; i++) {
      if (elapsed >= acc + GEN[i].sec) { acc += GEN[i].sec; continue; }
      idx = i; frac = Math.max(0, Math.min(1, (elapsed - acc) / GEN[i].sec)); break;
    }
    out.idx = idx;
    out.overall = Math.max(2, Math.min(96, Math.round(elapsed / GEN_TOTAL * 100)));

    GEN.forEach(function (g, i) {
      if (i < idx) out.steps.push({ t: g.t, s: g.s, pct: 100, eta: '완료', state: 'done' });
      else if (i > idx) out.steps.push({ t: g.t, s: g.s, pct: 0, eta: '예상 ' + g.sec + '초', state: 'todo' });
      else out.steps.push({ t: g.t, s: g.s, pct: Math.max(8, Math.round(frac * 100)), eta: '진행 중 · 약 ' + Math.max(3, Math.round(g.sec * (1 - frac))) + '초', state: 'now' });
    });

    /* 진행 상태를 브라우저에 남겨, 화면을 닫았다 열어도 같은 단계가 보이게 */
    try {
      var key = 'sfs.prog.' + (item && item.id || 'x');
      localStorage.setItem(key, JSON.stringify({ idx: idx, overall: out.overall, at: new Date().toISOString() }));
      var saved = JSON.parse(localStorage.getItem(key) || '{}');
      out.savedAt = saved.at ? clock(new Date(saved.at)) : '';
    } catch (e) {}
    return out;
  }

  function remainingText(st) {
    if (st.done) return '5단계 완료';
    var acc = 0;
    for (var i = 0; i < GEN.length; i++) if (i > st.idx) acc += GEN[i].sec;
    var now = st.steps[st.idx] ? Math.round(GEN[st.idx].sec * (1 - st.steps[st.idx].pct / 100)) : 0;
    var rest = acc + now;
    return rest >= 60 ? '약 ' + Math.floor(rest / 60) + '분 ' + (rest % 60) + '초 남음' : '약 ' + rest + '초 남음';
  }

  function progressHtml(item, opts) {
    var o = opts || {};
    var st = progressState(item);
    var compact = !!o.compact;
    var itemId = esc((item && item.id) || '');

    var steps = st.steps.map(function (g, i) {
      var cls = g.state === 'done' ? ' is-done' : g.state === 'now' ? ' is-now' : '';
      return '<li class="gen__step' + cls + '">' +
        '<span class="gen__no" aria-hidden="true">' + (g.state === 'done' ? '✓' : (i + 1)) + '</span>' +
        '<span class="gen__body">' +
          '<span class="gen__t">' + esc(g.t) + '</span>' +
          '<span class="gen__mini"><span class="gen__mini-fill" style="width:' + g.pct + '%"></span></span>' +
        '</span>' +
        '<span class="gen__pct">' + g.pct + '%</span>' +
        '<span class="gen__eta">' + esc(g.eta) + '</span>' +
      '</li>';
    }).join('');

    var head = st.done
      ? '<span class="gen__badge gen__badge--ok">완성</span><b>대본 5단계</b><span class="gen__eta">5 / 5 모두 끝났어요</span>'
      : '<span class="gen__badge">5단계</span><b>대본 생성 진행</b><span class="gen__eta">' + esc(remainingText(st)) + '</span>';

    return '<section class="gen' + (st.done ? ' gen--done' : '') + (compact ? ' gen--compact' : '') + '" data-gen-item="' + itemId + '">' +
      '<div class="gen__head">' + head + '</div>' +
      '<div class="gen__bar"><div class="gen__bar-fill" style="width:' + st.overall + '%"></div></div>' +
      '<ol class="gen__steps">' + steps + '</ol>' +
      (st.done ? '' :
        '<div class="gen__foot">' +
          '<p class="gen__note">' + (st.waiting || st.idx === GEN.length - 1
            ? '피클이 마지막 확인 중이에요 · 완성되면 이 화면과 <b>내 기획안 저장소</b>에 바로 반영됩니다.'
            : '피클이 순서대로 채우고 있어요 · 창을 닫아도 진행 단계는 저장됩니다.') + '</p>' +
          '<div class="gen__acts">' +
            '<button type="button" class="btn btn--line btn--sm" data-gen-sim="1">미리보기(시뮬레이션)</button>' +
            '<button type="button" class="btn btn--ghost btn--sm" data-gen-saved="1">내 기획안 저장소</button>' +
            (st.savedAt ? '<span class="gen__saved">진행 저장됨 · ' + esc(st.savedAt) + '</span>' : '') +
          '</div>' +
        '</div>') +
    '</section>';
  }

  /* 목록 카드용 미니 진행 */
  function progressMini(item) {
    var st = progressState(item);
    if (item && item.sample) return '';
    var dots = GEN.map(function (g, i) {
      var cls = st.done ? ' is-done' : i < st.idx ? ' is-done' : i === st.idx ? ' is-now' : '';
      return '<span class="pmini__dot' + cls + '"></span>';
    }).join('');
    var label = st.done
      ? '5단계 완료'
      : (st.steps[st.idx] ? (st.idx + 1) + '단계 · ' + st.steps[st.idx].s : '시작 전');
    return '<span class="pmini"><span class="pmini__dots" aria-hidden="true">' + dots + '</span>' +
      '<span class="pmini__txt">' + esc(label) + (st.done ? '' : ' · ' + st.overall + '%') + '</span></span>';
  }

  /* 미리보기(시뮬레이션) */
  function openSim(item) {
    item = item || API.current();
    if (!item) return;
    var b = O(item.brief);
    var p = planOf(item);
    var topic = S(b.topic) || S(p.one_liner) || item.title || '릴스 주제';
    var len = lengthSec(item);
    var rows = scriptRows(item);
    if (!rows.length) {
      rows = [
        { no: 1, section: '훅', line: '첫 문장이 여기에 들어갑니다 — ' + trim(topic, 26) },
        { no: 2, section: '승', line: '왜 그런지 한 문장으로 짚어 줍니다.' },
        { no: 3, section: '승', line: '우리 기준·근거를 보여 줍니다.' },
        { no: 4, section: '전', line: '숫자·사진으로 증명합니다.' },
        { no: 5, section: '결', line: '핵심을 한 번 더, 다음 행동 하나로.' }
      ];
    }
    var flow = rows.slice(0, 5).map(function (r) {
      return '<li><b>' + esc(r.section || '장면') + '</b> · ' + esc(trim(r.line, 60)) + '</li>';
    }).join('');

    var steps = GEN.map(function (g, i) {
      return '<li class="sim__step" data-sim-step="' + i + '">' +
        '<span class="sim__no">' + (i + 1) + '</span>' +
        '<span class="sim__t">' + esc(g.t) + '</span>' +
        '<span class="sim__pct" data-sim-pct="' + i + '">0%</span>' +
        '<span class="sim__bar"><span data-sim-fill="' + i + '"></span></span>' +
      '</li>';
    }).join('');

    API.openModal({
      title: '기획안이 채워지는 과정 미리보기',
      sub: '실제 작업은 피클이 채팅방에서 이 순서로 합니다 · 아래는 화면용 시뮬레이션이에요',
      body: '<div class="sim">' +
        '<ol class="sim__steps" id="sim-steps">' + steps + '</ol>' +
        '<div class="sim__preview" id="sim-preview" hidden>' +
          '<p class="sim__preview-k">이렇게 채워집니다</p>' +
          '<p class="sim__preview-topic">' + nl2br(trim(topic, 90)) + '</p>' +
          '<ul class="sim__flow">' + flow + '</ul>' +
          '<p class="sim__preview-note">목표 ' + len + '초 · 5단계를 마치면 대본 표에서 장면별 시간과 자막이 자동으로 맞춰집니다.</p>' +
        '</div>' +
      '</div>',
      foot: '<button type="button" class="btn btn--line" data-gen-sim-run="1">다시 재생</button>' +
        '<button type="button" class="btn btn--primary" data-close="1">닫기</button>'
    });
    setTimeout(runSim, 120);
  }

  var simTimers = [];
  function runSim() {
    simTimers.forEach(function (t) { clearTimeout(t); });
    simTimers = [];
    var preview = document.getElementById('sim-preview');
    if (preview) preview.hidden = true;
    GEN.forEach(function (g, i) {
      [25, 55, 80, 100].forEach(function (p, j) {
        simTimers.push(setTimeout(function () {
          var fill = document.querySelector('[data-sim-fill="' + i + '"]');
          var pct = document.querySelector('[data-sim-pct="' + i + '"]');
          if (fill) fill.style.width = p + '%';
          if (pct) pct.textContent = p + '%';
        }, 120 + i * 620 + j * 120));
      });
    });
    simTimers.push(setTimeout(function () {
      var pv = document.getElementById('sim-preview');
      if (pv) pv.hidden = false;
    }, 120 + GEN.length * 620 + 160));
  }

  /* ════════════════════════════════════════════════════════════
     ③ 대본 인라인 수정 표
     ════════════════════════════════════════════════════════════ */
  var CPS = 6.5;          /* 초당 말하는 글자 수(공백 제외) — 195자 ≈ 30초 */
  var CAPTION_MAX = 14;   /* 자막 한 줄 최대 글자 */
  var CAPTION_SOFT = 10;  /* 자막 한 줄 권장 글자 — 10자 이내(최대 14자) */

  /* 30초 = 공백 제외 180~210자 (서영 무료자료 기준) · 15초·60초는 같은 비율로 환산 */
  function charRange(sec) {
    var s = Math.max(5, Math.round(Number(sec) || 30));
    return { min: Math.round(s * 6), max: Math.round(s * 7) };
  }
  function charsOf(rows) {
    var n = 0;
    (rows || []).forEach(function (r) { n += S(r.line).replace(/\s/g, '').length; });
    return n;
  }
  function readSecOf(chars) { return Math.round((chars / CPS) * 10) / 10; }
  function coverTitlesOf(item) {
    var p = planOf(item), sm = summaryOf(item);
    var raw = A(p.cover_titles).length ? A(p.cover_titles) : A(sm.cover_titles);
    return raw.map(function (x) { return S(O(x).title || x); }).filter(Boolean);
  }
  function mindOf(item) {
    var p = planOf(item), sm = summaryOf(item);
    return S(p.customer_mind) || S(sm.customer_mind) || S(O((item || {}).brief).mind);
  }

  function parseRange(v) {
    var m = S(v).match(/(\d+(?:\.\d+)?)\s*[~\-–]\s*(\d+(?:\.\d+)?)/);
    return m ? { start: parseFloat(m[1]), end: parseFloat(m[2]) } : null;
  }
  function secText(n) { return (Math.round(n * 10) / 10).toFixed(1); }

  function normalizeRow(x, i) {
    x = (typeof x === 'string') ? { line: x } : O(x);
    return {
      no: S(x.no) || String(i + 1),
      time: S(x.time),
      section: S(x.section),
      line: S(x.line || x.text || x.dialogue),
      role: S(x.role || x.speaker || x.who)
    };
  }
  function scriptRows(item) {
    var p = planOf(item);
    var raw = p.script;
    var rows = [];
    if (typeof raw === 'string') {
      raw.split(/\n+/).forEach(function (l) {
        var line = l.replace(/^\s*\d+\s*[.)]\s*/, '').replace(/^\s*\[[^\]]*\]\s*/, '').trim();
        if (line) rows.push({ no: String(rows.length + 1), time: '', section: '', line: line, role: '' });
      });
    } else {
      rows = A(raw).map(normalizeRow);
    }
    return rows.filter(function (r) { return S(r.line).trim() !== ''; });
  }
  function roleOf(row, item) {
    if (row.role) return row.role;
    var ap = S(O((item || {}).brief).appearance);
    if (/얼굴/.test(ap)) return '대표 설명';
    if (/목소리/.test(ap)) return '내레이션';
    if (/출연자 0/.test(ap)) return '손·자막';
    if (/CTA/i.test(row.section)) return '내레이션·자막';
    return '내레이션';
  }
  function estimateDur(line) {
    var n = S(line).replace(/\s/g, '').length;
    return Math.max(1.2, Math.min(15, Math.round((n / CPS + 0.25) * 10) / 10));
  }
  function recalc(rows) {
    var t = 0;
    rows.forEach(function (r) {
      var dur = estimateDur(r.line);
      r.time = secText(t) + '~' + secText(t + dur) + '초';
      r.start = t;
      r.end = Math.round((t + dur) * 10) / 10;
      t += dur;
    });
    return { rows: rows, total: Math.round(t * 10) / 10 };
  }
  function measure(rows) {
    var total = 0;
    rows.forEach(function (r) {
      var pr = parseRange(r.time);
      total += pr ? Math.max(0, pr.end - pr.start) : estimateDur(r.line);
    });
    return Math.round(total * 10) / 10;
  }
  function wrapCaption(text, max) {
    max = max || CAPTION_MAX;
    var words = S(text).replace(/\s+/g, ' ').trim().split(' ');
    var lines = [];
    var cur = '';
    words.forEach(function (w) {
      if (!w) return;
      if (w.length > max) {
        if (cur) { lines.push(cur); cur = ''; }
        for (var i = 0; i < w.length; i += max) lines.push(w.slice(i, i + max));
        return;
      }
      if ((cur + (cur ? ' ' : '') + w).length > max) { if (cur) lines.push(cur); cur = w; }
      else cur = cur ? cur + ' ' + w : w;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function capInfo(line) {
    var lines = wrapCaption(line, CAPTION_SOFT);
    var over = lines.some(function (l) { return S(l).replace(/\s/g, '').length > CAPTION_SOFT; });
    return { lines: lines, count: S(line).replace(/\s/g, '').length, over: over };
  }

  /* 구간(역할)별 색 — 표 왼쪽 세로 바·배지로 한눈에 구분 */
  var SEG_SEQ = [
    { seg: 'etc',      re: /^(기타|그\s*외)/ },
    { seg: 'hook',     re: /^(후킹|훅|hook|오프닝|인트로|첫\s*3초|시작|초반)/i },
    { seg: 'cta',      re: /^(정보|cta|결|마무리|정리|행동|유도|전환|안내|마지막)/i },
    { seg: 'problem',  re: /^(문제|기|도입|공감|질문|궁금)/ },
    { seg: 'solution', re: /^(해결|승|전|증거|본론|근거|제시|설명|비교|솔루션)/ }
  ];
  var SEGS = {
    hook:     { label: '후킹',       bar: '#f59e0b', bg: '#FFF7E8', bd: '#FBDDA6', ink: '#B45309' },
    problem:  { label: '문제 제기',  bar: '#3b82f6', bg: '#EAF2FE', bd: '#BFD8FB', ink: '#1D4ED8' },
    solution: { label: '해결',       bar: '#ec4899', bg: '#FDECF5', bd: '#F8C1DD', ink: '#BE185D' },
    cta:      { label: '정보·CTA',   bar: '#10b981', bg: '#E7F8F1', bd: '#A6E5CF', ink: '#047857' },
    etc:      { label: '기타',       bar: '#8b5cf6', bg: '#F2EDFE', bd: '#D9CBFB', ink: '#6D28D9' },
    none:     { label: '구간 미지정', bar: '#CBD5E1', bg: '#F4F5F9', bd: '#E2E5EE', ink: '#7A8296' }
  };
  function segOf(row) {
    var orig = S(row.section).replace(/\([^)]*\)/g, '').trim();
    var flat = orig.replace(/\s+/g, '');
    var key = '';
    if (flat) SEG_SEQ.some(function (m) { if (m.re.test(flat)) { key = m.seg; return true; } return false; });
    if (!key && /cta/i.test(S(row.role))) key = 'cta';
    if (!key) key = 'none';
    return { key: key, def: SEGS[key], orig: orig };
  }

  /* 30초 초 단위 리듬 — 서영 무료자료 프롬프트(0~3 후킹 → 3~10 공감 → 10~25 해결 → 25~30 마무리) */
  var SCRIPT_ROLES = [
    { k: '①', t: '후킹', sec: '0~3초', d: '고객이 "어? 내 얘긴데" 하고 멈추는 한 문장 · 질문형 또는 상식 뒤집기' },
    { k: '②', t: '공감', sec: '3~10초', d: '고객이 실제로 겪는 상황을 장면처럼 묘사' },
    { k: '③', t: '해결', sec: '10~25초', d: '바로 해볼 수 있는 팁 2~3개 · 팁마다 이유 한 줄' },
    { k: '④', t: '마무리', sec: '25~30초', d: '"팔로우하세요" 대신 팔로우하면 뭘 더 얻는지 말하기' }
  ];
  function scriptRoleHtml() {
    return '<div class="sc-roles">' + SCRIPT_ROLES.map(function (r) {
      return '<div class="sc-role"><span class="sc-role__k">' + r.k + '</span>' +
        '<b>' + esc(r.t) + '</b><span class="sc-role__sec">' + esc(r.sec) + '</span>' +
        '<p>' + esc(r.d) + '</p></div>';
    }).join('') + '</div>' +
    '<p class="sc-roles__note">30초 리듬은 0~3초 후킹 → 3~10초 공감 → 10~25초 해결(팁 2~3개 + 이유 한 줄) → 25~30초 마무리 순서로 채워요 · 5칸으로 나눌 땐 ①0~3 ②3~8 ③8~15 ④15~25 ⑤25~30, 8장면이면 3~4초 단위로 더 쪼개요</p>';
  }

  function scriptTable(item) {
    var p = planOf(item);
    var isSample = !!item.sample;
    var AD = window.AdCheck || null;
    var rows = scriptRows(item);
    if (!rows.length) {
      return '<section class="section"><div class="section__head"><h3>대본 표</h3></div>' +
        '<div class="empty"><div class="empty__icon">📝</div>대본이 아직 없어요.</div></section>';
    }
    var target = lengthSec(item);
    var calc = { total: measure(rows) };
    var adTotal = 0;

    var body = rows.map(function (r, i) {
      var ci = capInfo(r.line);
      var role = roleOf(r, item);
      var sg = segOf(r);
      var d = sg.def;
      var finds = AD ? AD.scanText(r.line) : [];
      if (finds.length) adTotal += finds.length;
      var sub = [];
      if (sg.orig) sub.push(sg.orig);
      if (role && role !== sg.orig) sub.push(role);
      return '<tr data-srow="' + i + '" class="sc-row sc-row--' + sg.key + '"' +
          ' style="--seg:' + d.bar + ';--seg-bg:' + d.bg + ';--seg-bd:' + d.bd + ';--seg-ink:' + d.ink + '">' +
        '<td class="sc-no">' +
          '<span class="sc-no__n">' + esc(r.no || String(i + 1)) + '</span>' +
          '<span class="sc-no__t" data-sctime="' + i + '">' + esc(r.time || '') + '</span>' +
        '</td>' +
        '<td class="sc-seg">' +
          '<span class="sc-badge" data-scseg="' + i + '">' + esc(d.label) + '</span>' +
          (sub.length ? '<span class="sc-seg__sub">' + esc(sub.join(' · ')) + '</span>' : '') +
        '</td>' +
        '<td class="sc-cell">' +
          '<div class="sc-line' + (finds.length ? ' is-flagged' : '') + '" data-scline="' + i + '" role="textbox" aria-label="장면 ' + (i + 1) + ' 대사 수정"' + (isSample ? ' aria-readonly="true"' : '') + '>' +
            (AD ? AD.highlight(r.line, finds) : esc(r.line)) +
          '</div>' +
          '<div class="sc-adwarn" data-scadwarn="' + i + '">' + (AD ? AD.rowWarnHtml(r.line) : '') + '</div>' +
          '<div class="sc-cap" data-sccap="' + i + '"><span class="sc-cap__k">자막 10자씩</span> <span class="sc-cap__n">' + ci.count + '자 · ' + ci.lines.length + '줄</span>' +
            (ci.over ? '<span class="sc-cap__warn">10자 넘음 · 최대 14자</span>' : '') +
            '<div class="sc-cap__lines">' + ci.lines.map(esc).join(' <span class="sc-cap__br">/</span> ') + '</div></div>' +
        '</td>' +
      '</tr>';
    }).join('');

    return '<section class="section" data-script-table="1">' +
      '<div class="section__head"><h3>대본 한눈에 보기 <span class="hint" style="font-weight:500">· 대사를 누르면 바로 고칠 수 있어요</span></h3>' +
        (adTotal ? '<span class="adbadge adbadge--warn">규정 주의 ' + adTotal + '건</span>' : '') +
        '<button type="button" class="btn btn--line btn--sm" data-script-save="1">대본 저장</button>' +
      '</div>' +
      scriptRoleHtml() +
      (isSample ? '<p class="hint" style="margin:-4px 2px 8px">샘플은 읽기 전용이에요 · 내 기획안에서 대사를 고치면 시간·자막이 자동으로 맞춰집니다.</p>' : '') +
      '<div class="table-wrap"><div class="table-scroll"><table class="data script-table" style="min-width:560px">' +
        '<thead><tr><th style="width:62px">#</th><th style="width:132px">구간</th><th>대사 · 자막 줄바꿈</th></tr></thead>' +
        '<tbody>' + body + '</tbody>' +
      '</table></div></div>' +
      '<div class="sc-foot">' +
        '<span class="sc-total" data-sctotal="1">현재 <b>' + calc.total.toFixed(1) + '초</b> / 목표 ' + target + '초</span>' +
        '<span class="sc-delta" data-scdelta="1">' + deltaText(calc.total, target) + '</span>' +
        '<span class="sc-state" data-script-state="1">' + (isSample ? '샘플 · 저장 안 됨' : '고치면 자동으로 저장됩니다') + '</span>' +
      '</div>' +
      '<div class="sc-volfoot" data-scvolume="1">' + volumeInner(rows, target) + '</div>' +
    '</section>';
  }

  /* 30초 정밀 분량 — 공백 제외 글자 수와 예상 읽기 시간, 기준 대비 상태 */
  function volumeInner(rows, target) {
    var n = charsOf(rows);
    var rg = charRange(target);
    var read = readSecOf(n);
    var state = n > rg.max ? 'over' : (n < rg.min ? 'under' : 'ok');
    var label = state === 'ok'
      ? '분량 딱 맞아요'
      : (state === 'over' ? '글자 수가 넘어요 · 대사 줄이기' : '글자 수가 모자라요 · 상황·팁 보강');
    return '<span class="sc-vol">공백 제외 <b>' + n + '자</b> · 예상 읽기 <b>' + read.toFixed(1) + '초</b></span>' +
      '<span class="sc-volstate sc-volstate--' + state + '" data-scvolstate="1">' + esc(label) + '</span>' +
      '<span class="sc-volref">' + Math.round(Number(target) || 30) + '초 = 공백 제외 ' + rg.min + '~' + rg.max + '자 (소리 내어 읽었을 때)</span>';
  }

  function deltaText(total, target) {
    var d = Math.round((total - target) * 10) / 10;
    if (Math.abs(d) < 0.6) return '목표와 맞아요';
    return d > 0 ? '목표보다 ' + d.toFixed(1) + '초 길어요' : '목표보다 ' + Math.abs(d).toFixed(1) + '초 짧아요';
  }

  function scriptFromRows(item) {
    return scriptRows(item).map(function (r, i) {
      return { no: r.no || String(i + 1), time: r.time, section: r.section, line: r.line, role: roleOf(r, item) };
    });
  }

  function updateScriptDom(rows, item) {
    rows.forEach(function (r, i) {
      var t = document.querySelector('[data-sctime="' + i + '"]');
      if (t) t.textContent = r.time;
      var tr = document.querySelector('[data-srow="' + i + '"]');
      if (tr && r.section !== undefined) {
        var sg = segOf(r);
        tr.className = 'sc-row sc-row--' + sg.key;
        tr.style.setProperty('--seg', sg.def.bar);
        tr.style.setProperty('--seg-bg', sg.def.bg);
        tr.style.setProperty('--seg-bd', sg.def.bd);
        tr.style.setProperty('--seg-ink', sg.def.ink);
        var badge = tr.querySelector('[data-scseg]');
        if (badge) badge.textContent = sg.def.label;
        var sub = [];
        if (sg.orig) sub.push(sg.orig);
        var role = roleOf(r, item);
        if (role && role !== sg.orig) sub.push(role);
        var subEl = tr.querySelector('.sc-seg__sub');
        if (subEl) subEl.textContent = sub.length ? sub.join(' · ') : '';
      }
      var cap = document.querySelector('[data-sccap="' + i + '"]');
      if (cap) {
        var ci = capInfo(r.line);
        var n = cap.querySelector('.sc-cap__n');
        var l = cap.querySelector('.sc-cap__lines');
        var w = cap.querySelector('.sc-cap__warn');
        if (n) n.textContent = ci.count + '자 · ' + ci.lines.length + '줄';
        if (ci.over && !w) {
          var ws = document.createElement('span');
          ws.className = 'sc-cap__warn';
          ws.textContent = '10자 넘음 · 최대 14자';
          if (n && n.parentNode === cap) n.parentNode.insertBefore(ws, n.nextSibling);
        } else if (!ci.over && w) { w.remove(); }
        if (l) l.innerHTML = ci.lines.map(esc).join(' <span class="sc-cap__br">/</span> ');
      }
    });
  }

  function setSaveState(msg) {
    var el = document.querySelector('[data-script-state]');
    if (el) el.textContent = msg;
  }
  function saveScript(item, note) {
    if (!item || item.sample) return;
    var rows = recalc(scriptRows(item));
    if (!item.plan) item.plan = {};
    item.plan.script = rows.rows.map(function (r) { return { no: r.no, time: r.time, section: r.section, line: r.line, role: roleOf(r, item) }; });
    setSaveState('저장 중…');
    Promise.resolve(API.savePlan(item)).then(function (ok) {
      setSaveState(ok ? '저장됨 · ' + clock() : '저장 실패 · 다시 눌러 주세요');
      if (!ok && note !== 'quiet') API.toast('대본을 저장하지 못했어요 · 잠시 뒤 다시 시도해 주세요', { warn: true });
    });
  }

  function startEdit(el) {
    var item = API.current();
    if (!item) return;
    if (item.sample) { API.toast('샘플은 읽기 전용이에요 · 내 기획안에서 고칠 수 있어요', { warn: true, ms: 3600 }); return; }
    if (el.classList.contains('is-editing')) return;
    el.dataset.origin = el.textContent;
    /* 하이라이트(<mark>)가 남아 있으면 수정이 어려우니 순수 텍스트로 바꾸고 편집합니다 */
    if (el.querySelector('mark')) el.textContent = el.textContent;
    try { el.__origScript = item.plan && item.plan.script ? JSON.parse(JSON.stringify(item.plan.script)) : null; } catch (e) { el.__origScript = null; }
    el.contentEditable = 'true';
    el.classList.add('is-editing');
    try {
      el.focus();
      var range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) {}
  }

  function liveEdit(el) {
    var item = API.current();
    if (!item) return;
    var i = parseInt(el.getAttribute('data-scline'), 10);
    if (isNaN(i)) return;
    var rows = scriptRows(item);
    if (!rows[i]) return;
    var txt = S(el.textContent).replace(/\n+/g, ' ').trim();
    /* 다 지우고 다시 치는 중에 빈 줄이 모델로 들어가면 행이 하나 사라집니다.
       빈 동안에는 지난 대사를 그대로 두고, 화면의 자막만 비춥니다. */
    if (!txt) return;
    rows[i].line = txt;
    var calc = recalc(rows);
    updateScriptDom(calc.rows, item);
    var totalEl = document.querySelector('[data-sctotal]');
    if (totalEl) totalEl.innerHTML = '현재 <b>' + calc.total.toFixed(1) + '초</b> / 목표 ' + lengthSec(item) + '초';
    var dEl = document.querySelector('[data-scdelta]');
    if (dEl) dEl.textContent = deltaText(calc.total, lengthSec(item));
    var vEl = document.querySelector('[data-scvolume]');
    if (vEl) vEl.innerHTML = volumeInner(calc.rows, lengthSec(item));
    if (!item.plan) item.plan = {};
    item.plan.script = calc.rows.map(function (r) { return { no: r.no, time: r.time, section: r.section, line: r.line, role: roleOf(r, item) }; });
    /* 실시간 검수 — 글자를 고치는 동안 검수 패널과 표의 경고가 바로 바뀝니다 */
    if (window.AdCheck) window.AdCheck.refresh(item);
  }

  function finishEdit(el) {
    if (!el.classList.contains('is-editing')) return;
    el.classList.remove('is-editing');
    el.contentEditable = 'false';
    var item = API.current();
    if (!item) return;
    var txt = S(el.textContent).replace(/\n+/g, ' ').trim();
    if (!txt) {
      el.textContent = el.dataset.origin || '';
      if (el.__origScript) item.plan.script = el.__origScript;
      API.rerender();
      return;
    }
    liveEdit(el);
    saveScript(item);
  }

  /* ════════════════════════════════════════════════════════════
     ④ 훅 바꾸기 — 5유형 · 비교표 · 앞 장면 재작성
     ════════════════════════════════════════════════════════════ */
  var HOOK_TYPES = [
    { t: '손해형', e: '⚠️', d: '하지 마 + 겪게 될 손해' },
    { t: '공감형', e: '🤝', d: '이런 적 있으시죠' },
    { t: '지적형', e: '🧐', d: '통념을 짚어 바로잡기' },
    { t: '수치형', e: '🔢', d: '숫자 하나로 꽂기' },
    { t: '비밀형', e: '🤫', d: '아무도 안 알려 주는' },
    { t: '대비형', e: '⚖️', d: 'A vs B, 차이는 하나' }
  ];

  var SUBJECTS = ['케이크', '꽃', '커피', '카페', '네일', '헤어', '피부', '다이어트', '헬스', '요가', '인테리어', '이사', '중고차', '수출차', '자동차', '보험', '대출', '세무', '회계', '법률', '변호사', '병원', '치과', '한의원', '약국', '가구', '침대', '냉장고', '세탁기', '원피스', '가방', '신발', '화장품', '식당', '고기', '빵', '디저트', '숙소', '펜션', '여행', '청소', '수리', '강의', '학원', '영어', '논술', '사진', '영상', '마케팅', '블로그', '스레드', '인스타', '전광판', '간판', 'LED'];

  function audienceShortOf(v) {
    var s = firstClause(v, 18);
    if (!s || /…$/.test(s) || s.length > 16) return '이런 손님';
    return s;
  }

  function hookContext(item) {
    var b = O(item.brief);
    var p = planOf(item);
    var sm = summaryOf(item);
    var parts = S(b.brand).split(/[·|\-–—]/).map(function (x) { return x.trim(); }).filter(Boolean);
    var industry = parts[0] || '';
    var brandShort = parts.length > 1 ? parts[parts.length - 1] : (parts[0] || '');
    var topic = S(b.topic) || S(p.one_liner) || S(sm.core_message) || S(item.title);
    var topicCore = trim(S(topic).split(/[—:.\n]/)[0].trim() || topic, 28);
    var pool = [S(b.brand), S(topic), S(p.one_liner), S(sm.core_message), S(b.selling)].join(' ');
    var subject = '제품';
    for (var i = 0; i < SUBJECTS.length; i++) {
      if (pool.indexOf(SUBJECTS[i]) >= 0) { subject = SUBJECTS[i]; break; }
    }
    if (subject === '제품') {
      var w = S(topic).split(/[^가-힣A-Za-z0-9]+/).filter(function (x) { return x.length >= 2 && x.length <= 7; });
      if (w.length) subject = w[w.length - 1];
    }
    var selling = S(b.selling) || S(A(sm.selling_points)[0]) || '';
    var metricM = (selling + ' ' + topic).match(/(\d[\d,.]*)\s*(개|가지|배|호|%|명|원|위|년)/);
    var metric = metricM ? (metricM[0].replace(/\s+/g, '') || '') : '';
    var common = /겉|디자인|외관|포장|사진|비주얼/.test(topic + selling) ? '겉모습'
      : /가격|싼|비싼|최저|견적/.test(topic + selling) ? '가격' : '첫인상';
    var CRITS = [['단면', '단면'], ['원가', '원가'], ['직접', '직접 고른 것'], ['시장', '아침 시장'], ['후기', '실제 후기'], ['견적', '견적서'], ['보증', 'A/S 보증'], ['자재', '자재'], ['공정', '공정'], ['실사', '실제 사진'], ['성분', '성분'], ['수치', '숫자'], ['기준', '기준']];
    var criterion = '기준';
    for (var j = 0; j < CRITS.length; j++) { if ((selling + ' ' + topic).indexOf(CRITS[j][0]) >= 0) { criterion = CRITS[j][1]; break; } }
    return {
      subject: subject, industry: industry || '우리 가게', brandShort: brandShort || industry || '우리',
      topicCore: topicCore, metric: metric, common: common, criterion: criterion,
      audience: S(b.audience), audienceShort: audienceShortOf(b.audience), selling: selling,
      cta: S(b.cta), tone: S(b.tone)
    };
  }

  var HOOK_TPL = {
    '손해형': [
      function (c) { return { line: josa(c.subject, '을/를') + ' 고를 때 ' + (c.metric || '이 기준') + ' 안 보면 두 번 사게 돼요', screen: '손에 든 ' + c.subject + '를 화면 위 2/3에 크게 → 가격표로 빠르게 전환', caption: '그냥 고르면 두 번 삽니다' }; },
      function (c) { return { line: '값만 보고 ' + josa(c.subject, '을/를') + ' 고르면 결국 한 번 더 사요', screen: '가격표·영수증 클로즈업 → ' + c.subject + '로 화면 전환', caption: '값만 보면 손해' }; },
      function (c) { return { line: c.topicCore + ' — 이거 확인 안 하면 그냥 손해예요', screen: '확인할 항목을 손으로 하나씩 짚는 인서트', caption: '확인 안 하면 손해' }; }
    ],
    '공감형': [
      function (c) { return { line: '제일 싼 ' + c.subject + '만 고르고 후회한 적, 한 번은 있으실 거예요', screen: '매장 앞에서 잠깐 멈칫하는 손 인서트 + ' + c.subject + ' 클로즈업', caption: '다들 한 번은 그래요' }; },
      function (c) { return { line: josa(c.audienceShort, '이라면/라면') + ', ' + c.topicCore + ' 앞에서 한 번은 망설이셨을 거예요', screen: '실제 제품·현장을 손으로 짚어 보는 인서트', caption: '저도 망설였어요' }; },
      function (c) { return { line: '사실 ' + josa(c.subject, '은/는') + ' 고르는 데 정답이 없어서 더 망설여지죠', screen: '여러 ' + c.subject + '를 늘어놓고 손이 멈추는 장면', caption: '정답이 없어서요' }; }
    ],
    '지적형': [
      function (c) { return { line: c.subject + ', 사실 ' + c.common + ' 문제가 아니에요', screen: c.subject + '의 ' + c.common + ' 쪽을 손으로 가리키는 인서트', caption: c.common + ' 문제가 아니에요' }; },
      function (c) { return { line: josa(c.subject, '은/는') + ' ' + josaRo(c.common) + ' 고르는 게 아니라 ' + c.criterion + '부터 보세요', screen: josa(c.criterion, '을/를') + ' 클로즈업으로 보여 주기', caption: c.criterion + '부터 보세요' }; },
      function (c) { return { line: '좋은 ' + josa(c.subject, '과/와') + ' 아닌 것, ' + (c.metric || c.criterion) + '에서 갈려요', screen: '두 ' + c.subject + '를 나란히 두고 차이를 짚기', caption: '여기서 갈립니다' }; }
    ],
    '수치형': [
      function (c) { return { line: (c.metric || '3가지') + ' — ' + josa(c.subject, '을/를') + ' 고를 때 이 숫자만 보세요', screen: (c.metric || '3') + '를 큰 자막으로 띄우고 ' + c.subject + ' 클로즈업', caption: c.metric || '3가지만 보세요' }; },
      function (c) { return { line: c.subject + ', 확인할 건 ' + (c.metric || '3가지') + '뿐이에요', screen: '손가락으로 1·2·3 세는 인서트', caption: '확인할 건 이것뿐' }; },
      function (c) { return { line: c.topicCore + '에 필요한 기준, ' + (c.metric || '딱 3개') + '예요', screen: '기준을 카드처럼 하나씩 띄우기', caption: '기준 3개면 끝' }; }
    ],
    '비밀형': [
      function (c) { return { line: c.topicCore + ' — 저희가 먼저 보는 기준, 알려 드릴게요', screen: '작업대·제품 트레이에서 기준이 되는 것만 손으로 꺼내 보여 주기', caption: '아무도 안 알려 줌' }; },
      function (c) { return { line: '아무도 안 알려 주는 ' + josa(c.subject, '을/를') + ' 보는 법, 3초면 돼요', screen: '카메라를 가까이 당겨 ' + c.criterion + '만 비추기', caption: '3초면 보입니다' }; },
      function (c) { return { line: josa(c.subject, '은/는') + ' ' + c.criterion + ' 하나로 갈려요. 이건 잘 안 알려 주죠', screen: c.criterion + '를 손끝으로 짚는 클로즈업', caption: '이것만 보세요' }; }
    ],
    '대비형': [
      function (c) { return { line: c.topicCore + ' — 다들 ' + c.common + '부터 보는데, 실제로는 ' + c.criterion + '에서 갈려요', screen: '흔한 방식 1초 → 우리 기준을 보여 주는 2초 대비 컷', caption: c.criterion + '에서 갈립니다' }; },
      function (c) { return { line: '싼 것과 오래 가는 것, 차이는 ' + c.criterion + ' 하나예요', screen: '왼쪽에 흔한 것, 오른쪽에 우리 것을 같은 각도로', caption: '차이는 하나' }; },
      function (c) { return { line: c.topicCore + ' — 남들 하는 방식이랑 뭐가 다른지, 하나만 보여 드릴게요', screen: '흔한 방식 1초 → 우리 방식 2초 대비 컷', caption: '여기만 다릅니다' }; }
    ]
  };

  function hooksOf(item) {
    if (!item) return [];
    if (!item.__hooks) {
      var list = A(planOf(item).hook_candidates).map(function (x, i) {
        x = (typeof x === 'string') ? { line: x } : O(x);
        return {
          type: S(x.type) || '훅', line: S(x.line || x.text), screen: S(x.screen || x.first_screen),
          caption: S(x.caption || x.first_caption), picked: !!x.picked, at: ''
        };
      }).filter(function (x) { return x.line; });
      item.__hooks = list;
    }
    return item.__hooks;
  }

  function hook3Checks(cand) {
    var line = S(cand && cand.line).trim();
    var screen = S(cand && cand.screen).trim();
    var cap = S(cand && cand.caption).trim();
    var greet = /^(안녕하세요|반갑습니다|안녕하십니까|오늘은|저는|제가|여러분)/;
    var out = [];
    out.push({ ok: !!screen, t: '시각', d: screen ? '첫 화면 있어요' : '첫 화면이 비었어요' });
    out.push({ ok: !!line, t: '음성', d: line ? '첫 대사 있어요' : '첫 대사가 비었어요' });
    out.push({ ok: !!cap, t: '자막', d: cap ? '0.5초 자막 있어요' : '0.5초 자막이 없어요' });
    out.push({ ok: !greet.test(line), t: '인사 금지', d: greet.test(line) ? '인사·자기소개로 시작해요' : '바로 본론이에요' });
    out.push({ ok: line ? !/[.。]$/.test(line) : false, t: '마침표 금지', d: /[.。]$/.test(line) ? '마침표를 빼 주세요' : '구어체로 끝나요' });
    out.push({ ok: cap ? cap.replace(/\s/g, '').length <= 14 : false, t: '자막 14자', d: cap ? cap.replace(/\s/g, '').length + '자예요' : '자막이 없어요' });
    return out;
  }

  function hookPanel(item) {
    var list = hooksOf(item);
    var applied = list.filter(function (x) { return x.picked; })[0];
    var sm = summaryOf(item);
    var hk = O(sm.hook3s);
    var first = applied || (S(hk.line) ? { type: '현재 훅', line: S(hk.line), screen: S(hk.screen), caption: S(hk.caption) } : null);
    var checks = first ? hook3Checks(first) : [];

    var buttons = HOOK_TYPES.map(function (h) {
      return '<button type="button" class="hk-btn" data-hook="' + esc(h.t) + '">' +
        '<span class="hk-btn__e">' + h.e + '</span><span class="hk-btn__t">' + esc(h.t) + '</span>' +
        '<span class="hk-btn__d">' + esc(h.d) + '</span>' +
      '</button>';
    }).join('');

    var rows = list.map(function (x, i) {
      return '<tr class="' + (x.picked ? 'is-pick' : '') + '">' +
        '<td><span class="hk-type">' + esc(x.type) + '</span>' + (x.picked ? ' <span class="pill pill--ok"><i class="pill__dot"></i>적용됨</span>' : '') + '</td>' +
        '<td><b>' + nl2br(x.line) + '</b></td>' +
        '<td>' + nl2br(x.screen || '—') + '</td>' +
        '<td>' + nl2br(x.caption || '—') + '</td>' +
        '<td class="hk-act"><button type="button" class="btn btn--soft btn--sm" data-hook-apply="' + i + '">앞 장면에 적용</button></td>' +
      '</tr>';
    }).join('');

    return '<section class="section" data-hook-panel="1">' +
      '<div class="section__head"><h3>훅 바꾸기</h3><span class="hint">6가지 유형으로 첫 2초를 다시 뽑아 비교합니다 · 첫 3초는 시각+자막+음성, 인사·로고·배경 컷 금지</span></div>' +
      '<div class="hk-bar">' + buttons +
        '<button type="button" class="hk-btn hk-btn--all" data-hook="__all"><span class="hk-btn__e">⚡</span><span class="hk-btn__t">6가지 한 번에</span><span class="hk-btn__d">유형별로 하나씩 뽑기</span></button>' +
      '</div>' +
      (first ?
        '<div class="first3">' +
          '<div class="first3__phone" aria-label="첫 3초 미리보기">' +
            '<span class="first3__badge">첫 3초</span>' +
            '<span class="first3__screen">' + nl2br(first.screen || '첫 화면') + '</span>' +
            '<span class="first3__line">' + nl2br(first.line) + '</span>' +
            '<span class="first3__cap">' + esc(first.caption || '') + '</span>' +
          '</div>' +
          '<div class="first3__side">' +
            '<p class="first3__k">지금 적용된 훅 · ' + esc(first.type) + '</p>' +
            '<p class="first3__now">' + nl2br(first.line) + '</p>' +
            '<ul class="hk3">' + checks.map(function (ch) {
              return '<li class="hk3__i' + (ch.ok ? ' is-ok' : ' is-no') + '"><b>' + (ch.ok ? '✓' : '!') + '</b> ' +
                esc(ch.t) + '<span>' + esc(ch.d) + '</span></li>';
            }).join('') + '</ul>' +
            '<p class="hint">' + (list.length ? '아래 비교표에서 다른 후보를 골라 장면 1~2에 바로 적용할 수 있어요.' : '위 유형 버튼을 누르면 첫 문장 후보가 이곳에 쌓입니다.') + '</p>' +
          '</div>' +
        '</div>' : '') +
      (list.length ?
        '<div class="table-wrap" style="margin-top:12px"><div class="table-scroll"><table class="data hookcmp" style="min-width:760px">' +
          '<thead><tr><th style="width:104px">유형</th><th style="width:26%">첫 문장</th><th style="width:22%">첫 2초 화면</th><th style="width:18%">첫 2초 자막</th><th style="width:104px">적용</th></tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table></div></div>' : '') +
      '<p class="hint" style="margin-top:10px">적용하면 <b>장면 1~2 대사</b>와 <b>첫 3초(말·화면·자막)</b>가 새로 써지고, 시간 구간도 자동으로 맞춰집니다.</p>' +
    '</section>';
  }

  function runHook(type) {
    var item = API.current();
    if (!item || !item.plan) { API.toast('기획안이 완성된 뒤에 훅을 바꿀 수 있어요', { warn: true }); return; }
    var c = hookContext(item);
    var list = hooksOf(item);
    var types = type === '__all' ? HOOK_TYPES.map(function (h) { return h.t; }) : [type];
    var made = 0;
    types.forEach(function (t) {
      var tpls = HOOK_TPL[t];
      if (!tpls) return;
      var same = list.filter(function (x) { return x.type === t; }).length;
      var tpl = tpls[same % tpls.length];
      var cand = tpl(c);
      cand.type = t;
      cand.line = S(cand.line).trim();
      cand.picked = false;
      cand.at = new Date().toISOString();
      if (list.some(function (x) { return x.line === cand.line; })) {
        var alt = tpls[(same + 1) % tpls.length](c);
        alt.type = t; alt.picked = false; alt.at = cand.at;
        if (list.some(function (x) { return x.line === alt.line; })) return;
        cand = alt;
      }
      list.unshift(cand);
      made++;
    });
    if (!made) { API.toast('같은 후보가 이미 있어요 · 다른 유형을 눌러 보세요', { ms: 2600 }); return; }
    persistHooks(item);
    API.rerender();
    API.toast(type === '__all' ? '6가지 유형 후보를 뽑았어요 · 비교표에서 골라 적용하세요' : '「' + type + '」 후보를 비교표에 쌓았어요', { ms: 3200 });
  }

  function persistHooks(item) {
    if (!item || item.sample) return;
    if (!item.plan) return;
    item.plan.hook_candidates = hooksOf(item).map(function (x) {
      return { type: x.type, line: x.line, screen: x.screen, caption: x.caption, picked: !!x.picked };
    });
    Promise.resolve(API.savePlan(item));
  }

  var BRIDGE = {
    '손해형': function (c) { return '왜냐면 ' + josa(c.subject, '은/는') + ' ' + c.criterion + '에서 갈리는데, 그건 눈에 잘 안 보이거든요'; },
    '공감형': function (c) { return '그럴 만해요. ' + josa(c.subject, '은/는') + ' 겉으로 티가 잘 안 나니까요'; },
    '지적형': function (c) { return '기준이 ' + c.common + '에 맞춰져 있어서 정작 ' + josa(c.criterion, '은/는') + ' 안 보이거든요'; },
    '수치형': function (c) { return (c.metric || '숫자 3개') + '만 봐도 절반은 걸러져요'; },
    '비밀형': function (c) { return josa(c.brandShort, '은/는') + ' ' + josa(c.criterion, '을/를') + ' 먼저 봐요'; },
    '대비형': function (c) { return '차이는 ' + c.criterion + ' 하나예요. 나머지는 비슷해 보여도 거기서 갈려요'; }
  };

  function applyHook(idx) {
    var item = API.current();
    if (!item || !item.plan) return;
    var cand = hooksOf(item)[parseInt(idx, 10)];
    if (!cand) return;
    var c = hookContext(item);
    var rows = scriptRows(item).map(function (r) { return { no: r.no, time: r.time, section: r.section, line: r.line, role: r.role }; });
    var bridge = (BRIDGE[cand.type] || function () { return '그 이유를 이어서 설명합니다.'; })(c);
    if (!rows.length) {
      rows = [
        { no: '1', time: '', section: '훅', line: cand.line, role: '' },
        { no: '2', time: '', section: '승', line: bridge, role: '' }
      ];
    } else {
      rows[0].line = cand.line;
      rows[0].section = rows[0].section || '훅';
      if (rows[1]) {
        rows[1].line = bridge;
        rows[1].section = rows[1].section || '승';
      } else {
        rows.push({ no: String(rows.length + 1), time: '', section: '승', line: bridge, role: '' });
      }
    }
    recalc(rows);
    var p = item.plan;
    p.script = rows.map(function (r) { return { no: r.no, time: r.time, section: r.section, line: r.line, role: roleOf(r, item) }; });
    p.summary = summaryOf(item);
    p.summary.hook3s = { line: cand.line, screen: cand.screen, caption: cand.caption };
    var list = hooksOf(item);
    list.forEach(function (x, i) { x.picked = (i === parseInt(idx, 10)); });
    p.hook_candidates = list.map(function (x) { return { type: x.type, line: x.line, screen: x.screen, caption: x.caption, picked: !!x.picked }; });
    API.savePlan(item);
    API.rerender();
    API.toast('「' + cand.type + '」 훅을 장면 1~2와 첫 3초에 반영했어요 · 대본 표에서 고쳐 쓸 수 있어요', { ms: 4200 });
  }

  /* ════════════════════════════════════════════════════════════
     ⑤ 촬영·편집 외주서 / 규격·검사
     ════════════════════════════════════════════════════════════ */
  function shootPrepLines(item) {
    var p = planOf(item);
    var prep = O(p.prep);
    var out = [];
    if (A(prep.items).length) out.push('· 준비물: ' + A(prep.items).map(function (x) { return S(O(x).text || x); }).join(', '));
    if (S(prep.outfit)) out.push('· 의상: ' + S(prep.outfit));
    if (S(prep.background)) out.push('· 배경: ' + S(prep.background));
    if (A(prep.order).length) out.push('· 촬영 순서: ' + A(prep.order).map(function (x, i) { return (i + 1) + ') ' + S(O(x).text || x).replace(/^\s*\d+\s*[.)]\s*/, ''); }).join(' / '));
    if (A(prep.gear).length) out.push('· 장비: ' + A(prep.gear).map(function (x) { return S(O(x).text || x); }).join(', '));
    out.push('· 장비 기준: 휴대폰 세로 고정 · 1배 렌즈 · 삼각대(또는 거치대) · 자연광 우선 · 마이크는 화면 밖 가까이');
    out.push('· 촬영 기준: 1080×1920 이상 · 30fps · 컷마다 3초 이상 여유 · 손/얼굴 프레임 확인');
    out.push('· 첫 1초: 인사·로고·배경 컷 없이 바로 제품·장면·말로 시작');
    out.push('· 실제 현장만: 스톡·인터넷 이미지로 대체하지 않기');
    return out.join('\n');
  }

  function shootScenesText(item) {
    var p = planOf(item);
    var shots = A(p.shots);
    if (!shots.length) return '';
    return shots.map(function (s, i) {
      s = (typeof s === 'string') ? { shoot: { screen: s } } : O(s);
      var sh = (typeof s.shoot === 'object') ? O(s.shoot) : { screen: s.shoot };
      var bits = [S(sh.screen), S(sh.how), S(sh.phone), S(sh.direction)].filter(Boolean);
      return (S(s.no) || (i + 1)) + ') (' + S(s.time || '') + ') ' + bits.join(' — ');
    }).join('\n');
  }

  function shootSheetText(item) {
    var p = planOf(item);
    var out = O(p.outsourcing);
    var b = O(item.brief);
    var head = '【촬영 외주서】 ' + S(item.title) + ' (9:16 · ' + lengthSec(item) + '초)\n\n' +
      '■ 기본 정보\n· 플랫폼: ' + (S(p.platform) || S(b.platform) || '인스타그램 릴스') +
      ' / 길이: ' + lengthSec(item) + '초 / 비율: 1080×1920 · 30fps\n' +
      '· 출연: ' + (S(b.appearance) || '손·제품 인서트') + ' / 톤: ' + (S(b.tone) || '가벼운 존댓말') + '\n';
    var body = S(out.shoot_script);
    if (!body) {
      body = head + '\n■ 촬영 준비 · 장비 기준\n' + shootPrepLines(item) + '\n\n■ 장면별 촬영\n' + (shootScenesText(item) || '(장면 정보 없음)') +
        '\n\n■ 주의\n· 얼굴·몸·반사된 얼굴이 프레임에 들어오면 다시 찍기\n· 손목은 단색 소매, 시계·반지 없이\n· 현장음 그대로, 보정 없이 원본 전달\n\n■ 납기: 촬영일로부터 1일 이내 / 전달: 클라우드 링크(원본)';
    }
    return body;
  }

  /* 복사할 때만 준비·장비 기준을 빠짐없이 뒤에 붙입니다(화면에서는 위에 따로 보여 줌) */
  function shootCopyText(item) {
    var t = shootSheetText(item);
    if (t.indexOf('장비 기준') < 0 && t.indexOf('준비물') < 0) {
      t += '\n\n■ 촬영 준비 · 장비 기준\n' + shootPrepLines(item);
    }
    return t;
  }

  function editSpecRows(item) {
    var sp = O(planOf(item).edit_spec);
    var p = planOf(item);
    var sec = lengthSec(item);
    var rg = charRange(sec);
    var covers = coverTitlesOf(item);
    var rows = [];
    if (S(sp.size)) rows.push(['규격', S(sp.size)]);
    rows.push(['납품 규격', '1080×1920 · 30fps · H.264(MP4) · ' + lengthSec(item) + '.0초(±0.3초) · 파일명 ' + (S(item.title) || 'reels').replace(/[\\/:*?"<>|·]/g, '').replace(/\s+/g, '_').slice(0, 30) + '_v1.mp4']);
    rows.push(['분량', '공백 제외 ' + rg.min + '~' + rg.max + '자 = 소리 내어 읽었을 때 딱 ' + sec + '초 · 넘으면 대사를 빼고, 모자라면 상황·팁을 더하기']);
    rows.push(['납품물', '자막 있는 본편 1개 + 자막 없는 버전 1개 + 썸네일 1장']);
    rows.push(['첫 1초', '인사·로고·배경 컷 금지 · 0.5초 안에 자막 · 첫 문장은 단정형']);
    rows.push(['세이프존', '상·하단 20% 비움(핵심 피사체는 가운데 60%) · 자막은 아래 22%, 위 12%는 비움']);
    if (S(sp.main_font)) rows.push(['메인 폰트', S(sp.main_font)]);
    if (S(sp.accent_font)) rows.push(['강조 폰트', S(sp.accent_font)]);
    if (A(sp.caption_rules).length) rows.push(['자막 규칙', A(sp.caption_rules).map(function (x) { return S(O(x).text || x); }).join(' / ')]);
    else rows.push(['자막 규칙', '한 줄 10자 이내(최대 14자) · 한 화면 두 줄 이내 · 아래에서 22% · 위쪽 12%는 비움 · 말 시작 +0.1초 등장 · 마침표 없이 구어체']);
    rows.push(['커버 제목', (covers.length
      ? covers.map(function (t, i) { return (i + 1) + ') ' + t + ' (' + t.length + '자)'; }).join(' / ')
      : '2개 · 각 12자 이내') + ' · 커버(썸네일)에 그대로 올리는 제목이에요']);
    var th = O(p.thumbnail_guide);
    if (S(th.text) || S(th.note)) rows.push(['썸네일 규칙', [S(th.text).replace(/\n/g, ' / '), S(th.note)].filter(Boolean).join(' — ')]);
    rows.push(['무음 검수', '소리 끄고 처음부터 끝까지 봤을 때 자막만으로 이해되는지 확인']);
    if (S(sp.cut_transition)) rows.push(['컷·전환', S(sp.cut_transition)]);
    if (S(sp.music)) rows.push(['사운드', S(sp.music)]);
    if (S(sp.color)) rows.push(['색감', S(sp.color)]);
    rows.push(['엔딩', S(sp.ending) || '"팔로우하세요" 대신 팔로우하면 뭘 더 얻는지 한 문장 (이득형 마무리)']);
    return rows;
  }

  function editSheetText(item) {
    var p = planOf(item);
    var out = O(p.outsourcing);
    var sp = O(p.edit_spec);
    if (S(out.edit_script)) {
      var t = S(out.edit_script);
      if (t.indexOf('썸네일') < 0) {
        var th = O(p.thumbnail_guide);
        if (S(th.text) || S(th.note)) t += '\n\n■ 썸네일 규칙\n· 문구: ' + S(th.text).replace(/\n/g, ' / ') + (S(th.note) ? '\n· 배치: ' + S(th.note) : '');
      }
      var covers = coverTitlesOf(item);
      if (covers.length && t.indexOf('커버 제목') < 0) {
        t += '\n\n■ 릴스 커버 제목 (각 12자 이내)\n' + covers.map(function (x, i) { return '· ' + (i + 1) + ') ' + x + ' (' + x.length + '자)'; }).join('\n');
      }
      return t;
    }
    var lines = ['【편집 외주서】 ' + S(item.title) + ' (9:16 · ' + lengthSec(item) + '초)', ''];
    editSpecRows(item).forEach(function (r) { lines.push('· ' + r[0] + ': ' + r[1]); });
    lines.push('', '■ 장면별 자막 (대본 표 기준)');
    scriptRows(item).forEach(function (r, i) {
      var ci = capInfo(r.line);
      lines.push((i + 1) + ') ' + S(r.time) + ' [' + (S(r.section) || '장면') + '] ' + S(r.line) + '  → 자막: ' + ci.lines.join(' / '));
    });
    lines.push('', '■ 납기: 편집 시작 후 1일 / 전달: MP4 + 자막 없는 버전 + 썸네일');
    return lines.join('\n');
  }

  function claimsOf(item) {
    var p = planOf(item);
    var rows = scriptRows(item);
    var sources = rows.map(function (r, i) { return { where: '장면 ' + (i + 1), text: r.line }; });
    if (S(p.caption)) sources.push({ where: '캡션', text: S(p.caption) });
    var sm = summaryOf(item);
    if (S(sm.core_message)) sources.push({ where: '핵심 메시지', text: S(sm.core_message) });
    A(sm.selling_points).forEach(function (x, i) { sources.push({ where: '소구점 ' + (i + 1), text: S(O(x).text || x) }); });

    var numRe = /(\d[\d,.]*)\s*(개|년|%|원|명|초|가지|번|배|호|만|억|위|kg|ml|등)?/g;
    var wordRe = /(후기|리뷰|재방문|만족도|최고|최초|1위|유일|보장|전액|무료|완벽|국내 최대)/g;
    var out = [];
    var seen = {};
    sources.forEach(function (s) {
      var m;
      numRe.lastIndex = 0;
      while ((m = numRe.exec(s.text))) {
        var v = S(m[0]).trim();
        var at = m.index + v.length;
        var keycap = s.text.charAt(at) === '\uFE0F' || s.text.charAt(at) === '\u20E3';
        var unitless = /^\d[\d,.]*$/.test(v.replace(/\s+/g, ''));
        if (!/\d/.test(v) || v.length > 12) continue;
        if (keycap) continue;
        if (unitless && v.replace(/\D/g, '').length < 2) continue;
        var k = s.where + '|' + v;
        if (seen[k]) continue;
        seen[k] = 1;
        out.push({ where: s.where, value: v, kind: '숫자' });
      }
      wordRe.lastIndex = 0;
      while ((m = wordRe.exec(s.text))) {
        var w = S(m[0]);
        var k2 = s.where + '|' + w;
        if (seen[k2]) continue;
        seen[k2] = 1;
        out.push({ where: s.where, value: w, kind: '표현' });
      }
    });
    return out;
  }

  var CLAIM_CHECKS = [
    '숫자·금액(개수·기간·퍼센트·가격)이 실제 확인된 값인가요?',
    '손님 후기·상담 사례는 실제 있었던 일인가요?',
    '"최고·1위·유일·최초" 같은 단정 표현에 근거가 있나요?',
    '효과·보장·환불 표현이 실제 조건과 같나요?',
    '가격·할인·이벤트가 지금 조건과 같나요?',
    '지어낸 경험담·수익 인증이 섞여 있지 않나요?',
    '스톡·예시 사진을 실제 현장 사진처럼 쓰지 않았나요?',
    '의료·법률·전문직 광고 규정에 걸리는 표현이 없나요?'
  ];

  /* ── 무료 진단 6문항 · 촬영 전 킥오프 (자료 전수 반영) ───────── */
  var DIAG_QS = [
    ['①', '가게를 한 줄로 소개한다면?', '기획안 한 줄 요약·소개'],
    ['②', '제일 자신 있는 메뉴·서비스는?', '소구점·킬링 USP'],
    ['③', '주로 오는 손님은?', '타겟·지목형 훅'],
    ['④', '처음 온 손님이 제일 많이 묻는 질문은?', '첫 3초 재료'],
    ['⑤', '영상을 본 손님이 딱 하나 해 줬으면 하는 행동은?', '마지막 CTA'],
    ['⑥', '절대 넣으면 안 되는 말·장면은?', '금지어·촬영 제외']
  ];
  var KICKOFF = [
    '질문지 6문항 답을 받았다 (특히 ④ 처음 손님 질문, ⑤ 원하는 행동)',
    '대표님 실제 사진·영상 소스를 확보했다 (스톡으로 대체하지 않기)',
    '첫 1초에 쓸 실제 장면 1개를 정했다 (인사·로고·배경 컷 금지)',
    '촬영 장소·시간·조명을 확인했다',
    '금지어·금지 장면을 확인했다 (의료·법률 표현 포함)',
    '촬영본 전달 방식과 납기를 합의했다',
    '자막 폰트·색·위치(아래 22%, 상하 20% 비움)를 합의했다',
    'CTA 링크·전화·카톡이 실제로 동작하는지 확인했다'
  ];
  function diagnoseText() {
    var lines = ['【무료 진단 질문지 6문항】', ''];
    DIAG_QS.forEach(function (q, i) { lines.push((i + 1) + '. ' + q[1] + '   → ' + q[2]); });
    lines.push('', '· ④ 답이 첫 3초, ⑤ 답이 마지막 CTA가 됩니다');
    lines.push('· 답장이 늦으면 ④·⑤만 먼저 받아도 대본의 처음과 끝이 나옵니다');
    return lines.join('\n');
  }
  function prepCoachHtml() {
    return '<section class="section" style="margin-top:0">' +
      '<div class="section__head"><h3>촬영 전 준비 — 무료 진단 6문항</h3>' +
        '<button type="button" class="btn btn--line btn--sm" data-s3copy="diagnose">진단 질문지 복사</button></div>' +
      '<div class="diagnose">' + DIAG_QS.map(function (q) {
        return '<div class="diagnose__row"><span class="diagnose__no">' + q[0] + '</span>' +
          '<span class="diagnose__q">' + esc(q[1]) + '</span>' +
          '<span class="diagnose__to">' + esc(q[2]) + '</span></div>';
      }).join('') + '</div>' +
      '<p class="hint" style="margin-top:8px">④ 답이 첫 3초, ⑤ 답이 마지막 CTA가 됩니다 · 답장이 늦는 사장님은 ④·⑤만 먼저 받아도 대본의 처음과 끝이 나와요</p>' +
    '</section>' +
    '<section class="section">' +
      '<div class="section__head"><h3>촬영 전 킥오프 체크포인트</h3><span class="hint">여기까지 확인하고 촬영을 시작해요</span></div>' +
      '<div class="checklist">' + KICKOFF.map(function (t, i) {
        return '<label class="check"><input type="checkbox" data-check="kick-' + i + '"><span class="check__text">' + esc(t) + '</span></label>';
      }).join('') + '</div>' +
    '</section>';
  }

  function specTab(item) {
    var p = planOf(item);
    var shoot = shootSheetText(item);
    var edit = editSheetText(item);
    var claims = claimsOf(item);
    var prep = shootPrepLines(item);
    var spec = editSpecRows(item);
    var th = O(p.thumbnail_guide);
    var adPanel = window.AdCheck ? window.AdCheck.panelHtml(item, { compact: true }) : '';

    var claimChips = claims.length
      ? claims.map(function (c) { return '<span class="claim"><b>' + esc(c.value) + '</b><span>' + esc(c.where) + '</span></span>'; }).join('')
      : '<span class="hint">대본·캡션에서 숫자나 단정 표현을 찾지 못했어요 · 직접 한 번 더 확인해 주세요.</span>';

    return '<div class="spec-tab">' +
      adPanel +
      prepCoachHtml() +
      '<div class="sheet-card">' +
        '<div class="sheet-card__head"><div><p class="sheet-card__t">🎥 촬영 외주서</p><p class="sheet-card__d">촬영 기사에게 그대로 보내는 문서 · 준비물·장비 기준까지 포함</p></div>' +
          '<button type="button" class="btn btn--soft btn--sm" data-s3copy="shoot">촬영 외주서 복사</button></div>' +
        '<div class="sheet-sub"><b>촬영 준비 · 장비 기준</b><pre class="sheet sheet--mini">' + esc(prep) + '</pre></div>' +
        '<div class="sheet-sub"><b>외주서 전문</b><pre class="sheet">' + esc(shoot) + '</pre></div>' +
      '</div>' +

      '<div class="sheet-card">' +
        '<div class="sheet-card__head"><div><p class="sheet-card__t">✂️ 편집 외주서</p><p class="sheet-card__d">납품 규격 · 자막 · 썸네일 규칙 · 사운드까지 한 번에</p></div>' +
          '<button type="button" class="btn btn--soft btn--sm" data-s3copy="edit">편집 외주서 복사</button></div>' +
        '<div class="sheet-sub"><b>납품 규격 · 자막 · 썸네일</b><div class="spec">' +
          spec.map(function (r) { return '<div class="spec__row"><div class="spec__k">' + esc(r[0]) + '</div><div class="spec__v">' + nl2br(r[1]) + '</div></div>'; }).join('') +
        '</div></div>' +
        (S(th.text) || S(th.note) ? '<p class="hint" style="margin-top:8px">썸네일 · ' + esc(trim(th.text || th.note, 80)) + '</p>' : '') +
        '<div class="sheet-sub"><b>외주서 전문</b><pre class="sheet">' + esc(edit) + '</pre></div>' +
      '</div>' +

      '<section class="section"><div class="section__head"><h3>지어낸 숫자 · 후기 검사</h3>' +
        '<button type="button" class="btn btn--line btn--sm" data-s3copy="claims">검사 목록 복사</button></div>' +
        '<div class="claim-box">' +
          '<p class="claim-box__k">대본·캡션에서 확인이 필요한 값</p>' +
          '<div class="claim-chips">' + claimChips + '</div>' +
          '<div class="checklist" style="margin-top:12px">' + CLAIM_CHECKS.map(function (t, i) {
            return '<label class="check"><input type="checkbox" data-check="claim-' + i + '"><span class="check__text">' + esc(t) + '</span></label>';
          }).join('') + '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section"><div class="section__head"><h3>9:16 안전영역 · 자막 위치</h3><span class="hint">릴스 UI에 자막이 가리지 않게</span></div>' +
        '<div class="safe-wrap">' +
          '<div class="safe-zone" aria-label="9대16 안전영역">' +
            '<span class="safe-zone__top">위 12% · 비움</span>' +
            '<span class="safe-zone__mid">화면 1080×1920</span>' +
            '<span class="safe-zone__cap">자막 · 아래 22%</span>' +
            '<span class="safe-zone__bottom">아래 10% · 비움(UI)</span>' +
          '</div>' +
          '<div class="safe-notes">' +
            '<p><b>자막</b> 한 줄 10자 이내(최대 14자) · 아래에서 22%</p>' +
            '<p><b>썸네일 문구</b> 위쪽 1/3, 흰 글씨 + 그림자</p>' +
            '<p><b>중요한 피사체</b> 상·하단 20%를 뺀 가운데 60% 안에</p>' +
            '<p><b>세이프존</b> 위아래 20%에는 로고·핵심 정보를 두지 않기</p>' +
            '<p><b>금지</b> 위 12%에 로고·자막 올리기</p>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<div class="spec-foot">' +
        '<button type="button" class="btn btn--primary" data-s3copy="all">외주서·규격 전체 복사</button>' +
        '<span class="hint">무료 진단 질문지 + 촬영·편집 외주서 + 검사 목록을 한 번에 복사합니다.</span>' +
      '</div>' +
    '</div>';
  }

  function claimsText(item) {
    var claims = claimsOf(item);
    var lines = ['■ 지어낸 숫자·후기 검사', ''];
    lines.push('확인이 필요한 값: ' + (claims.length ? claims.map(function (c) { return c.value + '(' + c.where + ')'; }).join(', ') : '없음'));
    lines.push('');
    CLAIM_CHECKS.forEach(function (t, i) { lines.push('[ ] ' + (i + 1) + '. ' + t); });
    return lines.join('\n');
  }

  function copyPayload(kind, item) {
    if (kind === 'shoot') return shootCopyText(item);
    if (kind === 'edit') return editSheetText(item);
    if (kind === 'claims') return claimsText(item);
    if (kind === 'diagnose') return diagnoseText();
    if (kind === 'all') return diagnoseText() + '\n\n' + shootCopyText(item) + '\n\n' + editSheetText(item) + '\n\n' + claimsText(item);
    return '';
  }

  var COPY_MSG = {
    shoot: '촬영 외주서를 복사했어요', edit: '편집 외주서를 복사했어요',
    claims: '검사 목록을 복사했어요', diagnose: '무료 진단 질문지 6문항을 복사했어요',
    all: '진단 질문지·외주서·규격 전체를 복사했어요'
  };

  /* ════════════════════════════════════════════════════════════
     이벤트
     ════════════════════════════════════════════════════════════ */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var mic = t.closest('[data-mic]');
    if (mic) { toggleMic(mic.getAttribute('data-mic')); return; }

    var hk = t.closest('[data-hook]');
    if (hk && !hk.hasAttribute('data-hook-apply')) { e.preventDefault(); runHook(hk.getAttribute('data-hook')); return; }

    var ha = t.closest('[data-hook-apply]');
    if (ha) { e.preventDefault(); applyHook(ha.getAttribute('data-hook-apply')); return; }

    var sim = t.closest('[data-gen-sim]');
    if (sim) { e.preventDefault(); openSim(API.current()); return; }
    var simRun = t.closest('[data-gen-sim-run]');
    if (simRun) { e.preventDefault(); runSim(); return; }

    var saved = t.closest('[data-gen-saved]');
    if (saved) { e.preventDefault(); API.goSaved(); return; }

    var save = t.closest('[data-script-save]');
    if (save) {
      e.preventDefault();
      var item = API.current();
      if (!item) return;
      if (item.sample) { API.toast('샘플은 저장되지 않아요 · 내 기획안에서 고쳐 주세요', { warn: true }); return; }
      saveScript(item);
      API.toast('대본을 저장했어요', { ms: 1800 });
      return;
    }

    var cp = t.closest('[data-s3copy]');
    if (cp) {
      e.preventDefault();
      var kind = cp.getAttribute('data-s3copy');
      API.copyText(copyPayload(kind, API.current()), COPY_MSG[kind] || '복사했어요');
      return;
    }

    var line = t.closest('[data-scline]');
    if (line) { startEdit(line); return; }
  });

  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || !el.classList || !el.classList.contains('is-editing')) return;
    if (!el.hasAttribute || !el.hasAttribute('data-scline')) return;
    liveEdit(el);
  });

  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (!el || !el.classList || !el.classList.contains('is-editing')) return;
    if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
    if (e.key === 'Escape') {
      e.preventDefault();
      var item = API.current();
      if (item && item.plan && el.__origScript) { item.plan.script = el.__origScript; }
      el.textContent = el.dataset.origin || '';
      el.classList.remove('is-editing');
      el.contentEditable = 'false';
      API.rerender();
    }
  });

  document.addEventListener('focusout', function (e) {
    var el = e.target;
    if (!el || !el.classList || !el.classList.contains('is-editing')) return;
    if (!el.hasAttribute || !el.hasAttribute('data-scline')) return;
    finishEdit(el);
  });

  return {
    init: init,
    wizardBody: wizardBody,
    progressHtml: progressHtml,
    progressMini: progressMini,
    progressState: progressState,
    scriptTable: scriptTable,
    scriptRows: scriptRows,
    hookPanel: hookPanel,
    specTab: specTab,
    copyPayload: copyPayload,
    claimsOf: claimsOf,
    openSim: openSim,
    coverTitles: coverTitlesOf,
    mindOf: mindOf,
    charRange: charRange,
    charsOf: charsOf,
    volumeInner: volumeInner,
    readSecOf: readSecOf
  };
})();
