/* 맥시멈라이더 v4.0.4 — RNNoise AudioWorklet (Xiph.Org RNNoise · BSD-3 · @jitsi/rnnoise-wasm 빌드)
 *  - 48kHz · 480-sample(10ms) 프레임 단위로 WebAssembly RNNoise 를 실행해 바이크 풍절음·엔진 소음을 억제한다.
 *  - main 스레드에서 wasm 바이트를 processorOptions 로 넘긴다(AudioWorkletGlobalScope 에는 fetch 가 없음).
 *  - 프레임마다 RNNoise 음성확률(VAD 0~1)을 계산해 6블록마다 { type:"vad", vad, rms, gate } 를 port 로 알린다.
 *    → 지도 위 🔊 말풍선(음성 활성 감지)과 음악 자동 덕킹에 사용.
 *  - wasm import: module "a" { a: emscripten_resize_heap, b: emscripten_memcpy_big }
 *    exports: c=memory, d=__wasm_call_ctors, e=rnnoise_init, f=rnnoise_create, g=malloc, h=rnnoise_destroy, i=free, j=rnnoise_process_frame
 */
const FRAME = 480;

class VoiceFxRNNoiseProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    this.inBuf = new Float32Array(FRAME);
    this.inPos = 0;
    this.outFrame = new Float32Array(FRAME);
    this.queue = [];
    this.outPos = 0;
    this.ready = false;
    this.state = 0;
    this.inPtr = 0;
    this.inF32 = null;
    this.gate = 1;
    this.vad = 0;
    this.rms = 0;
    this.vadSum = 0;
    this.vadCnt = 0;
    this.blocks = 0;
    this.bypassedFrames = 0;
    if (o.wasmBytes) {
      try { this._init(o.wasmBytes); } catch (e) {
        this.port.postMessage({ type: "error", message: String((e && e.message) || e) });
      }
    } else {
      this.port.postMessage({ type: "error", message: "no wasm bytes" });
    }
    this.port.onmessage = (ev) => {
      const d = ev.data || {};
      if (d.type === "reset") { this.inPos = 0; this.queue.length = 0; this.outPos = 0; this.gate = 1; }
    };
  }

  _init(bytes) {
    let inst = null;
    const getMem = () => inst.exports.c;
    const imports = {
      a: {
        // emscripten_resize_heap(requestedSize) → 1 성공 / 0 실패
        a: (requestedSize) => {
          try {
            const mem = getMem();
            const cur = mem.buffer.byteLength;
            if (requestedSize <= cur) return 1;
            const pages = Math.ceil((requestedSize - cur) / 65536);
            mem.grow(pages);
            return 1;
          } catch (e) { return 0; }
        },
        // emscripten_memcpy_big(dest, src, num)
        b: (dest, src, num) => {
          try {
            const h = new Uint8Array(getMem().buffer);
            h.copyWithin(dest, src, src + num);
          } catch (e) { /* ignore */ }
          return dest;
        },
      },
    };
    const mod = new WebAssembly.Module(bytes);
    inst = new WebAssembly.Instance(mod, imports);
    const ex = inst.exports;
    if (typeof ex.d === "function") ex.d(); // __wasm_call_ctors
    if (typeof ex.e === "function") ex.e(); // rnnoise_init
    const st = ex.f(0);                      // rnnoise_create(NULL)
    if (!st) throw new Error("rnnoise_create failed");
    this.ex = ex;
    this.state = st;
    this.inPtr = ex.g(FRAME * 4);
    this.inF32 = new Float32Array(ex.c.buffer, this.inPtr, FRAME);
    this.ready = true;
    this.port.postMessage({ type: "ready", frame: FRAME, sampleRate });
  }

  _processFrame() {
    const ex = this.ex;
    if (this.inF32.buffer !== ex.c.buffer) this.inF32 = new Float32Array(ex.c.buffer, this.inPtr, FRAME);
    for (let i = 0; i < FRAME; i++) {
      const v = this.inBuf[i];
      this.inF32[i] = v * 32768;
    }
    let vad = 0;
    try {
      vad = ex.j(this.state, this.inPtr, this.inPtr); // rnnoise_process_frame(st, out, in) — in-place
    } catch (e) { vad = 0; }
    const speech = Math.max(0, Math.min(1, Number(vad) || 0));
    // 노이즈 게이트: 말소리가 아니면 바람·엔진 잔향을 부드럽게 눌러준다 (어택 빠르게 · 릴리스 천천히)
    const target = speech > 0.55 ? 1 : speech > 0.25 ? 0.72 : 0.10;
    const k = target > this.gate ? 0.5 : 0.10;
    this.gate += (target - this.gate) * k;
    const g = this.gate;
    let outRms = 0;
    for (let i = 0; i < FRAME; i++) {
      const raw = this.inF32[i] / 32768;
      const v = Number.isFinite(raw) ? raw * g : 0;
      this.outFrame[i] = v;
      outRms += v * v;
    }
    this.vad = speech;
    this.rms = Math.sqrt(outRms / FRAME);
    this.vadSum += speech;
    this.vadCnt += 1;
  }

  process(inputs, outputs) {
    const out = outputs[0];
    if (!out || !out[0]) return true;
    const n = out[0].length;
    const inp = inputs[0];
    const ch = inp && inp[0] ? inp[0] : null;

    if (!this.ready) {
      // wasm 미준비 → 통과(bypass)
      for (let c = 0; c < out.length; c++) {
        const src = inp && inp[Math.min(c, inp.length - 1)];
        if (src) out[c].set(src); else out[c].fill(0);
      }
      return true;
    }

    let i = 0;
    while (i < n) {
      const take = Math.min(n - i, FRAME - this.inPos);
      if (ch) {
        for (let j = 0; j < take; j++) this.inBuf[this.inPos + j] = ch[i + j];
      } else {
        for (let j = 0; j < take; j++) this.inBuf[this.inPos + j] = 0;
      }
      this.inPos += take;
      i += take;
      if (this.inPos >= FRAME) {
        this._processFrame();
        this.inPos = 0;
        this.queue.push(this.outFrame.slice(0));
      }
    }

    for (let k = 0; k < n; k++) {
      let v = 0;
      if (this.queue.length) {
        const fr = this.queue[0];
        v = fr[this.outPos];
        this.outPos += 1;
        if (this.outPos >= FRAME) { this.queue.shift(); this.outPos = 0; }
      }
      for (let c = 0; c < out.length; c++) out[c][k] = v;
    }

    this.blocks += 1;
    if (this.blocks % 6 === 0) {
      const cnt = this.vadCnt || 1;
      const vadAvg = this.vadSum / cnt;
      this.vadSum = 0; this.vadCnt = 0;
      this.port.postMessage({ type: "vad", vad: vadAvg, rms: this.rms, gate: this.gate });
    }
    return true;
  }
}

registerProcessor("voicefx-rnnoise-processor", VoiceFxRNNoiseProcessor);
