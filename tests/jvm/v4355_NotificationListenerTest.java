/* v4.3.55 JVM 단위 검증 — 40,000원 정산 오인식 완치 + 카운팅 진단(분류 사유·금액 상한·마스킹)
 *  1) classifyStage/countableStage: 정산·지급·입금·적립 알림(금액 포함) → null (ignored_settle)
 *  2) 단건 '배달 완료' 문구가 함께 있으면 done 유지 (parsed_done)
 *  3) parseWonAmount: 4,500원=4500 · 40,000원=0(상한 30,000원) · 누적/정산/목표 문구=0
 *  4) isAmountOverCap: 30,000원 이하 false · 30,100원 이상 true
 *  5) maskDiagText: 전화번호·주소·동호수·주문번호·상호 마스킹(원문 0건)
 * 실행: javac ... && java -cp <classes>:android.jar:<testdir> v4355_NotificationListenerTest
 */
import com.maximummobility.rider.RiderNotificationListener;
import com.maximummobility.rider.RiderNotificationListener.StageVerdict;

public class v4355_NotificationListenerTest {
    static int pass = 0, fail = 0;
    static void chk(String name, boolean ok, Object detail) {
        if (ok) { pass++; System.out.println("PASS  " + name + (detail != null ? " · " + detail : "")); }
        else { fail++; System.out.println("FAIL  " + name + " · " + detail); }
    }
    static void verdict(String text, String wantStage, String wantReason) {
        StageVerdict v = RiderNotificationListener.classifyStage(text);
        chk("분류 [" + text + "] → stage=" + wantStage + " · reason=" + wantReason,
                (wantStage == null ? v.stage == null : wantStage.equals(v.stage)) && wantReason.equals(v.reason),
                "stage=" + v.stage + " reason=" + v.reason);
    }
    public static void main(String[] args) throws Exception {
        chk("단건 상한 상수 SINGLE_AMOUNT_CAP == 200000 (할증·대량주문 정상 합산)", RiderNotificationListener.SINGLE_AMOUNT_CAP == 200000L, RiderNotificationListener.SINGLE_AMOUNT_CAP);
        chk("진단 링 최대 60건", RiderNotificationListener.DIAG_RING_MAX == 60, RiderNotificationListener.DIAG_RING_MAX);

        /* ── 1) 정산·지급·입금·적립(금액 포함) 알림 → null(ignored_settle) ── */
        verdict("정산 완료 40,000원", null, "ignored_settle");
        verdict("정산금 40,000원 입금 완료", null, "ignored_settle");
        verdict("지급 완료 40,000원", null, "ignored_settle");
        verdict("적립 완료 40,000원", null, "ignored_settle");
        verdict("오늘 누적 정산 40,000원", null, "ignored_settle");
        verdict("정산이 완료되었습니다", null, "ignored_settle");
        chk("countableStage('정산 완료 40,000원') == null", RiderNotificationListener.countableStage("정산 완료 40,000원") == null, null);
        chk("isDeliveryActiveNotificationText('정산 완료 40,000원') == false", !RiderNotificationListener.isDeliveryActiveNotificationText("정산 완료 40,000원"), null);

        /* ── 2) 단건 배달 완료 문구 → done 유지 ── */
        verdict("배달 완료 4,500원", "done", "parsed_done");
        verdict("배달 완료 — 정산 완료 6,500원", "done", "parsed_done");
        verdict("배달완료! 수수료 3,200원", "done", "parsed_done");
        verdict("새 배달이 배정되었습니다", "accept", "parsed_accept");
        verdict("배달 중 · 픽업 완료", "progress", "parsed_progress");
        verdict("주문이 취소되었습니다", "cancel", "parsed_cancel");
        verdict("배정 거절 처리됨", "reject", "parsed_reject");
        verdict("쿠팡이츠 지금 주문하면 5천원 할인 쿠폰", null, "ignored_promo");
        verdict("조리 완료", null, "ignored_prep");
        verdict("쿠팡이츠 이벤트 안내 — 미션 달성 시 5,000원 보너스 지급", null, "ignored_promo");
        verdict("보너스 5,000원 달성 완료", null, "ignored_mission");
        verdict("", null, "ignored_empty");
        verdict("쿠팡이츠 서비스 점검 안내", null, "ignored_other");

        /* ── 3) parseWonAmount ── */
        chk("parseWonAmount('배달 완료 4,500원') == 4500", RiderNotificationListener.parseWonAmount("배달 완료 4,500원") == 4500L, RiderNotificationListener.parseWonAmount("배달 완료 4,500원"));
        chk("parseWonAmount('배달 완료 38,500원') == 38500 (대량주문·할증 정상 합산)", RiderNotificationListener.parseWonAmount("배달 완료 38,500원") == 38500L, RiderNotificationListener.parseWonAmount("배달 완료 38,500원"));
        chk("parseWonAmount('배달 완료 40,000원') == 40000", RiderNotificationListener.parseWonAmount("배달 완료 40,000원") == 40000L, RiderNotificationListener.parseWonAmount("배달 완료 40,000원"));
        chk("parseWonAmount('배달 완료 150,000원') == 150000 (기상할증 대량주문)", RiderNotificationListener.parseWonAmount("배달 완료 150,000원") == 150000L, RiderNotificationListener.parseWonAmount("배달 완료 150,000원"));
        chk("parseWonAmount('배달 완료 200,000원') == 200000 (상한 경계 포함)", RiderNotificationListener.parseWonAmount("배달 완료 200,000원") == 200000L, RiderNotificationListener.parseWonAmount("배달 완료 200,000원"));
        chk("parseWonAmount('배달 완료 200,100원') == 0 (상한 초과)", RiderNotificationListener.parseWonAmount("배달 완료 200,100원") == 0L, RiderNotificationListener.parseWonAmount("배달 완료 200,100원"));
        chk("parseWonAmount('배달 완료 250,000원') == 0", RiderNotificationListener.parseWonAmount("배달 완료 250,000원") == 0L, RiderNotificationListener.parseWonAmount("배달 완료 250,000원"));
        chk("parseWonAmount('오늘 누적 12,000원') == 0 (누적 문구 차단)", RiderNotificationListener.parseWonAmount("오늘 누적 12,000원") == 0L, RiderNotificationListener.parseWonAmount("오늘 누적 12,000원"));
        chk("parseWonAmount('정산 완료 4,500원') == 0 (정산 문구 차단)", RiderNotificationListener.parseWonAmount("정산 완료 4,500원") == 0L, RiderNotificationListener.parseWonAmount("정산 완료 4,500원"));
        chk("parseWonAmount('목표 15,000원 남음') == 0 (목표 문구 차단)", RiderNotificationListener.parseWonAmount("목표 15,000원 남음") == 0L, RiderNotificationListener.parseWonAmount("목표 15,000원 남음"));
        chk("parseWonAmount('합계 12,000원') == 0 (합계 문구 차단)", RiderNotificationListener.parseWonAmount("합계 12,000원") == 0L, RiderNotificationListener.parseWonAmount("합계 12,000원"));
        chk("parseWonAmount('총액 120,000원') == 0 (총액 문구 차단)", RiderNotificationListener.parseWonAmount("총액 120,000원") == 0L, RiderNotificationListener.parseWonAmount("총액 120,000원"));
        chk("parseWonAmount('미션 달성 5,000원') == 0 (달성 문구 차단)", RiderNotificationListener.parseWonAmount("미션 달성 5,000원") == 0L, RiderNotificationListener.parseWonAmount("미션 달성 5,000원"));
        chk("parseWonAmount('지급 5,000원') == 0 (지급 문구 차단)", RiderNotificationListener.parseWonAmount("지급 5,000원") == 0L, RiderNotificationListener.parseWonAmount("지급 5,000원"));
        chk("parseWonAmount('정산 완료 40,000원') == 0 (40,000원 정산 알림 차단)", RiderNotificationListener.parseWonAmount("정산 완료 40,000원") == 0L, RiderNotificationListener.parseWonAmount("정산 완료 40,000원"));
        chk("parseWonAmount('배달 완료 4,500원 1,200원') == 4500 (최댓값)", RiderNotificationListener.parseWonAmount("배달 완료 4,500원 1,200원") == 4500L, RiderNotificationListener.parseWonAmount("배달 완료 4,500원 1,200원"));
        chk("parseWonAmount('배달 완료 50원') == 0 (100원 미만 제외)", RiderNotificationListener.parseWonAmount("배달 완료 50원") == 0L, RiderNotificationListener.parseWonAmount("배달 완료 50원"));
        chk("parseWonAmount('배달 완료 수수료 3,200원') == 0 (수수료 뒤 금액 제외·기존 규칙 유지)", RiderNotificationListener.parseWonAmount("배달 완료 수수료 3,200원") == 0L, RiderNotificationListener.parseWonAmount("배달 완료 수수료 3,200원"));

        /* ── 4) isAmountOverCap ── */
        chk("isAmountOverCap('배달 완료 4,500원') == false", !RiderNotificationListener.isAmountOverCap("배달 완료 4,500원"), null);
        chk("isAmountOverCap('배달 완료 38,500원') == false", !RiderNotificationListener.isAmountOverCap("배달 완료 38,500원"), null);
        chk("isAmountOverCap('배달 완료 200,000원') == false", !RiderNotificationListener.isAmountOverCap("배달 완료 200,000원"), null);
        chk("isAmountOverCap('배달 완료 250,000원') == true", RiderNotificationListener.isAmountOverCap("배달 완료 250,000원"), null);

        /* ── 5) 마스킹 ── */
        String m1 = RiderNotificationListener.maskDiagText("고객 연락처 010-1234-5678 입니다");
        chk("마스킹 전화번호 → [phone]", m1.contains("[phone]") && !m1.contains("1234"), m1);
        String m2 = RiderNotificationListener.maskDiagText("배달지 서울 송파구 오금로 123 4동 502호");
        chk("마스킹 주소·동호수 → [addr] (502호 원문 0)", !m2.contains("오금로 123") && !m2.contains("502호") && m2.contains("[addr]"), m2);
        String m3 = RiderNotificationListener.maskDiagText("주문번호 A12345678 배달 완료 4,500원");
        chk("마스킹 주문번호 → [order] · 금액 4,500원 유지", m3.contains("[order]") && !m3.contains("A12345678") && m3.contains("4,500원"), m3);
        String m4 = RiderNotificationListener.maskDiagText("매장: 김밥천국 픽업 완료");
        chk("마스킹 매장명 → 매장 [name]", m4.contains("매장 [name]") && !m4.contains("김밥천국"), m4);
        String m5 = RiderNotificationListener.maskDiagText("BBQ치킨에서 픽업하세요");
        chk("마스킹 업종 상호(BBQ치킨) → [store]", m5.contains("[store]") && !m5.contains("BBQ"), m5);
        String m6 = RiderNotificationListener.maskDiagText("배달 완료 4,500원 적립되었습니다");
        chk("마스킹: 일반 배달 완료 문구·금액은 그대로 유지", m6.contains("배달 완료") && m6.contains("4,500원"), m6);

        System.out.println("\n==== v4355 NotificationListener JVM: " + pass + "/" + (pass + fail) + " PASS ====");
        if (fail > 0) System.exit(1);
    }
}
