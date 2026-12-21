/* 맥시멈라이더 v4.0.5 — 롤스로이스급 시그니처 사운드 엔진 (sound.js)
 *  · Web Audio 합성 전용(외부 음원 파일 0 · 오디오 버퍼소스 미사용) — 가벼운 오실레이터 + 컨볼루션 룸 리버브
 *  · 설계 원칙(대표님 지시): "진짜 롤스로이스가 부품 하나하나 소리를 신경 쓰는 것처럼"
 *      - 온라인 / 운행 시작 : Fmaj9 계열(C4–G4–B4–D5) 따뜻한 로우-미드 배음 · 부드러운 15ms 어택 · 0.8초 룸 리버브 테일
 *      - 운행 종료 / 오프라인 : 안정감 있게 내려앉는 하강 2음 차임(G4 → C4)
 *      - 버튼·탭·스위치 : 묵직하고 단단한 기계식 다이얼/스위치 댐핑 클릭(과하지 않은 미세 저음 틱)
 *      - 안전·알림 : 귀를 찌르지 않으면서도 또렷한 따뜻한 2음·3음 톤
 *  · 모든 사운드는 AudioContext.prototype.createOscillator 로 생성(테스트 계측 호환)
 */

let ac = null;
let master = null;
let reverbIn = null;
let built = false;
let playCount = 0;

function AC() { return window.AudioContext || window.webkitAudioContext; }

/* 부드러운 룸 리버브 임펄스(0.8초 지수 감쇠 스테레오 노이즈) — createBuffer 만 사용 */
function makeImpulse(ctx, seconds = 0.8, decay = 3.2) {
  const rate = ctx.sampleRate || 48000;
  const len = Math.max(1, Math.floor(rate * seconds));
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const n = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      lp = lp * 0.62 + n * 0.38; // 살짝 어두운 테일(귀를 찌르지 않게 고역 완화)
      data[i] = lp;
    }
  }
  return buf;
}

function ensure() {
  if (built && ac) return ac;
  const Ctor = AC();
  if (!Ctor) return null;
  try {
    ac = new Ctor();
    master = ac.createGain();
    master.gain.value = 0.62;
    master.connect(ac.destination);
    try {
      const conv = ac.createConvolver();
      conv.buffer = makeImpulse(ac, 0.8, 3.4);
      const wet = ac.createGain();
      wet.gain.value = 0.34;
      conv.connect(wet);
      wet.connect(master);
      reverbIn = conv;
    } catch (e) { reverbIn = null; }
    built = true;
  } catch (e) { ac = null; return null; }
  return ac;
}

/* 한 음 — sine 기본음 + 은은한 triangle 배음(2×) · 선택적 3× air 배음
 *  dest 는 master, 일부는 리버브 센드로도 보낸다 */
function voice(ctx, { freq, at, dur, vol = 0.07, attack = 0.015, type = "sine", send = 0.5, glideTo = 0, harmonic = 0.26 }) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (glideTo) {
    try { osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), at + dur); } catch (e) { /* ignore */ }
  }
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + Math.max(0.004, attack));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g);
  g.connect(master);
  if (reverbIn && send > 0) {
    try {
      const s = ctx.createGain(); s.gain.value = send;
      g.connect(s); s.connect(reverbIn);
    } catch (e) { /* ignore */ }
  }
  osc.start(at);
  osc.stop(at + dur + 0.03);
  if (harmonic > 0 && type === "sine") {
    const h = ctx.createOscillator();
    const hg = ctx.createGain();
    h.type = "triangle";
    h.frequency.setValueAtTime(freq * 2, at);
    hg.gain.setValueAtTime(0.0001, at);
    hg.gain.linearRampToValueAtTime(vol * harmonic, at + Math.max(0.004, attack));
    hg.gain.exponentialRampToValueAtTime(0.0001, at + dur * 0.82);
    h.connect(hg); hg.connect(master);
    if (reverbIn && send > 0) { try { const s = ctx.createGain(); s.gain.value = send * 0.8; hg.connect(s); s.connect(reverbIn); } catch (e) { /* ignore */ } }
    h.start(at); h.stop(at + dur + 0.02);
  }
}

/* ── 1. 온라인 / 운행 시작 — Fmaj9 계열 웰컴 차임 (C4–G4–B4–D5, 15ms 어택 + 0.8s 테일) ── */
function welcome(ctx) {
  const t0 = ctx.currentTime + 0.02;
  const chord = [
    { f: 261.63, v: 0.085, d: 1.05, at: 0.000 },  // C4
    { f: 392.00, v: 0.066, d: 1.00, at: 0.045 },  // G4
    { f: 493.88, v: 0.056, d: 0.95, at: 0.090 },  // B4
    { f: 587.33, v: 0.074, d: 0.92, at: 0.135 },  // D5
    { f: 130.81, v: 0.050, d: 1.10, at: 0.000 },  // C3 — 웅장한 저역 받침
  ];
  chord.forEach((c) => voice(ctx, { freq: c.f, at: t0 + c.at, dur: c.d, vol: c.v, attack: 0.015, send: 0.62 }));
}

