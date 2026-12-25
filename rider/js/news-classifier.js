/* ═══════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER — 뉴스 2탭 분리 분류기 (배달 뉴스 | 이륜차 뉴스)
 * v4.3.71 준비본 · scratch/v4371_news_prep/ 전용 · 미배포(work/pages-repo 수정 0건)
 * 의존성 0 · UMD(브라우저 window.MXNewsClassifier / Node require / Worker import 가능)
 *
 * 입력  : { title, source?, tag?, url?, publishedAt?, tab? }
 * 출력  : {
 *   tab: 'delivery' | 'bike' | null,   // null = 어느 탭에도 안 보임(제외 또는 미분류)
 *   tabLabel: '배달 뉴스' | '이륜차 뉴스' | null,
 *   excluded: boolean,                  // 광고·스팸 제외 필터에 걸림
 *   reason: 'empty' | 'ad_spam' | 'score' | 'tie_delivery_priority' | 'unclassified'
 *           | 'prelabeled' | 'prelabeled_match' | 'prelabeled_override',
 *   scores: { delivery: number, bike: number },          // 원점수(약한 키워드 포함)
 *   effectiveScores: { delivery: number, bike: number }, // 강한 키워드가 없으면 0으로 만든 실판정 점수
 *   strong: { delivery: boolean, bike: boolean },
 *   hits: { delivery: string[], bike: string[] },
 *   subtag: string | null,              // 카드 상단 소분류 칩 (예: '수수료·정산', '전기·배터리')
 *   spam: string[]                      // 스팸으로 판정한 근거 토큰
 * }
 *
 * 판정 원칙(요약)
 *  1) 광고·스팸 필터가 먼저다. 걸리면 탭과 무관하게 제외.
 *  2) 제목(헤드라인)만 본다 — 원문 본문은 수집·복제하지 않는 기존 정책 그대로.
 *  3) 키워드 가중치 합산. 단, '강한 키워드'가 하나도 없는 탭은 0점 처리
 *     (예: '미션' '할증' '배터리' '정비' 같은 약한 단어 단독으로는 분류하지 않음).
 *  4) 점수가 높은 탭. 동점이면 배달 뉴스 우선(배달 맥락이 있으면 배달 탭).
 *  5) 어느 탭에도 강한 근거가 없으면 null(두 탭 모두에 안 보임).
 *  6) 최장(full match) 우선 — '전기이륜차'가 잡히면 그 안의 '이륜차'는 중복 가산하지 않음.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MXNewsClassifier = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const VERSION = "4371.1";

  const TAB_LABELS = { delivery: "배달 뉴스", bike: "이륜차 뉴스" };
  const TABS = {
    delivery: { key: "delivery", label: "배달 뉴스", short: "배달" },
    bike: { key: "bike", label: "이륜차 뉴스", short: "이륜차" },
  };
  /* 동점(tie) 시 우선 탭 — 배달 맥락(배달·라이더·플랫폼)이 조금이라도 있으면 배달 뉴스 */
  const TIE_PRIORITY = "delivery";

  /* ─────────────────────────────── 키워드 사전 ─────────────────────────────── */
  const KEYWORDS = [];
  let _order = 0;

  function add(tab, k, w, strong) {
    KEYWORDS.push({ k, tab, w, strong: strong !== false, re: null, order: _order++ });
  }
  function addRe(tab, k, re, w, strong) {
    KEYWORDS.push({ k, tab, w, strong: strong !== false, re, order: _order++ });
  }

  /* ■ 배달 뉴스 — 강한 키워드(단독 분류 가능) */
  add("delivery", "배달", 3);
  add("delivery", "배달용", 4);
  add("delivery", "배달원", 3);
  add("delivery", "배달부", 3);
  add("delivery", "배달기사", 3);
  add("delivery", "라이더", 2);
  add("delivery", "라이더유니온", 4);
  add("delivery", "배민", 4);
  add("delivery", "배달의민족", 4);
  add("delivery", "쿠팡이츠", 4);
  add("delivery", "요기요", 4);
  add("delivery", "땡겨요", 4);
  add("delivery", "우아한형제들", 4);
  add("delivery", "우아한청년들", 4);
  add("delivery", "배달앱", 4);
  add("delivery", "배달플랫폼", 4);
  add("delivery", "공공배달앱", 4);
  add("delivery", "배달대행", 4);
  add("delivery", "배달대행사", 4);
  add("delivery", "배달수수료", 4);
  add("delivery", "수수료상한제", 4);
  add("delivery", "배달료", 4);
  add("delivery", "배달비", 4);
  add("delivery", "배달단가", 4);
  add("delivery", "배달미션", 4);
  add("delivery", "배달안전인증제", 4);
  add("delivery", "배달안전", 3);
  add("delivery", "안전배달", 3);
  add("delivery", "배달종사자", 3);
  add("delivery", "배달노동자", 3);
  add("delivery", "배달노동", 3);
  add("delivery", "생활물류", 3);
  add("delivery", "라스트마일", 3);
  add("delivery", "배달로봇", 3);
  add("delivery", "배달오토바이", 4);
  add("delivery", "특수고용", 3);
  add("delivery", "노무제공자", 3);
  add("delivery", "유상운송", 4);
  add("delivery", "산재보험", 2);
  add("delivery", "퀵서비스", 3);
  add("delivery", "퀵배달", 3);
  add("delivery", "부릉", 4);
  add("delivery", "바로고", 4);
  add("delivery", "한집배달", 3);
  add("delivery", "알뜰배달", 3);
  add("delivery", "우버이츠", 4);
  add("delivery", "배달앱규제", 4);
  addRe("delivery", "특고", /특고(?!압|전|선)/, 3); // '특고압'(전기) 오분류 방지
  /* ■ 배달 뉴스 — 약한 키워드(강한 키워드가 함께 있을 때만 가산) */
  add("delivery", "플랫폼", 1, false);
  add("delivery", "수수료", 1, false);
  add("delivery", "단가", 2, false);
  add("delivery", "미션", 2, false);
  add("delivery", "할증", 2, false);
  add("delivery", "피크타임", 2, false);
  add("delivery", "기본료", 2, false);
  add("delivery", "쉼터", 1, false);
  add("delivery", "산재", 1, false);
  add("delivery", "고용보험", 1, false);
  add("delivery", "배차", 1, false);
  add("delivery", "갑질", 1, false);
  add("delivery", "정산", 1, false);
  add("delivery", "오더", 1, false);
  add("delivery", "소득", 1, false);

  /* ■ 이륜차 뉴스 — 강한 키워드(단독 분류 가능) */
  add("bike", "이륜차", 3);
  add("bike", "오토바이", 3);
  add("bike", "오토바이라이더", 4);
  add("bike", "바이크", 3);
  add("bike", "바이크라이더", 4);
  add("bike", "모터사이클", 3);
  add("bike", "모터사이클라이더", 5);
  add("bike", "모터바이크", 3);
  add("bike", "전기이륜차", 4);
  add("bike", "전동이륜차", 4);
  add("bike", "전기오토바이", 4);
  add("bike", "전기바이크", 4);
  add("bike", "전기모터사이클", 4);
  add("bike", "원동기", 3);
  add("bike", "스쿠터", 3);
  add("bike", "할리데이비슨", 4);
  add("bike", "두카티", 4);
  add("bike", "가와사키", 3);
  add("bike", "베스파", 3);
  add("bike", "bmw모토라드", 4);
  add("bike", "배터리교환", 4);
  add("bike", "배터리스테이션", 4);
  add("bike", "헬멧", 3);
  add("bike", "라이딩", 3);
  add("bike", "도로교통법", 3);
  add("bike", "이륜차면허", 4);
  add("bike", "오토바이면허", 4);
  add("bike", "이륜차보험", 4);
  add("bike", "이륜차검사", 4);
  add("bike", "이륜차번호판", 4);
  add("bike", "이륜차등록", 4);
  add("bike", "중고바이크", 4);
  add("bike", "중고이륜차", 4);
  add("bike", "이륜차보조금", 4);
  add("bike", "모토gp", 4);
  add("bike", "슈퍼바이크", 3);
  add("bike", "모터사이클투어", 4);
  add("bike", "bss", 3);
  add("bike", "motorcycle", 3);
  add("bike", "motorbike", 3);
  add("bike", "scooter", 3);
  add("bike", "bike", 2);
  add("bike", "ktm", 2);
  addRe("bike", "배기량CC", /\d{2,4}\s?cc/, 3);
  /* ■ 이륜차 뉴스 — 약한 키워드 */
  add("bike", "신차", 2, false);
  add("bike", "신모델", 1, false);
  add("bike", "배기량", 2, false);
  add("bike", "배터리", 2, false);
  add("bike", "충전소", 1, false);
  add("bike", "정비", 2, false);
  add("bike", "타이어", 2, false);
  add("bike", "엔진오일", 2, false);
  add("bike", "브레이크", 1, false);
  add("bike", "체인오일", 2, false);
  add("bike", "안전모", 2, false);
  add("bike", "보호장비", 1, false);
  add("bike", "보호대", 1, false);
  add("bike", "면허", 2, false);
  add("bike", "운전면허", 2, false);
  add("bike", "번호판", 1, false);
  add("bike", "의무보험", 1, false);
  add("bike", "투어", 1, false);
  add("bike", "튜닝", 1, false);
  add("bike", "레이싱", 1, false);
  add("bike", "시승", 1, false);
  add("bike", "보조금", 1, false);
  add("bike", "리콜", 1, false);
  add("bike", "단속", 1, false);
  add("bike", "교통사고", 1, false);
  add("bike", "충돌", 1, false);
  add("bike", "음주운전", 1, false);
  add("bike", "연비", 1, false);
  add("bike", "배기음", 2, false);
  add("bike", "배기소음", 2, false);
  add("bike", "최고속도", 1, false);
  add("bike", "오프로드", 1, false);
  add("bike", "혼다", 1, false);
  add("bike", "야마하", 1, false);
  add("bike", "스즈키", 1, false);

  /* ───────────────────────────── 광고·스팸 제외 필터 ───────────────────────────── */
  const SPAM_HARD_TERMS = [
    "부업", "재택부업", "고수익", "수익보장", "텔레그램", "가입코드", "추천인", "초대코드",
    "무료체험", "무료상담", "대출", "신용대출", "소액대출", "토토", "사설토토", "카지노", "바카라",
    "꽁머니", "가입머니", "먹튀", "리딩방", "주식리딩", "에어드랍", "알바", "성인용품",
    "조건만남", "출장마사지", "스폰서", "sponsored", "제휴광고", "광고입니다", "바이럴마케팅",
  ];
  const SPAM_HARD_PATTERNS = [
    /01[016789][-. ]?\d{3,4}[-. ]?\d{4}/,            // 휴대폰 번호
    /bit\.ly|tinyurl|t\.me\/|linktr\.ee|buly\.kr/,     // 단축 링크
    /\[광고\]|\(광고\)|<광고>/,                          // 광고 표기
    /https?:\/\//,                                    // 제목 안 URL
    /(라이더|배달원|배달기사|오토바이|바이크|사업자|가맹|지사|대리점|기사|퀵)모집/, // 모집 광고
    /모집합니다|구인합니다|채용합니다|상담환영|문의환영|많은참여|선착순/,
  ];
  const SPAM_SOFT_TERMS = [
    "이벤트", "쿠폰", "할인", "특가", "최저가", "프로모션", "경품", "추첨", "증정", "공짜",
    "공동구매", "떨이", "직구", "모집", "구인", "채용", "문의", "상담", "광고", "제휴", "협찬",
    "적립", "페이백", "캐시백", "사은품", "기념", "세일", "파격", "비트코인", "선물거래", "공고", "판매",
  ];
  const SPAM_SOFT_PATTERNS = [
    /하루\d+만원/,
    /\d+%\s*(?:할인|적립|페이백)/,
  ];
  const PROMO_PUNCT_RE = /!{2,}|ㅋ{2,}|ㅎ{2,}|★|☎|♥|♡/;

  /* ─────────────────────────────── 문자열 유틸 ─────────────────────────────── */
  function normalizeTitle(input) {
    return String(input == null ? "" : input)
      .normalize("NFKC")
      .replace(/[\u200B-\u200F\uFEFF\u0000-\u001F\u007F]/g, " ")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }
  function compactTitle(input) {
    return normalizeTitle(input).replace(/\s+/g, "");
  }

  function _isAsciiAlnumCode(c) {
    return (c >= 48 && c <= 57) || (c >= 97 && c <= 122);
  }

  /* 매칭 전용 텍스트: 한글·혼용은 공백을 붙여 '배달 라이더'='배달라이더'로 만들되,
   * 영단어 사이 공백은 남겨 'Webike Motorcycle'의 'motorcycle'이 살아남게 한다. */
  function compactForMatch(input) {
    const t = normalizeTitle(input);
    let out = "";
    for (let i = 0; i < t.length; i += 1) {
      const ch = t[i];
      if (ch === " ") {
        const prev = out.length ? out.charCodeAt(out.length - 1) : 0;
        const next = i + 1 < t.length ? t.charCodeAt(i + 1) : 0;
        if (_isAsciiAlnumCode(prev) && _isAsciiAlnumCode(next)) out += " ";
        continue;
      }
      out += ch;
    }
    return out;
  }

  /* 일반 키워드: compact 문자열에서 찾되, 영숫자 키워드는 영단어 경계를 지킨다 */
  function matchTerm(term, text) {
    const out = [];
    const t = String(term).toLowerCase();
    const n = t.length;
    if (!n) return out;
    const ascii0 = _isAsciiAlnumCode(t.charCodeAt(0));
    const ascii1 = _isAsciiAlnumCode(t.charCodeAt(n - 1));
    let from = 0;
    while (from <= text.length - n) {
      const i = text.indexOf(t, from);
      if (i < 0) break;
      let ok = true;
      if (ascii0 && i > 0 && _isAsciiAlnumCode(text.charCodeAt(i - 1))) ok = false;
      if (ascii1 && i + n < text.length && _isAsciiAlnumCode(text.charCodeAt(i + n))) ok = false;
      if (ok) out.push([i, i + n]);
      from = i + 1;
    }
    return out;
  }

  function matchRegex(re, text) {
    const out = [];
    const flags = re.flags.indexOf("g") >= 0 ? re.flags : re.flags + "g";
    const r = new RegExp(re.source, flags);
    let m;
    let guard = 0;
    while ((m = r.exec(text)) !== null && guard < 200) {
      guard += 1;
      if (!m[0].length) { r.lastIndex += 1; continue; }
      out.push([m.index, m.index + m[0].length]);
    }
    return out;
  }

  /* ───────────────────────────── 광고·스팸 판정 ───────────────────────────── */
  function detectSpam(rawTitle, compact) {
    const title = normalizeTitle(rawTitle);
    const comp = compact != null ? compact : compactForMatch(title);
    const hits = [];
    const seen = new Set();
    for (const term of SPAM_HARD_TERMS) {
      if (matchTerm(term, comp).length) { const k = "H:" + term; if (!seen.has(k)) { seen.add(k); hits.push(term); } }
    }
    for (const re of SPAM_HARD_PATTERNS) {
      const m = comp.match(re) || title.match(re);
      if (m) { const k = "HR:" + re.source; if (!seen.has(k)) { seen.add(k); hits.push(m[0]); } }
    }
    if (hits.length) return hits;

    const soft = [];
    for (const term of SPAM_SOFT_TERMS) {
      if (matchTerm(term, comp).length) { const k = "S:" + term; if (!seen.has(k)) { seen.add(k); soft.push(term); } }
    }
    for (const re of SPAM_SOFT_PATTERNS) {
      const m = comp.match(re);
      if (m) { const k = "SR:" + re.source; if (!seen.has(k)) { seen.add(k); soft.push(m[0]); } }
    }
    const promoPunct = PROMO_PUNCT_RE.test(title);
    if (soft.length >= 2 || (soft.length >= 1 && promoPunct)) return soft;
    return [];
  }

  function isSpam(rawTitle) {
    return detectSpam(rawTitle).length > 0;
  }

  /* ───────────────────────────── 키워드 점수 계산 ───────────────────────────── */
  function scoreCompact(comp) {
    const cands = [];
    for (let i = 0; i < KEYWORDS.length; i += 1) {
      const kw = KEYWORDS[i];
      const spans = kw.re ? matchRegex(kw.re, comp) : matchTerm(kw.k, comp);
      for (let j = 0; j < spans.length; j += 1) {
        cands.push({ kw, s: spans[j][0], e: spans[j][1], idx: i });
      }
    }
    /* 최장 매치 우선 → 같은 길이면 가중치 큰 것 → 사전 순서 */
    cands.sort((a, b) => (b.e - b.s) - (a.e - a.s) || b.kw.w - a.kw.w || a.idx - b.idx);

    const accepted = [];
    const used = new Set();
    const hits = { delivery: [], bike: [] };
    const scores = { delivery: 0, bike: 0 };
    const strong = { delivery: false, bike: false };
    for (const c of cands) {
      if (used.has(c.idx)) continue;
      let inside = false;
      for (let i = 0; i < accepted.length; i += 1) {
        const a = accepted[i];
        if (c.s >= a[0] && c.e <= a[1]) { inside = true; break; }
      }
      if (inside) continue;
      accepted.push([c.s, c.e]);
      used.add(c.idx);
      hits[c.kw.tab].push(c.kw.k);
      scores[c.kw.tab] += c.kw.w;
      if (c.kw.strong) strong[c.kw.tab] = true;
    }
    return { scores, hits, strong };
  }

  /* ─────────────────────────────── 소분류 칩(subtag) ─────────────────────────────── */
  function hasAny(list, arr) {
    for (let i = 0; i < arr.length; i += 1) if (list.indexOf(arr[i]) >= 0) return true;
    return false;
  }
  function pickSubtag(tab, comp, hits) {
    if (tab === "delivery") {
      if (hasAny(hits, ["배달수수료", "수수료상한제", "배달료", "배달비", "배달단가", "단가", "기본료", "할증", "배달미션", "미션", "수수료", "피크타임", "정산"])) return "수수료·정산";
      if (hasAny(hits, ["배민", "배달의민족", "쿠팡이츠", "요기요", "땡겨요", "배달앱", "배달플랫폼", "공공배달앱", "플랫폼", "배달대행", "배달대행사", "우아한형제들", "우아한청년들", "부릉", "바로고", "한집배달", "알뜰배달", "우버이츠"])) return "플랫폼";
      if (hasAny(hits, ["라이더유니온", "특고", "특수고용", "노무제공자", "산재보험", "산재", "고용보험", "유상운송", "배달노동", "배달노동자", "배달종사자", "배달기사", "배달원", "배달부", "갑질"])) return "노동·보험";
      if (hasAny(hits, ["배달안전인증제", "배달안전", "안전배달", "쉼터"])) return "안전";
      return "배달 일반";
    }
    if (tab === "bike") {
      if (/사고|충돌|사망|부상|심정지|음주운전|전복|추락/.test(comp)) return "사고";
      if (hasAny(hits, ["도로교통법", "면허", "운전면허", "이륜차면허", "오토바이면허", "번호판", "의무보험", "이륜차번호판", "단속"])) return "법규·면허";
      if (hasAny(hits, ["정비", "타이어", "엔진오일", "헬멧", "안전모", "보호장비", "보호대", "브레이크", "체인오일", "튜닝"])) return "정비·용품";
      if (hasAny(hits, ["배터리", "배터리교환", "배터리스테이션", "bss", "전기이륜차", "전동이륜차", "전기오토바이", "전기바이크", "전기모터사이클", "충전소"])) return "전기·배터리";
      if (hasAny(hits, ["신차", "신모델", "시승", "보조금", "중고바이크", "중고이륜차", "이륜차보조금", "할리데이비슨", "두카티", "가와사키", "베스파", "bmw모토라드", "ktm", "모토gp", "슈퍼바이크", "라이딩", "투어"])) return "차량·라이딩";
      return "이륜차 일반";
    }
    return null;
  }

  /* ─────────────────────────────── 핵심 분류 함수 ─────────────────────────────── */
  function classifyTitle(rawTitle) {
    const title = typeof rawTitle === "string" ? normalizeTitle(rawTitle) : "";
    const emptyResult = {
      tab: null, tabLabel: null, excluded: false, reason: "empty",
      scores: { delivery: 0, bike: 0 }, effectiveScores: { delivery: 0, bike: 0 },
      strong: { delivery: false, bike: false }, hits: { delivery: [], bike: [] }, subtag: null, spam: [],
    };
    if (!title) return emptyResult;

    const comp = compactForMatch(title);
    const spam = detectSpam(title, comp);
    if (spam.length) {
      return Object.assign({}, emptyResult, { excluded: true, reason: "ad_spam", spam });
    }

    const scored = scoreCompact(comp);
    const d = scored.strong.delivery ? scored.scores.delivery : 0;
    const b = scored.strong.bike ? scored.scores.bike : 0;

    let tab = null;
    let reason = "unclassified";
    if (d > b) { tab = "delivery"; reason = "score"; }
    else if (b > d) { tab = "bike"; reason = "score"; }
    else if (d > 0 && b > 0) { tab = TIE_PRIORITY; reason = "tie_delivery_priority"; }

    return {
      tab,
      tabLabel: tab ? TAB_LABELS[tab] : null,
      excluded: false,
      reason,
      scores: { delivery: scored.scores.delivery, bike: scored.scores.bike },
      effectiveScores: { delivery: d, bike: b },
      strong: scored.strong,
      hits: scored.hits,
      subtag: tab ? pickSubtag(tab, comp, scored.hits[tab]) : null,
      spam: [],
    };
  }

  /* 아이템 단위 분류 — item.tab 이 이미 있으면(공식 카드·서버 분류 결과) 그 값을 존중한다.
   * opts.force=true 이면 prelabel 무시하고 제목으로 다시 분류. */
  function classifyNewsItem(item, opts) {
    const force = !!(opts && opts.force);
    const pre = item && typeof item.tab === "string" ? item.tab : "";
    if (!force && (pre === "delivery" || pre === "bike")) {
      const r = classifyTitle(item && item.title);
      return Object.assign({}, r, {
        tab: pre,
        tabLabel: TAB_LABELS[pre],
        excluded: false,
        reason: r.excluded ? "prelabeled" : (!r.tab ? "prelabeled" : (r.tab === pre ? "prelabeled_match" : "prelabeled_override")),
        subtag: r.subtag && r.tab === pre ? r.subtag : (pre === "delivery" ? "배달 일반" : "이륜차 일반"),
        spam: [],
      });
    }
    return classifyTitle(item && item.title);
  }

  function sortByPublishedDesc(arr) {
    return arr
      .map(function (v, i) { return { v: v, i: i }; })
      .sort(function (a, b) {
        const ta = Number(a.v.publishedAt) || 0;
        const tb = Number(b.v.publishedAt) || 0;
        return tb - ta || a.i - b.i;
      })
      .map(function (x) { return x.v; });
  }

  /* 뉴스 목록 → 두 탭 분리 + 중복 제거 + 시간순 정렬
   * opts: { limitPerTab?: number, force?: boolean } */
  function classifyAndSplit(items, opts) {
    const o = opts || {};
    const limit = Number.isFinite(o.limitPerTab) ? Math.max(0, Math.floor(o.limitPerTab)) : 0;
    const out = { delivery: [], bike: [], excluded: [], unclassified: [] };
    const seenKey = new Set();
    const seenUrl = new Set();
    const list = Array.isArray(items) ? items : [];
    for (let i = 0; i < list.length; i += 1) {
      const raw = list[i];
      if (!raw || typeof raw.title !== "string" || !raw.title.trim()) continue;
      const r = classifyNewsItem(raw, { force: !!o.force });
      if (r.excluded) {
        out.excluded.push(Object.assign({}, raw, { reason: "ad_spam", spam: r.spam }));
        continue;
      }
      if (!r.tab) { out.unclassified.push(raw); continue; }
      const tk = compactTitle(raw.title).slice(0, 80);
      const uk = raw.url ? String(raw.url) : "";
      if (seenKey.has(tk) || (uk && seenUrl.has(uk))) continue;
      seenKey.add(tk);
      if (uk) seenUrl.add(uk);
      out[r.tab].push(Object.assign({}, raw, { tab: r.tab, tabLabel: r.tabLabel, subtag: r.subtag }));
    }
    out.delivery = sortByPublishedDesc(out.delivery);
    out.bike = sortByPublishedDesc(out.bike);
    if (limit) {
      out.delivery = out.delivery.slice(0, limit);
      out.bike = out.bike.slice(0, limit);
    }
    return out;
  }

  function tabLabelOf(tab) {
    return TAB_LABELS[tab] || null;
  }

  function keywordStats() {
    let deliveryStrong = 0, deliveryWeak = 0, bikeStrong = 0, bikeWeak = 0;
    for (const kw of KEYWORDS) {
      if (kw.tab === "delivery") (kw.strong ? deliveryStrong++ : deliveryWeak++);
      else (kw.strong ? bikeStrong++ : bikeWeak++);
    }
    return {
      total: KEYWORDS.length,
      delivery: { strong: deliveryStrong, weak: deliveryWeak },
      bike: { strong: bikeStrong, weak: bikeWeak },
      spamHard: SPAM_HARD_TERMS.length + SPAM_HARD_PATTERNS.length,
      spamSoft: SPAM_SOFT_TERMS.length + SPAM_SOFT_PATTERNS.length,
    };
  }

  return {
    VERSION,
    TABS,
    TAB_LABELS,
    TIE_PRIORITY,
    normalizeTitle,
    compactTitle,
    compactForMatch,
    detectSpam,
    isSpam,
    classifyTitle,
    classifyNewsItem,
    classifyAndSplit,
    tabLabelOf,
    keywordStats,
    __keywords: function () { return KEYWORDS.slice(); },
  };
});
