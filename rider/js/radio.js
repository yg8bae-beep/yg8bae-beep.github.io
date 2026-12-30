

 
import { toast } from "./util.js";
import { RADIO_CHANNELS, RADIO_TOP_IDS, RADIO_GENRE_ORDER, RADIO_VERIFIED_AT } from "./radio-data.js";

export { RADIO_CHANNELS, RADIO_TOP_IDS, RADIO_GENRE_ORDER, RADIO_VERIFIED_AT };

export function radioChannelById(id) {
  return RADIO_CHANNELS.find((c) => c.id === id) || null;
}
export function radioCoreChannels() {
  return RADIO_CHANNELS.filter((c) => c.tier === "core" || c.tier === "news_ref");
}
export function radioExternalChannels() {
  return RADIO_CHANNELS.filter((c) => c.tier === "external" || c.playMode === "external_link");
}
export function radioExtraChannels() {
  return RADIO_CHANNELS.filter((c) => c.tier === "extra");
}
export function radioGenres(includeExtra = false) {
  const base = RADIO_GENRE_ORDER.filter((g) => RADIO_CHANNELS.some((c) => c.genre === g && (includeExtra || c.tier !== "extra")));
  return base;
}

const LS_VOL = "rider_radio_vol_v1";
const LS_LAST = "rider_radio_last_v1";
 
export const RADIO_PLAY_DEBOUNCE_MS = 120;
const RADIO_ART_FILE = "../icons/icon-192.png";
function radioArtUrl() {
  try { return new URL(RADIO_ART_FILE, import.meta.url).href; } catch (e) { return ""; }
}

function clampVol(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 70;
  return Math.max(0, Math.min(100, n));
}

export class RadioStation {
  constructor({ meId = "me", meName = "나", sendSync = () => {}, onChange = () => {}, native = null, initialVolume = 70 } = {}) {
    this.meId = meId;
    this.meName = meName;
    this.sendSync = sendSync;
    this.onChange = onChange;
    this.native = native;
    this.audio = null;
    this._errRetry = 0;
    this._queueProvider = null; 
    this._lastNavSeq = 0;       
    this.duck = 1;              
     
    this._playTimer = null;
    this._playSeq = 0;
    this._lastNativeErrSeq = 0;
    this._lastErrKey = "";
    this._lastErrAt = 0;
    this.st = {
      channelId: null,
      name: "",
      genre: "",
      playing: false,
      status: "idle", 
      error: "",
      vol: clampVol(initialVolume),
      engine: "none", 
      byName: "",
      at: 0,
      hls: false,
      external: false,
    };
  }

  get state() {
    return { ...this.st, duck: this.duck };
  }

   
  _outVol() {
    return Math.max(0, Math.min(100, this.st.vol * this.duck));
  }

   
  setDuck(f) {
    const n = Number(f);
    this.duck = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
    try { if (this.st.engine === "native" && this._hasNative()) this.native.radioSetVolume(Math.round(this._outVol())); } catch (e) {}
    if (this.audio) { try { this.audio.volume = this._outVol() / 100; } catch (e) {} }
    return this.duck;
  }

  getDuck() {
    return this.duck;
  }

  setNative(n) {
    this.native = n || null;
    return !!this.native;
  }

  _hasNative() {
    return !!(this.native && typeof this.native.radioPlay === "function");
  }

  _emit() {
    try {
      this.onChange(this.state);
    } catch (e) {}
  }

  _persist() {
    try {
      localStorage.setItem(LS_VOL, String(this.st.vol));
      if (this.st.channelId) localStorage.setItem(LS_LAST, this.st.channelId);
    } catch (e) {}
  }

  

