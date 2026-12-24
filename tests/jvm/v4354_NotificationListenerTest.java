/* v4.3.54 JVM 단위 검증 — RiderNotificationListener 쿠팡이츠 플로팅 오노출 수정
 *  1) DELIVERY_ACTIVE_TTL_MS == 3분(180000ms)
 *  2) isDeliveryActiveNotificationText: 프로모션/광고/쿠폰/미션 → false, 실제 배차·픽업·완료·취소·거절 → true
 *  3) countableStage null/비어있는 문구 → false
 * 실행: javac -cp <classes>:android.jar ... && java -cp <classes>:android.jar:<testdir> v4354_NotificationListenerTest
 */
import com.maximummobility.rider.RiderNotificationListener;

public class v4354_NotificationListenerTest {
    static int pass = 0, fail = 0;
    static void chk(String name, boolean ok, Object detail) {
        if (ok) { pass++; System.out.println("PASS  " + name + (detail != null ? " · " + detail : "")); }
        else { fail++; System.out.println("FAIL  " + name + " · " + detail); }
    }
    public static void main(String[] args) throws Exception {
        java.lang.reflect.Field f = RiderNotificationListener.class.getDeclaredField("DELIVERY_ACTIVE_TTL_MS");
        f.setAccessible(true);
        long ttl = f.getLong(null);
        chk("TTL 3분(180000ms) — 15분에서 축소", ttl == 180000L, ttl);

        String[] promo = {
            "쿠팡이츠 지금 주문하면 5천원 할인 쿠폰",
            "쿠팡이츠 새로운 프로모션 안내",
            "쿠팡이츠 이벤트 안내 — 미션 달성 시 5,000원 보너스 지급",
            "쿠팡이츠 부스터 오픈 예정 안내",
            "광고 · 혜택 안내",
            "앱 업데이트 안내",
            "쿠팡이츠 설문 조사 참여하고 1,000원 받아가세요",
        };
        for (String s : promo) chk("프로모션·광고 → false: " + s, !RiderNotificationListener.isDeliveryActiveNotificationText(s.toLowerCase()), null);

        String[] real = {
            "새 배달이 배정되었습니다",
            "배차 완료 — 픽업하러 가세요",
            "배달 중 · 픽업 완료",
            "배달 완료 — 정산 완료 6,500원",
            "주문이 취소되었습니다",
            "배정 거절 처리됨",
            "콜 수락",
            "매장 도착",
        };
        for (String s : real) chk("실제 배달 알림 → true: " + s, RiderNotificationListener.isDeliveryActiveNotificationText(s.toLowerCase()), null);

        chk("빈 문구 → false", !RiderNotificationListener.isDeliveryActiveNotificationText(""), null);
        chk("일반 공지 → false", !RiderNotificationListener.isDeliveryActiveNotificationText("쿠팡이츠 서비스 점검 안내"), null);
        System.out.println("\n==== v4354 NotificationListener JVM: " + pass + "/" + (pass + fail) + " PASS ====");
        if (fail > 0) System.exit(1);
    }
}
