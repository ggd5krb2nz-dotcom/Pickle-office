/* ─────────────────────────────────────────────────────────────
   픽셀 사무실 · 합동 비서실 — 채팅 앱 로직
   · config.js 에 Supabase 값이 있으면 REST + Realtime 실시간 채팅
   · 값이 없으면 데모/미리보기 모드 (localStorage 저장)
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var cfg = window.PICKLE_OFFICE_CONFIG || {};
  var base = String(cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  var key = String(cfg.SUPABASE_ANON_KEY || '').trim();
  var table = String(cfg.TABLE || 'messages').trim() || 'messages';
  var URL_OK = /^https?:\/\/[^\s/]+$/i.test(base);
  var LIVE = URL_OK && key.length > 20;
  var CONFIG_HALF = !LIVE && (base.length > 0 || key.length > 0);

  var DEMO_KEY = 'pickle-office.messages.v1';
  var MAX_DEMO = 300;

  var NAMES = { user: '나', pickle: '피클', muse: '뮤즈' };
  var WHO_TO_KEY = { '피클': 'pickle', '뮤즈': 'muse' };

  var AVATARS = {
    user:
      '<svg viewBox="0 0 16 16" width="17" height="17"><ellipse cx="8" cy="6" rx="3" ry="3.2" fill="#F4F1E8"/>' +
      '<path d="M2.6 16c0-3.2 2.4-5 5.4-5s5.4 1.8 5.4 5z" fill="#F4F1E8"/></svg>',
    pickle:
      '<svg viewBox="0 0 16 16" width="18" height="18"><ellipse cx="8" cy="9.4" rx="6" ry="5.4" fill="#20B2AA"/>' +
      '<ellipse cx="5.4" cy="7.4" rx="1.7" ry="1.9" fill="#fff"/><ellipse cx="10.6" cy="7.4" rx="1.7" ry="1.9" fill="#fff"/>' +
      '<rect x="4.8" y="6.6" width="1.4" height="2.3" fill="#123C38"/><rect x="9.8" y="6.6" width="1.4" height="2.3" fill="#123C38"/>' +
      '<rect x="7.1" y="10.6" width="1.8" height="1.1" fill="#0E4642"/>' +
      '<ellipse cx="3.3" cy="10" rx="1.1" ry="0.7" fill="#FF8C42" opacity=".85"/>' +
      '<ellipse cx="12.7" cy="10" rx="1.1" ry="0.7" fill="#FF8C42" opacity=".85"/></svg>',
    muse:
      '<svg viewBox="0 0 16 16" width="18" height="18"><ellipse cx="8" cy="7.4" rx="6" ry="5.8" fill="#A99CF7"/>' +
      '<ellipse cx="8" cy="8" rx="4.4" ry="4.4" fill="#F6DAC6"/>' +
      '<path d="M3.2 6.2c1-2.6 3-4 4.8-4s3.8 1.4 4.8 4c-2.6-.9-6.8-.9-9.6 0z" fill="#B3A7FF"/>' +
      '<rect x="4.6" y="7.6" width="1.6" height="2.2" fill="#33294A"/><rect x="9.8" y="7.6" width="1.6" height="2.2" fill="#33294A"/>' +
      '<rect x="7.2" y="10.4" width="1.6" height="1" fill="#C4696E"/>' +
      '<rect x="10.9" y="3.6" width="2.4" height="1" fill="#F0C05A"/>' +
      '<path d="M2 16c.6-3 3-4.4 6-4.4s5.4 1.4 6 4.4z" fill="#242B45"/>' +
      '<rect x="7.4" y="12" width="1.2" height="1.6" fill="#F0C05A"/></svg>'
  };

  var logEl = document.getElementById('log');
  var formEl = document.getElementById('composer');
  var inputEl = document.getElementById('input');
  var sendEl = document.getElementById('send');
  var badgeEl = document.getElementById('conn-badge');
  var badgeTextEl = document.getElementById('conn-badge-text');
  var connTextEl = document.getElementById('conn-text');
  var hintEl = document.querySelector('.composer__hint');
  var hintTextEl = document.getElementById('hint-text');
  var toastEl = document.getElementById('toast');

  var state = {
    sender: 'user',
    items: [],
    ids: Object.create(null),
    conn: 'demo'
  };

  var rt = { ws: null, hb: null, ref: 1, retry: 0, poll: null, reconnectTimer: null };

  /* ── 유틸 ───────────────────────────────────────────────── */
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtTime(d) {
    if (isNaN(d.getTime())) return '';
    var h = d.getHours();
    var m = String(d.getMinutes()).padStart(2, '0');
    var ap = h < 12 ? '오전' : '오후';
    h = h % 12 || 12;
    return ap + ' ' + h + ':' + m;
  }

  function dayLabel(d) {
    var days = ['일', '월', '화', '수', '목', '금', '토'];
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + days[d.getDay()] + '요일';
  }

  function dayKey(d) {
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function formatContent(text) {
    var out = esc(text);
    out = out.replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+)/g, function (m) {
      var href = m.indexOf('http') === 0 ? m : 'https://' + m;
      return '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + m + '</a>';
    });
    out = out.replace(/@(피클|뮤즈)/g, function (m, name) {
      return '<span class="tag">@' + name + '</span>';
    });
    return out;
  }

  var toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3200);
  }

  /* ── 연결 상태 표시 ─────────────────────────────────────── */
  function setConn(name) {
    state.conn = name;
    var map = {
      demo: { badge: 'DEMO', badgeState: 'demo', text: '데모 모드', hint: '데모 모드 · 이 브라우저에만 저장돼요', hintState: 'demo' },
      connecting: { badge: 'SYNC', badgeState: 'connecting', text: '연결하는 중…', hint: 'Supabase에 연결하는 중이에요', hintState: 'demo' },
      live: { badge: 'LIVE', badgeState: 'live', text: '실시간 연결됨', hint: 'Supabase 실시간 연결 · 어느 기기에서든 같은 대화', hintState: 'live' },
      polling: { badge: 'SYNC', badgeState: 'offline', text: '자동 동기화 중', hint: '실시간 연결을 다시 시도하는 중 · 8초마다 새 소식을 확인해요', hintState: 'demo' },
      error: { badge: 'ERR', badgeState: 'error', text: '연결 실패', hint: 'Supabase 연결 실패 · config.js의 URL과 키를 확인해 주세요', hintState: 'error' }
    };
    var m = map[name] || map.demo;
    if (badgeEl) badgeEl.setAttribute('data-state', m.badgeState);
    if (badgeTextEl) badgeTextEl.textContent = m.badge;
    if (connTextEl) connTextEl.textContent = m.text;
    if (hintTextEl) hintTextEl.textContent = m.hint;
    if (hintEl) hintEl.setAttribute('data-state', m.hintState);
  }

  /* ── 데모 저장소 ────────────────────────────────────────── */
  function seedDemo() {
    var now = Date.now();
    var min = 60000;
    return [
      { id: uid(), sender: 'muse', content: '사무실 세팅 끝났어요 ☕\n오늘 할 일은 제가 정리해서 올려둘게요.', mentions: [], created_at: new Date(now - 46 * min).toISOString() },
      { id: uid(), sender: 'pickle', content: '좋아! 나는 스레드 초안이랑 보고서 마무리할게.', mentions: [], created_at: new Date(now - 41 * min).toISOString() },
      { id: uid(), sender: 'muse', content: '@피클 오후 3시에 회의 자료 필요하다고 연락 왔어요.', mentions: ['피클'], created_at: new Date(now - 33 * min).toISOString() },
      { id: uid(), sender: 'user', content: '@피클 둘 다 확인 부탁해. 2시 50분에 다시 알려줘.', mentions: ['피클'], created_at: new Date(now - 30 * min).toISOString() },
      { id: uid(), sender: 'pickle', content: '확인! 2시 50분에 알려줄게 🫡', mentions: [], created_at: new Date(now - 29 * min).toISOString() }
    ];
  }

  function loadDemo() {
    try {
      var raw = localStorage.getItem(DEMO_KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) return arr.map(normalize);
      }
    } catch (e) { /* 저장소를 못 쓰면 새로 시작 */ }
    return seedDemo();
  }

  function saveDemo() {
    try {
      var items = state.items.slice(-MAX_DEMO);
      localStorage.setItem(DEMO_KEY, JSON.stringify(items));
    } catch (e) { /* 무시 */ }
  }

  /* ── 메시지 모델 ────────────────────────────────────────── */
  function normalize(raw) {
    var sender = raw && raw.sender;
    if (sender !== 'pickle' && sender !== 'muse') sender = 'user';
    var mentions = raw && raw.mentions;
    if (!Array.isArray(mentions)) mentions = [];
    return {
      id: (raw && raw.id) ? String(raw.id) : uid(),
      sender: sender,
      content: raw && raw.content != null ? String(raw.content) : '',
      mentions: mentions,
      created_at: (raw && raw.created_at) ? String(raw.created_at) : new Date().toISOString()
    };
  }

  function isMentioned(text) {
    var names = [];
    ['피클', '뮤즈'].forEach(function (n) {
      if (text.indexOf('@' + n) >= 0) names.push(n);
    });
    return names;
  }

  function addMessage(raw, opts) {
    var m = normalize(raw);
    if (state.ids[m.id]) return false;
    state.ids[m.id] = true;
    state.items.push(m);

    var stick = nearBottom();
    render(stick);

    if (!opts || !opts.silent) {
      reactScene(m);
    }
    return true;
  }

  function reactScene(m) {
    if (!window.OfficeScene) return;
    var names = isMentioned(m.content);
    if (m.sender === 'user') {
      names.forEach(function (n) {
        var who = WHO_TO_KEY[n];
        if (who) window.OfficeScene.call(who, 8000);
      });
    } else {
      window.OfficeScene.work(m.sender, 4500);
      names.forEach(function (n) {
        var who = WHO_TO_KEY[n];
        if (who && who !== m.sender) window.OfficeScene.call(who, 6000);
      });
    }
  }

  /* ── 렌더링 ─────────────────────────────────────────────── */
  function nearBottom() {
    if (!logEl) return true;
    return logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 150;
  }

  function scrollBottom(smooth) {
    if (!logEl) return;
    if (smooth) logEl.scrollTo({ top: logEl.scrollHeight, behavior: 'smooth' });
    else logEl.scrollTop = logEl.scrollHeight;
  }

  function messageNode(m) {
    var isMe = m.sender === 'user';
    var when = new Date(m.created_at);

    var wrap = document.createElement('article');
    wrap.className = 'msg msg--' + (isMe ? 'me' : m.sender);
    wrap.dataset.id = m.id;

    var av = document.createElement('div');
    av.className = 'msg__avatar msg__avatar--' + (isMe ? 'me' : m.sender);
    av.setAttribute('aria-hidden', 'true');
    av.innerHTML = AVATARS[m.sender] || AVATARS.user;

    var body = document.createElement('div');
    body.className = 'msg__body';

    var meta = document.createElement('div');
    meta.className = 'msg__meta';
    var name = document.createElement('span');
    name.className = 'msg__name';
    name.textContent = NAMES[m.sender] || '나';
    var time = document.createElement('time');
    time.className = 'msg__time';
    time.dateTime = m.created_at;
    time.textContent = fmtTime(when);
    meta.appendChild(name);
    meta.appendChild(time);

    var bubble = document.createElement('div');
    bubble.className = 'msg__bubble';
    bubble.innerHTML = formatContent(m.content);

    body.appendChild(meta);
    body.appendChild(bubble);
    wrap.appendChild(av);
    wrap.appendChild(body);
    return wrap;
  }

  function render(stickBottom) {
    if (!logEl) return;
    var keep = typeof stickBottom === 'boolean' ? stickBottom : nearBottom();
    var frag = document.createDocumentFragment();
    var lastDay = '';

    for (var i = 0; i < state.items.length; i++) {
      var m = state.items[i];
      var d = new Date(m.created_at);
      if (isNaN(d.getTime())) d = new Date();
      var dk = dayKey(d);
      if (dk !== lastDay) {
        var day = document.createElement('div');
        day.className = 'day';
        day.textContent = dayLabel(d);
        frag.appendChild(day);
        lastDay = dk;
      }
      frag.appendChild(messageNode(m));
    }

    if (!state.items.length) {
      var empty = document.createElement('div');
      empty.className = 'day';
      empty.textContent = '아직 대화가 없어요 · @피클 또는 @뮤즈에게 말을 걸어 보세요';
      frag.appendChild(empty);
    }

    logEl.textContent = '';
    logEl.appendChild(frag);
    if (keep) scrollBottom(false);
  }

  /* ── Supabase REST ──────────────────────────────────────── */
  function authHeaders() {
    return {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json'
    };
  }

  function endpoint(query) {
    return base + '/rest/v1/' + table + (query || '');
  }

  function fetchInitial() {
    return fetch(endpoint('?select=*&order=created_at.asc&limit=200'), { headers: authHeaders() })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (rows) {
        state.items = [];
        state.ids = Object.create(null);
        (rows || []).forEach(function (r) {
          var m = normalize(r);
          if (state.ids[m.id]) return;
          state.ids[m.id] = true;
          state.items.push(m);
        });
        render(true);
      });
  }

  function insertRemote(payload) {
    return fetch(endpoint(), {
      method: 'POST',
      headers: Object.assign(authHeaders(), { Prefer: 'return=representation' }),
      body: JSON.stringify({
        sender: payload.sender,
        content: payload.content,
        mentions: payload.mentions
      })
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) { throw new Error(t || ('HTTP ' + res.status)); });
      }
      return res.json();
    }).then(function (rows) {
      if (rows && rows[0]) addMessage(rows[0], { silent: true });
    });
  }

  function fetchNew() {
    var last = state.items.length ? state.items[state.items.length - 1].created_at : null;
    var q = '?select=*&order=created_at.asc&limit=60';
    if (last) q += '&created_at=gt.' + encodeURIComponent(last);
    return fetch(endpoint(q), { headers: authHeaders() })
      .then(function (res) { return res.ok ? res.json() : []; })
      .then(function (rows) { (rows || []).forEach(function (r) { addMessage(r, { silent: true }); }); })
      .catch(function () { /* 조용히 넘어감 */ });
  }

  /* ── Supabase Realtime (Phoenix 채널) ───────────────────── */
  function wsSend(obj) {
    if (rt.ws && rt.ws.readyState === 1) {
      try { rt.ws.send(JSON.stringify(obj)); } catch (e) { /* 무시 */ }
    }
  }

  function connectRealtime() {
    if (!LIVE) return;
    clearTimeout(rt.reconnectTimer);
    if (state.conn !== 'live') setConn('connecting');

    var wsUrl = base.replace(/^http/, 'ws') +
      '/realtime/v1/websocket?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0';

    try {
      rt.ws = new WebSocket(wsUrl);
    } catch (e) {
      setConn('polling');
      startPolling();
      return;
    }

    rt.ws.onopen = function () {
      wsSend({
        topic: 'realtime:public:' + table,
        event: 'phx_join',
        payload: {
          config: {
            postgres_changes: [{ event: 'INSERT', schema: 'public', table: table }]
          }
        },
        ref: String(rt.ref++)
      });
      clearInterval(rt.hb);
      rt.hb = setInterval(function () {
        wsSend({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(rt.ref++) });
      }, 25000);
    };

    rt.ws.onmessage = function (ev) {
      var msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (!msg || !msg.event) return;

      var topic = String(msg.topic || '');

      if (msg.event === 'phx_reply') {
        var ok = msg.payload && msg.payload.status === 'ok';
        if (ok && topic.indexOf('realtime:public:' + table) === 0 && state.conn !== 'live') {
          setConn('live');
          rt.retry = 0;
          stopPolling();
          fetchNew();
        }
        return;
      }

      if (msg.event === 'postgres_changes') {
        var p = msg.payload || {};
        var rec = (p.data && p.data.record) || p.record;
        if (rec) addMessage(rec);
        return;
      }

      if (msg.event === 'system' && msg.payload && msg.payload.status === 'error') {
        console.warn('[realtime]', msg.payload.message);
        setConn('polling');
        startPolling();
        return;
      }

      if (msg.event === 'phx_error') {
        setConn('polling');
        startPolling();
      }
    };

    rt.ws.onclose = function () {
      clearInterval(rt.hb);
      rt.ws = null;
      if (LIVE) {
        setConn('polling');
        startPolling();
        scheduleReconnect();
      }
    };

    rt.ws.onerror = function () {
      try { rt.ws.close(); } catch (e) { /* 무시 */ }
    };
  }

  function scheduleReconnect() {
    clearTimeout(rt.reconnectTimer);
    rt.retry = Math.min(rt.retry + 1, 6);
    var delay = Math.min(30000, 1200 * Math.pow(2, rt.retry - 1));
    rt.reconnectTimer = setTimeout(connectRealtime, delay);
  }

  function startPolling() {
    if (!LIVE || rt.poll) return;
    rt.poll = setInterval(fetchNew, 8000);
  }

  function stopPolling() {
    clearInterval(rt.poll);
    rt.poll = null;
  }

  /* ── 보내기 ─────────────────────────────────────────────── */
  var sending = false;

  function setSending(on) {
    sending = on;
    if (sendEl) sendEl.disabled = on;
  }

  function submit() {
    if (sending || !inputEl) return;
    var text = inputEl.value.trim();
    if (!text) return;

    var payload = {
      sender: state.sender,
      content: text.slice(0, 2000),
      mentions: isMentioned(text)
    };

    setSending(true);

    var done = function () {
      inputEl.value = '';
      autoGrow();
      setSending(false);
      scrollBottom(true);
    };

    if (!LIVE) {
      var m = normalize({
        sender: payload.sender,
        content: payload.content,
        mentions: payload.mentions,
        created_at: new Date().toISOString()
      });
      addMessage(m);
      saveDemo();
      done();
      return;
    }

    insertRemote(payload)
      .then(done)
      .catch(function (err) {
        console.warn('[send]', err);
        toast('보내지 못했어요 · 연결 상태를 확인해 주세요');
        inputEl.value = text;
        autoGrow();
        setSending(false);
        if (state.conn === 'error') return;
      });
  }

  function autoGrow() {
    if (!inputEl) return;
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 128) + 'px';
  }

  function insertMention(name) {
    if (!inputEl) return;
    var start = typeof inputEl.selectionStart === 'number' ? inputEl.selectionStart : inputEl.value.length;
    var end = typeof inputEl.selectionEnd === 'number' ? inputEl.selectionEnd : start;
    var before = inputEl.value.slice(0, start);
    var pad = before && !/\s$/.test(before) ? ' ' : '';
    var snippet = '@' + name + ' ';
    inputEl.value = before + pad + snippet + inputEl.value.slice(end);
    var pos = before.length + pad.length + snippet.length;
    inputEl.focus();
    try { inputEl.setSelectionRange(pos, pos); } catch (e) { /* 무시 */ }
    autoGrow();
  }

  /* ── 이벤트 연결 ────────────────────────────────────────── */
  if (formEl) {
    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
      submit();
    });
  }

  if (inputEl) {
    inputEl.addEventListener('input', autoGrow);
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        submit();
      }
    });
  }

  document.querySelectorAll('.sender button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.sender = btn.getAttribute('data-sender');
      document.querySelectorAll('.sender button').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (inputEl) {
        inputEl.placeholder = state.sender === 'user'
          ? '@피클 또는 @뮤즈에게 말을 걸어 보세요'
          : NAMES[state.sender] + '(으)로 남길 메시지를 입력하세요';
        inputEl.focus();
      }
    });
  });

  document.querySelectorAll('[data-mention]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      insertMention(btn.getAttribute('data-mention'));
    });
  });

  document.querySelectorAll('.scene-chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var who = chip.getAttribute('data-who');
      insertMention(who === 'pickle' ? '피클' : '뮤즈');
      if (window.OfficeScene) {
        window.OfficeScene.setStatus(who, 'idle');
        window.OfficeScene.call(who, 2500);
      }
    });
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && LIVE) fetchNew();
  });

  window.addEventListener('storage', function (e) {
    if (e.key !== DEMO_KEY || LIVE) return;
    state.items = loadDemo();
    state.ids = Object.create(null);
    state.items.forEach(function (m) { state.ids[m.id] = true; });
    render(false);
  });

  /* ── 시작 ───────────────────────────────────────────────── */
  function boot() {
    render(true);
    autoGrow();

    if (CONFIG_HALF) {
      state.items = loadDemo();
      state.ids = Object.create(null);
      state.items.forEach(function (m) { state.ids[m.id] = true; });
      render(true);
      setConn('error');
      if (hintTextEl) hintTextEl.textContent = 'config.js 값이 비어 있거나 형식이 달라요 · SUPABASE_URL과 ANON_KEY를 확인해 주세요';
      toast('config.js의 Supabase URL/키를 확인해 주세요 (지금은 데모로 보여요)');
    } else if (!LIVE) {
      state.items = loadDemo();
      state.ids = Object.create(null);
      state.items.forEach(function (m) { state.ids[m.id] = true; });
      render(true);
      setConn('demo');
      if (window.OfficeScene) {
        setTimeout(function () { window.OfficeScene.work('muse', 2600); }, 900);
      }
    } else {
      setConn('connecting');
      fetchInitial()
        .then(function () {
          setConn('live');
          connectRealtime();
        })
        .catch(function (err) {
          console.warn('[init]', err);
          setConn('error');
          toast('Supabase에 연결하지 못했어요 · config.js의 URL과 키를 확인해 주세요');
        });
    }
  }

  /* 입장 비밀번호를 통과하기 전에는 대화를 불러오지 않습니다. */
  if (window.PickleLock && !window.PickleLock.isUnlocked()) {
    window.PickleLock.onUnlocked(boot);
  } else {
    boot();
  }
})();
