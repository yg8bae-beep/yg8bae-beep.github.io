/* MAXIMUM RIDER v4.3.70 — 라이딩 음악 추천(합법 딥링크) + 라디오 탭 데이터 분리
 *
 * 설계 원칙 (v4.3.70 합법 딥링크):
 *  · 앱 안에서 음원을 재생·저장·변환·추출하지 않는다. 오직 YouTube 공식 앱/웹의
 *    검색·공식 채널/라이브 주소를 "사용자 1탭"으로 여는 URL만 만든다.
 *  · 서버 전송 0건 · 개인정보 수집 0건 · localStorage 전용(기기 안에서만).
 *  · URL은 whitelist(youtube.com / youtu.be / music.youtube.com)만 허용하고
 *    javascript: / data: / vbscript: / intent: / userinfo(@) / 위장 호스트를 차단한다.
 *  · 라디오 탭은 국내 공식 무료 라디오 앱(KBS 콩 · MBC 미니 · SBS 고릴라)의
 *    패키지명·공식 링크를 음악 추천 데이터와 완전히 분리해 둔다.
 */

export const MUSIC_RECO_VERSION = "4.3.70";
export const GENRE_COUNT = 12;

export const RECO_STORAGE_KEYS = Object.freeze({
  taps: "rider_music_genre_taps_v1",
  last: "rider_music_last_v1",
  myList: "rider_music_my_playlists_v1",
});

export const TIME_SLOT_LABEL = Object.freeze({
  dawn: "새벽",
  morning: "아침",
  lunch: "점심",
  night: "야간",
});

export const WEATHER_LABEL = Object.freeze({
  clear: "맑음",
  rain: "비",
  snow: "눈",
});

export const MUSIC_TAB = Object.freeze({
  id: "music",
  title: "유튜브",
  sheetTitle: "음악듣기",
  tabs: Object.freeze(["라디오", "유튜브"]),
  todayTitle: "오늘의 추천 3개",
  genreTitle: "장르·분위기",
  shuffleLabel: "다음 추천",
  addLinkLabel: "링크 직접 추가",
  footerNote: "화면을 끄면 유튜브는 자동으로 멈춰요 · 라디오는 계속 재생돼요",
});

const YT_ORIGIN = "https://www.youtube.com";
const YT_MUSIC_ORIGIN = "https://music.youtube.com";
const MAX_SHARED_TEXT = 4096;
const MAX_SEARCH_QUERY = 100;
const MAX_PLAYLISTS = 30;

/* ─────────────────────────────────────────────────────────────
 * 1) YouTube 공식 검색 URL · 화이트리스트 검증
 * ───────────────────────────────────────────────────────────── */

/** YouTube 공식 검색 결과 주소만 만든다(다른 도메인·스킴 생성 경로 없음). */
export function ytSearchUrl(query) {
  const q = cleanText(query, MAX_SEARCH_QUERY);
  if (!q) return "";
  return `${YT_ORIGIN}/results?search_query=${encodeURIComponent(q)}`;
}

const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
const HANDLE_RE = /^@[A-Za-z0-9._-]{3,30}$/;
const CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;
const LEGACY_NAME_RE = /^[A-Za-z0-9._-]{2,60}$/;
const DANGEROUS_SCHEME_RE = /^(javascript|data|vbscript|file|intent|content|about|blob):/i;
const CHANNEL_SUBPATHS = new Set(["live", "videos", "shorts", "streams", "playlists"]);

function fail(reason) {
  return { ok: false, reason };
}

/**
 * YouTube URL 화이트리스트 검증기.
 * 통과하면 "정규화된 공식 https URL"만 돌려주고, 원문 입력은 절대 그대로 돌려주지 않는다.
 * @returns {{ok:true, item:{kind:"video"|"playlist"|"channel"|"live"|"search", url:string, videoId:string|null, playlistId:string|null, handle:string|null, query:string|null, host:string}} | {ok:false, reason:string}}
 */
