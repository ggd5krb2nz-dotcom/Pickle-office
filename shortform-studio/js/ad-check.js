/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 의료·법률 광고 규정 & 과장 표현 검수기
   ─────────────────────────────────────────────────────────────
   · 대본 · 캡션 · 요약(핵심 메시지·소구점·첫 3초·썸네일) 문구를
     세 가지 기준으로 실시간 검사합니다.
       ① 의료법·의료광고 주의 표현
       ② 변호사·전문직 광고 규정 주의 표현
       ③ 일반 과장·지어낸 수치/후기 주의 표현
   · 문제가 있으면 경고 배지 + 걸린 문구 하이라이트 + 대체 표현을,
     없으면 "광고 규정·과장 표현 이상 없음" 통과 상태를 보여 줍니다.
   · 규격·촬영 지시문(외주서의 '출연 100%', '밝기 최대', 자막 위치 22% 등)은
     광고 문구가 아니므로 검사 대상에서 뺍니다. ('무엇을 검사하는지' 참고)
   · "…표현은 쓰지 않았습니다"처럼 금지 표현을 언급만 하는 문장은 통과시킵니다.
   ───────────────────────────────────────────────────────────── */
window.AdCheck = (function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function S(v) { return v == null ? '' : String(v); }
  function A(v) { return Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]); }
  function O(v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function trim(v, n) { var s = S(v).trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* ── 검사 기준 ─────────────────────────────────────────────── */
  var CATS = {
    medical: { label: '의료', full: '의료법 · 의료광고', cls: 'medical' },
    legal:   { label: '전문직', full: '변호사법 · 전문직 광고', cls: 'legal' },
    hype:    { label: '과장', full: '표시광고법 · 과장 표현', cls: 'hype' }
  };

  var RULES = [
    /* ① 의료법·의료광고 */
    {
      id: 'med-100', cat: 'medical', level: 2, term: '100%',
      re: /100\s*%|백\s*퍼센트/g,
      ctx: /효과|개선|완치|재생|보습|시술|치료|만족|성공|안전|보장|부작용|피부/,
      why: '의료·미용 광고에서 효과를 100%로 단정하면 근거를 요구받고, 심의에서 문제가 됩니다.',
      alts: ['대부분', '개인차가 있어요', '실제 수치(근거 있을 때)로']
    },
    {
      id: 'med-cure', cat: 'medical', level: 2, term: '완치',
      re: /완치(?:율|됩|했|가\s*능)?|완전히\s*낫|재발\s*(?:없|하지\s*않)|다\s*나았/g,
      why: '완치·재발 없음은 치료 결과를 보장하는 표현이라 의료광고에서 금지됩니다.',
      alts: ['호전', '증상이 나아지는 데 도움', '관리 후 달라질 수 있어요']
    },
    {
      id: 'med-side', cat: 'medical', level: 2, term: '부작용 없음',
      re: /부작용\s*(?:이|은|는|도)?\s*(?:전혀\s*)?없|부작용\s*zero/gi,
      why: '부작용이 없다고 단정하면 소비자를 오인하게 하는 의료광고입니다.',
      alts: ['부작용 가능성은 개인차가 있어요', '다운타임이 있을 수 있어요']
    },
    {
      id: 'med-pain', cat: 'medical', level: 2, term: '무통',
      re: /무통|통증\s*(?:이|은|는)?\s*(?:전혀\s*)?없|하나도\s*안\s*아프|아프지\s*않/g,
      why: '무통·통증 없음은 시술 결과를 단정하는 표현입니다.',
      alts: ['통증이 적은 편이에요', '마취 후 시술해 불편을 줄여요']
    },
    {
      id: 'med-guarantee', cat: 'medical', level: 2, term: '치료 보장',
      re: /(?:치료|효과|재생|시술|피부|다이어트|탈모)[^.\n]{0,8}보장(?:해|됩|드립|합|된)/g,
      why: '치료·효과를 보장하는 표현은 의료광고에서 금지됩니다.',
      alts: ['개인에 따라 결과가 달라요', '목표를 함께 정해요']
    },
    {
      id: 'med-top', cat: 'medical', level: 1, term: '최고·최초·유일',
      re: /최고(?!급)|최초|유일(?:한|무이|하다)?|최상급|최강/g,
      why: '최고·최초·유일은 객관적 근거가 필요하고, 의료광고에서는 특히 조심해야 합니다.',
      alts: ['저희 기준에서', '직접 확인한', '지역에서(사실일 때)']
    },
    {
      id: 'med-beforeafter', cat: 'medical', level: 1, term: '전후 사진',
      re: /전후\s*(?:사진|비교)|비포\s*앤\s*애프터|비포애프터|비포\s*&\s*애프터/g,
      why: '전후 사진은 과장·보정으로 오인되기 쉬워 의료광고에서 제한됩니다(치료 전후 비교 광고).',
      alts: ['촬영 조건을 밝히고', '개인차 안내와 함께']
    },
    {
      id: 'med-bait', cat: 'medical', level: 1, term: '할인·미끼',
      re: /무료\s*(?:시술|관리|상담)|파격\s*할인|선착순\s*할인|1\s*\+\s*1|반값\s*(?:시술|관리)/g,
      why: '의료·미용 광고는 가격 할인·미끼 문구가 제한됩니다. 조건을 함께 밝혀야 합니다.',
      alts: ['정가와 포함 항목을 함께', '상담 후 비용 안내']
    },

    /* ② 변호사·전문직 */
    {
      id: 'law-win', cat: 'legal', level: 2, term: '무조건 승소',
      re: /무조건\s*승소|승소\s*보장|100\s*%\s*승소|반드시\s*이깁|전부\s*이깁/g,
      why: '승소를 보장하는 광고는 변호사법상 금지되는 비교·보장 광고입니다.',
      alts: ['사건마다 결과가 달라요', '유리한 쟁점을 먼저 봅니다']
    },
    {
      id: 'law-acq', cat: 'legal', level: 2, term: '100% 무죄·합의',
      re: /100\s*%\s*(?:무죄|합의|감형)|무죄\s*보장|합의\s*보장/g,
      why: '형사 결과(무죄·합의)를 단정하는 표현은 전문직 광고에서 문제가 됩니다.',
      alts: ['최선의 방어를 준비합니다', '합의는 상대에 따라 달라요']
    },
    {
      id: 'law-rate', cat: 'legal', level: 2, term: '최고 승소율',
      re: /최고\s*승소율|승소율\s*(?:1위|100|최고)|승률\s*(?:1위|100)/g,
      why: '승소율 1위·최고 같은 비교 표현은 객관적 근거와 심의 검증이 필요합니다.',
      alts: ['사건 유형별로 안내', '실제 사례를 보여 드립니다']
    },
    {
      id: 'law-gwan', cat: 'legal', level: 2, term: '전관',
      re: /전관(?:예우|출신|변호사)?/g,
      why: '"전관"을 내세운 광고는 변호사법에서 금지됩니다.',
      alts: ['경력과 사건 경험으로', '담당 변호사가 직접']
    },
    {
      id: 'law-result', cat: 'legal', level: 2, term: '결과 보장',
      re: /(?:결과|형량|합의금|보상금)\s*(?:를|을)?\s*보장/g,
      why: '결과·형량·보상금을 보장하는 표현은 전문직 광고에서 금지됩니다.',
      alts: ['예상 범위를 설명드립니다', '사건에 따라 다릅니다']
    },

    /* ③ 일반 과장·지어낸 수치 */
    {
      id: 'hype-must', cat: 'hype', level: 1, term: '무조건',
      re: /무조건|반드시\s*(?:성공|효과|오릅|좋아집|낫)/g,
      why: '"무조건"은 예외를 지운 단정 표현입니다. 근거가 없으면 과장 광고가 됩니다.',
      alts: ['대개', '경우에 따라', '저희 경험으로는']
    },
    {
      id: 'hype-percent', cat: 'hype', level: 1, term: '근거 없는 %',
      re: /\d+(?:\.\d+)?\s*%/g,
      needCtx: /만족|재방문|개선|효과|상승|증가|감소|할인|적립|보습|탄력|모공|주름|재생|완화|성공률|전환|매출|절감/,
      /* 습도·온도·비율·화면 규격 같은 사실 값은 효과 주장이 아니므로 뺍니다 */
      skipCtx: /습도|온도|농도|비율|함량|배율|속도|확대|줌|프레임|화면|자막|위치|볼륨|밝기|조도|용량/,
      why: '효과·만족·할인을 %로 말할 때는 측정 근거와 기준을 함께 밝혀야 합니다.',
      alts: ['세 명 중 두 명(실제 기준)', '체감이 컸어요', '근거 수치와 기준을 함께']
    },
    {
      id: 'hype-money', cat: 'hype', level: 1, term: '수익·절약 단정',
      re: /\d[\d,]*\s*(?:억|만)\s*원?\s*(?:벌|수익|이익|절약|아낄|남는|남았|모읍)/g,
      why: '얼마를 벌거나 아낀다고 단정하면 실제 조건과 다를 때 과장 광고가 됩니다.',
      alts: ['절약 폭은 조건에 따라 다릅니다', '실제 견적 기준으로']
    },
    {
      id: 'hype-best', cat: 'hype', level: 1, term: '최상급·1위',
      re: /국내\s*최대|업계\s*1위|판매\s*1위|1등|완벽|역대급|압도적/g,
      why: '최대·1위·완벽 같은 최상급 표현은 근거를 제시할 수 있을 때만 쓸 수 있습니다.',
      alts: ['많이 선택받은', '만족도가 높은 편', '저희 기준에서']
    },
    {
      id: 'hype-review', cat: 'hype', level: 1, term: '지어낸 수치·후기',
      re: /만족도\s*\d|재방문율\s*\d|후기\s*\d+\s*건|리뷰\s*\d+\s*건/g,
      why: '만족도·재방문율·후기 건수는 실제 집계가 있을 때만 쓸 수 있습니다.',
      alts: ['실제 후기(동의 받은 것)', '상담 후기 일부', '직접 확인한 반응']
    }
  ];

  /* 금지 표현을 "언급만" 하는 문장(예: '치료·완치·재생 보장' 같은 표현은 쓰지 않았습니다)은 통과 */
  function isMetaSentence(sentence) {
    return /표현|문구|자막|카피|광고|단어/.test(sentence) &&
      /쓰지\s*않|안\s*쓰|쓰지\s*말|사용하지\s*않|금지|피하|피했|주의|제외|빼고|말고|대신/.test(sentence);
  }

  function sentencesOf(text) {
    var src = S(text);
    var out = [];
    var start = 0;
    var re = /(?<=[.!?。])\s+|\n+/g;
    var m;
    while ((m = re.exec(src))) {
      if (m.index > start) out.push({ text: src.slice(start, m.index), offset: start });
      start = m.index + m[0].length;
    }
    if (start < src.length) out.push({ text: src.slice(start), offset: start });
    return out.length ? out : [{ text: src, offset: 0 }];
  }

  /* ── 한 텍스트 검사 ─────────────────────────────────────────── */
  function scanText(text) {
    var src = S(text);
    if (!src.trim()) return [];
    var found = [];
    var seen = {};
    sentencesOf(src).forEach(function (seg) {
      var sentence = seg.text;
      if (!sentence.trim()) return;
      if (isMetaSentence(sentence)) return;
      RULES.forEach(function (rule) {
        var re = new RegExp(rule.re.source, rule.re.flags || 'g');
        var m;
        while ((m = re.exec(sentence))) {
          if (!m[0]) break;
          var idx = seg.offset + m.index;
          if (rule.ctx && !rule.ctx.test(sentence)) continue;
          if (rule.needCtx && !rule.needCtx.test(sentence)) continue;
          if (rule.skipCtx) {
            var near = sentence.slice(Math.max(0, m.index - 14), m.index + m[0].length + 14);
            if (rule.skipCtx.test(near)) continue;
          }
          var key = rule.id + '|' + idx + '|' + m[0];
          if (seen[key]) continue;
          seen[key] = 1;
          found.push({
            rule: rule.id, cat: rule.cat, term: rule.term, text: m[0],
            index: idx, len: m[0].length, level: rule.level,
            why: rule.why, alts: rule.alts, sentence: sentence
          });
        }
      });
    });
    return found;
  }

  /* 캡션처럼 여러 줄인 문장도 한 번에 하이라이트 */
  function highlightAuto(text) {
    return highlight(text, scanText(text));
  }

  /* ── 기획안 → 검사할 광고 문구 모으기 ───────────────────────── */
  function sourcesOf(item) {
    var p = O((item || {}).plan);
    var sm = (typeof p.summary === 'string') ? { core_message: p.summary } : O(p.summary);
    var out = [];
    function push(where, text) { if (S(text).trim()) out.push({ where: where, text: S(text) }); }

    push('한 줄 요약', p.one_liner);
    push('핵심 메시지', sm.core_message);
    A(sm.selling_points).forEach(function (x, i) { push('소구점 ' + (i + 1), S(O(x).text || x)); });
    var hk = O(sm.hook3s);
    push('첫 3초 · 말', hk.line);
    push('첫 3초 · 자막', hk.caption);
    push('CTA', sm.cta);
    var th = O(sm.thumbnail);
    push('썸네일 문구', th.main);
    push('썸네일 문구', th.sub);
    push('썸네일 문구', O(p.thumbnail_guide).text);
    push('마무리 멘트', O(p.outro_music).outro);

    A(p.script).forEach(function (r, i) {
      r = (typeof r === 'string') ? { line: r } : O(r);
      push('장면 ' + (S(r.no) || (i + 1)) + ' 대본', S(r.line || r.text));
    });
    push('캡션', p.caption);
    if (A(p.hashtags).length) {
      push('해시태그', A(p.hashtags).map(function (t) { return S(O(t).tag || t); }).join(' '));
    }
    A(p.hook_candidates).forEach(function (h) {
      h = (typeof h === 'string') ? { line: h } : O(h);
      push('훅 후보 · ' + (S(h.type) || '훅'), h.line);
    });
    if (!out.length && S(p.summary)) push('요약', p.summary);
    return out;
  }

  function scanItem(item) {
    var sources = sourcesOf(item);
    var findings = [];
    sources.forEach(function (src) {
      scanText(src.text).forEach(function (f) {
        f.where = src.where;
        f.source = src.text;
        findings.push(f);
      });
    });
    var byCat = { medical: 0, legal: 0, hype: 0 };
    findings.forEach(function (f) { byCat[f.cat] = (byCat[f.cat] || 0) + 1; });
    return { sources: sources, findings: findings, byCat: byCat, total: findings.length };
  }

  /* ── 하이라이트 ────────────────────────────────────────────── */
  function highlight(text, finds) {
    var src = S(text);
    if (!finds || !finds.length) return esc(src);
    var sorted = finds.slice().sort(function (a, b) { return a.index - b.index; });
    var out = '', pos = 0;
    sorted.forEach(function (f) {
      if (f.index < pos) return;
      out += esc(src.slice(pos, f.index)) +
        '<mark class="admark admark--' + esc(f.cat) + '">' + esc(src.slice(f.index, f.index + f.len)) + '</mark>';
      pos = f.index + f.len;
    });
    out += esc(src.slice(pos));
    return out;
  }

  /* 한 줄 요약 배지 */
  function badge(res) {
    if (!res || !res.total) {
      return '<span class="adbadge adbadge--ok"><svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M4.5 12.5l4.6 4.6L19.5 6.8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>규정 이상 없음</span>';
    }
    return '<span class="adbadge adbadge--warn"><svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M12 4l8.5 15H3.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9.5v4.2M12 16.6v.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
      '주의 ' + res.total + '건</span>';
  }

  var CAT_ICON = {
    medical: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    legal: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M12 4v16M6 20h12M12 6l-5 3 5 3 5-3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    hype: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M12 3.6l2.7 5.6 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6L3.2 10l6.1-.9z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>'
  };

  function itemHtml(f) {
    var c = CATS[f.cat] || CATS.hype;
    return '<li class="adcheck__item adcheck__item--' + esc(c.cls) + '">' +
      '<div class="adcheck__item-top">' +
        '<span class="adcheck__cat">' + CAT_ICON[f.cat] + esc(c.label) + '</span>' +
        '<span class="adcheck__where">' + esc(f.where) + '</span>' +
      '</div>' +
      '<p class="adcheck__quote">' + highlight(f.source, [f]) + '</p>' +
      '<p class="adcheck__why">' + esc(f.why) + '</p>' +
      '<p class="adcheck__alt"><b>이렇게 바꿔 보세요</b> ' +
        f.alts.map(function (a) { return '<span class="adcheck__altone">' + esc(a) + '</span>'; }).join('') +
      '</p>' +
    '</li>';
  }

  function legendHtml(res) {
    return '<div class="adcheck__legend">' + ['medical', 'legal', 'hype'].map(function (k) {
      var n = res.byCat[k] || 0;
      return '<span class="adcheck__leg adcheck__leg--' + k + (n ? ' is-on' : '') + '">' +
        CATS[k].full + ' <b>' + (n ? n + '건' : '0') + '</b></span>';
    }).join('') + '</div>';
  }

  /* ── 검수 패널 ─────────────────────────────────────────────── */
  function panelHtml(item, opts) {
    var o = opts || {};
    var res = scanItem(item);
    var compact = !!o.compact;
    var openRules = '';

    var head = '<div class="adcheck__head">' +
      '<div class="adcheck__title"><h3>광고 규정 · 과장 표현 검수</h3>' +
        '<span class="hint">대본 · 캡션 · 요약을 실시간 확인' + (compact ? '' : ' · 의료 · 전문직 · 일반 과장') + '</span></div>' +
      badge(res) +
    '</div>';

    var body;
    if (!res.total) {
      body = '<div class="adcheck__pass">' +
        '<span class="adcheck__passicon" aria-hidden="true">✓</span>' +
        '<div><p class="adcheck__passt">광고 규정·과장 표현 이상 없음</p>' +
        '<p class="adcheck__passd">대본 ' + A(O((item || {}).plan).script).length + '장면 · 캡션 · 요약 ' + res.sources.length +
        '곳에서 의료법·전문직 광고·과장 표현에 걸리는 문구를 찾지 못했어요. 그래도 실제 근거(수치·후기·자격)는 한 번 더 확인해 주세요.</p></div>' +
      '</div>';
    } else {
      body = '<p class="adcheck__sum">문구 ' + res.sources.length + '곳 중 <b>' + res.total + '건</b>이 걸렸어요. ' +
        '걸린 문구를 고치면 이 배지가 바로 바뀝니다.</p>' +
        legendHtml(res) +
        '<ul class="adcheck__list">' + res.findings.map(itemHtml).join('') + '</ul>';
    }

    openRules = '<details class="adcheck__rules">' +
      '<summary>무엇을 검사하나요?</summary>' +
      '<ul>' +
        '<li><b>의료</b> 100% · 완치 · 부작용 없음 · 무통 · 치료 보장 · 최고/최초/유일 · 전후 사진 · 할인 미끼</li>' +
        '<li><b>전문직</b> 무조건 승소 · 100% 무죄/합의 · 최고 승소율 · 전관 · 결과 보장</li>' +
        '<li><b>과장</b> 무조건 · 근거 없는 % · 수익/절약 단정 · 최대/1위/완벽 · 지어낸 만족도·후기 수</li>' +
      '</ul>' +
      '<p>검사 대상은 <b>대본 · 캡션 · 해시태그 · 요약(핵심 메시지·소구점·첫 3초·썸네일)</b>입니다. ' +
      '규격·촬영 지시문(예: 자막 위치 22%, 밝기 최대, 인서트 100%)은 광고 문구가 아니라서 빼고 봅니다. ' +
      '금지 표현을 언급만 하는 문장("‘완치’ 같은 표현은 쓰지 않았습니다")도 통과시킵니다.</p>' +
    '</details>';

    return '<section class="adcheck' + (compact ? ' adcheck--compact' : '') + '" data-adcheck-host="1" data-adcheck-compact="' + (compact ? '1' : '') + '">' +
      head + body + openRules +
    '</section>';
  }

  /* 대본 한 줄용 경고 (표 안) */
  function rowWarnHtml(text) {
    var finds = scanText(text);
    if (!finds.length) return '';
    var seen = {};
    var chips = finds.filter(function (f) {
      if (seen[f.rule]) return false;
      seen[f.rule] = 1;
      return true;
    }).map(function (f) {
      return '<span class="sc-adwarn__chip"><b>' + esc(f.text) + '</b> → ' + esc(f.alts[0]) + '</span>';
    }).join('');
    return '<div class="sc-adwarn"><span class="sc-adwarn__k">규정 주의</span>' + chips + '</div>';
  }

  /* 실시간 갱신 — 화면을 다시 그리지 않고 패널만 바꿉니다 */
  function refresh(item) {
    var nodes = document.querySelectorAll('[data-adcheck-host]');
    Array.prototype.forEach.call(nodes, function (node) {
      var compact = node.getAttribute('data-adcheck-compact') === '1';
      var wrap = document.createElement('div');
      wrap.innerHTML = panelHtml(item, { compact: compact });
      if (wrap.firstChild) node.replaceWith(wrap.firstChild);
    });
    var marks = document.querySelectorAll('[data-scadwarn]');
    Array.prototype.forEach.call(marks, function (el) {
      var i = parseInt(el.getAttribute('data-scadwarn'), 10);
      var rows = A(O((item || {}).plan).script);
      var row = rows[i];
      if (!row) { el.innerHTML = ''; return; }
      row = (typeof row === 'string') ? { line: row } : O(row);
      el.innerHTML = rowWarnHtml(S(row.line || row.text));
    });
  }

  return {
    CATS: CATS,
    RULES: RULES,
    scanText: scanText,
    scanItem: scanItem,
    sourcesOf: sourcesOf,
    highlight: highlight,
    highlightAuto: highlightAuto,
    panelHtml: panelHtml,
    rowWarnHtml: rowWarnHtml,
    badge: badge,
    refresh: refresh
  };
})();
