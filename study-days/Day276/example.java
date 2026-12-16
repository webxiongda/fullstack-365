import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

// 接口幂等三板斧：Token 机制 / 唯一索引 / 状态机条件更新
public class Idempotent {
    // ① Token：下单页先领 token，提交时原子删除，删成功的那一次才处理（模拟 Redis DEL 返回 1）
    static final Map<String, Boolean> tokens = new ConcurrentHashMap<>();
    static int seq = 0;
    static String issueToken() { String t = "tk-" + (++seq); tokens.put(t, true); return t; }
    static boolean consume(String token) { return tokens.remove(token) != null; }

    // ② 唯一索引：订单表 request_id 唯一，重复插入报 DuplicateKey（模拟）
    static final Map<String, String> orderTable = new ConcurrentHashMap<>();
    static String insertOrder(String requestId) {
        return orderTable.putIfAbsent(requestId, "PAID") == null ? "插入成功" : "唯一索引冲突，返回原订单";
    }

    // ③ 状态机：UPDATE orders SET status='PAID' WHERE id=? AND status='UNPAID'
    static final Map<Long, String> status = new ConcurrentHashMap<>(Map.of(1L, "UNPAID"));
    static int payCallback(long orderId) {
        return status.replace(orderId, "UNPAID", "PAID") ? 1 : 0;  // 返回影响行数
    }

    public static void main(String[] args) throws Exception {
        String token = issueToken();
        // 用户手抖连点 10 次"提交订单"，10 个请求同时到达
        AtomicInteger handled = new AtomicInteger(), rejected = new AtomicInteger();
        ExecutorService pool = Executors.newFixedThreadPool(10);
        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(10);
        for (int i = 0; i < 10; i++) {
            pool.submit(() -> {
                try { start.await(); } catch (InterruptedException e) { return; }
                if (consume(token)) handled.incrementAndGet(); else rejected.incrementAndGet();
                done.countDown();
            });
        }
        start.countDown();   // 发令枪，10 个线程一起冲
        done.await();
        pool.shutdown();
        System.out.println("Token 方案：处理 " + handled.get() + " 次，拒绝 " + rejected.get() + " 次");

        // 网关超时重试，同一个 requestId 发了 3 次
        for (int i = 1; i <= 3; i++) System.out.println("第 " + i + " 次插入 req-42：" + insertOrder("req-42"));

        // 支付平台回调通知会重复推送（至少一次投递），只有第一次能改状态
        for (int i = 1; i <= 3; i++) System.out.println("第 " + i + " 次支付回调，影响行数 " + payCallback(1L));
        System.out.println("订单最终状态：" + status.get(1L) + "，订单表行数：" + orderTable.size());
    }
}
