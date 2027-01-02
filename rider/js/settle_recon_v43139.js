/* v4.3.139 정산 대사(Reconciliation) — 알림·접근성 원장 ↔ 배민 화면 스냅샷 0원 오차 자동 대사
 *
 * 왜 필요한가 (2027-01-02 18:49 실기기 로그):
 *   · 알림/접근성 원장: 완료 화면에서 읽은 '배달료' 로 완료행 3건을 만들었다 — 5,610 × 3 = 16,830원.
 *   · 배민 마이페이지 '오늘' 탭: 완료건수 2건 · 수입 11,990원.
 *   · 기존 코드는 화면 스냅샷이 오면 '표시 숫자'(done=2, total=11,990)만 덮어쓰고
 *     원장 행 3건(16,830원)은 그대로 두었다 → 한 화면에 11,990원(2건, 평균 5,995원/건)과
 *     "장부 건별 합계 3건 · 16,830원 / +5,610×3" 이 공존. 차이 4,840원 · 1건.
 *
 * 이 모듈은 그 차이를 '표시 라벨'로 덮지 않고 원장 행 단위로 판정·보정한다(비파괴 · 재계산 가능).
 *  1) 주문 키(플랫폼|완료일|완료 분|금액) 기반 중복 접기 — 같은 주문이 같은 분에 두 번 들어오면 1건만 남긴다.
 *  2) 취소·재배차 자동 차감 — 같은 분의 완료행에 취소·재배차가 걸리면 그 완료행을 뒤집는다.
 *  3) 화면 스냅샷 대사 — 화면의 완료건수 N·수입 A 를 정답으로 두고,
 *       · N건 부분집합 중 합계가 A 와 정확히 같은 조합이 있으면 그 조합을 '확정', 나머지 행은 '화면 대조 불일치(제외)'.
 *       · 정확 조합이 없으면 N건·A 이하 최대 합계 조합을 '확정'하고, 모자란 금액 A−합계 는
 *         '화면 차액(배달료 외)' 조정행으로 세워 합계를 A 에 정확히 맞춘다(0원 오차).
 *       · 화면이 아직 반영하지 않은 '유예(grace) 안의 새 완료'와 스냅샷 이후 완료행은 제외 판정에서 보호한다.
 *       · 비파괴: 원장 행은 지우거나 금액을 바꾸지 않는다. 판정 결과(제외/차액)만 돌려준다 → 화면이 나중에 커지면 자동 원복.
 *
 * 순수 함수 모듈(브라우저 ES 모듈 + Node 테스트 공용). 전역 S·localStorage 를 만지지 않는다.
 */

