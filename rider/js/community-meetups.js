/* ═══════════════════════════════════════════════════════════════════════════════
 * MAXIMUM RIDER v4.3.108 (초안) — 번개(모임) 카드 + 지역방 고정 모임 슬롯 (로컬 우선)
 *  위치: work/pages-repo/rider/js/community-meetups.js (신규 · sw.js SHELL 등록)
 *
 *  · 저장: LS "rider_meetups_v1" (서버 /api/meetups 연결 전 로컬 폴백 — community-ui 글쓰기와 같은 방식)
 *  · 필드: id, kind(flash|regular), roomKind(district|national|crew), roomKey(예: d_11710),
 *          districtCode, districtLabel, title, body, hostUid, hostName, hostGrade,
 *          startsAt, endsAt, placeName, placeLat, placeLng, courseName, courseKm, courseGpxUrl,
 *          cap, levelMin, levelMax, going:[{uid,name,level}], rainCancel(bool), status(open|closed|cancelled|done),
 *          createdAt, updatedAt
 *  · 정기 슬롯: regular 모임은 weekday(0~6) + time("20:00") 를 가져 지역방 상단 고정 슬롯에 "다음 모임" 계산.
 *  · 일반 라이더(casual) 전용 — isRoleAllowed("meetup.list", role) 로 게이트(app.js/community-ui.js).
 * ═══════════════════════════════════════════════════════════════════════════════ */
import { canCreateMeetup, canJoinMeetup, hostGradeOf, levelOfXp, TRUST_GATE } from "./community-core.js";

export const LS_MEETUPS = "rider_meetups_v1";
const WKD = ["일", "월", "화", "수", "목", "금", "토"];

export function loadMeetups(store) {
  try { const a = JSON.parse(store.getItem(LS_MEETUPS) || "null"); if (Array.isArray(a)) return a; } catch (e) {}
  return seedMeetups();
}
export function saveMeetups(store, list) { try { store.setItem(LS_MEETUPS, JSON.stringify((list || []).slice(0, 200))); } catch (e) {} }

export function seedMeetups(now = Date.now()) {
  const d = new Date(now); d.setHours(20, 0, 0, 0);
  const today20 = d.getTime() <= now ? d.getTime() + 86400000 : d.getTime();
  return [{
    id: "mt_seed_songpa_1", kind: "flash", roomKind: "district", roomKey: "d_11710", districtCode: "11710", districtLabel: "송파구",
    title: "오늘 밤 한강 야간 번개 — 뚝섬 → 잠실", body: "뚝섬유원지역 2번 출구 집합. 헬멧 필수, 선두질주 금지. 초보 라이더 환영!",
    hostUid: "u_seed_hangang", hostName: "한강라이더", hostGrade: "local", hostManner: 4.9, hostMannerCount: 12,
    startsAt: today20, endsAt: today20 + 2 * 3600000,
    placeName: "뚝섬유원지역 2번 출구", placeLat: 37.5312, placeLng: 127.0668,
    courseName: "한강 야간 루트", courseKm: 32.4, courseGpxUrl: "",
    cap: 8, levelMin: 3, levelMax: 5, rainCancel: true, status: "open",
    going: [{ uid: "u1", name: "오금스쿠터", level: 4 }, { uid: "u2", name: "잠실러너", level: 3 }, { uid: "u3", name: "송파쏘렌토", level: 5 }, { uid: "u4", name: "문정라이더", level: 3 }, { uid: "u5", name: "강동바이크", level: 4 }],
    createdAt: now - 3600000, updatedAt: now - 3600000, local: true,
  }];
}

export function meetupStatusOf(m, now = Date.now()) {
  if (!m) return "";
  if (m.status === "cancelled") return "cancelled";
  if (m.status === "done" || (m.endsAt && now > m.endsAt)) return "done";
  if (m.cap > 0 && goingCount(m) >= m.cap) return "closed";
  return "open";
}
export function goingCount(m) { return Array.isArray(m.going) ? m.going.length : 0; }
export function isGoing(m, uid) { return !!(m && Array.isArray(m.going) && m.going.some((g) => g.uid === uid)); }