/* ── 2. 운행 종료 / 오프라인 — 안정감 있게 내려앉는 하강 2음 차임 (G4 → C4) ── */
function offline(ctx) {
  const t0 = ctx.currentTime + 0.02;
  voice(ctx, { freq: 392.00, at: t0, dur: 0.52, vol: 0.072, attack: 0.015, send: 0.45 });
  voice(ctx, { freq: 261.63, at: t0 + 0.17, dur: 0.72, vol: 0.082, attack: 0.018, send: 0.5 });
}

/* ── 3. 버튼·탭·스위치 — 묵직하고 단단한 기계식 다이얼/스위치 댐핑 클릭 ── */
function click(ctx, strong = false) {
  const t0 = ctx.currentTime + 0.006;
  const v = strong ? 1 : 0.72;
  // 미세 저음 바디(스위치 댐핑) — 150Hz → 82Hz 짧게 가라앉는 사인
  voice(ctx, { freq: 150, at: t0, dur: 0.072, vol: 0.060 * v, attack: 0.005, send: 0.10, harmonic: 0, glideTo: 82 });
  // 기계식 틱 — 아주 짧은 1.2kHz 삼각파(단단하지만 날카롭지 않게)
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(strong ? 980 : 1180, t0);
  try { o.frequency.exponentialRampToValueAtTime(420, t0 + 0.028); } catch (e) { /* ignore */ }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.026 * v, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.042);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + 0.05);
}

/* ── 4. 알림/확인·제보·콕 — 따뜻한 2음 상승 ── */
function twoNote(ctx, a, b, { gap = 0.085, dur = 0.3, vol = 0.056, send = 0.5, type = "sine" } = {}) {
  const t0 = ctx.currentTime + 0.02;
  voice(ctx, { freq: a, at: t0, dur, vol, attack: 0.015, send });
  voice(ctx, { freq: b, at: t0 + gap, dur: dur * 1.25, vol: vol * 0.9, attack: 0.015, send });
}

/* ── 5. 안전·긴급 — 귀를 찌르지 않으면서 또렷한 하강 2음 모티프 ×2 ── */
function alertTone(ctx, kind = "sos") {
  const t0 = ctx.currentTime + 0.02;
  if (kind === "sos") {
    for (let i = 0; i < 2; i++) {
      const st = t0 + i * 0.34;
      voice(ctx, { freq: 659.25, at: st, dur: 0.26, vol: 0.072, attack: 0.012, send: 0.35 });          // E5
      voice(ctx, { freq: 523.25, at: st + 0.13, dur: 0.34, vol: 0.078, attack: 0.012, send: 0.35 });    // C5
    }
  } else {
    // 안전운행 구간 안내 — 차분한 3음(A4 → G4 → E4) · 낮은 음량 · 넉넉한 테일
    [440.0, 392.0, 329.63].forEach((f, i) => {
      voice(ctx, { freq: f, at: t0 + i * 0.17, dur: 0.36, vol: 0.062, attack: 0.02, send: 0.6 });
    });
  }
}

export function soundPlay(kind = "tick") {
  try {
    const ctx = ensure();
    if (!ctx) return false;
    if (ctx.state === "suspended") { try { ctx.resume().catch(() => {}); } catch (e) { /* ignore */ } }
    playCount += 1;
    switch (kind) {
      case "ignition":
      case "online":
      case "welcome":
        welcome(ctx); break;
      case "offline":
      case "bye":
        offline(ctx); break;
      case "tab":
        click(ctx, true); break;
      case "click":
      case "tick":
        click(ctx, false); break;
      case "double":
        twoNote(ctx, 392.0, 587.33, { gap: 0.08, dur: 0.26, vol: 0.06 }); break;     // G4 → D5
      case "chime2":
        twoNote(ctx, 440.0, 659.25, { gap: 0.11, dur: 0.30, vol: 0.06 }); break;     // A4 → E5
      case "report":
        twoNote(ctx, 493.88, 739.99, { gap: 0.075, dur: 0.24, vol: 0.056 }); break;  // B4 → F#5
      case "poke":
        twoNote(ctx, 587.33, 493.88, { gap: 0.07, dur: 0.20, vol: 0.050 }); break;   // D5 → B4 (가벼운 콕)
      case "sos":
        alertTone(ctx, "sos"); break;
      case "safety":
      case "camera":
        alertTone(ctx, "safety"); break;
      default:
        click(ctx, false); break;
    }
    return true;
  } catch (e) { return false; }
}

export function soundState() {
  return { engine: "mxm-sound-v1", built, playing: playCount, ctxState: ac ? ac.state : "none" };
}
