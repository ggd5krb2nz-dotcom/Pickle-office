/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 랜딩페이지 만들기
   ─────────────────────────────────────────────────────────────
   · 질문 9개 → 가게 소개 페이지 한 장(초안) → 고치기 → 공개
   · 저장: Supabase public.landing_pages (status requested/completed/published)
           테이블이 아직 없으면 이 브라우저(localStorage)에만 보관합니다.
   · 내부 링크: lp.html?id=<uuid>  (로그인한 계정에서만 열리는 미리보기)
   · 레퍼런스 시안 12종도 lp.html?sample=pilates 처럼 로그인 후에만 열립니다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var CFG = window.STUDIO_CONFIG || {};
  var TABLE = 'landing_pages';
  var R = window.LPRender;
  var SAMPLES = window.LP_SAMPLES || {};
  var LS_KEY = 'sfs.lp.local.v1';

  var mainEl = document.getElementById('main');
  var crumbsEl = document.getElementById('crumbs');
  var topCountEl = document.getElementById('topbar-count');
  var lpNavCount = document.getElementById('lp-nav-count');
  var modalRoot = document.getElementById('modal-root');
  var toastRoot = document.getElementById('toast-root');
  if (!mainEl || !R) return;

  /* ── 상태 ────────────────────────────────────────────────── */
  var st = {
    active: false,
    view: 'home',          // home | projects | samples | sample | wizard | project
    filter: 'all',
    projects: [],
    loaded: false,
    tableMissing: false,
    listError: '',
    busy: false,
    wizard: { step: 0, answers: {} },
    current: null,
    tab: 'preview',
    device: 'pc',
    sampleKey: 'pilates',
    sampleCat: 'all',
    editDraft: null
  };

  /* ── 유틸 ────────────────────────────────────────────────── */
  function esc(v) { return R.esc(v); }
  function S(v) { return v == null ? '' : String(v); }
  function O(v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function toast(msg, opts) {
    opts = opts || {};
    if (!toastRoot) return;
    var el = document.createElement('div');
    el.className = 'toast' + (msg.length > 34 ? ' toast--wide' : '');
    el.innerHTML = '<svg class="toast__icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">' +
      (opts.warn
        ? '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5v6M12 16.4v.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
        : '<path d="M4.5 12.5l4.6 4.6L19.5 6.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>') +
      '</svg><span>' + esc(msg) + '</span>';
    toastRoot.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); }, 320);
    }, opts.ms || 3200);
  }
  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || '복사했어요'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(text, done); });
    } else fallback(text, done);
    function fallback(t, cb) {
      try {
        var ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
        document.execCommand('copy'); ta.remove(); cb();
      } catch (e) { toast('복사가 막혔어요 · 길게 눌러 선택해 주세요', { warn: true }); }
    }
  }
  function closeModal() {
    if (!modalRoot) return;
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    document.body.style.overflow = '';
  }
  function openModal(opts) {
    if (!modalRoot) return;
    var id = 'lm' + Date.now();
    modalRoot.innerHTML =
      '<div class="modal__backdrop" data-close="1"></div>' +
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="' + id + '-t">' +
        '<div class="modal__head"><div><p class="modal__title" id="' + id + '-t">' + esc(opts.title) + '</p>' +
        (opts.sub ? '<p class="modal__sub">' + esc(opts.sub) + '</p>' : '') + '</div>' +
        '<button class="btn btn--ghost btn--sm modal__close" data-close="1">닫기</button></div>' +
        '<div class="modal__body">' + (opts.body || '') + '</div>' +
        (opts.foot ? '<div class="modal__foot">' + opts.foot + '</div>' : '') +
      '</div>';
    modalRoot.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  if (modalRoot) {
    modalRoot.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closeModal();
    });
  }
  /* ── Realtime: 피클이 page_data 를 채우면 화면이 바로 바뀝니다 ── */
  var lpChannel = null;
  function watchLp() {
    var cl = db();
    if (!cl || lpChannel) return;
    try {
      lpChannel = cl.channel('studio-landing-pages')
        .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, function (payload) {
          var row = payload && payload.new ? payload.new : null;
          var cur = st.current;
          if (row && cur && !cur.local && row.id === cur.id) {
            st.current = Object.assign({}, cur, row);
            st.projects = st.projects.map(function (p) { return p.id === row.id ? st.current : p; });
            if (st.active) render();
            toast('피클이 페이지를 다듬었어요 · 새로고침 없이 반영했습니다');
          }
          loadProjects();
        })
        .subscribe();
    } catch (e) { console.warn('[lp realtime]', e); }
  }

  var publicBase = function () {
    try { return new URL('lp.html', location.href).href; } catch (e) { return 'lp.html'; }
  };
  function publicUrl(id) { return publicBase() + '?id=' + encodeURIComponent(id); }
  function sampleUrl(key) { return publicBase() + '?sample=' + encodeURIComponent(key); }

  /* ── 화면 주소(hash) ──────────────────────────────────
     새로고침·뒤로가기에서 지금 보던 화면을 그대로 복원합니다. */
  function hashFor() {
    if (st.view === 'projects') return '#landing-saved';
    if (st.view === 'samples') return '#landing-refs';
    if (st.view === 'sample') return '#landing-refs/' + encodeURIComponent(st.sampleKey);
    if (st.view === 'wizard') return '#landing-new';
    if (st.view === 'project' && st.current) return '#landing-page/' + encodeURIComponent(st.current.id) + '/' + st.tab;
    return '#landing';
  }
  function syncHash(push) {
    var h = hashFor();
    if (location.hash === h) return;
    try {
      if (push) history.pushState(null, '', h);
      else history.replaceState(null, '', h);
    } catch (e) {}
  }

  /* ── 저장소 ─────────────────────────────────────────────── */
  function db() {
    var a = window.PickleAuth;
    return (a && a.client()) ? a.client() : null;
  }
  function readLocal() {
    try { var raw = localStorage.getItem(LS_KEY); var arr = raw ? JSON.parse(raw) : []; return Array.isArray(arr) ? arr : []; }
    catch (e) { return []; }
  }
  function writeLocal(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list.slice(0, 40))); } catch (e) {}
  }
  function isLocal(id) { return S(id).indexOf('local-') === 0; }
  function describeDbError(err) {
    var code = (err && (err.code || err.error_code)) || '';
    var msg = S(err && err.message);
    if (code === 'PGRST205' || /could not find the table/i.test(msg) || /does not exist/i.test(msg)) {
      return { tableMissing: true, text: '아직 Supabase에 landing_pages 테이블이 없어요 · supabase_lp_setup.sql을 실행하면 서버에 저장됩니다.' };
    }
    if (code === '42501' || (err && err.status === 403) || /permission denied|row-level security/i.test(msg)) {
      return { tableMissing: false, text: '이 계정으로는 landing_pages 에 접근할 수 없어요 · RLS 정책을 확인해 주세요.' };
    }
    if (/failed to fetch|network|load failed/i.test(msg)) {
      return { tableMissing: false, text: 'Supabase에 연결하지 못했어요 · 네트워크를 확인해 주세요.' };
    }
    return { tableMissing: false, text: msg ? msg.slice(0, 160) : '알 수 없는 오류가 났어요.' };
  }

  async function loadProjects() {
    var local = readLocal();
    var cl = db();
    if (!cl) {
      /* 로그인 전에는 저장된 초안도 읽어 화면에 그리지 않습니다. */
      if (window.PickleAuth && window.PickleAuth.required) {
        st.projects = []; st.loaded = false; return;
      }
      st.projects = local; st.loaded = true; render(); return;
    }
    var res = await cl.from(TABLE)
      .select('id,title,status,brief,page_data,created_at,updated_at')
      .order('created_at', { ascending: false })
      .limit(100);
    if (res.error) {
      var d = describeDbError(res.error);
      st.tableMissing = d.tableMissing;
      if (!d.tableMissing) st.listError = d.text;
      st.projects = local;
    } else {
      st.tableMissing = false;
      st.listError = '';
      st.projects = (res.data || []).map(function (row) { return Object.assign({}, row, { local: false }); });
    }
    st.loaded = true;
    syncCounts();
    render();
  }

  async function insertProject(payload, opts) {
    opts = opts || {};
    var cl = db();
    if (cl) {
      var res = await cl.from(TABLE).insert(payload)
        .select('id,title,status,brief,page_data,created_at,updated_at').single();
      if (!res.error && res.data) return { ok: true, data: res.data };
      var d = describeDbError(res.error);
      if (!d.tableMissing) return { ok: false, error: d.text };
      st.tableMissing = true;
    }
    if (opts.allowLocal === false) {
      return { ok: false, error: '저장소(landing_pages)가 아직 없어요 · Supabase에서 supabase_lp_setup.sql을 실행해 주세요.', tableMissing: true };
    }
    var row = Object.assign({
      id: 'local-' + Date.now(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }, payload, { local: true });
    writeLocal([row].concat(readLocal()));
    return { ok: true, data: row, local: true };
  }

  async function updateProject(id, patch) {
    if (isLocal(id)) {
      var list = readLocal();
      var idx = list.findIndex(function (r) { return r.id === id; });
      if (idx < 0) return { ok: false, error: '이 브라우저에서 만든 초안을 찾지 못했어요' };
      list[idx] = Object.assign({}, list[idx], patch, { updated_at: new Date().toISOString() });
      writeLocal(list);
      return { ok: true, data: list[idx], local: true };
    }
    var cl = db();
    if (!cl) return { ok: false, error: '로그인이 필요해요' };
    var res = await cl.from(TABLE).update(patch).eq('id', id)
      .select('id,title,status,brief,page_data,created_at,updated_at').single();
    if (res.error) return { ok: false, error: describeDbError(res.error).text };
    return { ok: true, data: res.data };
  }

  function statusMeta(s) {
    if (s === 'published') return { cls: 'pill--soft', label: '링크 켜짐' };
    if (s === 'completed') return { cls: 'pill--ok', label: '완성됨' };
    return { cls: 'pill--wait', label: '요청됨' };
  }
  function statusPill(s) {
    var m = statusMeta(s);
    return '<span class="pill ' + m.cls + '"><i class="pill__dot"></i>' + m.label + '</span>';
  }
  function pageOf(item) {
    var raw = O(item && item.page_data);
    if (Object.keys(raw).length) return raw;
    return R.pageDataFromBrief(O(item && item.brief));
  }

  /* ── 실제 사진 올리기 (파일 → 줄이기/압축 → 저장) ──────────────
     대표님 사진이 항상 먼저입니다. 스톡·예시 사진으로 실제 사례를
     대체하지 않도록, 올리지 않은 칸은 '예시' 배지로 표시합니다. */
  var PHOTO_MAX_W = 1200;
  var PHOTO_MAX_H = 1600;

  function readImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('사진 파일(jpg·png)만 올릴 수 있어요')); return; }
      if (file.size > 20 * 1024 * 1024) { reject(new Error('사진이 너무 커요 · 20MB 이하로 올려 주세요')); return; }
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('사진을 읽지 못했어요')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('사진을 열지 못했어요 · 다른 사진으로 시도해 주세요')); };
        img.onload = function () {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var scale = Math.min(1, PHOTO_MAX_W / w, PHOTO_MAX_H / h);
          var ow = Math.max(1, Math.round(w * scale));
          var oh = Math.max(1, Math.round(h * scale));
          try {
            var cv = document.createElement('canvas');
            cv.width = ow; cv.height = oh;
            var cx = cv.getContext('2d');
            cx.fillStyle = '#FFFFFF';
            cx.fillRect(0, 0, ow, oh);
            cx.drawImage(img, 0, 0, ow, oh);
            resolve({ src: cv.toDataURL('image/jpeg', 0.82), w: ow, h: oh, name: file.name });
          } catch (err) {
            resolve({ src: String(fr.result), w: w, h: h, name: file.name });
          }
        };
        img.src = String(fr.result);
      };
      fr.readAsDataURL(file);
    });
  }

  function themeNow(explicit) {
    return R.themeOf(explicit || a('theme') || (R.CATEGORY_PRESETS[a('category')] || {}).theme || 'cream');
  }
  function photoExampleSrc(theme) {
    try { return R.examplePhotoUrl(R.themeOf(theme), { baseUrl: location.href }); } catch (e) { return 'assets/lp/pilates.jpg'; }
  }
  function photoSlotHtml(kind, label, val, opts) {
    opts = opts || {};
    var theme = themeNow(opts.theme);
    var has = !!S(val).trim();
    var id = 'upl-' + String(kind).replace(/[^a-z0-9]+/gi, '-');
    return '<div class="ph-slot' + (has ? ' is-filled' : '') + '">' +
      '<div class="ph-slot__thumb">' +
        (has
          ? '<img src="' + esc(val) + '" alt="' + esc(label) + '" />'
          : '<img src="' + esc(photoExampleSrc(theme)) + '" alt="' + esc(label) + ' 예시 사진" />' +
            '<span class="ph-badge">예시</span>') +
      '</div>' +
      '<div class="ph-slot__body">' +
        '<p class="ph-slot__label">' + esc(label) + '</p>' +
        '<p class="ph-slot__state' + (has ? ' is-ok' : '') + '">' + (has ? '실제 사진 · 올림' : '예시 사진 · 대표님 사진으로 교체') + '</p>' +
        (opts.hint ? '<p class="ph-slot__hint">' + esc(opts.hint) + '</p>' : '') +
        '<div class="ph-slot__acts">' +
          '<label class="btn btn--line btn--sm" for="' + esc(id) + '">' + (has ? '사진 바꾸기' : '사진 올리기') + '</label>' +
          '<input id="' + esc(id) + '" class="ph-input" type="file" accept="image/*" data-lp-upload="' + esc(kind) + '" data-upload-scope="' + esc(opts.scope || 'wizard') + '" />' +
          (has ? '<button type="button" class="btn btn--ghost btn--sm" data-lp-photo-clear="' + esc(kind) + '" data-upload-scope="' + esc(opts.scope || 'wizard') + '">빼기</button>' : '') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function processList() {
    var list = Array.isArray(st.wizard.answers.process_steps) ? st.wizard.answers.process_steps : [];
    var out = [];
    for (var i = 0; i < 4; i++) {
      var it = O(list[i]);
      out.push({ t: S(it.t), d: S(it.d), image: S(it.image) });
    }
    return out;
  }
  function carCase() {
    var list = Array.isArray(st.wizard.answers.car_cases) ? st.wizard.answers.car_cases : [];
    var c = O(list[0]);
    var sh = O(c.shots);
    return {
      title: S(c.title), price: S(c.price), note: S(c.note),
      shots: { front: S(sh.front), side: S(sh.side), dash: S(sh.dash), engine: S(sh.engine) }
    };
  }
  function isCarCat() { return /자동차/.test(S(a('category'))); }

  /* 실제/예시 사진 감사 — 최종본 전 교체 체크 */
  function arr(v) { return Array.isArray(v) ? v : []; }
  function photoAudit(page) {
    var p = O(page);
    var rows = [];
    rows.push({ label: '대표 사진', ok: !!S(p.hero_image).trim() });
    rows.push({ label: 'CTA 옆 신뢰 사진', ok: !!S(p.trust_image).trim() });
    arr(p.process_steps).forEach(function (st, i) {
      st = O(st);
      if (S(st.t).trim() || S(st.d).trim() || S(st.image).trim()) rows.push({ label: '절차 ' + (i + 1) + '단계 사진', ok: !!S(st.image).trim() });
    });
    arr(p.car_cases).forEach(function (c) {
      var sh = O(O(c).shots);
      R.CAR_SLOTS.forEach(function (slot) { rows.push({ label: '사례 4컷 · ' + slot.label, ok: !!S(sh[slot.k]).trim() }); });
    });
    return rows;
  }
  function photoAuditHtml(page) {
    var rows = photoAudit(page);
    var miss = rows.filter(function (r) { return !r.ok; });
    return '<div class="ph-audit' + (miss.length ? ' is-warn' : ' is-ok') + '">' +
      '<p class="ph-audit__t">' + (miss.length
        ? '사진 교체 확인 · 예시·빈 칸 ' + miss.length + '개'
        : '사진 교체 확인 · 실제 사진으로 모두 채워졌어요') + '</p>' +
      '<div class="ph-audit__list">' + rows.map(function (r) {
        return '<span class="ph-audit__row' + (r.ok ? ' is-ok' : '') + '"><i>' + (r.ok ? '✓' : '!') + '</i>' + esc(r.label) + ' <b>' + (r.ok ? '실제' : '예시·없음') + '</b></span>';
      }).join('') + '</div>' +
      '<p class="ph-audit__d">' + (miss.length
        ? '최종본 전에 <b>예시·빈 칸</b>을 대표님 실제 사진으로 바꿔 주세요. 예시 사진은 실제 사례가 아닙니다.'
        : '모두 실제 사진입니다 · 이대로 링크를 켜도 됩니다.') + '</p>' +
    '</div>';
  }

  /* ── 화면 ───────────────────────────────────────────────── */
  function setCrumbs(items) {
    if (!crumbsEl) return;
    crumbsEl.innerHTML = items.map(function (t, i) {
      var last = i === items.length - 1;
      return (i ? '<span class="crumbs__sep">/</span>' : '') +
        '<span' + (last ? ' class="crumbs__now"' : '') + '>' + esc(t) + '</span>';
    }).join('');
  }
  function syncCounts() {
    if (!lpNavCount) return;
    var n = st.projects.length;
    lpNavCount.hidden = !n;
    lpNavCount.textContent = String(n);
  }

  function render() {
    if (!st.active) return;
    if (window.StudioSetNav) {
      window.StudioSetNav(st.view === 'samples' || st.view === 'sample' ? 'lp-samples'
        : (st.view === 'projects' || st.view === 'project') ? 'lp-projects' : 'lp');
    }
    syncCounts();
    if (topCountEl) topCountEl.textContent = '랜딩 ' + st.projects.length;
    st.busy = st.busy || false;
    if (st.view === 'projects') renderProjects();
    else if (st.view === 'samples') renderSamples();
    else if (st.view === 'sample') renderSample();
    else if (st.view === 'wizard') renderWizard();
    else if (st.view === 'project') renderProject();
    else renderHome();
    syncHash(false);
  }

  /* 실제 페이지를 그대로 축소해 보여 주는 미니 프리뷰 (색 박스 대신) */
  function liveThumb(page, size) {
    var doc = R.docHtml(page, { noindex: true, mini: true, baseUrl: location.href });
    var src = doc.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return '<span class="sflp-live' + (size === 'lg' ? ' sflp-live--lg' : '') + '">' +
      '<iframe class="sflp-live__frame" title="' + esc(page.name) + ' 실제 페이지 미리보기" aria-hidden="true" tabindex="-1" loading="lazy" scrolling="no" srcdoc="' + src + '"></iframe>' +
      '<span class="sflp-live__tag">예시</span>' +
    '</span>';
  }

  /* 홈 */
  function renderHome() {
    setCrumbs(['랜딩페이지']);
    var total = st.projects.length;
    var pub = st.projects.filter(function (p) { return p.status === 'published'; }).length;
    /* 공개 = 로그인 전용 내부 링크 */
    var req = st.projects.filter(function (p) { return p.status === 'requested'; }).length;

    var h = '<div class="wrap">';
    h += '<section class="sflp-hero">' +
      '<p class="hero__eyebrow">LANDING PAGE · STUDIO</p>' +
      '<h1 class="sflp-hero__title">영상이 데려온 손님이<br>머무는 페이지 한 장.</h1>' +
      '<p class="hero__desc">질문 9개에 답하면 가게 소개 페이지가 끝까지 나옵니다. 만들고, 고치고, 내부 링크로 열어 보세요. 링크·미리보기는 로그인한 계정에서만 열립니다.</p>' +
      '<div class="sflp-stages">' +
        '<span class="sflp-stage is-on"><i>1</i>질문 9개</span>' +
        '<span class="sflp-stage"><i>2</i>구성 만들기</span>' +
        '<span class="sflp-stage"><i>3</i>고치기</span>' +
        '<span class="sflp-stage"><i>4</i>링크</span>' +
      '</div>' +
      '<div class="hero__stats">' +
        '<div class="stat"><b>' + total + '</b><span>내 랜딩페이지</span></div>' +
        '<div class="stat"><b>' + req + '</b><span>피클 작업 중</span></div>' +
        '<div class="stat"><b>' + pub + '</b><span>링크 켜짐</span></div>' +
      '</div>' +
    '</section>';

    if (st.tableMissing) {
      h += '<div class="notice" style="margin-top:16px"><span>저장소(<b>landing_pages</b>)가 아직 없어서 지금 만드는 페이지는 <b>이 브라우저에만</b> 저장됩니다. Supabase SQL Editor에서 <b>supabase_lp_setup.sql</b>을 한 번 실행하면 서버에 쌓이고 내부 링크도 열립니다.</span></div>';
    } else if (st.listError) {
      h += '<div class="notice" style="margin-top:16px"><span>' + esc(st.listError) + '</span></div>';
    }

    h += '<div class="sflp-cards">' +
      '<button class="sflp-card sflp-card--main" data-lp="new">' +
        '<span class="sflp-card__icon">' + plusIcon() + '</span>' +
        '<span class="sflp-card__title">새로 만들기</span>' +
        '<span class="sflp-card__desc">질문 9개에 답하면 끝까지 만들어 드려요</span>' +
      '</button>' +
      '<button class="sflp-card" data-lp="samples">' +
        '<span class="sflp-card__icon">' + gridIcon() + '</span>' +
        '<span class="sflp-card__title">레퍼런스 시안</span>' +
        '<span class="sflp-card__desc">업종별 예시 ' + Object.keys(SAMPLES).length + '가지부터 보고 시작</span>' +
      '</button>' +
      '<button class="sflp-card" data-lp="projects">' +
        '<span class="sflp-card__icon">' + listIcon() + '</span>' +
        '<span class="sflp-card__title">내 프로젝트</span>' +
        '<span class="sflp-card__desc">' + (total ? total + '개' : '아직 없어요') + '</span>' +
      '</button>' +
    '</div>';

    /* 최근 프로젝트 */
    if (total) {
      h += '<div class="block-head"><h2>최근에 만든 페이지</h2><button class="btn btn--soft btn--sm" data-lp="projects">전체 보기</button></div>' +
        '<div class="plan-list">' + st.projects.slice(0, 3).map(projectRow).join('') + '</div>';
    }

    /* 레퍼런스 미니 */
    h += '<div class="block-head"><h2>레퍼런스 시안</h2><button class="btn btn--soft btn--sm" data-lp="samples">' + Object.keys(SAMPLES).length + '종 모두 보기</button></div>' +
      '<div class="sflp-mini">' + Object.keys(SAMPLES).slice(0, 6).map(function (k) {
        var s = SAMPLES[k];
        return '<div class="sflp-mini__item" role="button" tabindex="0" data-lp="open-sample" data-key="' + esc(k) + '">' +
          liveThumb(s.page) +
          '<span class="sflp-mini__label">' + esc(s.label) + '</span>' +
          '<span class="sflp-mini__tone">' + esc(s.toneLabel) + ' · ' + esc(s.industry) + '</span>' +
        '</div>';
      }).join('') + '</div>';

    h += '<p class="hint" style="margin-top:22px"><b>보안 잠금</b> · 페이지·시안 주소(<b>lp.html?…</b>)는 로그인한 윤영 님 계정에서만 열립니다. 다른 사람이 링크를 받아도 로그인 화면으로 돌아가요.</p>';
    h += '</div>';
    mainEl.innerHTML = h;
  }

  function projectRow(p) {
    var m = statusMeta(p.status);
    var thumb = S(p.title || '?').replace(/\[|\]/g, '').trim().slice(0, 1);
    var meta = ['<span class="pill ' + m.cls + '">' + m.label + '</span>'];
    if (p.created_at) meta.push('<span>' + fmtDay(p.created_at) + ' 만듦</span>');
    if (p.status === 'published') meta.push('<span>내부 링크 켜짐</span>');
    if (p.local) meta.push('<span class="pill pill--line">이 브라우저</span>');
    return '<button class="plan-item" data-lp="open-project" data-id="' + esc(p.id) + '">' +
      '<span class="plan-item__thumb">' + esc(thumb) + '</span>' +
      '<span class="plan-item__body">' +
        '<span class="plan-item__title">' + esc(p.title || '제목 없는 페이지') + '</span>' +
        '<span class="plan-item__meta">' + meta.join('') + '</span>' +
      '</span>' +
      '<svg class="plan-item__chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
    '</button>';
  }

  /* 내 프로젝트 */
  function renderProjects() {
    setCrumbs(['랜딩페이지', '내 프로젝트']);
    var filtered = st.projects.filter(function (p) { return st.filter === 'all' || p.status === st.filter; });
    var cnt = function (s) { return st.projects.filter(function (p) { return p.status === s; }).length; };
    var h = '<div class="wrap"><div class="detail__head"><div><h1 class="detail__title">내 프로젝트</h1>' +
      '<p class="detail__sub"><span>랜딩페이지 ' + st.projects.length + '개</span><span>링크 켜짐 ' + cnt('published') + '개</span></p></div>' +
      '<button class="btn btn--primary" data-lp="new">+ 새로 만들기</button></div>';

    if (!st.loaded) {
      h += '<div class="empty"><div class="empty__icon">⏳</div>불러오는 중…</div></div>';
      mainEl.innerHTML = h; return;
    }

    h += '<div class="suggests" style="margin:16px 0 12px">' +
      [['all', '전체 ' + st.projects.length], ['requested', '요청됨 ' + cnt('requested')], ['completed', '완성 ' + cnt('completed')], ['published', '링크 ' + cnt('published')]]
        .map(function (f) { return '<button class="suggest' + (st.filter === f[0] ? ' is-on' : '') + '" data-lp="filter" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') +
      '<button class="suggest" data-lp="reload">새로고침</button></div>';

    if (!filtered.length) {
      h += '<div class="empty"><div class="empty__icon">🌐</div>' +
        (st.projects.length ? '이 상태의 페이지는 아직 없어요.' : '아직 만든 페이지가 없어요.<br>질문 9개로 첫 페이지를 만들어 보세요.') +
        '</div>';
    } else {
      h += '<div class="plan-list">' + filtered.map(projectRow).join('') + '</div>';
    }
    h += '</div>';
    mainEl.innerHTML = h;
  }

  /* 레퍼런스 시안 — 업종 분류(카테고리) 필터 */
  function sampleCatOf(k) {
    var sample = SAMPLES[k] || {};
    return sample.lpCat || 'life';
  }
  function lpCatLabel(k) {
    var list = R.LP_CATS || [];
    for (var i = 0; i < list.length; i++) if (list[i].k === k) return list[i].label;
    return '일상·체험형';
  }
  function renderSamples() {
    setCrumbs(['랜딩페이지', '레퍼런스 시안']);
    var keys = Object.keys(SAMPLES);
    var cats = R.LP_CATS || [{ k: 'all', label: '전체' }];
    var countOf = function (k) {
      return k === 'all' ? keys.length : keys.filter(function (x) { return sampleCatOf(x) === k; }).length;
    };
    var list = keys.filter(function (k) { return st.sampleCat === 'all' || sampleCatOf(k) === st.sampleCat; });
    var chips = cats.map(function (c) {
      var n = countOf(c.k);
      if (!n) return '';
      return '<button class="suggest' + (st.sampleCat === c.k ? ' is-on' : '') + '" data-lp="sample-cat" data-cat="' + esc(c.k) + '">' +
        esc(c.label) + ' <span class="lp-cat__n">' + n + '</span></button>';
    }).join('');

    var h = '<div class="wrap"><div class="detail__head"><div>' +
      '<h1 class="detail__title">레퍼런스 시안 ' + keys.length + '종</h1>' +
      '<p class="detail__sub"><span>업종별로 분류했어요 · 톤만 가져다 내 가게로 시작할 수 있어요</span></p></div>' +
      '<button class="btn btn--line" data-lp="home">← 홈</button></div>' +
      '<div class="lp-cats">' + chips + '</div>' +
      '<p class="hint" style="margin:2px 0 6px">' + esc(lpCatLabel(st.sampleCat)) +
        (st.sampleCat === 'all' ? ' · 신뢰·상담형(변호사·세무사·노무사) / 프리미엄 의료형(피부과·성형외과) / 전후·사례형(인테리어) / 사례·증거형(중고차)' : '') + '</p>' +
      '<div class="sflp-grid">';
    list.forEach(function (k) {
      var s = SAMPLES[k];
      h += '<article class="sflp-sample">' +
        '<div class="sflp-live-btn" role="button" tabindex="0" data-lp="open-sample" data-key="' + esc(k) + '" aria-label="' + esc(s.label) + ' 실제 페이지 미리보기">' +
          liveThumb(s.page, 'lg') +
        '</div>' +
        '<div class="sflp-sample__body">' +
          '<p class="sflp-sample__title">' + esc(s.label) + '<span class="badge-example">예시</span></p>' +
          '<p class="sflp-sample__meta"><b class="lp-cat__tag">' + esc(lpCatLabel(sampleCatOf(k))) + '</b> · ' + esc(s.toneLabel) + ' · ' + esc(s.industry) + '</p>' +
          '<div class="sflp-sample__actions">' +
            '<button class="btn btn--soft btn--sm" data-lp="open-sample" data-key="' + esc(k) + '">미리보기</button>' +
            '<button class="btn btn--line btn--sm" data-lp="start-from-sample" data-key="' + esc(k) + '">이 톤으로 시작</button>' +
            '<a class="btn btn--ghost btn--sm" href="' + esc(sampleUrl(k)) + '" target="_blank" rel="noopener">시안 열기 ↗</a>' +
          '</div>' +
        '</div>' +
      '</article>';
    });
    h += '</div><p class="hint" style="margin-top:18px">모두 <b>예시 시안</b>입니다 · 실제 페이지·시안 주소는 <b>로그인한 계정에서만</b> 열립니다 · 예) <code class="mono">lp.html?sample=usedcar</code></p></div>';
    mainEl.innerHTML = h;
  }

  /* 샘플 미리보기 */
  function renderSample() {
    var s = SAMPLES[st.sampleKey] || SAMPLES[Object.keys(SAMPLES)[0]];
    if (!s) { renderSamples(); return; }
    setCrumbs(['랜딩페이지', '레퍼런스 시안', s.label]);
    var h = '<div class="wrap"><div class="detail__head"><div>' +
      '<h1 class="detail__title">' + esc(s.page.name) + '</h1>' +
      '<p class="detail__sub"><span class="pill pill--sample">예시 시안</span><span>' + esc(lpCatLabel(sampleCatOf(st.sampleKey))) + '</span><span>' + esc(s.toneLabel) + '</span><span>' + esc(s.industry) + '</span><span>저장되지 않음</span></p></div>' +
      '<button class="btn btn--line" data-lp="samples">← 시안 목록</button></div>';
    h += previewToolbar({ sample: true, key: st.sampleKey });
    h += previewBody(s.page);
    h += '<div class="sflp-actions2">' +
      '<button class="btn btn--primary" data-lp="start-from-sample" data-key="' + esc(st.sampleKey) + '">이 톤으로 내 페이지 만들기</button>' +
      '<a class="btn btn--line" href="' + esc(sampleUrl(st.sampleKey)) + '" target="_blank" rel="noopener">시안 미리보기 열기 ↗</a>' +
    '</div></div>';
    mainEl.innerHTML = h;
  }

  /* ── 미리보기 공통 ───────────────────────────────────────── */
  function previewToolbar(opts) {
    opts = opts || {};
    var device = st.device;
    var h = '<div class="sflp-toolbar">' +
      '<div class="sflp-device" role="group" aria-label="미리보기 화면">' +
        '<button class="sflp-device__btn' + (device === 'pc' ? ' is-on' : '') + '" data-lp="device" data-d="pc">' + pcIcon() + 'PC</button>' +
        '<button class="sflp-device__btn' + (device === 'mobile' ? ' is-on' : '') + '" data-lp="device" data-d="mobile">' + phoneIcon() + '휴대폰 390</button>' +
      '</div>' +
      '<span class="sflp-toolbar__spacer"></span>';
    if (opts.sample) {
      h += '<a class="btn btn--line btn--sm" href="' + esc(sampleUrl(opts.key)) + '" target="_blank" rel="noopener">새 탭에서 열기 ↗</a>';
    } else {
      var published = st.current && st.current.status === 'published';
      h += '<button class="btn btn--line btn--sm" data-lp="download">HTML 다운로드</button>';
      h += '<button class="btn btn--soft btn--sm" data-lp="tab" data-lptab="edit">고치기</button>';
      h += published
        ? '<button class="btn btn--line btn--sm" data-lp="tab" data-lptab="publish">링크 켜짐 · 주소</button>'
        : '<button class="btn btn--primary btn--sm" data-lp="publish">내부 링크 켜기</button>';
    }
    h += '</div>';
    return h;
  }
  function previewBody(page) {
    var doc = R.docHtml(page, { noindex: true });
    var src = doc.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    if (st.device === 'mobile') {
      return '<div class="sflp-phone"><div class="sflp-phone__notch"></div>' +
        '<iframe class="sflp-phone__frame" title="휴대폰 미리보기" srcdoc="' + src + '"></iframe></div>' +
        '<p class="sflp-preview__cap">휴대폰 390px · 하단에 고정 버튼이 붙습니다</p>';
    }
    return '<div class="sflp-screen"><iframe class="sflp-screen__frame" title="PC 미리보기" srcdoc="' + src + '"></iframe></div>' +
      '<p class="sflp-preview__cap">PC 화면 · 가운데 720px 폭으로 읽히게 만들었습니다</p>';
  }

  /* ── 위자드 ─────────────────────────────────────────────── */
  var CATS = Object.keys(R.CATEGORY_PRESETS);

  var STEPS = [
    { key: 'name', tag: '기본 정보', q: '가게 이름이 뭐예요?', hint: '간판에 쓰는 이름 그대로 적어 주세요. 페이지 맨 위에 크게 들어갑니다.', type: 'text', ph: '예) 을지 평양냉면', required: true, suggests: ['을지 평양냉면', '숨 필라테스', '손끝 네일', '새하얀 세탁'] },
    { key: 'tagline', tag: '한 줄 소개', q: '어떤 가게인지 한 줄로 알려 주세요', hint: '업종을 고르면 디자인 톤과 기본 문구가 자동으로 잡혀요.', type: 'tagline', required: true, ph: '예) 매일 아침 직접 뽑는 평양냉면 · 물냉면 9,000원' },
    { key: 'menu', tag: '메뉴·가격', q: '대표 메뉴나 상품, 가격을 적어 주세요', hint: '많이 나가는 것부터 4개까지. 가격을 비우면 "문의"로 표시됩니다.', type: 'menu', required: true },
    { key: 'differentiator', tag: '다른 점', q: '다른 집과 다르게 하는 것 하나만 알려 주세요', hint: '"친절해요"보다 "매일 아침 육수부터"처럼 실제로 지키는 것이 좋아요.', type: 'diff', ph: '예) 매일 새벽 6시에 육수를 내고, 하루 80그릇만 팝니다' },
    { key: 'quote', tag: '손님 한마디', q: '손님이 해 준 말 중 기억나는 한마디가 있나요?', hint: '없으면 이 섹션을 빼고 만듭니다.', type: 'quote', ph: '예) 여기 냉면 먹으려고 회사에서 일부러 와요' },
    { key: 'cta', tag: '버튼', q: '페이지를 본 손님이 뭘 하면 좋겠어요?', hint: '한 가지만 고르는 게 가장 잘 통해요. 링크·전화번호를 꼭 넣어 주세요.', type: 'cta', required: true },
    { key: 'place', tag: '위치·시간', q: '어디서, 언제 하세요?', hint: '주소나 여는 시간이 없으면 손님이 전화를 못 하니, 아는 만큼만 적어 주세요.', type: 'place' },
    { key: 'design', tag: '사진·디자인', q: '가게 사진과 디자인 톤을 골라 주세요', hint: '사진이 없으면 업종에 맞는 예시 사진이 들어가고, 화면에 \u201c예시 사진\u201d이라고 표시됩니다.', type: 'design' },
    { key: 'final', tag: '최종 확인', q: '이 내용으로 페이지를 만들까요?', hint: '요청하면 이 브라우저 목록에 저장되고, 미리보기·고치기·링크까지 바로 할 수 있어요.', type: 'final', required: true }
  ];

  function a(k) { return st.wizard.answers[k]; }
  function cur() { return STEPS[st.wizard.step]; }
  function answers() { return st.wizard.answers; }

  function stageBar(activeIdx) {
    var items = ['질문', '만들기', '고치기', '링크'];
    return '<div class="sflp-stages sflp-stages--wiz">' + items.map(function (t, i) {
      return '<span class="sflp-stage' + (i === activeIdx ? ' is-on' : '') + '"><i>' + (i + 1) + '</i>' + t + '</span>';
    }).join('') + '</div>';
  }

  function renderWizard() {
    var idx = st.wizard.step;
    var step = STEPS[idx];
    setCrumbs(['랜딩페이지', '새로 만들기', (idx + 1) + '/9']);
    var pct = Math.round(((idx + 1) / STEPS.length) * 100);
    var dots = STEPS.map(function (s, i) {
      return '<i class="progress__dot' + (i < idx ? ' is-done' : i === idx ? ' is-now' : '') + '"></i>';
    }).join('');

    var h = '<div class="wizard">' +
      stageBar(st.busy ? 1 : 0) +
      (st.wizard.fromSample ? '<div class="notice notice--sample" style="margin-bottom:12px"><span><b>예시</b> · ' + esc(st.wizard.fromSample) + ' 시안의 톤만 가져왔어요. 가게 이름·소개·메뉴는 직접 적어 주세요.</span></div>' : '') +
      '<div class="wizard__top"><button class="wizard__back" data-lp="w-exit">← 나가기</button>' +
      '<span class="wizard__counter">질문 ' + (idx + 1) + ' / 9 · ' + esc(step.tag) + '</span></div>' +
      '<div class="progress"><div class="progress__bar"><div class="progress__fill" style="width:' + pct + '%"></div></div>' +
      '<div class="progress__dots">' + dots + '</div></div>' +
      '<div class="qcard"><p class="qcard__no">질문 ' + (idx + 1) + ' / 9 · ' + esc(step.tag) +
      ' <span class="' + (step.required ? 'req' : 'opt') + '">' + (step.required ? '필수' : '선택') + '</span></p>' +
      '<h1 class="qcard__q">' + esc(step.q) + '</h1>' +
      (step.hint ? '<p class="qcard__hint">' + esc(step.hint) + '</p>' : '') +
      '<div class="qcard__body">' + stepBody(step) + '</div>' +
      '<p class="qcard__err" id="wiz-err" role="alert"></p></div>';

    h += '<div class="wizard__foot">' +
      (idx > 0 ? '<button class="btn btn--line" data-lp="w-prev"' + (st.busy ? ' disabled' : '') + '>이전</button>' : '') +
      '<span class="spacer"></span>';
    if (step.type === 'final') {
      h += '<button class="btn btn--primary btn--lg" data-lp="submit"' + (st.busy ? ' disabled' : '') + '>' +
        (st.busy ? '만드는 중…' : sparkIcon() + '피클에게 랜딩페이지 요청하기') + '</button>';
    } else {
      if (['tagline', 'diff', 'quote', 'design'].indexOf(step.type) >= 0) {
        h += '<button class="skip" data-lp="w-skip">건너뛰기</button>';
      }
      h += '<button class="btn btn--primary" data-lp="w-next">다음' + (idx === STEPS.length - 2 ? ' (마지막 확인)' : '') + ' →</button>';
    }
    h += '</div></div>';
    mainEl.innerHTML = h;
  }

  function stepBody(step) {
    var v = a(step.key);

    if (step.type === 'text') {
      return '<input class="input" data-lp-field="name" type="text" value="' + esc(v || '') + '" placeholder="' + esc(step.ph) + '" />' +
        '<div class="suggests">' + step.suggests.map(function (s) {
          return '<button type="button" class="suggest" data-lp="suggest" data-k="name" data-v="' + esc(s) + '">' + esc(s) + '</button>';
        }).join('') + '</div>';
    }

    if (step.type === 'tagline') {
      return '<textarea class="textarea" data-lp-field="tagline" placeholder="' + esc(step.ph) + '" style="min-height:92px">' + esc(v || '') + '</textarea>' +
        '<p class="section-title" style="font-size:13.5px;margin:18px 0 8px">업종 태그</p>' +
        '<div class="sflp-cats">' + CATS.map(function (c) {
          return '<button type="button" class="suggest' + (a('category') === c ? ' is-on' : '') + '" data-lp="cat" data-v="' + esc(c) + '">' + esc(c) + '</button>';
        }).join('') + '</div>' +
        '<p class="hint" style="margin-top:10px">업종을 고르면 톤과 &lsquo;다른 점&rsquo; 기본 문구가 자동으로 들어갑니다. 마지막에 바꿀 수 있어요.</p>';
    }

    if (step.type === 'menu') {
      var menu = Array.isArray(a('menu')) ? a('menu') : [];
      var rows = '';
      for (var i = 0; i < 4; i++) {
        var m = O(menu[i]);
        rows += '<div class="sflp-menu-row">' +
          '<input class="input" data-lp-menu-name="' + i + '" type="text" value="' + esc(m.name || '') + '" placeholder="메뉴·상품 ' + (i + 1) + '" />' +
          '<input class="input" data-lp-menu-price="' + i + '" type="text" value="' + esc(m.price || '') + '" placeholder="가격" />' +
        '</div>';
      }
      return rows +
        '<button type="button" class="sflp-toggle' + (a('price_on_request') ? ' is-on' : '') + '" data-lp="toggle" data-k="price_on_request">' +
        '<span class="sflp-toggle__dot"></span>가격은 상담 후에 알려 드려요</button>' +
        '<p class="hint" style="margin-top:10px">가격을 적기 어려운 메뉴는 비워 두세요. 비운 칸은 페이지에서 &lsquo;문의&rsquo;로 표시됩니다.</p>';
    }

    if (step.type === 'diff') {
      return '<textarea class="textarea" data-lp-field="differentiator" placeholder="' + esc(step.ph) + '"' + (a('no_differentiator') ? ' disabled' : '') + '>' + esc(a('no_differentiator') ? '' : (v || '')) + '</textarea>' +
        '<button type="button" class="sflp-toggle' + (a('no_differentiator') ? ' is-on' : '') + '" data-lp="toggle" data-k="no_differentiator">' +
        '<span class="sflp-toggle__dot"></span>딱히 없어요</button>';
    }

    if (step.type === 'quote') {
      return '<textarea class="textarea" data-lp-field="quote" placeholder="' + esc(step.ph) + '"' + (a('no_quote') ? ' disabled' : '') + '>' + esc(a('no_quote') ? '' : (v || '')) + '</textarea>' +
        '<div style="margin-top:10px"><input class="input" data-lp-field="quote_from" type="text" value="' + esc(a('no_quote') ? '' : (a('quote_from') || '')) + '" placeholder="누가 한 말인지 (선택) 예) 김O영 · 3개월째" /></div>' +
        '<button type="button" class="sflp-toggle' + (a('no_quote') ? ' is-on' : '') + '" data-lp="toggle" data-k="no_quote">' +
        '<span class="sflp-toggle__dot"></span>정말 없어요 (후기 섹션 빼기)</button>';
    }

    if (step.type === 'cta') {
      var type = a('cta_type') || '예약하기';
      var phs = {
        '예약하기': '예) 카카오톡 채널 링크, 네이버 예약 주소, 052-000-0000',
        '문의하기': '예) 카카오톡 채널, 인스타 DM @계정, 010-0000-0000',
        '구매하기': '예) 스마트스토어 주소, 상품 링크',
        '찾아오기': '예) 네이버 지도 주소, 매장 주소'
      };
      return '<div class="choices choices--grid">' + R.CTA_TYPES.map(function (t) {
        var on = type === t;
        return '<button type="button" class="choice' + (on ? ' is-on' : '') + '" data-lp="cta-type" data-v="' + esc(t) + '">' +
          '<span class="choice__emoji">' + ({ '예약하기': '📅', '문의하기': '💬', '구매하기': '🛍️', '찾아오기': '🗺️' }[t]) + '</span>' +
          '<span>' + esc(t) + '</span>' +
          '<span class="choice__check"><svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M5 12.6l4.2 4.2L19 7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        '</button>';
      }).join('') + '</div>' +
      '<div style="margin-top:14px"><input class="input" data-lp-field="cta_value" type="text" value="' + esc(a('cta_value') || '') + '" placeholder="' + esc(phs[type] || '') + '" />' +
      '<p class="hint" style="margin-top:8px">링크·카톡·전화번호 중 편한 것으로 넣어 주세요. 비워 두면 페이지 아래 연락처로 연결됩니다.</p></div>';
    }

    if (step.type === 'place') {
      var online = !!a('online_only');
      var hoursNote = !!a('hours_note');
      return '<div style="display:grid;gap:12px">' +
        '<label class="field"><span class="field__label">주소</span>' +
        '<input class="input" data-lp-field="place_address" type="text" value="' + esc(online ? '' : (a('place_address') || '')) + '" placeholder="예) 울산 남구 삼산로 000, 2층"' + (online ? ' disabled' : '') + ' /></label>' +
        '<button type="button" class="sflp-toggle' + (online ? ' is-on' : '') + '" data-lp="toggle" data-k="online_only">' +
        '<span class="sflp-toggle__dot"></span>온라인만 해요 (주소 대신 &lsquo;온라인 운영&rsquo;으로 표시)</button>' +
        '<label class="field" style="margin-top:6px"><span class="field__label">여는 시간</span>' +
        '<input class="input" data-lp-field="hours" type="text" value="' + esc(hoursNote ? '' : (a('hours') || '')) + '" placeholder="예) 화–토 11:00 – 20:00, 일·월 휴무"' + (hoursNote ? ' disabled' : '') + ' /></label>' +
        '<button type="button" class="sflp-toggle' + (hoursNote ? ' is-on' : '') + '" data-lp="toggle" data-k="hours_note">' +
        '<span class="sflp-toggle__dot"></span>시간은 문의로 안내해요</button>' +
        '<label class="field" style="margin-top:6px"><span class="field__label">대표 전화 (선택)</span>' +
        '<input class="input" data-lp-field="phone" type="text" value="' + esc(a('phone') || '') + '" placeholder="예) 052-000-0000" /></label>' +
        '</div>';
    }

    if (step.type === 'design') {
      var theme = a('theme') || (R.CATEGORY_PRESETS[a('category')] || {}).theme || 'cream';
      var tones = Object.keys(R.THEMES).map(function (k) {
        var t = R.THEMES[k];
        var on = theme === k;
        return '<button type="button" class="sflp-tone' + (on ? ' is-on' : '') + '" data-lp="tone" data-v="' + esc(k) + '">' +
          '<span class="sflp-tone__swatch">' + t.swatch.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span>' +
          '<span class="sflp-tone__label">' + esc(t.label) + '</span>' +
          '<span class="sflp-tone__note">' + esc(t.note) + '</span>' +
        '</button>';
      }).join('');
      var proc = processList();
      var procPh = ['실측·상담', '자재·견적 안내', '시공·작업', '마감·확인'];
      var procRows = proc.map(function (st2, i) {
        return '<div class="ph-step">' +
          '<div class="ph-step__head"><span class="ph-step__no">' + (i + 1) + '</span>' +
            '<input class="input" data-lp-process-t="' + i + '" type="text" value="' + esc(st2.t) + '" placeholder="' + esc(procPh[i]) + '" /></div>' +
          photoSlotHtml('process:' + i, (i + 1) + '단계 사진', st2.image, { theme: theme }) +
        '</div>';
      }).join('');

      var carBlock = '';
      if (isCarCat()) {
        var cc = carCase();
        var carMiss = R.CAR_SLOTS.filter(function (s2) { return !cc.shots[s2.k]; }).length;
        carBlock = '<p class="section-title" style="font-size:13.5px;margin:22px 0 8px">중고차 사례 4컷 <span class="req">사례당 최소 4장</span></p>' +
          '<p class="hint" style="margin-bottom:8px">전면 전신 / 측면·후면 / 계기판 / 엔진룸·손상 부위 — 같은 날 같은 매물에서 찍은 사진만 올려 주세요.</p>' +
          '<div class="sflp-edit__grid">' +
            '<label class="field"><span class="field__label">매물 이름</span><input class="input" data-lp-case-title type="text" value="' + esc(cc.title) + '" placeholder="예) 2019 기아 K5 1.6T" /></label>' +
            '<label class="field"><span class="field__label">가격</span><input class="input" data-lp-case-price type="text" value="' + esc(cc.price) + '" placeholder="예) 1,250만원" /></label>' +
          '</div>' +
          '<div class="ph-grid">' + R.CAR_SLOTS.map(function (s2) {
            return photoSlotHtml('car:' + s2.k, s2.label, cc.shots[s2.k], { theme: theme });
          }).join('') + '</div>' +
          '<p class="ph-miss' + (carMiss ? ' is-warn' : '') + '">' +
            (carMiss ? '아직 ' + carMiss + '칸이 비어 있어요 · 4컷을 모두 올려야 사례가 완성됩니다.' : '4컷이 모두 실제 사진으로 채워졌어요.') +
          '</p>';
      }

      return '<div class="ph-flow">' +
        '<div class="ph-lead"><b>① 대표님 실제 사진이 가장 먼저예요</b>' +
          '<span>스톡·예시 사진으로 실제 사례를 대체하지 마세요. 여기서 올린 사진이 페이지에 그대로 들어갑니다. 올리지 않은 칸은 <span class="badge-example">예시</span>로 표시되고, 마지막 확인에서 교체 목록을 보여 드려요.</span>' +
        '</div>' +
        '<p class="section-title" style="font-size:13.5px;margin:18px 0 8px">대표 사진</p>' +
        photoSlotHtml('hero', '대표 사진 (가게 전경 · 대표 메뉴 · 작업 장면)', a('hero_image'), { theme: theme, hint: '가로 사진이 잘 어울려요 · 올리면 자동으로 줄여 저장합니다' }) +
        '<p class="section-title" style="font-size:13.5px;margin:22px 0 8px">절차(Process) 사진 — 4단계</p>' +
        '<p class="hint" style="margin-bottom:8px">진행 순서를 사진으로 보여 주면 상담 전에 믿음이 생깁니다. 단계 이름만 적고 사진은 나중에 올려도 돼요.</p>' +
        procRows +
        '<p class="section-title" style="font-size:13.5px;margin:22px 0 8px">버튼(CTA) 옆 신뢰 사진</p>' +
        photoSlotHtml('trust', 'CTA 옆 신뢰 사진 (실제 상담·시공·작업 장면)', a('trust_image'), { theme: theme, hint: '마지막 버튼 바로 옆에 들어갑니다' }) +
        carBlock +
        '<p class="section-title" style="font-size:13.5px;margin:22px 0 10px">디자인 톤</p>' +
        '<div class="sflp-tones">' + tones + '</div>' +
      '</div>';
    }

    if (step.type === 'final') {
      var rows = reviewRows();
      return photoAuditHtml(R.pageDataFromBrief(buildBrief())) +
        '<div style="display:grid;gap:8px;margin-bottom:16px">' +
        '<label class="field"><span class="field__label">페이지 제목 (내 프로젝트에 이 이름으로 쌓여요)</span>' +
        '<input class="input" data-lp-field="__title" type="text" value="' + esc(st.wizard.title || wizardTitle()) + '" placeholder="페이지 제목" /></label></div>' +
        '<div class="review">' + rows + '</div>' +
        '<p class="hint" style="margin-top:12px">요청을 누르면 이 브라우저 목록에 저장되고 <b>미리보기 · 고치기 · 링크</b>가 바로 열립니다. 피클이 다듬은 완성본이 도착하면 새로고침할 때 반영돼요.</p>';
    }
    return '';
  }

  function reviewRows() {
    var A2 = answers();
    var rows = [
      ['가게 이름', A2.name],
      ['한 줄 소개', A2.tagline],
      ['업종', A2.category],
      ['메뉴·가격', (Array.isArray(A2.menu) ? A2.menu : []).filter(function (m) { return m && m.name; })
        .map(function (m) { return m.name + (m.price ? ' · ' + m.price : ' · 문의'); }).join('\n')],
      ['다른 점', A2.no_differentiator ? '건너뜀 (딱히 없어요)' : A2.differentiator],
      ['손님 한마디', A2.no_quote ? '없음 (후기 섹션 빼기)' : [A2.quote, A2.quote_from].filter(Boolean).join(' — ')],
      ['버튼', [A2.cta_type || '예약하기', A2.cta_value].filter(Boolean).join(' · ')],
      ['위치', A2.online_only ? '온라인만 운영' : A2.place_address],
      ['여는 시간', A2.hours_note ? '시간은 문의로 안내' : A2.hours],
      ['디자인 톤', (R.THEMES[A2.theme || ''] || {}).label || '업종 기본'],
      ['사진', photoSummary()]
    ];
    return rows.map(function (r) {
      var val = S(r[1]).trim();
      return '<div class="review__row"><span class="review__k">' + esc(r[0]) + '</span>' +
        '<span class="review__v' + (val ? '' : ' is-empty') + '">' + (val ? esc(val).replace(/\n/g, '<br>') : '건너뜀') + '</span></div>';
    }).join('');
  }

  function wizardTitle() {
    var n = S(a('name')).trim();
    return n ? n + ' 랜딩페이지' : '새 랜딩페이지';
  }

  function readStep() {
    var step = cur();
    mainEl.querySelectorAll('[data-lp-field]').forEach(function (el) {
      var k = el.getAttribute('data-lp-field');
      if (k === '__title') { st.wizard.title = el.value; return; }
      if (el.disabled) return;
      st.wizard.answers[k] = el.value;
    });
    if (step.type === 'menu') {
      var menu = [];
      for (var i = 0; i < 4; i++) {
        var n = mainEl.querySelector('[data-lp-menu-name="' + i + '"]');
        var p = mainEl.querySelector('[data-lp-menu-price="' + i + '"]');
        menu.push({ name: n ? n.value : '', price: p ? p.value : '' });
      }
      st.wizard.answers.menu = menu;
    }
    if (step.type === 'design') {
      var procs = processList();
      for (var pi = 0; pi < procs.length; pi++) {
        var tEl = mainEl.querySelector('[data-lp-process-t="' + pi + '"]');
        if (tEl) procs[pi].t = tEl.value;
      }
      st.wizard.answers.process_steps = procs;
      var cc = carCase();
      var ctEl = mainEl.querySelector('[data-lp-case-title]');
      var cpEl = mainEl.querySelector('[data-lp-case-price]');
      if (ctEl) cc.title = ctEl.value;
      if (cpEl) cc.price = cpEl.value;
      st.wizard.answers.car_cases = [cc];
    }
  }

  function topCategory() {
    var c = a('category');
    return c && R.CATEGORY_PRESETS[c] ? c : '';
  }

  /* 필수 항목 검증 — 통과하면 null, 막히면 안내 문구를 돌려줍니다 */
  function stepProblem(step) {
    var A2 = answers();
    if (step.key === 'name' && !S(A2.name).trim()) {
      return { msg: '가게 이름은 꼭 필요해요 · 간판에 쓰는 이름 그대로 적어 주세요.', sel: '[data-lp-field="name"]' };
    }
    if (step.key === 'tagline' && !S(A2.tagline).trim() && !topCategory()) {
      return { msg: '한 줄 소개나 업종 태그 중 하나는 골라 주세요. 톤과 기본 문구가 여기서 정해져요.', sel: '[data-lp-field="tagline"]' };
    }
    if (step.key === 'menu') {
      var named = (Array.isArray(A2.menu) ? A2.menu : []).filter(function (m) { return m && S(m.name).trim(); });
      if (!named.length && !A2.price_on_request) {
        return { msg: '메뉴·상품을 하나는 적어 주세요. 없으면 \u201c가격은 상담 후에 알려 드려요\u201d를 켜 주세요.', sel: '[data-lp-menu-name="0"]' };
      }
    }
    if (step.key === 'cta' && !S(A2.cta_value).trim()) {
      return { msg: '버튼을 눌렀을 때 이동할 링크·카톡·전화번호를 넣어 주세요.', sel: '[data-lp-field="cta_value"]' };
    }
    if (step.key === 'final' && !S(st.wizard.title || wizardTitle()).trim()) {
      return { msg: '페이지 제목을 적어 주세요. 내 프로젝트에 이 이름으로 쌓입니다.', sel: '[data-lp-field="__title"]' };
    }
    return null;
  }

  function showStepProblem(problem) {
    var box = document.getElementById('wiz-err');
    if (box) { box.textContent = problem.msg; box.classList.add('is-on'); }
    var f = problem.sel ? mainEl.querySelector(problem.sel) : null;
    if (f) {
      f.classList.add('is-invalid');
      f.focus();
      try { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    }
    toast(problem.msg, { warn: true, ms: 4200 });
  }

  function next() {
    readStep();
    var problem = stepProblem(cur());
    if (problem) { showStepProblem(problem); return; }
    if (st.wizard.step < STEPS.length - 1) {
      st.wizard.step += 1;
      if (st.wizard.step === 7 && !a('theme')) {
        st.wizard.answers.theme = (R.CATEGORY_PRESETS[a('category')] || {}).theme || 'cream';
      }
      renderWizard();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  function prev() {
    readStep();
    if (st.wizard.step > 0) {
      st.wizard.step -= 1;
      renderWizard();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  function skip() {
    readStep();
    var k = cur().key;
    if (k === 'differentiator') st.wizard.answers.no_differentiator = true;
    else if (k === 'quote') st.wizard.answers.no_quote = true;
    else if (k === 'design') { /* 사진은 그대로 둡니다 */ }
    else st.wizard.answers[k] = '';
    next();
  }

  function buildBrief() {
    var A2 = answers();
    return {
      name: S(A2.name).trim(),
      tagline: S(A2.tagline).trim(),
      category: S(A2.category).trim(),
      menu: (Array.isArray(A2.menu) ? A2.menu : []).map(function (m) {
        return { name: S(m.name).trim(), price: S(m.price).trim() };
      }).filter(function (m) { return m.name; }),
      price_on_request: !!A2.price_on_request,
      differentiator: S(A2.differentiator).trim(),
      no_differentiator: !!A2.no_differentiator,
      quote: S(A2.quote).trim(),
      quote_from: S(A2.quote_from).trim(),
      no_quote: !!A2.no_quote,
      cta_type: S(A2.cta_type).trim() || '예약하기',
      cta_value: S(A2.cta_value).trim(),
      place_address: S(A2.place_address).trim(),
      online_only: !!A2.online_only,
      hours: S(A2.hours).trim(),
      hours_note: !!A2.hours_note,
      phone: S(A2.phone).trim(),
      hero_image: S(A2.hero_image).trim(),
      trust_image: S(A2.trust_image).trim(),
      trust_caption: S(A2.trust_caption).trim(),
      process_steps: processList().filter(function (x) { return S(x.t).trim() || S(x.d).trim() || S(x.image).trim(); }),
      car_cases: isCarCat() ? [carCase()] : [],
      theme: S(A2.theme).trim(),
      area: S(A2.area).trim()
    };
  }

  function photoSummary() {
    var rows = photoAudit(R.pageDataFromBrief(buildBrief()));
    var ok = rows.filter(function (r) { return r.ok; }).length;
    return '실제 ' + ok + ' / ' + rows.length + '칸' + (ok < rows.length ? ' (예시·빈 칸 ' + (rows.length - ok) + '개)' : '');
  }

  async function submit() {
    if (st.busy) return;
    readStep();
    var problem = stepProblem(cur());
    if (problem) { showStepProblem(problem); return; }
    var brief = buildBrief();
    if (!brief.name) { toast('가게 이름을 적어 주세요', { warn: true }); return; }
    var page = R.pageDataFromBrief(brief);
    var title = S(st.wizard.title || wizardTitle()).trim().slice(0, 120) || '새 랜딩페이지';
    st.busy = true;
    renderWizard();
    var res = await insertProject({ title: title, status: 'requested', brief: brief, page_data: page });
    st.busy = false;
    if (!res.ok) {
      toast(res.error || '저장하지 못했어요', { warn: true, ms: 5200 });
      renderWizard();
      return;
    }
    var row = res.data;
    st.projects = [row].concat(st.projects.filter(function (p) { return p.id !== row.id; }));
    st.current = row;
    st.view = 'project';
    st.tab = 'preview';
    st.device = 'pc';
    render();
    window.scrollTo({ top: 0 });
    toast(res.local
      ? '이 브라우저에 저장했어요 · 미리보기로 바로 확인하세요'
      : '요청을 접수했어요 · 미리보기에서 바로 고치고 링크를 켤 수 있어요', { ms: 5200 });
    if (!res.local && !st.tableMissing) loadProjects();
  }

  /* ── 프로젝트 상세 ────────────────────────────────────────── */
  function renderProject() {
    var item = st.current;
    if (!item) { st.view = 'projects'; render(); return; }
    var page = pageOf(item);
    var title = item.title || page.name || '랜딩페이지';
    setCrumbs(['랜딩페이지', '내 프로젝트', title.length > 20 ? title.slice(0, 20) + '…' : title]);

    var sub = [statusPill(item.status)];
    if (item.created_at) sub.push('<span>' + fmtDate(item.created_at) + ' 만듦</span>');
    if (item.local) sub.push('<span class="pill pill--line">이 브라우저</span>');
    else sub.push('<span class="pill pill--line">서버 저장</span>');

    var h = '<div class="wrap"><div class="detail__head"><div><h1 class="detail__title">' + esc(title) + '</h1>' +
      '<div class="detail__sub">' + sub.join('') + '</div></div>' +
      '<button class="btn btn--line" data-lp="projects">← 목록</button></div>';

    if (item.status === 'published' && !item.local) {
      h += '<div class="sflp-share"><div><p class="sflp-share__label">내부 링크 · 로그인한 계정만 열립니다</p>' +
        '<p class="sflp-share__url">' + esc(publicUrl(item.id)) + '</p></div>' +
        '<div class="sflp-share__btns">' +
          '<button class="btn btn--line btn--sm" data-lp="copy-link">링크 복사</button>' +
          '<a class="btn btn--primary btn--sm" href="' + esc(publicUrl(item.id)) + '" target="_blank" rel="noopener">미리보기로 열기 ↗</a>' +
        '</div></div>';
    }

    if (item.status === 'requested') {
      h += '<div class="notice" style="margin-top:14px"><span>지금 보이는 화면은 <b>앱이 만든 초안</b>이에요. 그대로 링크를 켜도 되고, 피클 채팅방에 아래 문장을 보내면 카피·구성을 다듬어 채워 넣습니다.' +
        '<span class="sflp-inline"><code class="mono">방금 넣은 랜딩페이지 다듬어줘!</code>' +
        '<button class="btn btn--line btn--sm" data-lp="copy-ask">복사</button>' +
        '<button class="btn btn--ghost btn--sm" data-lp="reload-one">새로고침</button></span></span></div>';
    }

    var tabs = [['preview', '미리보기'], ['edit', '고치기'], ['publish', '링크']];
    h += '<div class="tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="tab' + (st.tab === t[0] ? ' is-on' : '') + '" data-lp="tab" data-lptab="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div><div class="tab-body">';

    if (st.tab === 'edit') h += editBody(st.editDraft || page);
    else if (st.tab === 'publish') h += publishBody(item, page);
    else h += '<div class="sflp-stagebar">' + stageBar(item.status === 'published' ? 3 : 2) + '</div>' + previewToolbar({}) + previewBody(page);

    h += '</div></div>';
    mainEl.innerHTML = h;
  }

  function toneOptions(theme) {
    return '<div class="sflp-tones sflp-tones--sm">' + Object.keys(R.THEMES).map(function (k) {
      var t = R.THEMES[k];
      return '<button type="button" class="sflp-tone' + (theme === k ? ' is-on' : '') + '" data-lp="tone" data-v="' + esc(k) + '">' +
        '<span class="sflp-tone__swatch">' + t.swatch.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span>' +
        '<span class="sflp-tone__label">' + esc(t.label) + '</span></button>';
    }).join('') + '</div>';
  }

  function editBody(page) {
    var p = R.normalize(page);
    var menuRows = '';
    for (var i = 0; i < 4; i++) {
      var m = p.menu[i] || {};
      menuRows += '<div class="sflp-menu-row"><input class="input" data-edit-menu-name="' + i + '" type="text" value="' + esc(m.name || '') + '" placeholder="메뉴·상품 ' + (i + 1) + '" />' +
        '<input class="input" data-edit-menu-price="' + i + '" type="text" value="' + esc(m.price || '') + '" placeholder="가격" /></div>';
    }
    return '<div class="sflp-edit">' +
      '<div class="sflp-edit__grid">' +
        '<label class="field"><span class="field__label">가게 이름</span><input class="input" data-edit="name" type="text" value="' + esc(p.name) + '" /></label>' +
        '<label class="field"><span class="field__label">맨 위 작은 문구</span><input class="input" data-edit="eyebrow" type="text" value="' + esc(p.eyebrow) + '" placeholder="예) 울산 삼산동 · 소수정예 필라테스" /></label>' +
      '</div>' +
      '<label class="field"><span class="field__label">한 줄 소개</span><textarea class="textarea" data-edit="tagline" style="min-height:74px">' + esc(p.tagline) + '</textarea></label>' +
      '<label class="field"><span class="field__label">우리 이야기</span><textarea class="textarea" data-edit="story" style="min-height:120px">' + esc(p.story.body) + '</textarea></label>' +
      '<label class="field"><span class="field__label">손님 한마디 (비우면 섹션이 빠져요)</span><textarea class="textarea" data-edit="quote" style="min-height:78px">' + esc(p.quote.text) + '</textarea></label>' +
      '<label class="field"><span class="field__label">한마디 뒤 이름</span><input class="input" data-edit="quote_from" type="text" value="' + esc(p.quote.from) + '" placeholder="예) 김O영 · 3개월째" /></label>' +
      '<p class="section-title" style="font-size:13.5px;margin:8px 0 0">메뉴·가격</p>' + menuRows +
      '<div class="sflp-edit__grid">' +
        '<label class="field"><span class="field__label">버튼 문구</span><input class="input" data-edit="cta_label" type="text" value="' + esc(p.cta.label) + '" /></label>' +
        '<label class="field"><span class="field__label">버튼 링크·전화번호</span><input class="input" data-edit="cta_href" type="text" value="' + esc(p.cta.href) + '" /></label>' +
      '</div>' +
      '<div class="sflp-edit__grid">' +
        '<label class="field"><span class="field__label">주소</span><input class="input" data-edit="address" type="text" value="' + esc(p.place.address) + '" /></label>' +
        '<label class="field"><span class="field__label">여는 시간</span><input class="input" data-edit="hours" type="text" value="' + esc(p.place.hours) + '" /></label>' +
      '</div>' +
      '<p class="section-title" style="font-size:13.5px;margin:16px 0 8px">사진 · 실제 사진이 먼저예요</p>' +
      '<p class="hint" style="margin-bottom:8px">여기서 바꾼 사진은 저장을 눌러야 페이지에 반영됩니다. 올리지 않은 칸은 <span class="badge-example">예시</span>로 표시됩니다.</p>' +
      '<div class="ph-grid">' +
        photoSlotHtml('hero', '대표 사진', p.hero_image, { theme: p.theme, scope: 'edit' }) +
        photoSlotHtml('trust', 'CTA 옆 신뢰 사진', p.trust_image, { theme: p.theme, scope: 'edit' }) +
      '</div>' +
      '<label class="field"><span class="field__label">신뢰 사진 설명 (선택)</span><input class="input" data-edit="trust_caption" type="text" value="' + esc(p.trust_caption) + '" placeholder="예) 실제 시공 현장" /></label>' +
      '<p class="section-title" style="font-size:13.5px;margin:16px 0 8px">절차(Process) 사진</p>' +
      '<div class="ph-grid">' + [0, 1, 2, 3].map(function (i) {
        var stp = p.process_steps[i] || { t: '', image: '' };
        return '<div class="ph-step"><input class="input" data-edit-process-t="' + i + '" type="text" value="' + esc(stp.t) + '" placeholder="' + (i + 1) + '단계 이름" />' +
          photoSlotHtml('process:' + i, (i + 1) + '단계 사진', stp.image, { theme: p.theme, scope: 'edit' }) + '</div>';
      }).join('') + '</div>' +
      ((function () {
        var c0 = p.car_cases[0] || { title: '', price: '', shots: {} };
        var isCar = p.car_cases.length || /자동차|중고차|수출/.test(String(p.eyebrow || '') + ' ' + String(p.name || ''));
        if (!isCar) return '';
        return '<p class="section-title" style="font-size:13.5px;margin:16px 0 8px">중고차 사례 4컷 <span class="req">사례당 최소 4장</span></p>' +
          '<div class="sflp-edit__grid">' +
            '<label class="field"><span class="field__label">매물 이름</span><input class="input" data-edit-case-title type="text" value="' + esc(c0.title) + '" /></label>' +
            '<label class="field"><span class="field__label">가격</span><input class="input" data-edit-case-price type="text" value="' + esc(c0.price) + '" /></label>' +
          '</div>' +
          '<div class="ph-grid">' + R.CAR_SLOTS.map(function (slot) {
            return photoSlotHtml('car:' + slot.k, slot.label, (c0.shots || {})[slot.k], { theme: p.theme, scope: 'edit' });
          }).join('') + '</div>';
      })()) +
      '<p class="section-title" style="font-size:13.5px;margin:8px 0 0">색상 톤</p>' + toneOptions(st.editTheme || p.theme) +
      '<div class="sflp-edit__foot"><button class="btn btn--primary" data-lp="save-edit">저장하고 미리보기</button>' +
      '<span class="hint">저장하면 미리보기 탭에 바로 반영됩니다.</span></div>' +
    '</div>';
  }

  function readEdit(page) {
    var p = R.normalize(page);
    function val(k) { var el = mainEl.querySelector('[data-edit="' + k + '"]'); return el ? el.value : ''; }
    var menu = [];
    for (var i = 0; i < 4; i++) {
      var n = mainEl.querySelector('[data-edit-menu-name="' + i + '"]');
      var pr = mainEl.querySelector('[data-edit-menu-price="' + i + '"]');
      if (n && n.value.trim()) menu.push({ name: n.value.trim(), price: pr ? pr.value.trim() : '' });
    }
    var theme = p.theme || st.editTheme || 'cream';
    var proc = [0, 1, 2, 3].map(function (i) {
      var stp = p.process_steps[i] || { t: '', d: '', image: '' };
      var el = mainEl.querySelector('[data-edit-process-t="' + i + '"]');
      return { t: el ? el.value : stp.t, d: stp.d, image: stp.image };
    }).filter(function (x) { return S(x.t).trim() || S(x.image).trim(); });
    var cars = p.car_cases.slice(0, 3).map(function (c, i) {
      if (i > 0) return c;
      var ct = mainEl.querySelector('[data-edit-case-title]');
      var cp = mainEl.querySelector('[data-edit-case-price]');
      return { title: ct ? ct.value : c.title, price: cp ? cp.value : c.price, note: c.note, shots: c.shots };
    });
    return {
      version: 1,
      name: val('name') || p.name,
      eyebrow: val('eyebrow'),
      tagline: val('tagline'),
      theme: theme,
      hero_image: p.hero_image,
      trust_image: p.trust_image,
      trust_caption: val('trust_caption'),
      process_title: p.process_title,
      process_note: p.process_note,
      process_steps: proc,
      car_cases: cars,
      story: { title: p.story.title, body: val('story') },
      features: p.features,
      menu: menu.length ? menu : p.menu,
      menu_note: p.menu_note,
      quote: { text: val('quote'), from: val('quote_from') },
      cta: { label: val('cta_label') || p.cta.label, href: val('cta_href'), kind: p.cta.kind },
      place: { address: val('address'), hours: val('hours'), note: p.place.note, online_only: p.place.online_only && !val('address') },
      contact: p.contact
    };
  }

  async function saveEdit() {
    var item = st.current;
    if (!item) return;
    var page = readEdit(st.editDraft || pageOf(item));
    var btn = mainEl.querySelector('[data-lp="save-edit"]');
    if (btn) { btn.disabled = true; btn.textContent = '저장하는 중…'; }
    var res = await updateProject(item.id, { page_data: page });
    if (!res.ok) {
      if (btn) { btn.disabled = false; btn.textContent = '저장하고 미리보기'; }
      toast(res.error || '저장하지 못했어요', { warn: true, ms: 5200 });
      return;
    }
    st.current = Object.assign({}, item, res.data || {}, { page_data: page });
    st.projects = st.projects.map(function (p) { return p.id === st.current.id ? st.current : p; });
    st.editTheme = null;
    st.editDraft = null;
    st.tab = 'preview';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('저장했어요 · 미리보기에 반영했습니다');
  }

  function publishBody(item, page) {
    var published = item.status === 'published';
    var h = '<div class="sflp-pub">';
    h += photoAuditHtml(page);
    h += '<div class="sflp-pub__state">' + statusPill(item.status) +
      '<p class="sflp-pub__desc">' + (published
        ? '지금 이 주소는 로그인한 계정에서 이 페이지를 엽니다.'
        : (item.local
          ? '이 브라우저에만 저장된 초안입니다. 서버에 저장되면 내부 링크를 만들 수 있어요.'
          : (item.status === 'completed' ? '완성된 페이지입니다. 링크를 켜면 로그인한 계정에서 열 수 있어요.' : '요청만 해 둔 상태입니다. 지금 화면 그대로 링크를 켤 수 있어요.'))) + '</p></div>';
    if (published && !item.local) {
      h += '<div class="sflp-share sflp-share--flat"><div><p class="sflp-share__label">내부 링크 · 로그인 전용</p><p class="sflp-share__url">' + esc(publicUrl(item.id)) + '</p></div>' +
        '<div class="sflp-share__btns"><button class="btn btn--line btn--sm" data-lp="copy-link">링크 복사</button>' +
        '<a class="btn btn--primary btn--sm" href="' + esc(publicUrl(item.id)) + '" target="_blank" rel="noopener">열어 보기 ↗</a></div></div>' +
        '<div class="sflp-pub__actions"><button class="btn btn--line" data-lp="unpublish">링크 끄기</button></div>';
    } else if (item.local) {
      h += '<div class="notice" style="margin-top:14px"><span>이 페이지는 <b>이 브라우저에만</b> 있어서 내부 링크를 만들 수 없어요. Supabase SQL Editor에서 <b>supabase_lp_setup.sql</b>을 실행한 뒤 새로 만들면 서버에 저장되고 링크를 켤 수 있습니다.</span></div>' +
        '<div class="sflp-pub__actions"><button class="btn btn--primary" data-lp="publish">서버 저장 후 링크 켜기</button></div>';
    } else {
      h += '<div class="sflp-pub__actions"><button class="btn btn--primary btn--lg" data-lp="publish">내부 링크 켜기</button></div>' +
        '<ul class="sflp-pub__notes">' +
          '<li>링크를 켜면 <b>lp.html?id=…</b> 주소가 생깁니다. <b>로그인한 윤영 님 계정에서만</b> 열려요.</li>' +
          '<li>링크를 받은 다른 사람은 로그인 화면으로 돌아갑니다. 외부 공개는 잠겨 있어요.</li>' +
          '<li>링크를 끄면 주소를 알아도 열리지 않습니다. 고치고 다시 켜면 바로 반영됩니다.</li>' +
        '</ul>';
    }
    h += '<div class="sflp-pub__row"><button class="btn btn--line btn--sm" data-lp="download">HTML 다운로드</button>' +
      '<button class="btn btn--ghost btn--sm" data-lp="tab" data-lptab="preview">미리보기로 돌아가기</button></div>';
    h += '</div>';
    return h;
  }

  async function publish() {
    var item = st.current;
    if (!item) return;
    var page = pageOf(item);

    /* 이 브라우저에만 있는 초안이면 먼저 서버에 올리고 바로 공개합니다 */
    if (item.local) {
      var up = await insertProject({
        title: item.title || '랜딩페이지',
        status: 'published',
        brief: O(item.brief),
        page_data: page
      }, { allowLocal: false });
      if (!up.ok) { toast(up.error || '서버에 저장하지 못했어요', { warn: true, ms: 5600 }); return; }
      writeLocal(readLocal().filter(function (r) { return r.id !== item.id; }));
      st.current = up.data;
      st.projects = st.projects.map(function (p) { return p.id === item.id ? up.data : p; });
      st.tab = 'publish';
      render();
      toast('서버에 저장하고 링크를 켰어요 · 로그인한 계정에서만 열립니다', { ms: 5200 });
      return;
    }
    var btn = mainEl.querySelector('[data-lp="publish"]');
    if (btn) { btn.disabled = true; btn.textContent = '링크 켜는 중…'; }
    var res = await updateProject(item.id, { status: 'published', page_data: page });
    if (!res.ok) {
      if (btn) { btn.disabled = false; btn.textContent = '내부 링크 켜기'; }
      toast(res.error || '공개하지 못했어요', { warn: true, ms: 5200 });
      return;
    }
    st.current = Object.assign({}, item, res.data || {}, { status: 'published', page_data: page });
    st.projects = st.projects.map(function (p) { return p.id === st.current.id ? st.current : p; });
    st.tab = 'publish';
    render();
    toast('내부 링크를 켰어요 · 로그인한 계정에서만 열립니다', { ms: 5200 });
  }

  async function unpublish() {
    var item = st.current;
    if (!item) return;
    var res = await updateProject(item.id, { status: 'completed' });
    if (!res.ok) { toast(res.error || '바꾸지 못했어요', { warn: true }); return; }
    st.current = Object.assign({}, item, res.data || {}, { status: 'completed' });
    st.projects = st.projects.map(function (p) { return p.id === st.current.id ? st.current : p; });
    st.tab = 'publish';
    render();
    toast('링크를 껐어요 · 주소로는 더 이상 열리지 않습니다');
  }

  function download() {
    var item = st.current;
    if (!item) return;
    var page = pageOf(item);
    var html = R.docHtml(page, {});
    var name = (page.name || 'landing').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '-');
    try {
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name + '-landing.html';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      toast('HTML 파일로 내려받았어요 · 어디에나 올릴 수 있어요');
    } catch (e) {
      copyText(html, 'HTML 전체를 복사했어요');
    }
  }

  /* ── 사진 올리기 · 빼기 ───────────────────────────────────── */
  function setWizardPhoto(kind, src) {
    if (kind === 'hero') st.wizard.answers.hero_image = src;
    else if (kind === 'trust') st.wizard.answers.trust_image = src;
    else if (kind.indexOf('process:') === 0) {
      var procs = processList();
      var i = parseInt(kind.split(':')[1], 10) || 0;
      if (!procs[i]) return;
      procs[i].image = src;
      st.wizard.answers.process_steps = procs;
    } else if (kind.indexOf('car:') === 0) {
      var cc = carCase();
      var k = kind.split(':')[1];
      if (!(k in cc.shots)) return;
      cc.shots[k] = src;
      st.wizard.answers.car_cases = [cc];
    }
  }
  function setEditPhoto(kind, src) {
    var d = R.normalize(st.editDraft || pageOf(st.current));
    if (kind === 'hero') d.hero_image = src;
    else if (kind === 'trust') d.trust_image = src;
    else if (kind.indexOf('process:') === 0) {
      var i = parseInt(kind.split(':')[1], 10) || 0;
      d.process_steps = d.process_steps || [];
      while (d.process_steps.length <= i) d.process_steps.push({ t: '', d: '', image: '' });
      d.process_steps[i].image = src;
    } else if (kind.indexOf('car:') === 0) {
      var k = kind.split(':')[1];
      d.car_cases = (d.car_cases && d.car_cases.length) ? d.car_cases : [{ title: '', price: '', note: '', shots: {} }];
      d.car_cases[0].shots = d.car_cases[0].shots || {};
      if (!(k in d.car_cases[0].shots)) d.car_cases[0].shots[k] = '';
      d.car_cases[0].shots[k] = src;
    }
    st.editDraft = d;
  }

  mainEl.addEventListener('change', function (e) {
    var input = e.target.closest('input[type="file"][data-lp-upload]');
    if (!input) return;
    var kind = input.getAttribute('data-lp-upload');
    var scope = input.getAttribute('data-upload-scope') || 'wizard';
    var file = input.files && input.files[0];
    if (!file) return;
    toast('사진을 줄이는 중…', { ms: 1500 });
    readImageFile(file).then(function (img) {
      if (scope === 'edit') {
        if (st.view === 'project') st.editDraft = readEdit(st.editDraft || pageOf(st.current));
        setEditPhoto(kind, img.src);
        renderProject();
      } else {
        if (st.view === 'wizard') readStep();
        setWizardPhoto(kind, img.src);
        renderWizard();
      }
      toast('사진을 올렸어요 · ' + img.w + '×' + img.h + 'px로 줄여 저장했습니다', { ms: 2800 });
    })['catch'](function (err) {
      toast((err && err.message) || '사진을 올리지 못했어요', { warn: true, ms: 4200 });
    });
    input.value = '';
  });

  mainEl.addEventListener('click', function (e) {
    var clr = e.target.closest('[data-lp-photo-clear]');
    if (!clr) return;
    e.preventDefault();
    var kind = clr.getAttribute('data-lp-photo-clear');
    var scope = clr.getAttribute('data-upload-scope') || 'wizard';
    if (scope === 'edit') {
      if (st.view === 'project') st.editDraft = readEdit(st.editDraft || pageOf(st.current));
      setEditPhoto(kind, '');
      renderProject();
      toast('사진을 뺐어요 · 예시로 표시됩니다', { ms: 2200 });
    } else {
      if (st.view === 'wizard') readStep();
      setWizardPhoto(kind, '');
      renderWizard();
      toast('사진을 뺐어요 · 예시로 표시됩니다', { ms: 2200 });
    }
  });

  /* ── 이벤트 ─────────────────────────────────────────────── */
  mainEl.addEventListener('click', function (e) {
    var t = e.target.closest('[data-lp]');
    if (!t) return;
    var act = t.getAttribute('data-lp');
    var hashBefore = hashFor();

    switch (act) {
      case 'home': st.view = 'home'; render(); window.scrollTo({ top: 0 }); break;
      case 'new': openWizard(); break;
      case 'projects': st.view = 'projects'; st.filter = 'all'; render(); if (!st.loaded) loadProjects(); window.scrollTo({ top: 0 }); break;
      case 'samples': st.view = 'samples'; st.sampleCat = 'all'; render(); window.scrollTo({ top: 0 }); break;
      case 'sample-cat': st.sampleCat = t.getAttribute('data-cat') || 'all'; renderSamples(); window.scrollTo({ top: 0 }); break;
      case 'open-sample': st.sampleKey = t.getAttribute('data-key'); st.view = 'sample'; st.device = 'pc'; render(); window.scrollTo({ top: 0 }); break;
      case 'start-from-sample': startFromSample(t.getAttribute('data-key')); break;
      case 'open-project': openProject(t.getAttribute('data-id')); break;
      case 'filter': st.filter = t.getAttribute('data-f'); renderProjects(); break;
      case 'reload': loadProjects(); toast('새로고침했어요', { ms: 1500 }); break;
      case 'reload-one': refreshCurrent(); break;

      case 'w-exit': st.view = 'home'; render(); window.scrollTo({ top: 0 }); break;
      case 'w-next': next(); break;
      case 'w-prev': prev(); break;
      case 'w-skip': skip(); break;
      case 'submit': submit(); break;

      case 'suggest': {
        var f = mainEl.querySelector('[data-lp-field="' + t.getAttribute('data-k') + '"]');
        if (f) { f.value = t.getAttribute('data-v'); f.focus(); }
        break;
      }
      case 'cat': {
        readStep();
        st.wizard.answers.category = t.getAttribute('data-v');
        var preset = R.CATEGORY_PRESETS[t.getAttribute('data-v')];
        if (preset) st.wizard.answers.theme = preset.theme;
        renderWizard();
        break;
      }
      case 'cta-type':
        readStep();
        st.wizard.answers.cta_type = t.getAttribute('data-v');
        renderWizard();
        break;
      case 'toggle': {
        readStep();
        var k = t.getAttribute('data-k');
        st.wizard.answers[k] = !st.wizard.answers[k];
        renderWizard();
        break;
      }
      case 'tone': {
        var v = t.getAttribute('data-v');
        if (st.view === 'project') {
          st.editDraft = readEdit(st.editDraft || pageOf(st.current));
          st.editDraft.theme = v;
          st.editTheme = v;
          renderProject();
        } else { readStep(); st.wizard.answers.theme = v; renderWizard(); }
        break;
      }

      case 'tab':
        st.tab = t.getAttribute('data-lptab');
        if (st.tab !== 'edit') st.editDraft = null;
        renderProject();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'device': st.device = t.getAttribute('data-d'); render(); break;
      case 'save-edit': saveEdit(); break;
      case 'publish': publish(); break;
      case 'unpublish': unpublish(); break;
      case 'download': download(); break;
      case 'copy-link': copyText(publicUrl((st.current || {}).id || ''), '내부 링크를 복사했어요 · 로그인한 계정에서만 열립니다'); break;
      case 'copy-ask': copyText('방금 넣은 랜딩페이지 다듬어줘!', '피클 채팅방에 붙여넣어 주세요'); break;
    }
    if (hashFor() !== hashBefore) syncHash(true);
  });

  mainEl.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target.closest('[role="button"][data-lp]');
    if (!t) return;
    e.preventDefault();
    t.click();
  });

  mainEl.addEventListener('input', function (e) {
    var el = e.target.closest('[data-lp-field],[data-lp-menu-name],[data-lp-menu-price]');
    if (!el) return;
    el.classList.remove('is-invalid');
    var box = document.getElementById('wiz-err');
    if (box) { box.textContent = ''; box.classList.remove('is-on'); }
  });

  function openWizard(prefill, fromSample) {
    st.view = 'wizard';
    st.wizard = { step: 0, answers: Object.assign({}, prefill || {}), fromSample: S(fromSample).trim() };
    st.wizard.title = '';
    st.busy = false;
    render();
    window.scrollTo({ top: 0 });
  }
  function startFromSample(key) {
    var s = SAMPLES[key];
    if (!s) { openWizard(); return; }
    openWizard({ category: s.industry, theme: s.page.theme }, s.label);
    toast(s.label + '의 톤(' + s.toneLabel + ')을 골라 두었어요', { ms: 3600 });
  }
  function openProject(id) {
    var item = st.projects.filter(function (p) { return p.id === id; })[0];
    if (!item) { toast('페이지를 찾지 못했어요', { warn: true }); return; }
    st.current = item;
    st.view = 'project';
    st.tab = 'preview';
    st.editTheme = null;
    st.editDraft = null;
    render();
    window.scrollTo({ top: 0 });
    refreshCurrent();
  }

  async function openProjectById(id, tab) {
    var item = st.projects.filter(function (p) { return p.id === id; })[0];
    if (!item) { await loadProjects(); item = st.projects.filter(function (p) { return p.id === id; })[0]; }
    if (!item) { st.view = 'projects'; render(); toast('그 페이지를 찾지 못했어요', { warn: true }); return; }
    st.current = item;
    st.view = 'project';
    st.tab = tab || 'preview';
    st.editTheme = null;
    st.editDraft = null;
    render();
    window.scrollTo({ top: 0 });
    refreshCurrent();
  }
  async function refreshCurrent() {
    var item = st.current;
    if (!item || item.local) return;
    var cl = db();
    if (!cl) return;
    var res = await cl.from(TABLE).select('id,status,brief,page_data,updated_at').eq('id', item.id).maybeSingle();
    if (res.error || !res.data) return;
    var merged = Object.assign({}, item, res.data);
    st.current = merged;
    st.projects = st.projects.map(function (p) { return p.id === merged.id ? merged : p; });
    if (merged.status !== item.status) toast('상태가 바뀌었어요 · ' + statusMeta(merged.status).label);
    render();
  }

  /* 아이콘 */
  function plusIcon() { return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'; }
  function gridIcon() { return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="4" y="4.5" width="16" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 9h16" stroke="currentColor" stroke-width="1.8"/></svg>'; }
  function listIcon() { return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 7h16M4 12h10M4 17h13" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>'; }
  function pcIcon() { return '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="3" y="5" width="18" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 19h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'; }
  function phoneIcon() { return '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 18h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'; }
  function sparkIcon() { return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="margin-right:2px"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" fill="currentColor"/><path d="M18 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="currentColor" opacity=".8"/></svg>'; }

  /* ── 공개 API ───────────────────────────────────────────── */
  window.Landing = {
    open: function (view) {
      st.active = true;
      st.view = view || 'home';
      if (st.view === 'projects' && !st.loaded) loadProjects();
      else render();
      window.scrollTo({ top: 0 });
    },
    hashFor: hashFor,
    /* #landing … 주소로 들어왔을 때 그 화면을 그대로 복원합니다. */
    openFromHash: function (hash) {
      var raw = S(hash || location.hash).replace(/^#/, '');
      var m = raw.match(/^landing(?:-(refs|saved|new|page))?(?:\/(.*))?$/);
      if (!m) return false;
      var kind = m[1] || '';
      var rest = m[2] ? m[2].split('/') : [];
      st.active = true;
      if (kind === 'refs') {
        if (rest[0]) { st.sampleKey = decodeURIComponent(rest[0]); st.view = 'sample'; st.device = 'pc'; }
        else st.view = 'samples';
      } else if (kind === 'saved') {
        st.view = 'projects';
      } else if (kind === 'new') {
        if (st.view !== 'wizard') {
          st.wizard = { step: 0, answers: {}, title: '', fromSample: '' };
          st.busy = false;
        }
        st.view = 'wizard';
        var n = parseInt(rest[0], 10);
        if (!isNaN(n)) st.wizard.step = Math.max(0, Math.min(STEPS.length - 1, n));
      } else if (kind === 'page' && rest[0]) {
        openProjectById(decodeURIComponent(rest[0]), rest[1]);
        return true;
      } else {
        st.view = 'home';
      }
      if (st.view === 'projects' && !st.loaded) loadProjects();
      else render();
      window.scrollTo({ top: 0 });
      return true;
    },
    isActive: function () { return st.active; },
    close: function () { st.active = false; },
    reload: loadProjects
  };

  /* 로그인/로그아웃에 맞춰 목록을 다시 읽습니다 */
  if (window.PickleAuth && window.PickleAuth.onChange) {
    window.PickleAuth.onChange(function (session) {
      if (session) { loadProjects(); watchLp(); }
      else {
        st.projects = []; st.loaded = false; st.current = null;
        if (lpChannel) { try { lpChannel.unsubscribe(); } catch (e) {} lpChannel = null; }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { loadProjects(); });
  } else {
    loadProjects();
  }
})();