/* 정기 모임 다음 회차 계산 (weekday 0~6 · time "20:00") */
export function nextRegularAt(weekday, time, from = Date.now()) {
  const [hh, mm] = String(time || "20:00").split(":").map(Number);
  const d = new Date(from); d.setHours(hh || 20, mm || 0, 0, 0);
  const diff = ((+weekday - d.getDay()) + 7) % 7;
  d.setDate(d.getDate() + diff);
  if (d.getTime() <= from) d.setDate(d.getDate() + 7);
  return d.getTime();
}
/* 지역방 고정 모임 슬롯: 그 방(roomKey)에서 가장 가까운 다가오는 모임 1개 */
export function pinnedMeetupFor(roomKey, list, now = Date.now()) {
  const arr = (list || []).filter((m) => m && m.roomKey === roomKey && m.status !== "cancelled" && m.status !== "done" && (+m.startsAt || 0) + 3600000 >= now);
  arr.sort((a, b) => (+a.startsAt || 0) - (+b.startsAt || 0));
  return arr[0] || null;
}

export function createMeetup(store, data, ctx) {
  const chk = canCreateMeetup(ctx || {});
  if (!chk.ok) return { ok: false, reason: chk.reason, msg: chk.msg };
  const now = Date.now();
  const m = {
    id: "mt_" + now.toString(36), kind: data.kind === "regular" ? "regular" : "flash",
    roomKind: data.roomKind || "district", roomKey: data.roomKey || "", districtCode: data.districtCode || "", districtLabel: data.districtLabel || "",
    title: String(data.title || "").trim().slice(0, 40), body: String(data.body || "").trim().slice(0, 300),
    hostUid: ctx.uid || "", hostName: ctx.nick || "라이더", hostGrade: hostGradeOf(ctx.hostScore || 0).key,
    startsAt: +data.startsAt || now + 3600000, endsAt: +data.endsAt || (+data.startsAt || now + 3600000) + 2 * 3600000,
    placeName: String(data.placeName || "").slice(0, 40), placeLat: data.placeLat ?? null, placeLng: data.placeLng ?? null,
    courseName: String(data.courseName || "").slice(0, 40), courseKm: +data.courseKm || 0, courseGpxUrl: String(data.courseGpxUrl || "").slice(0, 300),
    cap: Math.max(2, Math.min(50, +data.cap || 8)), levelMin: Math.max(1, +data.levelMin || 1), levelMax: Math.min(99, +data.levelMax || 99),
    weekday: data.kind === "regular" ? (+data.weekday || 0) : null, time: data.kind === "regular" ? (data.time || "20:00") : "",
    rainCancel: data.rainCancel !== false, status: "open", going: [{ uid: ctx.uid || "me", name: ctx.nick || "나", level: +ctx.level || 1 }],
    createdAt: now, updatedAt: now, local: true,
  };
  if (m.title.length < 4) return { ok: false, reason: "title", msg: "모임 제목은 4자 이상 적어 주세요" };
  if (!m.placeName) return { ok: false, reason: "place", msg: "출발지를 골라 주세요" };
  if (m.levelMin > m.levelMax) return { ok: false, reason: "level", msg: "레벨 구간이 뒤집혔어요" };
  const list = loadMeetups(store); list.unshift(m); saveMeetups(store, list);
  return { ok: true, meetup: m, msg: "" };
}

