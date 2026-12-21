/* 맥시멈라이더 v4.0.4 — 음성통화 스피커 모드 (Android WebView AudioManager 브리지 + 브라우저 폴백)
 *  · 대표님 지시: 앱상 다자간·1:1 음성통화가 이어피스로 빠지지 않고 스피커폰으로 들리게.
 *  · Android 네이티브(window.AndroidRider.setVoiceAudio) 가 MODE_IN_COMMUNICATION + setSpeakerphoneOn 을 적용
 *      - mode "auto"      : 블루투스 헤드셋/헬멧 연결 시 블루투스 우선, 미연결 시 스피커폰 ON
 *      - mode "speaker"   : 스피커폰 강제 ON
 *      - mode "earpiece"  : 수화기(이어피스)로
 *  · 브라우저/PWA·테스트: 상태 시뮬레이션만(네이티브 없음) — UI [🔊 스피커] 버튼은 동일하게 동작
 */
const LS_SPEAKER = "rider_speaker_pref_v1";
let pref = "auto";
let last = { speaker: true, bluetooth: false, mode: "auto", active: false, native: false };

function native() {
  try { return (typeof window !== "undefined" && window.AndroidRider && typeof window.AndroidRider.setVoiceAudio === "function") ? window.AndroidRider : null; } catch (e) { return null; }
}
export function initSpeaker() {
  try { const v = localStorage.getItem(LS_SPEAKER); if (["auto", "speaker", "earpiece"].includes(v)) pref = v; } catch (e) { /* ignore */ }
  return getSpeakerState();
}
export function hasNativeSpeaker() { return !!native(); }
export function getSpeakerPref() { return pref; }
export function setSpeakerPref(next) {
  pref = ["auto", "speaker", "earpiece"].includes(next) ? next : "auto";
  try { localStorage.setItem(LS_SPEAKER, pref); } catch (e) { /* ignore */ }
  return pref;
}
/* 통화/음성채팅 시작 시 호출 — 현재 설정(자동/스피커/수화기)을 네이티브 AudioManager 에 적용 */
export function applyVoiceAudio() {
  const n = native();
  if (n) {
    try {
      const res = n.setVoiceAudio(pref);
      if (res) { try { last = { ...last, ...JSON.parse(res), native: true, active: true }; } catch (e) { last = { ...last, mode: pref, native: true, active: true }; } }
      else last = { ...last, mode: pref, native: true, active: true };
      return getSpeakerState();
    } catch (e) { /* ignore → 폴백 */ }
  }
  const speaker = pref === "speaker" ? true : pref === "earpiece" ? false : !last.bluetooth;
  last = { ...last, mode: pref, speaker, active: true, native: false };
  return getSpeakerState();
}
/* 통화/음성채팅 종료 시 호출 — AudioManager 를 NORMAL 로 복원 */
export function stopVoiceAudio() {
  const n = native();
  if (n) { try { n.stopVoiceAudio(); } catch (e) { /* ignore */ } }
  last = { ...last, active: false };
  return getSpeakerState();
}
/* [🔊 스피커] 버튼 1탭 토글 — 스피커(또는 BT)면 수화기로, 수화기면 스피커로 */
export function toggleSpeaker() {
  const cur = getSpeakerState();
  const onSpeaker = cur.speaker && !cur.bluetooth;
  setSpeakerPref(onSpeaker ? "earpiece" : "speaker");
  return applyVoiceAudio();
}
export function getSpeakerState() {
  const st = { ...last, pref, native: !!native() };
  st.label = st.bluetooth ? "🎧 블루투스" : st.speaker ? "🔊 스피커 ON" : "🔈 수화기";
  st.short = st.bluetooth ? "🎧 BT" : st.speaker ? "🔊 스피커" : "🔈 수화기";
  return st;
}
/* 테스트·진단용: 블루투스 연결 상태 시뮬레이션(네이티브 미연결 환경) */
export function simBluetooth(on) {
  last = { ...last, bluetooth: !!on };
  if (pref === "auto") last.speaker = !on;
  return getSpeakerState();
}
