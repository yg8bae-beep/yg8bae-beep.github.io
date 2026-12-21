/* 주행 스타일 분석 — 100% 휴대폰 안에서 계산(서버비 0원)
   규칙: 1초당 시속 13km/h 이상 급변 감지(급가속·급정거), 정지 상태에서 20km/h 돌파(급출발),
   주행 중(시속 10km/h 이상) 화면 터치(폰 조작). */
import { haversineKm, bearingDeg, clamp } from "./util.js";

export const RULES = {
  HARSH_DV_PER_SEC: 13,        // 1초당 시속 13km/h 이상 변화
  HARSH_ACCEL_MIN_SPEED: 15,
  HARSH_START_FROM: 4,
  HARSH_START_TO: 20,
  HARSH_BRAKE_MIN_PREV: 15,
  PHONE_USE_MIN_SPEED: 10,
  CAMERA_ALERT_KM: 0.35,
  EVENT_DEBOUNCE_MS: 3000,
  PHONE_DEBOUNCE_MS: 5000,
  MAX_ACCURACY_M: 60,
};

export const PENALTY = { harshStart: 4, harshAccel: 3, harshBrake: 5, phoneUse: 8 };
export const EVENT_LABEL = {
  harshStart: "급출발",
  harshAccel: "급가속",
  harshBrake: "급정거",
  phoneUse: "주행 중 폰 조작",
};

export function emptyCounts() {
  return { harshStart: 0, harshAccel: 0, harshBrake: 0, phoneUse: 0 };
}

export function scoreOf(counts = {}) {
  const p =
    (counts.harshStart || 0) * PENALTY.harshStart +
    (counts.harshAccel || 0) * PENALTY.harshAccel +
    (counts.harshBrake || 0) * PENALTY.harshBrake +
    (counts.phoneUse || 0) * PENALTY.phoneUse;
  return clamp(100 - p, 0, 100);
}

export function gradeOf(score) {
  if (score >= 90) return { label: "안전왕", tone: "good" };
  if (score >= 75) return { label: "양호", tone: "ok" };
  if (score >= 60) return { label: "주의", tone: "warn" };
  return { label: "위험", tone: "bad" };
}

export function emptyStats() {
  return { distanceKm: 0, maxSpeed: 0, score: 100, counts: emptyCounts(), tripTimeSec: 0 };
}