export function joinMeetup(store, id, ctx) {
  const list = loadMeetups(store); const m = list.find((x) => x.id === id);
  if (!m) return { ok: false, reason: "not_found", msg: "모임을 찾을 수 없어요" };
  if (isGoing(m, ctx.uid)) { m.going = m.going.filter((g) => g.uid !== ctx.uid); m.updatedAt = Date.now(); saveMeetups(store, list); return { ok: true, joined: false, meetup: m, msg: "참가를 취소했어요" }; }
  const chk = canJoinMeetup({ trust: ctx.trust, myLevel: ctx.level || levelOfXp(0), meetup: { ...m, goingCount: goingCount(m) }, role: ctx.role });
  if (!chk.ok) return { ok: false, reason: chk.reason, msg: chk.msg };
  m.going.push({ uid: ctx.uid, name: ctx.nick || "라이더", level: +ctx.level || 1 }); m.updatedAt = Date.now(); saveMeetups(store, list);
  return { ok: true, joined: true, meetup: m, msg: "참가 완료! 모임에서 만나요" };
}
export function setRainCancel(store, id, uid, on) {
  const list = loadMeetups(store); const m = list.find((x) => x.id === id);
  if (!m || m.hostUid !== uid) return { ok: false };
  m.rainCancel = !!on; m.updatedAt = Date.now(); saveMeetups(store, list); return { ok: true, meetup: m };
}
export function cancelMeetup(store, id, uid) {
  const list = loadMeetups(store); const m = list.find((x) => x.id === id);
  if (!m || m.hostUid !== uid) return { ok: false };
  m.status = "cancelled"; m.cancelledAt = Date.now(); m.updatedAt = Date.now(); saveMeetups(store, list); return { ok: true, meetup: m };
}

/* ── HTML (기존 openSheet + miSvg 사용 · 문자열만 반환) ─────────────────────── */
export function fmtMeetWhen(ts, now = Date.now()) {
  const d = new Date(+ts); if (isNaN(d.getTime())) return "";
  const n = new Date(now); const s = new Date(now); s.setHours(0, 0, 0, 0);
  const dd = new Date(+ts); dd.setHours(0, 0, 0, 0);
  const diff = Math.round((dd - s) / 86400000);
  const day = diff === 0 ? "오늘" : diff === 1 ? "내일" : `${d.getMonth() + 1}/${d.getDate()}(${WKD[d.getDay()]})`;
  const hh = String(d.getHours()).padStart(2, "0"), mm = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${hh}:${mm}`;
}
export function levelRangeText(m) {
  const lo = +m.levelMin || 1, hi = +m.levelMax || 99;
  return (lo <= 1 && hi >= 99) ? "레벨 무제한" : (lo === hi ? `Lv.${lo}` : `Lv.${lo}~${hi}`);
}
export function meetupCardHTML(m, { sv, esc, meUid, now = Date.now() } = {}) {
  const e = esc || ((x) => String(x == null ? "" : x));
  const st = meetupStatusOf(m, now);
  const gc = goingCount(m), left = Math.max(0, (+m.cap || 0) - gc);
  const joined = !!meUid && isGoing(m, meUid);
  const stTxt = st === "open" ? `모집중 ${gc}/${m.cap}` : st === "closed" ? "마감" : st === "cancelled" ? "취소됨" : "종료";
  const hostGrade = hostGradeOf(0); void hostGrade;
  return `<article class="mt-card" data-meetup-id="${e(m.id)}">
    <div class="mt-chips"><span class="mt-tag gold">${sv ? sv("clock") : ""}${m.kind === "regular" ? "정기" : "번개"} · ${e(fmtMeetWhen(m.startsAt, now))}</span><span class="mt-tag ${st === "open" ? "green" : ""}">${stTxt}</span><span class="mt-tag">${sv ? sv("level") : ""}${e(levelRangeText(m))}</span></div>
    <h3 class="mt-title">${e(m.title)}</h3>
    <div class="mt-meta"><span>${sv ? sv("pin") : ""}${e(m.placeName)}</span>${m.courseName ? `<span>${sv ? sv("route") : ""}${e(m.courseName)} · ${e(m.courseKm)}km</span>` : ""}</div>
    <div class="mt-foot"><span class="mt-left">정원 ${e(m.cap)}명${m.rainCancel ? " · 우천 취소" : ""}</span>
      <button class="mt-join ${joined ? "on" : ""}" type="button" data-meetup-join="${e(m.id)}" ${st !== "open" && !joined ? "disabled" : ""}>${joined ? "참가 취소" : "참가"}</button></div>
  </article>`;
}