  play(channelId, { byName = "", silent = false, remote = false } = {}) {
    const ch = radioChannelById(channelId);
    if (!ch) return { ok: false, error: "없는 라디오 채널이에요" };
    if (ch.playMode === "external_link") {
      return { ok: false, external: true, url: ch.homepage, channel: ch, error: "공식 앱/웹에서 열리는 채널이에요" };
    }
    if (!ch.streamUrl) return { ok: false, error: "스트림 주소가 없어요" };
    if (ch.id === this.st.channelId && this.st.status === "playing" && this.st.playing) return { ok: true, channel: ch, state: this.state, same: true };
    this._clearPlayTimer();
    this._clearLoadWatchdog();
    this._stopWeb();
    this.st.channelId = ch.id;
    this.st.name = ch.name;
    this.st.genre = ch.genre;
    this.st.hls = !!ch.hls;
    this.st.external = false;
    this.st.error = "";
    this.st.byName = byName || this.st.byName || "";
    this.st.at = Date.now();
    this._errRetry = 0;
    this._persist();

    const seq = ++this._playSeq;
    this._armLoadWatchdog(seq, ch.id);
    const hasNative = this._hasNative();
    this.st.engine = hasNative ? "native" : "web";
    this.st.status = "loading";
    this.st.playing = false;
    if (!remote && !silent) {
      try { this.sendSync({ t: "radio", channelId: ch.id, playing: true, name: this.meName }); } catch (e) {}
    }
    this._emit();
    const run = () => {
      this._playTimer = null;
      if (seq !== this._playSeq || this.st.channelId !== ch.id) return;   
      this._startPlaybackNow(ch);
    };
    if (!remote && RADIO_PLAY_DEBOUNCE_MS > 0) {
      try { this._playTimer = setTimeout(run, RADIO_PLAY_DEBOUNCE_MS); } catch (e) { run(); }
    } else {
      run();
    }
    return { ok: true, channel: ch, state: this.state };
  }

  _clearLoadWatchdog() { if (this._loadTimer) { try { clearTimeout(this._loadTimer); } catch (e) {} this._loadTimer = null; } }
  _armLoadWatchdog(seq, id) {
    this._clearLoadWatchdog();
    try {
      this._loadTimer = setTimeout(() => {
        this._loadTimer = null;
        if (seq !== this._playSeq || this.st.channelId !== id) return;
        if (this.st.status !== "loading") return;
        this.st.error = "연결이 지연되고 있어요 — 다시 누르거나 다른 채널로 넘겨 보세요";
        this.st.status = "error";
        this.st.playing = false;
        try { toast(this.st.error, "err"); } catch (e) {}
        this._emit();
      }, 7000);
    } catch (e) {}
  }
  _clearPlayTimer() {
    if (this._playTimer != null) {
      try { clearTimeout(this._playTimer); } catch (e) {}
      this._playTimer = null;
    }
  }

   
  _startPlaybackNow(ch) {
    if (this._hasNative()) {
      try {
        if (this._nativeLastId && this._nativeLastId !== ch.id && typeof this.native.radioStop === "function") { try { this.native.radioStop(); } catch (e0) {} }
        const ok = this.native.radioPlay(ch.streamUrl, ch.name, ch.genre, ch.hls ? "1" : "0");
        if (ok !== false) {
          this._nativeLastId = ch.id;
          this.st.engine = "native";
          this.st.status = "loading";   
          this.st.playing = false;
          try { this.native.radioSetVolume(Math.round(this._outVol())); } catch (e) {}
          return;
        }
      } catch (e) {   }
    }
    this._webPlay(ch);
  }

   
  _notifyError(msg) {
    this._clearLoadWatchdog();
    const text = String(msg || "").trim() || "스트림에 연결하지 못했어요 — 다시 누르거나 다른 채널을 눌러보세요";
    this.st.error = text;
    this.st.playing = false;
    this.st.status = "error";
    const now = Date.now();
    const key = String(this.st.channelId || "") + "|" + text;
    if (this._lastErrKey !== key || now - (this._lastErrAt || 0) > 4000) {
      this._lastErrKey = key;
      this._lastErrAt = now;
      try { toast(text, "err"); } catch (e) {}
    }
  }