/* 한 번의 주행을 추적하는 계산기 (순수 계산 — 네트워크 없음) */
export function createTripTracker({ onEvent } = {}) {
  let prev = null;
  let active = false;
  let startedAt = null;
  let lastT = null;
  let distanceKm = 0;
  let maxSpeed = 0;
  let lastSpeed = 0;
  const counts = emptyCounts();
  const lastEventAt = {};
  const log = [];

  function emit(type, t, detail = "") {
    const gap = type === "phoneUse" ? RULES.PHONE_DEBOUNCE_MS : RULES.EVENT_DEBOUNCE_MS;
    if (lastEventAt[type] && t - lastEventAt[type] < gap) return;
    lastEventAt[type] = t;
    counts[type] += 1;
    const ev = { type, t, detail, label: EVENT_LABEL[type] };
    log.unshift(ev);
    if (log.length > 30) log.pop();
    if (onEvent) onEvent(ev);
  }

  function start(t = Date.now()) {
    active = true;
    startedAt = t;
    lastT = t;
    prev = null;
    return stats();
  }

  function addFix({ lat, lng, speedKmh = null, accuracy = 10, t = Date.now(), motion = null }) {
    const speed = Math.max(0, Number(speedKmh) || 0);
    // v3: 도보(픽업·전달) 중 흔들림은 급출발·급가속·급정거로 오인식하지 않는다 (안전점수 감점 방지)
    const walking = motion === "walking";
    let dt = 1;
    if (prev) {
      dt = Math.max(0.2, (t - prev.t) / 1000);
      const accOk = accuracy == null || accuracy <= RULES.MAX_ACCURACY_M;
      if (accOk) {
        const d = haversineKm(prev.lat, prev.lng, lat, lng);
        const impliedKmh = (d / dt) * 3600;
        if (d > 0.0005 && impliedKmh < 220) distanceKm += d;
      }
      const dv = speed - prev.speed;
      const dvPerSec = dv / dt;
      if (!walking) {
        if (prev.speed <= RULES.HARSH_START_FROM && speed >= RULES.HARSH_START_TO) {
          emit("harshStart", t, `0 → ${Math.round(speed)}km/h`);
        } else if (dvPerSec >= RULES.HARSH_DV_PER_SEC && speed >= RULES.HARSH_ACCEL_MIN_SPEED) {
          emit("harshAccel", t, `+${Math.round(dv)}km/h/초`);
        } else if (prev.speed >= RULES.HARSH_BRAKE_MIN_PREV && dvPerSec <= -RULES.HARSH_DV_PER_SEC) {
          emit("harshBrake", t, `${Math.round(dv)}km/h/초`);
        }
      }
    }
    if (!walking && speed > maxSpeed && (accuracy == null || accuracy <= RULES.MAX_ACCURACY_M)) maxSpeed = speed;
    lastSpeed = speed;
    lastT = t;
    prev = { lat, lng, t, speed };
    return stats();
  }

  /* 주행 중 화면 터치 감지 */
  function registerTouch(t = Date.now(), motion = null) {
    if (!active || lastSpeed < RULES.PHONE_USE_MIN_SPEED) return false;
    if (motion === "walking") return false;
    emit("phoneUse", t, `${Math.round(lastSpeed)}km/h로 주행 중`);
    return true;
  }

  function stop(t = Date.now()) {
    active = false;
    if (t) lastT = t;
    return stats();
  }

  function stats() {
    const end = lastT || startedAt || Date.now();
    return {
      active,
      distanceKm,
      maxSpeed,
      score: scoreOf(counts),
      counts: { ...counts },
      tripTimeSec: startedAt ? Math.max(0, (end - startedAt) / 1000) : 0,
      speed: lastSpeed,
      events: log.slice(),
    };
  }

  return { start, addFix, registerTouch, stop, stats, get active() { return active; } };
}

/* 가상 테스트 주행 — 경로와 속도 프로파일을 1초마다 한 칸씩 이동 */
export function createSimDriver(route, speeds) {
  let pos = [route[0][0], route[0][1]];
  let targetIdx = 1;
  let step = 0;

  function next() {
    const speedKmh = speeds[Math.min(step, speeds.length - 1)];
    step += 1;
    let remaining = speedKmh / 3600; // 1초 동안 이동하는 km
    let guard = 0;
    while (remaining > 0 && guard++ < 20) {
      const target = route[targetIdx % route.length];
      const d = haversineKm(pos[0], pos[1], target[0], target[1]);
      if (d <= remaining) {
        pos = [target[0], target[1]];
        remaining -= d;
        targetIdx = (targetIdx + 1) % route.length;
      } else {
        const f = remaining / d;
        pos = [pos[0] + (target[0] - pos[0]) * f, pos[1] + (target[1] - pos[1]) * f];
        remaining = 0;
      }
    }
    const target = route[targetIdx % route.length];
    const heading = bearingDeg(pos[0], pos[1], target[0], target[1]);
    const done = step >= speeds.length;
    return { lat: pos[0], lng: pos[1], speedKmh, heading, step, done };
  }
  return { next };
}

/* 0.35km 안의 가장 가까운 안전운행 주의 구간(고정식 속도 안내) */
export function nearestCamera(lat, lng, cameras = []) {
  let best = null;
  for (const cam of cameras) {
    const d = haversineKm(lat, lng, cam.lat, cam.lng);
    if (d <= RULES.CAMERA_ALERT_KM && (!best || d < best.distKm)) best = { cam, distKm: d };
  }
  return best;
}
