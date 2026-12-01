/* ─────────────────────────────────────────────────────────────
   픽셀 사무실 · 합동 비서실 — 로그인 게이트 (Supabase Auth)
   ─────────────────────────────────────────────────────────────
   · 이메일 + 비밀번호로 로그인합니다(signInWithPassword).
   · 로그인 전에는 앱(채팅·사무실)을 화면에 그리지 않고,
     messages 테이블도 조회·구독하지 않습니다(app.js가 이 모듈에 물어봅니다).
   · 세션은 브라우저에 저장되고(getSession), 만료되면 자동 갱신됩니다.
   · 회원가입 UI는 없습니다. 사용자는 Supabase 대시보드에서만 추가합니다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var cfg = window.PICKLE_OFFICE_CONFIG || {};
  var base = String(cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  var key = String(cfg.SUPABASE_ANON_KEY || '').trim();
  var CONFIGURED = /^https?:\/\/[^\s/]+$/i.test(base) && key.length > 20;
  var SDK_OK = !!(window.supabase && window.supabase.createClient);

  var root = document.documentElement;
  var gateEl = document.getElementById('gate');
  var formEl = document.getElementById('login-form');
  var cardEl = gateEl ? gateEl.querySelector('.gate__card') : null;
  var emailEl = document.getElementById('login-email');
  var pwEl = document.getElementById('login-password');
  var eyeEl = document.getElementById('login-eye');
  var msgEl = document.getElementById('gate-msg');
  var submitEl = document.getElementById('login-submit');
  var badgeTextEl = document.getElementById('gate-badge-text');
  var logoutBtn = document.getElementById('logout-btn');

  var client = null;
  var busy = false;
  var currentId = null;
  var listeners = [];

  /* ── Supabase 클라이언트 ────────────────────────────────── */
  if (CONFIGURED && SDK_OK) {
    try {
      client = window.supabase.createClient(base, key, {
        auth: {
          storageKey: 'pickle-office.auth.v1',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          flowType: 'pkce'
        }
      });
    } catch (e) {
      console.error('[auth] createClient 실패', e);
      client = null;
    }
  }

  /* ── 화면 ───────────────────────────────────────────────── */
  function setMsg(text, tone) {
    if (!msgEl) return;
    msgEl.textContent = text || '';
    if (tone) msgEl.setAttribute('data-tone', tone);
    else msgEl.removeAttribute('data-tone');
  }

  function shake() {
    if (!cardEl) return;
    cardEl.classList.remove('is-shake');
    void cardEl.offsetWidth;
    cardEl.classList.add('is-shake');
  }

  function setBusy(on) {
    busy = !!on;
    if (cardEl) cardEl.setAttribute('data-busy', on ? 'true' : 'false');
    if (submitEl) submitEl.disabled = !!on;
    if (emailEl) emailEl.readOnly = !!on;
    if (pwEl) pwEl.readOnly = !!on;
  }

  function setFormState(name) {
    if (formEl) formEl.setAttribute('data-state', name);
    var ready = name === 'ready';
    [emailEl, pwEl, eyeEl].forEach(function (el) {
      if (el) el.disabled = !ready;
    });
    if (submitEl) submitEl.disabled = !ready;
  }

  function showGate(msg, tone) {
    setFormState(client ? 'ready' : 'blocked');
    if (msg) setMsg(msg, tone);
    root.classList.add('is-locked');
    if (gateEl) {
      gateEl.classList.remove('is-out');
      gateEl.removeAttribute('aria-hidden');
    }
  }

  function hideGate() {
    root.classList.remove('is-locked');
    if (gateEl) {
      gateEl.classList.add('is-out');
      gateEl.setAttribute('aria-hidden', 'true');
    }
    if (pwEl) pwEl.value = '';
    setBusy(false);
  }

  /* ── 오류 문구 ──────────────────────────────────────────── */
  function describeError(err) {
    var code = (err && (err.code || err.error_code)) || '';
    var text = String((err && (err.message || err.error_description)) || err || '');
    var low = text.toLowerCase();

    if (code === 'invalid_credentials' || low.indexOf('invalid login credentials') >= 0) {
      return '이메일 또는 비밀번호가 맞지 않아요';
    }
    if (code === 'email_not_confirmed' || low.indexOf('email not confirmed') >= 0) {
      return '이메일 인증이 아직 안 됐어요 · Supabase에서 이 계정을 확인해 주세요';
    }
    if (code === 'over_request_rate_limit' || low.indexOf('rate limit') >= 0 ||
        low.indexOf('too many') >= 0 || (err && err.status === 429)) {
      return '시도가 너무 잦았어요 · 잠시 뒤에 다시 시도해 주세요';
    }
    if (code === 'signup_disabled') {
      return '이 프로젝트는 로그인만 허용돼요 · 관리자에게 계정을 요청해 주세요';
    }
    if (low.indexOf('failed to fetch') >= 0 || low.indexOf('networkerror') >= 0 ||
        low.indexOf('load failed') >= 0) {
      return '서버에 연결하지 못했어요 · 네트워크를 확인해 주세요';
    }
    if (code === 'user_banned' || low.indexOf('banned') >= 0) {
      return '이 계정은 사용할 수 없어요';
    }
    return text ? '로그인하지 못했어요 · ' + text.slice(0, 120) : '로그인하지 못했어요';
  }

  /* ── 세션 반영 ──────────────────────────────────────────── */
  function sessionEmail(session) {
    return (session && session.user && session.user.email) || '';
  }

  function applySession(session) {
    var id = session && session.user ? session.user.id : null;
    var changed = id !== currentId;
    currentId = id;

    if (id) {
      hideGate();
      if (badgeTextEl) badgeTextEl.textContent = '로그인됨';
      setMsg('');
    } else {
      showGate();
      if (badgeTextEl) badgeTextEl.textContent = '보안 로그인';
    }

    if (changed) {
      listeners.forEach(function (cb) {
        try { cb(session || null); } catch (e) { console.warn('[auth]', e); }
      });
    }
  }

  /* ── 로그인 / 로그아웃 ──────────────────────────────────── */
  var RATE_HINT = 0;

  function signIn(email, password) {
    setBusy(true);
    setMsg('확인 중…', 'muted');
    return client.auth.signInWithPassword({ email: email, password: password })
      .then(function (res) {
        if (res.error) throw res.error;
        var session = res.data && res.data.session;
        if (!session) throw new Error('세션을 받지 못했어요');
        setMsg('');
        applySession(session);
        return session;
      })
      .catch(function (err) {
        setBusy(false);
        if (pwEl) { pwEl.value = ''; pwEl.focus(); }
        shake();
        var m = describeError(err);
        if (m.indexOf('잠시 뒤') >= 0) {
          RATE_HINT = Date.now();
          m += ' (약 1분)';
        }
        setMsg(m, 'error');
        throw err;
      });
  }

  function signOut() {
    if (!client) {
      applySession(null);
      return Promise.resolve();
    }
    return client.auth.signOut({ scope: 'local' }).then(function (res) {
      applySession(null);
      if (res && res.error) console.warn('[auth] signOut', res.error);
    }).catch(function (err) {
      console.warn('[auth] signOut', err);
      applySession(null);
    });
  }

  /* ── 이벤트 ─────────────────────────────────────────────── */
  if (eyeEl && pwEl) {
    eyeEl.addEventListener('click', function () {
      var show = pwEl.type === 'password';
      pwEl.type = show ? 'text' : 'password';
      eyeEl.setAttribute('aria-pressed', show ? 'true' : 'false');
      eyeEl.setAttribute('aria-label', show ? '비밀번호 가리기' : '비밀번호 보기');
      pwEl.focus();
    });
  }

  if (formEl) {
    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      if (!client) {
        setMsg(configuredProblem(), 'error');
        return;
      }
      var email = emailEl ? emailEl.value.trim() : '';
      var pw = pwEl ? pwEl.value : '';

      if (!email) { setMsg('이메일을 입력해 주세요', 'error'); if (emailEl) emailEl.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setMsg('이메일 형식을 확인해 주세요', 'error');
        if (emailEl) emailEl.focus();
        return;
      }
      if (!pw) { setMsg('비밀번호를 입력해 주세요', 'error'); if (pwEl) pwEl.focus(); return; }
      if (Date.now() - RATE_HINT < 60000) {
        setMsg('시도가 너무 잦았어요 · 잠시 뒤에 다시 시도해 주세요', 'error');
        return;
      }
      signIn(email, pw).catch(function () { /* 문구는 signIn에서 표시 */ });
    });
  }

  [emailEl, pwEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', function () { if (msgEl && msgEl.textContent) setMsg(''); });
  });

  if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
      logoutBtn.disabled = true;
      signOut().then(function () {
        setTimeout(function () { logoutBtn.disabled = false; }, 400);
      });
    });
  }

  function configuredProblem() {
    if (!SDK_OK) return '로그인 모듈을 불러오지 못했어요 · 새로고침해 주세요';
    return 'config.js의 Supabase 주소/키를 확인해 주세요';
  }

  /* ── 공개 API ───────────────────────────────────────────── */
  window.PickleAuth = {
    /* 로그인 게이트를 쓸 수 있는 상태인가 (설정 + SDK) */
    available: !!(client),
    /* 설정(config.js)이 있어 로그인이 필요한가 */
    required: CONFIGURED,
    client: function () { return client; },
    email: function () {
      return emailEl ? emailEl.value.trim() : '';
    },
    getSession: function () {
      if (!client) return Promise.resolve(null);
      return client.auth.getSession().then(function (res) {
        return (res && res.data && res.data.session) || null;
      }).catch(function () { return null; });
    },
    onChange: function (cb) {
      if (typeof cb === 'function') listeners.push(cb);
    },
    signOut: signOut
  };

  /* ── 시작 ───────────────────────────────────────────────── */
  function boot() {
    if (!CONFIGURED) {
      /* 설정이 비어 있으면 로그인 없이 데모 모드로 열립니다(로컬 미리보기용). */
      root.classList.remove('is-locked');
      if (gateEl) gateEl.setAttribute('aria-hidden', 'true');
      listeners.forEach(function (cb) { try { cb(null); } catch (e) {} });
      return;
    }
    if (!client) {
      setFormState('blocked');
      setMsg(configuredProblem(), 'error');
      return;
    }

    /* 다른 탭에서 로그인/로그아웃해도 맞춰 반영됩니다. */
    client.auth.onAuthStateChange(function (event, session) {
      if (event === 'TOKEN_REFRESHED') return;
      if (event === 'INITIAL_SESSION') return;
      if (event === 'SIGNED_OUT') {
        applySession(null);
        return;
      }
      if (session) {
        /* 콜백 안에서 다른 auth 호출을 하지 않도록 다음 tick으로 미룹니다. */
        setTimeout(function () { applySession(session); }, 0);
      }
    });

    client.auth.getSession().then(function (res) {
      var session = (res && res.data && res.data.session) || null;
      applySession(session);
      if (!session) setFormState('ready');
    }).catch(function (err) {
      console.warn('[auth] getSession', err);
      showGate('세션을 확인하지 못했어요 · 다시 로그인해 주세요', 'error');
    });
  }

  boot();
})();
