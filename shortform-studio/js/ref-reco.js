/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 따라 할 수 있는 레퍼런스 추천
   ─────────────────────────────────────────────────────────────
   · 업종 · 손님 유형 · 영상 종류 · 말투를 받아서
     REEL_REFS 중 지금 조건에 가장 가까운 후보 3개를 골라 줍니다.
   · 카드마다 [추천 이유] [따라 하기 쉬운 정도] [필요한 촬영 조건] 표시
     [다른 후보 다시 추천받기] 로 다음 후보를 순환합니다.
   · [이 후보로 채우기] 를 누르면 'reco:apply' 이벤트가 나가고,
     기획 위자드(app.js) 또는 레퍼런스 화면(reel-library.js)이 받아
     기획안 입력칸에 바로 채웁니다. 채운 뒤에도 그대로 수정할 수 있어요.
   ───────────────────────────────────────────────────────────── */
window.RefReco = (function () {
  'use strict';

  var DATA = window.REEL_REFS || { categories: ['전체'], refs: [] };
  var REFS = DATA.refs || [];
  var CATS = DATA.categories || ['전체'];

  /* 유형(전문직·업종별 형식) — 화면 필터와 카드 배지에 씁니다 */
  var TYPES = ['전체', '정면 토킹형', '시리즈형', '소비자 가이드형', '전후 비교형',
    '현장 토킹형', '매물 가격 질문형', '사례·증거형', '기준 알려주기형', '비교·수치형', '꿀팁형', '비밀형'];

  var PERSONAS = ['전체', '상담을 망설이는 고객', '진료를 망설이는 환자', '중고차 매매상',
    '인테리어 견적 비교 고객', '예비 신혼부부', '30~40대 엄마', '자영업자', '20대 직장인',
    '네일·뷰티 손님', '카페 단골', '운동 입문자'];

  /* ── 레퍼런스별 추천 데이터 ──────────────────────────────────
     ease: 따라 하기 쉬운 정도 (쉬움 / 보통 / 도전)
     shoot: 필요한 촬영 조건 (사람·장소·소품·주의)
     persona: 이 레퍼런스가 잘 맞는 손님 유형
     why: 이 후보를 추천하는 한 줄 이유                        */
  var META = {
    'flower-name': {
      ease: '쉬움', shoot: '꽃 한 단(3종) · 계산대 · 손 인서트 · 매장 조명',
      persona: ['예비 신혼부부', '꽃 선물을 고민하는 20~40대', '동네 꽃집 단골'],
      why: '꽃 이름을 모르는 손님에게 "상태 보는 법"을 알려 주는 구조라, 전문 지식 없이 손으로 보여 줄 수 있어요.'
    },
    'coupang-snack': {
      ease: '쉬움', shoot: '제품 3개 · 탁자 · 개당 가격 계산 화면',
      persona: ['20대 직장인', '자취생', '가성비를 찾는 20~40대'],
      why: '숫자 하나(개당 가격)만 바꿔 말하면 되는 형식이라 첫 영상으로 부담이 없어요.'
    },
    'meal-kit': {
      ease: '쉬움', shoot: '밀키트 1개 · 냄비 · 20초 안에 3컷',
      persona: ['20대 직장인', '1인 가구', '가성비를 찾는 20~30대'],
      why: '"그냥 하지 마세요 → 이렇게 하세요" 두 컷이면 끝나는 가장 짧은 구조예요.'
    },
    'americano-cost': {
      ease: '보통', shoot: '종이와 펜 · 원가표 · 카운터 · 매장 배경',
      persona: ['카페 단골', '자영업자', '창업 준비생'],
      why: '가격 이야기를 원가로 풀어 댓글이 붙는 형식이에요. 실제 원가표를 종이에 적어야 힘이 생깁니다.'
    },
    'cafe-owner-menu': {
      ease: '쉬움', shoot: '바리스타 손 · 드립 · 메뉴판 · 매장 안',
      persona: ['카페 단골', '자영업자'],
      why: '우리 가게의 진짜 기준 하나만 말하면 되는 비밀형 훅이라 촬영이 간단해요.'
    },
    'nail-removing': {
      ease: '보통', shoot: '손톱 단면 클로즈업 · 파일·드릴 · 매장 조명 · 손 모델',
      persona: ['네일·뷰티 손님', '손톱이 얇아진 20~40대'],
      why: '"리무빙"이라는 손님이 놓치는 원인을 짚어서, 시술 전 상담 문의로 잘 이어져요.'
    },
    'back-pain': {
      ease: '보통', shoot: '원장 정면 · 종이와 펜 · 진료실 · 치료 장면 없이',
      persona: ['진료를 망설이는 환자', '허리 통증이 있는 30~60대'],
      why: '흔한 오해를 "언제까지가 맞는지" 경계로 풀어 주는 의료 가이드형이에요.'
    },
    'clinic-guide': {
      ease: '보통', shoot: '상담실 · 확인표 다섯 칸 · 정면 토킹 · 손으로 세기',
      persona: ['진료를 망설이는 환자', '피부과 시술을 고민하는 20~40대', '가격 비교 중인 고객'],
      why: '병원 홍보가 아니라 손님이 물어볼 것을 대신 정리해 주는 형식이라 저장과 문의가 함께 붙어요.'
    },
    'papering-quote': {
      ease: '보통', shoot: '견적서 2장 · 실측 줄자 · 시공 현장',
      persona: ['인테리어 견적 비교 고객', '예비 신혼부부', '이사 준비 중인 30~40대'],
      why: '견적서 두 장을 나란히 놓고 빠진 항목을 짚는 장면 하나로 신뢰가 만들어져요.'
    },
    'papering-cost': {
      ease: '보통', shoot: '견적서 · 자재 샘플 · 현장 · 계산 과정',
      persona: ['인테리어 견적 비교 고객', '아파트 리모델링을 준비하는 집주인'],
      why: '총액을 항목으로 쪼개 보여 주는 숫자형이라, 견적을 비교 중인 손님이 끝까지 봐요.'
    },
    'interior-beforeafter': {
      ease: '쉬움', shoot: '같은 자리·같은 각도 전후 · 문틀에 기대 세우기 · 같은 시간대 조명',
      persona: ['인테리어 견적 비교 고객', '리모델링을 고민하는 30~50대', '예비 신혼부부'],
      why: '사진 두 장이 전부인 형식이라 준비물이 가장 적고, 시공 사례를 그대로 증명할 수 있어요.'
    },
    'divorce-consult': {
      ease: '도전', shoot: '조용한 상담실 · 정면 토킹 · 40초 한 호흡 · 표정 관리',
      persona: ['상담을 망설이는 고객', '이혼을 고민하는 30~50대'],
      why: '감정이 실리는 주제라 대본을 외우고 찍어야 해요. 대신 상담 문의로 가장 잘 이어지는 구조입니다.'
    },
    'lawyer-facetalk': {
      ease: '보통', shoot: '사무실 책상 · 정면 카메라 · 30초 한 호흡 · 책상 위 종이 3장',
      persona: ['상담을 망설이는 고객', '법률 상담을 고민하는 30~50대'],
      why: '얼굴과 목소리만으로 신뢰를 만드는 정면 토킹형이라, 편집 없이 한 번에 찍을 수 있어요.'
    },
    'lawyer-series': {
      ease: '도전', shoot: '같은 자리·같은 옷으로 3편 이상 · 시리즈 기획표 · 예고 자막',
      persona: ['상담을 망설이는 고객', '법률 정보를 계속 찾는 고객'],
      why: '한 편보다 세 편을 한 번에 찍는 계획이 필요하지만, 저장·팔로우가 가장 잘 붙는 형식이에요.'
    },
    'certified-mail': {
      ease: '쉬움', shoot: '등기부등본 출력물 · 서류 봉투 · 책상 · 손 인서트',
      persona: ['상담을 망설이는 고객', '자영업자', '내용증명을 준비하는 일반인'],
      why: '서류 한 장을 손으로 짚는 것만으로 설명이 되는, 준비물이 가장 적은 전문직 형식이에요.'
    },
    'export-order': {
      ease: '보통', shoot: '서류 순서도 종이 · 사무실 · 손 · 순서 4단계',
      persona: ['중고차 매매상', '수출이 처음인 사업자'],
      why: '절차를 순서도 하나로 보여 주면 캡처·저장이 붙어요. 수출처럼 순서가 중요한 업종에 잘 맞습니다.'
    },
    'export-margin': {
      ease: '보통', shoot: '매물 1대 · 계산기 · 항구 배경 · 계산 과정 화면',
      persona: ['중고차 매매상', '수출 견적을 비교하는 사업자'],
      why: '가격 계산 과정을 다 보여 주는 형식이라 견적 상담으로 자연스럽게 이어져요.'
    },
    'car-lot-talk': {
      ease: '쉬움', shoot: '매물 앞 현장 · 휴대폰 세로 · 야외 소음 대비 자막',
      persona: ['중고차 매매상', '중고차를 사러 온 30~50대'],
      why: '매물 앞에서 세로로 찍기만 하면 되는 현장 토킹형이라, 오늘 바로 찍을 수 있어요.'
    },
    'usedcar-price': {
      ease: '보통', shoot: '매물 1대 · 계기판 · 가격표 · 전면/측면/계기판/엔진룸 4컷',
      persona: ['중고차 매매상', '중고차 가격이 궁금한 20~50대'],
      why: '"왜 이 가격인지" 네 가지로 답하는 형식이라, 매물 사진 4컷만 있으면 견적 문의가 붙어요.'
    },
    'pilates-6m': {
      ease: '쉬움', shoot: '회원 동의 사진 · 스튜디오 · 전후 비교 컷 · 인터뷰 10초',
      persona: ['운동 입문자', '필라테스·헬스 회원', '자세를 고민하는 30~50대'],
      why: '효과 자랑 대신 "포기하고 싶었던 시점"을 말하는 후기형이라 공감이 붙어요.'
    },
    'reels-3m': {
      ease: '쉬움', shoot: '책상 · 노트북 · 기획 노트 · 촬영 루틴 장면',
      persona: ['자영업자', '숏폼을 시작하려는 1인 사업자'],
      why: '실패를 먼저 말하는 후기형이라, 처음 시작하는 사람에게 가장 부담이 적어요.'
    }
  };

  /* ── 유틸 ──────────────────────────────────────────────────── */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function S(v) { return v == null ? '' : String(v); }
  function norm(v) { return S(v).toLowerCase().replace(/\s+/g, ''); }
  function byId(id) {
    for (var i = 0; i < REFS.length; i++) if (REFS[i].id === id) return REFS[i];
    return null;
  }
  function meta(id) { return META[id] || {}; }
  function typeOf(ref) { return S(ref.subType) || S(meta(ref.id).proType) || '기준 알려주기형'; }
  function typeCounts() {
    var out = { '전체': REFS.length };
    REFS.forEach(function (r) { var t = typeOf(r); out[t] = (out[t] || 0) + 1; });
    return out;
  }

  /* 업종 이름·브랜드 문장에서 레퍼런스 분류를 찾습니다 */
  var CAT_RULES = [
    ['전문직·상담', ['변호사', '법률', '법무', '법무사', '세무', '세무사', '노무', '노무사', '회계', '특허', '상담사무소']],
    ['의료·병원', ['병원', '의원', '한의원', '피부과', '성형외과', '치과', '의사', '원장', '진료', '클리닉']],
    ['인테리어·시공', ['인테리어', '도배', '장판', '강마루', '시공', '리모델링', '줄눈', '창호']],
    ['자동차·수출', ['중고차', '수출', '매매상', '자동차', '차량', '카센터', '정비', '딜러']],
    ['외식·카페', ['카페', '식당', '레스토랑', '베이커리', '빵집', '커피', '디저트']],
    ['뷰티', ['네일', '뷰티', '피부관리', '왁싱', '속눈썹', '헤어', '미용실']],
    ['꽃집·플라워', ['꽃집', '플라워', '꽃다발', '꽃배달', '화훼']],
    ['운동·생활', ['필라테스', '요가', '헬스', 'PT', '크로스핏', '수영', '스튜디오']],
    ['교육·클래스', ['클래스', '학원', '아카데미', '교육', '레슨', '공방']],
    ['식품·커머스', ['스마트스토어', '쇼핑몰', '식품', '간식', '밀키트', '제품', '커머스']]
  ];
  function detectCategory(text) {
    var t = norm(text);
    if (!t) return '';
    for (var i = 0; i < CAT_RULES.length; i++) {
      var words = CAT_RULES[i][1];
      for (var j = 0; j < words.length; j++) {
        if (t.indexOf(norm(words[j])) >= 0) return CAT_RULES[i][0];
      }
    }
    return '';
  }

  var RELATED = {
    '전문직·상담': ['의료·병원'],
    '의료·병원': ['전문직·상담'],
    '뷰티': ['운동·생활'],
    '운동·생활': ['뷰티']
  };

  /* 기획 위자드 답변 → 추천 조건
     후킹 6공식·AD LAB 4패턴 이름을 레퍼런스 톤(5유형+대비형)으로 옮깁니다 */
  var HOOK_TONE = {
    '부정·손해형': '손해형', '손해 경고형': '손해형',
    '호기심형': '비밀형', '내부자 비밀형': '비밀형',
    '숫자·구체형': '수치형',
    '지목형': '지적형', '비교·반전형': '지적형', '본질 재정의형': '지적형',
    'A vs B 대비형': '대비형',
    '비주얼·밈형': '공감형'
  };
  function prefsFromBrief(brief) {
    var b = brief || {};
    var hook = S(b.hook);
    return {
      category: detectCategory([S(b.brand), S(b.topic)].join(' ')),
      persona: '',
      format: S(b.format),
      tone: (!hook || hook === 'AI 추천') ? '' : S(HOOK_TONE[hook] || hook),
      type: ''
    };
  }

  /* ── 점수 ──────────────────────────────────────────────────── */
  function tokensOf(text) {
    return norm(text).split(/[^0-9a-z가-힣]+/).filter(function (w) { return w.length >= 2; });
  }
  function scoreRef(ref, prefs) {
    var m = meta(ref.id);
    var s = 1 + (ref.top ? 2 : 0);
    var reasons = [];

    if (prefs.category) {
      if (ref.cat === prefs.category) {
        s += 42;
        reasons.push('업종(' + ref.cat + ')이 같아서 그대로 참고할 수 있어요');
      } else if ((RELATED[prefs.category] || []).indexOf(ref.cat) >= 0) {
        s += 16;
        reasons.push('가까운 업종(' + ref.cat + ')의 구조라 응용하기 쉬워요');
      }
    }
    if (prefs.type && prefs.type !== '전체') {
      if (typeOf(ref) === prefs.type) {
        s += 34;
        reasons.push(prefs.type + ' 형식이라 장면 구성이 바로 맞아요');
      }
    }
    if (prefs.format && ref.fmt === prefs.format) {
      s += 22;
      reasons.push('영상 종류(' + ref.fmt + ')가 같아 흐름이 비슷해요');
    }
    if (prefs.tone && ref.tone === prefs.tone) {
      s += 14;
      reasons.push('첫 3초 말투(' + ref.tone + ')가 원하는 톤과 맞아요');
    }
    if (prefs.persona && prefs.persona !== '전체') {
      var personas = m.persona || [];
      var exact = personas.some(function (p) { return norm(p).indexOf(norm(prefs.persona)) >= 0; });
      if (exact) {
        s += 20;
        reasons.push('손님 유형(' + prefs.persona + ')에 맞는 사례예요');
      }
    }
    var audience = S(prefs.audience).trim();
    if (audience) {
      var toks = tokensOf(audience);
      var hay = norm((m.persona || []).join(' ') + ' ' + (ref.tags || []).join(' '));
      var hit = null;
      for (var i = 0; i < toks.length; i++) {
        if (hay.indexOf(toks[i]) >= 0) { hit = toks[i]; break; }
      }
      if (hit) {
        s += 12;
        reasons.push('타겟으로 적은 "' + hit + '"와 겹치는 소재예요');
      }
    }
    if (m.ease === '쉬움') s += 3;
    if (m.why && reasons.indexOf(m.why) < 0) reasons.push(m.why);
    if (!reasons.length) reasons.push('비슷한 업종의 구조라 참고하기 좋아요');
    return { ref: ref, score: s, reasons: reasons.slice(0, 3) };
  }

  function ranked(prefs) {
    return REFS.map(function (r) { return scoreRef(r, prefs || {}); })
      .sort(function (a, b) { return b.score - a.score; });
  }

  function recommend(prefs, offset, count) {
    var list = ranked(prefs);
    var n = Math.min(count || 3, list.length);
    var start = list.length ? ((offset || 0) % list.length + list.length) % list.length : 0;
    var out = [];
    for (var i = 0; i < n; i++) out.push(list[(start + i) % list.length]);
    return { items: out, total: list.length, start: start };
  }

  /* ── 화면 상태 (ctx 별) ───────────────────────────────────── */
  var mem = {};
  var rerenders = {};
  function ctxState(ctx) { mem[ctx] = mem[ctx] || { prefs: {}, offset: 0 }; return mem[ctx]; }
  function setRerender(ctx, fn) { rerenders[ctx] = fn; }
  function rerender(ctx) { if (typeof rerenders[ctx] === 'function') rerenders[ctx](); }
  function effectivePrefs(ctx, base) {
    var st = ctxState(ctx);
    var out = {};
    ['category', 'persona', 'format', 'tone', 'type'].forEach(function (k) {
      if (base && base[k]) out[k] = base[k];
      if (st.prefs[k] != null && st.prefs[k] !== '') out[k] = st.prefs[k];
    });
    return out;
  }
  function reset(ctx) { mem[ctx] = { prefs: {}, offset: 0 }; }

  /* ── HTML ──────────────────────────────────────────────────── */
  var FORMATS = ['', '알려 주기', '후기·사례', '비교·반전', '꿀팁', '일상·공감'];
  var TONES = ['', '손해형', '공감형', '지적형', '수치형', '비밀형', '대비형'];

  function easeClass(e) { return e === '쉬움' ? 'is-easy' : (e === '도전' ? 'is-hard' : 'is-mid'); }

  function selectHtml(ctx, key, label, options, cur) {
    return '<label class="reco-field"><span class="reco-field__k">' + esc(label) + '</span>' +
      '<select class="reco-select" data-reco-pref="' + esc(key) + '" data-reco-ctx="' + esc(ctx) + '">' +
      options.map(function (o) {
        var v = typeof o === 'string' ? o : o.v;
        var t = typeof o === 'string' ? (o === '' ? '상관없음' : o) : o.t;
        return '<option value="' + esc(v) + '"' + (S(cur) === S(v) ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') + '</select></label>';
  }

  function cardHtml(item, ctx) {
    var ref = item.ref;
    var m = meta(ref.id);
    var reasons = item.reasons.length ? item.reasons : [m.why || '비슷한 업종의 구조라 참고하기 좋아요'];
    return '<article class="reco-card">' +
      '<div class="reco-card__top">' +
        '<span class="reco-type">' + esc(typeOf(ref)) + '</span>' +
        '<span class="reco-ease ' + easeClass(m.ease) + '">' + esc(m.ease || '보통') + '</span>' +
      '</div>' +
      '<button type="button" class="reco-card__title" data-reco-open="' + esc(ref.id) + '">' + esc(ref.title) + '</button>' +
      '<p class="reco-card__meta">' + esc(ref.cat) + ' · ' + esc(ref.fmt) + ' · ' + esc(ref.len) + '</p>' +
      '<p class="reco-card__hook">' + esc(S(ref.hook).replace(/\n/g, ' ')) + '</p>' +
      '<div class="reco-why"><p class="reco-why__k">추천 이유</p><ul>' +
        reasons.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul></div>' +
      '<p class="reco-shoot"><span class="reco-shoot__k">필요한 촬영 조건</span> ' + esc(m.shoot || '휴대폰 세로 촬영 · 매장 조명') + '</p>' +
      '<div class="reco-card__acts">' +
        '<button type="button" class="btn btn--primary btn--sm" data-reco-apply="' + esc(ref.id) + '" data-reco-ctx="' + esc(ctx) + '">이 후보로 채우기</button>' +
        '<button type="button" class="btn btn--line btn--sm" data-reco-open="' + esc(ref.id) + '">구조 보기</button>' +
      '</div>' +
    '</article>';
  }

  function panelHtml(ctx, basePrefs, opts) {
    opts = opts || {};
    var prefs = effectivePrefs(ctx, basePrefs || {});
    var res = recommend(prefs, ctxState(ctx).offset, opts.count || 3);
    var chips = [];
    if (prefs.category) chips.push(prefs.category);
    if (prefs.persona && prefs.persona !== '전체') chips.push(prefs.persona);
    if (prefs.format) chips.push(prefs.format);
    if (prefs.tone) chips.push(prefs.tone + ' 훅');
    if (prefs.type && prefs.type !== '전체') chips.push(prefs.type);

    var h = '<section class="reco' + (opts.compact ? ' reco--compact' : '') + '" aria-label="레퍼런스 추천">' +
      '<div class="reco__head"><div>' +
        '<p class="reco__eyebrow">따라 하기 쉬운 레퍼런스 추천</p>' +
        '<h3 class="reco__title">지금 조건에 맞는 후보 ' + res.items.length + '개</h3>' +
        '<p class="reco__sub">' + (chips.length ? chips.map(function (c) { return '<span class="reco-chip">' + esc(c) + '</span>'; }).join('') : '<span class="reco-chip reco-chip--none">조건을 고르면 후보가 더 정확해져요</span>') + '</p>' +
      '</div>' +
      '<button type="button" class="btn btn--soft btn--sm" data-reco-next="' + esc(ctx) + '" data-reco-ctx="' + esc(ctx) + '">다른 후보 다시 추천 ↻</button>' +
      '</div>' +
      '<div class="reco-filters">' +
        selectHtml(ctx, 'category', '업종', [''].concat(CATS.filter(function (c) { return c !== '전체'; })), prefs.category || '') +
        selectHtml(ctx, 'persona', '손님 유형', PERSONAS, prefs.persona || '') +
        selectHtml(ctx, 'format', '영상 종류', FORMATS, prefs.format || '') +
        selectHtml(ctx, 'tone', '말투', TONES, prefs.tone || '') +
        selectHtml(ctx, 'type', '레퍼런스 유형', TYPES, prefs.type || '') +
      '</div>' +
      '<div class="reco-grid">' + res.items.map(function (it) { return cardHtml(it, ctx); }).join('') + '</div>' +
      '<p class="hint reco__hint">추천은 구조를 고르는 용도예요 · 대사는 우리 가게 상황으로 다시 써야 합니다 · 후보 ' + (res.start + 1) + '~' + Math.min(res.start + res.items.length, res.total) + ' / ' + res.total + '</p>' +
    '</section>';
    return h;
  }

  /* ── 이벤트 ───────────────────────────────────────────────── */
  function fire(ctx) { rerender(ctx || 'library'); }

  document.addEventListener('click', function (e) {
    var next = e.target.closest('[data-reco-next]');
    if (next) {
      var c1 = next.getAttribute('data-reco-next') || 'library';
      ctxState(c1).offset += 3;
      fire(c1);
      return;
    }
    var apply = e.target.closest('[data-reco-apply]');
    if (apply) {
      var id = apply.getAttribute('data-reco-apply');
      var ref = byId(id);
      if (!ref) return;
      document.dispatchEvent(new CustomEvent('reco:apply', {
        detail: { id: id, ref: ref, ctx: apply.getAttribute('data-reco-ctx') || 'library' }
      }));
      return;
    }
    var open = e.target.closest('[data-reco-open]');
    if (open) {
      var oid = open.getAttribute('data-reco-open');
      var oref = byId(oid);
      if (!oref) return;
      document.dispatchEvent(new CustomEvent('reco:open', { detail: { id: oid, ref: oref } }));
    }
  });

  document.addEventListener('change', function (e) {
    var sel = e.target.closest('[data-reco-pref]');
    if (!sel) return;
    var ctx = sel.getAttribute('data-reco-ctx') || 'library';
    ctxState(ctx).prefs[sel.getAttribute('data-reco-pref')] = sel.value;
    ctxState(ctx).offset = 0;
    fire(ctx);
  });

  return {
    TYPES: TYPES,
    PERSONAS: PERSONAS,
    meta: meta,
    typeOf: typeOf,
    typeCounts: typeCounts,
    detectCategory: detectCategory,
    prefsFromBrief: prefsFromBrief,
    recommend: recommend,
    ranked: ranked,
    panelHtml: panelHtml,
    setRerender: setRerender,
    reset: reset,
    esc: esc
  };
})();
