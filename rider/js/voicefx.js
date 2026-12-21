/* 맥시멈라이더 v4.0.4 — AI 노이즈 캔슬링 (바이크 풍절음 억제) + 음성 활성 감지
 *  · 마이크 원음(getUserMedia echoCancellation/noiseSuppression/autoGainControl) →
 *    200Hz 하이패스(바이크 풍절음·엔진 저역 럼블 제거) → 3.5kHz 로우패스(목소리 대역만) →
 *    RNNoise WASM AudioWorklet(48kHz) → 다이내믹 컴프레서 → AnalyserNode → MediaStreamDestination
 *  · 전 처리 과정은 기기 안(Web Audio)에서만 일어나며 어떤 서버로도 원음을 보내지 않는다.
 *  · 설정 토글(S.settings.aiNoiseCancel) OFF → 원음 그대로 통과.
 *  · AnalyserNode RMS + RNNoise VAD 로 '말하는 중'을 판정해 onVoiceActivity 리스너로 알린다 →
 *    지도 위 🔊 말풍선 · 음성 패널 골드 링 · 유튜브 음악 자동 덕킹.
 */
const FALLBACK_STATS = { engine: "off", rnnoise: false, sampleRate: 0, vad: 0, level: 0, speaking: false, enabled: true };

let enabled = true;
let wasmBytesPromise = null;
let workletLoaded = new WeakSet();
const listeners = new Set();
let stats = { ...FALLBACK_STATS };
let lastActivity = { speaking: false, vad: 0, level: 0, at: 0 };
const chains = new Set();
let simulated = false;

export function setAiNoiseCancel(on) { enabled = !!on; stats.enabled = enabled; }
export function isAiNoiseCancelOn() { return enabled; }

export function onVoiceActivity(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function emitActivity(payload) {
  lastActivity = { ...payload };
  listeners.forEach((cb) => { try { cb(payload); } catch (e) { /* ignore */ } });
}

export function getVoiceFxStats() {
  return { ...stats, enabled, speaking: simulated ? true : stats.speaking, lastActivity: { ...lastActivity } };
}

/* 테스트·진단용: 실제 마이크 없이 '말하는 중' 신호를 흉내 낸다 */
export function simulateSpeaking(on) {
  simulated = !!on;
  if (on) {
    stats.speaking = true; stats.vad = 0.92; stats.level = 0.3;
    emitActivity({ speaking: true, vad: 0.92, level: 0.3, at: Date.now(), simulated: true });
  } else {
    stats.speaking = false; stats.vad = 0; stats.level = 0;
    emitActivity({ speaking: false, vad: 0, level: 0, at: Date.now(), simulated: true });
  }
}

function passThrough(raw) {
  const chain = {
    engine: "off", rnnoise: false, raw, stream: raw, ctx: null, analyser: null,
    getStats: () => ({ engine: "off", rnnoise: false, sampleRate: 0, vad: 0, level: 0, speaking: false }),
    stop() { try { raw.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ } chains.delete(chain); },
  };
  try { raw.__voicefx = chain; } catch (e) { /* ignore */ }
  chains.add(chain);
  return chain;
}

async function loadWasmBytes() {
  if (!wasmBytesPromise) {
    wasmBytesPromise = (async () => {
      const url = new URL("../vendor/rnnoise/rnnoise.wasm", import.meta.url).href;
      const res = await fetch(url);
      if (!res.ok) throw new Error("rnnoise wasm fetch " + res.status);
      return res.arrayBuffer();
    })().catch((e) => { wasmBytesPromise = null; throw e; });
  }
  return wasmBytesPromise;
}

async function createRnnoiseNode(ctx) {
  const bytes = await loadWasmBytes();
  const url = new URL("./voicefx-worklet.js", import.meta.url).href;
  if (!workletLoaded.has(ctx)) {
    await ctx.audioWorklet.addModule(url);
    workletLoaded.add(ctx);
  }
  const node = new AudioWorkletNode(ctx, "voicefx-rnnoise-processor", {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
    channelCount: 1, channelCountMode: "explicit",
    processorOptions: { wasmBytes: bytes },
  });
  return node;
}

/* 마이크 스트림 열기 — 가능하면 AI 풍절음 억제 체인을 거친 스트림을 돌려준다 */
export async function openMicStream(extra = {}) {
  const raw = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...extra },
  });
  if (!enabled) return passThrough(raw);
  try {
    return await buildChain(raw);
  } catch (e) {
    return passThrough(raw);
  }
}