export const SettleRecon = (function () {
  "use strict";
  var VERSION = "43139";
  var KST_OFFSET_MS = 9 * 3600 * 1000;
  var MINUTE_MS = 60 * 1000;
  var DEFAULT_GRACE_MS = 2 * MINUTE_MS;   // 완료 직후 화면 반영 지연 보호(2분)

  function toInt(v) { var n = Math.round(Number(v) || 0); return isFinite(n) ? n : 0; }

  /** 플랫폼 정규화 — 앱 표기(배민/배민커넥트/baemin…)를 '배민'·'쿠팡'·기타로. */
  function platformKey(p) {
    var s = String(p == null ? "" : p).toLowerCase();
    if (s.indexOf("배민") >= 0 || s.indexOf("baemin") >= 0 || s.indexOf("woowahan") >= 0) return "배민";
    if (s.indexOf("쿠팡") >= 0 || s.indexOf("coupang") >= 0) return "쿠팡";
    return String(p == null ? "" : p) || "기타";
  }

  /** KST 달력 기준 연·월·일·시·분. */
  function kst(at) {
    var d = new Date(toInt(at) + KST_OFFSET_MS);
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return {
      ymd: d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate()),
      hh: p(d.getUTCHours()), mm: p(d.getUTCMinutes())
    };
  }

  /** 분 단위 키 — 같은 주문(같은 완료 분)을 묶는 최소 단위(개인정보 0: 시각·금액만). */
  function minuteKeyOf(r) {
    var t = kst(r && r.at);
    return platformKey(r && (r.platform || r.app)) + "|" + t.ymd + "|" + t.hh + ":" + t.mm;
  }

  /** 주문 키 — 플랫폼|완료일|완료 시:분|금액. 주문번호를 읽지 않으므로(프라이버시) '완료 분 + 금액'을 시간창 키로 쓴다. */
  function orderKeyOf(r) {
    var price = Math.max(0, toInt(r && r.price));
    return minuteKeyOf(r) + "|" + price;
  }

  function normalizeRows(rows) {
    var out = [];
    for (var i = 0; i < (rows || []).length; i++) {
      var r = rows[i];
      if (!r) continue;
      var st = String(r.stage || "done");
      if (st && st !== "done") continue;                    // 완료행만 대사 대상
      out.push({
        id: String(r.id == null ? ("row" + i) : r.id),
        at: toInt(r.at),
        price: Math.max(0, toInt(r.price)),
        platform: platformKey(r.platform || r.app),
        src: String(r.src || ""),
        orderKey: String(r.orderKey || orderKeyOf(r)),
        minuteKey: minuteKeyOf(r)
      });
    }
    out.sort(function (a, b) { return (a.at - b.at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });  // 결정론: 시각 오름차순 → id
    return out;
  }

  function sumPrice(list) { var s = 0; for (var i = 0; i < list.length; i++) s += list[i].price; return s; }

  /**
   * N건 부분집합 선택(결정론 · 순서 = 입력 순서=시각 빠른 순).
   *  - 정확히 N건 & 합계 == target 이면 그 조합(가장 이른 조합).
   *  - 없으면 N건 & 합계 <= target 중 최대 합계(동률이면 가장 이른 조합).
   *  - 그런 조합조차 없으면(모든 N건 합계 > target) N건 중 최소 합계 조합.
   * @returns {{picked:number[], sum:number, exact:boolean}}
   */
  function pickSubset(list, needCount, targetAmount) {
    var n = list.length;
    if (needCount <= 0) return { picked: [], sum: 0, exact: targetAmount === 0 };
    if (needCount > n) return { picked: [], sum: 0, exact: false, impossible: true };
    // DP: key = count|sum → 선택 인덱스 배열(먼저 도달한 = 더 이른 조합 유지)
    function run(cap) {
      var dp = new Map();
      dp.set("0|0", []);
      for (var i = 0; i < n; i++) {
        var next = new Map(dp);
        dp.forEach(function (sel, k) {
          var parts = k.split("|");
          var c = +parts[0], s = +parts[1];
          if (c + 1 > needCount) return;
          var ns = s + list[i].price;
          if (cap != null && ns > cap) return;
          var nk = (c + 1) + "|" + ns;
          if (!next.has(nk)) next.set(nk, sel.concat([i]));
        });
        dp = next;
      }
      return dp;
    }
    var dp = run(targetAmount);
    if (dp.has(needCount + "|" + targetAmount)) return { picked: dp.get(needCount + "|" + targetAmount), sum: targetAmount, exact: true };
    var best = null;

    function consider(sel) {          // 최대 합계, 동률이면 사전순(이른 인덱스) 우선
      if (!sel) return;
      var s = 0; for (var i = 0; i < sel.length; i++) s += list[sel[i]].price;
      if (!best) { best = { picked: sel, sum: s }; return; }
      if (s > best.sum) { best = { picked: sel, sum: s }; return; }
      if (s === best.sum) {
        for (var j = 0; j < sel.length; j++) {
          if (sel[j] !== best.picked[j]) { if (sel[j] < best.picked[j]) best = { picked: sel, sum: s }; break; }
        }
      }
    }
    dp.forEach(function (sel, k) {
      var c = +k.split("|")[0];
      if (c === needCount) consider(sel);
    });
    if (best) return { picked: best.picked, sum: best.sum, exact: false };
    // 모든 N건 조합이 target 초과 → 최소 합계 조합
    var dp2 = run(null), min = null;
    dp2.forEach(function (sel, k) {
      if (+k.split("|")[0] !== needCount) return;
      var s = 0; for (var i = 0; i < sel.length; i++) s += list[sel[i]].price;
      if (!min || s < min.sum || (s === min.sum && sel[0] < min.picked[0])) min = { picked: sel, sum: s };
    });
    return { picked: min ? min.picked : [], sum: min ? min.sum : 0, exact: false };
  }

  /**
   * 대사 본체.
   * @param {Array} rows      원장 완료행 [{id, at, price, platform|app, stage, src}]
   * @param {Object|null} snap 화면 스냅샷 {count, amount, at, source} (count<0/null 이면 금액만/미적용)
   * @param {Object} [opts]   {cancels:[{at, platform}], graceMs, now}
   * @returns {Object} plan
   */
  function reconcile(rows, snap, opts) {
    opts = opts || {};
    var graceMs = (opts.graceMs == null) ? DEFAULT_GRACE_MS : Math.max(0, toInt(opts.graceMs));
    var list = normalizeRows(rows);
    var before = { count: list.length, amount: sumPrice(list) };
    var excluded = [];
    var reasons = {};

    // ① 취소·재배차 자동 차감 — 같은 분(플랫폼|일|시:분)에 취소·재배차가 있으면 그 완료행은 뒤집힌 것.
    var cancelMinutes = {};
    var cancels = opts.cancels || [];
    for (var ci = 0; ci < cancels.length; ci++) {
      var c = cancels[ci];
      if (!c) continue;
      if (String(c.stage || "cancel") !== "cancel") continue;
      cancelMinutes[platformKey(c.platform || c.app) + "|" + kst(c.at).ymd + "|" + kst(c.at).hh + ":" + kst(c.at).mm] = true;
    }
    var alive = [];
    for (var i = 0; i < list.length; i++) {
      if (cancelMinutes[list[i].minuteKey]) {
        excluded.push({ id: list[i].id, at: list[i].at, price: list[i].price, reason: "reversed_by_cancel", label: "취소·재배차로 뒤집힘 — 합계에서 제외" });
      } else alive.push(list[i]);
    }

    // ② 같은 주문 키 중복 접기 — 같은 플랫폼·같은 완료 분·같은 금액이 두 번 이상이면 가장 이른 1건만.
    var byKey = {};
    var dedup = [];
    for (var j = 0; j < alive.length; j++) {
      var r = alive[j];
      if (r.price > 0 && byKey[r.orderKey]) {
        excluded.push({ id: r.id, at: r.at, price: r.price, reason: "dup_orderkey", label: "같은 주문(" + r.orderKey + ") 중복 — 1건만 반영" });
        continue;
      }
      if (r.price > 0) byKey[r.orderKey] = r.id;
      dedup.push(r);
    }

    var snapCount = snap && snap.count != null ? Math.round(Number(snap.count)) : -1;
    var snapAmount = snap && snap.amount != null ? Math.round(Number(snap.amount)) : -1;
    var snapAt = snap ? toInt(snap.at) : 0;
    var hasSnap = (snapCount >= 0 && snapAmount >= 0 && (snapCount > 0 || snapAmount > 0));

    var plan = {
      version: VERSION, applied: false, reason: "",
      snapshot: hasSnap ? { count: snapCount, amount: snapAmount, at: snapAt, source: String((snap && snap.source) || "") } : null,
      before: before,
      active: dedup.map(function (x) { return { id: x.id, at: x.at, price: x.price, matched: true }; }),
      excluded: excluded,
      adjustment: null,
      count: dedup.length, activeCount: dedup.length, missingCount: 0,
      total: sumPrice(dedup), ledgerKeptSum: sumPrice(dedup), diff: 0, unchanged: false
    };

    if (!hasSnap) {
      plan.reason = "no_snapshot";
      plan.unchanged = excluded.length === 0;
      return plan;
    }

    // 스냅샷보다 늦게 끝난 완료행이 있으면 화면이 아직 모르는 건 — 대사 보류(원장 그대로).
    var latest = dedup.length ? dedup[dedup.length - 1].at : 0;
    if (snapAt > 0 && latest > snapAt) {
      plan.reason = "snapshot_older_than_ledger";
      return plan;
    }

    // 유예(grace) 안의 새 완료는 제외 후보에서 보호 — 화면 반영 지연으로 잘못 빼지 않는다.
    var locked = [], eligible = [];
    for (var k = 0; k < dedup.length; k++) {
      var row = dedup[k];
      if (snapAt > 0 && (snapAt - row.at) <= graceMs) locked.push(row); else eligible.push(row);
    }
    var lockedSum = sumPrice(locked);
    var needCount = Math.max(0, snapCount - locked.length);
    var needAmount = snapAmount - lockedSum;
    var sel = pickSubset(eligible, Math.min(needCount, eligible.length), needAmount);
    // 화면이 장부보다 많은 건수(needCount > eligible.length)면 남는 건수는 누락(missingCount)으로 표시.
    var missing = Math.max(0, needCount - (sel.picked ? sel.picked.length : 0));

    var pickedSet = {};
    for (var s = 0; s < sel.picked.length; s++) pickedSet[sel.picked[s]] = true;

    var active = [];
    for (var m = 0; m < locked.length; m++) active.push({ id: locked[m].id, at: locked[m].at, price: locked[m].price, matched: true, locked: true });
    for (var e = 0; e < eligible.length; e++) {
      if (pickedSet[e]) active.push({ id: eligible[e].id, at: eligible[e].at, price: eligible[e].price, matched: true });
      else excluded.push({
        id: eligible[e].id, at: eligible[e].at, price: eligible[e].price,
        reason: "screen_mismatch",
        label: "배민 화면 완료건수 " + snapCount + "건 초과 — 오늘 합계에서 제외(화면 기준)"
      });
    }
    active.sort(function (a, b) { return (a.at - b.at) || (a.id < b.id ? -1 : 1); });
    excluded.sort(function (a, b) { return (a.at - b.at) || (a.id < b.id ? -1 : 1); });

    var activeSum = sumPrice(active);
    var adj = snapAmount - activeSum;
    var adjustment = null;
    if (adj !== 0) {
      adjustment = {
        amount: adj,
        kind: adj > 0 ? "screen_residual" : "screen_over",
        label: adj > 0
          ? ("배민 화면 수입 " + snapAmount.toLocaleString("ko-KR") + "원 중 확인된 완료 배달료 " + activeSum.toLocaleString("ko-KR") + "원을 뺀 " + adj.toLocaleString("ko-KR") + "원 — 배달료 외 수입(할증·팁 등)")
          : ("배민 화면 수입이 장부 확정 합계보다 " + (-adj).toLocaleString("ko-KR") + "원 작음 — 초과분 차감")
      };
    }

    plan.applied = true;
    plan.reason = sel.exact ? "exact_match" : "reconciled_with_residual";
    plan.active = active;
    plan.excluded = excluded;
    plan.adjustment = adjustment;
    plan.count = snapCount;                         // 화면이 정하는 오늘 완료 건수
    plan.activeCount = active.length;
    plan.missingCount = missing;                    // 화면 건수 중 장부에 행이 없는 수
    plan.ledgerKeptSum = activeSum;
    plan.total = activeSum + (adjustment ? adjustment.amount : 0);
    plan.diff = snapAmount - plan.total;            // 항상 0 이어야 한다
    plan.unchanged = (excluded.length === 0) && !adjustment && (snapCount === active.length);
    return plan;
  }

  return {
    VERSION: VERSION,
    DEFAULT_GRACE_MS: DEFAULT_GRACE_MS,
    platformKey: platformKey,
    minuteKeyOf: minuteKeyOf,
    orderKeyOf: orderKeyOf,
    pickSubset: pickSubset,
    reconcile: reconcile
  };
})();

if (typeof window !== "undefined") { try { window.SettleRecon = SettleRecon; } catch (e) {} }