  _webPlay(ch) {
    if (ch.hls) {
      this.st.engine = "web";
      this._notifyError("HLS 생방송(CBS·TBS 등)은 Android 앱의 네이티브 재생기에서 재생돼요");
      return;
    }
    try {
      this._stopWeb();
      const a = new Audio();
      a.crossOrigin = "anonymous";
      a.preload = "none";
      a.src = ch.streamUrl;
      a.volume = this._outVol() / 100;
      this.audio = a;
      this.st.engine = "web";
      this.st.status = "loading";
      this.st.playing = false;
      a.addEventListener("playing", () => {
        this._clearLoadWatchdog();
        this.st.status = "playing";
        this.st.playing = true;
        this.st.error = "";
        this._syncMediaSession(ch);
        this._emit();
      });
      a.addEventListener("pause", () => {
        if (this.audio !== a) return;
        this.st.playing = false;
        if (this.st.status === "playing" || this.st.status === "loading") this.st.status = "paused";
        this._emit();
      });
      a.addEventListener("error", () => {
        if (this.audio !== a) return;
        this._notifyError("스트림에 연결하지 못했어요 — 다른 채널을 눌러보세요");
        this._emit();
      });
      const p = a.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (this.audio !== a) return;
          this._notifyError("재생을 시작하지 못했어요 — 다시 눌러 주세요");
          this._emit();
        });
      }
      this._syncMediaSession(ch);
    } catch (e) {
      this._notifyError("재생기를 만들지 못했어요");
      this._emit();
    }
  }

  _syncMediaSession(ch) {
    try {
      if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
      if (typeof MediaMetadata === "function") {
        const art = radioArtUrl();
        const md = { title: ch.name, artist: "맥시멈 라이더 라디오", album: ch.genre || "" };
        if (art) md.artwork = [{ src: art, sizes: "192x192", type: "image/png" }];
        navigator.mediaSession.metadata = new MediaMetadata(md);
      }
      navigator.mediaSession.setActionHandler("play", () => this.resume());
      navigator.mediaSession.setActionHandler("pause", () => this.pause());
      navigator.mediaSession.setActionHandler("stop", () => this.stop());
       
      try { navigator.mediaSession.setActionHandler("previoustrack", () => this.skip(-1)); } catch (e) {}
      try { navigator.mediaSession.setActionHandler("nexttrack", () => this.skip(1)); } catch (e) {}
    } catch (e) {}
  }

  _stopWeb() {
    if (this.audio) {
      const a = this.audio;
      this.audio = null;
      try { a.pause(); } catch (e) {}
      try { a.removeAttribute("src"); } catch (e) {}
      try { a.load(); } catch (e) {}
    }
  }

  pause({ remote = false } = {}) {
    if (!this.st.channelId) return this.state;
    const pendingStart = this._playTimer != null;
    if (pendingStart) {
       
      this._clearPlayTimer();
      this._playSeq += 1;
      this.st.playing = false;
      this.st.status = "paused";
      if (!remote) try { this.sendSync({ t: "radio", channelId: this.st.channelId, playing: false, name: this.meName }); } catch (e) {}
      this._emit();
      return this.state;
    }
    if (this.st.engine === "native" && this._hasNative()) {
      try { this.native.radioPause(); } catch (e) {}
    } else if (this.audio) {
      try { this.audio.pause(); } catch (e) {}
    }
    this.st.playing = false;
    if (this.st.status === "playing" || this.st.status === "loading") this.st.status = "paused";
    if (!remote) try { this.sendSync({ t: "radio", channelId: this.st.channelId, playing: false, name: this.meName }); } catch (e) {}
    this._emit();
    return this.state;
  }

  resume({ remote = false } = {}) {
    if (!this.st.channelId) return this.state;
    if (this.st.engine === "native" && this._hasNative()) {
      try { this.native.radioResume(); } catch (e) {}
      try { this.native.radioSetVolume(Math.round(this._outVol())); } catch (e) {}
      this.st.playing = true;
      this.st.status = "playing";
    } else if (this.audio) {
      try {
        this.audio.volume = this._outVol() / 100;
        const p = this.audio.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch (e) {}
      this.st.status = "loading";
    }
    if (!remote) try { this.sendSync({ t: "radio", channelId: this.st.channelId, playing: true, name: this.meName }); } catch (e) {}
    this._emit();
    return this.state;
  }

  toggle() {
    if (!this.st.channelId) return this.state;
    return this.st.playing ? this.pause() : this.resume();
  }

  stop({ remote = false } = {}) {
     
    this._clearPlayTimer();
    this._clearLoadWatchdog();
    this._nativeLastId = null;
    this._playSeq += 1;
    if (this._hasNative()) {
      try { this.native.radioStop(); } catch (e) {}
    }
    this._stopWeb();
    const had = this.st.channelId;
    this.st.playing = false;
    this.st.status = "idle";
    this.st.channelId = null;
    this.st.name = "";
    this.st.genre = "";
    this.st.error = "";
    this.st.engine = "none";
    this.st.byName = "";
    if (!remote && had) try { this.sendSync({ t: "radio", channelId: null, playing: false, stopped: true, name: this.meName }); } catch (e) {}
    this._emit();
    return this.state;
  }

  setVolume(v) {
    this.st.vol = clampVol(v);
    if (this.st.engine === "native" && this._hasNative()) {
      try { this.native.radioSetVolume(Math.round(this._outVol())); } catch (e) {}
    }
    if (this.audio) {
      try { this.audio.volume = this._outVol() / 100; } catch (e) {}
    }
    this._persist();
    this._emit();
    return this.st.vol;
  }

   
  onRemote(p) {
    if (!p || typeof p !== "object") return;
    if (p.from && p.from === this.meId) return;
    if (!p.channelId || p.stopped) {
      if (this.st.channelId && p.stopped) {
        this.stop({ remote: true });
      }
      return;
    }
    const ch = radioChannelById(p.channelId);
    if (!ch || ch.playMode === "external_link") return;
    const changed = this.st.channelId !== ch.id;
    if (changed || p.playing) {
      this.play(ch.id, { byName: p.name || "", remote: true, silent: true });
    }
    if (p.playing === false && this.st.channelId === ch.id && this.st.playing) {
      this.pause({ remote: true });
    }
  }

  

  setQueueProvider(fn) {
    this._queueProvider = typeof fn === "function" ? fn : null;
    return !!this._queueProvider;
  }

  queueIds() {
    const clean = (arr) => (Array.isArray(arr) ? arr : []).filter((id) => {
      const ch = radioChannelById(id);
      return !!(ch && ch.playMode !== "external_link" && ch.streamUrl);
    });
    let ids = [];
    try { if (this._queueProvider) ids = clean(this._queueProvider()); } catch (e) { ids = []; }
    if (ids.length) return ids;
    const cur = this.st.channelId ? radioChannelById(this.st.channelId) : null;
    const g = this.st.genre || (cur ? cur.genre : "");
    if (!g) return [];
    const inGenre = RADIO_CHANNELS.filter((c) => c.genre === g);
    const core = inGenre.filter((c) => c.tier !== "extra"); 
    const pool = (core.length ? core : inGenre).sort((a, b) => (a.top || 99) - (b.top || 99) || a.name.localeCompare(b.name));
    return clean(pool.map((c) => c.id));
  }

   
  skip(dir = 1, opts = {}) {
    const ids = this.queueIds();
    if (!ids.length) return this.state;
    const cur = ids.indexOf(this.st.channelId);
    const step = dir < 0 ? -1 : 1;
    const nextId = ids[((cur < 0 ? 0 : cur) + step + ids.length) % ids.length];
    if (!nextId || (ids.length <= 1 && nextId === this.st.channelId)) return this.state;
    const ch = radioChannelById(nextId);
    if (!ch) return this.state;
    this.play(ch.id, { byName: (opts.byName != null ? opts.byName : this.st.byName) || "", silent: !!opts.silent });
    return this.state;
  }

  

  syncNativeState(json) {
    try {
      const s = typeof json === "string" ? JSON.parse(json) : json;
      if (!s) return;
       
      const chMismatch = !!(s.name && this.st.name && s.name !== this.st.name);
      if (!chMismatch) {
        if (typeof s.playing === "boolean") this.st.playing = s.playing;
        if (s.status) this.st.status = s.status;
        if (s.status === "playing" || s.status === "paused" || s.status === "error") this._clearLoadWatchdog();
        if (s.status === "error") {
          const msg = String(s.error || "").trim() || "스트림에 연결하지 못했어요 — 다시 누르거나 다른 채널을 눌러보세요";
          const seq = Number(s.errorSeq) || 0;
          this.st.error = msg;
          this.st.playing = false;
          if (seq > 0) {
            if (seq !== this._lastNativeErrSeq) {
              this._lastNativeErrSeq = seq;
              try { toast(msg, "err"); } catch (e) {}
            }
          } else {
             
            const now = Date.now();
            const key = String(this.st.channelId || "") + "|" + msg;
            if (this._lastErrKey !== key || now - (this._lastErrAt || 0) > 4000) {
              this._lastErrKey = key; this._lastErrAt = now;
              try { toast(msg, "err"); } catch (e) {}
            }
          }
        } else if (s.status === "playing" || s.status === "loading" || s.status === "paused") {
          if (this.st.error) this.st.error = "";
        }
      }
       
      if (s.nav && Number(s.navSeq) && Number(s.navSeq) !== this._lastNavSeq) {
        this._lastNavSeq = Number(s.navSeq);
        if (this.st.channelId) this.skip(s.nav === "prev" ? -1 : 1);
      }
      this._emit();
    } catch (e) {}
  }
}

export function loadRadioVolume() {
  try {
    const raw = localStorage.getItem(LS_VOL);
    if (raw != null && raw !== "") {
      const v = Number(raw);
      if (Number.isFinite(v) && v >= 0 && v <= 100) return Math.round(v);
    }
  } catch (e) {}
  return 70;
}
export function loadRadioLast() {
  try {
    return localStorage.getItem(LS_LAST) || "";
  } catch (e) {
    return "";
  }
}
