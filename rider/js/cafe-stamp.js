/*!
 * MAXIMUM RIDER — 전국 라이더 투어 명소 74곳 GPS 스탬프 판정 · 카페레이서 6단계 칭호·배지
 * 위치: scratch/tour_mode_prep/ 전용 설계 모듈 (앱·서버·배포 미반영)
 *
 * 기준 데이터: scratch/rider_cafe_prep/rider_cafes_seed.json (74곳 · 2026-12-25 검증)
 * 규칙 요약
 *  - 인정 반경: 라이더 카페·투어 맛집 150m / 명소 300m (장소별 stamp_radius_m 우선)
 *  - 정차 확인: 속도 < 15km/h 가 연속 10초 이상 유지
 *  - 위치 정확도: 30m 이하만 인정, 30~50m는 "정확도 부족 — 3초 뒤 재측정", 50m 초과 불인정
 *  - 1곳당 KST 하루 1회, 하루 최대 8곳
 *  - 연속 스탬프: 직전 스탬프와 20분 이상 · 3km 이상 떨어진 다른 장소 (같은 장소는 다음 날 재스탬프 가능)
 *  - 기기 시각과 서버 시각 차 60초 초과 거부, 직전 스탬프 대비 250km/h 초과 순간이동 차단
 *  - 모의 위치(mock location) 차단
 *  - 칭호·배지 6단계는 성취 전용 → 0 RPM (현금 출혈 0원)
 *  - 이 모듈은 외부 요청을 만들지 않는다. 서버 재검증은 별도 Worker(미구현)에서 같은 규칙으로 수행한다.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module && module.exports) {
    module.exports = factory();
  } else if (root) {
    root.TourCafeStamp = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';

  /* =====================================================================
   * 1. 규칙 상수
   * ===================================================================== */
  var STAMP_RULES = Object.freeze({
    cafeFoodRadiusM: 150,
    scenicRadiusM: 300,
    stopSpeedUnderKmh: 15,
    stopHoldMs: 10000,             // <15km/h 연속 10초
    stopSampleMaxGapMs: 5000,      // 측정이 5초 넘게 끊기면 '연속' 아님
    accuracyGoodM: 30,             // 이하만 인정
    accuracyMaxM: 50,              // 초과 불인정
    retryAfterMs: 3000,            // 30~50m: 3초 뒤 재측정
    maxPerSpotPerDay: 1,
    dailyMax: 8,
    minGapMs: 20 * 60 * 1000,      // 직전 스탬프와 최소 20분
    minGapMeters: 3000,            // 최소 3km 떨어진 다른 장소
    clockSkewMaxMs: 60000,         // 기기 시각·서버 시각 ±60초
    teleportKmh: 250,              // 직전 스탬프 대비 이동 속도 250km/h 초과 차단
    offlineResendMaxMs: 15 * 60 * 1000,
    kstOffsetMs: 9 * 60 * 60 * 1000,
    rateLimitPerMin: 10,           // 서버 rate limit(참고값)
    rateLimitPerDay: 30,
    cpRewardAllowed: false,        // 스탬프는 RPM 보상 없음
    couponFundedByPartner: true    // 제휴 쿠폰 비용은 제휴사 부담(회사 출혈 0원)
  });

  var CATEGORY_LABEL = Object.freeze({
    rider_cafe: '라이더 카페',
    tour_food: '투어 맛집',
    scenic_spot: '투어 명소'
  });

  var ALL_REGIONS = Object.freeze(['서울', '경기', '인천', '강원', '충청', '경상', '전라', '제주']);
  // 7개 핵심 권역 = 인천(1곳)을 뺀 나머지. 8개 권역 전부는 인천 포함.
  var CORE_REGIONS = Object.freeze(['서울', '경기', '강원', '충청', '경상', '전라', '제주']);
  var YANGPYEONG_CITIES = Object.freeze(['양평군', '가평군', '남양주시']);
  // 대표 성지(7곳 중 5곳 이상)
  var HOLY_SITE_IDS = Object.freeze([
    'ss_yangmanjang', 'rc_rsg_seongsu', 'rc_dammanjang_damyang',
    'rc_chinbongsanjang_jeju', 'ss_jeongnyeongchi', 'ss_1100_road', 'ss_516_road'
  ]);

  var TITLE_STAGES = Object.freeze([
    Object.freeze({
      stage: 1, key: 'rookie', title: '카페 입문자', badgeId: 'bdg_cafe_rookie', rewardRpm: 0,
      rule: 'first_rider_cafe', shape: '작은 컵 + 골드 링 1겹'
    }),
    Object.freeze({
      stage: 2, key: 'yangpyeong_tourer', title: '양평 투어러', badgeId: 'bdg_yangpyeong_tourer', rewardRpm: 0,
      rule: 'yangpyeong_cafe_3', shape: '수면 위 안개·산 두 겹, 라임 골드'
    }),
    Object.freeze({
      stage: 3, key: 'dawn_coffee_hunter', title: '새벽 커피헌터', badgeId: 'bdg_dawn_coffee_hunter', rewardRpm: 0,
      rule: 'dawn_cafe_3', shape: '초승달 + 김이 오르는 컵, 실버'
    }),
    Object.freeze({
      stage: 4, key: 'national_cafe_racer', title: '전국 카페레이서', badgeId: 'bdg_national_cafe_racer', rewardRpm: 0,
      rule: 'cafe12_food3_region4', shape: '헬멧 사이드 프로필 + 육각 골드'
    }),
    Object.freeze({
      stage: 5, key: 'holy_site_pilgrim', title: '성지 순례자', badgeId: 'bdg_holy_site_pilgrim', rewardRpm: 0,
      rule: 'core7_holy5', shape: '성지 표식(능선 3개) + 별 1개, 골드'
    }),
    Object.freeze({
      stage: 6, key: 'legend_road_captain', title: '전설의 로드캡틴', badgeId: 'bdg_legend_road_captain', rewardRpm: 0,
      rule: 'stamp30_scenic10_food5_region8', shape: '왕관 + 깃발 + 커피 컵, 블랙 배경 + 골드 외곽 2겹'
    })
  ]);

  var TITLE_BY_KEY = {};
  TITLE_STAGES.forEach(function (t) { TITLE_BY_KEY[t.key] = t; });

  /* =====================================================================
   * 2. 공통 유틸
   * ===================================================================== */
  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function round(v, digits) {
    var p = Math.pow(10, digits);
    return Math.round(v * p) / p;
  }

  function toMs(t) {
    if (isNum(t)) return t;
    if (typeof t === 'string' && t) {
      var parsed = Date.parse(t);
      return isNaN(parsed) ? NaN : parsed;
    }
    if (t instanceof Date) return t.getTime();
    return NaN;
  }

  /** WGS84 두 점 사이 거리(m) — haversine. */
  function haversineMeters(lat1, lng1, lat2, lng2) {
    var R = 6371008.8;
    var toRad = Math.PI / 180;
    var p1 = lat1 * toRad;
    var p2 = lat2 * toRad;
    var dp = (lat2 - lat1) * toRad;
    var dl = (lng2 - lng1) * toRad;
    var h = Math.sin(dp / 2) * Math.sin(dp / 2) +
      Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  /** KST 날짜 키 YYYY-MM-DD */
  function kstDateString(ts) {
    var ms = toMs(ts);
    if (!isNum(ms)) return null;
    return new Date(ms + STAMP_RULES.kstOffsetMs).toISOString().slice(0, 10);
  }

  /** KST 시(hour 0~23) */
  function kstHour(ts) {
    var ms = toMs(ts);
    if (!isNum(ms)) return null;
    return new Date(ms + STAMP_RULES.kstOffsetMs).getUTCHours();
  }

  function isDawnHour(ts) {
    var h = kstHour(ts);
    return h != null && (h >= 23 || h <= 4); // 23:00 ~ 04:59
  }

  function spotRadius(spot) {
    if (spot && isNum(spot.stamp_radius_m) && spot.stamp_radius_m > 0) return spot.stamp_radius_m;
    if (spot && spot.category === 'scenic_spot') return STAMP_RULES.scenicRadiusM;
    return STAMP_RULES.cafeFoodRadiusM;
  }

  function spotTags(spot) {
    return spot && Array.isArray(spot.tags) ? spot.tags : [];
  }

  function isNightTagged(spot) {
    var tags = spotTags(spot);
    return tags.indexOf('심야') !== -1 || tags.indexOf('24시간') !== -1;
  }

  /* =====================================================================
   * 3. 정차(속도 <15km/h · 10초) 판정
   * ===================================================================== */
  function createStopTracker() {
    return { stopSince: null, lastT: null, lastSpeed: null, heldMs: 0, stopped: false };
  }

  /**
   * 속도 샘플을 하나 넣고 연속 정차 시간을 갱신한다.
   * @param {{stopSince:number|null,lastT:number|null,heldMs:number,stopped:boolean}} tracker
   * @param {{t?:number|string, measuredAt?:number|string, speedKmh:number}} sample
   */
  function pushStopSample(tracker, sample) {
    if (!tracker || !sample) return { heldMs: 0, stopped: false, stopSince: null };
    var t = toMs(sample.t != null ? sample.t : sample.measuredAt);
    var sp = Number(sample.speedKmh);
    if (!isNum(t) || !isNum(sp)) {
      tracker.stopSince = null;
      tracker.heldMs = 0;
      tracker.stopped = false;
      return { heldMs: 0, stopped: false, stopSince: null };
    }
    if (tracker.lastT != null && t - tracker.lastT > STAMP_RULES.stopSampleMaxGapMs) {
      tracker.stopSince = null; // 측정이 끊기면 연속 아님
    }
    if (sp < STAMP_RULES.stopSpeedUnderKmh) {
      if (tracker.stopSince == null) tracker.stopSince = t;
      var held = t - tracker.stopSince;
      tracker.heldMs = held > 0 ? held : 0;
    } else {
      tracker.stopSince = null;
      tracker.heldMs = 0;
    }
    tracker.lastT = t;
    tracker.lastSpeed = sp;
    tracker.stopped = tracker.heldMs >= STAMP_RULES.stopHoldMs;
    return { heldMs: tracker.heldMs, stopped: tracker.stopped, stopSince: tracker.stopSince };
  }

  /** 샘플 배열(시간 오름차순)에서 연속 정차 시간을 계산. */
  function stopHoldFromSamples(samples) {
    var tracker = createStopTracker();
    var list = Array.isArray(samples) ? samples : [];
    for (var i = 0; i < list.length; i += 1) pushStopSample(tracker, list[i]);
    return { heldMs: tracker.heldMs, stopped: tracker.stopped, stopSince: tracker.stopSince };
  }

  /* =====================================================================
   * 4. 스탬프 상태
   * ===================================================================== */
  function createStampState() {
    return { version: 1, nextId: 1, stamps: [], dailyCounts: {} };
  }

  function dayCount(state, day) {
    if (!state) return 0;
    if (state.dailyCounts && isNum(state.dailyCounts[day])) return state.dailyCounts[day];
    var n = 0;
    (state.stamps || []).forEach(function (s) { if (s.day === day) n += 1; });
    return n;
  }

  function hasStampedSpotOnDay(state, spotId, day) {
    var stamps = state && Array.isArray(state.stamps) ? state.stamps : [];
    for (var i = 0; i < stamps.length; i += 1) {
      if (stamps[i].spotId === spotId && stamps[i].day === day) return true;
    }
    return false;
  }

  function lastStampOf(state) {
    var stamps = state && Array.isArray(state.stamps) ? state.stamps : [];
    return stamps.length ? stamps[stamps.length - 1] : null;
  }

  function resolveSpot(spotOrId, spotIndex) {
    if (spotOrId && typeof spotOrId === 'object' && spotOrId.id) return spotOrId;
    if (typeof spotOrId === 'string' && spotIndex && spotIndex[spotOrId]) return spotIndex[spotOrId];
    return null;
  }

  /* =====================================================================
   * 5. 스탬프 판정
   * ===================================================================== */
  function fail(code, reason, extra) {
    var out = { ok: false, code: code, reason: reason };
    if (extra) Object.keys(extra).forEach(function (k) { out[k] = extra[k]; });
    return out;
  }

  /**
   * 스탬프 가능 여부 판정 (부수효과 없음).
   * @param {object|string} spotOrId 시드 장소 또는 id
   * @param {{lat:number,lng:number,speedKmh:number,accuracyM:number,measuredAt:number|string,isMock?:boolean}} reading
   * @param {object} state createStampState()
   * @param {{now?:number|string, stopHeldMs?:number, spotIndex?:object}} [opts]
   *        now: 서버 시각(없으면 measuredAt). stopHeldMs: 연속 정차 시간(ms).
   */
  function evaluateStamp(spotOrId, reading, state, opts) {
    var o = opts || {};
    var spotIndex = o.spotIndex || null;
    var spot = resolveSpot(spotOrId, spotIndex);
    if (!spot) return fail('invalid_spot', '알 수 없는 장소예요');

    var r = reading || {};
    var lat = Number(r.lat);
    var lng = Number(r.lng);
    var speed = Number(r.speedKmh);
    var acc = r.accuracyM == null ? NaN : Number(r.accuracyM);
    var measuredAt = toMs(r.measuredAt != null ? r.measuredAt : r.t);
    var now = o.now != null ? toMs(o.now) : measuredAt;

    if (!isNum(lat) || !isNum(lng) || !isNum(measuredAt) || !isNum(now)) {
      return fail('invalid_reading', '위치 측정값이 올바르지 않아요');
    }
    if (r.isMock === true) {
      return fail('mock_location', '모의 위치(가짜 GPS)로는 스탬프를 찍을 수 없어요');
    }
    if (Math.abs(measuredAt - now) > STAMP_RULES.clockSkewMaxMs) {
      return fail('clock_skew', '기기 시각이 서버와 60초 넘게 달라요 — 시각을 맞춰 주세요', {
        skewMs: measuredAt - now
      });
    }
    if (isNum(acc) && acc > STAMP_RULES.accuracyMaxM) {
      return fail('accuracy_too_poor', '위치 정확도 50m 초과 — 스탬프 불인정', { accuracyM: acc });
    }
    if (isNum(acc) && acc > STAMP_RULES.accuracyGoodM) {
      return fail('accuracy_retry', '정확도 부족 — 3초 뒤 재측정', {
        accuracyM: acc, retryAfterMs: STAMP_RULES.retryAfterMs
      });
    }

    var radiusM = spotRadius(spot);
    var distanceM = haversineMeters(lat, lng, spot.lat, spot.lng);
    if (distanceM > radiusM) {
      return fail('out_of_radius', '스탬프 반경 밖이에요 — ' + Math.round(distanceM - radiusM) + 'm 더 가까이', {
        distanceM: round(distanceM, 1), radiusM: radiusM
      });
    }

    if (!isNum(speed)) return fail('invalid_reading', '속도 측정값이 없어요');
    if (speed >= STAMP_RULES.stopSpeedUnderKmh) {
      return fail('moving', '정차해야 스탬프를 찍을 수 있어요 (15km/h 미만에서 10초)', {
        speedKmh: speed, distanceM: round(distanceM, 1), radiusM: radiusM
      });
    }

    var heldMs = isNum(o.stopHeldMs) ? o.stopHeldMs : 0;
    if (heldMs < STAMP_RULES.stopHoldMs) {
      return fail('not_stopped', '10초 정차 확인 중 — ' + Math.ceil((STAMP_RULES.stopHoldMs - heldMs) / 1000) + '초 더 머물러 주세요', {
        heldMs: heldMs, neededMs: STAMP_RULES.stopHoldMs, distanceM: round(distanceM, 1), radiusM: radiusM
      });
    }

    var day = kstDateString(measuredAt);

    if (hasStampedSpotOnDay(state, spot.id, day)) {
      return fail('already_stamped', '오늘 이미 이 장소에 스탬프를 찍었어요 (1곳당 하루 1회)', {
        day: day, spotId: spot.id, distanceM: round(distanceM, 1), radiusM: radiusM
      });
    }

    if (dayCount(state, day) >= STAMP_RULES.dailyMax) {
      return fail('daily_cap', '오늘 스탬프 한도(8곳)를 다 채웠어요 — 내일 00:00 이후 다시 찍어 주세요', {
        day: day, dailyMax: STAMP_RULES.dailyMax, distanceM: round(distanceM, 1), radiusM: radiusM
      });
    }

    var last = lastStampOf(state);
    if (last && last.spotId !== spot.id) {
      var lastSpot = resolveSpot(last.spotId, spotIndex);
      var elapsed = measuredAt - last.at;
      if (elapsed < 0) {
        return fail('invalid_time', '직전 스탬프보다 이른 시각이에요');
      }
      if (lastSpot) {
        var jumped = haversineMeters(lastSpot.lat, lastSpot.lng, lat, lng);
        var impliedKmh = elapsed > 0 ? (jumped / 1000) / (elapsed / 3600000) : Infinity;
        if (impliedKmh > STAMP_RULES.teleportKmh) {
          return fail('teleport_suspected', '직전 스탬프에서 너무 빠르게 이동했어요 — 순간이동 의심', {
            impliedKmh: round(impliedKmh, 1), elapsedMs: elapsed
          });
        }
        if (elapsed < STAMP_RULES.minGapMs) {
          return fail('too_soon', '직전 스탬프와 20분 이상 떨어져야 해요 — ' +
            Math.ceil((STAMP_RULES.minGapMs - elapsed) / 60000) + '분 남음', {
            elapsedMs: elapsed, remainMs: STAMP_RULES.minGapMs - elapsed
          });
        }
        var spotGapM = haversineMeters(lastSpot.lat, lastSpot.lng, spot.lat, spot.lng);
        if (spotGapM < STAMP_RULES.minGapMeters) {
          return fail('too_close', '직전 스탬프 장소와 3km 이상 떨어진 다른 곳이어야 해요', {
            gapM: round(spotGapM, 1), minGapMeters: STAMP_RULES.minGapMeters
          });
        }
      }
    }

    return {
      ok: true,
      code: 'ok',
      spotId: spot.id,
      day: day,
      distanceM: round(distanceM, 1),
      radiusM: radiusM,
      heldMs: heldMs,
      accuracyM: isNum(acc) ? acc : null
    };
  }

  /* =====================================================================
   * 6. 스탬프 확정 + 칭호·배지 판정
   * ===================================================================== */
  function stageProgress(stageKey, ctx) {
    // ctx: {unique, cafe, food, scenic, regions Set, yangpyeong Set, dawn Set, holy Set}
    function item(label, current, target) {
      return { label: label, current: Math.min(current, target), target: target, done: current >= target };
    }
    if (stageKey === 'rookie') {
      return [item('라이더 카페 첫 스탬프', ctx.cafe.size, 1)];
    }
    if (stageKey === 'yangpyeong_tourer') {
      return [item('경기 동부(양평·가평·남양주) 카페', ctx.yangpyeong.size, 3)];
    }
    if (stageKey === 'dawn_coffee_hunter') {
      return [item('심야(23:00~04:59) 카페 스탬프', ctx.dawn.size, 3)];
    }
    if (stageKey === 'national_cafe_racer') {
      return [
        item('라이더 카페', ctx.cafe.size, 12),
        item('투어 맛집', ctx.food.size, 3),
        item('서로 다른 권역', ctx.regions.size, 4)
      ];
    }
    if (stageKey === 'holy_site_pilgrim') {
      return [
        item('7개 핵심 권역', ctx.coreRegions, 7),
        item('대표 성지', ctx.holy.size, 5)
      ];
    }
    if (stageKey === 'legend_road_captain') {
      return [
        item('스탬프 총합(서로 다른 장소)', ctx.unique.size, 30),
        item('투어 명소', ctx.scenic.size, 10),
        item('투어 맛집', ctx.food.size, 5),
        item('8개 권역 전부', ctx.allRegions, 8)
      ];
    }
    return [];
  }

  /**
   * 스탬프 배열에서 6단계 칭호·배지 해금 상태를 계산한다.
   * @param {Array<{spotId:string, at:number}>} stamps
   * @param {object} spotIndex id → 시드 장소
   */
  function evaluateTitles(stamps, spotIndex) {
    var index = spotIndex || {};
    var list = Array.isArray(stamps) ? stamps : [];

    var unique = {};       // spotId → 첫 스탬프
    var cafe = {};
    var food = {};
    var scenic = {};
    var regions = {};
    var yangpyeong = {};
    var dawn = {};
    var holy = {};

    list.forEach(function (st) {
      if (!st || typeof st.spotId !== 'string') return;
      var spot = index[st.spotId];
      if (!spot) return;
      if (!unique[st.spotId]) unique[st.spotId] = st;

      if (spot.category === 'rider_cafe') {
        cafe[st.spotId] = true;
        if (YANGPYEONG_CITIES.indexOf(spot.city) !== -1) yangpyeong[st.spotId] = true;
        if (isNightTagged(spot) && isDawnHour(st.at)) dawn[st.spotId] = true;
      } else if (spot.category === 'tour_food') {
        food[st.spotId] = true;
      } else if (spot.category === 'scenic_spot') {
        scenic[st.spotId] = true;
      }
      if (typeof spot.region === 'string' && spot.region) regions[spot.region] = true;
      if (HOLY_SITE_IDS.indexOf(st.spotId) !== -1) holy[st.spotId] = true;
    });

    function countSet(obj) { return Object.keys(obj).length; }
    var regionList = Object.keys(regions);
    var coreRegions = CORE_REGIONS.filter(function (r) { return regions[r]; }).length;
    var allRegions = ALL_REGIONS.filter(function (r) { return regions[r]; }).length;

    var ctx = {
      unique: { size: countSet(unique) },
      cafe: { size: countSet(cafe) },
      food: { size: countSet(food) },
      scenic: { size: countSet(scenic) },
      regions: { size: regionList.length },
      yangpyeong: { size: countSet(yangpyeong) },
      dawn: { size: countSet(dawn) },
      holy: { size: countSet(holy) },
      coreRegions: coreRegions,
      allRegions: allRegions
    };

    var stageResults = TITLE_STAGES.map(function (def) {
      var progress = stageProgress(def.key, ctx);
      var unlocked = progress.length > 0 && progress.every(function (p) { return p.done; });
      return {
        stage: def.stage,
        key: def.key,
        title: def.title,
        badgeId: def.badgeId,
        rewardRpm: 0,
        unlocked: unlocked,
        progress: progress
      };
    });

    var unlockedStages = stageResults.filter(function (s) { return s.unlocked; });
    var current = unlockedStages.length ? unlockedStages[unlockedStages.length - 1] : null;
    var next = null;
    for (var i = 0; i < stageResults.length; i += 1) {
      if (!stageResults[i].unlocked) { next = stageResults[i]; break; }
    }

    return {
      stages: stageResults,
      unlocked: unlockedStages.map(function (s) { return s.key; }),
      current: current,
      title: current ? current.title : null,
      badgeId: current ? current.badgeId : null,
      next: next,
      allUnlocked: unlockedStages.length === stageResults.length,
      counts: {
        uniqueSpots: ctx.unique.size,
        riderCafe: ctx.cafe.size,
        tourFood: ctx.food.size,
        scenicSpot: ctx.scenic.size,
        regions: regionList.slice().sort(),
        regionCount: ctx.regions.size,
        coreRegionCount: ctx.coreRegions,
        yangpyeongCafes: ctx.yangpyeong.size,
        dawnCafes: ctx.dawn.size,
        holySites: ctx.holy.size
      }
    };
  }

  /**
   * 판정 + 스탬프 기록을 한 번에. 실패하면 상태를 바꾸지 않는다.
   * @returns {{ok:boolean, code:string, reason?:string, stamp?:object, titles?:object, newBadges?:Array, rewardRpm?:number}}
   */
  function confirmStamp(spotOrId, reading, state, opts) {
    var o = opts || {};
    var spotIndex = o.spotIndex || {};
    var evalRes = evaluateStamp(spotOrId, reading, state, o);
    if (!evalRes.ok) return evalRes;

    var spot = resolveSpot(spotOrId, spotIndex);
    var before = evaluateTitles(state.stamps, spotIndex);
    var measuredAt = toMs(reading.measuredAt != null ? reading.measuredAt : reading.t);
    var stamp = {
      id: 'st_' + state.nextId,
      spotId: spot.id,
      at: measuredAt,
      day: evalRes.day,
      distanceM: Math.round(evalRes.distanceM),   // 좌표 대신 반올림 거리만 저장
      accuracyM: isNum(evalRes.accuracyM) ? round(evalRes.accuracyM, 1) : null
    };
    state.nextId += 1;
    state.stamps.push(stamp);
    if (!state.dailyCounts) state.dailyCounts = {};
    state.dailyCounts[stamp.day] = (state.dailyCounts[stamp.day] || 0) + 1;

    var after = evaluateTitles(state.stamps, spotIndex);
    var beforeKeys = {};
    before.unlocked.forEach(function (k) { beforeKeys[k] = true; });
    var newBadges = after.stages.filter(function (s) { return s.unlocked && !beforeKeys[s.key]; });
    var newTitle = after.current && (!before.current || before.current.key !== after.current.key) ? after.current : null;

    return {
      ok: true,
      code: 'ok',
      stamp: stamp,
      titles: after,
      newTitle: newTitle,
      newBadges: newBadges,
      rewardRpm: 0
    };
  }

  function stampSummary(state, spotIndex) {
    var stamps = state && Array.isArray(state.stamps) ? state.stamps : [];
    var titles = evaluateTitles(stamps, spotIndex || {});
    var today = null;
    if (stamps.length) today = stamps[stamps.length - 1].day;
    return {
      totalStamps: stamps.length,
      uniqueSpots: titles.counts.uniqueSpots,
      byCategory: {
        rider_cafe: titles.counts.riderCafe,
        tour_food: titles.counts.tourFood,
        scenic_spot: titles.counts.scenicSpot
      },
      regionCount: titles.counts.regionCount,
      currentTitle: titles.title,
      currentBadgeId: titles.badgeId,
      nextTitle: titles.next ? titles.next.title : null,
      nextProgress: titles.next ? titles.next.progress : null,
      todayStamps: today ? dayCount(state, today) : 0,
      dailyMax: STAMP_RULES.dailyMax,
      rewardRpm: 0
    };
  }

  /* =====================================================================
   * 7. 시드 요약 · 엔진 팩토리
   * ===================================================================== */
  function summarizeSeed(seed) {
    var spots = Array.isArray(seed) ? seed : (seed && Array.isArray(seed.spots) ? seed.spots : []);
    var byCategory = { rider_cafe: 0, tour_food: 0, scenic_spot: 0 };
    var byRegion = {};
    var radiusMismatch = 0;
    var ids = {};
    var dupIds = 0;
    spots.forEach(function (s) {
      if (!s || typeof s.id !== 'string') return;
      if (ids[s.id]) dupIds += 1;
      ids[s.id] = true;
      if (byCategory[s.category] != null) byCategory[s.category] += 1;
      if (typeof s.region === 'string') byRegion[s.region] = (byRegion[s.region] || 0) + 1;
      var expected = s.category === 'scenic_spot' ? STAMP_RULES.scenicRadiusM : STAMP_RULES.cafeFoodRadiusM;
      if (spotRadius(s) !== expected) radiusMismatch += 1;
    });
    return {
      total: spots.length,
      byCategory: byCategory,
      byRegion: byRegion,
      dupIds: dupIds,
      radiusMismatch: radiusMismatch,
      partnered: spots.filter(function (s) { return s && s.partnered === true; }).length
    };
  }

  /**
   * 시드(JSON 전체 또는 spots 배열)로 묶인 스탬프 엔진을 만든다.
   * @param {object|Array} seed rider_cafes_seed.json 내용 또는 spots 배열
   */
  function createStampEngine(seed) {
    var spots = Array.isArray(seed) ? seed : (seed && Array.isArray(seed.spots) ? seed.spots : []);
    var spotIndex = {};
    spots.forEach(function (s) { if (s && typeof s.id === 'string') spotIndex[s.id] = s; });

    function withIndex(opts) {
      var o = opts || {};
      var merged = {};
      Object.keys(o).forEach(function (k) { merged[k] = o[k]; });
      if (!merged.spotIndex) merged.spotIndex = spotIndex;
      return merged;
    }

    return {
      version: VERSION,
      spots: spots,
      spotIndex: spotIndex,
      spot: function (id) { return spotIndex[id] || null; },
      createState: createStampState,
      createStopTracker: createStopTracker,
      pushStopSample: pushStopSample,
      stopHoldFromSamples: stopHoldFromSamples,
      evaluate: function (spotOrId, reading, state, opts) {
        return evaluateStamp(spotOrId, reading, state, withIndex(opts));
      },
      confirm: function (spotOrId, reading, state, opts) {
        return confirmStamp(spotOrId, reading, state, withIndex(opts));
      },
      titles: function (state) { return evaluateTitles(state.stamps, spotIndex); },
      summary: function (state) { return stampSummary(state, spotIndex); },
      seedSummary: function () { return summarizeSeed(spots); }
    };
  }

  /* =====================================================================
   * Export
   * ===================================================================== */
  return {
    VERSION: VERSION,
    STAMP_RULES: STAMP_RULES,
    CATEGORY_LABEL: CATEGORY_LABEL,
    ALL_REGIONS: ALL_REGIONS,
    CORE_REGIONS: CORE_REGIONS,
    YANGPYEONG_CITIES: YANGPYEONG_CITIES,
    HOLY_SITE_IDS: HOLY_SITE_IDS,
    TITLE_STAGES: TITLE_STAGES,
    TITLE_BY_KEY: TITLE_BY_KEY,

    haversineMeters: haversineMeters,
    kstDateString: kstDateString,
    kstHour: kstHour,
    isDawnHour: isDawnHour,
    spotRadius: spotRadius,
    isNightTagged: isNightTagged,

    createStopTracker: createStopTracker,
    pushStopSample: pushStopSample,
    stopHoldFromSamples: stopHoldFromSamples,

    createStampState: createStampState,
    dayCount: dayCount,
    hasStampedSpotOnDay: hasStampedSpotOnDay,
    evaluateStamp: evaluateStamp,
    evaluateTitles: evaluateTitles,
    confirmStamp: confirmStamp,
    stampSummary: stampSummary,
    summarizeSeed: summarizeSeed,
    createStampEngine: createStampEngine
  };
});
