/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 랜딩페이지 렌더러
   ─────────────────────────────────────────────────────────────
   같은 코드가 세 곳에서 쓰입니다.
   · 스튜디오 미리보기(PC / 휴대폰 390px) — iframe srcdoc
   · 독립 공개 페이지 lp.html?id=... (로그인 없이)
   · HTML 다운로드 파일 (한 장짜리 자기완결 HTML)

   page_data 구조(표준)
   { version, name, eyebrow, tagline, theme, hero_image,
     story{title, body}, features[{t,d}], menu[{name,price,note}],
     menu_note, quote{text, from}, cta{label, href, kind},
     place{address, hours, note, online_only}, contact{phone, detail} }
   ───────────────────────────────────────────────────────────── */
window.LPRender = (function () {
  'use strict';

  var THEMES = {
    cream: { label: '크림 내추럴', note: '베이지·우드 · 카페·필라테스·펜션', serif: true, swatch: ['#FBF7F1', '#C9A227', '#23201B'] },
    rose:  { label: '로지 뷰티',   note: '로지·핑크 · 네일·뷰티·꽃집',       serif: true, swatch: ['#FFF6F7', '#B94A63', '#2C2024'] },
    clean: { label: '클린 블루',   note: '화이트·블루 · 청소·병원·전문직',     serif: false, swatch: ['#F4F9FE', '#1F6FC4', '#14202D'] },
    dark:  { label: '모던 다크',   note: '블랙·아이보리 · 사진관·영상·정비',  serif: false, swatch: ['#0D0D11', '#E7E1D4', '#F4F1EA'] }
  };

  /* 업종 태그 → 기본 톤 + 기본 강점 3개 (질문 2에서 업종을 고르면 자동 적용) */
  var CATEGORY_PRESETS = {
    '식당·카페': { theme: 'cream', features: [
      { t: '매일 아침 재료 손질', d: '그날 쓸 재료만 그날 준비합니다.' },
      { t: '단골이 고르는 메뉴', d: '처음 오셔도 실패 없는 메뉴부터 알려 드려요.' },
      { t: '예약·단체 가능', d: '인원과 시간을 미리 알려 주시면 자리를 잡아 둡니다.' }
    ] },
    '뷰티·네일': { theme: 'rose', features: [
      { t: '1:1 예약제', d: '시간이 겹치지 않게 한 분씩만 받습니다.' },
      { t: '상담 먼저', d: '원하는 느낌을 사진으로 보여 주시면 같이 잡아 드려요.' },
      { t: '오래 가는 시술', d: '다음 달까지 버티는 걸 기준으로 합니다.' }
    ] },
    '병원·의원': { theme: 'clean', features: [
      { t: '충분한 진료 시간', d: '궁금한 것을 다 물어보실 수 있게 시간을 잡습니다.' },
      { t: '설명부터', d: '치료보다 왜 그런지 이해하는 게 먼저라고 생각합니다.' },
      { t: '예약제 운영', d: '기다리는 시간을 줄였습니다.' }
    ] },
    '쇼핑몰·제품': { theme: 'cream', features: [
      { t: '직접 고른 상품만', d: '팔아야 해서 넣은 물건은 없습니다.' },
      { t: '꼼꼼한 포장', d: '받았을 때 기분 좋은 포장으로 보냅니다.' },
      { t: '교환·환불 안내', d: '기준을 미리 분명하게 알려 드립니다.' }
    ] },
    '교육·클래스': { theme: 'clean', features: [
      { t: '소수 정원', d: '한 명씩 손 봐 드릴 수 있는 인원만 받습니다.' },
      { t: '따라 할 수 있게', d: '설명보다 직접 해 보는 시간을 더 잡습니다.' },
      { t: '수업 후 피드백', d: '끝나고 무엇을 고치면 되는지 알려 드려요.' }
    ] },
    '전문직·상담': { theme: 'clean', features: [
      { t: '첫 상담 충분히', d: '사건을 정리하는 데 필요한 시간을 넉넉히 씁니다.' },
      { t: '쉬운 말로 설명', d: '어려운 용어 대신 실제로 무슨 일이 생기는지 말씀드립니다.' },
      { t: '진행 상황 공유', d: '어디까지 됐는지 수시로 알려 드립니다.' }
    ] },
    '운동·스튜디오': { theme: 'cream', features: [
      { t: '소수 정예', d: '한 타임 인원을 제한하고 한 명씩 봅니다.' },
      { t: '처음인 분 배려', d: '기초부터, 무리하지 않는 선에서 시작합니다.' },
      { t: '자세 교정', d: '동작 개수보다 정확한 자세를 먼저 봅니다.' }
    ] },
    '영상·숏폼 제작': { theme: 'dark', features: [
      { t: '기획부터', d: '무엇을 말할지 정하는 것부터 같이 합니다.' },
      { t: '촬영·편집 한 팀', d: '중간에 다른 사람에게 넘기지 않습니다.' },
      { t: '수정 2회 포함', d: '마음에 들 때까지 두 번은 고쳐 드립니다.' }
    ] },
    '펜션·숙소': { theme: 'cream', features: [
      { t: '한 팀만', d: '다른 손님과 마주치지 않는 독채입니다.' },
      { t: '직접 관리', d: '청소와 정리는 주인이 직접 합니다.' },
      { t: '조용한 자리', d: '번화가에서 떨어져 있어 밤이 조용합니다.' }
    ] },
    '꽃집·플라워': { theme: 'rose', features: [
      { t: '당일 준비', d: '오전 주문은 오후에 받으실 수 있어요.' },
      { t: '꽃 상태 확인', d: '보내기 전에 사진으로 먼저 보여 드립니다.' },
      { t: '예산 맞춤', d: '금액 말씀해 주시면 그 안에서 제일 낫게 짭니다.' }
    ] },
    '인테리어·시공': { theme: 'clean', features: [
      { t: '추가금 없는 견적', d: '처음 드린 견적에서 금액이 바뀌지 않습니다.' },
      { t: '직영 팀', d: '중간에 다른 업체로 넘기지 않습니다.' },
      { t: '일정 공유', d: '매일 어디까지 했는지 사진으로 알려 드려요.' }
    ] },
    '자동차·정비': { theme: 'dark', features: [
      { t: '교체 전 확인', d: '무엇이 왜 필요한지 보여 드리고 진행합니다.' },
      { t: '순정·호환 선택', d: '둘 다 견적 내어 고르시게 합니다.' },
      { t: '작업 사진', d: '들어낸 부품과 작업 전후를 남겨 드립니다.' }
    ] },
    '청소·이사·생활': { theme: 'clean', features: [
      { t: '방문 전 견적', d: '집 상태를 보고 정확한 금액을 먼저 드립니다.' },
      { t: '직접 하는 청소', d: '알바를 쓰지 않고 팀이 직접 합니다.' },
      { t: '재방문 책임', d: '빠진 곳은 다시 가서 해 드립니다.' }
    ] },
    '반려동물': { theme: 'cream', features: [
      { t: '한 마리씩', d: '예약제로 한 아이만 봅니다.' },
      { t: '사진 보고', d: '관리 중 모습을 사진으로 보내 드립니다.' },
      { t: '무리하지 않게', d: '아이가 싫어하면 중간에 멈춥니다.' }
    ] },
    '사진관·웨딩': { theme: 'dark', features: [
      { t: '하루 한 팀', d: '스튜디오 전체를 한 팀이 씁니다.' },
      { t: '보정 최소화', d: '얼굴은 그대로, 빛과 톤만 정리합니다.' },
      { t: '원본 제공', d: '촬영 원본을 모두 드립니다.' }
    ] },
    '여행·체험': { theme: 'clean', features: [
      { t: '소규모 진행', d: '한 번에 적은 인원만 모십니다.' },
      { t: '현장 결제 가능', d: '예약금 없이 오셔도 됩니다.' },
      { t: '우천 시 안내', d: '날씨가 안 좋으면 미리 연락 드립니다.' }
    ] }
  };

  var CTA_TYPES = ['예약하기', '문의하기', '구매하기', '찾아오기'];

  function S(v) { return v == null ? '' : String(v); }
  function esc(v) {
    return S(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nl2br(v) { return esc(v).replace(/\n/g, '<br>'); }
  function A(v) { return Array.isArray(v) ? v.filter(function (x) { return x != null && x !== ''; }) : []; }
  function O(v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function themeOf(name) { return THEMES[name] ? name : 'cream'; }

  /* 받침에 따라 '이/가', 한글이 아니면 '의' */
  function particleGa(word) {
    var w = S(word).replace(/\s+$/, '');
    var ch = w.charAt(w.length - 1);
    var code = ch.charCodeAt(0);
    if (code < 0xac00 || code > 0xd7a3) return '의';
    return ((code - 0xac00) % 28) ? '이' : '가';
  }

  /* href 정리: 전화번호면 tel:, @로 시작하면 인스타, 도메인만 있으면 https:// */
  function href(raw, kind) {
    var v = S(raw).trim();
    if (!v) return '';
    if (kind === 'phone' || /^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(v.replace(/\s/g, ''))) {
      return 'tel:' + v.replace(/[^\d+]/g, '');
    }
    if (kind === 'kakao' && v.indexOf('http') !== 0) {
      return 'https://pf.kakao.com/_' + v.replace(/^@/, '');
    }
    if (v.indexOf('http') === 0) return v;
    if (v.indexOf('@') === 0) return 'https://instagram.com/' + v.slice(1);
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(v)) return 'https://' + v;
    return v;
  }

  function icon(name) {
    var p = {
      arrow: '<path d="M5 12h13M13 6.5 18.6 12 13 17.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
      clock: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.6V12l3 1.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      phone: '<path d="M7.2 4.5c.7 0 1.3.4 1.5 1.1l.8 2.3c.2.6 0 1.2-.5 1.6l-1 .8a10.4 10.4 0 0 0 5.7 5.7l.8-1c.4-.5 1-.7 1.6-.5l2.3.8c.7.2 1.1.8 1.1 1.5v2.2c0 1-.9 1.8-1.9 1.6C10.9 19.5 4.5 13.1 3.5 6.4 3.3 5.4 4.1 4.5 5.1 4.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
    }[name] || '';
    return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">' + p + '</svg>';
  }

  function normalize(raw) {
    var d = O(raw);
    var name = S(d.name).trim() || '우리 가게';
    var out = {
      version: 1,
      name: name,
      eyebrow: S(d.eyebrow || d.category).trim(),
      tagline: S(d.tagline).trim(),
      theme: themeOf(d.theme),
      hero_image: S(d.hero_image).trim(),
      story: { title: S(O(d.story).title).trim() || '우리 이야기', body: S(O(d.story).body).trim() },
      features: A(d.features).map(function (f) {
        f = O(f);
        return { t: S(f.t || f.title).trim(), d: S(f.d || f.text).trim() };
      }).filter(function (f) { return f.t || f.d; }).slice(0, 4),
      menu: A(d.menu).map(function (m) {
        m = O(m);
        return { name: S(m.name || m.item).trim(), price: S(m.price).trim(), note: S(m.note).trim() };
      }).filter(function (m) { return m.name || m.price; }).slice(0, 6),
      menu_note: S(d.menu_note).trim(),
      quote: { text: S(O(d.quote).text).trim(), from: S(O(d.quote).from).trim() },
      cta: {
        label: S(O(d.cta).label).trim() || '문의하기',
        href: S(O(d.cta).href).trim(),
        kind: S(O(d.cta).kind).trim()
      },
      place: {
        address: S(O(d.place).address).trim(),
        hours: S(O(d.place).hours).trim(),
        note: S(O(d.place).note).trim(),
        online_only: !!O(d.place).online_only
      },
      contact: { phone: S(O(d.contact).phone).trim(), detail: S(O(d.contact).detail).trim() }
    };
    return out;
  }

  /* ── 스타일 ─────────────────────────────────────────────── */
  function css() {
    return [
'*,*::before,*::after{box-sizing:border-box}',
'html{-webkit-text-size-adjust:100%}',
'body.lp{margin:0;min-height:100vh;padding-bottom:96px;background:var(--bg);color:var(--ink);',
'  font-family:"Pretendard","Pretendard Variable",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;',
'  font-size:15.5px;line-height:1.7;word-break:keep-all;-webkit-font-smoothing:antialiased;letter-spacing:-.01em}',
'.lp{background:var(--bg);color:var(--ink);min-height:100vh;}',
'.lp{--bg:#FBF7F1;--card:#fff;--ink:#23201B;--muted:#6F675C;--accent:#8A6A46;--accent-ink:#FFF9F0;--line:#E8E0D3;--soft:#F3ECE1;--radius:22px;--hero-lh:1.22}',
'[data-theme="cream"]{--bg:#FBF7F1;--card:#fff;--ink:#23201B;--muted:#6F675C;--accent:#8A6A46;--accent-ink:#FFF9F0;--line:#E8E0D3;--soft:#F3ECE1}',
'[data-theme="rose"]{--bg:#FFF6F7;--card:#fff;--ink:#2C2024;--muted:#7A6267;--accent:#B94A63;--accent-ink:#FFFFFF;--line:#F3DDE2;--soft:#FDEDF0}',
'[data-theme="clean"]{--bg:#F4F9FE;--card:#fff;--ink:#14202D;--muted:#5C6B7A;--accent:#1F6FC4;--accent-ink:#FFFFFF;--line:#DDE8F3;--soft:#EAF3FC}',
'[data-theme="dark"]{--bg:#0D0D11;--card:#17171D;--ink:#F4F1EA;--muted:#A9A5A0;--accent:#E7E1D4;--accent-ink:#14141A;--line:#2A2A33;--soft:#1B1B22}',
'.lp-wrap{max-width:720px;margin:0 auto;padding:0 24px}',
'.lp h1,.lp h2,.lp h3,.lp p,.lp ul,.lp figure,.lp blockquote{margin:0}',
'.lp ul{padding:0;list-style:none}',
'.lp a{color:inherit;text-decoration:none}',
'.lp a.lp-btn{color:var(--accent-ink)}',
'.lp a.lp-btn--ghost{color:var(--ink)}',
'.lp a.lp-bar-tel{color:var(--ink)}',
'.lp img{max-width:100%;display:block}',
'.lp-serif{font-family:"Nanum Myeongjo","Noto Serif KR",Georgia,"Times New Roman",serif}',
'[data-theme="cream"] .lp-name,[data-theme="cream"] .lp-tag,[data-theme="cream"] .lp-quote-text,',
'[data-theme="rose"] .lp-name,[data-theme="rose"] .lp-tag,[data-theme="rose"] .lp-quote-text{font-family:"Nanum Myeongjo","Noto Serif KR",Georgia,serif;font-weight:700;letter-spacing:-.02em}',
'[data-theme="cream"] .lp-name,[data-theme="rose"] .lp-name{font-weight:800}',
'/* hero */',
'.lp-hero{padding:64px 0 40px;position:relative}',
'.lp-hero::after{content:"";position:absolute;left:24px;right:24px;bottom:0;height:1px;background:var(--line)}',
'.lp-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11.5px;font-weight:750;letter-spacing:.12em;color:var(--accent);text-transform:uppercase}',
'[data-theme="dark"] .lp-eyebrow{color:var(--accent);opacity:.85}',
'.lp-name{margin-top:16px;font-size:44px;line-height:var(--hero-lh);font-weight:800;letter-spacing:-.045em}',
'.lp-tag{white-space:pre-line;margin-top:14px;font-size:19px;line-height:1.6;color:var(--muted)}',
'.lp-hero-cta{display:flex;flex-wrap:wrap;gap:9px;margin-top:26px}',
'.lp-heroimg{margin-top:26px;border-radius:var(--radius);overflow:hidden;background:var(--soft);aspect-ratio:4/3}',
'.lp-heroimg img{width:100%;height:100%;object-fit:cover}',
'.lp-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:20px}',
'.lp-chip{font-size:12px;font-weight:650;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:5px 11px;background:var(--card)}',
'/* section */',
'.lp-sec{padding:38px 0;border-bottom:1px solid var(--line)}',
'.lp-sec:last-of-type{border-bottom:0}',
'.lp-kicker{font-size:11.5px;font-weight:750;letter-spacing:.12em;color:var(--accent);text-transform:uppercase}',
'.lp-h2{margin-top:9px;font-size:25px;font-weight:800;letter-spacing:-.035em;line-height:1.38}',
'.lp-body{margin-top:14px;font-size:15.5px;line-height:1.85;color:var(--muted);white-space:pre-line}',
'/* features */',
'.lp-feats{display:grid;gap:0;margin-top:22px;border-top:1px solid var(--line)}',
'.lp-feat{display:grid;grid-template-columns:28px 1fr;gap:12px;padding:16px 0;border-bottom:1px solid var(--line)}',
'.lp-feat-no{font-size:11.5px;font-weight:800;color:var(--accent);padding-top:3px;letter-spacing:.02em}',
'.lp-feat-t{font-size:15.5px;font-weight:750;letter-spacing:-.02em}',
'.lp-feat-d{margin-top:3px;font-size:14px;color:var(--muted);line-height:1.7}',
'/* menu */',
'.lp-menu{margin-top:20px}',
'.lp-menu-row{display:grid;grid-template-columns:1fr auto;gap:2px 16px;padding:15px 0;border-bottom:1px dashed var(--line);align-items:baseline}',
'.lp-menu-row:last-child{border-bottom:0}',
'.lp-menu-name{font-size:16px;font-weight:750;letter-spacing:-.02em}',
'.lp-menu-note{grid-column:1;font-size:12.5px;color:var(--muted);margin-top:1px}',
'.lp-menu-price{grid-row:1;grid-column:2;font-size:16px;font-weight:800;color:var(--accent);white-space:nowrap}',
'[data-theme="dark"] .lp-menu-price{color:var(--accent)}',
'.lp-menu-more{display:flex;align-items:center;gap:8px;margin-top:16px;padding:13px 16px;border-radius:14px;background:var(--soft);font-size:13.5px;font-weight:650;color:var(--muted)}',
'/* quote */',
'.lp-quote{margin-top:18px;padding:26px 24px;border-radius:var(--radius);background:var(--soft)}',
'.lp-quote-mark{font-size:30px;line-height:1;color:var(--accent);opacity:.55;font-family:Georgia,serif}',
'.lp-quote-text{margin-top:8px;font-size:18.5px;line-height:1.65;font-weight:600;letter-spacing:-.02em}',
'.lp-quote-from{margin-top:14px;font-size:12.5px;color:var(--muted);font-weight:600}',
'/* info */',
'.lp-info{margin-top:18px;display:grid;gap:2px}',
'.lp-info-row{display:grid;grid-template-columns:22px 1fr;gap:12px;padding:14px 0;border-bottom:1px solid var(--line);align-items:start}',
'.lp-info-row:last-child{border-bottom:0}',
'.lp-info-ic{color:var(--accent);padding-top:2px}',
'.lp-info-k{font-size:11.5px;font-weight:750;letter-spacing:.1em;color:var(--muted);text-transform:uppercase}',
'.lp-info-v{margin-top:2px;font-size:15px;font-weight:650;line-height:1.6}',
'.lp-info-n{margin-top:2px;font-size:12.8px;color:var(--muted)}',
'/* closing */',
'.lp-close{margin:34px 0 30px;padding:30px 24px;border-radius:var(--radius);background:var(--accent);color:var(--accent-ink)}',
'.lp-close-t{font-size:22px;font-weight:800;letter-spacing:-.03em;line-height:1.4}',
'.lp-close-d{margin-top:8px;font-size:13.5px;opacity:.82;line-height:1.65}',
'.lp-close .lp-btn{margin-top:18px;background:var(--accent-ink);color:var(--accent);border-color:transparent}',
'[data-theme="dark"] .lp-close{background:var(--soft);color:var(--ink);border:1px solid var(--line)}',
'[data-theme="dark"] .lp-close .lp-btn{background:var(--accent);color:var(--accent-ink)}',
'/* footer */',
'.lp-foot{padding:22px 0 10px;border-top:1px solid var(--line);color:var(--muted);font-size:12px;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}',
'.lp-foot b{color:var(--ink);font-weight:700}',
'.lp-foot .made{margin-left:auto;opacity:.72}',
'/* buttons */',
'.lp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:14px 22px;border-radius:999px;',
'  background:var(--accent);color:var(--accent-ink);font-size:15px;font-weight:750;letter-spacing:-.01em;border:1px solid transparent;',
'  transition:filter .16s,transform .12s;line-height:1.2}',
'.lp-btn:hover{filter:brightness(1.06)}',
'.lp-btn:active{transform:translateY(1px)}',
'.lp-btn--ghost{background:transparent;color:var(--ink);border-color:var(--line)}',
'[data-theme="dark"] .lp-btn--ghost{border-color:var(--line);color:var(--ink)}',
'/* fixed cta bar */',
'.lp-bar{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--card);border-top:1px solid var(--line);',
'  padding:10px 16px calc(10px + env(safe-area-inset-bottom));box-shadow:0 -8px 28px rgba(0,0,0,.07)}',
'.lp-bar-in{max-width:720px;margin:0 auto;display:flex;align-items:center;gap:10px}',
'.lp-bar-name{display:none;font-size:12.5px;font-weight:750;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.lp-bar .lp-btn{flex:1}',
'.lp-bar-tel{display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;flex:0 0 auto;',
'  border-radius:999px;border:1px solid var(--line);color:var(--ink)}',
'@media (min-width:760px){',
'  .lp-bar{left:50%;right:auto;transform:translateX(-50%);bottom:20px;width:min(560px,calc(100% - 40px));',
'    border:1px solid var(--line);border-radius:999px;padding:9px 10px;box-shadow:0 10px 34px rgba(0,0,0,.13)}',
'  .lp-bar-name{display:block;max-width:140px;padding-left:8px}',
'  .lp-bar .lp-btn{flex:0 0 auto;margin-left:auto;padding:12px 20px}',
'  .lp-bar-tel{width:42px;height:42px}',
'}',
'@media (max-width:520px){',
'  .lp-hero{padding:44px 0 30px}',
'  .lp-name{font-size:34px}',
'  .lp-tag{font-size:16.5px}',
'  .lp-h2{font-size:21.5px}',
'  .lp-sec{padding:30px 0}',
'  .lp-quote{padding:22px 18px}',
'  .lp-quote-text{font-size:16.5px}',
'  .lp-close{padding:24px 20px}',
'  .lp-btn{padding:13px 18px;font-size:14.5px}',
'}',
'@media (prefers-reduced-motion:reduce){*{transition:none!important}}'
    ].join('\n');
  }

  /* ── 본문 ───────────────────────────────────────────────── */
  function ctaLabel(p) { return p.cta.label || '문의하기'; }
  function ctaHref(p) { return href(p.cta.href, p.cta.kind); }

  function bodyHtml(raw) {
    var p = normalize(raw);
    var link = ctaHref(p);
    var tel = p.contact.phone ? href(p.contact.phone, 'phone') : '';
    var chips = [];
    if (p.eyebrow) chips.push(p.eyebrow.split('·')[0].trim());
    if (p.place.online_only) chips.push('온라인 운영');
    else if (p.place.address) chips.push(p.place.address.split('(')[0].trim());

    var h = ['<div class="lp" data-theme="' + p.theme + '">', '<div class="lp-wrap">'];

    /* hero */
    h.push('<header class="lp-hero">');
    if (p.eyebrow) h.push('<p class="lp-eyebrow">' + esc(p.eyebrow) + '</p>');
    h.push('<h1 class="lp-name">' + nl2br(p.name) + '</h1>');
    if (p.tagline) h.push('<p class="lp-tag">' + nl2br(p.tagline) + '</p>');
    if (p.hero_image) h.push('<figure class="lp-heroimg"><img src="' + esc(p.hero_image) + '" alt="' + esc(p.name) + ' 사진" loading="lazy" /></figure>');
    h.push('<div class="lp-hero-cta">' +
      '<a class="lp-btn" href="' + esc(link || '#info') + '">' + esc(ctaLabel(p)) + icon('arrow') + '</a>' +
      (tel && link !== tel ? '<a class="lp-btn lp-btn--ghost" href="' + esc(tel) + '">' + icon('phone') + '전화하기</a>' : '') +
      '</div>');
    if (chips.length) h.push('<div class="lp-chips">' + chips.map(function (c) { return '<span class="lp-chip">' + esc(c) + '</span>'; }).join('') + '</div>');
    h.push('</header>');

    /* story */
    if (p.story.body || p.story.title) {
      h.push('<section class="lp-sec"><p class="lp-kicker">About</p>' +
        '<h2 class="lp-h2">' + nl2br(p.story.title) + '</h2>' +
        (p.story.body ? '<p class="lp-body">' + nl2br(p.story.body) + '</p>' : '') + '</section>');
    }

    /* features */
    if (p.features.length) {
      h.push('<section class="lp-sec"><p class="lp-kicker">Why us</p><h2 class="lp-h2">' + esc(p.name) + particleGa(p.name) + ' 다른 점</h2><div class="lp-feats">' +
        p.features.map(function (f, i) {
          return '<div class="lp-feat"><span class="lp-feat-no">0' + (i + 1) + '</span><div>' +
            (f.t ? '<p class="lp-feat-t">' + nl2br(f.t) + '</p>' : '') +
            (f.d ? '<p class="lp-feat-d">' + nl2br(f.d) + '</p>' : '') + '</div></div>';
        }).join('') + '</div></section>');
    }

    /* menu */
    if (p.menu.length || p.menu_note) {
      h.push('<section class="lp-sec"><p class="lp-kicker">Menu</p><h2 class="lp-h2">대표 메뉴와 가격</h2><div class="lp-menu">' +
        p.menu.map(function (m) {
          return '<div class="lp-menu-row"><p class="lp-menu-name">' + nl2br(m.name) + '</p>' +
            '<p class="lp-menu-price">' + (m.price ? esc(m.price) : '문의') + '</p>' +
            (m.note ? '<p class="lp-menu-note">' + nl2br(m.note) + '</p>' : '') + '</div>';
        }).join('') + '</div>' +
        (p.menu_note ? '<div class="lp-menu-more">' + icon('clock') + '<span>' + esc(p.menu_note) + '</span></div>' : '') +
        '</section>');
    }

    /* quote */
    if (p.quote.text) {
      h.push('<section class="lp-sec"><p class="lp-kicker">Review</p><div class="lp-quote">' +
        '<p class="lp-quote-mark">“</p>' +
        '<p class="lp-quote-text">' + nl2br(p.quote.text) + '</p>' +
        (p.quote.from ? '<p class="lp-quote-from">— ' + esc(p.quote.from) + '</p>' : '') + '</div></section>');
    }

    /* info */
    h.push('<section class="lp-sec" id="info"><p class="lp-kicker">Info</p><h2 class="lp-h2">오시는 길과 시간</h2><div class="lp-info">');
    if (p.place.online_only) {
      h.push('<div class="lp-info-row"><span class="lp-info-ic">' + icon('pin') + '</span><div><p class="lp-info-k">영업 방식</p>' +
        '<p class="lp-info-v">온라인으로만 운영합니다</p><p class="lp-info-n">주문·문의는 아래 연락처로 주세요.</p></div></div>');
    } else if (p.place.address) {
      h.push('<div class="lp-info-row"><span class="lp-info-ic">' + icon('pin') + '</span><div><p class="lp-info-k">주소</p>' +
        '<p class="lp-info-v">' + nl2br(p.place.address) + '</p>' +
        (p.place.note ? '<p class="lp-info-n">' + nl2br(p.place.note) + '</p>' : '') + '</div></div>' +
        '<div class="lp-info-row"><span class="lp-info-ic">' + icon('arrow') + '</span><div><p class="lp-info-k">길 찾기</p>' +
        '<a class="lp-info-v" href="https://map.naver.com/p/search/' + encodeURIComponent(p.place.address) + '" target="_blank" rel="noopener">네이버 지도에서 보기 →</a></div></div>');
    }
    if (p.place.hours) {
      h.push('<div class="lp-info-row"><span class="lp-info-ic">' + icon('clock') + '</span><div><p class="lp-info-k">여는 시간</p>' +
        '<p class="lp-info-v">' + nl2br(p.place.hours) + '</p></div></div>');
    }
    if (p.contact.phone || p.contact.detail) {
      h.push('<div class="lp-info-row"><span class="lp-info-ic">' + icon('phone') + '</span><div><p class="lp-info-k">연락처</p>' +
        (p.contact.phone ? '<p class="lp-info-v"><a href="' + esc(tel) + '">' + esc(p.contact.phone) + '</a></p>' : '') +
        (p.contact.detail ? '<p class="lp-info-n">' + nl2br(p.contact.detail) + '</p>' : '') + '</div></div>');
    }
    h.push('</div></section>');

    /* closing */
    h.push('<section class="lp-close">' +
      '<p class="lp-close-t">' + esc(p.name) + '에<br>편하게 연락 주세요</p>' +
      '<p class="lp-close-d">' + esc(p.place.hours || (p.place.online_only ? '온라인으로 문의받고 있어요.' : '예약·문의 환영합니다.')) + '</p>' +
      '<a class="lp-btn" href="' + esc(link || (tel || '#info')) + '">' + esc(ctaLabel(p)) + icon('arrow') + '</a>' +
      '</section>');

    /* footer */
    h.push('<footer class="lp-foot"><b>' + esc(p.name) + '</b>' +
      (p.contact.phone ? '<span>' + esc(p.contact.phone) + '</span>' : '') +
      '<span class="made">made with 숏폼레시피 스튜디오</span></footer>');

    h.push('</div>'); /* wrap */

    /* fixed bar */
    h.push('<div class="lp-bar"><div class="lp-bar-in">' +
      '<span class="lp-bar-name">' + esc(p.name) + '</span>' +
      (tel ? '<a class="lp-bar-tel" href="' + esc(tel) + '" aria-label="전화하기">' + icon('phone') + '</a>' : '') +
      '<a class="lp-btn" href="' + esc(link || (tel || '#info')) + '">' + esc(ctaLabel(p)) + icon('arrow') + '</a>' +
      '</div></div>');

    h.push('</div>');
    return h.join('');
  }

  function metaTitle(raw) {
    var p = normalize(raw);
    var tag = S(p.tagline).replace(/\s*\n+\s*/g, ' ').trim();
    if (tag.length > 52) tag = tag.slice(0, 52) + '…';
    return p.name + (tag ? ' · ' + tag : '');
  }

  function docHtml(raw, opts) {
    opts = opts || {};
    var p = normalize(raw);
    var title = metaTitle(p);
    var desc = (p.tagline || p.story.body || p.name).replace(/\n+/g, ' ').slice(0, 150);
    var themeColor = { cream: '#FBF7F1', rose: '#FFF6F7', clean: '#F4F9FE', dark: '#0D0D11' }[p.theme];
    return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8" />\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n' +
      '<title>' + esc(title) + '</title>\n' +
      '<meta name="description" content="' + esc(desc) + '" />\n' +
      '<meta name="theme-color" content="' + themeColor + '" />\n' +
      '<meta property="og:title" content="' + esc(title) + '" />\n' +
      '<meta property="og:description" content="' + esc(desc) + '" />\n' +
      '<meta property="og:type" content="website" />\n' +
      (opts.noindex ? '<meta name="robots" content="noindex" />\n' : '') +
      '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />\n' +
      '<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css" />\n' +
      '<style>\n' + css() + '\n</style>\n</head>\n<body class="lp" style="background:' + themeColor + '">\n' +
      bodyHtml(p) + '\n</body>\n</html>';
  }

  /* ── 9단계 답변 → page_data 초안 ────────────────────────── */
  function pageDataFromBrief(brief) {
    var b = O(brief);
    var preset = CATEGORY_PRESETS[S(b.category).trim()] || null;
    var theme = themeOf(b.theme || (preset && preset.theme) || 'cream');
    var menu = A(b.menu).map(function (m) { m = O(m); return { name: S(m.name).trim(), price: S(m.price).trim() }; })
      .filter(function (m) { return m.name; });
    var ctaType = S(b.cta_type).trim() || '문의하기';
    var ctaValue = S(b.cta_value).trim();
    var kind = /^0\d/.test(ctaValue.replace(/-/g, '')) ? 'phone'
      : (S(b.cta_kind).trim() || (/kakao|pf\.kakao/.test(ctaValue) ? 'kakao' : (/^@/.test(ctaValue) ? 'link' : 'link')));
    return {
      version: 1,
      name: S(b.name).trim() || '우리 가게',
      eyebrow: [S(b.area).trim(), S(b.category).trim()].filter(Boolean).join(' · ') || S(b.category).trim(),
      tagline: S(b.tagline).trim(),
      theme: theme,
      hero_image: S(b.hero_image).trim(),
      story: {
        title: b.no_differentiator ? '우리 가게 이야기' : '우리가 이렇게 하는 이유',
        body: b.no_differentiator ? (S(b.tagline).trim() || '') : S(b.differentiator).trim()
      },
      features: (preset ? preset.features : []).slice(0, 3),
      menu: menu.slice(0, 4),
      menu_note: b.price_on_request ? '가격은 상담 후에 알려 드려요' : '',
      quote: b.no_quote ? { text: '', from: '' } : { text: S(b.quote).trim(), from: S(b.quote_from).trim() },
      cta: { label: ctaType, href: ctaValue, kind: kind },
      place: {
        address: b.online_only ? '' : S(b.place_address).trim(),
        hours: b.hours_note ? '' : S(b.hours).trim(),
        note: b.hours_note ? '시간은 문의로 안내해요' : '',
        online_only: !!b.online_only
      },
      contact: { phone: S(b.phone).trim(), detail: S(b.contact_detail).trim() }
    };
  }

  return {
    THEMES: THEMES,
    CATEGORY_PRESETS: CATEGORY_PRESETS,
    CTA_TYPES: CTA_TYPES,
    normalize: normalize,
    themeOf: themeOf,
    css: css,
    bodyHtml: bodyHtml,
    docHtml: docHtml,
    metaTitle: metaTitle,
    pageDataFromBrief: pageDataFromBrief,
    esc: esc,
    href: href
  };
})();
