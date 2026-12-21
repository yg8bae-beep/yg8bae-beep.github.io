/* 공통 도우미 — DOM, 숫자/시간 표기, 거리 계산, 시트/토스트 */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const uid = (p = "id") => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export const fmtInt = (n) => Math.round(Number(n) || 0).toLocaleString("ko-KR");
export const fmtWon = (n) => `${fmtInt(n)}원`;
export const fmtKm = (n) => {
  const v = Number(n) || 0;
  if (v > 0 && v < 1) return v.toFixed(2);
  return v.toFixed(1);
};
export const fmtClock = (sec) => {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
};
export const fmtAgo = (ts) => {
  if (!ts) return "";
  const d = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (d < 5) return "방금";
  if (d < 60) return `${d}초 전`;
  if (d < 3600) return `${Math.floor(d / 60)}분 전`;
  return `${Math.floor(d / 3600)}시간 전`;
};
export const fmtTime = (ts) => {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
export const fmtDistM = (km) => (km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`);

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/* 두 좌표 사이 거리(km, 하버사인) */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* 방위각(도, 0=북, 90=동) */
export function bearingDeg(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/* 문자열 -> 고정 색 (라이더 아바타) */
const PALETTE = ["#FFB454", "#7BD88F", "#6FD3FF", "#C4A7FF", "#FF9AA2", "#FFD166", "#8CE0C8"];
export function colorFor(str = "") {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
export const initialOf = (name = "?") => (String(name).trim()[0] || "?").toUpperCase();

/* ---------- 토스트 ---------- */
export function toast(msg, type = "") {
  const root = $("#toast-root");
  if (!root) return;
  while (root.children.length >= 2) root.firstElementChild.remove();
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .25s ease";
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

/* ---------- 바텀 시트 ---------- */
let currentSheet = null;

export function closeSheet() {
  if (currentSheet) {
    currentSheet.backdrop.remove();
    currentSheet = null;
  }
}

export function openSheet({ title = "", desc = "", body = "", onMount = null, dismissable = true }) {
  closeSheet();
  const backdrop = document.createElement("div");
  backdrop.className = "sheet-backdrop";
  backdrop.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head">
        <h2>${esc(title)}</h2>
        <button class="sheet-close" type="button" data-close aria-label="닫기">✕</button>
      </div>
      ${desc ? `<p class="sheet-desc">${desc}</p>` : ""}
      <div class="sheet-body">${body}</div>
    </div>`;
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop && dismissable) closeSheet();
    if (e.target.closest("[data-close]")) closeSheet();
  });
  document.getElementById("modal-root").appendChild(backdrop);
  currentSheet = { backdrop, el: backdrop.querySelector(".sheet") };
  if (onMount) onMount(currentSheet.el, closeSheet);
  return currentSheet;
}

/* 확인 대화상자 */
export function openConfirm({ title, message, confirmText = "확인", cancelText = "취소", danger = false, onConfirm }) {
  openSheet({
    title,
    body: `
      <p style="font-size:14px;color:var(--muted);line-height:1.55;margin-bottom:16px">${message}</p>
      <div class="btn-row">
        <button class="btn btn-ghost" type="button" data-close>${esc(cancelText)}</button>
        <button class="btn ${danger ? "btn-danger" : "btn-primary"}" type="button" id="cf-ok">${esc(confirmText)}</button>
      </div>`,
    onMount(el) {
      el.querySelector("#cf-ok").addEventListener("click", () => {
        closeSheet();
        onConfirm && onConfirm();
      });
    },
  });
}

/* 클립보드 복사 (실패 시 textarea 대체) */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fallthrough */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

export function vibrate(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch (e) { /* ignore */ }
}

export function speak(text) {
  // v4.0.1: 차분하고 또박또박한 서울 표준어 안내음 (ko-KR · rate 0.95 · pitch 1.0)
  try {
    if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR";
      u.rate = 0.95;
      u.pitch = 1.0;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  } catch (e) { /* ignore */ }
}
