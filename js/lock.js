/* ─────────────────────────────────────────────────────────────
   픽셀 사무실 · 합동 비서실 — 입장 잠금(PIN)
   · 비밀번호 원문은 소스에 두지 않고 SHA-256 해시로만 비교합니다.
   · 한 번 통과하면 이 브라우저에 기억하고(localStorage),
     채팅방 헤더의 '잠금' 버튼으로 다시 잠급니다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var STORAGE_KEY = 'pickle-office.lock.v1';
  var SALT = 'pickle-office:v1:';
  /* SHA-256( SALT + 비밀번호 ) — 4자리 숫자 */
  var PIN_HASH = '3b47099d40092ac4d765d381fd6f27f7149530031e1c5d7010aacfc5fea79f47';
  var PIN_LEN = 4;

  var root = document.documentElement;
  var lockEl = document.getElementById('lock');
  var cardEl = lockEl ? lockEl.querySelector('.lock__card') : null;
  var dotsEl = document.getElementById('lock-dots');
  var msgEl = document.getElementById('lock-msg');
  var padEl = document.getElementById('lock-pad');

  var unlocked = readFlag();
  var buffer = '';
  var busy = false;
  var waiting = [];

  /* ── 저장된 인증 상태 ───────────────────────────────────── */
  function readFlag() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var obj = JSON.parse(raw);
      return !!(obj && obj.v === 1 && obj.ok === true);
    } catch (e) {
      return false;
    }
  }

  function writeFlag() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        v: 1, ok: true, at: new Date().toISOString()
      }));
    } catch (e) { /* 저장하지 못하면 이번 방문만 열립니다 */ }
  }

  function clearFlag() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* 무시 */ }
  }

  /* ── 해시 ───────────────────────────────────────────────── */
  function sha256Hex(text) {
    if (!(window.crypto && window.crypto.subtle && window.TextEncoder)) {
      return Promise.reject(new Error('subtle-unavailable'));
    }
    var data = new TextEncoder().encode(text);
    return window.crypto.subtle.digest('SHA-256', data).then(function (buf) {
      var bytes = new Uint8Array(buf);
      var out = '';
      for (var i = 0; i < bytes.length; i++) {
        out += ('0' + bytes[i].toString(16)).slice(-2);
      }
      return out;
    });
  }

  /* ── 화면 ───────────────────────────────────────────────── */
  function renderDots() {
    if (!dotsEl) return;
    var kids = dotsEl.children;
    for (var i = 0; i < kids.length; i++) {
      kids[i].classList.toggle('is-on', i < buffer.length);
    }
  }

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

  /* ── 열기 / 잠그기 ──────────────────────────────────────── */
  function unlock() {
    unlocked = true;
    writeFlag();
    root.classList.remove('is-locked');
    if (lockEl) {
      lockEl.classList.add('is-out');
      setTimeout(function () { lockEl.setAttribute('aria-hidden', 'true'); }, 320);
    }
    var cbs = waiting;
    waiting = [];
    cbs.forEach(function (cb) {
      setTimeout(function () {
        try { cb(); } catch (e) { console.warn('[lock]', e); }
      }, 0);
    });
  }

  function lockNow() {
    clearFlag();
    location.reload();
  }

  /* ── 입력 ───────────────────────────────────────────────── */
  function push(digit) {
    if (unlocked || busy) return;
    if (buffer.length >= PIN_LEN) buffer = '';
    buffer += digit;
    renderDots();
    setMsg('');
    if (buffer.length === PIN_LEN) setTimeout(submit, 90);
  }

  function back() {
    if (unlocked || busy) return;
    buffer = buffer.slice(0, -1);
    renderDots();
    setMsg('');
  }

  function clearAll() {
    if (unlocked || busy) return;
    buffer = '';
    renderDots();
    setMsg('');
  }

  function submit() {
    if (unlocked || busy || buffer.length < PIN_LEN) return;
    busy = true;
    setMsg('확인 중…', 'muted');

    sha256Hex(SALT + buffer).then(function (hex) {
      busy = false;
      if (hex === PIN_HASH) {
        setMsg('');
        unlock();
      } else {
        buffer = '';
        renderDots();
        shake();
        setMsg('비밀번호가 맞지 않아요', 'error');
      }
    }).catch(function () {
      busy = false;
      buffer = '';
      renderDots();
      setMsg('이 환경에서는 잠금 확인을 할 수 없어요 (HTTPS 필요)', 'error');
    });
  }

  /* ── 이벤트 ─────────────────────────────────────────────── */
  if (padEl) {
    padEl.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-key]') : null;
      if (!btn) return;
      var k = btn.getAttribute('data-key');
      if (k === 'back') back();
      else if (k === 'clear') clearAll();
      else if (/^[0-9]$/.test(k)) push(k);
    });
  }

  document.addEventListener('keydown', function (e) {
    if (unlocked || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      push(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      back();
    } else if (e.key === 'Escape') {
      clearAll();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  });

  var lockBtn = document.getElementById('lock-btn');
  if (lockBtn) {
    lockBtn.addEventListener('click', function () { lockNow(); });
  }

  /* ── 초기 상태 ──────────────────────────────────────────── */
  if (unlocked) {
    root.classList.remove('is-locked');
    if (lockEl) lockEl.setAttribute('aria-hidden', 'true');
  } else {
    root.classList.add('is-locked');
    if (lockEl) lockEl.removeAttribute('aria-hidden');
    renderDots();
  }

  window.PickleLock = {
    isUnlocked: function () { return unlocked; },
    onUnlocked: function (cb) {
      if (typeof cb !== 'function') return;
      if (unlocked) setTimeout(cb, 0);
      else waiting.push(cb);
    },
    lock: lockNow
  };
})();