export function validateYouTubeUrl(raw) {
  if (typeof raw !== "string") return fail("not_string");
  let s = raw.trim();
  if (!s) return fail("empty");
  if (s.length > 2048) return fail("too_long");
  if (/[\u0000-\u001F\u007F\s]/.test(s)) return fail("bad_char");
  if (/[<>"'`\\]/.test(s)) return fail("bad_char");

  let decoded;
  try {
    decoded = decodeURIComponent(s);
  } catch (e) {
    return fail("bad_encoding");
  }
  if (/[\u0000-\u001F\u007F]/.test(decoded)) return fail("bad_char");
  if (DANGEROUS_SCHEME_RE.test(s) || DANGEROUS_SCHEME_RE.test(decoded.trim())) return fail("bad_scheme");

  if (!/^https?:\/\//i.test(s)) {
    if (/^(?:www\.|m\.|music\.)?youtube\.com\//i.test(s) || /^(?:www\.)?youtu\.be\//i.test(s)) {
      s = "https://" + s;
    } else {
      return fail("bad_scheme");
    }
  }

  let u;
  try {
    u = new URL(s);
  } catch (e) {
    return fail("parse_error");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return fail("bad_scheme");
  if (u.username || u.password) return fail("userinfo");

  const host = String(u.hostname || "").toLowerCase().replace(/\.$/, "");
  if (!ALLOWED_HOSTS.has(host)) return fail("host_not_allowed");
  if (u.port && u.port !== "443") return fail("bad_port");

  const segs = u.pathname.split("/").filter(Boolean);
  const sp = u.searchParams;

  const build = (item) => {
    const full = {
      kind: item.kind,
      url: item.url,
      videoId: item.videoId || null,
      playlistId: item.playlistId || null,
      handle: item.handle || null,
      query: item.query || null,
      host: item.host || "www.youtube.com",
    };
    return { ok: true, item: full };
  };

  /* youtu.be/영상ID */
  if (host === "youtu.be" || host === "www.youtu.be") {
    if (segs.length !== 1 || !VIDEO_ID_RE.test(segs[0])) return fail("invalid_video_id");
    const list = sp.get("list");
    if (list != null && !PLAYLIST_ID_RE.test(list)) return fail("invalid_playlist_id");
    const params = new URLSearchParams({ v: segs[0] });
    if (list) params.set("list", list);
    return build({
      kind: "video",
      videoId: segs[0],
      playlistId: list || null,
      url: `${YT_ORIGIN}/watch?${params.toString()}`,
    });
  }

  if (segs.length === 0) return fail("unsupported_path");
  const head = segs[0];

  /* /watch?v=영상ID (&list=재생목록) */
  if (head === "watch") {
    const v = sp.get("v") || "";
    if (!VIDEO_ID_RE.test(v)) return fail("invalid_video_id");
    const list = sp.get("list");
    if (list != null && list !== "" && !PLAYLIST_ID_RE.test(list)) return fail("invalid_playlist_id");
    const origin = host === "music.youtube.com" ? YT_MUSIC_ORIGIN : YT_ORIGIN;
    const params = new URLSearchParams({ v });
    if (list) params.set("list", list);
    return build({
      kind: "video",
      videoId: v,
      playlistId: list || null,
      host: host === "music.youtube.com" ? "music.youtube.com" : "www.youtube.com",
      url: `${origin}/watch?${params.toString()}`,
    });
  }

  /* /shorts/ID · /live/ID · /embed/ID · /v/ID */
  if (head === "shorts" || head === "live" || head === "embed" || head === "v") {
    if (segs.length < 2 || !VIDEO_ID_RE.test(segs[1])) return fail("invalid_video_id");
    return build({
      kind: "video",
      videoId: segs[1],
      url: `${YT_ORIGIN}/watch?v=${segs[1]}`,
    });
  }

  /* /playlist?list=재생목록 */
  if (head === "playlist") {
    const list = sp.get("list") || "";
    if (!PLAYLIST_ID_RE.test(list)) return fail("invalid_playlist_id");
    return build({
      kind: "playlist",
      playlistId: list,
      url: `${YT_ORIGIN}/playlist?list=${encodeURIComponent(list)}`,
    });
  }

  /* /results?search_query=검색어 */
  if (head === "results") {
    const q = cleanText(sp.get("search_query") || "", MAX_SEARCH_QUERY);
    if (!q) return fail("invalid_search");
    if (/[<>"'`]/.test(q)) return fail("invalid_search");
    return build({
      kind: "search",
      query: q,
      url: `${YT_ORIGIN}/results?search_query=${encodeURIComponent(q)}`,
    });
  }

  /* /@핸들[/live] */
  if (head.startsWith("@")) {
    if (!HANDLE_RE.test(head) || head.includes("..") || head.endsWith(".")) return fail("invalid_handle");
    const sub = segs[1] || "";
    if (segs.length > 2 || (sub && !CHANNEL_SUBPATHS.has(sub))) return fail("unsupported_path");
    if (sub === "live") {
      return build({
        kind: "live",
        handle: head,
        url: `${YT_ORIGIN}/${head}/live`,
      });
    }
    return build({
      kind: "channel",
      handle: head,
      url: `${YT_ORIGIN}/${head}${sub ? "/" + sub : ""}`,
    });
  }

  /* /channel/UC... */
  if (head === "channel") {
    if (segs.length !== 2 || !CHANNEL_ID_RE.test(segs[1])) return fail("invalid_channel_id");
    return build({
      kind: "channel",
      url: `${YT_ORIGIN}/channel/${segs[1]}`,
    });
  }

  /* /c/이름 · /user/이름 (레거시 채널 주소) */
  if ((head === "c" || head === "user") && segs.length === 2 && LEGACY_NAME_RE.test(segs[1])) {
    return build({
      kind: "channel",
      url: `${YT_ORIGIN}/${head}/${segs[1]}`,
    });
  }

  return fail("unsupported_path");
}

/** 불리언 편의 함수 */
export function isYouTubeUrlAllowed(url) {
  return validateYouTubeUrl(url).ok === true;
}

/** 1탭 열기 대상 확인 — 허용된 YouTube 공식 URL일 때만 true (자동 재생·자동 클릭 없음). */
export function openTargetFor(url) {
  const v = validateYouTubeUrl(url);
  if (!v.ok) return { ok: false, allowed: false, reason: v.reason };
  return { ok: true, allowed: true, url: v.item.url, target: "external_app", userInitiated: true };
}

/* ─────────────────────────────────────────────────────────────
 * 2) 텍스트 정리 · HTML 이스케이프 (XSS 방지)
 * ───────────────────────────────────────────────────────────── */

export function cleanText(v, max = 80) {
  const s = String(v == null ? "" : v)
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const limit = Math.max(0, Math.floor(Number(max) || 0));
  return limit > 0 ? s.slice(0, limit) : s;
}

export function escapeHtml(v) {
  return String(v == null ? "" : v).replace(/[&<>"'`]/g, (ch) => {
    switch (ch) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      case "`": return "&#96;";
      default: return ch;
    }
  });
}

/** 화면에 그대로 넣어도 안전한 문자열(HTML 이스케이프 + 길이 제한) */
export function sanitizeText(v, max = 80) {
  return escapeHtml(cleanText(v, max));
}

/* ─────────────────────────────────────────────────────────────
 * 3) ACTION_SEND 공유 텍스트 → 안전한 YouTube URL만 추출
 * ───────────────────────────────────────────────────────────── */

export function parseSharedYouTubeText(text, { max = 10, title = "" } = {}) {
  const out = { ok: false, items: [], rejected: [], count: 0, note: "" };
  const raw = typeof text === "string" ? text : "";
  if (!raw.trim()) {
    out.note = "빈 텍스트";
    return out;
  }
  const src = raw.slice(0, MAX_SHARED_TEXT);
  if (raw.length > MAX_SHARED_TEXT) {
    out.rejected.push({ raw: cleanText(raw.slice(MAX_SHARED_TEXT), 80), reason: "too_long" });
  }

  const tokens = src
    .split(/\s+/)
    .map((t) => t.replace(/^[([{<"']+/, "").replace(/[)\]}>"',.;!?]+$/, ""))
    .filter(Boolean);

  const seen = new Set();
  const cleanTitle = cleanText(title, 40);
  for (const tk of tokens) {
    if (DANGEROUS_SCHEME_RE.test(tk)) {
      out.rejected.push({ raw: cleanText(tk, 100), reason: "bad_scheme" });
      continue;
    }
    const looksUrl = /^https?:\/\//i.test(tk) || /(?:^|[./])(youtube\.com|youtu\.be)\//i.test(tk);
    if (!looksUrl) continue;
    const v = validateYouTubeUrl(tk);
    if (!v.ok) {
      out.rejected.push({ raw: cleanText(tk, 100), reason: v.reason });
      continue;
    }
    if (seen.has(v.item.url)) continue;
    seen.add(v.item.url);
    if (out.items.length >= max) {
      out.rejected.push({ raw: cleanText(tk, 100), reason: "max_links" });
      continue;
    }
    out.items.push(cleanTitle ? { ...v.item, title: cleanTitle } : v.item);
  }
  out.count = out.items.length;
  out.ok = out.items.length > 0;
  if (!out.ok) out.note = "유튜브 링크를 찾지 못했어요";
  return out;
}

/* ─────────────────────────────────────────────────────────────
 * 4) 내 플레이리스트(공유 저장) — localStorage 전용
 * ───────────────────────────────────────────────────────────── */

function kindLabel(kind) {
  switch (kind) {
    case "video": return "유튜브 영상";
    case "playlist": return "유튜브 재생목록";
    case "channel": return "유튜브 채널";
    case "live": return "유튜브 라이브";
    case "search": return "유튜브 검색";
    default: return "유튜브 링크";
  }
}

function makePlaylistItem(item, { title = "", addedAt = 0, source = "share" } = {}) {
  const label = cleanText(title, 40).replace(/[<>]/g, "") || kindLabel(item.kind);
  const seed = `${item.url}|${addedAt}|${label}`;
  return {
    id: `mp_${hash32(seed).toString(36)}`,
    kind: item.kind,
    url: item.url,
    videoId: item.videoId || null,
    playlistId: item.playlistId || null,
    handle: item.handle || null,
    label,
    source: source === "paste" ? "paste" : "share",
    addedAt: Math.max(0, Math.floor(Number(addedAt) || 0)),
  };
}

export function loadMyPlaylists(storage) {
  const st = resolveStorage(storage);
  const arr = readJson(st, RECO_STORAGE_KEYS.myList, []);
  if (!Array.isArray(arr)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of arr) {
    if (!raw || typeof raw !== "object") continue;
    const v = validateYouTubeUrl(raw.url);
    if (!v.ok) continue;
    if (seen.has(v.item.url)) continue;
    seen.add(v.item.url);
    out.push(makePlaylistItem(v.item, {
      title: cleanText(raw.label, 40) && !/^유튜브 (영상|재생목록|채널|라이브|검색|링크)$/.test(cleanText(raw.label, 40)) ? raw.label : "",
      addedAt: raw.addedAt,
      source: raw.source,
    }));
    if (out.length >= MAX_PLAYLISTS) break;
  }
  return out;
}

export function saveMyPlaylists(list, storage) {
  const st = resolveStorage(storage);
  const arr = (Array.isArray(list) ? list : [])
    .filter((x) => x && typeof x === "object" && isYouTubeUrlAllowed(x.url))
    .slice(0, MAX_PLAYLISTS);
  writeJson(st, RECO_STORAGE_KEYS.myList, arr);
  return arr;
}

/**
 * 공유/붙여넣기 텍스트에서 안전한 YouTube 링크만 골라 내 플레이리스트에 저장.
 * @returns {{ok:boolean, added:Array, skipped:Array, rejected:Array, total:number, error?:string}}
 */
export function addMyPlaylistFromText(text, { storage, title = "", source = "share", now = Date.now, max = 10 } = {}) {
  const parsed = parseSharedYouTubeText(text, { max, title });
  if (!parsed.ok) {
    return { ok: false, added: [], skipped: [], rejected: parsed.rejected, total: loadMyPlaylists(storage).length, error: parsed.note || "유튜브 링크를 찾지 못했어요" };
  }
  const list = loadMyPlaylists(storage);
  const existing = new Set(list.map((x) => x.url));
  const added = [];
  const skipped = [];
  const stamp = typeof now === "function" ? Number(now()) || Date.now() : Date.now();
  for (const it of parsed.items) {
    if (existing.has(it.url)) {
      skipped.push(it.url);
      continue;
    }
    const item = makePlaylistItem(it, { title: it.title || title, addedAt: stamp + added.length, source });
    list.unshift(item);
    existing.add(it.url);
    added.push(item);
  }
  const trimmed = list.slice(0, MAX_PLAYLISTS);
  saveMyPlaylists(trimmed, storage);
  return { ok: true, added, skipped, rejected: parsed.rejected, total: trimmed.length };
}

export function removeMyPlaylist(id, { storage } = {}) {
  const key = String(id || "");
  const list = loadMyPlaylists(storage);
  const next = list.filter((x) => x.id !== key);
  saveMyPlaylists(next, storage);
  return { ok: next.length !== list.length, total: next.length };
}

/* ─────────────────────────────────────────────────────────────
 * 5) 장르·분위기 12개 카탈로그 (검색 + 검증된 공식 채널/라이브)
 * ───────────────────────────────────────────────────────────── */

function makeGenre(id, label, cues, specs) {
  const entries = specs.map((spec, i) => {
    if (typeof spec === "string") {
      return Object.freeze({
        id: `${id}_${i + 1}`,
        kind: "search",
        title: spec,
        query: spec,
        url: ytSearchUrl(spec),
      });
    }
    return Object.freeze({
      id: `${id}_${i + 1}`,
      kind: spec.kind,
      title: spec.title,
      query: null,
      url: spec.url,
    });
  });
  return Object.freeze({
    id,
    label,
    cues: Object.freeze({
      time: Object.freeze({ dawn: 0, morning: 0, lunch: 0, night: 0, ...cues.time }),
      weather: Object.freeze({ clear: 0, rain: 0, snow: 0, ...cues.weather }),
    }),
    entries: Object.freeze(entries),
  });
}

export const GENRES = Object.freeze([
  makeGenre("latest", "최신가요",
    { time: { morning: 4, lunch: 2, night: 1 }, weather: { clear: 1 } },
    [
      "최신가요 2026",
      "요즘 인기 가요",
      "최신 K-POP 신곡",
      "가요 신곡 라이브",
      "이달의 인기 가요",
      { kind: "channel", title: "MBC K-POP 공식 채널", url: "https://www.youtube.com/@MBCkpop" },
      { kind: "channel", title: "SBS KPOP 공식 채널", url: "https://www.youtube.com/@SBSKPOP" },
      { kind: "channel", title: "KBS K-Pop 공식 채널", url: "https://www.youtube.com/@KBSKpop" },
    ]),

  makeGenre("pop", "팝",
    { time: { morning: 3, lunch: 2, night: 1 }, weather: { clear: 1 } },
    [
      "최신 팝송 2026",
      "인기 팝송 플레이리스트",
      "팝 명곡 모음",
      "팝송 라이브",
      "글로벌 팝 차트 인기곡",
      "pop hits playlist",
      "acoustic pop playlist",
      { kind: "channel", title: "NPR Music 공식 채널", url: "https://www.youtube.com/@NPRMusic" },
    ]),

  makeGenre("hiphop", "힙합",
    { time: { lunch: 2, night: 2 }, weather: {} },
    [
      "힙합 플레이리스트",
      "국내 힙합 신곡",
      "K-힙합 라이브",
      "붐뱁 힙합 플레이리스트",
      "힙합 라디오",
      "hip hop playlist",
      "freestyle rap session",
    ]),

  makeGenre("rnb", "R&B",
    { time: { lunch: 1, night: 2, dawn: 1 }, weather: { rain: 1 } },
    [
      "R&B 플레이리스트",
      "R&B 신곡",
      "K-R&B 플레이리스트",
      "r&b chill playlist",
      "neo soul playlist",
      "R&B 라이브",
      "R&B 라디오",
    ]),

  makeGenre("dance", "댄스",
    { time: { lunch: 3, night: 2 }, weather: { clear: 1 } },
    [
      "댄스 플레이리스트",
      "EDM 플레이리스트",
      "하우스 음악 플레이리스트",
      "클럽 댄스곡",
      "K-POP 댄스곡",
      "dance playlist 2026",
      "일렉트로닉 댄스 라이브",
    ]),

  makeGenre("ballad", "발라드",
    { time: { morning: 2, night: 2, dawn: 2 }, weather: { rain: 2, snow: 1 } },
    [
      "발라드 플레이리스트",
      "발라드 신곡",
      "잔잔한 발라드",
      "K-발라드 명곡",
      "감성 발라드 모음",
      "ballad playlist",
      "발라드 라이브",
    ]),

  makeGenre("rock", "록",
    { time: { morning: 1, lunch: 1, night: 2 } },
    [
      "록 플레이리스트",
      "국내 록 명곡",
      "클래식 록 명곡",
      "인디 록 플레이리스트",
      "rock playlist",
      "록 라이브",
      "록 발라드",
    ]),

  makeGenre("jazz", "재즈",
    { time: { morning: 2, lunch: 1, night: 1, dawn: 2 }, weather: { rain: 2, snow: 1 } },
    [
      "재즈 플레이리스트",
      "재즈 카페 음악",
      "스무스 재즈",
      "보사노바 재즈",
      "재즈 피아노",
      "jazz playlist",
      "재즈 라이브",
    ]),

  makeGenre("lofi", "로파이",
    { time: { morning: 1, lunch: 1, night: 1, dawn: 4 }, weather: { rain: 1, snow: 3 } },
    [
      { kind: "live", title: "Lofi Girl 공식 24시간 라이브", url: "https://www.youtube.com/@LofiGirl/live" },
      { kind: "live", title: "Chillhop Music 공식 24시간 라이브", url: "https://www.youtube.com/@ChillhopMusic/live" },
      "로파이 플레이리스트",
      "lofi hip hop radio",
      "lofi playlist",
      "집중할 때 듣는 로파이",
      "공부할 때 듣는 음악",
      { kind: "channel", title: "Lofi Girl 공식 채널", url: "https://www.youtube.com/@LofiGirl" },
    ]),

  makeGenre("trot", "트로트",
    { time: { morning: 2, lunch: 1 } },
    [
      "트로트 플레이리스트",
      "트로트 신곡",
      "트로트 명곡 모음",
      "트로트 메들리",
      "트로트 라이브",
      "트로트 인기곡",
      "신나는 트로트",
    ]),

  makeGenre("night", "야간 질주",
    { time: { night: 4, dawn: 1 }, weather: { rain: 1 } },
    [
      { kind: "channel", title: "Nightride FM 공식 채널", url: "https://www.youtube.com/@NightrideFM" },
      "야간 드라이브 음악",
      "신스웨이브 플레이리스트",
      "시티팝 플레이리스트",
      "밤 드라이브 음악",
      "retrowave playlist",
      "심야 드라이브 노래",
    ]),

  makeGenre("rain", "비 오는 날",
    { time: { morning: 1, lunch: 1, night: 2, dawn: 2 }, weather: { rain: 4, snow: 3 } },
    [
      "비 오는 날 듣기 좋은 노래",
      "비 오는 날 음악",
      "빗소리와 음악",
      "비 오는 날 재즈",
      "장마철 노래",
      "rainy day playlist",
      "비 오는 날 라이브",
    ]),
]);

export function getGenres() {
  return GENRES.map((g) => ({
    id: g.id,
    label: g.label,
    cues: { time: { ...g.cues.time }, weather: { ...g.cues.weather } },
    entries: g.entries.map((e) => ({ ...e })),
  }));
}

export function getGenre(id) {
  return GENRES.find((g) => g.id === id) || null;
}

export function genreLabels() {
  return GENRES.map((g) => g.label);
}

export function entryById(genreId, entryId) {
  const g = getGenre(genreId);
  if (!g) return null;
  return g.entries.find((e) => e.id === entryId) || null;
}

/* ─────────────────────────────────────────────────────────────
 * 6) [다음 추천 ↻] 셔플 덱 — 연속 중복 0건
 * ───────────────────────────────────────────────────────────── */

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

export function createGenreDeck(genreId, { rng = Math.random, storage, lastId = null } = {}) {
  const genre = getGenre(genreId);
  if (!genre) throw new Error(`unknown genre: ${genreId}`);
  const st = resolveStorage(storage);
  const lastMap = readJson(st, RECO_STORAGE_KEYS.last, {});
  let last = typeof lastId === "string" && lastId ? lastId : (lastMap && typeof lastMap === "object" ? String(lastMap[genreId] || "") : "");
  let bag = [];

  const refill = () => {
    const ids = genre.entries.map((e) => e.id);
    bag = shuffled(ids, rng);
    if (bag.length > 1 && bag[bag.length - 1] === last) {
      // 덱 경계에서도 직전 항목이 다시 나오지 않게 자리 바꿈
      const swapAt = bag.findIndex((x) => x !== last);
      if (swapAt >= 0) {
        const t = bag[swapAt];
        bag[swapAt] = bag[bag.length - 1];
        bag[bag.length - 1] = t;
      }
    }
  };
  const persist = () => {
    const cur = readJson(st, RECO_STORAGE_KEYS.last, {});
    const map = cur && typeof cur === "object" ? { ...cur } : {};
    map[genreId] = last;
    writeJson(st, RECO_STORAGE_KEYS.last, map);
  };
  const ensure = () => {
    if (bag.length === 0) refill();
  };

  return {
    genreId,
    get remaining() { return bag.length; },
    get lastId() { return last; },
    peek() {
      ensure();
      const id = bag[bag.length - 1];
      return entryById(genreId, id);
    },
    next() {
      ensure();
      let id = bag.pop();
      if (id === last && bag.length > 0) {
        // 같은 덱 안에서 바로 앞에 나온 항목이 또 나오면 안 되므로 한 번 더 뽑는다
        const again = bag.pop();
        bag.push(id);
        id = again;
      }
      last = id;
      persist();
      return entryById(genreId, id);
    },
    reset() {
      bag = [];
    },
  };
}

/* ─────────────────────────────────────────────────────────────
 * 7) 기기 내 추천 알고리즘 — 자주 누른 장르 + 시간대 + 날씨
 * ───────────────────────────────────────────────────────────── */

export function timeSlotOf(hour) {
  const h = ((Math.floor(Number(hour) || 0) % 24) + 24) % 24;
  if (h < 6) return "dawn";
  if (h < 11) return "morning";
  if (h < 17) return "lunch";
  return "night";
}

/** 날씨 입력(문자/객체/코드)을 "clear" | "rain" | "snow" 로 정규화 */
export function weatherKindOf(weather) {
  if (weather == null) return "clear";
  if (typeof weather === "string") {
    const t = weather.toLowerCase();
    if (/눈|snow|blizzard|sleet/.test(t)) return "snow";
    if (/비|소나기|장마|이슬비|rain|shower|drizzle|thunder|storm|monsoon/.test(t)) return "rain";
    return "clear";
  }
  if (typeof weather === "object") {
    const direct = weather.kind || weather.type;
    if (typeof direct === "string") {
      const v = weatherKindOf(direct);
      if (["rain", "snow", "clear"].includes(direct.toLowerCase()) || /비|눈/.test(direct)) return v;
    }
    const textParts = [weather.text, weather.desc, weather.description, weather.condition, weather.main, weather.summary];
    if (Array.isArray(weather.weather)) {
      for (const w of weather.weather) {
        if (typeof w === "string") textParts.push(w);
        else if (w && typeof w === "object") textParts.push(w.main, w.description, w.text);
      }
    } else if (typeof weather.weather === "string") {
      textParts.push(weather.weather);
    }
    const text = textParts.filter((x) => typeof x === "string").join(" ");
    if (text) {
      const byText = weatherKindOf(text);
      if (byText !== "clear") return byText;
    }
    const code = Number(weather.code ?? weather.weatherCode ?? weather.id);
    if (Number.isFinite(code)) {
      if ((code >= 600 && code <= 622) || (code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
      if ((code >= 200 && code <= 321) || (code >= 500 && code <= 531) || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return "rain";
    }
    const temp = Number(weather.temp ?? weather.temperature);
    if (/눈|snow/i.test(text) && Number.isFinite(temp) && temp <= 0) return "snow";
  }
  return "clear";
}

function hash32(str) {
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function dayJitter(dateKey, genreId) {
  return (hash32(`${dateKey || ""}|${genreId}`) % 241) / 1000; // 0 ~ 0.240
}

export function normalizeTaps(input) {
  const counts = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return counts;
  const src = input.counts && typeof input.counts === "object" ? input.counts : input;
  for (const g of GENRES) {
    const n = Math.floor(Number(src[g.id]));
    if (Number.isFinite(n) && n > 0) counts[g.id] = Math.min(9999, n);
  }
  return counts;
}

const FREQ_WEIGHT_MAX = 4.0;
const CUE_WEIGHT = 0.9;

export function scoreGenres({ hour = 12, weather = "clear", taps = {}, dateKey = "", slot = null, kind = null } = {}) {
  const timeSlot = slot || timeSlotOf(hour);
  const weatherKind = kind || weatherKindOf(weather);
  const counts = normalizeTaps(taps);
  let maxTap = 0;
  for (const g of GENRES) {
    const c = counts[g.id] || 0;
    if (c > maxTap) maxTap = c;
  }
  const scored = GENRES.map((genre, order) => {
    const count = counts[genre.id] || 0;
    const freqScore = maxTap > 0 ? FREQ_WEIGHT_MAX * (count / maxTap) : 0;
    const timeWeight = genre.cues.time[timeSlot] || 0;
    const weatherWeight = genre.cues.weather[weatherKind] || 0;
    const timeScore = timeWeight * CUE_WEIGHT;
    const weatherScore = weatherWeight * CUE_WEIGHT;
    const jitter = dayJitter(dateKey, genre.id);
    const total = freqScore + timeScore + weatherScore + jitter;
    const parts = [];
    if (count > 0 && freqScore >= 1) parts.push("자주 듣는 장르");
    if (timeWeight >= 2) parts.push(`${TIME_SLOT_LABEL[timeSlot]}에 어울려요`);
    if (weatherWeight >= 2) parts.push(`${WEATHER_LABEL[weatherKind]} 오는 날 추천`);
    if (!parts.length) parts.push("오늘의 추천");
    return {
      genreId: genre.id,
      label: genre.label,
      order,
      tapCount: count,
      freqScore: Math.round(freqScore * 100) / 100,
      timeWeight,
      weatherWeight,
      timeScore: Math.round(timeScore * 100) / 100,
      weatherScore: Math.round(weatherScore * 100) / 100,
      jitter: Math.round(jitter * 1000) / 1000,
      score: Math.round(total * 100) / 100,
      reason: parts.join(" · "),
    };
  });
  scored.sort((a, b) => b.score - a.score || b.jitter - a.jitter || a.order - b.order);
  return scored.map((x, i) => ({ ...x, rank: i + 1 }));
}

export function recommendToday({ hour = 12, weather = "clear", taps = {}, dateKey = "", limit = 3, slot = null, kind = null } = {}) {
  const timeSlot = slot || timeSlotOf(hour);
  const weatherKind = kind || weatherKindOf(weather);
  const top = scoreGenres({ hour, weather, taps, dateKey, slot: timeSlot, kind: weatherKind }).slice(0, Math.max(0, Math.floor(Number(limit) || 0)));
  return top.map((r) => {
    const genre = getGenre(r.genreId);
    return {
      ...r,
      timeSlot,
      timeSlotLabel: TIME_SLOT_LABEL[timeSlot],
      weatherKind,
      weatherLabel: WEATHER_LABEL[weatherKind],
      entry: genre.entries[0],
      genre,
    };
  });
}

/* ─────────────────────────────────────────────────────────────
 * 8) localStorage 저장 (탭 빈도 · 마지막 추천 · 내 플레이리스트)
 * ───────────────────────────────────────────────────────────── */

const memoryStore = new Map();
const fallbackStorage = {
  getItem: (k) => (memoryStore.has(k) ? memoryStore.get(k) : null),
  setItem: (k, v) => { memoryStore.set(k, String(v)); },
  removeItem: (k) => { memoryStore.delete(k); },
};

export function resolveStorage(storage) {
  if (storage && typeof storage.getItem === "function" && typeof storage.setItem === "function") return storage;
  try {
    if (typeof globalThis !== "undefined" && globalThis.localStorage && typeof globalThis.localStorage.getItem === "function") {
      return globalThis.localStorage;
    }
  } catch (e) {}
  return fallbackStorage;
}

function readJson(st, key, fallback) {
  try {
    const raw = st.getItem(key);
    if (raw == null || raw === "") return fallback;
    const val = JSON.parse(raw);
    return val == null ? fallback : val;
  } catch (e) {
    return fallback;
  }
}

function writeJson(st, key, val) {
  try {
    st.setItem(key, JSON.stringify(val));
    return true;
  } catch (e) {
    return false;
  }
}

function dateKeyOf(input) {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const d = input instanceof Date ? input : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseDateKey(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(t) ? t : null;
}

function decayedCounts(state, dateKey) {
  const counts = normalizeTaps(state && state.counts);
  const from = parseDateKey(state && state.date);
  const to = parseDateKey(dateKey);
  if (from == null || to == null || to <= from) return counts;
  const days = Math.round((to - from) / 86400000);
  const factor = Math.pow(0.5, days);
  const out = {};
  for (const [k, v] of Object.entries(counts)) {
    const n = Math.floor(v * factor);
    if (n > 0) out[k] = n;
  }
  return out;
}

export function loadTapState(storage, dateKey = "") {
  const st = resolveStorage(storage);
  const raw = readJson(st, RECO_STORAGE_KEYS.taps, null);
  const state = { date: "", counts: {} };
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    state.date = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || "")) ? raw.date : "";
    state.counts = normalizeTaps(raw.counts || raw);
  }
  const today = dateKey ? dateKeyOf(dateKey) : "";
  if (today) return { date: today, counts: decayedCounts(state, today) };
  return state;
}

export function recordGenreTap(genreId, { storage, dateKey = "", now = null } = {}) {
  if (!getGenre(genreId)) return { ok: false, reason: "unknown_genre", counts: {} };
  const st = resolveStorage(storage);
  const today = dateKey ? dateKeyOf(dateKey) : dateKeyOf(now || new Date());
  const cur = loadTapState(st, today);
  const counts = { ...cur.counts };
  counts[genreId] = Math.min(9999, (counts[genreId] || 0) + 1);
  writeJson(st, RECO_STORAGE_KEYS.taps, { date: today, counts });
  return { ok: true, genreId, counts, date: today };
}

export function clearTapState(storage) {
  const st = resolveStorage(storage);
  try { st.removeItem(RECO_STORAGE_KEYS.taps); } catch (e) {}
  return true;
}

/* ─────────────────────────────────────────────────────────────
 * 9) 라디오 탭 데이터 분리 — 국내 공식 무료 라디오 앱
 *    (KBS 콩 · MBC 미니 · SBS 고릴라: Google Play 공식 패키지명 확인 2026-12-25)
 * ───────────────────────────────────────────────────────────── */

export const RADIO_TAB = Object.freeze({
  id: "radio",
  title: "라디오",
  subtitle: "방송사 공식 앱·웹에서 무료로 듣는 라디오",
  footerNote: "라디오는 화면을 꺼도 계속 재생돼요",
  domesticApps: Object.freeze([
    Object.freeze({
      id: "kbs_kong",
      broadcaster: "KBS",
      name: "KBS 콩",
      packageName: "kr.co.kbs.kong",
      playStoreUrl: "https://play.google.com/store/apps/details?id=kr.co.kbs.kong",
      webUrl: "https://radio.kbs.co.kr/",
      channels: Object.freeze(["KBS Cool FM (2FM)", "KBS Classic FM (1FM)", "KBS 1라디오", "KBS Happy FM (2라디오)"]),
      note: "KBS 공식 라디오 앱·웹 · 무료 실시간 청취",
      verifiedAt: "2026-12-25",
    }),
    Object.freeze({
      id: "mbc_mini",
      broadcaster: "MBC",
      name: "MBC 미니",
      packageName: "com.imbc.mini",
      playStoreUrl: "https://play.google.com/store/apps/details?id=com.imbc.mini",
      webUrl: "https://mini.imbc.com/",
      channels: Object.freeze(["MBC FM4U (91.9)", "MBC 표준FM (95.9)"]),
      note: "iMBC 공식 라디오 앱·웹 · 무료 실시간 청취",
      verifiedAt: "2026-12-25",
    }),
    Object.freeze({
      id: "sbs_gorilla",
      broadcaster: "SBS",
      name: "SBS 고릴라",
      packageName: "com.appgate.gorealra",
      playStoreUrl: "https://play.google.com/store/apps/details?id=com.appgate.gorealra",
      webUrl: "https://www.sbs.co.kr/radio",
      channels: Object.freeze(["SBS Power FM (107.7)", "SBS Love FM (103.5)", "고릴라 M"]),
      note: "SBSi 공식 라디오 앱·웹 · 무료 실시간 청취",
      verifiedAt: "2026-12-25",
    }),
  ]),
});

/** 라디오 탭 데이터 복사본(음악 추천 데이터와 완전 분리) */
export function radioTabData() {
  return {
    id: RADIO_TAB.id,
    title: RADIO_TAB.title,
    subtitle: RADIO_TAB.subtitle,
    footerNote: RADIO_TAB.footerNote,
    domesticApps: RADIO_TAB.domesticApps.map((a) => ({
      ...a,
      channels: a.channels.slice(),
    })),
  };
}

/** 라디오 앱 1탭 실행 정보 — Android 패키지 우선, 없으면 공식 웹, 없으면 Play 스토어 */
export function radioLaunchFor(id) {
  const app = RADIO_TAB.domesticApps.find((a) => a.id === id);
  if (!app) return { ok: false, reason: "unknown_radio_app" };
  return {
    ok: true,
    id: app.id,
    name: app.name,
    strategy: ["android_package", "web", "play_store"],
    packageName: app.packageName,
    webUrl: app.webUrl,
    playStoreUrl: app.playStoreUrl,
  };
}

/* ─────────────────────────────────────────────────────────────
 * 10) 통합 추천기 (앱에서 바로 쓰는 객체)
 * ───────────────────────────────────────────────────────────── */

export function createMusicRecommender({ storage, rng = Math.random, now = () => new Date() } = {}) {
  const st = resolveStorage(storage);
  const decks = new Map();
  const deckFor = (genreId) => {
    if (!decks.has(genreId)) decks.set(genreId, createGenreDeck(genreId, { rng, storage: st }));
    return decks.get(genreId);
  };

  return {
    version: MUSIC_RECO_VERSION,
    genres: getGenres,
    today({ hour, weather, dateKey, limit = 3, weatherKind = null } = {}) {
      const d = now();
      const h = hour == null ? d.getHours() : hour;
      const dk = dateKey || dateKeyOf(d);
      const tapsState = loadTapState(st, dk);
      const list = recommendToday({
        hour: h,
        weather: weather == null ? "clear" : weather,
        taps: tapsState.counts,
        dateKey: dk,
        limit,
        kind: weatherKind || weatherKindOf(weather == null ? "clear" : weather),
      });
      return list.map((r) => ({
        ...r,
        entry: deckFor(r.genreId).peek(),
      }));
    },
    next(genreId) {
      if (!getGenre(genreId)) return { ok: false, reason: "unknown_genre" };
      const entry = deckFor(genreId).next();
      const target = entry ? openTargetFor(entry.url) : { ok: false };
      return { ok: !!entry, genreId, entry, openUrl: target.ok ? target.url : "" };
    },
    peek(genreId) {
      if (!getGenre(genreId)) return null;
      return deckFor(genreId).peek();
    },
    tap(genreId, opts = {}) {
      return recordGenreTap(genreId, { storage: st, dateKey: opts.dateKey || dateKeyOf(now()), now });
    },
    taps(dateKey) {
      return loadTapState(st, dateKey || dateKeyOf(now())).counts;
    },
    clearTaps() {
      return clearTapState(st);
    },
    addPlaylist(text, opts = {}) {
      return addMyPlaylistFromText(text, { ...opts, storage: st, now: opts.now || (() => Number(now())) });
    },
    playlists() {
      return loadMyPlaylists(st);
    },
    removePlaylist(id) {
      return removeMyPlaylist(id, { storage: st });
    },
    radioTab() {
      return radioTabData();
    },
    radioLaunch(id) {
      return radioLaunchFor(id);
    },
  };
}
