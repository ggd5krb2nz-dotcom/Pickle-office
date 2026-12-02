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

  /* 테마 12종 — 색만 다른 게 아니라 layout(구성)과 글꼴까지 달라집니다.
     editorial(타임라인 명조) · review(감성 리뷰) · checklist(확인서) ·
     studio(매거진) · banner · architect · clinical · firm · tech ·
     botanical · still · agency */
  var THEMES = {
    cream:    { label: '크림 소나무',   note: '크림·소나무 · 필라테스·요가',      serif: true,  layout: 'editorial', bg: '#FBF7F1', swatch: ['#FBF7F1', '#22483C', '#23201B'] },
    rose:     { label: '버건디 살롱',   note: '버건디·로즈 · 네일·뷰티',          serif: true,  layout: 'review',    bg: '#FFF6F7', swatch: ['#3D1520', '#F2A7B6', '#FFF6F7'] },
    clean:    { label: '클린 네이비',   note: '화이트·네이비 · 청소·세탁·정비',    serif: false, layout: 'checklist', bg: '#FFFFFF', swatch: ['#FFFFFF', '#13294B', '#FFC93C'] },
    dark:     { label: '매거진 블랙',   note: '블랙·오렌지 · 사진관·스튜디오',     serif: false, layout: 'studio',    bg: '#0D0D11', swatch: ['#0D0D11', '#F4F1EA', '#FF5A1F'] },
    cafe:     { label: '웜 에스프레소', note: '브라운·크림 · 카페·베이커리',      serif: true,  layout: 'banner',    bg: '#FBF4EA', swatch: ['#6B4226', '#FBF4EA', '#C9A227'] },
    interior: { label: '스톤 그레이',   note: '그레이·차콜 · 인테리어·시공',      serif: false, layout: 'architect', bg: '#F3F2EF', swatch: ['#F3F2EF', '#2E332F', '#BFB9AC'] },
    clinic:   { label: '세이지 민트',   note: '민트·세이지 · 병원·의원',          serif: false, layout: 'clinical',  bg: '#F5F9F5', swatch: ['#F5F9F5', '#2F6B57', '#CFE3D6'] },
    lawyer:   { label: '네이비 & 골드', note: '네이비·골드 · 법률·전문직',        serif: true,  layout: 'firm',      bg: '#FAF8F2', swatch: ['#16203A', '#C9A44C', '#FAF8F2'] },
    exportcar:{ label: '테크 블루 다크', note: '다크·블루 · 자동차·수출·장비',     serif: false, layout: 'tech',      bg: '#070C15', swatch: ['#070C15', '#4C9BFF', '#E9EFFA'] },
    flower:   { label: '소프트 피치',   note: '피치·보타니컬 · 꽃집·플라워',      serif: true,  layout: 'botanical', bg: '#FFF7F2', swatch: ['#FFF7F2', '#C06A5F', '#7E9070'] },
    stay:     { label: '내추럴 샌드',   note: '샌드·우드 · 펜션·숙소',            serif: true,  layout: 'still',     bg: '#F7F2E7', swatch: ['#F7F2E7', '#7C6547', '#2B2419'] },
    academy:  { label: '바이올렛 에이전시', note: '바이올렛·그라데이션 · 교육·클래스', serif: false, layout: 'agency', bg: '#F5F3FF', swatch: ['#6C5CE7', '#F5F3FF', '#191233'] }
  };

  /* 테마별 글꼴 — 같은 템플릿에 색만 바꾼 느낌이 나지 않도록
     제목체와 본문체를 테마마다 다르게 씁니다(구글 폰트).
     gf: 그 테마에서만 불러오는 구글 폰트(불필요한 폰트는 내려받지 않음) */
  var PRETENDARD = '"Pretendard","Pretendard Variable",-apple-system,"Apple SD Gothic Neo",sans-serif';
  var FONTS = {
    /* 업종 감성에 맞춘 조합.
       뷰티·웰니스·플라워·스테이·카페는 명조(Noto Serif KR · Gowun Batang),
       세탁·병원·법률·세무·인테리어·중고차는 단정한 고딕(Pretendard · IBM Plex Sans KR),
       스튜디오·에이전시는 영문 산세리프(Archivo · Montserrat) + Pretendard. */
    cream:    { title: '"Noto Serif KR","Gowun Batang",serif', body: PRETENDARD, gf: 'Noto+Serif+KR:wght@500;600;700' },
    rose:     { title: '"Gowun Batang","Noto Serif KR",serif', body: PRETENDARD, gf: 'Gowun+Batang:wght@400;700' },
    clean:    { title: '"Pretendard","IBM Plex Sans KR",sans-serif', body: '"IBM Plex Sans KR","Pretendard",sans-serif', gf: 'IBM+Plex+Sans+KR:wght@400;500;600' },
    dark:     { title: '"Archivo","Montserrat","Pretendard",sans-serif', body: PRETENDARD, gf: 'Archivo:wght@600;700;800' },
    cafe:     { title: '"Gowun Batang","Noto Serif KR",serif', body: PRETENDARD, gf: 'Gowun+Batang:wght@400;700' },
    interior: { title: '"Pretendard","IBM Plex Sans KR",sans-serif', body: '"IBM Plex Sans KR","Pretendard",sans-serif', gf: 'IBM+Plex+Sans+KR:wght@400;500;600' },
    clinic:   { title: '"Pretendard","IBM Plex Sans KR",sans-serif', body: '"IBM Plex Sans KR","Pretendard",sans-serif', gf: 'IBM+Plex+Sans+KR:wght@400;500;600' },
    lawyer:   { title: '"IBM Plex Sans KR","Pretendard",sans-serif', body: '"IBM Plex Sans KR","Pretendard",sans-serif', gf: 'IBM+Plex+Sans+KR:wght@500;600;700' },
    exportcar:{ title: '"IBM Plex Sans KR","Pretendard",sans-serif', body: '"IBM Plex Sans KR","Pretendard",sans-serif', gf: 'IBM+Plex+Sans+KR:wght@500;600;700' },
    flower:   { title: '"Gowun Batang","Noto Serif KR",serif', body: PRETENDARD, gf: 'Gowun+Batang:wght@400;700' },
    stay:     { title: '"Gowun Batang","Noto Serif KR",serif', body: PRETENDARD, gf: 'Gowun+Batang:wght@400;700&family=Noto+Serif+KR:wght@400;600' },
    academy:  { title: '"Montserrat","Pretendard",sans-serif', body: PRETENDARD, gf: 'Montserrat:wght@600;700;800' }
  };

  function fontOf(name) { return FONTS[themeOf(name)] || FONTS.cream; }
  /* 이 페이지에서 실제로 쓰는 폰트만 내려받도록 링크를 만듭니다. */
  function fontHref(name) {
    var f = fontOf(name);
    return 'https://fonts.googleapis.com/css2?family=' + f.gf + '&display=swap';
  }

  /* 테마별 모서리(버튼) — 각도만 봐도 사이트가 달라 보이게 */
  var BTN_R = {
    cream: 2, rose: 999, clean: 3, dark: 0, cafe: 12, interior: 2,
    clinic: 18, lawyer: 3, exportcar: 8, flower: 999, stay: 2, academy: 999
  };

  /* 테마마다 다른 글꼴·모서리를 CSS 변수로 마지막에 붙입니다
     (앞쪽 테마별 규칙보다 우선하도록 맨 뒤에 둔다) */
  function themeTokens() {
    var out = [];
    Object.keys(FONTS).forEach(function (k) {
      var f = FONTS[k];
      out.push('.lp[data-theme="' + k + '"]{--font-title:' + f.title + ';--font-body:' + f.body + ';--btn-r:' + (BTN_R[k] == null ? 999 : BTN_R[k]) + 'px}');
    });
    out.push('.lp[data-theme] .lp-name,.lp[data-theme] .lp-h2,.lp[data-theme] .lp-quote-text,.lp[data-theme] .lp-close-t,.lp[data-theme] .lp-stat b{font-family:var(--font-title)}');
    out.push('.lp[data-theme] .lp-btn{border-radius:var(--btn-r)}');
    out.push('.lp[data-theme] .lp-bar .lp-btn{border-radius:var(--btn-r)}');
    return out;
  }

  /* 업종별 기본 예시 사진 — 사용자가 사진을 올리지 않았을 때만 쓰고,
     화면에는 항상 '예시 사진'이라고 표시합니다. (스톡으로 실제 사례를 대체하지 않음)
     public/assets/lp/{theme}.jpg · 12종은 테마 이름과 같습니다. */
  var EXAMPLE_PHOTOS = {
    cream: 'pilates',
    rose: 'nail',
    clean: 'laundry',
    dark: 'frame09',
    cafe: 'cafe',
    interior: 'interior',
    clinic: 'clinic',
    lawyer: 'lawyer',
    exportcar: 'exportcar',
    flower: 'flower',
    stay: 'stay',
    academy: 'academy'
  };

  /* 중고차 사례 4컷 — 전면 전신 / 측면·후면 / 계기판 / 엔진룸·손상 부위 */
  var CAR_SLOTS = [
    { k: 'front',  label: '전면 전신',      pos: '50% 50%' },
    { k: 'side',   label: '측면·후면',      pos: '18% 62%' },
    { k: 'dash',   label: '계기판',         pos: '50% 82%' },
    { k: 'engine', label: '엔진룸·손상 부위', pos: '78% 30%' }
  ];
  var CAR_POS = { front: '50% 50%', side: '18% 62%', dash: '50% 82%', engine: '78% 30%' };

  /* 랜딩 레퍼런스 업종 분류 — 시안 화면의 카테고리 필터 */
  var LP_CATS = [
    { k: 'all',         label: '전체',            note: '업종 전체' },
    { k: 'trust',       label: '신뢰·상담형',      note: '변호사·세무사·노무사' },
    { k: 'premium',     label: '프리미엄 의료형',   note: '피부과·성형외과·의원' },
    { k: 'beforeafter', label: '전후·사례형',      note: '인테리어·시공' },
    { k: 'evidence',    label: '사례·증거형',      note: '중고차·수출' },
    { k: 'beauty',      label: '뷰티·웰니스형',    note: '네일·필라테스' },
    { k: 'life',        label: '일상·체험형',      note: '카페·꽃집·펜션·교육' }
  ];

  /* assets/lp/ 에 실제로 있는 사진 이름만 허용합니다. */
  var PHOTO_KEYS = { pilates: 1, nail: 1, laundry: 1, frame09: 1, cafe: 1, interior: 1, clinic: 1, lawyer: 1, exportcar: 1, flower: 1, stay: 1, academy: 1 };

  function assetUrl(theme, opts, key) {
    var k = (key && PHOTO_KEYS[key]) ? key : (EXAMPLE_PHOTOS[theme] || EXAMPLE_PHOTOS.cream);
    var p = 'assets/lp/' + k + '.jpg';
    if (opts && opts.baseUrl) {
      try { return new URL(p, opts.baseUrl).href; } catch (e) {}
    }
    return p;
  }

  /* 업종 태그 → 기본 톤 + 기본 강점 3개 (질문 2에서 업종을 고르면 자동 적용) */
  var CATEGORY_PRESETS = {
    '식당·카페': { theme: 'cafe', features: [
      { t: '매일 아침 재료 손질', d: '그날 쓸 재료만 그날 준비합니다.' },
      { t: '단골이 고르는 메뉴', d: '처음 오셔도 실패 없는 메뉴부터 알려 드려요.' },
      { t: '예약·단체 가능', d: '인원과 시간을 미리 알려 주시면 자리를 잡아 둡니다.' }
    ] },
    '뷰티·네일': { theme: 'rose', features: [
      { t: '1:1 예약제', d: '시간이 겹치지 않게 한 분씩만 받습니다.' },
      { t: '상담 먼저', d: '원하는 느낌을 사진으로 보여 주시면 같이 잡아 드려요.' },
      { t: '오래 가는 시술', d: '다음 달까지 버티는 걸 기준으로 합니다.' }
    ] },
    '병원·의원': { theme: 'clinic', features: [
      { t: '충분한 진료 시간', d: '궁금한 것을 다 물어보실 수 있게 시간을 잡습니다.' },
      { t: '설명부터', d: '치료보다 왜 그런지 이해하는 게 먼저라고 생각합니다.' },
      { t: '예약제 운영', d: '기다리는 시간을 줄였습니다.' }
    ] },
    '쇼핑몰·제품': { theme: 'cream', features: [
      { t: '직접 고른 상품만', d: '팔아야 해서 넣은 물건은 없습니다.' },
      { t: '꼼꼼한 포장', d: '받았을 때 기분 좋은 포장으로 보냅니다.' },
      { t: '교환·환불 안내', d: '기준을 미리 분명하게 알려 드립니다.' }
    ] },
    '교육·클래스': { theme: 'academy', features: [
      { t: '소수 정원', d: '한 명씩 손 봐 드릴 수 있는 인원만 받습니다.' },
      { t: '따라 할 수 있게', d: '설명보다 직접 해 보는 시간을 더 잡습니다.' },
      { t: '수업 후 피드백', d: '끝나고 무엇을 고치면 되는지 알려 드려요.' }
    ] },
    '전문직·상담': { theme: 'lawyer', features: [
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
    '펜션·숙소': { theme: 'stay', features: [
      { t: '한 팀만', d: '다른 손님과 마주치지 않는 독채입니다.' },
      { t: '직접 관리', d: '청소와 정리는 주인이 직접 합니다.' },
      { t: '조용한 자리', d: '번화가에서 떨어져 있어 밤이 조용합니다.' }
    ] },
    '꽃집·플라워': { theme: 'flower', features: [
      { t: '당일 준비', d: '오전 주문은 오후에 받으실 수 있어요.' },
      { t: '꽃 상태 확인', d: '보내기 전에 사진으로 먼저 보여 드립니다.' },
      { t: '예산 맞춤', d: '금액 말씀해 주시면 그 안에서 제일 낫게 짭니다.' }
    ] },
    '인테리어·시공': { theme: 'interior', features: [
      { t: '추가금 없는 견적', d: '처음 드린 견적에서 금액이 바뀌지 않습니다.' },
      { t: '직영 팀', d: '중간에 다른 업체로 넘기지 않습니다.' },
      { t: '일정 공유', d: '매일 어디까지 했는지 사진으로 알려 드려요.' }
    ] },
    '자동차·정비': { theme: 'dark', features: [
      { t: '교체 전 확인', d: '무엇이 왜 필요한지 보여 드리고 진행합니다.' },
      { t: '순정·호환 선택', d: '둘 다 견적 내어 고르시게 합니다.' },
      { t: '작업 사진', d: '들어낸 부품과 작업 전후를 남겨 드립니다.' }
    ] },
    '자동차·중고차': { theme: 'exportcar', features: [
      { t: '실물 4컷 공개', d: '전면·측면·계기판·엔진룸을 찍은 그대로 올립니다.' },
      { t: '가격 이유 설명', d: '왜 이 가격인지 이력과 함께 알려 드립니다.' },
      { t: '말소·이전 서류 대행', d: '서류를 한 창구에서 처리합니다.' }
    ] },
    '자동차·수출': { theme: 'exportcar', features: [
      { t: '서류 일괄 대행', d: '말소·수출신고·통관을 한 창구에서 처리합니다.' },
      { t: '단계별 알림', d: '어디까지 진행됐는지 사진과 서류로 알려 드립니다.' },
      { t: '일정 맞춘 선적', d: '항구와 선사 일정을 비교해 잡아 드립니다.' }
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

  /* 업종별 '메뉴' 섹션 제목 */
  var MENU_TITLES = {
    '식당·카페': '대표 메뉴와 가격',
    '뷰티·네일': '시술 메뉴',
    '병원·의원': '진료 항목',
    '쇼핑몰·제품': '상품과 가격',
    '교육·클래스': '과정과 수강료',
    '전문직·상담': '상담·수임 항목',
    '운동·스튜디오': '수업 안내',
    '영상·숏폼 제작': '작업 항목과 가격',
    '펜션·숙소': '요금 안내',
    '꽃집·플라워': '꽃다발·꽃바구니',
    '인테리어·시공': '시공 항목과 기준 금액',
    '자동차·정비': '정비 항목',
    '자동차·중고차': '매물과 가격',
    '자동차·수출': '대행 항목과 금액',
    '청소·이사·생활': '서비스 요금',
    '반려동물': '이용 요금',
    '사진관·웨딩': '촬영 상품',
    '여행·체험': '체험 프로그램'
  };

  function S(v) { return v == null ? '' : String(v); }
  function esc(v) {
    return S(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nl2br(v) { return esc(v).replace(/\n/g, '<br>'); }
  function A(v) { return Array.isArray(v) ? v.filter(function (x) { return x != null && x !== ''; }) : []; }
  function O(v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function themeOf(name) { return THEMES[name] ? name : 'cream'; }
  function layoutOf(name) { var t = THEMES[themeOf(name)]; return (t && t.layout) || 'editorial'; }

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
      example_photo: S(d.example_photo).trim(),
      trust_image: S(d.trust_image).trim(),
      trust_caption: S(d.trust_caption).trim(),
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
      process_title: S(O(d.process).title).trim() || S(d.process_title).trim() || '진행 절차',
      process_note: S(O(d.process).note).trim() || S(d.process_note).trim(),
      process_steps: A(d.process_steps || O(d.process).steps).map(function (st) {
        st = O(st);
        return { t: S(st.t || st.title).trim(), d: S(st.d || st.text).trim(), image: S(st.image).trim() };
      }).filter(function (st) { return st.t || st.d || st.image; }).slice(0, 6),
      car_cases: A(d.car_cases).map(function (c) {
        c = O(c);
        var src = O(c.shots);
        var shots = {};
        CAR_SLOTS.forEach(function (slot) { shots[slot.k] = S(src[slot.k]).trim(); });
        if (Array.isArray(c.shots)) {
          c.shots.forEach(function (u, i) { if (CAR_SLOTS[i] && S(u).trim()) shots[CAR_SLOTS[i].k] = S(u).trim(); });
        }
        return { title: S(c.title).trim(), price: S(c.price).trim(), note: S(c.note).trim(), shots: shots };
      }).filter(function (c) {
        return c.title || c.price || CAR_SLOTS.some(function (slot) { return c.shots[slot.k]; });
      }).slice(0, 3),
      menu_title: S(d.menu_title).trim() || '대표 메뉴와 가격',
      quote: { text: S(O(d.quote).text).trim(), from: S(O(d.quote).from).trim() },
      stats: A(d.stats).map(function (s) {
        s = O(s);
        return { v: S(s.v || s.value).trim(), k: S(s.k || s.label).trim() };
      }).filter(function (s) { return s.v || s.k; }).slice(0, 4),
      /* 선택 항목 — 매거진형의 컬러 스와치, 전문직형의 신뢰 배지 */
      palette: A(d.palette).map(function (c) {
        if (typeof c === 'string') return { c: S(c).trim(), n: '' };
        c = O(c);
        return { c: S(c.c || c.color).trim(), n: S(c.n || c.name).trim() };
      }).filter(function (c) { return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c.c); }).slice(0, 8),
      badges: A(d.badges).map(function (b) { return S(b && typeof b === 'object' ? (b.n || b.label) : b).trim(); }).filter(Boolean).slice(0, 4),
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
'[data-theme="cafe"]{--bg:#FBF4EA;--card:#FFFDF8;--ink:#2A1C13;--muted:#7C6653;--accent:#6B4226;--accent-ink:#FFF6E9;--line:#EADCC9;--soft:#F4E8D6;--radius:18px}',
'[data-theme="interior"]{--bg:#F3F2EF;--card:#FCFBF9;--ink:#1E211F;--muted:#6B6C66;--accent:#2E332F;--accent-ink:#F6F4EE;--line:#D9D6CE;--soft:#E9E7E0;--radius:6px}',
'[data-theme="clinic"]{--bg:#F5F9F5;--card:#FFFFFF;--ink:#17241D;--muted:#5D6E64;--accent:#2F6B57;--accent-ink:#FFFFFF;--line:#DCE8DF;--soft:#EAF3EC;--radius:22px}',
'[data-theme="lawyer"]{--bg:#FAF8F2;--card:#FFFFFF;--ink:#141B2E;--muted:#575D6D;--accent:#1B2540;--accent-ink:#F6EFDD;--line:#E4DCC8;--soft:#F1EBDC;--radius:8px;--gold:#A8842F}',
'[data-theme="exportcar"]{--bg:#070C15;--card:#0F1826;--ink:#E9EFFA;--muted:#93A3BB;--accent:#4C9BFF;--accent-ink:#05101F;--line:#1C2942;--soft:#0E1828;--radius:12px}',
'[data-theme="flower"]{--bg:#FFF7F2;--card:#FFFFFF;--ink:#33241F;--muted:#8B6D64;--accent:#C06A5F;--accent-ink:#FFFFFF;--line:#F3E0D8;--soft:#FCEDE6;--radius:26px}',
'[data-theme="stay"]{--bg:#F7F2E7;--card:#FFFDF7;--ink:#2B2419;--muted:#77695A;--accent:#7C6547;--accent-ink:#FFFDF6;--line:#E7DDCA;--soft:#F0E8D9;--radius:4px}',
'[data-theme="academy"]{--bg:#F5F3FF;--card:#FFFFFF;--ink:#191233;--muted:#655C84;--accent:#6C5CE7;--accent-ink:#FFFFFF;--line:#E5DFFB;--soft:#EEEAFE;--radius:22px}',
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
'.lp-heroimg{margin-top:26px;border-radius:var(--radius);overflow:hidden;background:var(--soft);aspect-ratio:4/3;position:relative}',
'.lp-heroimg img{width:100%;height:100%;object-fit:cover}',
'.lp-photo-tag{position:absolute;left:10px;bottom:10px;padding:5px 10px;border-radius:999px;background:rgba(20,18,30,.62);color:#fff;font-size:10.5px;font-weight:700;letter-spacing:.02em;backdrop-filter:blur(3px)}',
'.lp-trust{margin:30px 0 8px;border-radius:var(--radius);overflow:hidden;background:var(--soft);position:relative}',
'.lp-trust img{width:100%;max-height:320px;object-fit:cover}',
'.lp-trust figcaption{padding:10px 14px;font-size:12px;color:var(--muted);background:var(--card)}',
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
'/* ── 확장 테마 8종의 구성 차이 ────────────────────────── */',
'[data-theme="cafe"] .lp-name,[data-theme="cafe"] .lp-h2,[data-theme="cafe"] .lp-quote-text,',
'[data-theme="stay"] .lp-name,[data-theme="stay"] .lp-h2,[data-theme="stay"] .lp-quote-text,',
'[data-theme="lawyer"] .lp-name,[data-theme="lawyer"] .lp-h2,[data-theme="lawyer"] .lp-quote-text,',
'[data-theme="flower"] .lp-name,[data-theme="flower"] .lp-h2,[data-theme="flower"] .lp-quote-text{font-family:"Nanum Myeongjo","Noto Serif KR",Georgia,serif;font-weight:700;letter-spacing:-.015em}',
'/* 숫자 밴드 */',
'.lp-stats{display:grid;grid-template-columns:repeat(3,1fr);margin-top:24px;border-top:1px solid var(--line)}',
'.lp-stat{padding:14px 12px 0;border-left:1px solid var(--line);min-width:0}',
'.lp-stat:first-child{border-left:0;padding-left:0}',
'.lp-stat b{display:block;font-size:21px;font-weight:800;letter-spacing:-.03em;line-height:1.25;word-break:keep-all}',
'.lp-stat span{display:block;margin-top:2px;font-size:11.5px;color:var(--muted);line-height:1.45}',
'/* banner — cafe */',
'.lp--banner .lp-hero{background:var(--accent);color:var(--accent-ink);margin:0 -24px;padding:52px 24px 34px;border-radius:0 0 30px 30px}',
'.lp--banner .lp-hero::after{display:none}',
'.lp--banner .lp-eyebrow{color:rgba(255,246,233,.72);letter-spacing:.18em;font-size:10.5px}',
'.lp--banner .lp-name{font-size:46px;color:var(--accent-ink)}',
'.lp--banner .lp-tag{color:rgba(255,246,233,.86)}',
'.lp--banner .lp-hero .lp-btn{background:var(--accent-ink);color:var(--accent)}',
'.lp--banner .lp-hero .lp-btn--ghost{background:transparent;color:var(--accent-ink);border-color:rgba(255,246,233,.4)}',
'.lp--banner .lp-chip{background:rgba(255,246,233,.14);border-color:rgba(255,246,233,.28);color:#FFF6E9}',
'.lp--banner .lp-stat{border-color:rgba(255,246,233,.25)}',
'.lp--banner .lp-stat span{color:rgba(255,246,233,.72)}',
'.lp--banner .lp-kicker{letter-spacing:.22em}',
'.lp--banner .lp-menu-row{border-bottom:1px dotted var(--line)}',
'.lp--banner .lp-feat-no{width:22px;height:22px;border:1px solid var(--line);border-radius:999px;display:grid;place-items:center;padding:0;font-size:10px}',
'.lp--banner .lp-quote{background:var(--accent);color:var(--accent-ink);border-radius:20px}',
'.lp--banner .lp-quote-mark{color:var(--accent-ink);opacity:.5}',
'.lp--banner .lp-quote-from{color:rgba(255,246,233,.72)}',
'/* architect — interior */',
'.lp--architect .lp-hero{padding:58px 0 26px}',
'.lp--architect .lp-eyebrow{color:var(--muted);letter-spacing:.3em;font-size:10px}',
'.lp--architect .lp-name{font-size:42px;letter-spacing:-.05em;line-height:1.1}',
'.lp--architect .lp-tag{font-size:17px;color:var(--ink);margin-top:16px}',
'.lp--architect .lp-sec{padding:28px 0}',
'.lp--architect .lp-kicker{display:flex;align-items:center;gap:12px;color:var(--muted);font-size:10px;letter-spacing:.26em}',
'.lp--architect .lp-kicker::after{content:"";flex:1;height:1px;background:var(--line)}',
'.lp--architect .lp-h2{font-size:23px;margin-top:10px}',
'.lp--architect .lp-feats{grid-template-columns:1fr 1fr;border-top:1px solid var(--ink);margin-top:18px}',
'.lp--architect .lp-feat{grid-template-columns:1fr;gap:0;padding:18px 14px 18px 0;border-bottom:1px solid var(--line)}',
'.lp--architect .lp-feat:nth-child(2n){padding-left:16px;border-left:1px solid var(--line)}',
'.lp--architect .lp-feat:last-child:nth-child(odd){grid-column:1/-1;border-left:0;padding-left:0}',
'.lp--architect .lp-feat-no{font-size:10px;letter-spacing:.2em;color:var(--muted);padding:0 0 8px}',
'.lp--architect .lp-menu{display:grid;grid-template-columns:1fr 1fr;gap:0 24px;border-top:1px solid var(--ink);margin-top:16px}',
'.lp--architect .lp-menu-row{grid-template-columns:1fr;gap:1px;padding:13px 0}',
'.lp--architect .lp-menu-price{grid-row:auto;grid-column:1;font-size:15px;color:var(--ink);font-weight:800}',
'.lp--architect .lp-quote{background:transparent;border-radius:0;border-left:2px solid var(--ink);padding:4px 0 4px 18px}',
'.lp--architect .lp-btn{border-radius:2px}',
'.lp--architect .lp-chip{border-radius:2px}',
'.lp--architect .lp-close{border-radius:4px;background:var(--ink);color:var(--bg)}',
'.lp--architect .lp-close .lp-btn{background:var(--bg);color:var(--ink)}',
'/* clinical — clinic */',
'.lp--clinical .lp-hero{text-align:center;padding:54px 0 32px}',
'.lp--clinical .lp-hero-cta,.lp--clinical .lp-chips{justify-content:center}',
'.lp--clinical .lp-name{font-size:40px}',
'.lp--clinical .lp-sec{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:24px 20px;margin-top:14px;box-shadow:0 8px 22px rgba(31,74,58,.05)}',
'.lp--clinical .lp-feats{border-top:0;gap:8px;margin-top:18px}',
'.lp--clinical .lp-feat{grid-template-columns:26px 1fr;border:1px solid var(--line);border-radius:14px;padding:13px 15px;background:var(--soft)}',
'.lp--clinical .lp-chip{background:var(--soft);border-color:transparent;color:var(--accent)}',
'.lp--clinical .lp-quote{border-radius:18px;background:var(--soft)}',
'.lp--clinical .lp-close{border-radius:22px}',
'.lp--clinical .lp-btn{border-radius:999px}',
'/* firm — lawyer */',
'.lp--firm .lp-hero{background:#16203A;color:#F6EFDD;margin:0 -24px;padding:56px 24px 38px}',
'.lp--firm .lp-hero::after{left:24px;right:24px;background:rgba(201,164,76,.55)}',
'.lp--firm .lp-eyebrow{color:#C9A44C;letter-spacing:.26em;font-size:10.5px}',
'.lp--firm .lp-name{font-size:40px;color:#F6EFDD}',
'.lp--firm .lp-tag{color:rgba(246,239,221,.8)}',
'.lp--firm .lp-hero .lp-btn{background:#C9A44C;color:#16203A}',
'.lp--firm .lp-hero .lp-btn--ghost{background:transparent;color:#F6EFDD;border-color:rgba(201,164,76,.5)}',
'.lp--firm .lp-chip{background:transparent;border-color:rgba(201,164,76,.35);color:#E7DCC2}',
'.lp--firm .lp-stat{border-color:rgba(201,164,76,.28)}',
'.lp--firm .lp-stat span{color:rgba(246,239,221,.7)}',
'.lp--firm .lp-kicker{color:var(--gold);letter-spacing:.2em}',
'.lp--firm .lp-feats{border-top:1px solid var(--gold)}',
'.lp--firm .lp-feat-no{color:var(--gold)}',
'.lp--firm .lp-quote{background:#FFFDF7;border:1px solid var(--line);border-left:3px solid var(--gold);border-radius:4px}',
'.lp--firm .lp-btn{border-radius:4px}',
'.lp--firm .lp-close{background:#16203A;color:#F6EFDD;border-radius:6px}',
'.lp--firm .lp-close .lp-btn{background:#C9A44C;color:#16203A}',
'/* tech — exportcar */',
'.lp.lp--tech{background-image:linear-gradient(rgba(76,155,255,.055) 1px,transparent 1px),linear-gradient(90deg,rgba(76,155,255,.055) 1px,transparent 1px);background-size:46px 46px}',
'.lp--tech .lp-hero{padding:50px 0 32px}',
'.lp--tech .lp-eyebrow{color:var(--accent);letter-spacing:.24em;font-size:10.5px}',
'.lp--tech .lp-name{font-size:44px;letter-spacing:-.05em;line-height:1.08}',
'.lp--tech .lp-tag{color:var(--muted);font-size:18px}',
'.lp--tech .lp-btn{border-radius:8px;font-weight:800}',
'.lp--tech .lp-chip{border-radius:6px;background:rgba(76,155,255,.1);border-color:rgba(76,155,255,.3);color:#BFD8FF}',
'.lp--tech .lp-kicker{letter-spacing:.2em}',
'.lp--tech .lp-feats{border-top:1px solid var(--line)}',
'.lp--tech .lp-feat{grid-template-columns:34px 1fr;border-bottom:1px solid var(--line)}',
'.lp--tech .lp-feat-no{color:var(--accent);font-family:ui-monospace,SFMono-Regular,Menlo,monospace}',
'.lp--tech .lp-menu-row{border-bottom:1px solid var(--line)}',
'.lp--tech .lp-menu-price{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:-.02em}',
'.lp--tech .lp-stats{border:1px solid var(--line);border-radius:10px;background:rgba(76,155,255,.05);padding:0 14px}',
'.lp--tech .lp-stat{border-color:var(--line);padding:14px 12px}',
'.lp--tech .lp-stat:first-child{padding-left:0}',
'.lp--tech .lp-stat b{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--accent)}',
'.lp--tech .lp-quote{background:rgba(76,155,255,.07);border:1px solid rgba(76,155,255,.18);border-radius:10px}',
'.lp--tech .lp-close{background:linear-gradient(135deg,#0F1E36,#12325A);border:1px solid rgba(76,155,255,.35);color:#EAF2FF;border-radius:10px}',
'/* botanical — flower */',
'.lp--botanical .lp-hero{text-align:center;padding:56px 0 26px;background:radial-gradient(72% 92% at 50% 0%,#FCE7DF 0%,rgba(252,231,223,0) 72%)}',
'.lp--botanical .lp-hero-cta,.lp--botanical .lp-chips{justify-content:center}',
'.lp--botanical .lp-name{font-size:43px}',
'.lp--botanical .lp-feats{border-top:0;gap:8px;margin-top:18px}',
'.lp--botanical .lp-feat{grid-template-columns:26px 1fr;background:var(--soft);border:0;border-radius:18px;padding:15px 16px}',
'.lp--botanical .lp-feat-no{color:#B98A7F;padding-top:3px;font-size:10px}',
'.lp--botanical .lp-menu-row{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 15px;margin-bottom:7px}',
'.lp--botanical .lp-menu-row:last-child{border-bottom:1px solid var(--line)}',
'.lp--botanical .lp-menu{margin-top:16px}',
'.lp--botanical .lp-quote{border-radius:24px}',
'.lp--botanical .lp-btn{border-radius:999px}',
'.lp--botanical .lp-close{border-radius:26px}',
'/* still — stay */',
'.lp--still .lp-hero{padding:72px 0 40px;text-align:center}',
'.lp--still .lp-hero-cta,.lp--still .lp-chips{justify-content:center}',
'.lp--still .lp-eyebrow{letter-spacing:.36em;font-size:10px}',
'.lp--still .lp-name{font-size:38px;letter-spacing:.01em}',
'.lp--still .lp-tag{font-size:17px}',
'.lp--still .lp-sec{padding:42px 0}',
'.lp--still .lp-kicker{letter-spacing:.3em;font-size:10px}',
'.lp--still .lp-feats{grid-template-columns:repeat(3,1fr);border-top:1px solid var(--line);border-bottom:1px solid var(--line);gap:0;margin-top:22px}',
'.lp--still .lp-feat{grid-template-columns:1fr;border:0;border-left:1px solid var(--line);padding:20px 12px;text-align:center}',
'.lp--still .lp-feat:first-child{border-left:0}',
'.lp--still .lp-feat-no{font-size:10px;letter-spacing:.2em;color:var(--accent);padding:0 0 7px}',
'.lp--still .lp-menu-row{padding:16px 0}',
'.lp--still .lp-quote{background:transparent;border-radius:0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:26px 0}',
'.lp--still .lp-quote-mark{display:none}',
'.lp--still .lp-quote-text{font-weight:700}',
'.lp--still .lp-btn{border-radius:2px;letter-spacing:.04em}',
'.lp--still .lp-close{background:transparent;border:1px solid var(--ink);color:var(--ink);border-radius:2px;text-align:center}',
'.lp--still .lp-close .lp-btn{background:var(--ink);color:var(--bg)}',
'.lp--still .lp-stats{justify-items:center;text-align:center}',
'/* agency — academy */',
'.lp--agency .lp-hero{background:linear-gradient(135deg,#6C5CE7 0%,#8676F4 55%,#A98CFF 100%);color:#fff;margin:20px -24px 0;padding:44px 24px 34px;border-radius:26px}',
'.lp--agency .lp-hero::after{display:none}',
'.lp--agency .lp-eyebrow{color:rgba(255,255,255,.82)}',
'.lp--agency .lp-name{color:#fff;font-size:42px}',
'.lp--agency .lp-tag{color:rgba(255,255,255,.9)}',
'.lp--agency .lp-hero .lp-btn{background:#fff;color:#5B4BD6}',
'.lp--agency .lp-hero .lp-btn--ghost{background:rgba(255,255,255,.14);color:#fff;border-color:rgba(255,255,255,.35)}',
'.lp--agency .lp-chip{background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.3);color:#fff}',
'.lp--agency .lp-stat{border-color:rgba(255,255,255,.28)}',
'.lp--agency .lp-stat span{color:rgba(255,255,255,.78)}',
'.lp--agency .lp-feats{border-top:0;gap:9px;margin-top:18px}',
'.lp--agency .lp-feat{grid-template-columns:30px 1fr;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:15px 16px;box-shadow:0 6px 18px rgba(108,92,231,.07)}',
'.lp--agency .lp-menu-row{border-bottom:1px solid var(--line)}',
'.lp--agency .lp-menu-price{font-size:17px}',
'.lp--agency .lp-quote{background:var(--soft);border-radius:20px}',
'.lp--agency .lp-btn{border-radius:999px}',
'.lp--agency .lp-close{background:linear-gradient(135deg,#6C5CE7,#9B7BFF);border-radius:24px}',
'@media (max-width:520px){',
'  .lp--still .lp-feats,.lp--still .lp-stats{grid-template-columns:1fr}',
'  .lp--still .lp-feat{border-left:0;border-top:1px solid var(--line);padding:14px 0;text-align:left}',
'  .lp--still .lp-feat:first-child{border-top:0}',
'  .lp--architect .lp-feats,.lp--architect .lp-menu{grid-template-columns:1fr}',
'  .lp--architect .lp-feat:nth-child(2n){border-left:0;padding-left:0}',
'  .lp--banner .lp-hero,.lp--firm .lp-hero,.lp--agency .lp-hero{padding:38px 20px 28px}',
'  .lp--banner .lp-name,.lp--agency .lp-name{font-size:34px}',
'  .lp--firm .lp-name{font-size:31px}',
'  .lp-stat b{font-size:18.5px}',
'}',
'/* ── 절차(Process) · 사례 4컷 · CTA 옆 신뢰 사진 ────────── */',
'.lp-steps{margin-top:20px;display:grid}',
'.lp-step{display:grid;grid-template-columns:34px 1fr;gap:12px;padding:16px 0;border-bottom:1px solid var(--line);align-items:start}',
'.lp-step:last-child{border-bottom:0}',
'.lp-step__no{font-size:11.5px;font-weight:800;color:var(--accent);letter-spacing:.02em;padding-top:3px}',
'.lp-step__body{min-width:0}',
'.lp-step__t{font-size:16px;font-weight:750;letter-spacing:-.02em;line-height:1.45}',
'.lp-step__d{margin-top:4px;font-size:13.8px;color:var(--muted);line-height:1.7;white-space:pre-line}',
'.lp-step__ph{grid-column:1/-1;margin:10px 0 0;border-radius:14px;overflow:hidden;background:var(--soft)}',
'.lp-step__ph img{width:100%;max-height:360px;object-fit:cover}',
'.lp-case{margin-top:18px;padding:16px;border:1px solid var(--line);border-radius:var(--radius);background:var(--card)}',
'.lp-case__head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}',
'.lp-case__head b{font-size:16.5px;font-weight:800;letter-spacing:-.02em}',
'.lp-case__price{font-size:15px;font-weight:800;color:var(--accent);letter-spacing:-.01em}',
'.lp-carcut{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
'.lp-cut{position:relative;margin:0;border-radius:12px;overflow:hidden;background:var(--soft);aspect-ratio:4/3}',
'.lp-cut img{width:100%;height:100%;object-fit:cover}',
'.lp-cut__label{position:absolute;left:0;right:0;bottom:0;padding:14px 9px 6px;font-size:11px;font-weight:750;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.62))}',
'.lp-cut__ex{margin-left:6px;font-size:9.5px;font-weight:800;background:rgba(255,255,255,.9);color:#1B1B22;border-radius:999px;padding:1px 6px}',
'.lp-case__note{margin-top:10px;font-size:12.5px;color:var(--muted);line-height:1.65;white-space:pre-line}',
'.lp-close__grid{display:grid;grid-template-columns:1.05fr .95fr;gap:18px;align-items:center}',
'.lp-close__text{min-width:0}',
'.lp-close__media{position:relative;margin:0;border-radius:14px;overflow:hidden;background:rgba(255,255,255,.14);aspect-ratio:4/3}',
'.lp-close__media img{width:100%;height:100%;object-fit:cover}',
'.lp-close__media figcaption{position:absolute;left:8px;bottom:8px;font-size:10px;font-weight:800;background:rgba(20,18,30,.6);color:#fff;border-radius:999px;padding:3px 8px}',
'[data-theme="dark"] .lp-close__media,[data-theme="tech"] .lp-close__media{background:rgba(0,0,0,.25)}',
'@media (max-width:640px){.lp-close__grid{grid-template-columns:1fr;gap:12px}.lp-close__media{aspect-ratio:16/9}}',
'@media (max-width:520px){.lp-carcut{grid-template-columns:1fr 1fr;gap:6px}.lp-case{padding:12px}.lp-step{padding:13px 0}}',
'/* ═══ 시안별 레이아웃 — 같은 템플릿으로 보이지 않게 ═══ */',
'.lp[data-theme="cream"]{--accent:#22483C;--accent-ink:#FBF7F1;--line:#E3DAC6;--soft:#F3EDDE}',
'.lp[data-theme="rose"]{--accent:#B03B55;--accent-ink:#FFFFFF;--soft:#FBE7EB;--line:#F0D6DC}',
'.lp[data-theme="clean"]{--bg:#FFFFFF;--ink:#0E1B2E;--muted:#5A6B80;--accent:#13294B;--accent-ink:#FFFFFF;--line:#DDE5F0;--soft:#EDF2F9}',
'.lp[data-theme="dark"]{--accent:#FF5A1F;--accent-ink:#0D0D11;--soft:#1B1B22}',
'.lp[data-theme]{font-family:var(--font-body)}',
'.lp-fig{position:relative;margin:0;overflow:hidden;background:var(--soft)}',
'.lp-fig img{width:100%;height:100%;object-fit:cover}',
'.lp-fig figcaption{position:absolute;left:10px;bottom:10px;padding:4px 9px;border-radius:999px;background:rgba(15,13,20,.6);color:#fff;font-size:10px;font-weight:700;letter-spacing:.02em}',
'.lp-cta2{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}',
'.lp-cta2 .lp-btn{flex:1;min-width:126px}',
'.lp-badges{display:flex;flex-wrap:wrap;gap:6px;margin-top:16px}',
'.lp-badge{font-size:11px;font-weight:700;letter-spacing:.02em;padding:5px 10px;border-radius:999px;border:1px solid var(--line);color:var(--muted);background:var(--card)}',
'/* ── ① 에디토리얼 타임라인 (크림) ── */',
'.lp--editorial .lp-hero{padding:30px 0 18px}',
'.lp--editorial .lp-eyebrow{font-family:var(--font-body);font-size:10.5px;font-weight:400;letter-spacing:.26em;color:var(--muted);text-transform:none}',
'.lp--editorial .lp-name{font-size:36px;font-weight:700;letter-spacing:-.03em;line-height:1.32}',
'.lp--editorial .lp-tag{font-size:16.5px;line-height:1.8;color:var(--ink);opacity:.78;margin-top:12px}',
'.lp--editorial .lp-ed-intro{margin-top:14px;font-size:14px;line-height:1.9;color:var(--muted)}',
'.lp--editorial .lp-eyebrow+.lp-name{margin-top:12px}',
'.lp--editorial .lp-hero-cta{margin-top:18px}',
'.lp--editorial .lp-sec{padding:30px 0}',
'.lp--editorial .lp-kicker{font-family:var(--font-body);font-size:9.5px;font-weight:400;letter-spacing:.32em;color:var(--muted);opacity:.75}',
'.lp--editorial .lp-h2{font-size:26px;font-weight:700;line-height:1.5;letter-spacing:-.02em}',
'.lp--editorial .lp-ed-list{margin-top:16px;border-top:1px solid var(--ink);list-style:none}',
'.lp--editorial .lp-ed-row{display:grid;grid-template-columns:38px 1fr;gap:10px;padding:15px 0;border-bottom:1px solid var(--line)}',
'.lp--editorial .lp-ed-no{font-family:var(--font-title);font-size:12px;letter-spacing:.08em;padding-top:3px;opacity:.55}',
'.lp--editorial .lp-ed-t{font-family:var(--font-title);font-size:16.5px;font-weight:700;line-height:1.45}',
'.lp--editorial .lp-ed-d{margin-top:4px;font-size:13.5px;line-height:1.75;color:var(--muted)}',
'.lp--editorial .lp-ed-photo{margin-top:6px;aspect-ratio:16/10;border-radius:0}',
'.lp--editorial .lp-menu-row{border-bottom:1px solid var(--line);padding:14px 0}',
'.lp--editorial .lp-menu-name{font-family:var(--font-title);font-weight:700}',
'.lp--editorial .lp-menu-price{font-family:var(--font-title);color:var(--ink)}',
'.lp--editorial .lp-quote{background:transparent;border-top:1px solid var(--ink);border-bottom:1px solid var(--line);border-radius:0;padding:22px 0}',
'.lp--editorial .lp-quote-mark{display:none}',
'.lp--editorial .lp-quote-text{font-size:17px;font-style:italic;font-weight:400;line-height:1.8}',
'.lp--editorial .lp-close{background:#22483C;color:#F7F3E7;border-radius:0;margin:28px -24px 0;padding:30px 24px}',
'.lp--editorial .lp-close__grid{grid-template-columns:1fr}',
'.lp--editorial .lp-close__media{display:none}',
'.lp--editorial .lp-close .lp-btn{background:#F7F3E7;color:#22483C}',
'.lp--editorial .lp-close .lp-btn--ghost{background:transparent;color:#F7F3E7;border-color:rgba(247,243,231,.45)}',
'/* ── ② 감성 리뷰·칩 (버건디) ── */',
'.lp--review .lp-hero{background:#3D1520;color:#FCEBEC;margin:0 -24px;padding:26px 24px 22px}',
'.lp--review .lp-hero::after{display:none}',
'.lp--review .lp-eyebrow{color:rgba(252,235,236,.6);font-size:10px;letter-spacing:.2em}',
'.lp--review .lp-name{font-size:18px;font-weight:700;letter-spacing:.02em;color:#F3CFD4;margin-top:8px}',
'.lp--review .lp-rv-big{font-family:var(--font-title);font-size:24px;line-height:1.55;font-weight:700;letter-spacing:-.02em;color:#fff;margin-top:12px}',
'.lp--review .lp-rv-from{margin-top:10px;font-size:11.5px;color:rgba(252,235,236,.62)}',
'.lp--review .lp-tag{color:rgba(252,235,236,.8);font-size:14px;margin-top:14px;line-height:1.7}',
'.lp--review .lp-rv-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:16px}',
'.lp--review .lp-rv-chip{font-size:11.5px;font-weight:600;color:#FCEBEC;border:1px solid rgba(252,235,236,.34);border-radius:999px;padding:5px 11px}',
'.lp--review .lp-rv-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}',
'.lp--review .lp-rv-btns .lp-btn{flex:1;min-width:118px;background:#F2A7B6;color:#3D1520;font-weight:700}',
'.lp--review .lp-rv-btns .lp-btn--ghost{background:transparent;color:#FCEBEC;border-color:rgba(252,235,236,.42)}',
'.lp--review .lp-ed-photo{margin:0 -24px;aspect-ratio:5/4;border-radius:0}',
'.lp--review .lp-sec{padding:30px 0}',
'.lp--review .lp-h2{font-size:23px;font-weight:700;line-height:1.5}',
'.lp--review .lp-kicker{font-size:9.5px;letter-spacing:.26em;color:#8C5C69}',
'.lp--review .lp-feats{border-top:0;gap:8px;margin-top:16px}',
'.lp--review .lp-feat{grid-template-columns:26px 1fr;border:1px solid var(--line);border-radius:16px;padding:13px 15px;background:var(--card)}',
'.lp--review .lp-feat-no{color:#B9707F}',
'.lp--review .lp-menu-row{grid-template-columns:1fr auto;border:1px solid var(--line);border-radius:14px;padding:13px 15px;margin-bottom:8px;background:var(--card)}',
'.lp--review .lp-menu-row:last-child{border-bottom:1px solid var(--line)}',
'.lp--review .lp-menu-price{color:#A93750}',
'.lp--review .lp-quote{display:none}',
'.lp--review .lp-close{background:#3D1520;color:#FCEBEC;border-radius:0;margin:0 -24px;padding:28px 24px}',
'.lp--review .lp-close__grid{grid-template-columns:1fr}',
'.lp--review .lp-close__media{display:none}',
'.lp--review .lp-close .lp-btn{background:#F2A7B6;color:#3D1520}',
'.lp--review .lp-close .lp-btn--ghost{background:transparent;color:#FCEBEC;border-color:rgba(252,235,236,.42)}',
'.lp--review .lp-btn{border-radius:999px}',
'/* ── ③ 작업확인서 (화이트·네이비·옐로우) ── */',
'.lp--checklist{--bg:#FFFFFF}',
'.lp--checklist .lp-hero{padding:26px 0 10px}',
'.lp--checklist .lp-eyebrow{font-family:var(--font-body);font-size:10.5px;font-weight:600;letter-spacing:.14em;color:#2A4160;background:#EDF2F9;padding:4px 9px;border-radius:3px;text-transform:none}',
'.lp--checklist .lp-name{margin-top:12px;font-size:clamp(30px,9vw,40px);font-weight:400;letter-spacing:-.02em;line-height:1.34;color:#0E1B2E}',
'.lp--checklist .lp-tag{font-size:16px;line-height:1.7;color:#26374E;margin-top:12px}',
'.lp--checklist .lp-ed-intro{color:#5A6B80}',
'.lp--checklist .lp-heroimg{aspect-ratio:16/9;border-radius:2px;border:2px solid #0E1B2E}',
'.lp--checklist .lp-sec{padding:26px 0;border-bottom:1px solid #DDE5F0}',
'.lp--checklist .lp-kicker{font-size:9.5px;letter-spacing:.2em;color:#1F5FA8;background:#EDF2F9;padding:3px 7px;border-radius:2px;font-weight:700;display:inline-block}',
'.lp--checklist .lp-h2{font-size:23px;font-weight:400;letter-spacing:-.02em;line-height:1.4;color:#0E1B2E}',
'.lp--checklist .lp-cl-sheet{margin-top:16px;border:2px solid #0E1B2E;border-radius:2px;overflow:hidden}',
'.lp--checklist .lp-cl-head{display:flex;justify-content:space-between;align-items:center;gap:8px;background:#0E1B2E;color:#fff;padding:9px 12px;font-size:11.5px;font-weight:700;letter-spacing:.03em}',
'.lp--checklist .lp-cl-head span:last-child{font-weight:400;opacity:.72;font-size:10.5px}',
'.lp--checklist .lp-cl-row{display:grid;grid-template-columns:1fr 52px;gap:8px;align-items:center;padding:11px 12px;border-top:1px solid #DDE5F0;background:#fff}',
'.lp--checklist .lp-cl-row:nth-child(odd){background:#F7FAFF}',
'.lp--checklist .lp-cl-row:first-of-type{border-top:0}',
'.lp--checklist .lp-cl-t{font-size:13.5px;font-weight:700;color:#0E1B2E;line-height:1.4}',
'.lp--checklist .lp-cl-d{margin-top:2px;font-size:11.5px;color:#5A6B80;line-height:1.55}',
'.lp--checklist .lp-cl-ok{font-size:10px;font-weight:800;text-align:center;color:#0E7A52;background:#E6F6EE;border-radius:2px;padding:5px 0}',
'.lp--checklist .lp-cl-price{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:11px 12px;border-top:1px solid #DDE5F0;background:#fff}',
'.lp--checklist .lp-cl-price:nth-child(odd){background:#F7FAFF}',
'.lp--checklist .lp-cl-price b{font-size:13.5px;font-weight:700;color:#0E1B2E}',
'.lp--checklist .lp-cl-price i{font-style:normal;font-size:13.5px;font-weight:800;color:#0E1B2E;text-align:right}',
'.lp--checklist .lp-cl-price span{grid-column:1;font-size:11.5px;color:#5A6B80}',
'.lp--checklist .lp-cl-band{background:#13294B;margin:18px -24px 0;padding:18px 24px;display:flex;gap:8px;flex-wrap:wrap}',
'.lp--checklist .lp-cl-band .lp-btn{flex:1;min-width:130px;background:#FFC93C;color:#0E1B2E;font-weight:800}',
'.lp--checklist .lp-cl-band .lp-btn--ghost{background:transparent;color:#fff;border-color:rgba(255,255,255,.45)}',
'.lp--checklist .lp-quote{border:2px solid #0E1B2E;border-radius:2px;background:#F7FAFF}',
'.lp--checklist .lp-close{background:#13294B;border-radius:2px;color:#fff}',
'.lp--checklist .lp-close .lp-btn{background:#FFC93C;color:#0E1B2E}',
'.lp--checklist .lp-close__media{background:rgba(255,255,255,.1)}',
'/* ── ④ 매거진·스튜디오 (블랙·오렌지) ── */',
'.lp--studio .lp-hero{padding:30px 0 18px}',
'.lp--studio .lp-kicker.lp-st-kicker{font-size:9.5px;letter-spacing:.34em;color:#8E8A84;font-weight:600}',
'.lp--studio .lp-name{font-size:clamp(30px,12vw,56px);line-height:1.14;letter-spacing:-.02em;text-transform:uppercase;color:#F4F1EA;margin-top:12px;font-weight:400}',
'.lp--studio .lp-name::after{content:".";color:#FF5A1F}',
'.lp--studio .lp-tag{font-size:15px;color:#B7B2AA;line-height:1.7;margin-top:14px}',
'.lp--studio .lp-hero-cta{margin-top:18px}',
'.lp--studio .lp-st-swatches{margin-top:22px}',
'.lp--studio .lp-st-label{font-size:9px;letter-spacing:.28em;color:#7E7A74}',
'.lp--studio .lp-st-swatch{display:grid;grid-template-columns:repeat(8,1fr);gap:5px;margin-top:8px}',
'.lp--studio .lp-st-swatch div{display:grid;gap:4px}',
'.lp--studio .lp-st-swatch i{display:block;height:40px;background:var(--c);border:1px solid rgba(255,255,255,.16)}',
'.lp--studio .lp-st-swatch span{font-size:8px;letter-spacing:.05em;color:#B7B2AA;text-transform:uppercase;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.lp--studio .lp-sec{padding:26px 0;border-bottom:1px solid #26262E}',
'.lp--studio .lp-kicker{font-size:9px;letter-spacing:.3em;color:#FF5A1F}',
'.lp--studio .lp-h2{font-size:23px;letter-spacing:-.01em;line-height:1.35;color:#F4F1EA}',
'.lp--studio .lp-ed-list{margin-top:14px;border-top:1px solid #2A2A33;list-style:none}',
'.lp--studio .lp-ed-row{display:grid;grid-template-columns:40px 1fr;gap:10px;padding:14px 0;border-bottom:1px solid #2A2A33}',
'.lp--studio .lp-ed-no{font-family:var(--font-title);font-size:13px;color:#FF5A1F}',
'.lp--studio .lp-ed-t{font-size:15.5px;font-weight:700;color:#F4F1EA}',
'.lp--studio .lp-ed-d{margin-top:3px;font-size:13px;color:#A9A5A0;line-height:1.7}',
'.lp--studio .lp-menu-row{border-bottom:1px solid #2A2A33;padding:14px 0}',
'.lp--studio .lp-menu-name{font-size:15.5px;font-weight:700}',
'.lp--studio .lp-menu-price{font-family:var(--font-title);color:#FF5A1F;letter-spacing:.02em}',
'.lp--studio .lp-quote{background:#15151B;border:1px solid #2A2A33;border-radius:0}',
'.lp--studio .lp-quote-mark{color:#FF5A1F}',
'.lp--studio .lp-close{background:#FF5A1F;color:#0D0D11;border-radius:0}',
'.lp--studio .lp-close .lp-btn{background:#0D0D11;color:#FF5A1F}',
'.lp--studio .lp-close .lp-btn--ghost{background:transparent;color:#0D0D11;border-color:rgba(13,13,17,.4)}',
'.lp--studio .lp-st-photo{margin-top:8px;aspect-ratio:16/10;border-radius:0}',
'/* ── 나머지 테마의 배지·마감 다듬기 ── */',
'.lp--firm .lp-badge{border-color:rgba(201,164,76,.5);color:#E7DCC2;background:transparent;font-size:10.5px;letter-spacing:.04em}',
'.lp--clinical .lp-badges{justify-content:center}',
'.lp--clinical .lp-badge{background:var(--soft);border-color:transparent;color:var(--accent)}',
'.lp--tech .lp-badge{border-color:rgba(76,155,255,.3);color:#BFD8FF;background:rgba(76,155,255,.08);border-radius:4px}',
'.lp--banner .lp-badge{border-color:rgba(255,246,233,.3);color:#FFF6E9;background:transparent}',
'.lp--botanical .lp-badge,.lp--still .lp-badge{background:transparent}',
'.lp--agency .lp-badge{background:rgba(108,92,231,.08);border-color:rgba(108,92,231,.18);color:#4B3BC4}',
'/* ── 하단 고정 2분할 버튼 ── */',
'.lp a.lp-bar-call{flex:0 0 auto;background:var(--card);color:var(--ink);border:1px solid var(--line);padding-left:16px;padding-right:16px}',
'.lp--checklist .lp-bar{background:#0E1B2E;border-top-color:#0E1B2E}',
'.lp--checklist .lp-bar-name{color:#fff}',
'.lp--checklist .lp-bar .lp-bar-call{background:#FFC93C;color:#0E1B2E;border-color:#FFC93C}',
'.lp--review .lp-bar{background:#3D1520;border-top-color:rgba(252,235,236,.15)}',
'.lp--review .lp-bar-name{color:#FCEBEC}',
'.lp--review .lp-bar .lp-bar-call{background:transparent;color:#FCEBEC;border-color:rgba(252,235,236,.4)}',
'.lp--review .lp-bar .lp-bar-cta{background:#F2A7B6;color:#3D1520}',
'.lp--studio .lp-bar{background:#111116;border-top-color:#2A2A33}',
'.lp--studio .lp-bar-name{color:#F4F1EA}',
'.lp--studio .lp-bar .lp-bar-call{background:transparent;color:#F4F1EA;border-color:#3A3A44}',
'.lp--studio .lp-bar .lp-bar-cta{background:#FF5A1F;color:#0D0D11}',
'.lp--editorial .lp-bar .lp-bar-call{border-radius:2px}',
'@media (min-width:760px){',
'  .lp-bar .lp-bar-in{gap:8px}',
'  .lp-bar .lp-btn{margin-left:0}',
'  .lp-bar .lp-bar-cta{margin-left:auto}',
'}',
'@media (max-width:759px){',
'  .lp-bar .lp-bar-call,.lp-bar .lp-bar-cta{flex:1 1 0;padding-left:10px;padding-right:10px}',
'}',
'@media (max-width:520px){',
'  .lp--editorial .lp-name{font-size:30px}',
'  .lp--review .lp-rv-big{font-size:21px}',
'  .lp--studio .lp-st-swatch{grid-template-columns:repeat(4,1fr)}',
'  .lp--checklist .lp-name{font-size:32px}',
'  .lp--editorial .lp-close,.lp--review .lp-close{margin-left:-20px;margin-right:-20px;padding-left:20px;padding-right:20px}',
'  .lp--checklist .lp-cl-band{margin-left:-20px;margin-right:-20px;padding-left:20px;padding-right:20px}',
'  .lp--editorial .lp-ed-photo,.lp--review .lp-ed-photo,.lp--checklist .lp-ed-photo{margin-left:-20px;margin-right:-20px}',
'}',
'@media (prefers-reduced-motion:reduce){*{transition:none!important}}'
    ].concat(posterCss()).concat(themeTokens()).join('\n');
  }

  /* ── 포스터 히어로（사진 위에 글씨） ─────────────────────────
     모든 테마가 같은 구조（사진 + 그라데이션 + 제목·핵심 문구）를 쓰되,
     스크림 색·정렬·서체·버튼 모양을 테마마다 바꿔 업종에 맞게 읽히게 합니다. */
  function posterCss() {
    return [
'/* ── 포스터 히어로 — 사진 위에 글씨 ─────────────────── */',
'[data-theme="cream"]{--scrim:24,21,16}',
'[data-theme="rose"]{--scrim:52,17,27}',
'[data-theme="clean"]{--scrim:10,22,40}',
'[data-theme="dark"]{--scrim:8,8,11}',
'[data-theme="cafe"]{--scrim:48,28,16}',
'[data-theme="interior"]{--scrim:23,25,24}',
'[data-theme="clinic"]{--scrim:18,38,30}',
'[data-theme="lawyer"]{--scrim:13,19,37}',
'[data-theme="exportcar"]{--scrim:4,9,17}',
'[data-theme="flower"]{--scrim:66,35,30}',
'[data-theme="stay"]{--scrim:36,28,18}',
'[data-theme="academy"]{--scrim:20,13,46}',
'body.lp{overflow-x:hidden}',
'.lp-poster{position:relative;margin-left:calc(50% - 50vw);margin-right:calc(50% - 50vw);width:100vw;display:flex;align-items:flex-end;min-height:clamp(330px,56vh,620px);overflow:hidden;isolation:isolate;background:#141210;color:#fff}',
'html{overflow-x:hidden}',
'.lp-poster__img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;object-position:50% 58%}',
'.lp-poster::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(var(--scrim),0) 0%,rgba(var(--scrim),.1) 18%,rgba(var(--scrim),.45) 36%,rgba(var(--scrim),.78) 58%,rgba(var(--scrim),.95) 80%,rgba(var(--scrim),1) 100%)}',
'.lp-poster__in{position:relative;z-index:1;width:100%;max-width:720px;margin:0 auto;padding:78px 24px 30px;display:flex;flex-direction:column;align-items:flex-start}',
'.lp-poster__eyebrow{font-size:11px;font-weight:700;letter-spacing:.16em;line-height:1.5;color:rgba(255,255,255,.82);text-transform:uppercase}',
'.lp-poster__name{margin-top:10px;font-family:var(--font-title);font-size:clamp(30px,5.2vw,46px);line-height:1.16;letter-spacing:-.035em;font-weight:700;color:#fff;text-shadow:0 2px 20px rgba(0,0,0,.34);word-break:keep-all}',
'.lp-poster__tag{margin-top:10px;font-size:16.5px;line-height:1.62;font-weight:500;color:rgba(255,255,255,.9);text-shadow:0 1px 12px rgba(0,0,0,.35);white-space:pre-line;max-width:32em}',
'.lp-poster__chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:15px}',
'.lp-poster__chip{font-size:11.5px;font-weight:650;letter-spacing:.01em;color:rgba(255,255,255,.95);border:1px solid rgba(255,255,255,.4);background:rgba(12,12,16,.2);border-radius:999px;padding:4px 11px;backdrop-filter:blur(3px)}',
'.lp-poster__cta{display:flex;flex-wrap:wrap;gap:8px;margin-top:17px}',
'.lp .lp-poster a.lp-btn{background:var(--poster-btn,var(--accent));color:var(--poster-btn-ink,var(--accent-ink));border:1px solid transparent;box-shadow:0 6px 20px rgba(0,0,0,.18)}',
'.lp .lp-poster a.lp-btn--ghost{background:rgba(255,255,255,.07);color:#fff;border-color:rgba(255,255,255,.5);box-shadow:none}',
'.lp-poster__ex{position:absolute;top:12px;right:14px;z-index:2;padding:3px 9px;border-radius:999px;background:rgba(10,10,14,.5);color:rgba(255,255,255,.92);font-size:10px;font-weight:700;letter-spacing:.02em;backdrop-filter:blur(3px)}',
'.lp-poster + .lp-sec{padding-top:26px}',
'/* 포스터 아래 붙는 리드·숫자 띠 */',
'.lp-statsec{padding:20px 0 0}',
'.lp-stats-wrap{padding:20px 0 0}',
'.lp-badge-row{padding:18px 0 0}',
'.lp-close__grid--plain{grid-template-columns:1fr}',
'/* ① 에디토리얼 — 크림·명조 (필라테스·스튜디오) */',
'.lp--editorial{--poster-btn:#22483C;--poster-btn-ink:#F7F3E7}',
'/* 사진 아래로 크림이 번지며 글씨가 그 위에 놓입니다 (사진 → 글씨 한 덩어리) */',
'[data-theme="cream"] .lp-poster--editorial::after{background:linear-gradient(180deg,rgba(24,21,16,.34) 0%,rgba(24,21,16,.12) 14%,rgba(251,247,241,0) 26%,rgba(251,247,241,.97) 42%,rgba(251,247,241,1) 50%)}',
'[data-theme="cream"] .lp-poster--editorial .lp-poster__eyebrow{color:#7C7060}',
'[data-theme="cream"] .lp-poster--editorial .lp-poster__name{color:#2B2620;text-shadow:none}',
'[data-theme="cream"] .lp-poster--editorial .lp-poster__tag{color:#4D4537;text-shadow:none}',
'[data-theme="cream"] .lp-poster--editorial .lp-poster__chip{color:#3A3428;border-color:rgba(58,52,40,.3);background:rgba(255,255,255,.6)}',
'.lp .lp-poster--editorial a.lp-btn--ghost{background:rgba(255,255,255,.72);color:#2B2620;border-color:rgba(43,38,32,.32)}',
'.lp--editorial .lp-poster__name{font-size:clamp(32px,5.6vw,50px);font-weight:700;letter-spacing:-.045em;line-height:1.14}',
'.lp--editorial .lp-poster__eyebrow{color:rgba(255,252,245,.76);letter-spacing:.2em}',
'.lp--editorial .lp-poster__chip{border-radius:2px;background:rgba(255,255,255,.08);font-weight:600}',
'.lp--editorial .lp-poster__in{padding-bottom:34px}',
'.lp--editorial .lp-ed-photo{margin:0 -24px;border-radius:0;aspect-ratio:16/9}',
'/* ② 감성 리뷰 — 버건디·명조 (네일·뷰티) */',
'.lp--review{--poster-btn:#F2A7B6;--poster-btn-ink:#3D1520}',
'[data-theme="rose"] .lp-poster--review::after{background:linear-gradient(180deg,rgba(var(--scrim),.06) 0%,rgba(var(--scrim),.24) 20%,rgba(var(--scrim),.64) 40%,rgba(var(--scrim),.9) 60%,rgba(var(--scrim),.98) 80%,rgba(var(--scrim),1) 100%)}',
'.lp--review .lp-poster__eyebrow{color:rgba(252,235,236,.62);letter-spacing:.22em;font-size:10px}',
'.lp--review .lp-poster__brand{font-family:var(--font-title);font-weight:700;font-size:15px;letter-spacing:.16em;color:rgba(252,235,236,.84)}',
'.lp--review .lp-poster__quote{margin-top:12px;font-family:var(--font-title);font-size:clamp(23px,3.6vw,31px);line-height:1.56;font-weight:700;letter-spacing:-.03em;color:#fff;text-shadow:0 2px 18px rgba(0,0,0,.28);white-space:pre-line}',
'.lp--review .lp-poster__from{margin-top:9px;font-size:11.5px;color:rgba(252,235,236,.72)}',
'.lp--review .lp-poster__tag{margin-top:12px;font-size:14px;color:rgba(252,235,236,.86)}',
'.lp--review .lp-poster__chip{border-color:rgba(252,235,236,.36);background:rgba(61,21,32,.26);color:#FCEBEC;font-weight:600}',
'.lp--review .lp-rv-band{background:#3D1520;color:#FCEBEC;margin:0 -24px;padding:26px 24px 30px}',
'.lp--review .lp-rv-k{color:rgba(252,235,236,.5);font-size:9.5px;letter-spacing:.26em}',
'.lp--review .lp-rv-t{font-family:var(--font-title);font-size:22px;font-weight:700;line-height:1.5;margin-top:8px;letter-spacing:-.02em}',
'.lp--review .lp-rv-d{margin-top:10px;font-size:14px;line-height:1.82;color:rgba(252,235,236,.76);white-space:pre-line}',
'/* ③ 작업확인서 — 화이트·네이비 (세탁·생활) */',
'.lp--checklist{--poster-btn:#FFC93C;--poster-btn-ink:#0E1B2E}',
'.lp--checklist .lp-poster__eyebrow{background:#fff;color:#0E1B2E;padding:4px 9px;border-radius:3px;letter-spacing:.02em;text-transform:none;font-weight:750;font-size:10.5px}',
'.lp--checklist .lp-poster__name{font-family:var(--font-title);font-weight:800;font-size:clamp(30px,4.8vw,42px);line-height:1.28;letter-spacing:-.04em}',
'.lp--checklist .lp-poster__tag{font-size:16px;color:rgba(255,255,255,.94)}',
'.lp--checklist .lp-poster__chip{border-radius:2px;border-color:rgba(255,255,255,.55);background:rgba(14,27,46,.28);font-weight:650}',
'.lp--checklist .lp-poster__in{padding-bottom:24px}',
'.lp--checklist .lp-cl-sheet--attached{margin:0;border-top:0;border-radius:0;box-shadow:0 12px 26px rgba(14,27,46,.08)}',
'.lp--checklist .lp-cl-lead{padding-top:26px}',
'.lp--checklist .lp-cl-lead .lp-h2{font-weight:700}',
'/* ④ 매거진 — 블랙·오렌지 (스튜디오) */',
'.lp--studio{--poster-btn:#FF5A1F;--poster-btn-ink:#0D0D11}',
'.lp--studio .lp-poster__eyebrow{font-size:9.5px;letter-spacing:.34em;color:#C9C4BC;font-weight:600}',
'.lp--studio .lp-poster__name{font-family:var(--font-title);font-weight:800;font-size:clamp(36px,7.4vw,62px);line-height:1.0;letter-spacing:-.03em;text-transform:uppercase}',
'.lp--studio .lp-poster__name::after{content:".";color:#FF5A1F}',
'.lp--studio .lp-poster__tag{font-size:15px;color:rgba(244,241,234,.84)}',
'.lp--studio .lp-poster__chip{border-radius:0;border-color:rgba(244,241,234,.34);color:#F4F1EA;background:rgba(13,13,17,.3);font-size:10.5px;letter-spacing:.04em}',
'.lp--studio .lp-poster__in{padding-bottom:26px}',
'.lp--studio .lp-poster a.lp-btn{border-radius:0}',
'.lp--studio .lp-st-band{background:#0D0D11;margin:0 -24px;padding:16px 24px 22px;border-bottom:1px solid #26262E}',
'.lp--studio .lp-st-band .lp-st-swatches{margin-top:0}',
'/* ⑤ 배너 — 카페·베이커리 */',
'.lp--banner{--poster-btn:#E7C89A;--poster-btn-ink:#3B2314}',
'.lp--banner .lp-poster__name{font-family:var(--font-title);font-weight:700;font-size:clamp(34px,5.8vw,50px);letter-spacing:-.04em}',
'.lp--banner .lp-poster__eyebrow{color:rgba(255,246,233,.72);letter-spacing:.2em}',
'.lp--banner .lp-poster__chip{border-color:rgba(255,246,233,.4);background:rgba(59,35,20,.26);color:#FFF6E9}',
'/* ⑥ 아키텍트 — 인테리어·시공 */',
'.lp--architect{--poster-btn:#F6F4EE;--poster-btn-ink:#1E211F}',
'.lp--architect .lp-poster__eyebrow{font-size:10px;letter-spacing:.3em;color:rgba(246,244,238,.72)}',
'.lp--architect .lp-poster__name{font-weight:800;font-size:clamp(32px,4.8vw,46px);letter-spacing:-.05em;line-height:1.08}',
'.lp--architect .lp-poster__tag{font-size:16px;color:rgba(246,244,238,.88)}',
'.lp--architect .lp-poster__chip{border-radius:2px;border-color:rgba(246,244,238,.36);font-weight:600}',
'.lp--architect .lp-poster__in{padding-bottom:26px}',
'/* ⑦ 클리닉 — 병원·의원 */',
'.lp--clinical{--poster-btn:#FFFFFF;--poster-btn-ink:#2F6B57}',
'.lp--clinical .lp-poster__in{align-items:center;text-align:center;padding-bottom:34px}',
'.lp--clinical .lp-poster__name{font-weight:700;font-size:clamp(30px,4.4vw,42px);letter-spacing:-.03em}',
'.lp--clinical .lp-poster__chips,.lp--clinical .lp-poster__cta{justify-content:center}',
'.lp--clinical .lp-poster__chip{background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.44)}',
'.lp--clinical .lp-poster__eyebrow{color:rgba(240,250,244,.84);letter-spacing:.14em}',
'.lp--clinical .lp-poster__tag{margin-left:auto;margin-right:auto}',
'/* ⑧ 전문직 — 법률·세무 */',
'.lp--firm{--poster-btn:#C9A44C;--poster-btn-ink:#16203A}',
'.lp--firm .lp-poster__eyebrow{color:#E4C77E;letter-spacing:.26em;font-size:10.5px}',
'.lp--firm .lp-poster__name{font-family:var(--font-title);font-weight:700;font-size:clamp(31px,4.6vw,44px);letter-spacing:-.02em}',
'.lp--firm .lp-poster__chip{border-color:rgba(201,164,76,.5);background:rgba(22,32,58,.5);color:#F2E7CB;font-weight:600}',
'.lp--firm .lp-poster a.lp-btn{border-radius:4px}',
'/* ⑨ 테크 — 중고차·수출·장비 */',
'.lp--tech{--poster-btn:#4C9BFF;--poster-btn-ink:#05101F}',
'.lp--tech .lp-poster__eyebrow{color:#BFD8FF;letter-spacing:.24em;font-size:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}',
'.lp--tech .lp-poster__name{font-weight:800;font-size:clamp(30px,4.6vw,46px);letter-spacing:-.05em}',
'.lp--tech .lp-poster__tag{color:rgba(233,239,250,.86)}',
'.lp--tech .lp-poster__chip{border-radius:4px;border-color:rgba(76,155,255,.4);background:rgba(4,20,40,.55);color:#DCEAFF;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:0;font-size:11px}',
'.lp--tech .lp-poster{border-bottom:1px solid rgba(76,155,255,.4)}',
'/* ⑩ 보태니컬 — 꽃집·플라워 */',
'.lp--botanical{--poster-btn:#FFF7F2;--poster-btn-ink:#8C443C}',
'.lp--botanical .lp-poster__name{font-family:var(--font-title);font-weight:700;font-size:clamp(32px,5.2vw,46px);letter-spacing:-.03em}',
'.lp--botanical .lp-poster__eyebrow{color:rgba(255,240,232,.82);letter-spacing:.22em}',
'.lp--botanical .lp-poster__chip{background:rgba(255,247,242,.16);border-color:rgba(255,247,242,.46);color:#FFF7F2}',
'/* ⑪ 스틸 — 펜션·숙소 */',
'.lp--still{--poster-btn:#F7F2E7;--poster-btn-ink:#3A2E1E}',
'.lp--still .lp-poster__name{font-family:var(--font-title);font-weight:700;font-size:clamp(30px,4.6vw,44px);letter-spacing:.01em;line-height:1.2}',
'.lp--still .lp-poster__eyebrow{font-size:10px;letter-spacing:.3em;color:rgba(247,242,231,.72)}',
'.lp--still .lp-poster__tag{border-top:1px solid rgba(247,242,231,.34);margin-top:14px;padding-top:12px;font-size:15px}',
'.lp--still .lp-poster__chip{border-radius:0;border-color:rgba(247,242,231,.34);font-weight:600}',
'/* ⑫ 에이전시 — 교육·클래스 */',
'.lp--agency{--poster-btn:#FFFFFF;--poster-btn-ink:#5B4BE0}',
'.lp--agency .lp-poster__name{font-family:var(--font-title);font-weight:800;font-size:clamp(34px,5.2vw,52px);letter-spacing:-.035em;line-height:1.1}',
'.lp--agency .lp-poster__eyebrow{color:rgba(226,220,255,.9);letter-spacing:.24em;font-size:10px}',
'.lp--agency .lp-poster__chip{background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.42)}',
'@media (max-width:520px){.lp-poster__in{padding:58px 20px 24px}}'
    ];
  }

  /* ── 본문 ───────────────────────────────────────────────── */
  function ctaLabel(p) { return p.cta.label || '문의하기'; }
  function ctaHref(p) { return href(p.cta.href, p.cta.kind); }

  /* ── 본문 조각 ───────────────────────────────────────────── */
  function photoOf(p, opts) {
    return p.hero_image
      ? { src: p.hero_image, example: false }
      : { src: assetUrl(p.theme, opts, p.example_photo), example: true };   /* 직접 올린 사진이 항상 우선 */
  }
  function firstPara(v) {
    var s = S(v);
    var i = s.search(/\n\s*\n/);
    return i > -1 ? s.slice(0, i) : s;
  }
  function heroPhotoHtml(p, photo, cls) {
    return '<figure class="lp-heroimg' + (cls ? ' ' + cls : '') + '"><img src="' + esc(photo.src) + '" alt="' + esc(p.name) + (photo.example ? ' 업종 예시 사진' : ' 사진') + '" loading="lazy" />' +
      (photo.example ? '<figcaption class="lp-photo-tag">예시 사진 · ' + esc(p.eyebrow || p.name) + '</figcaption>' : '') +
      '</figure>';
  }
  function widePhotoHtml(p, photo, cls) {
    return '<figure class="lp-fig' + (cls ? ' ' + cls : '') + '"><img src="' + esc(photo.src) + '" alt="' + esc(p.name) + (photo.example ? ' 업종 예시 사진' : ' 사진') + '" loading="lazy" />' +
      (photo.example ? '<figcaption>예시 사진</figcaption>' : '') +
      '</figure>';
  }
  function ctaButtons(p, link, tel, cls) {
    var h = '<div class="' + (cls || 'lp-hero-cta') + '">' +
      '<a class="lp-btn" href="' + esc(link || '#info') + '">' + esc(ctaLabel(p)) + icon('arrow') + '</a>';
    if (tel && link !== tel) h += '<a class="lp-btn lp-btn--ghost" href="' + esc(tel) + '">' + icon('phone') + '전화하기</a>';
    return h + '</div>';
  }
  function statsHtml(p) {
    if (!p.stats.length) return '';
    return '<div class="lp-stats">' + p.stats.map(function (s) {
      return '<div class="lp-stat"><b>' + esc(s.v) + '</b><span>' + esc(s.k) + '</span></div>';
    }).join('') + '</div>';
  }
  function badgesHtml(p, cls) {
    if (!p.badges.length) return '';
    return '<div class="lp-badges' + (cls ? ' ' + cls : '') + '">' + p.badges.map(function (b) {
      return '<span class="lp-badge">' + esc(b) + '</span>';
    }).join('') + '</div>';
  }
  function storySection(p) {
    if (!p.story.body && !p.story.title) return '';
    return '<section class="lp-sec"><p class="lp-kicker">ABOUT</p>' +
      '<h2 class="lp-h2">' + nl2br(p.story.title) + '</h2>' +
      (p.story.body ? '<p class="lp-body">' + nl2br(p.story.body) + '</p>' : '') + '</section>';
  }
  function featuresSection(p, title) {
    if (!p.features.length) return '';
    return '<section class="lp-sec"><p class="lp-kicker">WHY US</p><h2 class="lp-h2">' + (title || (esc(p.name) + particleGa(p.name) + ' 다른 점')) + '</h2><div class="lp-feats">' +
      p.features.map(function (f, i) {
        return '<div class="lp-feat"><span class="lp-feat-no">0' + (i + 1) + '</span><div>' +
          (f.t ? '<p class="lp-feat-t">' + nl2br(f.t) + '</p>' : '') +
          (f.d ? '<p class="lp-feat-d">' + nl2br(f.d) + '</p>' : '') + '</div></div>';
      }).join('') + '</div></section>';
  }
  function processSection(p) {
    if (!p.process_steps.length) return '';
    return '<section class="lp-sec lp-process"><p class="lp-kicker">PROCESS</p><h2 class="lp-h2">' + esc(p.process_title) + '</h2>' +
      '<div class="lp-steps">' + p.process_steps.map(function (st, i) {
        return '<div class="lp-step">' +
          '<span class="lp-step__no">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</span>' +
          '<div class="lp-step__body">' +
            (st.t ? '<p class="lp-step__t">' + nl2br(st.t) + '</p>' : '') +
            (st.d ? '<p class="lp-step__d">' + nl2br(st.d) + '</p>' : '') +
          '</div>' +
          (st.image ? '<figure class="lp-step__ph"><img src="' + esc(st.image) + '" alt="' + esc(p.name) + ' ' + esc(st.t || '진행') + ' 사진" loading="lazy" /></figure>' : '') +
        '</div>';
      }).join('') + '</div>' +
      (p.process_note ? '<div class="lp-menu-more">' + icon('clock') + '<span>' + esc(p.process_note) + '</span></div>' : '') +
      '</section>';
  }
  function carCasesSection(p, opts) {
    if (!p.car_cases.length) return '';
    return '<section class="lp-sec lp-casesec"><p class="lp-kicker">CASE</p><h2 class="lp-h2">사례 사진 4컷</h2>' +
      '<p class="lp-body">실제 매물을 같은 날 찍은 사진만 올립니다. 아직 없는 칸은 예시로 표시됩니다.</p>' +
      p.car_cases.map(function (c) {
        var head = (c.title || c.price)
          ? '<div class="lp-case__head">' + (c.title ? '<b>' + esc(c.title) + '</b>' : '<span></span>') +
            (c.price ? '<span class="lp-case__price">' + esc(c.price) + '</span>' : '') + '</div>'
          : '';
        var grid = '<div class="lp-carcut">' + CAR_SLOTS.map(function (slot) {
          var src = c.shots[slot.k];
          var example = !src;
          if (!src) src = assetUrl(p.theme, opts);
          return '<figure class="lp-cut' + (example ? ' is-example' : '') + '" data-slot="' + slot.k + '">' +
            '<img src="' + esc(src) + '" alt="' + esc(p.name) + ' ' + esc(slot.label) + ' 사진" loading="lazy" style="object-position:' + esc(CAR_POS[slot.k]) + '" />' +
            '<figcaption class="lp-cut__label">' + esc(slot.label) + (example ? '<span class="lp-cut__ex">예시</span>' : '') + '</figcaption>' +
          '</figure>';
        }).join('') + '</div>';
        return '<div class="lp-case">' + head + grid +
          (c.note ? '<p class="lp-case__note">' + nl2br(c.note) + '</p>' : '') + '</div>';
      }).join('') + '</section>';
  }
  function menuSection(p, cls) {
    if (!p.menu.length && !p.menu_note) return '';
    return '<section class="lp-sec' + (cls ? ' ' + cls : '') + '"><p class="lp-kicker">MENU</p><h2 class="lp-h2">' + esc(p.menu_title) + '</h2><div class="lp-menu">' +
      p.menu.map(function (m) {
        return '<div class="lp-menu-row"><p class="lp-menu-name">' + nl2br(m.name) + '</p>' +
          '<p class="lp-menu-price">' + (m.price ? esc(m.price) : '문의') + '</p>' +
          (m.note ? '<p class="lp-menu-note">' + nl2br(m.note) + '</p>' : '') + '</div>';
      }).join('') + '</div>' +
      (p.menu_note ? '<div class="lp-menu-more">' + icon('clock') + '<span>' + esc(p.menu_note) + '</span></div>' : '') +
      '</section>';
  }
  function quoteSection(p) {
    if (!p.quote.text) return '';
    return '<section class="lp-sec"><p class="lp-kicker">REVIEW</p><div class="lp-quote">' +
      '<p class="lp-quote-mark">“</p>' +
      '<p class="lp-quote-text">' + nl2br(p.quote.text) + '</p>' +
      (p.quote.from ? '<p class="lp-quote-from">— ' + esc(p.quote.from) + '</p>' : '') + '</div></section>';
  }
  function infoSection(p, tel) {
    var infoTitle = (p.place.online_only && !p.place.address) ? '이용 안내' : '오시는 길과 시간';
    var h = '<section class="lp-sec" id="info"><p class="lp-kicker">INFO</p><h2 class="lp-h2">' + infoTitle + '</h2><div class="lp-info">';
    if (p.place.online_only) {
      h += '<div class="lp-info-row"><span class="lp-info-ic">' + icon('pin') + '</span><div><p class="lp-info-k">영업 방식</p>' +
        '<p class="lp-info-v">온라인으로만 운영합니다</p><p class="lp-info-n">주문·문의는 아래 연락처로 주세요.</p></div></div>';
    } else if (p.place.address) {
      h += '<div class="lp-info-row"><span class="lp-info-ic">' + icon('pin') + '</span><div><p class="lp-info-k">주소</p>' +
        '<p class="lp-info-v">' + nl2br(p.place.address) + '</p>' +
        (p.place.note ? '<p class="lp-info-n">' + nl2br(p.place.note) + '</p>' : '') + '</div></div>' +
        '<div class="lp-info-row"><span class="lp-info-ic">' + icon('arrow') + '</span><div><p class="lp-info-k">길 찾기</p>' +
        '<a class="lp-info-v" href="https://map.naver.com/p/search/' + encodeURIComponent(p.place.address) + '" target="_blank" rel="noopener">네이버 지도에서 보기 →</a></div></div>';
    }
    if (p.place.hours) {
      h += '<div class="lp-info-row"><span class="lp-info-ic">' + icon('clock') + '</span><div><p class="lp-info-k">여는 시간</p>' +
        '<p class="lp-info-v">' + nl2br(p.place.hours) + '</p></div></div>';
    }
    if (p.contact.phone || p.contact.detail) {
      h += '<div class="lp-info-row"><span class="lp-info-ic">' + icon('phone') + '</span><div><p class="lp-info-k">연락처</p>' +
        (p.contact.phone ? '<p class="lp-info-v"><a href="' + esc(tel) + '">' + esc(p.contact.phone) + '</a></p>' : '') +
        (p.contact.detail ? '<p class="lp-info-n">' + nl2br(p.contact.detail) + '</p>' : '') + '</div></div>';
    }
    return h + '</div></section>';
  }
  function closingPanel(p, link, tel, cls) {
    var secondary = tel
      ? '<a class="lp-btn lp-btn--ghost" href="' + esc(tel) + '">' + icon('phone') + '전화하기</a>'
      : (p.place.address ? '<a class="lp-btn lp-btn--ghost" href="#info">오시는 길</a>' : '');
    var media = p.trust_image
      ? '<figure class="lp-close__media">' +
          '<img src="' + esc(p.trust_image) + '" alt="' + esc(p.name) + ' 작업·상담 사진" loading="lazy" />' +
          '<figcaption>' + esc(p.trust_caption || '실제 작업·상담 사진') + '</figcaption>' +
        '</figure>'
      : '';
    return '<section class="lp-close' + (cls ? ' ' + cls : '') + '">' +
      '<div class="lp-close__grid' + (media ? '' : ' lp-close__grid--plain') + '">' +
        '<div class="lp-close__text">' +
          '<p class="lp-close-t">' + esc(p.name) + '에<br>편하게 연락 주세요</p>' +
          '<p class="lp-close-d">' + esc(p.place.hours || (p.place.online_only ? '온라인으로 문의받고 있어요.' : '예약·문의 환영합니다.')) + '</p>' +
          '<div class="lp-cta2">' +
            '<a class="lp-btn" href="' + esc(link || (tel || '#info')) + '">' + esc(ctaLabel(p)) + icon('arrow') + '</a>' +
            secondary +
          '</div>' +
        '</div>' +
        media +
      '</div></section>';
  }
  function footHtml(p) {
    return '<footer class="lp-foot"><b>' + esc(p.name) + '</b>' +
      (p.contact.phone ? '<span>' + esc(p.contact.phone) + '</span>' : '') +
      '<span class="made">made with 숏폼레시피 스튜디오</span></footer>';
  }
  function barHtml(p, link, tel) {
    return '<div class="lp-bar"><div class="lp-bar-in">' +
      '<span class="lp-bar-name">' + esc(p.name) + '</span>' +
      (tel ? '<a class="lp-btn lp-bar-call" href="' + esc(tel) + '">' + icon('phone') + '전화</a>' : '') +
      '<a class="lp-btn lp-bar-cta" href="' + esc(link || (tel || '#info')) + '">' + esc(ctaLabel(p)) + icon('arrow') + '</a>' +
      '</div></div>';
  }

  /* ── 포스터 히어로 조각 — 사진 위에 제목·핵심 문구를 얹습니다 ── */
  function posterChips(p) {
    var chips = p.features.map(function (f) { return f.t; }).filter(Boolean).slice(0, 3);
    if (!chips.length && p.badges.length) chips = p.badges.slice(0, 3);
    if (!chips.length) return '';
    return '<div class="lp-poster__chips">' + chips.map(function (c) {
      return '<span class="lp-poster__chip">' + esc(c) + '</span>';
    }).join('') + '</div>';
  }
  function posterHero(p, photo, link, tel) {
    var layout = layoutOf(p.theme);
    var h = ['<header class="lp-poster lp-poster--' + layout + '">'];
    h.push('<img class="lp-poster__img" src="' + esc(photo.src) + '" alt="' + esc(p.name) + (photo.example ? ' 예시 사진' : ' 대표 사진') + '" />');
    if (photo.example) h.push('<span class="lp-poster__ex">예시 사진</span>');
    h.push('<div class="lp-poster__in">');
    if (p.eyebrow) h.push('<p class="lp-poster__eyebrow">' + esc(p.eyebrow) + '</p>');
    if (layout === 'review' && p.quote.text) {
      h.push('<h1 class="lp-poster__brand">' + esc(p.name) + '</h1>');
      h.push('<p class="lp-poster__quote">\u201c' + nl2br(p.quote.text) + '\u201d</p>');
      if (p.quote.from) h.push('<p class="lp-poster__from">\u2014 ' + esc(p.quote.from) + '</p>');
      if (p.tagline) h.push('<p class="lp-poster__tag">' + nl2br(p.tagline) + '</p>');
    } else {
      h.push('<h1 class="lp-poster__name">' + nl2br(p.name) + '</h1>');
      if (p.tagline) h.push('<p class="lp-poster__tag">' + nl2br(p.tagline) + '</p>');
    }
    h.push(posterChips(p));
    h.push(ctaButtons(p, link, tel, 'lp-poster__cta'));
    h.push('</div></header>');
    return h.join('');
  }

  /* ── ① 에디토리얼 타임라인형 (크림 · 명조) ───────────────── */
  function editorialBody(p, photo, link, tel, opts) {
    var h = [posterHero(p, photo, link, tel)];
    if (p.stats.length) h.push('<div class="lp-statsec">' + statsHtml(p) + '</div>');

    if (p.features.length) {
      h.push('<section class="lp-sec lp-ed-first"><p class="lp-kicker">HOW WE WORK</p><h2 class="lp-h2">이렇게 시작해요</h2>' +
        '<ol class="lp-ed-list">' + p.features.map(function (f, i) {
          return '<li class="lp-ed-row"><span class="lp-ed-no">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</span><div>' +
            (f.t ? '<p class="lp-ed-t">' + nl2br(f.t) + '</p>' : '') +
            (f.d ? '<p class="lp-ed-d">' + nl2br(f.d) + '</p>' : '') + '</div></li>';
        }).join('') + '</ol></section>');
    }

    if (p.trust_image) h.push(widePhotoHtml(p, { src: p.trust_image, example: false }, 'lp-ed-photo'));
    h.push(storySection(p));
    h.push(processSection(p));
    h.push(menuSection(p));
    h.push(quoteSection(p));
    h.push(infoSection(p, tel));
    h.push(closingPanel(p, link, tel, 'lp-ed-close'));
    h.push(footHtml(p));
    return h.join('');
  }

  /* ── ② 감성 리뷰·칩형 (버건디 · 살롱) ────────────────────── */
  function reviewBody(p, photo, link, tel, opts) {
    var h = [posterHero(p, photo, link, tel)];

    /* 포스터 바로 밑에 이어지는 버건디 블록 — 사진과 글씨가 한 덩어리로 */
    if (p.story.title || p.story.body) {
      h.push('<section class="lp-rv-band"><p class="lp-kicker lp-rv-k">ABOUT</p>' +
        '<h2 class="lp-rv-t">' + nl2br(p.story.title) + '</h2>' +
        (p.story.body ? '<p class="lp-rv-d">' + nl2br(p.story.body) + '</p>' : '') + '</section>');
    }

    if (p.trust_image) h.push(widePhotoHtml(p, { src: p.trust_image, example: false }, 'lp-ed-photo'));

    if (p.menu.length || p.menu_note) {
      h.push('<section class="lp-sec"><p class="lp-kicker">MENU</p><h2 class="lp-h2">' + esc(p.menu_title) + '</h2><div class="lp-menu">' +
        p.menu.map(function (m) {
          return '<div class="lp-menu-row"><p class="lp-menu-name">' + nl2br(m.name) + '</p>' +
            '<p class="lp-menu-price">' + (m.price ? esc(m.price) : '문의') + '</p>' +
            (m.note ? '<p class="lp-menu-note">' + nl2br(m.note) + '</p>' : '') + '</div>';
        }).join('') + '</div>' +
        (p.menu_note ? '<div class="lp-menu-more">' + icon('clock') + '<span>' + esc(p.menu_note) + '</span></div>' : '') + '</section>');
    }

    h.push(featuresSection(p, '이런 점이 달라요'));
    h.push(processSection(p));
    h.push(infoSection(p, tel));
    h.push(closingPanel(p, link, tel, 'lp-rv-close'));
    h.push(footHtml(p));
    return h.join('');
  }

  /* ── ③ 작업확인서·체크표형 (화이트·네이비·옐로우 · 단정한 고딕) ── */
  function checklistBody(p, photo, link, tel, opts) {
    var h = [posterHero(p, photo, link, tel)];

    /* 사진 바로 밑에 작업 확인서가 빈틈없이 붙습니다 */
    if (p.features.length) {
      h.push('<div class="lp-cl-sheet lp-cl-sheet--attached">' +
        '<div class="lp-cl-head"><span>작업 확인서 · ' + esc(p.eyebrow ? p.eyebrow.split('·')[0].trim() : p.name) + '</span><span>항목 / 상태</span></div>' +
        p.features.map(function (f) {
          return '<div class="lp-cl-row"><div><p class="lp-cl-t">' + nl2br(f.t) + '</p>' +
            (f.d ? '<p class="lp-cl-d">' + nl2br(f.d) + '</p>' : '') + '</div>' +
            '<span class="lp-cl-ok">완료 ✓</span></div>';
        }).join('') + '</div>');
    }

    if (p.story.title || p.story.body) {
      h.push('<section class="lp-sec lp-cl-lead"><p class="lp-kicker">WHY</p><h2 class="lp-h2">' + nl2br(p.story.title) + '</h2>' +
        (p.story.body ? '<p class="lp-body">' + nl2br(p.story.body) + '</p>' : '') + '</section>');
    }

    /* 요금도 같은 표 규격으로 */
    if (p.menu.length || p.menu_note) {
      h.push('<section class="lp-sec"><p class="lp-kicker">PRICE</p><h2 class="lp-h2">' + esc(p.menu_title) + '</h2>' +
        '<div class="lp-cl-sheet"><div class="lp-cl-head"><span>요금표 · 부가세 포함</span><span>금액</span></div>' +
        p.menu.map(function (m) {
          return '<div class="lp-cl-price"><b>' + nl2br(m.name) + '</b><i>' + (m.price ? esc(m.price) : '문의') + '</i>' +
            (m.note ? '<span>' + nl2br(m.note) + '</span>' : '') + '</div>';
        }).join('') + '</div>' +
        (p.menu_note ? '<div class="lp-menu-more">' + icon('clock') + '<span>' + esc(p.menu_note) + '</span></div>' : '') + '</section>');
    }

    if (p.trust_image) h.push(widePhotoHtml(p, { src: p.trust_image, example: false }, 'lp-ed-photo'));
    h.push(processSection(p));
    h.push(quoteSection(p));
    h.push(infoSection(p, tel));
    h.push(closingPanel(p, link, tel, 'lp-cl-close'));
    h.push(footHtml(p));
    return h.join('');
  }

  /* ── ④ 매거진·스튜디오형 (블랙 · 영문 타이포 · 스와치) ─────── */
  function studioBody(p, photo, link, tel, opts) {
    var h = [posterHero(p, photo, link, tel)];

    if (p.palette.length) {
      h.push('<div class="lp-st-band"><div class="lp-st-swatches"><p class="lp-st-label">COLOR / OPTION</p><div class="lp-st-swatch">' +
        p.palette.map(function (c) {
          return '<div><i style="--c:' + esc(c.c) + '"></i><span>' + esc(c.n) + '</span></div>';
        }).join('') + '</div></div></div>');
    }

    if (p.features.length) {
      h.push('<section class="lp-sec"><p class="lp-kicker">WHAT WE DO</p><h2 class="lp-h2">촬영은 이렇게 진행됩니다</h2>' +
        '<ol class="lp-ed-list">' + p.features.map(function (f, i) {
          return '<li class="lp-ed-row"><span class="lp-ed-no">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</span><div>' +
            (f.t ? '<p class="lp-ed-t">' + nl2br(f.t) + '</p>' : '') +
            (f.d ? '<p class="lp-ed-d">' + nl2br(f.d) + '</p>' : '') + '</div></li>';
        }).join('') + '</ol></section>');
    }

    h.push(menuSection(p));
    h.push(storySection(p));
    h.push(processSection(p));
    h.push(quoteSection(p));
    h.push(infoSection(p, tel));
    h.push(closingPanel(p, link, tel, 'lp-st-close'));
    h.push(footHtml(p));
    return h.join('');
  }

  /* ── 나머지 8종 — 공통 뼈대 + 테마별 색·글꼴 ─────────────── */
  function genericBody(p, photo, link, tel, opts) {
    var h = [posterHero(p, photo, link, tel)];
    if (p.badges.length) h.push('<div class="lp-badge-row">' + badgesHtml(p) + '</div>');
    if (p.stats.length) h.push('<div class="lp-stats-wrap">' + statsHtml(p) + '</div>');

    h.push(storySection(p));
    h.push(featuresSection(p));
    h.push(processSection(p));
    h.push(carCasesSection(p, opts));
    h.push(menuSection(p));
    h.push(quoteSection(p));
    h.push(infoSection(p, tel));
    h.push(closingPanel(p, link, tel, ''));
    h.push(footHtml(p));
    return h.join('');
  }

  function bodyHtml(raw, opts) {
    var p = normalize(raw);
    var link = ctaHref(p);
    var tel = p.contact.phone ? href(p.contact.phone, 'phone') : '';
    var photo = photoOf(p, opts);
    var layout = layoutOf(p.theme);
    var inner;
    if (layout === 'editorial') inner = editorialBody(p, photo, link, tel, opts);
    else if (layout === 'review') inner = reviewBody(p, photo, link, tel, opts);
    else if (layout === 'checklist') inner = checklistBody(p, photo, link, tel, opts);
    else if (layout === 'studio') inner = studioBody(p, photo, link, tel, opts);
    else inner = genericBody(p, photo, link, tel, opts);
    return '<div class="lp lp--' + layout + '" data-theme="' + p.theme + '">' +
      '<div class="lp-wrap">' + inner + '</div>' + barHtml(p, link, tel) + '</div>';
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
    var themeColor = (THEMES[p.theme] && THEMES[p.theme].bg) || '#FBF7F1';
    return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8" />\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n' +
      '<title>' + esc(title) + '</title>\n' +
      '<meta name="description" content="' + esc(desc) + '" />\n' +
      '<meta name="theme-color" content="' + themeColor + '" />\n' +
      '<meta property="og:title" content="' + esc(title) + '" />\n' +
      '<meta property="og:description" content="' + esc(desc) + '" />\n' +
      '<meta property="og:type" content="website" />\n' +
      (opts.noindex ? '<meta name="robots" content="noindex" />\n' : '') +
      '<link rel="preconnect" href="https://fonts.googleapis.com" />\n' +
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n' +
      '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />\n' +
      '<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css" />\n' +
      '<link rel="stylesheet" href="' + fontHref(p.theme) + '" />\n' +
      '<style>\n' + css() + '\n</style>\n' +
      (opts.mini ? '<style>.lp-bar{display:none!important}body.lp{padding-bottom:24px}' +
        '.lp-poster{min-height:100vh}.lp-poster__in{padding:26px 18px 16px}' +
        '.lp-poster__tag{font-size:14px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
        '.lp-poster__quote{font-size:17px;line-height:1.45}' +
        '.lp--review .lp-poster__from{font-size:10.5px;margin-top:6px}' +
        '.lp--review .lp-poster__tag{display:none}' +
        '.lp--review .lp-poster__eyebrow{display:none}' +
        '.lp-poster__brand{font-size:13px}' +
        '.lp-poster__cta .lp-btn{padding:10px 14px;font-size:12.5px}' +
        '.lp-poster__cta .lp-btn--ghost{display:none}' +
        '.lp-poster__chip{font-size:10.5px;padding:3px 9px}' +
        '.lp-poster__ex{display:none!important}' +
        '@media (max-width:200px){.lp-poster__in{padding:18px 14px 12px}' +
        '.lp-poster__name{font-size:20px;line-height:1.18}' +
        '.lp-poster__eyebrow{font-size:8.5px;letter-spacing:.1em}' +
        '.lp-poster__tag{font-size:11px;line-height:1.5}' +
        '.lp-poster__quote{font-size:14px;line-height:1.45}' +
        '.lp-poster__brand{font-size:10px}' +
        '.lp-poster__chips{gap:4px;margin-top:8px}.lp-poster__chip{font-size:8.5px;padding:2px 6px}' +
        '.lp-poster__cta{margin-top:10px}.lp-poster__cta .lp-btn{font-size:10px;padding:6px 10px}}' +
        '</style>\n' : '') +
      '</head>\n<body class="lp" style="background:' + themeColor + '">\n' +
      bodyHtml(p, { baseUrl: opts.baseUrl || location.href }) + '\n</body>\n</html>';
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
      trust_image: S(b.trust_image).trim(),
      trust_caption: S(b.trust_caption).trim(),
      process_title: S(b.process_title).trim() || '진행 절차',
      process_note: S(b.process_note).trim(),
      process_steps: A(b.process_steps).map(function (st) {
        st = O(st);
        return { t: S(st.t || st.title).trim(), d: S(st.d || st.text).trim(), image: S(st.image).trim() };
      }).filter(function (st) { return st.t || st.d || st.image; }).slice(0, 6),
      car_cases: A(b.car_cases).map(function (c) {
        c = O(c);
        var src = O(c.shots);
        var shots = {};
        CAR_SLOTS.forEach(function (slot) { shots[slot.k] = S(src[slot.k]).trim(); });
        return { title: S(c.title).trim(), price: S(c.price).trim(), note: S(c.note).trim(), shots: shots };
      }),
      story: {
        title: b.no_differentiator ? '우리 가게 이야기' : '우리가 이렇게 하는 이유',
        body: b.no_differentiator ? (S(b.tagline).trim() || '') : S(b.differentiator).trim()
      },
      features: (preset ? preset.features : []).slice(0, 3),
      menu: menu.slice(0, 4),
      menu_note: b.price_on_request ? '가격은 상담 후에 알려 드려요' : '',
      menu_title: MENU_TITLES[S(b.category).trim()] || '대표 메뉴와 가격',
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
    CAR_SLOTS: CAR_SLOTS,
    CAR_POS: CAR_POS,
    LP_CATS: LP_CATS,
    examplePhotoUrl: function (theme, opts) { return assetUrl(theme, opts); },
    CTA_TYPES: CTA_TYPES,
    normalize: normalize,
    themeOf: themeOf,
    layoutOf: layoutOf,
    fontHref: fontHref,
    css: css,
    bodyHtml: bodyHtml,
    docHtml: docHtml,
    metaTitle: metaTitle,
    pageDataFromBrief: pageDataFromBrief,
    esc: esc,
    href: href
  };
})();
