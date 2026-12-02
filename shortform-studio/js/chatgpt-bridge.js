/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 🤖 챗GPT 연동 (피클 토큰 0)
   ─────────────────────────────────────────────────────────────
   · 14단계 위자드 답변 / 터진 릴스 요청을, 챗GPT(웹·앱)에 그대로
     붙여넣을 수 있는 '완벽한 프롬프트'로 만들어 줍니다.
     프롬프트 안에 ① 요청 내용 ② 숏폼레시피 마스터 규칙
     ③ 표준 JSON 구조 ④ 자가 검수가 모두 들어갑니다.
   · 챗GPT 답변은 앞뒤 인사말 · ```json 코드펜스 · 잘린 JSON ·
     스마트 따옴표 · 문자열 안 줄바꿈이 섞여 있어도 최대한 뽑아냅니다.
   · 저장은 이 모듈이 하지 않습니다. 앱(app.js)이 넘겨준 save/apply 를
     부르고, 실패하면 그 이유를 화면에 보여 줍니다(DB 구조는 그대로).
   · 웹 스튜디오와 미니앱이 같은 파일을 씁니다.
   ───────────────────────────────────────────────────────────── */
window.ChatGPTBridge = (function () {
  'use strict';

  var CHATGPT_URL = 'https://chatgpt.com/';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function S(v) { return v == null ? '' : String(v); }
  function A(v) { return Array.isArray(v) ? v.filter(function (x) { return x != null && x !== ''; }) : (v == null || v === '' ? [] : [v]); }
  function O(v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function has(v) { return v != null && String(v).trim() !== '' && !(Array.isArray(v) && !v.length); }
  function ui() { return window.StudioUI || {}; }
  function toast(msg, opts) { if (ui().toast) ui().toast(msg, opts); }
  function closeModal() { if (ui().closeModal) ui().closeModal(); }

  /* ── 복사 (막히면 화면의 프롬프트 칸을 직접 고르게) ─────────── */
  function copyText(text, okMsg, focusId) {
    var done = function () { toast(okMsg || '복사했어요'); };
    var fallback = function () {
      var ta = focusId && document.getElementById(focusId);
      if (ta) { try { ta.focus(); ta.select(); } catch (e) {} }
      toast('복사가 막혔어요 · 아래 칸을 길게 눌러 전체 선택한 뒤 복사해 주세요', { warn: true, ms: 4600 });
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fallback);
        return;
      }
    } catch (e) {}
    fallback();
  }

  /* ── 요청 내용 라벨 ─────────────────────────────────────────── */
  var BRIEF_LABELS = [
    ['platform', '플랫폼'],
    ['brand', '업종 · 브랜드'],
    ['topic', '주제 / 소재'],
    ['format', '형식'],
    ['length', '길이'],
    ['audience', '타겟 시청자'],
    ['mind', '고객 속마음 (적어 준 문장)'],
    ['selling', '핵심 소구점'],
    ['hook', '첫 3초 방식'],
    ['appearance', '출연'],
    ['sources', '촬영 소스 · 장소'],
    ['cta', 'CTA'],
    ['tone', '말투'],
    ['reference', '레퍼런스'],
    ['extra', '추가 요청 · 금지 사항']
  ];

  function briefLines(brief) {
    var b = O(brief);
    return BRIEF_LABELS.map(function (p) {
      var v = S(b[p[0]]).trim();
      return '· ' + p[1] + ': ' + (v || '(비어 있음 — 네가 주제에 맞게 합리적으로 정해)');
    }).join('\n');
  }

  function lengthChars(len) {
    var l = S(len);
    if (l.indexOf('15') === 0) return '공백 제외 90~105자';
    if (l.indexOf('45') === 0) return '공백 제외 270~315자';
    if (l.indexOf('60') === 0) return '공백 제외 360~420자';
    return '공백 제외 180~210자';
  }

  /* ── 표준 plan JSON 구조 (README · sample-plan.js 와 같은 모양) ── */
  var PLAN_SCHEMA = [
    '{',
    '  "one_liner": "한 줄 요약 (한 문장)",',
    '  "format": "형식",',
    '  "length": "30초 · 8장면",',
    '  "reference": "@레퍼런스계정 (어떤 장치를 살렸는지)",',
    '  "platform": "인스타그램 릴스",',
    '  "cover_titles": ["릴스 커버 제목 1 (12자 이내)", "릴스 커버 제목 2 (12자 이내)"],',
    '  "customer_mind": "고객이 실제로 하는 말투 그대로 한 문장",',
    '  "summary": {',
    '    "reference_devices": [{ "title": "살린 장치", "reference": "레퍼런스가 한 일", "ours": "내 대본에 어떻게 옮겼는지" }],',
    '    "core_message": "핵심 메시지 한 문장",',
    '    "customer_mind": "고객 속마음 한 문장",',
    '    "selling_points": ["소구점 1 (숫자·근거 포함)", "소구점 2"],',
    '    "hook3s": { "line": "첫 3초 대사", "screen": "첫 3초 화면", "caption": "첫 3초 자막 (10자 이내)" },',
    '    "cta": "마지막 행동 유도 1개",',
    '    "must_inserts": ["꼭 넣을 실제 장면 1", "꼭 넣을 실제 장면 2"],',
    '    "thumbnail": { "main": "썸네일 문구", "sub": "작은 문구" },',
    '    "aspect": "9:16 · 1080×1920 · 30fps · 30초",',
    '    "outro": "마무리 방식 (팔로우 이득형)"',
    '  },',
    '  "hook_candidates": [',
    '    { "type": "손해형", "line": "첫 문장", "screen": "화면", "caption": "자막", "picked": true },',
    '    { "type": "수치형", "line": "첫 문장", "screen": "화면", "caption": "자막", "picked": false },',
    '    { "type": "공감형", "line": "첫 문장", "screen": "화면", "caption": "자막", "picked": false }',
    '  ],',
    '  "script": [',
    '    { "no": 1, "time": "0.0~3.0초", "section": "훅", "line": "대사 (마침표 없이)" },',
    '    { "no": 2, "time": "3.0~10.0초", "section": "공감", "line": "대사" },',
    '    { "no": 3, "time": "10.0~25.0초", "section": "해결", "line": "대사 (팁 + 이유)" },',
    '    { "no": 4, "time": "25.0~30.0초", "section": "마무리", "line": "대사 (이득형 + CTA)" }',
    '  ],',
    '  "caption": "본문 캡션 (줄바꿈 포함, 해시태그 제외)",',
    '  "hashtags": ["#해시태그1", "#해시태그2", "#해시태그3"],',
    '  "thumbnail_guide": { "text": "썸네일 문구", "note": "배치·폰트 안내" },',
    '  "outro_music": { "outro": "마지막 멘트", "music": "배경음악 추천" },',
    '  "shots": [',
    '    { "no": 1, "time": "0.0~3.0초",',
    '      "shoot": { "screen": "화면", "how": "찍는 법", "phone": "폰 설정", "direction": "디렉팅" },',
    '      "edit": { "device": "장치", "cut": "컷", "caption": "자막 (10자 이내)", "effect": "효과", "transition": "전환", "intent": "기획 의도" } }',
    '  ],',
    '  "prep": { "items": ["준비물"], "outfit": "의상", "background": "촬영 배경", "order": ["촬영 순서 1"], "gear": ["장비"] },',
    '  "outsourcing": { "shoot_script": "촬영 외주서 전문", "edit_script": "편집 외주서 전문" },',
    '  "edit_spec": { "size": "9:16 · 1080×1920 · 30fps", "main_font": "메인 폰트", "accent_font": "강조 폰트",',
    '    "caption_rules": ["자막 규칙"], "music": "배경음악", "color": "색감", "cut_transition": "컷·전환·속도", "ending": "엔딩" },',
    '  "review": {',
    '    "hook_checks": [{ "section": "첫 3초", "check": "체크 항목", "ok": true }],',
    '    "selling_point_steps": [{ "step": "1. 항목", "check": "확인 내용" }],',
    '    "references": [{ "account": "@레퍼런스", "description": "레퍼런스 설명",',
    '      "cuts": [{ "cut": "1~2컷", "reference": "레퍼런스에서 한 일", "apply": "내 영상에 옮기기" }], "link": "" }]',
    '  }',
    '}'
  ].join('\n');

  var PLAN_RULES = [
    '1. 고객 속마음 한 문장 — 고객이 실제로 말하는 거친 말투 그대로 적어서 summary.customer_mind에도 넣고, 3~10초 공감 구간 대사로 써',
    '2. 초 단위 리듬(30초) — 0~3초 후킹 / 3~10초 공감 / 10~25초 해결(팁 2~3개, 팁마다 이유 한 줄) / 25~30초 마무리. 15초는 압축, 45·60초는 해결 구간을 늘려',
    '3. 분량 — 대본 대사 전체가 {CHARS} (30초 = 6.5자/초). 넘치면 대사를 빼고, 모자라면 상황·팁을 더해',
    '4. 화면 자막 — 한 줄 10자 이내(최대 14자), 한 화면에 두 줄 넘기지 않기. script·shots의 자막을 모두 이 기준으로 써',
    '5. 릴스 커버 제목 — cover_titles에 2개, 각 12자 이내, 서로 다른 각도(결과형·질문형 등)',
    '6. 마무리 — "팔로우하세요" 대신 팔로우하면 뭘 더 얻는지 한 문장 + CTA 1개만',
    '7. 마침표 금지 — 대사·캡션·요약 문장 끝에 마침표를 찍지 마(숫자·소수점·이모티콘 제외). ? 또는 줄바꿈으로 끝내',
    '8. 첫 1초에 인사·로고·인트로·배경 컷 금지, 첫 문장은 질문이 아닌 단정형, 숫자는 47만처럼 비라운드로',
    '9. 한 영상 한 메시지 — 소구점 1개, CTA 1개. 넓은 팁 10개보다 이 업종·이 매장의 현장 케이스 1개를 깊게',
    '10. 숫자·금액·기간·후기·수상은 실제 확인된 것만. 지어낸 수치·후기·경험담·수익 인증은 0건. 모르면 빼',
    '11. 의료·법률·표시광고 규정 — 100%(효과 문맥)·완치·부작용 없음·무통·보장·최고·최초·유일·무조건·1위·완벽·전후 사진·파격 할인·무조건 승소·승소율·전관 금지',
    '12. AI 티 제거 — 접속어(또한·결론적으로·다양한 측면에서)·지나친 균형(장점도 있지만)·리스트 남용·상투적 마무리(~라고 할 수 있습니다) 금지. 한 문장 15자 안쪽, 동네 단골이 친구에게 말하듯',
    '13. 말투는 요청에 적힌 말투를 그대로 따르고, 대본은 소리 내어 읽었을 때 자연스럽게 이어지게 써',
    '14. 출력이 길어 끊길 것 같으면 문장을 짧게 쓰되 JSON은 반드시 마지막 }까지 닫아'
  ];

  function planPrompt(brief, title) {
    var b = O(brief);
    var len = S(b.length) || '30초';
    var rules = PLAN_RULES.map(function (r) { return r.replace('{CHARS}', lengthChars(len)); }).join('\n');

    return [
      '너는 숏폼 대행사 "숏폼레시피"의 릴스 기획자야. 아래 요청으로 인스타그램 릴스 기획안을 만들어 줘.',
      '설명·인사말 없이 아래 표준 JSON 객체 하나만 출력해. ```json 코드펜스도 쓰지 마.',
      '',
      '■ 기획안 제목: ' + (S(title).trim() || '(네가 정해)'),
      '',
      '■ 요청 내용 (14단계 질문 답변)',
      briefLines(b),
      '',
      '■ 반드시 지킬 규칙 (숏폼레시피 마스터 기준)',
      rules,
      '',
      '■ 출력 JSON 구조 — 키 이름을 그대로 쓰고, 값은 모두 한국어로 채워',
      PLAN_SCHEMA,
      '',
      '■ 쓰고 나서 스스로 검수하고, 통과하지 못한 값은 고친 뒤 출력해',
      '- script의 시간 합이 ' + len + ' 안에 들어오는가 (±0.3초)',
      '- 대본이 ' + lengthChars(len) + '인가',
      '- 마침표 0건, 첫 1초 인사·로고 없음, 자막 10자 이내, 커버 제목 2개(각 12자), 팔로우 이득형 엔딩인가',
      '- 지어낸 숫자·후기 0건이고 광고 규정 금지 표현 0건인가',
      '- shots 배열은 script와 같은 장면 수·같은 시간으로 맞췄는가'
    ].join('\n');
  }

  /* ── 터진 릴스 분석 프롬프트 ────────────────────────────────── */
  var REEL_SCHEMA = [
    '{',
    '  "hook3s": { "line": "첫 3초에 말한 문장 그대로", "screen": "첫 화면에 보이는 것", "caption": "첫 자막", "why": "왜 손을 멈추게 했는지" },',
    '  "scenes": [{ "no": "01", "name": "후킹", "time": "0~3초", "line": "대사·내용", "why": "이 장면의 역할" }],',
    '  "captions": { "lines": ["화면에 남는 자막"], "note": "자막 규칙(위치·길이·속도)" },',
    '  "sound": { "voice": "내레이션·현장음", "bgm": "BGM 분위기·볼륨", "sfx": "효과음", "note": "" },',
    '  "comments": { "summary": "댓글에서 반복된 반응", "top": ["대표 댓글 1", "대표 댓글 2"] },',
    '  "verdict": "왜 터졌는지 한 줄 결론",',
    '  "drafts": [{ "cat": "업종", "topic": "우리 업종으로 바꾼 주제", "format": "알려 주기", "length": "30초", "hook": "손해형", "angle": "적용 포인트" }],',
    '  "metrics": { "views": "", "likes": "", "comments": "", "followers": "" }',
    '}'
  ].join('\n');

  function metricLine(m) {
    m = O(m);
    var out = [
      m.likes && ('좋아요 ' + m.likes),
      m.comments && ('댓글 ' + m.comments),
      m.followers && ('팔로워 ' + m.followers),
      m.views && ('조회수 ' + m.views)
    ].filter(Boolean).join(' · ');
    return out || '모름 (숫자는 비워 두고 지어내지 마)';
  }

  function reelPrompt(item) {
    var it = O(item);
    return [
      '너는 숏폼 대행사 "숏폼레시피"의 릴스 분석가야. 아래 릴스를 7가지로 뜯어 줘.',
      '설명·인사말 없이 아래 표준 JSON 객체 하나만 출력해. ```json 코드펜스도 쓰지 마.',
      '',
      '■ 분석할 릴스',
      '· 링크: ' + (S(it.url).trim() || '(없음)'),
      '· 업종: ' + (S(it.cat).trim() || '미지정'),
      '· 지표: ' + metricLine(it.metrics),
      '· 사용자 메모 / 릴스 본문 캡션: ' + (S(it.note).trim() || '(비어 있음)'),
      '',
      '■ 반드시 지킬 규칙',
      '1. 링크를 열 수 없을 때 분석 방법 (최우선 지침):',
      '   - 인스타그램 링크를 직접 열거나 재생할 수 없는 경우, 사용자가 함께 첨부한 【영상 캡처 이미지(첫 3초 화면, 자막 화면, 댓글창 등)】와 【사용자 메모에 적힌 본문 캡션·대사 내용】을 꼼꼼하게 읽어 분석을 완성해',
      '   - 캡처 이미지 속의 자막 텍스트, 인물의 행동·소품, 댓글 반응을 그대로 읽어 추출하고, 본문 캡션에 적힌 설명과 팁을 활용해 7가지를 정확하게 채워',
      '   - 이미지나 메모로도 절대 확인할 수 없는 값만 빈 문자열("")로 두고, 지어내지 마',
      '2. 조회수는 공개 지표로 확정할 수 없으면 비워 두고 "확인 불가/비공개"로 둔다. 숫자를 지어내지 마',
      '3. 터졌는지 판단은 (좋아요+댓글) ÷ 팔로워 반응으로 한다',
      '4. 장면은 초 단위로 나누고 각 장면의 역할(후킹·공감·해결·마무리)을 적는다',
      '5. 왜 터졌는지는 한 줄로, 확인된 근거만으로 쓴다',
      '6. 업종별 초안(drafts)은 이 업종 고객이 바로 쓸 수 있게 주제·형식·길이·훅 유형·적용 포인트까지 적는다',
      '7. 레퍼런스의 문장·사례를 그대로 베끼지 말고 구조만 가져온다',
      '8. 대사·요약 문장 끝에 마침표를 찍지 마(숫자·소수점 제외). 말하듯 써',
      '',
      '■ 출력 JSON 구조 — 키 이름을 그대로 쓰고, 값은 모두 한국어로 채워',
      REEL_SCHEMA,
      '',
      '■ 쓰고 나서 스스로 검수해',
      '- 첨부된 이미지나 본문 캡션의 핵심 내용이 빠짐없이 반영되었는가',
      '- 확인하지 못한 값이 남아 있지 않은가 (모르면 빈 문자열)',
      '- scenes의 시간이 실제 영상 길이와 맞는가',
      '- drafts에 지어낸 후기·수치가 없는가'
    ].join('\n');
  }

  /* ── JSON 뽑아내기 (코드펜스·인사말·잘림·스마트따옴표 대응) ── */
  function stripJunk(s) {
    return S(s).replace(/^\uFEFF/, '').replace(/[\u200B-\u200D\uFEFF]/g, '');
  }

  function fenceBlocks(s) {
    var out = [], re = /```[a-zA-Z0-9_-]*[ \t]*\r?\n?([\s\S]*?)```/g, m;
    while ((m = re.exec(s))) out.push(m[1]);
    return out;
  }

  /* 첫 { 또는 [ 부터 짝이 맞는 끝까지. 끝을 못 찾으면 closed:false(잘림) */
  function scanJson(s) {
    var start = -1, i, j;
    for (i = 0; i < s.length; i++) {
      if (s[i] === '{' || s[i] === '[') { start = i; break; }
    }
    if (start < 0) return null;
    var stack = [], inStr = false, esc2 = false;
    for (j = start; j < s.length; j++) {
      var ch = s[j];
      if (inStr) {
        if (esc2) esc2 = false;
        else if (ch === '\\') esc2 = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '{' || ch === '[') stack.push(ch);
      else if (ch === '}' || ch === ']') {
        stack.pop();
        if (!stack.length) return { text: s.slice(start, j + 1), closed: true };
      }
    }
    return { text: s.slice(start), closed: false };
  }

  /* 문자열 안에 그대로 들어온 줄바꿈을 \n 으로 바꿔 준다 (JSON.parse 실패 원인 1위) */
  function fixRawNewlines(t) {
    var out = '', inStr = false, esc2 = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (inStr) {
        if (esc2) { esc2 = false; out += ch; continue; }
        if (ch === '\\') { esc2 = true; out += ch; continue; }
        if (ch === '"') { inStr = false; out += ch; continue; }
        if (ch === '\n') { out += '\\n'; continue; }
        if (ch === '\r') { continue; }
        if (ch === '\t') { out += '\\t'; continue; }
        out += ch;
        continue;
      }
      if (ch === '"') { inStr = true; }
      out += ch;
    }
    return out;
  }

  function repairJson(t) {
    return fixRawNewlines(t)
      .replace(/,\s*([}\]])/g, '$1')
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2018\u2019]/g, "'");
  }

  function attempt(text) {
    var t = stripJunk(text).trim();
    if (!t) return null;
    try { return { ok: true, value: JSON.parse(t) }; } catch (e) {}
    var fixed = repairJson(t);
    if (fixed !== t) {
      try { return { ok: true, value: JSON.parse(fixed) }; } catch (e) {}
    }
    return null;
  }

  function parseLoose(raw) {
    var s = stripJunk(raw).trim();
    if (!s) return { ok: false, error: '붙여넣은 내용이 비어 있어요' };

    var candidates = [s];
    fenceBlocks(s).forEach(function (b) { candidates.push(b); });
    var scan = scanJson(s);
    if (scan && scan.closed) candidates.push(scan.text);
    fenceBlocks(s).forEach(function (b) {
      var sc = scanJson(b);
      if (sc && sc.closed) candidates.push(sc.text);
    });

    for (var i = 0; i < candidates.length; i++) {
      var r = attempt(candidates[i]);
      if (r && r.ok) return { ok: true, value: r.value };
    }

    if (scan && !scan.closed) {
      return {
        ok: false,
        error: '챗GPT 답변이 중간에 끊긴 것 같아요 · 챗GPT에 "마저 이어서 JSON 끝까지 써줘"라고 보낸 뒤, 이어지는 부분까지 함께 붙여넣어 주세요'
      };
    }
    return {
      ok: false,
      error: 'JSON 형식이 깨졌어요 · 챗GPT 답변에서 { 부터 마지막 } 까지만 다시 복사해 붙여넣어 주세요'
    };
  }

  var PLAN_KEYS = ['one_liner', 'summary', 'script', 'hook_candidates', 'shots', 'cover_titles', 'caption', 'outsourcing', 'edit_spec', 'prep'];
  var REEL_KEYS = ['hook3s', 'hook', 'scenes', 'steps', 'captions', 'sound', 'audio', 'comments', 'verdict', 'drafts', 'analysis'];

  function hasAny(obj, keys) {
    for (var i = 0; i < keys.length; i++) if (has(obj[keys[i]])) return true;
    return false;
  }

  function validate(value, mode) {
    var obj = value;
    if (Array.isArray(obj)) obj = obj[0];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, error: 'JSON은 { } 모양 객체여야 해요 · 대괄호 [ ] 로 시작하는 목록은 저장할 수 없어요' };
    }
    if (mode === 'plan') {
      if (!hasAny(obj, PLAN_KEYS) && O(obj.plan) && hasAny(O(obj.plan), PLAN_KEYS)) obj = obj.plan;
      if (!hasAny(obj, PLAN_KEYS)) {
        return { ok: false, error: '기획안 모양이 아니에요 · one_liner·summary·script 같은 키가 하나도 없어요. 챗GPT에 "표준 plan JSON 구조 그대로 다시 써줘"라고 해 주세요' };
      }
      return { ok: true, value: obj };
    }
    if (O(obj.analysis) && hasAny(O(obj.analysis), REEL_KEYS)) obj = obj.analysis;
    if (!hasAny(obj, REEL_KEYS)) {
      return { ok: false, error: '분석 결과 모양이 아니에요 · hook3s·scenes·verdict 같은 키가 하나도 없어요. 챗GPT에 "표준 분석 JSON 구조 그대로 다시 써줘"라고 해 주세요' };
    }
    return { ok: true, value: obj };
  }

  function parseAnswer(raw, mode) {
    var r = parseLoose(raw);
    if (!r.ok) return r;
    return validate(r.value, mode);
  }

  /* ── 읽은 결과를 한 줄로 알려 주기 ─────────────────────────── */
  function describePlan(p) {
    var parts = [];
    var script = A(p.script);
    var lines = script.map(function (x) { return S(O(x).line || x); }).join(' ');
    var chars = lines.replace(/\s/g, '').length;
    if (script.length) parts.push('대본 ' + script.length + '장면 · 공백 제외 ' + chars + '자');
    var covers = A(p.cover_titles);
    if (covers.length) parts.push('커버 제목 ' + covers.length + '개');
    var hooks = A(p.hook_candidates).length;
    if (hooks) parts.push('훅 후보 ' + hooks + '개');
    if (A(p.shots).length) parts.push('촬영표 ' + A(p.shots).length + '장면');
    return parts.join(' · ') || '저장할 수 있는 기획안이에요';
  }

  function describeReel(a) {
    var parts = [];
    var scenes = A(a.scenes).length || A(a.steps).length;
    if (scenes) parts.push('장면 ' + scenes + '개');
    if (A(a.drafts).length) parts.push('업종별 초안 ' + A(a.drafts).length + '개');
    if (has(a.verdict)) parts.push('한 줄 결론 있음');
    var caps = a.captions;
    var n = Array.isArray(caps) ? caps.length : (typeof caps === 'string' ? caps.split('\n').length : A(O(caps).lines).length);
    if (n) parts.push('자막 ' + n + '줄');
    return parts.join(' · ') || '저장할 수 있는 분석 결과예요';
  }

  /* ── 화면 ──────────────────────────────────────────────────── */
  var state = { mode: 'plan', step: 1, prompt: '', opts: null, busy: false };

  function openPlan(opts) {
    state.mode = 'plan';
    state.opts = opts || {};
    state.prompt = planPrompt(state.opts.brief, state.opts.title);
    state.step = 1;
    show();
  }

  function openReel(opts) {
    state.mode = 'reel';
    state.opts = opts || {};
    state.prompt = reelPrompt(state.opts.item);
    state.step = 1;
    show();
  }

  function show() {
    if (!ui().openModal) {
      toast('화면을 불러오지 못했어요 · 새로고침해 주세요', { warn: true });
      return;
    }
    ui().openModal({
      title: state.mode === 'plan' ? '🤖 챗GPT로 기획안 뽑기' : '🤖 챗GPT로 릴스 분석하기',
      sub: '피클 토큰 0 · 챗GPT(웹·앱)에 붙여넣고, 답을 다시 여기 넣으면 바로 저장돼요',
      body: '<div id="cgb-wrap">' + stepHtml() + '</div>',
      foot: '<button class="btn btn--ghost btn--sm" data-close="1">닫기</button>'
    });
    bindStep();
  }

  function refresh() {
    var w = document.getElementById('cgb-wrap');
    if (w) w.innerHTML = stepHtml();
    bindStep();
  }

  function stepperHtml() {
    return '<div class="cgb-steps">' +
      '<span class="cgb-step' + (state.step === 1 ? ' is-on' : ' is-done') + '"><b>1</b> 프롬프트 복사 → 챗GPT</span>' +
      '<span class="cgb-arrow">→</span>' +
      '<span class="cgb-step' + (state.step === 2 ? ' is-on' : '') + '"><b>2</b> 답 붙여넣기 → 저장</span>' +
    '</div>';
  }

  function step1Html() {
    var isPlan = state.mode === 'plan';
    var chips = isPlan
      ? ['피클 토큰 0', '14단계 답변 반영', '마스터 규칙 14개', 'JSON 구조 고정']
      : ['피클 토큰 0', '7가지 분석 구조', '지표 원칙 포함', 'JSON 구조 고정'];
    return stepperHtml() +
      '<p class="cgb-lead">' +
        (isPlan
          ? '아래 프롬프트에는 <b>14단계에 적은 내용</b>과 숏폼레시피 마스터 규칙, 표준 JSON 구조가 모두 들어 있어요. 복사해서 챗GPT에 붙여넣고, 나온 답을 2단계에 그대로 넣어 주세요'
          : '아래 프롬프트에는 <b>릴스 링크·업종·지표</b>와 7가지 분석 구조, 지표 원칙이 모두 들어 있어요. 복사해서 챗GPT에 붙여넣고, 나온 답을 2단계에 그대로 넣어 주세요') +
      '</p>' +
      '<div class="cgb-tokens">' + chips.map(function (c) {
        return '<span class="pill pill--line">' + esc(c) + '</span>';
      }).join('') + '</div>' +
      '<label class="cgb-label">복사할 프롬프트 <span>(' + state.prompt.length.toLocaleString('ko-KR') + '자)</span></label>' +
      '<textarea class="textarea cgb-prompt" id="cgb-prompt" readonly spellcheck="false">' + esc(state.prompt) + '</textarea>' +
      '<div class="cgb-actions">' +
        '<button class="btn btn--primary" data-cgb="copy">📋 프롬프트 복사</button>' +
        '<a class="btn btn--soft" data-cgb="copy-open" href="' + CHATGPT_URL + '" target="_blank" rel="noopener">↗️ 복사하고 챗GPT 열기</a>' +
        '<button class="btn btn--line" data-cgb="next">답 붙여넣으러 가기 →</button>' +
      '</div>' +
      (isPlan
        ? '<p class="cgb-hint">챗GPT가 답을 다 못 쓰고 끊기면 <b>“마저 이어서 JSON 끝까지 써줘”</b>라고 한 번 더 보낸 뒤, 이어지는 부분까지 붙여넣어 주세요</p>'
        : '<p class="cgb-hint">💡 <b>챗GPT 분석 꿀팁:</b> 챗GPT는 링크를 직접 열지 못하니, 챗GPT 대화창에 <b>프롬프트 붙여넣기 + 릴스 화면 캡처(첫 컷·자막)나 본문 캡션</b>을 함께 올려주시면 7가지를 훨씬 정확하게 분석해 줘요!</p>');
  }

  function step2Html() {
    var isPlan = state.mode === 'plan';
    return stepperHtml() +
      '<p class="cgb-lead">챗GPT가 준 답을 그대로 붙여넣으세요 · 앞뒤 인사말이나 <b>```json</b> 코드펜스가 섞여 있어도 알아서 뽑아요</p>' +
      '<label class="cgb-label">' + (isPlan ? '챗GPT 답변 (plan JSON)' : '챗GPT 답변 (분석 JSON)') + '</label>' +
      '<textarea class="textarea cgb-prompt cgb-json" id="cgb-json" spellcheck="false" placeholder="챗GPT 답변을 여기에 붙여넣으세요&#10;&#10;{ 로 시작하는 JSON 전체를 넣어 주세요"></textarea>' +
      '<div class="cgb-status" id="cgb-status">아직 비어 있어요 · 붙여넣으면 바로 확인해 드려요</div>' +
      '<div class="cgb-actions">' +
        '<button class="btn btn--line" data-cgb="prev">← 프롬프트로</button>' +
        '<button class="btn btn--primary" data-cgb="save">✨ ' + (isPlan ? '스튜디오 기획안으로 저장하기' : '분석 결과로 저장하기') + '</button>' +
      '</div>' +
      '<p class="cgb-hint">저장하면 ' + (isPlan
        ? '이 기획안이 <b>완료됨</b>으로 바뀌고 기획안·촬영편집·외주서·검수 화면이 바로 열려요'
        : '이 릴스가 <b>분석 완료</b>로 바뀌고 7가지가 바로 열려요') + '</p>';
  }

  function stepHtml() {
    return state.step === 1 ? step1Html() : step2Html();
  }

  function bindStep() {
    var ta = document.getElementById('cgb-json');
    if (ta) { ta.addEventListener('input', updateStatus); updateStatus(); }
  }

  function statusEl() { return document.getElementById('cgb-status'); }

  function updateStatus() {
    var el = statusEl();
    var ta = document.getElementById('cgb-json');
    if (!el || !ta) return;
    var raw = S(ta.value).trim();
    if (!raw) {
      el.className = 'cgb-status';
      el.textContent = '아직 비어 있어요 · 붙여넣으면 바로 확인해 드려요';
      return;
    }
    var r = parseAnswer(raw, state.mode);
    if (!r.ok) {
      el.className = 'cgb-status is-bad';
      el.textContent = r.error;
      return;
    }
    el.className = 'cgb-status is-ok';
    el.textContent = '✅ 읽었어요 · ' + (state.mode === 'plan' ? describePlan(r.value) : describeReel(r.value));
  }

  function showError(msg) {
    var el = statusEl();
    if (el) {
      el.className = 'cgb-status is-bad';
      el.textContent = msg;
      try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    } else {
      toast(msg, { warn: true, ms: 5200 });
    }
  }

  function goStep(n) {
    state.step = n;
    refresh();
    var w = document.getElementById('cgb-wrap');
    if (w) { try { w.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }
  }

  async function save() {
    if (state.busy) return;
    var ta = document.getElementById('cgb-json');
    var raw = S(ta && ta.value).trim();
    if (!raw) { showError('붙여넣은 내용이 없어요 · 챗GPT 답변을 먼저 넣어 주세요'); return; }

    var r = parseAnswer(raw, state.mode);
    if (!r.ok) { showError(r.error); return; }

    var btn = document.querySelector('[data-cgb="save"]');
    var label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '저장하는 중…'; }
    state.busy = true;

    var res;
    try {
      if (state.mode === 'plan') {
        res = await state.opts.save(r.value);
      } else {
        res = { ok: !!state.opts.apply(r.value) };
      }
    } catch (e) {
      res = { ok: false, error: (e && e.message) || '저장 중에 문제가 났어요' };
    }

    state.busy = false;
    if (btn) { btn.disabled = false; btn.textContent = label; }

    if (!res || !res.ok) {
      showError((res && res.error) || '저장하지 못했어요 · 잠시 뒤 다시 시도해 주세요');
      return;
    }

    closeModal();
    if (state.opts.onSaved) {
      try { state.opts.onSaved(res.row || null); } catch (e) {}
    }
  }

  /* ── 이벤트 ────────────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var el = t.closest('[data-cgb]');
    if (!el) return;
    var act = el.getAttribute('data-cgb');

    if (act === 'copy') {
      e.preventDefault();
      copyText(state.prompt, '프롬프트를 복사했어요 · 챗GPT에 붙여넣어 주세요', 'cgb-prompt');
      return;
    }
    if (act === 'copy-open') {
      /* 복사와 동시에 챗GPT 열기 — 링크 이동은 그대로 두고 복사만 먼저 */
      copyText(state.prompt, '프롬프트를 복사했어요 · 챗GPT에서 Ctrl+V로 붙여넣어 주세요', 'cgb-prompt');
      return;
    }
    if (act === 'next') { e.preventDefault(); goStep(2); return; }
    if (act === 'prev') { e.preventDefault(); goStep(1); return; }
    if (act === 'save') { e.preventDefault(); save(); return; }
  });

  return {
    openPlan: openPlan,
    openReel: openReel,
    planPrompt: planPrompt,
    reelPrompt: reelPrompt,
    parseAnswer: parseAnswer,
    parseLoose: parseLoose
  };
})();
