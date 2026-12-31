

(function () {
  "use strict";

  var VERSION = "4.3.108";
  var STATE_PREFIX = "mxm_dual_v1::";
  var LEGACY_OWNER_KEY = "mxm_legacy_owner_v1";
  var ROLE_CACHE_KEY = "mxm_role_cache_v1";
  var ROLE_TTL_MS = 7 * 24 * 3600 * 1000;
  var ROLE_CACHE_MAX = 200;

   
  var SCOPED_KEYS = [
    "rider_econ_v1",
    "rider_parts_v1",
    "rider_parts_presets_v1",
    "rider_touring_equipped_v1",
    "rider_parts_slots_v1",
    "rider_map_avatar_v1"
  ];
   
  var LEGACY_KEYS = [
    "rider_econ_v1",
    "mr_mode_garage_v1",
    "rider_touring_equipped_v1",
    "rider_parts_v1",
    "rider_parts_presets_v1",
    "rider_shop_segment_v1",
    "rider_parts_slots_v1",
    "rider_map_avatar_v1"
  ];

  var GEAR_SLOTS = ["bike", "helmet", "outfit", "box", "gloves", "boots"];
   
  var EXTRA_SLOTS = ["neck", "bag", "pants", "eyewear", "deco"];
  var DECO_SLOTS = ["title", "border", "badge", "effect", "skin", "bubble"];
  var DEFAULT_DECO = { title: "tt_rookie", border: "bd_classic", badge: "", effect: "ef_none", skin: "sk_deepblack", bubble: "bb_standard" };
  var DEFAULT_FIG = "fig_01_m_pulse_white";
  var DELIVERY_FIG = "fig_49_m_delivery_vet";
  var DEFAULTS = {
    casual: { bike: "kit_touring_gt", box: "box_touring_trilogy_set", helmet: "helmet_modular_touring", outfit: "suit_touring_adventure", gloves: "glove_half_finger_tour", boots: "boots_touring_highcut", figurine: DEFAULT_FIG },
    delivery: { bike: "scooter_white", box: "box_matte_black_100l", helmet: "helm_open_black", outfit: "outfit_techwear_shell", gloves: "acc_winter_mitts", boots: "shoes_work_boots", figurine: DELIVERY_FIG }
  };
  var ROLE_BADGE = {
    casual: { label: "라이더", cls: "role-badge--casual" },
    delivery: { label: "배달", cls: "role-badge--delivery" }
  };
  var MODE_LABEL = { casual: "라이더", delivery: "배달 라이더" };

  function lsGetRaw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSetRaw(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function jparse(v, d) { try { var o = JSON.parse(v); return o == null ? d : o; } catch (e) { return d; } }
  function clone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return {}; } }
  function nowMs() { return Date.now(); }
  function isMode(m) { return m === "casual" || m === "delivery"; }
  function otherMode(m) { return m === "delivery" ? "casual" : "delivery"; }

   
  var _uid = "guest";
  function uid() { return _uid || "guest"; }
  function keyFor(base, u) { return base + "::" + ((u == null ? uid() : (u || "guest"))); }
  function lsGet(base) { return lsGetRaw(keyFor(base)); }
  function lsSet(base, v) { return lsSetRaw(keyFor(base), v); }
  function econKey() { return keyFor("rider_econ_v1"); }
  function stateKey(u) { return STATE_PREFIX + (u || uid() || "guest"); }

   
  var _mm = null;
  function catalogMap() {
    if (_mm && _mm.ready) return _mm;
    var casual = {}, delivery = {}, found = false;
    try {
      var T = (typeof window !== "undefined" && (window.TOURING_197 || window.__RIDER_TOURING_197__)) || null;
      if (T) {
        found = true;
        (T.items || []).forEach(function (it) { if (it && it.id) casual[it.id] = 1; });
        (T.delivery || []).forEach(function (it) { if (it && it.id) delivery[it.id] = 1; });
      }
    } catch (e) {}
    try {
      var P = (typeof window !== "undefined" && window.__RIDER_PARTS_159__) || null;
      if (P && P.parts) { found = true; Object.keys(P.parts).forEach(function (pid) { delivery[pid] = 1; delivery["part_" + pid] = 1; }); }
    } catch (e2) {}
     
    _mm = { casual: casual, delivery: delivery, ready: found };
    return _mm;
  }
  function itemIdOf(item) {
    if (!item) return "";
    if (typeof item === "string") return item;
    return String(item.id || item.part || "");
  }
  var _warned = {};
  function itemModeOf(item) {
    if (!item) return "both";
    var modes = (typeof item === "object") ? item.modes : null;
    if (Array.isArray(modes) && modes.length) {
      if (modes.indexOf("both") >= 0 || (modes.indexOf("casual") >= 0 && modes.indexOf("delivery") >= 0)) return "both";
      return modes.indexOf("delivery") >= 0 ? "delivery" : "casual";
    }
    var id = itemIdOf(item);
    if (!id) return "both";
    var m = catalogMap();
    if (m.casual[id]) return "casual";
    if (m.delivery[id]) return "delivery";
    try {
      var t = (window.__RIDER_ECON_TYPE__ && typeof window.__RIDER_ECON_TYPE__ === "function") ? window.__RIDER_ECON_TYPE__(id) : "";
      if (t) return t === "part" ? "delivery" : "both";
    } catch (e) {}
    if (/^part_/.test(id)) return "delivery";
    if (/^(fig_|bd_|tt_|bb_|sk_|ef_|bdg_|set_|ut_)/.test(id)) return "both";
    if (!_warned[id]) {
      _warned[id] = 1;
      try { console.warn("[DualMode77] 모드 미등록 아이템 → 라이더로 안전 폴백:", id); } catch (e2) {}
    }
    return "casual";
  }
  function visibleInMode(item, mode) {
    var mm = itemModeOf(item);
    if (mm === "both") return true;
    return mode === "delivery" ? mm === "delivery" : mm === "casual";
  }
  function filterItems(list, mode) {
    if (!Array.isArray(list)) return [];
    var m = isMode(mode) ? mode : currentMode();
    return list.filter(function (it) { return visibleInMode(it, m); });
  }
  function canEquip(item, mode) {
    var m = isMode(mode) ? mode : currentMode();
    if (visibleInMode(item, m)) return { ok: true, reason: "" };
    return { ok: false, code: "mode_locked", reason: "mode_locked", msg: "지금은 " + (m === "casual" ? "라이더" : "배달 라이더") + " 모드에서 사용할 수 없는 아이템이에요" };
  }

   
  function defaultItems(mode) {
    var d = DEFAULTS[mode] || DEFAULTS.casual;
    return {
      bike: d.bike, helmet: d.helmet, outfit: d.outfit, box: d.box, gloves: d.gloves, boots: d.boots,
      extra: {}, figurine: d.figurine, avatar: "fig", avatarSlot: "bike", deco: clone(DEFAULT_DECO)
    };
  }
  function defaultPreset(mode) {
    return { mode: mode, label: MODE_LABEL[mode] || "라이더", items: defaultItems(mode), updatedAt: nowMs() };
  }
  function defaultState(u) {
    var n = nowMs();
    return {
      v: 1, uid: u || "guest", createdAt: n, updatedAt: n,
      roleChosen: false, defaultMode: "casual", mode: "casual", autoPreset: true,
      presets: { casual: defaultPreset("casual"), delivery: defaultPreset("delivery") },
      legacyImported: false
    };
  }
  function figExists(id) {
    try {
      if (!window.__mxmAvatar || !window.__mxmAvatar.headTable) return true;    
      return !!window.__mxmAvatar.headTable[id];
    } catch (e) { return true; }
  }
  var _ownCache = { at: 0, set: null };
   
  function invalidateOwn() { _ownCache = { at: 0, set: null }; }
  function figOwned(id) {
    if (!id) return false;
    if (id === DEFAULT_FIG) return true;
    try {
      var now = Date.now();
      if (!_ownCache.set || now - _ownCache.at > 1500) {
        var s = window.ECON && window.ECON.getState ? window.ECON.getState() : null;
        if (!s) return true;
        _ownCache = { at: now, set: (s.ownedItems || s.inventory || []) };
      }
      return _ownCache.set.indexOf(id) >= 0;
    } catch (e) { return true; }
  }
  function normalizeFig(id, mode) {
    var v = String(id || "").trim();
    if (!/^fig_\d\d_[a-z0-9_]+$/.test(v)) v = "";
     
    if (v && figExists(v) && (figOwned(v) || (mode === "delivery" && v === DELIVERY_FIG))) return v;
    if (mode === "delivery" && figExists(DELIVERY_FIG)) return DELIVERY_FIG;
    return DEFAULT_FIG;
  }
   
  function sanitizePreset(mode, items) {
    var base = defaultItems(mode);
    var src = (items && typeof items === "object") ? items : {};
    var out = { bike: "", helmet: "", outfit: "", box: "", gloves: "", boots: "", extra: {}, figurine: "", avatar: "fig", avatarSlot: "bike", deco: clone(DEFAULT_DECO) };
    GEAR_SLOTS.forEach(function (slot) {
      var id = typeof src[slot] === "string" ? src[slot] : "";
      if (id && itemModeOf(id) !== "both" && visibleInMode(id, mode) && id !== "__none__") out[slot] = id;
      else out[slot] = base[slot];
    });
    var ex = (src.extra && typeof src.extra === "object") ? src.extra : {};
    Object.keys(ex).forEach(function (k) { if (typeof ex[k] === "string" && ex[k]) out.extra[k] = ex[k]; });
    out.figurine = (src.figurine === "") ? "" : normalizeFig(src.figurine == null ? base.figurine : src.figurine, mode);    
    

    out.avatar = (!out.figurine || src.avatar === "set") ? "set" : "fig";
    out.avatarSlot = (GEAR_SLOTS.indexOf(src.avatarSlot) >= 0 || EXTRA_SLOTS.indexOf(src.avatarSlot) >= 0) ? src.avatarSlot : "bike";    
    var d = (src.deco && typeof src.deco === "object") ? src.deco : {};
    DECO_SLOTS.forEach(function (k) {
      if (typeof d[k] === "string") out.deco[k] = d[k];
      else out.deco[k] = DEFAULT_DECO[k];
    });
    return out;
  }
  function normalizeState(raw, u) {
    var st = defaultState(u);
    if (!raw || typeof raw !== "object") return st;
    st.v = 1;
    st.uid = u || raw.uid || "guest";
    st.createdAt = Number(raw.createdAt) || st.createdAt;
    st.updatedAt = Number(raw.updatedAt) || st.updatedAt;
    st.roleChosen = !!raw.roleChosen;
    st.defaultMode = isMode(raw.defaultMode) ? raw.defaultMode : "casual";
    st.mode = isMode(raw.mode) ? raw.mode : st.defaultMode;
    st.autoPreset = raw.autoPreset !== false;
    st.legacyImported = !!raw.legacyImported;
    var pr = (raw.presets && typeof raw.presets === "object") ? raw.presets : {};
    st.presets = {
      casual: { mode: "casual", label: MODE_LABEL.casual, items: sanitizePreset("casual", pr.casual && pr.casual.items), updatedAt: Number(pr.casual && pr.casual.updatedAt) || nowMs() },
      delivery: { mode: "delivery", label: MODE_LABEL.delivery, items: sanitizePreset("delivery", pr.delivery && pr.delivery.items), updatedAt: Number(pr.delivery && pr.delivery.updatedAt) || nowMs() }
    };
    return st;
  }

  var _st = null;
  function save() {
    if (!_st) return false;
    _st.updatedAt = nowMs();
    return lsSetRaw(stateKey(_st.uid), JSON.stringify(_st));
  }
  function state() { if (!_st) bindAccount(_uid || "guest"); return _st; }
  function currentMode() { var s = state(); return s.mode === "delivery" ? "delivery" : "casual"; }
  function presetOf(mode) {
    var m = isMode(mode) ? mode : currentMode();
    var s = state();
    if (!s.presets[m]) s.presets[m] = defaultPreset(m);
    return s.presets[m];
  }
  function modeLabel(m) { return MODE_LABEL[m === "delivery" ? "delivery" : "casual"]; }

   
  function copyLegacyScoped(u) {
    SCOPED_KEYS.forEach(function (base) {
      var raw = lsGetRaw(base);
      if (raw != null) {
        var dst = keyFor(base, u);
        if (lsGetRaw(dst) == null) lsSetRaw(dst, raw);
      }
    });
  }
  function migrateLegacy(u) {
    var st = defaultState(u);
    st.legacyImported = true;
    var casual = defaultItems("casual");
    var delivery = defaultItems("delivery");

    var mg = jparse(lsGetRaw("mr_mode_garage_v1"), null);
    if (mg && typeof mg === "object") {
      if (isMode(mg.mode)) { st.mode = mg.mode; st.defaultMode = mg.mode; st.roleChosen = true; }    
      var pr = (mg.presets && typeof mg.presets === "object") ? mg.presets : {};
      var h = pr.hobby || pr.casual || null;
      if (h && h.items) {
        if (h.items.bike && itemModeOf(h.items.bike) === "casual") casual.bike = h.items.bike;
        if (h.items.box && itemModeOf(h.items.box) === "casual") casual.box = h.items.box;
        if (h.items.outfit && itemModeOf(h.items.outfit) === "casual") casual.outfit = h.items.outfit;
        if (h.items.helmet && itemModeOf(h.items.helmet) === "casual") casual.helmet = h.items.helmet;
        var hb = h.items.boots || h.items.shoes;
        if (hb && itemModeOf(hb) === "casual") casual.boots = hb;
      }
      var w = pr.work || pr.delivery || null;
      if (w && w.items) {
        if (w.items.bike && itemModeOf(w.items.bike) === "delivery") delivery.bike = w.items.bike;
        if (w.items.bike === "bike_work_scooter") delivery.bike = "scooter_white";
        if (w.items.box && itemModeOf(w.items.box) === "delivery") delivery.box = w.items.box;
        if (w.items.outfit && itemModeOf(w.items.outfit) === "delivery") delivery.outfit = w.items.outfit;
        if (w.items.helmet && itemModeOf(w.items.helmet) === "delivery") delivery.helmet = w.items.helmet;
        var wb = w.items.boots || w.items.shoes;
        if (wb && itemModeOf(wb) === "delivery") delivery.boots = wb;
      }
    }
    var te = jparse(lsGetRaw("rider_touring_equipped_v1"), null);
    if (te && typeof te === "object") {
      ["bike", "box", "outfit", "helmet"].forEach(function (k) { if (te[k] && itemModeOf(te[k]) === "casual") casual[k] = te[k]; });
      var tb = te.boots || te.shoes;
      if (tb && itemModeOf(tb) === "casual") casual.boots = tb;
      if (te.gloves && itemModeOf(te.gloves) === "casual") casual.gloves = te.gloves;
      if (te.figurine) casual.figurine = te.figurine;
    }
    var pp = jparse(lsGetRaw("rider_parts_v1"), null);
    if (pp && typeof pp === "object") {
      if (pp.outfit && itemModeOf(pp.outfit) === "delivery") delivery.outfit = pp.outfit;
      if (pp.helmet && itemModeOf(pp.helmet) === "delivery") delivery.helmet = pp.helmet;
      if (pp.box && itemModeOf(pp.box) === "delivery") delivery.box = pp.box;
      if (pp.shoes && itemModeOf(pp.shoes) === "delivery") delivery.boots = pp.shoes;
      var acc = Array.isArray(pp.accessory) ? pp.accessory[0] : pp.accessory;
      if (acc && itemModeOf(acc) === "delivery") delivery.gloves = acc;
      if (Array.isArray(pp.box_addon) && pp.box_addon[0]) delivery.extra.box_addon = pp.box_addon[0];
      if (Array.isArray(pp.handle_gear) && pp.handle_gear[0]) delivery.extra.handle_gear = pp.handle_gear[0];
      if (Array.isArray(pp.fx) && pp.fx[0] && itemModeOf(pp.fx[0]) === "both") delivery.deco.effect = pp.fx[0];
    }
    var ec = jparse(lsGetRaw("rider_econ_v1"), null);
    if (ec && typeof ec === "object" && ec.equipped) {
      var eq = ec.equipped;
      var target = st.mode === "delivery" ? delivery : casual;
      DECO_SLOTS.forEach(function (k) { if (typeof eq[k] === "string") target.deco[k] = eq[k]; });
      if (eq.figurine) { target.figurine = eq.figurine; if (st.mode === "casual") delivery.figurine = eq.figurine; else casual.figurine = eq.figurine; }
    }

    st.presets = {
      casual: { mode: "casual", label: MODE_LABEL.casual, items: sanitizePreset("casual", casual), updatedAt: nowMs() },
      delivery: { mode: "delivery", label: MODE_LABEL.delivery, items: sanitizePreset("delivery", delivery), updatedAt: nowMs() }
    };
    return st;
  }

   
   
  function hasPendingAuthSession() {
    try {
      var raw = lsGetRaw("rider_auth_session_v1");
      if (!raw) return false;
      var s = jparse(raw, null);
      return !!(s && (s.token || s.uid));
    } catch (e) { return false; }
  }
   
  function adoptGuestScope(u) {
    if (!u || u === "guest") return null;
    try {
      SCOPED_KEYS.forEach(function (base) {
        var g = lsGetRaw(keyFor(base, "guest"));
        if (g != null && lsGetRaw(keyFor(base, u)) == null) lsSetRaw(keyFor(base, u), g);
      });
      var gs = jparse(lsGetRaw(stateKey("guest")), null);
      if (gs && typeof gs === "object" && gs.v) {
        var st = normalizeState(gs, u);
        st.uid = u;
        st.legacyImported = true;
        return st;
      }
    } catch (e) {}
    return migrateLegacy(u);
  }
  function bindAccount(u) {
    var next = String(u || "guest");
    _uid = next;
    var raw = jparse(lsGetRaw(stateKey(next)), null);
    if (raw && typeof raw === "object" && raw.v) {
      _st = normalizeState(raw, next);
    } else {
      var owner = lsGetRaw(LEGACY_OWNER_KEY) || "";
      if (!owner) {
        if (next === "guest" && hasPendingAuthSession()) {
           
          _st = defaultState(next);
        } else {
          copyLegacyScoped(next);
          _st = migrateLegacy(next);
          lsSetRaw(LEGACY_OWNER_KEY, next);
        }
      } else if (next !== "guest" && owner === "guest") {
         
        copyLegacyScoped(next);
        _st = adoptGuestScope(next) || defaultState(next);
        lsSetRaw(LEGACY_OWNER_KEY, next);
      } else {
        _st = defaultState(next);
      }
      save();
    }
    applyModeVisibility();
    return _st;
  }

   
  function setRole(role) {
    var m = role === "delivery" ? "delivery" : "casual";
    var s = state();
    s.roleChosen = true;
    s.defaultMode = m;
    s.mode = m;
    save();
    applyModeVisibility();
    return s;
  }
   
  function setDefault(role) {
    var m = role === "delivery" ? "delivery" : "casual";
    var s = state();
    s.roleChosen = true;
    s.defaultMode = m;
    s.mode = m;
    save();
    applyModeVisibility();
    return s;
  }
  function switchMode(next) {
    if (!isMode(next)) return { ok: false, reason: "invalid" };
    var from = currentMode();
    var driving = false;
    try { driving = !!(window.__rider && window.__rider.state && (window.__rider.state.driving || window.__rider.state.tripActive)); } catch (e) {}
    if (driving) return { ok: false, reason: "driving", from: from, to: next };
    var s = state();
    if (from === next) return { ok: true, from: from, to: next, changed: false, preset: presetOf(next) };
    s.mode = next;
    s.defaultMode = next;    
    save();
    applyModeVisibility();
    return { ok: true, from: from, to: next, changed: true, preset: presetOf(next) };
  }
   
  function forceMode(next) {
    if (!isMode(next)) return currentMode();
    var s = state();
    if (s.mode !== next) { s.mode = next; save(); applyModeVisibility(); }
    return s.mode;
  }
  function equip(slot, id, modeOpt) {
    var mode = isMode(modeOpt) ? modeOpt : currentMode();
    var p = presetOf(mode);
    var v = String(id == null ? "" : id);
    if (slot === "figurine") {
      if (v && !visibleInMode(v, mode)) return { ok: false, reason: "mode_locked", code: "mode_locked" };
      p.items.figurine = v ? normalizeFig(v, mode) : "";    
      p.items.avatar = v ? "fig" : "set";                   
    } else if (DECO_SLOTS.indexOf(slot) >= 0) {
      if (v && !visibleInMode(v, mode)) return { ok: false, reason: "mode_locked", code: "mode_locked" };
      p.items.deco = p.items.deco || clone(DEFAULT_DECO);
      p.items.deco[slot] = v || DEFAULT_DECO[slot];
    } else if (EXTRA_SLOTS.indexOf(slot) >= 0) {
       
       
      if (!v) { if (p.items.extra) delete p.items.extra[slot]; }
      else if (!visibleInMode(v, mode)) return { ok: false, reason: "mode_locked", code: "mode_locked" };
      else { p.items.extra = p.items.extra || {}; p.items.extra[slot] = v; p.items.avatar = "set"; p.items.avatarSlot = slot; }
    } else if (GEAR_SLOTS.indexOf(slot) >= 0) {
      if (!v || v === DEFAULTS[mode][slot]) { p.items[slot] = DEFAULTS[mode][slot]; }
      else if (!visibleInMode(v, mode) || itemModeOf(v) === "both") return { ok: false, reason: "mode_locked", code: "mode_locked" };
      else p.items[slot] = v;
      p.items.avatar = "set";                               
      p.items.avatarSlot = slot;                            
    } else {
      return { ok: false, reason: "invalid_slot", code: "invalid_slot" };
    }
    p.updatedAt = nowMs();
    p.items = sanitizePreset(mode, p.items);
    save();
    return { ok: true, mode: mode, slot: slot, id: v, preset: p };
  }
  function equipMany(mode, map) {
    if (!isMode(mode)) return { ok: false, reason: "invalid" };
    var p = presetOf(mode);
    Object.keys(map || {}).forEach(function (k) {
      if (DECO_SLOTS.indexOf(k) >= 0) { p.items.deco = p.items.deco || clone(DEFAULT_DECO); p.items.deco[k] = map[k]; }
      else if (k === "figurine" || GEAR_SLOTS.indexOf(k) >= 0) p.items[k] = map[k];
    });
    p.items = sanitizePreset(mode, p.items);
    p.updatedAt = nowMs();
    save();
    return { ok: true, mode: mode, preset: p };
  }
  function setDeco(slot, id) { return equip(slot, id); }
  function resetPreset(mode) {
    var m = isMode(mode) ? mode : currentMode();
    var s = state();
    s.presets[m] = defaultPreset(m);
    save();
    return s.presets[m];
  }

   
  function mapSetForPreset(mode, items) {
    var it = items || {};
    var bike = String(it.bike || "");
    if (mode === "delivery") {
      if (/^scooter_/.test(bike)) return bike;
      if (/^kit_(winter|rain|summer|night)$/.test(bike)) return bike;
      if (/winter|겨울|한파/i.test(String(it.outfit || ""))) return "kit_winter";
      return "scooter_white";
    }
    if (/^bike_/.test(bike) || /^(kit_touring_gt|kit_rain|kit_winter|kit_summer|kit_night)$/.test(bike)) return bike;
    if (/winter|겨울|한파/i.test(String(it.outfit || ""))) return "kit_winter";
    if (/rain|레인|우천/i.test(String(it.outfit || ""))) return "kit_rain";
    return "kit_touring_gt";
  }

   
  function roleBadgeHTML(role, cls) {
    var r = role === "delivery" ? "delivery" : (role === "casual" ? "casual" : "");
    if (!r) return "";
    var b = ROLE_BADGE[r];
    return '<span class="role-badge ' + b.cls + (cls ? " " + String(cls).replace(/[^a-z0-9_-]/gi, "") : "") + '" data-role="' + r + '">' + b.label + "</span>";
  }
  function roleCacheAll() {
    var o = jparse(lsGetRaw(ROLE_CACHE_KEY), {});
    return (o && typeof o === "object") ? o : {};
  }
  function roleOfNick(nick) {
    var k = String(nick || "").trim();
    if (!k) return "";
    var c = roleCacheAll()[k];
    if (!c) return "";
    if (nowMs() - (Number(c.at) || 0) > ROLE_TTL_MS) return "";
    return c.role === "delivery" || c.role === "casual" ? c.role : "";
  }
  function roleCachePut(nick, role) {
    var k = String(nick || "").trim();
    if (!k || (role !== "casual" && role !== "delivery")) return;
    var all = roleCacheAll();
    all[k] = { role: role, at: nowMs() };
    var keys = Object.keys(all);
    if (keys.length > ROLE_CACHE_MAX) {
      keys.sort(function (a, b) { return (Number(all[a].at) || 0) - (Number(all[b].at) || 0); });
      keys.slice(0, keys.length - ROLE_CACHE_MAX).forEach(function (x) { delete all[x]; });
    }
    lsSetRaw(ROLE_CACHE_KEY, JSON.stringify(all));
  }
  function roleOfMsg(m) {
    if (!m) return "";
    if (m.role === "casual" || m.role === "delivery") return m.role;
    return roleOfNick(m.nick || m.name || "");
  }

   
  function applyModeVisibility() {
    var m = currentMode();
    try {
      var de = document.documentElement;
      de.dataset.riderMode = m === "delivery" ? "delivery" : "general";
      de.dataset.dualMode = m;
    } catch (e) {}
    try {
      if (window.__rider && window.__rider.actions && typeof window.__rider.actions.applyModeVisibility === "function") {
        window.__rider.actions.applyModeVisibility();
        return;
      }
    } catch (e2) {}
     
    try {
      var ld = document.querySelector('#drive-seg [data-drivetab="ledger"]');
      if (ld) ld.classList.toggle("hidden", m === "casual");
      var sp = document.querySelector('#tabbar [data-screen="drive"] span');
      if (sp) sp.textContent = m === "casual" ? "기록" : "장부";
    } catch (e3) {}
  }

   
  function rev() { try { return (window.__mxmAvatar && window.__mxmAvatar.rev) ? window.__mxmAvatar.rev() : 0; } catch (e) { return 0; } }
  function refresh() {
    try { if (window.__mxmAvatar && typeof window.__mxmAvatar.refresh === "function") window.__mxmAvatar.refresh(); } catch (e) {}
    try { if (window.__rider && window.__rider.actions && window.__rider.actions.renderMapOverlays) window.__rider.actions.renderMapOverlays(); } catch (e2) {}
    try { if (window.__mxmCommunity && window.__mxmCommunity.render) window.__mxmCommunity.render(); } catch (e3) {}
    try { if (window.__rider && window.__rider.actions && window.__rider.actions.renderShop) window.__rider.actions.renderShop(); } catch (e4) {}
  }

   
  function roleCardsHTML(compact) {
    return '<div class="ob-role' + (compact ? " ob-role--sheet" : "") + '" id="onb-role" role="radiogroup" aria-label="라이더 유형 선택 — 일반 라이더 · 배달 라이더">' +
      '<button class="ob-role-card" type="button" role="radio" aria-checked="false" data-ob-role="casual" aria-label="🏍️ 일반 라이더 — 투어·일상·동호회"><span class="ob-role-ico" aria-hidden="true">🏍️</span><span class="ob-role-txt"><b>일반 라이더</b><i aria-hidden="true">—</i><small>투어·일상·동호회</small></span><span class="ob-role-go" aria-hidden="true">›</span></button>' +
      '<button class="ob-role-card" type="button" role="radio" aria-checked="false" data-ob-role="delivery" aria-label="🛵 배달 라이더 — 정산·플로팅·단속 경고"><span class="ob-role-ico" aria-hidden="true">🛵</span><span class="ob-role-txt"><b>배달 라이더</b><i aria-hidden="true">—</i><small>정산·플로팅·단속 경고</small></span><span class="ob-role-go" aria-hidden="true">›</span></button>' +
      '</div>' +
      '<p class="ob-role-note">처음 한 번만 고르면 돼요 · 나중에 언제든 설정·[운행 시작]에서 바꿀 수 있어요 · RPM은 두 모드가 함께 써요</p>';
  }

   
  try {
    var bootUid = "guest";
    _st = null;
    bindAccount(bootUid);
  } catch (e) {}

  window.DualMode77 = {
    VERSION: VERSION,
    KEY: stateKey,
    uid: uid,
    keyFor: keyFor,
    lsGet: lsGet,
    lsSet: lsSet,
    econKey: econKey,
    bindAccount: bindAccount,
    state: state,
    mode: currentMode,
    modeLabel: modeLabel,
    setRole: setRole,
    setDefault: setDefault,
    switchMode: switchMode,
    forceMode: forceMode,
    presetOf: presetOf,
    equip: equip,
    equipMany: equipMany,
    setDeco: setDeco,
    resetPreset: resetPreset,
    itemModeOf: itemModeOf,
    visibleInMode: visibleInMode,
    filterItems: filterItems,
    canEquip: canEquip,
    roleBadgeHTML: roleBadgeHTML,
    roleOfNick: roleOfNick,
    roleCachePut: roleCachePut,
    roleOfMsg: roleOfMsg,
    mapSetForPreset: mapSetForPreset,
    normalizeFig: normalizeFig,
    defaultItems: defaultItems,
    applyModeVisibility: applyModeVisibility,
    refresh: refresh,
    rev: rev,
    roleCardsHTML: roleCardsHTML,
    SCOPED_KEYS: SCOPED_KEYS.slice(),
    GEAR_SLOTS: GEAR_SLOTS.slice(),
    EXTRA_SLOTS: EXTRA_SLOTS.slice(),
    invalidateOwn: invalidateOwn,
    DECO_SLOTS: DECO_SLOTS.slice(),
    DEFAULT_DECO: clone(DEFAULT_DECO),
    DEFAULTS: clone(DEFAULTS)
  };
})();
