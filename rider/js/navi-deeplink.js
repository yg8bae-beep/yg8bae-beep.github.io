/*!
 * MAXIMUM RIDER — 외부 내비게이션 1탭 딥링크 헬퍼 (카카오내비 · 티맵 · 네이버지도)
 * 위치: scratch/tour_mode_prep/ 전용 설계 모듈 (앱·서버·배포 미반영)
 *
 * 기능
 *  - 1탭으로 외부 내비 앱의 공식/레거시 URL 스킴을 열기 (목적지 + 경유지 최대 8곳)
 *  - 앱 미설치·스킴 실패 시 웹 지도 → Play 스토어(또는 App Store) 자동 폴백 체인
 *  - 이륜차 옵션 (카카오내비 vehicle_type=7 · 티맵 carType=7/rSOpt=6 · 네이버지도는 앱 내 차종 설정 안내)
 *  - 메인 [길찾기] 허브 버튼 + 공통 buildNaviTarget() (상점 / 제휴업체(정비소·타이어·리스/렌탈) / 카페 74곳 / 화장실 / 투어 코스)
 *  - 내비 앱 선택 시트 명세: 버튼 48px+ · 상단 가운데 불투명 닫기 바 · Android 뒤로가기 닫기
 *  - 비용 0원 · API 키 0개 · 서버 호출 0회 (URL 문자열만 조립)
 *
 * 스킴 확인 상태 (2026-12-25)
 *  - 네이버지도: 공식 문서(nmap://route/car, v1~v5 경유지, appname 필수) 확인.
 *  - 카카오내비: 카카오는 공개 URL Scheme 미지원 안내(2025-05) — 레거시 kakaonavi://navigate?param= 사용 + 실패 시 웹/스토어 폴백.
 *  - 티맵: 공개 공식 문서 없음 — 커뮤니티 검증 tmap://route?goalname=&goalx=&goaly= 사용(Android) / iOS rGo* 변형.
 *  - 경유지 한도: 카카오내비 3 · 티맵 2 · 네이버지도 5 → 초과분은 planNaviLegs()로 구간 분할.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module && module.exports) {
    module.exports = factory();
  } else if (root) {
    root.TourNaviDeeplink = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';

  /* =====================================================================
   * 0. 정책 · 상수
   * ===================================================================== */
  var DEFAULT_APP_NAME = 'com.maximummobility.rider'; // 네이버지도 appname 파라미터 (Android applicationId)
  var MAX_WAYPOINTS = 8;                              // 목적지 제외 경유지 최대 8곳

  var NAVI_POLICY = Object.freeze({
    costKRW: 0,
    apiKeyRequired: false,
    serverCalls: 0,
    minButtonPx: 48,
    officialData: 'public docs / community-verified schemes · 2026-12-25'
  });

  var KOREA_BOUNDS = Object.freeze({
    latMin: 31.43, latMax: 44.35,   // 네이버지도 URL Scheme 문서의 좌표 입력 범위
    lngMin: 122.37, lngMax: 132.00
  });

  var NAVI_APP_ORDER = Object.freeze(['kakaonavi', 'tmap', 'navermap']);

  var NAVI_APPS = Object.freeze({
    kakaonavi: Object.freeze({
      id: 'kakaonavi',
      name: '카카오내비',
      order: 1,
      scheme: 'kakaonavi',
      packageId: 'com.locnall.KimGiSa',
      iosAppId: '417698849',
      storeUrl: 'https://play.google.com/store/apps/details?id=com.locnall.KimGiSa',
      iosStoreUrl: 'https://apps.apple.com/kr/app/id417698849',
      maxWaypoints: 3,                 // Kakao SDK viaPoints 최대 3
      supportsMotorcycleParam: true,
      motorcycleParam: 'option.vehicle_type=7',
      officialScheme: false,
      schemeStatus: 'legacy_de_facto',
      officialNote: '카카오는 공개 URL Scheme 미지원 안내(SDK 권장). 레거시 kakaonavi://navigate?param= 스킴을 시도하고 실패하면 웹/스토어로 폴백.'
    }),
    tmap: Object.freeze({
      id: 'tmap',
      name: '티맵',
      order: 2,
      scheme: 'tmap',
      packageId: 'com.skt.tmap.ku',
      iosAppId: '431589174',
      storeUrl: 'https://play.google.com/store/apps/details?id=com.skt.tmap.ku',
      iosStoreUrl: 'https://apps.apple.com/kr/app/id431589174',
      maxWaypoints: 2,                 // 구형 TMap SDK 헤더의 rV1/rV2 기준
      supportsMotorcycleParam: true,
      motorcycleParam: 'carType=7&rSOpt=6',
      officialScheme: false,
      schemeStatus: 'community_de_facto',
      officialNote: '공개 공식 스킴 문서 없음 — 커뮤니티 검증 tmap://route?goalname=&goalx=&goaly= 사용(Android) / iOS rGo* 변형.'
    }),
    navermap: Object.freeze({
      id: 'navermap',
      name: '네이버지도',
      order: 3,
      scheme: 'nmap',
      packageId: 'com.nhn.android.nmap',
      iosAppId: '311867728',
      storeUrl: 'https://play.google.com/store/apps/details?id=com.nhn.android.nmap',
      iosStoreUrl: 'https://apps.apple.com/kr/app/id311867728',
      maxWaypoints: 5,                 // 공식 문서 v1~v5
      supportsMotorcycleParam: false,
      motorcycleParam: null,
      officialScheme: true,
      schemeStatus: 'official',
      officialNote: '네이버 클라우드 플랫폼 「지도 앱 연동 URL Scheme」 공식 문서: nmap://route/car + v1~v5 경유지 + appname 필수. 이륜차는 앱 내 차종 설정.'
    })
  });

  var NAVI_TARGET_TYPES = Object.freeze({
    shop: Object.freeze({ id: 'shop', label: '상점' }),
    partner: Object.freeze({ id: 'partner', label: '제휴업체' }),
    cafe: Object.freeze({ id: 'cafe', label: '카페 74곳' }),
    toilet: Object.freeze({ id: 'toilet', label: '화장실' }),
    tour_course: Object.freeze({ id: 'tour_course', label: '투어 코스' }),
    custom: Object.freeze({ id: 'custom', label: '길찾기' })
  });

  var PARTNER_KINDS = Object.freeze({
    repair: '정비소',
    tire: '타이어',
    lease_rental: '리스/렌탈',
    other: '제휴업체'
  });

  var NAVI_SELECT_SHEET_SPEC = Object.freeze({
    title: '길찾기',
    buttonOrder: NAVI_APP_ORDER,
    minButtonPx: 48,
    closeButtonPosition: 'top-center',
    opaqueCloseBar: true,
    stickyCloseBar: true,
    closeButtonPx: 48,
    androidBackCloses: true,
    motorcycleNote: '이륜차 경로는 각 앱의 차량 설정에 따라 달라요',
    fallbackNote: '앱이 없으면 웹 지도 · Play 스토어로 자동 연결돼요'
  });

  /* =====================================================================
   * 1. 유틸
   * ===================================================================== */
  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function trimStr(v, maxLen) {
    if (v == null) return '';
    var s = String(v).replace(/\s+/g, ' ').trim();
    if (maxLen && s.length > maxLen) s = s.slice(0, maxLen).trim();
    return s;
  }

  function round6(n) {
    return Math.round(Number(n) * 1e6) / 1e6;
  }

  function fmtCoord(n, digits) {
    return Number(n).toFixed(digits == null ? 6 : digits);
  }

  function enc(v) {
    return encodeURIComponent(String(v == null ? '' : v));
  }

  function validPoint(lat, lng) {
    return isNum(lat) && isNum(lng) &&
      lat >= KOREA_BOUNDS.latMin && lat <= KOREA_BOUNDS.latMax &&
      lng >= KOREA_BOUNDS.lngMin && lng <= KOREA_BOUNDS.lngMax;
  }

  function normalizePartnerKind(raw) {
    var v = trimStr(raw, 30).toLowerCase();
    if (!v) return 'other';
    if (v === 'repair' || v === '정비' || v === '정비소' || v === 'shop' || v === 'mechanic') return 'repair';
    if (v === 'tire' || v === 'tires' || v === '타이어') return 'tire';
    if (v === 'lease' || v === 'rental' || v === 'lease_rental' || v === '리스' || v === '렌탈' || v === '리스/렌탈' || v === '리스렌탈') return 'lease_rental';
    return 'other';
  }

  /* =====================================================================
   * 2. 공통 길찾기 대상 (buildNaviTarget)
   * ===================================================================== */
  function normalizeWaypoints(list) {
    var out = { list: [], droppedInvalid: 0, droppedLimit: 0 };
    if (!Array.isArray(list)) return out;
    var valid = [];
    list.forEach(function (w) {
      if (!w || typeof w !== 'object') { out.droppedInvalid += 1; return; }
      var lat = Number(w.lat);
      var lng = Number(w.lng);
      if (!validPoint(lat, lng)) { out.droppedInvalid += 1; return; }
      valid.push({
        name: trimStr(w.name, 60) || ('경유지 ' + (valid.length + 1)),
        lat: round6(lat),
        lng: round6(lng)
      });
    });
    if (valid.length > MAX_WAYPOINTS) {
      out.droppedLimit = valid.length - MAX_WAYPOINTS;
      valid = valid.slice(0, MAX_WAYPOINTS);
    }
    out.list = valid;
    return out;
  }

  /**
   * 상점·제휴업체·카페·화장실·투어 코스 어디서든 같은 모양의 길찾기 대상을 만든다.
   * @param {{type?:string,id?:string,name?:string,address?:string,lat:number,lng:number,
   *          waypoints?:Array<{name?:string,lat:number,lng:number}>,destinationName?:string,
   *          kind?:string,partnerKind?:string,source?:string,sourceCategory?:string}} input
   */
  function buildNaviTarget(input) {
    var src = input || {};
    var type = src.type == null ? 'custom' : src.type;
    if (!NAVI_TARGET_TYPES[type]) {
      return { ok: false, code: 'invalid_type', allowed: Object.keys(NAVI_TARGET_TYPES) };
    }
    var lat = Number(src.lat);
    var lng = Number(src.lng);
    if (!validPoint(lat, lng)) {
      return { ok: false, code: 'invalid_coord', lat: src.lat, lng: src.lng };
    }
    var wp = normalizeWaypoints(src.waypoints);
    var kind = type === 'partner' ? normalizePartnerKind(src.partnerKind != null ? src.partnerKind : src.kind) : null;
    var target = {
      type: type,
      typeLabel: NAVI_TARGET_TYPES[type].label,
      id: src.id != null ? String(src.id) : null,
      name: trimStr(src.name, 80) || '목적지',
      destinationName: trimStr(src.destinationName, 80) || null,
      address: trimStr(src.address, 160) || null,
      lat: round6(lat),
      lng: round6(lng),
      waypoints: wp.list,
      waypointsDropped: wp.droppedInvalid + wp.droppedLimit,
      waypointsDroppedInvalid: wp.droppedInvalid,
      waypointsDroppedByLimit: wp.droppedLimit,
      partnerKind: kind,
      partnerKindLabel: kind ? PARTNER_KINDS[kind] : null,
      source: trimStr(src.source, 40) || null,
      sourceCategory: trimStr(src.sourceCategory, 40) || null
    };
    return { ok: true, target: target };
  }

  /** 전국 라이더 투어 시드 74곳 → 길찾기 대상 (카페·맛집·명소 공통). */
  function buildNaviTargetFromSpot(spot) {
    var s = spot || {};
    return buildNaviTarget({
      type: 'cafe',
      id: s.id,
      name: s.name,
      destinationName: s.name,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      source: 'rider_cafe_seed',
      sourceCategory: s.category || null
    });
  }

  /** 상점(매장) → 길찾기 대상 */
  function buildNaviTargetFromShop(shop) {
    var s = shop || {};
    return buildNaviTarget({
      type: 'shop', id: s.id, name: s.name, address: s.address,
      lat: s.lat, lng: s.lng, waypoints: s.waypoints, source: 'shop'
    });
  }

  /** 제휴업체(정비소·타이어·리스/렌탈) → 길찾기 대상 */
  function buildNaviTargetFromPartner(partner) {
    var p = partner || {};
    var kind = normalizePartnerKind(p.kind != null ? p.kind : p.partnerKind);
    return buildNaviTarget({
      type: 'partner', id: p.id,
      name: p.name || PARTNER_KINDS[kind],
      address: p.address, lat: p.lat, lng: p.lng, waypoints: p.waypoints,
      partnerKind: kind, source: 'partner'
    });
  }

  /** 화장실(공공 화장실 또는 개인 화장실 핀) → 길찾기 대상 */
  function buildNaviTargetFromToilet(toilet) {
    var t = toilet || {};
    var name = trimStr(t.name, 80) || trimStr(t.memo, 80) || '화장실';
    return buildNaviTarget({
      type: 'toilet', id: t.id, name: name, address: t.address,
      lat: t.lat, lng: t.lng, source: t.category === 'toilet' ? 'personal_pin' : 'toilet'
    });
  }

  /**
   * 투어 코스(경유지 ≤8 + 도착지) → 길찾기 대상.
   * 입력은 {name, waypoints, destination} 또는 {name, stops:[...]} 둘 다 허용.
   * stops가 있으면 마지막 정류소가 도착지, 앞의 정류소들이 경유지(최대 8곳).
   */
  function buildNaviTargetFromTourCourse(course) {
    var c = course || {};
    var stops = Array.isArray(c.stops) ? c.stops : null;
    var dest = c.destination || (stops && stops.length ? stops[stops.length - 1] : null);
    if (!dest) return { ok: false, code: 'missing_destination' };
    var vias = Array.isArray(c.waypoints) ? c.waypoints.slice() : (stops ? stops.slice(0, -1) : []);
    var res = buildNaviTarget({
      type: 'tour_course',
      id: c.id,
      name: trimStr(c.name, 80) || trimStr(dest.name, 80) || '투어 코스',
      destinationName: trimStr(dest.name, 80) || trimStr(c.name, 80) || '도착지',
      address: dest.address || null,
      lat: dest.lat, lng: dest.lng,
      waypoints: vias, source: 'tour_course'
    });
    if (res.ok) res.target.stopCount = res.target.waypoints.length + 1;
    return res;
  }

  function naviName(target) {
    return target.destinationName || target.name || '목적지';
  }

  function normalizeTargetArg(arg) {
    if (arg && arg.ok === true && arg.target) return arg;
    if (arg && arg.ok === false) return arg;
    return buildNaviTarget(arg);
  }

  /* =====================================================================
   * 3. 앱별 URL 스킴 빌더
   * ===================================================================== */
  function buildNaverScheme(target, opts) {
    var o = opts || {};
    var appName = o.appName || DEFAULT_APP_NAME;
    var q = [];
    q.push('dlat=' + fmtCoord(target.lat));
    q.push('dlng=' + fmtCoord(target.lng));
    q.push('dname=' + enc(naviName(target)));
    if (o.start && validPoint(Number(o.start.lat), Number(o.start.lng))) {
      q.push('slat=' + fmtCoord(o.start.lat));
      q.push('slng=' + fmtCoord(o.start.lng));
      if (o.start.name) q.push('sname=' + enc(o.start.name));
    }
    var cap = NAVI_APPS.navermap.maxWaypoints;
    var vias = target.waypoints.slice(0, cap);
    vias.forEach(function (w, i) {
      var n = i + 1;
      q.push('v' + n + 'lat=' + fmtCoord(w.lat));
      q.push('v' + n + 'lng=' + fmtCoord(w.lng));
      q.push('v' + n + 'name=' + enc(w.name));
    });
    q.push('appname=' + enc(appName));
    return {
      appId: 'navermap',
      schemeUrl: 'nmap://route/car?' + q.join('&'),
      waypointsIncluded: vias.length,
      waypointsDropped: Math.max(0, target.waypoints.length - vias.length),
      motorcycleApplied: false,
      note: target.waypoints.length > vias.length
        ? '네이버지도는 링크당 경유지 최대 5곳 — 나머지는 구간을 나눠 안내'
        : null
    };
  }

  function buildTmapScheme(target, opts) {
    var o = opts || {};
    var ios = o.platform === 'ios';
    var q = [];
    var name = naviName(target);
    if (ios) {
      q.push('rGoName=' + enc(name));
      q.push('rGoX=' + fmtCoord(target.lng));
      q.push('rGoY=' + fmtCoord(target.lat));
    } else {
      q.push('referrer=com.skt.Tmap');
      q.push('goalname=' + enc(name));
      q.push('goalx=' + fmtCoord(target.lng));
      q.push('goaly=' + fmtCoord(target.lat));
    }
    if (o.start && validPoint(Number(o.start.lat), Number(o.start.lng))) {
      if (ios) {
        q.push('rStX=' + fmtCoord(o.start.lng));
        q.push('rStY=' + fmtCoord(o.start.lat));
        if (o.start.name) q.push('rStName=' + enc(o.start.name));
      } else {
        q.push('startx=' + fmtCoord(o.start.lng));
        q.push('starty=' + fmtCoord(o.start.lat));
        if (o.start.name) q.push('startname=' + enc(o.start.name));
      }
    }
    var cap = NAVI_APPS.tmap.maxWaypoints;
    var vias = target.waypoints.slice(0, cap);
    vias.forEach(function (w, i) {
      var n = i + 1;
      if (ios) {
        q.push('rV' + n + 'Name=' + enc(w.name));
        q.push('rV' + n + 'X=' + fmtCoord(w.lng));
        q.push('rV' + n + 'Y=' + fmtCoord(w.lat));
      } else {
        // 구형 TMap SDK 헤더 기준 이름 — 앱 버전에 따라 무시될 수 있음
        q.push('v' + n + 'name=' + enc(w.name));
        q.push('v' + n + 'x=' + fmtCoord(w.lng));
        q.push('v' + n + 'y=' + fmtCoord(w.lat));
      }
    });
    var moto = !!o.motorcycle && NAVI_APPS.tmap.supportsMotorcycleParam;
    if (moto) {
      q.push('carType=7');
      q.push('rSOpt=6');
    }
    q.push('reqCoordType=WGS84');
    q.push('resCoordType=WGS84');
    return {
      appId: 'tmap',
      schemeUrl: 'tmap://route?' + q.join('&'),
      waypointsIncluded: vias.length,
      waypointsDropped: Math.max(0, target.waypoints.length - vias.length),
      motorcycleApplied: moto,
      note: target.waypoints.length > vias.length
        ? '티맵은 링크당 경유지 2곳까지 — 나머지는 구간을 나눠 안내'
        : null
    };
  }

  function buildKakaoNaviScheme(target, opts) {
    var o = opts || {};
    var cap = NAVI_APPS.kakaonavi.maxWaypoints;
    var vias = target.waypoints.slice(0, cap);
    var moto = !!o.motorcycle && NAVI_APPS.kakaonavi.supportsMotorcycleParam;
    var param = {
      destination: {
        name: naviName(target),
        x: round6(target.lng),
        y: round6(target.lat)
      },
      option: {
        coord_type: 'wgs84',
        rpoption: String(o.rpOption || 100)
      }
    };
    if (moto) param.option.vehicle_type = '7'; // Kakao SDK 차종 7 = 이륜차
    if (vias.length) {
      param.via_list = vias.map(function (w) {
        return { name: w.name, x: round6(w.lng), y: round6(w.lat) };
      });
    }
    return {
      appId: 'kakaonavi',
      schemeUrl: 'kakaonavi://navigate?param=' + encodeURIComponent(JSON.stringify(param)),
      waypointsIncluded: vias.length,
      waypointsDropped: Math.max(0, target.waypoints.length - vias.length),
      motorcycleApplied: moto,
      note: target.waypoints.length > vias.length
        ? '카카오내비는 링크당 경유지 3곳까지 — 나머지는 구간을 나눠 안내'
        : null
    };
  }

  function buildWebUrl(appId, target) {
    var name = naviName(target);
    if (appId === 'kakaonavi') {
      return 'https://map.kakao.com/link/to/' + encodeURIComponent(name) + ',' + fmtCoord(target.lat) + ',' + fmtCoord(target.lng);
    }
    if (appId === 'navermap') {
      return 'https://map.naver.com/v5/search/' + encodeURIComponent(name) +
        '?c=' + fmtCoord(target.lng) + ',' + fmtCoord(target.lat) + ',16,0,0,0,dh';
    }
    // 티맵: 키 없는 웹 길찾기 주소 없음 → 스토어 폴백
    return null;
  }

  function buildStoreUrl(appId, platform) {
    var app = NAVI_APPS[appId];
    if (!app) return null;
    if (platform === 'ios' && app.iosStoreUrl) return app.iosStoreUrl;
    return app.storeUrl;
  }

  function buildMarketUrl(appId) {
    var app = NAVI_APPS[appId];
    return app ? 'market://details?id=' + app.packageId : null;
  }

  /**
   * 앱 하나에 대한 모든 링크 묶음.
   * @param {'kakaonavi'|'tmap'|'navermap'} appId
   * @param {object} targetOrInput buildNaviTarget() 결과 또는 원시 대상
   * @param {{platform?:'android'|'ios'|'web', motorcycle?:boolean, appName?:string,
   *          start?:{lat:number,lng:number,name?:string}, rpOption?:number}} [opts]
   */
  function buildNaviLinks(appId, targetOrInput, opts) {
    var app = NAVI_APPS[appId];
    if (!app) return { ok: false, code: 'unknown_app', allowed: NAVI_APP_ORDER.slice() };
    var norm = normalizeTargetArg(targetOrInput);
    if (!norm.ok) return norm;
    var t = norm.target;
    var o = opts || {};
    var built;
    if (appId === 'kakaonavi') built = buildKakaoNaviScheme(t, o);
    else if (appId === 'tmap') built = buildTmapScheme(t, o);
    else built = buildNaverScheme(t, o);

    var platform = o.platform || 'android';
    var notes = [];
    if (built.note) notes.push(built.note);
    if (o.motorcycle && !built.motorcycleApplied) {
      notes.push(appId === 'navermap'
        ? '네이버지도는 이륜차 파라미터를 지원하지 않아요 — 앱 설정 > 내비게이션 > 내 차량에서 이륜차를 선택해야 이륜차 경로가 나와요'
        : '이륜차 옵션을 이 링크에 담지 못했어요');
    }
    if (!app.officialScheme) notes.push(app.officialNote);

    return {
      ok: true,
      appId: appId,
      appName: app.name,
      schemeUrl: built.schemeUrl,
      webUrl: buildWebUrl(appId, t),
      storeUrl: buildStoreUrl(appId, platform),
      marketUrl: buildMarketUrl(appId),
      iosStoreUrl: app.iosStoreUrl || null,
      waypointsTotal: t.waypoints.length,
      waypointsIncluded: built.waypointsIncluded,
      waypointsDropped: built.waypointsDropped,
      waypointLimit: app.maxWaypoints,
      motorcycleRequested: !!o.motorcycle,
      motorcycleApplied: !!built.motorcycleApplied,
      officialScheme: app.officialScheme,
      schemeStatus: app.schemeStatus,
      notes: notes
    };
  }

  /**
   * 폴백 체인: 앱 스킴 시도 → 웹 지도 → Play 스토어(또는 App Store).
   * appInstalled=true → 앱만, false → 웹/스토어만, 미지정 → 앱 → 웹 → 스토어.
   */
  function buildFallbackChain(appId, targetOrInput, opts) {
    var o = opts || {};
    var platform = o.platform || 'android';
    var links = buildNaviLinks(appId, targetOrInput, o);
    if (!links.ok) return links;

    var steps = [];
    var appStep = { type: 'app', url: links.schemeUrl, label: links.appName + ' 앱으로 열기' };
    var webStep = links.webUrl ? { type: 'web', url: links.webUrl, label: '웹 지도로 열기' } : null;
    var storeUrl = platform === 'android' ? links.marketUrl : links.storeUrl;
    var storeStep = {
      type: 'store',
      url: storeUrl,
      label: platform === 'ios' ? 'App Store에서 설치' : 'Play 스토어에서 설치'
    };

    if (platform === 'web') {
      if (webStep) steps.push(webStep);
      steps.push(storeStep);
      return { ok: true, appId: appId, links: links, steps: steps, initial: steps[0] };
    }
    if (o.appInstalled === true) {
      steps.push(appStep);
    } else if (o.appInstalled === false) {
      if (webStep) steps.push(webStep);
      steps.push(storeStep);
    } else {
      steps.push(appStep);
      if (webStep) steps.push(webStep);
      steps.push(storeStep);
    }
    return { ok: true, appId: appId, links: links, steps: steps, initial: steps[0] };
  }

  /**
   * 1탭 실행. env.openUrl(url, step) 이 true를 반환하면 성공으로 보고 멈춘다.
   * (Android WebView/네이티브 브리지에서 인텐트 처리 가능 여부를 돌려주도록 연결)
   * openUrl이 없으면 첫 단계를 그대로 반환한다(테스트·미리보기용).
   */
  function launchNavi(appId, targetOrInput, env) {
    var e = env || {};
    var chain = buildFallbackChain(appId, targetOrInput, {
      platform: e.platform,
      appInstalled: e.appInstalled,
      motorcycle: e.motorcycle,
      appName: e.appName,
      start: e.start,
      rpOption: e.rpOption
    });
    if (!chain.ok) return chain;
    if (typeof e.openUrl !== 'function') {
      return { ok: true, opened: [], finalType: chain.steps[0].type, steps: chain.steps, links: chain.links };
    }
    var tried = [];
    for (var i = 0; i < chain.steps.length; i += 1) {
      var step = chain.steps[i];
      var accepted;
      try {
        accepted = e.openUrl(step.url, step);
      } catch (err) {
        accepted = false;
      }
      if (accepted === undefined) accepted = true;
      tried.push({ type: step.type, url: step.url, accepted: !!accepted });
      if (accepted) {
        return { ok: true, opened: tried, finalType: step.type, steps: chain.steps, links: chain.links };
      }
    }
    return { ok: false, code: 'no_fallback_succeeded', opened: tried, steps: chain.steps, links: chain.links };
  }

  /**
   * 경유지가 앱 한도(카카오 3 · 티맵 2 · 네이버 5)를 넘으면 구간을 나눈다.
   * 각 구간은 경유지 ≤ 한도 + 도착지 1곳.
   */
  function planNaviLegs(appId, targetOrInput, opts) {
    var app = NAVI_APPS[appId];
    if (!app) return { ok: false, code: 'unknown_app', allowed: NAVI_APP_ORDER.slice() };
    var norm = normalizeTargetArg(targetOrInput);
    if (!norm.ok) return norm;
    var t = norm.target;
    var o = opts || {};
    var cap = app.maxWaypoints;
    var stops = t.waypoints.map(function (w) { return { name: w.name, lat: w.lat, lng: w.lng }; });
    stops.push({ name: naviName(t), lat: t.lat, lng: t.lng, isDestination: true });

    var legs = [];
    var idx = 0;
    var legNo = 1;
    while (idx < stops.length) {
      var remaining = stops.length - idx;
      var legVias;
      var legDest;
      if (remaining <= cap + 1) {
        legDest = stops[stops.length - 1];
        legVias = stops.slice(idx, stops.length - 1);
      } else {
        legDest = stops[idx + cap];
        legVias = stops.slice(idx, idx + cap);
      }
      var legTargetRes = buildNaviTarget({
        type: t.type, id: t.id, name: legDest.name, destinationName: legDest.name,
        address: legDest.address || (legDest.isDestination ? t.address : null),
        lat: legDest.lat, lng: legDest.lng,
        waypoints: legVias.map(function (v) { return { name: v.name, lat: v.lat, lng: v.lng }; }),
        partnerKind: t.partnerKind, source: t.source, sourceCategory: t.sourceCategory
      });
      var links = buildNaviLinks(appId, legTargetRes.target, o);
      legs.push({
        leg: legNo,
        fromLabel: legNo === 1 ? '현재 위치' : '직전 도착지',
        destination: { name: legDest.name, lat: legDest.lat, lng: legDest.lng },
        waypoints: legVias.map(function (v) { return { name: v.name, lat: v.lat, lng: v.lng }; }),
        links: links,
        schemeUrl: links.schemeUrl
      });
      idx += legVias.length + 1;
      legNo += 1;
    }
    return {
      ok: true,
      appId: appId,
      appName: app.name,
      waypointLimit: cap,
      waypointsTotal: t.waypoints.length,
      legCount: legs.length,
      direct: legs.length === 1,
      legs: legs
    };
  }

  /* =====================================================================
   * 4. 메인 [길찾기] 허브 · 내비 선택 시트 모델 · 매니페스트 스니펫
   * ===================================================================== */
  function getNaviHubSections() {
    return [
      { type: 'shop', label: '상점', subtitle: '매장 · 상점으로 길찾기' },
      {
        type: 'partner', label: '제휴업체', subtitle: '정비소 · 타이어 · 리스/렌탈',
        kinds: ['repair', 'tire', 'lease_rental', 'other'].map(function (k) {
          return { id: k, label: PARTNER_KINDS[k] };
        })
      },
      { type: 'cafe', label: '카페 74곳', subtitle: '전국 라이더 투어 명소' },
      { type: 'toilet', label: '화장실', subtitle: '가까운 개방 화장실' },
      { type: 'tour_course', label: '투어 코스', subtitle: '경유지 최대 8곳' }
    ];
  }

  /** 메인 화면 [길찾기] 허브 버튼 모델 */
  function getNaviHubModel() {
    return {
      id: 'main_navi_hub',
      label: '길찾기',
      ariaLabel: '길찾기 — 내비게이션 앱 선택',
      minHeightPx: NAVI_POLICY.minButtonPx,
      placement: 'main_map',
      sections: getNaviHubSections(),
      sheetSpec: NAVI_SELECT_SHEET_SPEC
    };
  }

  /** 앱 선택 시트 모델 (버튼 48px+ · 상단 가운데 불투명 닫기 바 · Android 뒤로가기 닫기) */
  function getNaviSelectSheetModel(targetOrInput, opts) {
    var norm = normalizeTargetArg(targetOrInput);
    if (!norm.ok) return norm;
    var t = norm.target;
    var o = opts || {};
    var buttons = NAVI_APP_ORDER.map(function (appId) {
      var app = NAVI_APPS[appId];
      var links = buildNaviLinks(appId, t, o);
      var plan = planNaviLegs(appId, t, o);
      return {
        appId: appId,
        label: app.name,
        minHeightPx: NAVI_POLICY.minButtonPx,
        schemeUrl: links.schemeUrl,
        webUrl: links.webUrl,
        storeUrl: links.storeUrl,
        marketUrl: links.marketUrl,
        waypointsIncluded: links.waypointsIncluded,
        waypointsDropped: links.waypointsDropped,
        legCount: plan.ok ? plan.legCount : 1,
        officialScheme: app.officialScheme,
        badge: app.officialScheme ? '공식 스킴' : '레거시 스킴 · 실패 시 웹/스토어',
        note: app.officialNote
      };
    });
    return {
      ok: true,
      title: '길찾기',
      target: {
        id: t.id,
        name: t.name,
        destinationName: naviName(t),
        type: t.type,
        typeLabel: t.typeLabel,
        partnerKind: t.partnerKind,
        partnerKindLabel: t.partnerKindLabel,
        lat: t.lat,
        lng: t.lng,
        waypointCount: t.waypoints.length,
        waypointsDropped: t.waypointsDropped
      },
      header: {
        closeButtonPosition: 'top-center',
        opaque: true,
        sticky: true,
        closeButtonPx: 48,
        androidBackCloses: true
      },
      minButtonPx: NAVI_POLICY.minButtonPx,
      buttons: buttons,
      waypointNotice: t.waypoints.length
        ? '경유지 ' + t.waypoints.length + '곳 — 앱마다 한 번에 담을 수 있는 수가 달라 구간을 나눠 안내해요'
        : null,
      motorcycleNote: NAVI_SELECT_SHEET_SPEC.motorcycleNote,
      footerNote: NAVI_SELECT_SHEET_SPEC.fallbackNote,
      sheetSpec: NAVI_SELECT_SHEET_SPEC
    };
  }

  var MANIFEST_QUERIES_SNIPPET = [
    '<!-- Android 11+ 패키지 가시성: 내비 앱 설치 확인 + 스킴 열기 -->',
    '<queries>',
    '  <!-- 카카오내비 -->',
    '  <package android:name="com.locnall.KimGiSa" />',
    '  <intent>',
    '    <action android:name="android.intent.action.VIEW" />',
    '    <data android:scheme="kakaonavi" />',
    '  </intent>',
    '  <!-- 티맵 -->',
    '  <package android:name="com.skt.tmap.ku" />',
    '  <intent>',
    '    <action android:name="android.intent.action.VIEW" />',
    '    <data android:scheme="tmap" />',
    '  </intent>',
    '  <!-- 네이버지도 -->',
    '  <package android:name="com.nhn.android.nmap" />',
    '  <intent>',
    '    <action android:name="android.intent.action.VIEW" />',
    '    <data android:scheme="nmap" />',
    '  </intent>',
    '</queries>'
  ].join('\n');

  function getManifestQueriesSnippet() {
    return MANIFEST_QUERIES_SNIPPET;
  }

  function getNaviAppList() {
    return NAVI_APP_ORDER.map(function (id) {
      var a = NAVI_APPS[id];
      return {
        id: a.id, name: a.name, order: a.order, scheme: a.scheme, packageId: a.packageId,
        maxWaypoints: a.maxWaypoints, supportsMotorcycleParam: a.supportsMotorcycleParam,
        officialScheme: a.officialScheme, schemeStatus: a.schemeStatus
      };
    });
  }

  /* =====================================================================
   * Export
   * ===================================================================== */
  return {
    VERSION: VERSION,
    DEFAULT_APP_NAME: DEFAULT_APP_NAME,
    MAX_WAYPOINTS: MAX_WAYPOINTS,
    NAVI_POLICY: NAVI_POLICY,
    KOREA_BOUNDS: KOREA_BOUNDS,
    NAVI_APPS: NAVI_APPS,
    NAVI_APP_ORDER: NAVI_APP_ORDER,
    NAVI_TARGET_TYPES: NAVI_TARGET_TYPES,
    PARTNER_KINDS: PARTNER_KINDS,
    NAVI_SELECT_SHEET_SPEC: NAVI_SELECT_SHEET_SPEC,

    buildNaviTarget: buildNaviTarget,
    buildNaviTargetFromSpot: buildNaviTargetFromSpot,
    buildNaviTargetFromShop: buildNaviTargetFromShop,
    buildNaviTargetFromPartner: buildNaviTargetFromPartner,
    buildNaviTargetFromToilet: buildNaviTargetFromToilet,
    buildNaviTargetFromTourCourse: buildNaviTargetFromTourCourse,

    buildNaviLinks: buildNaviLinks,
    buildFallbackChain: buildFallbackChain,
    launchNavi: launchNavi,
    planNaviLegs: planNaviLegs,

    getNaviHubModel: getNaviHubModel,
    getNaviHubSections: getNaviHubSections,
    getNaviSelectSheetModel: getNaviSelectSheetModel,
    getNaviAppList: getNaviAppList,
    getManifestQueriesSnippet: getManifestQueriesSnippet
  };
});
