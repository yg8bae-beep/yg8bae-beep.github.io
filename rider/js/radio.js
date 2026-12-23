/* MAXIMUM RIDER v4.3.34 — 모임방 전용 합법 백그라운드 라디오 스테이션
 *  · 검증 통과 공개 스트림(radio-data.js)만 재생: 기기에서 방송사 서버로 HTTPS 직접 연결.
 *  · YouTube 추출·프록시·녹음·토큰 우회 없음. external_link 채널은 공식 앱/웹 1탭 열기 전용.
 *  · Android 네이티브(AndroidRider.radioPlay/…)가 있으면 포그라운드 미디어 서비스 + MediaSession 으로
 *    재생(화면 꺼짐·배민/쿠팡 전환에도 유지, 알림바 재생/정지). 없으면 HTMLAudio 폴백(MP3/AAC).
 *  · 같은 모임방 멤버가 같은 채널을 동시에 듣도록 {t:"radio"} 릴레이 신호를 주고받는다.
 *  · 음악(YouTube)과 완전히 독립된 볼륨(0~100%, 기기별 저장) — 자동 덕킹 없음(일정 출력).
 */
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
    this.st = {
      channelId: null,
      name: "",
      genre: "",
      playing: false,
      status: "idle", // idle | loading | playing | paused | error
      error: "",
      vol: clampVol(initialVolume),
      engine: "none", // native | web | none
      byName: "",
      at: 0,
      hls: false,
      external: false,
    };
  }

  get state() {
    return { ...this.st };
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

  /* 채널 선택 → 재생 (explicitUser=false 는 같은 방 멤버 동기 청취) */
  play(channelId, { byName = "", silent = false, remote = false } = {}) {
    const ch = radioChannelById(channelId);
    if (!ch) return { ok: false, error: "없는 라디오 채널이에요" };
    if (ch.playMode === "external_link") {
      return { ok: false, external: true, url: ch.homepage, channel: ch, error: "공식 앱/웹에서 열리는 채널이에요" };
    }
    if (!ch.streamUrl) return { ok: false, error: "스트림 주소가 없어요" };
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

    if (this._hasNative()) {
      try {
        const ok = this.native.radioPlay(ch.streamUrl, ch.name, ch.genre, ch.hls ? "1" : "0");
        if (ok !== false) {
          this.st.engine = "native";
          this.st.status = "playing";
          this.st.playing = true;
          try { this.native.radioSetVolume(this.st.vol); } catch (e) {}
        } else {
          this._webPlay(ch);
        }
      } catch (e) {
        this._webPlay(ch);
      }
    } else {
      this._webPlay(ch);
    }
    if (!remote && !silent) {
      try { this.sendSync({ t: "radio", channelId: ch.id, playing: this.st.playing, name: this.meName }); } catch (e) {}
    }
    this._emit();
    return { ok: true, channel: ch, state: this.state };
  }

  _webPlay(ch) {
    if (ch.hls) {
      this.st.engine = "web";
      this.st.status = "error";
      this.st.playing = false;
      this.st.error = "HLS 생방송(CBS·TBS 등)은 Android 앱의 네이티브 재생기에서 재생돼요";
      return;
    }
    try {
      this._stopWeb();
      const a = new Audio();
      a.crossOrigin = "anonymous";
      a.preload = "none";
      a.src = ch.streamUrl;
      a.volume = this.st.vol / 100;
      this.audio = a;
      this.st.engine = "web";
      this.st.status = "loading";
      this.st.playing = false;
      a.addEventListener("playing", () => {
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
        this.st.playing = false;
        this.st.status = "error";
        this.st.error = "스트림에 연결하지 못했어요 — 잠시 후 다시 시도해 주세요";
        this._emit();
      });
      const p = a.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (this.audio !== a) return;
          this.st.status = "error";
          this.st.error = "재생을 시작하지 못했어요 — 다시 눌러 주세요";
          this._emit();
        });
      }
      this._syncMediaSession(ch);
    } catch (e) {
      this.st.status = "error";
      this.st.error = "재생기를 만들지 못했어요";
    }
  }

  _syncMediaSession(ch) {
    try {
      if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
      if (typeof MediaMetadata === "function") {
        navigator.mediaSession.metadata = new MediaMetadata({ title: ch.name, artist: "맥시멈 라이더 라디오", album: ch.genre || "" });
      }
      navigator.mediaSession.setActionHandler("play", () => this.resume());
      navigator.mediaSession.setActionHandler("pause", () => this.pause());
      navigator.mediaSession.setActionHandler("stop", () => this.stop());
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
      this.st.playing = true;
      this.st.status = "playing";
    } else if (this.audio) {
      try {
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
      try { this.native.radioSetVolume(this.st.vol); } catch (e) {}
    }
    if (this.audio) {
      try { this.audio.volume = this.st.vol / 100; } catch (e) {}
    }
    this._persist();
    this._emit();
    return this.st.vol;
  }

  /* 같은 모임방 멤버가 고른 채널/재생 상태를 따라간다 */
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

  /* 네이티브 알림바 재생/정지 버튼 등으로 상태가 바뀌었을 때 호출 */
  syncNativeState(json) {
    try {
      const s = typeof json === "string" ? JSON.parse(json) : json;
      if (!s) return;
      if (typeof s.playing === "boolean") this.st.playing = s.playing;
      if (s.status) this.st.status = s.status;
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