async function buildChain(raw) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || !window.MediaStreamAudioDestinationNode) return passThrough(raw);
  let ctx;
  try { ctx = new AC({ sampleRate: 48000, latencyHint: "interactive" }); }
  catch (e) { ctx = new AC(); }
  if (ctx.state === "suspended") { try { await ctx.resume(); } catch (e) { /* ignore */ } }

  const src = ctx.createMediaStreamSource(raw);
  // 1) 바이크 풍절음·엔진 저역 럼블(200Hz 이하) 제거
  const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 200; hp.Q.value = 0.707;
  const hp2 = ctx.createBiquadFilter(); hp2.type = "highpass"; hp2.frequency.value = 120; hp2.Q.value = 0.707;
  // 2) 목소리 대역(3.5kHz 이상의 바람 가르는 고역 히스) 억제
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3500; lp.Q.value = 0.707;
  // 3) 목소리 레벨을 고르게
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -24; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.18;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.4;
  const dest = ctx.createMediaStreamDestination();

  src.connect(hp); hp.connect(hp2); hp2.connect(lp);
  let tail = lp;
  let rnNode = null;
  let engine = "filter";
  let rnnoise = false;
  if (ctx.sampleRate === 48000 && ctx.audioWorklet && typeof AudioWorkletNode !== "undefined") {
    try {
      rnNode = await createRnnoiseNode(ctx);
      tail.connect(rnNode);
      tail = rnNode;
      engine = "rnnoise";
      rnnoise = true;
    } catch (e) { rnNode = null; }
  }
  tail.connect(comp); comp.connect(analyser); analyser.connect(dest);

  const chain = {
    engine, rnnoise, raw, stream: dest.stream, ctx, analyser,
    rnVad: 0, rnRms: 0, level: 0, vad: 0, speaking: false, lastAbove: 0,
    _timer: null,
    getStats() {
      return { engine: chain.engine, rnnoise: chain.rnnoise, sampleRate: ctx.sampleRate, vad: +chain.vad.toFixed(3), level: +chain.level.toFixed(4), speaking: chain.speaking };
    },
    stop() {
      clearInterval(chain._timer);
      chains.delete(chain);
      try { [src, hp, hp2, lp, comp, analyser, dest, rnNode].forEach((nd) => { if (nd && nd.disconnect) nd.disconnect(); }); } catch (e) { /* ignore */ }
      try { if (rnNode) { rnNode.port.postMessage({ type: "reset" }); rnNode.port.close(); } } catch (e) { /* ignore */ }
      try { ctx.close(); } catch (e) { /* ignore */ }
      try { raw.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
      try { dest.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
    },
  };
  try { raw.__voicefx = chain; } catch (e) { /* ignore */ }
  try { chain.stream.__voicefx = chain; } catch (e) { /* ignore */ }
  chains.add(chain);

  if (rnNode) {
    rnNode.port.onmessage = (ev) => {
      const d = ev.data || {};
      if (d.type === "ready") {
        stats.rnnoiseReady = true;
      } else if (d.type === "error") {
        chain.rnnoise = false;
        chain.engine = "filter";
      } else if (d.type === "vad") {
        chain.rnVad = +d.vad || 0;
        chain.rnRms = +d.rms || 0;
      }
    };
  }

  const tbuf = new Float32Array(analyser.fftSize);
  chain._timer = setInterval(() => {
    if (ctx.state !== "running") return;
    let rms = 0;
    try {
      analyser.getFloatTimeDomainData(tbuf);
      let sum = 0;
      for (let i = 0; i < tbuf.length; i++) sum += tbuf[i] * tbuf[i];
      rms = Math.sqrt(sum / tbuf.length);
    } catch (e) { rms = 0; }
    chain.level = rms;
    // 음성 활성 판정: RNNoise VAD(주) + AnalyserNode RMS(보조)
    const vad = Math.max(chain.rnVad, rms > 0.03 ? Math.min(1, rms * 14) : 0);
    chain.vad = vad;
    const now = Date.now();
    const above = chain.rnnoise ? (chain.rnVad >= 0.42 || rms >= 0.06) : rms >= 0.035;
    if (above) chain.lastAbove = now;
    const next = above || (now - chain.lastAbove < 650);
    if (next !== chain.speaking || (next && now - (chain._lastEmit || 0) > 280)) {
      chain.speaking = next;
      chain._lastEmit = now;
      if (chain === activeForStats()) {
        stats.engine = chain.engine; stats.rnnoise = chain.rnnoise; stats.sampleRate = ctx.sampleRate;
        stats.vad = vad; stats.level = rms; stats.speaking = simulated ? true : next;
      }
      emitActivity({ speaking: simulated ? true : next, vad, level: rms, at: now, engine: chain.engine });
    }
  }, 70);

  stats.engine = engine; stats.rnnoise = rnnoise; stats.sampleRate = ctx.sampleRate;
  return chain;
}

function activeForStats() {
  // 가장 최근에 만들어진 체인을 대표 통계로 사용
  let last = null;
  chains.forEach((c) => { last = c; });
  return last;
}

/* 스트림 정리 헬퍼 (realtime.js · call.js · app.js 공용) */
export function stopMicStream(stream) {
  if (!stream) return;
  const fx = stream.__voicefx || (stream.getAudioTracks && stream.getAudioTracks()[0] && stream.getAudioTracks()[0].__voicefx);
  if (fx && typeof fx.stop === "function") { try { fx.stop(); return; } catch (e) { /* ignore */ } }
  try { stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
}

export function setMicMuted(stream, muted) {
  if (!stream) return;
  try { stream.getAudioTracks().forEach((t) => { t.enabled = !muted; }); } catch (e) { /* ignore */ }
  const fx = stream.__voicefx;
  if (fx && fx.raw) { try { fx.raw.getAudioTracks().forEach((t) => { t.enabled = !muted; }); } catch (e) { /* ignore */ } }
}

/* 호환: 이전에 연 체인 모두 정리 */
export function stopAllVoiceFx() {
  chains.forEach((c) => { try { c.stop(); } catch (e) { /* ignore */ } });
  chains.clear();
}
