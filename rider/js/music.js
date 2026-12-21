/* 맥시멈라이더 v4.0.4 — 라이더 뮤직 스테이션 (합법 유튜브 같이 듣기)
 *  · 공식 YouTube IFrame Embed Player 만 사용한다 — 배경 재생·음원 추출·다운로드·우회 없음 (Google Play·YouTube 정책 준수)
 *  · 화면에 보이는 공식 플레이어에서만 재생되고, '재생/일시정지 · 재생 시점(초)'만 같은 방 릴레이(Nostr 암호화)로 동기화한다.
 *  · 누군가 음성채팅으로 말하면(음성 활성) 음악 볼륨을 자동으로 낮춘다(ducking).
 */
export function parseYouTubeUrl(text) {
  const s = String(text || "").trim();
  if (!s) return null;
  let m = s.match(/(?:youtube\.com\/(?:watch\?[^#]*\bv=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/|music\.youtube\.com\/watch\?[^#]*\bv=)([A-Za-z0-9_-]{11})/);
  if (!m) m = s.match(/^([A-Za-z0-9_-]{11})$/); // 영상 ID 직접 입력도 허용
  return m ? m[1] : null;
}
export function youTubeWatchUrl(vid) { return `https://www.youtube.com/watch?v=${vid}`; }
export function youTubeThumb(vid) { return `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`; }
function fmtSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export class MusicStation {
  /**
   * @param {object} o
   * @param {string} o.meId
   * @param {string} o.meName
   * @param {(msg:object)=>void} o.sendSync   방 릴레이로 같이 듣기 상태 전송
   * @param {()=>boolean} o.getSpeaking        누군가 음성으로 말하는 중인지
   * @param {()=>void} o.onChange              상태 변경 알림
   */
  constructor({ meId = "me", meName = "나", sendSync = () => {}, getSpeaking = () => false, onChange = () => {}, initialVolume = 70 } = {}) {
    this.meId = meId;
    this.meName = meName;
    this.sendSync = sendSync;
    this.getSpeaking = getSpeaking;
    this.onChange = onChange;
    this.host = null;
    this.player = null;
    this.ytEl = null;
    this.ready = false;
    this.gen = 0;
    this.apiPromise = null;
    this._tickTimer = null;
    this._autoTimer = null;
    this._anchor = null; // 원격 재생 기준점 { pos, at, playing }
    this._lastSig = "";
    this.st = {
      vid: null, playing: false, pos: 0, at: 0, by: "", byName: "", title: "",
      ducked: false, vol: Math.max(0, Math.min(100, Math.round(Number(initialVolume) || 70))), volume: 70, engine: "none", playerState: -1, needsTap: false,
      error: "", duration: 0, expanded: false, apiReady: false,
    };
  }

  get state() { return { ...this.st }; }

  /* ───────── UI (상단 미니 플레이어 — 전 화면 공통) ───────── */
  mount(host) {
    if (!host || this.host === host) return;
    this.host = host;
    host.innerHTML = `
      <div class="mm-row">
        <div class="mm-slot">
          <div class="yt-slot"><div id="yt-player" class="yt-player"></div></div>
          <div class="mm-thumb" id="mm-thumb" aria-hidden="true"></div>
          <button class="mm-big" id="mm-big" type="button" aria-label="재생 또는 일시정지">▶</button>
        </div>
        <div class="mm-info">
          <div class="mm-title" id="mm-title">🎵 라이더 뮤직</div>
          <div class="mm-sub" id="mm-sub">유튜브 같이 듣기</div>
          <div class="mm-prog-row"><div class="mm-prog"><i id="mm-fill"></i></div><span class="mm-time" id="mm-time">0:00</span></div>
          <div class="mm-vol-row"><span class="mm-vol-ico" aria-hidden="true">🎵</span><input class="mm-vol" id="mm-vol" type="range" min="0" max="100" step="1" value="${this.st.vol}" aria-label="음악방송 볼륨"><span class="mm-vol-val" id="mm-vol-val">${this.st.vol}%</span></div>
        </div>
        <div class="mm-btns">
          <button class="mm-btn" id="mm-play" type="button" aria-label="재생 또는 일시정지">▶</button>
          <button class="mm-btn" id="mm-expand" type="button" aria-label="플레이어 크게 보기">▾</button>
          <button class="mm-btn danger" id="mm-close" type="button" aria-label="같이 듣기 종료">✕</button>
        </div>
      </div>
      <div class="mm-extra">
        <button class="mm-skip" id="mm-back" type="button">−10초</button>
        <input class="mm-range" id="mm-range" type="range" min="0" max="100" value="0" step="1" aria-label="재생 시점(초)">
        <button class="mm-skip" id="mm-fwd" type="button">+10초</button>
      </div>`;
    this.ytEl = host.querySelector("#yt-player");
    host.querySelector("#mm-big").addEventListener("click", () => this._userToggle());
    host.querySelector("#mm-play").addEventListener("click", () => this._userToggle());
    host.querySelector("#mm-close").addEventListener("click", () => { this.stop(); });
    host.querySelector("#mm-expand").addEventListener("click", () => { this.st.expanded = !this.st.expanded; this._render(); });
    host.querySelector("#mm-back").addEventListener("click", () => this.seekBy(-10));
    host.querySelector("#mm-fwd").addEventListener("click", () => this.seekBy(10));
    const range = host.querySelector("#mm-range");
    range.addEventListener("change", () => this.seekTo(Number(range.value) || 0));
    const vol = host.querySelector("#mm-vol");
    if (vol) {
      vol.addEventListener("input", () => this.setVolume(Number(vol.value)));
      vol.addEventListener("change", () => this.setVolume(Number(vol.value)));
    }
    this._render();
  }

  _render() {
    const host = this.host;
    if (!host) return;
    const st = this.st;
    const show = !!st.vid;
    host.classList.toggle("hidden", !show);
    host.classList.toggle("expanded", !!st.expanded);
    host.classList.toggle("ducked", !!st.ducked);
    if (!show) { this._lastSig = ""; return; }
    const sig = JSON.stringify([st.vid, st.playing, st.engine, st.needsTap, st.error, st.byName, st.title, st.ducked, st.duration, st.expanded]);
    if (sig !== this._lastSig) {
      this._lastSig = sig;
      const title = host.querySelector("#mm-title");
      const sub = host.querySelector("#mm-sub");
      const thumb = host.querySelector("#mm-thumb");
      const big = host.querySelector("#mm-big");
      const play = host.querySelector("#mm-play");
      const exp = host.querySelector("#mm-expand");
      if (title) title.textContent = `🎵 ${st.title || "유튜브 같이 듣기"}`;
      if (sub) sub.textContent = `${st.byName || "라이더"} 공유 · ${st.playing ? "재생 중" : "일시정지"}${st.ducked ? " · 🔉 음성 감지로 볼륨 자동 줄임" : ""}${st.engine === "unavailable" ? " · 플레이어 불러오기 실패" : ""}${st.needsTap ? " · ▶ 눌러서 재생" : ""}`;
      if (thumb) thumb.style.backgroundImage = `url("${youTubeThumb(st.vid)}")`;
      const ico = (st.playing && !st.needsTap) ? "❚❚" : "▶";
      if (big) { big.textContent = ico; big.classList.toggle("playing", st.playing && !st.needsTap); }
      if (play) play.textContent = ico;
      if (exp) exp.textContent = st.expanded ? "▴" : "▾";
      host.classList.toggle("unavailable", st.engine === "unavailable");
      host.classList.toggle("needs-tap", !!st.needsTap);
    }
    const time = host.querySelector("#mm-time");
    const fill = host.querySelector("#mm-fill");
    const range = host.querySelector("#mm-range");
    const dur = Math.max(0, Math.round(st.duration || 0));
    const cur = Math.max(0, Math.round(st.pos || 0));
    if (time) time.textContent = `${fmtSec(cur)}${dur ? " / " + fmtSec(dur) : ""}`;
    if (fill) fill.style.width = dur ? `${Math.min(100, Math.round((cur / dur) * 100))}%` : "0%";
    if (range) {
      const max = dur || 600;
      range.max = String(max);
      if (document.activeElement !== range) range.value = String(Math.min(max, cur));
    }
    // v4.0.5: 🎵 음악방송 볼륨 슬라이더(0~100%) — 항상 표시 · YT.Player.setVolume 연동
    const volEl = host.querySelector("#mm-vol");
    const volVal = host.querySelector("#mm-vol-val");
    if (volEl && document.activeElement !== volEl) volEl.value = String(st.vol);
    if (volVal) volVal.textContent = `${st.vol}%`;
  }

  /* v4.0.5: 음악방송 볼륨(0~100%) — 음성 감지 덕킹 중에는 20% 수준으로 자동 감량 */
  setVolume(v) {
    const n = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    this.st.vol = n;
    this._applyVolume();
    this._emit();
    return n;
  }
  /* v4.0.5: 음성방 입장 여부와 무관하게 배경 음악 유지 — 플레이어는 전 화면 공통 상단 미니 플레이어 DOM 에 상주 */

  _emit() {
    this._render();
    try { this.onChange(this.state); } catch (e) { /* ignore */ }
  }

  /* ───────── YouTube IFrame API (공식) ───────── */
  ensureApi() {
    if (window.YT && typeof window.YT.Player === "function") { this.st.apiReady = true; return Promise.resolve(window.YT); }
    if (this.apiPromise) return this.apiPromise;
    this.apiPromise = new Promise((resolve, reject) => {
      let done = false;
      const finish = () => {
        if (done) return;
        if (window.YT && typeof window.YT.Player === "function") { done = true; this.st.apiReady = true; resolve(window.YT); }
      };
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { try { if (prev) prev(); } catch (e) { /* ignore */ } finish(); };
      if (!document.querySelector("script[data-yt-iframe-api]")) {
        const sc = document.createElement("script");
        sc.src = "https://www.youtube.com/iframe_api";
        sc.async = true;
        sc.dataset.ytIframeApi = "1";
        sc.onerror = () => { if (!done) { done = true; this.apiPromise = null; reject(new Error("YouTube API 로드 실패")); } };
        document.head.appendChild(sc);
      }
      const started = Date.now();
      const iv = setInterval(() => {
        if (done) { clearInterval(iv); return; }
        if (window.YT && typeof window.YT.Player === "function") { clearInterval(iv); finish(); return; }
        if (Date.now() - started > 7000) {
          clearInterval(iv);
          if (!done) { done = true; this.apiPromise = null; reject(new Error("YouTube API 시간 초과")); }
        }
      }, 120);
    });
    return this.apiPromise;
  }

  _destroyPlayer() {
    clearTimeout(this._autoTimer); this._autoTimer = null;
    if (this.player) { try { if (typeof this.player.destroy === "function") this.player.destroy(); } catch (e) { /* ignore */ } }
    this.player = null;
    this.ready = false;
    const slot = this.host ? this.host.querySelector(".yt-slot") : null;
    if (slot) slot.innerHTML = '<div id="yt-player" class="yt-player"></div>';
    this.ytEl = this.host ? this.host.querySelector("#yt-player") : null;
  }

  _startTick() {
    if (this._tickTimer) return;
    this._tickTimer = setInterval(() => this._tick(), 250);
  }
  _stopTick() {
    if (this._tickTimer) { clearInterval(this._tickTimer); this._tickTimer = null; }
  }

  _tick() {
    const st = this.st;
    const p = this.player;
    if (!st.vid) return;
    let cur = st.pos;
    if (this.ready && p && typeof p.getCurrentTime === "function") {
      try { cur = Number(p.getCurrentTime()) || 0; } catch (e) { /* ignore */ }
    }
    // 원격 재생 중 드리프트(2.5초 이상) → 재생 시점 보정
    if (this.ready && st.playing && this._anchor && this._anchor.playing) {
      const exp = this._anchor.pos + Math.max(0, (Date.now() - this._anchor.at) / 1000);
      if (Math.abs(cur - exp) > 2.5) {
        try { p && p.seekTo && p.seekTo(exp, true); } catch (e) { /* ignore */ }
        cur = exp;
      }
    }
    if (this.ready && typeof p?.getDuration === "function") {
      try { const d = Number(p.getDuration()) || 0; if (d > 0) st.duration = d; } catch (e) { /* ignore */ }
    }
    st.pos = cur;
    const speaking = !!this.getSpeaking();
    if (speaking !== st.ducked) {
      st.ducked = speaking;
      this._applyVolume();
      this._emit();
      return;
    }
    this._render();
  }

  _applyVolume() {
    const st = this.st;
    // v4.0.5: 사용자 볼륨(st.vol 0~100%) 기준 · 누군가 말하면 20%로 자동 덕킹
    st.volume = st.ducked ? Math.round(st.vol * 0.2) : st.vol;
    try { if (this.ready && this.player && typeof this.player.setVolume === "function") this.player.setVolume(st.volume); } catch (e) { /* ignore */ }
  }

  async _ensurePlayer(vid) {
    const gen = ++this.gen;
    this._destroyPlayer();
    this.st.engine = "loading";
    this.st.error = "";
    this.st.needsTap = false;
    this.st.playerState = -1;
    this.st.duration = 0;
    this._startTick();
    this._emit();
    let YT;
    try {
      YT = (window.YT && typeof window.YT.Player === "function") ? window.YT : await this.ensureApi();
    } catch (e) {
      if (gen !== this.gen) return;
      this.st.engine = "unavailable";
      this.st.error = "YouTube 플레이어를 불러오지 못했어요 — 링크는 방에 공유돼 있어요";
      this._emit();
      return;
    }
    if (gen !== this.gen) return;
    const slot = this.host ? this.host.querySelector(".yt-slot") : null;
    if (!slot) { this.st.engine = "unavailable"; this.st.error = "플레이어 자리를 찾지 못했어요"; this._emit(); return; }
    slot.innerHTML = '<div id="yt-player" class="yt-player"></div>';
    this.ytEl = slot.querySelector("#yt-player");
    try {
      this.player = new YT.Player(this.ytEl, {
        videoId: vid,
        playerVars: { autoplay: 0, controls: 0, playsinline: 1, rel: 0, modestbranding: 1, fs: 0, iv_load_policy: 3, disablekb: 1, enablejsapi: 1, origin: location.origin },
        events: {
          onReady: (ev) => this._onReady(ev, gen),
          onStateChange: (ev) => this._onPlayerState(ev, gen),
          onError: () => { if (gen !== this.gen) return; this.st.error = "이 영상은 외부 재생이 막혀 있어요 — 다른 영상으로 공유해 주세요"; this._emit(); },
        },
      });
    } catch (e) {
      if (gen !== this.gen) return;
      this.st.engine = "unavailable";
      this.st.error = "YouTube 플레이어를 만들지 못했어요";
      this._emit();
    }
  }

  _onReady(ev, gen) {
    if (gen !== this.gen) return;
    this.ready = true;
    const p = this.player || (ev && ev.target);
    if (p && !this.player) this.player = p;
    try { this.st.duration = Math.max(0, Number(p?.getDuration?.()) || 0); } catch (e) { /* ignore */ }
    this.st.engine = "youtube";
    this._applyNow();
    this._emit();
  }

  _onPlayerState(ev, gen) {
    if (gen !== this.gen) return;
    const ps = ev && typeof ev.data === "number" ? ev.data : -1;
    this.st.playerState = ps;
    if (ps === 5) { // CUED
      this._render();
    }
  }

  _applyNow() {
    const p = this.player;
    if (!this.ready || !p) return;
    const target = Math.max(0, Number(this.st.pos) || 0);
    try { if (typeof p.seekTo === "function") p.seekTo(target, true); } catch (e) { /* ignore */ }
    if (this.st.playing) {
      try {
        const r = typeof p.playVideo === "function" ? p.playVideo() : null;
        if (r && typeof r.catch === "function") r.catch(() => { this.st.needsTap = true; this._emit(); });
        this._scheduleAutoplayCheck();
      } catch (e) { this.st.needsTap = true; }
    } else {
      this.st.needsTap = false;
      try { if (typeof p.pauseVideo === "function") p.pauseVideo(); } catch (e) { /* ignore */ }
    }
    this._applyVolume();
  }

  /* 자동재생이 브라우저 정책으로 막혔는지 확인 → 막혔으면 '▶ 눌러서 재생' 상태 */
  _scheduleAutoplayCheck() {
    clearTimeout(this._autoTimer);
    const gen = this.gen;
    this._autoTimer = setTimeout(() => {
      if (gen !== this.gen || !this.st.playing || !this.ready) return;
      let ps = -1;
      try { ps = typeof this.player?.getPlayerState === "function" ? this.player.getPlayerState() : 1; } catch (e) { ps = 1; }
      if (ps !== 1) { this.st.needsTap = true; this._emit(); }
    }, 1100);
  }

  /* ───────── 사용자 조작 ───────── */
  _userToggle() {
    if (!this.st.vid) return;
    this.togglePlay();
  }
  togglePlay() {
    const st = this.st;
    if (!st.vid) return;
    const p = this.player;
    let cur = st.pos;
    if (this.ready && p && typeof p.getCurrentTime === "function") { try { cur = Number(p.getCurrentTime()) || 0; } catch (e) { /* ignore */ } }
    if (st.playing && !st.needsTap) {
      st.playing = false; this._anchor = null; st.pos = cur;
      try { p && p.pauseVideo && p.pauseVideo(); } catch (e) { /* ignore */ }
      this._send({ t: "yt", vid: st.vid, playing: false, pos: Math.round(cur * 10) / 10, at: Date.now() });
    } else {
      st.playing = true; st.needsTap = false; this._anchor = null; st.pos = cur;
      try { p && p.seekTo && p.seekTo(cur, true); p && p.playVideo && p.playVideo(); } catch (e) { /* ignore */ }
      this._applyVolume();
      this._scheduleAutoplayCheck();
      this._send({ t: "yt", vid: st.vid, playing: true, pos: Math.round(cur * 10) / 10, at: Date.now() });
    }
    this._emit();
  }
  seekBy(delta) {
    const st = this.st;
    if (!st.vid) return;
    const cur = this.ready && this.player?.getCurrentTime ? (Number(this.player.getCurrentTime()) || 0) : st.pos;
    this.seekTo(Math.max(0, Math.min(st.duration || 1e9, cur + delta)));
  }
  seekTo(sec) {
    const st = this.st;
    if (!st.vid) return;
    const pos = Math.max(0, Number(sec) || 0);
    st.pos = pos; this._anchor = null;
    try { this.player && this.player.seekTo && this.player.seekTo(pos, true); } catch (e) { /* ignore */ }
    this._send({ t: "yt", vid: st.vid, playing: st.playing, pos: Math.round(pos * 10) / 10, at: Date.now() });
    this._emit();
  }
  _send(msg) {
    try { this.sendSync({ ...msg, by: this.meId, byName: this.meName, title: this.st.title || "" }); } catch (e) { /* ignore */ }
  }

  /* ───────── 시작(공유) · 원격 동기화 · 종료 ───────── */
  share(url) {
    const vid = parseYouTubeUrl(url);
    if (!vid) return { ok: false, error: "유튜브 링크를 확인해주세요 (예: https://youtu.be/영상ID)" };
    this._anchor = null;
    this.st.vid = vid;
    this.st.playing = true;
    this.st.pos = 0;
    this.st.at = Date.now();
    this.st.by = this.meId;
    this.st.byName = this.meName;
    this.st.title = "유튜브 영상";
    this.st.needsTap = false;
    this.st.expanded = false;
    this.st.error = "";
    this._ensurePlayer(vid);
    this._send({ t: "yt", vid, playing: true, pos: 0, at: Date.now() });
    this._emit();
    return { ok: true, vid };
  }

  onRemote(msg) {
    if (!msg || typeof msg !== "object") return;
    if (!("vid" in msg)) return;
    const st = this.st;
    if (!msg.vid) { this._stopLocal(); this._emit(); return; }
    const vid = String(msg.vid);
    const playing = !!msg.playing;
    const pos = Math.max(0, Number(msg.pos) || 0);
    const at = Number(msg.at) || Date.now();
    const age = Math.max(0, Math.min(10, (Date.now() - at) / 1000)); // 시계 오차 보정(최대 10초)
    const target = pos + (playing ? age : 0);
    this._anchor = playing ? { pos, at: Date.now() - age * 1000, playing: true } : null;
    st.by = msg.from || msg.by || st.by;
    st.byName = msg.name || msg.byName || st.byName || "라이더";
    st.playing = playing;
    st.at = at;
    st.pos = target;
    st.needsTap = false;
    if (msg.title) st.title = msg.title;
    if (vid !== st.vid) {
      st.vid = vid;
      if (!st.title) st.title = "유튜브 영상";
      this._ensurePlayer(vid); // onReady → _applyNow (현재 st.playing/pos 기준)
    } else if (this.ready) {
      this._applyNow();
    }
    this._emit();
  }

  _stopLocal() {
    this.gen += 1;
    this._destroyPlayer();
    this._stopTick();
    this._anchor = null;
    Object.assign(this.st, { vid: null, playing: false, pos: 0, at: 0, by: "", byName: "", title: "", duration: 0, needsTap: false, error: "", playerState: -1, engine: "none", expanded: false, ducked: false });
  }
  /* 내가 종료(방 전체에 알림) */
  stop() {
    const had = this.st.vid;
    this._stopLocal();
    if (had) this._send({ t: "yt", vid: null, playing: false, pos: 0, at: Date.now() });
    this._emit();
  }
}
