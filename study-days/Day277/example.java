import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

// 高可用三件套：超时（不无限等）+ 重试（指数退避）+ 隔离舱（信号量限制并发）
public class Resilience {
    // ① 超时：下游要 500ms，我们只等 100ms，超时就降级
    static String callWithTimeout() {
        return CompletableFuture.supplyAsync(() -> {
                    try { Thread.sleep(500); } catch (InterruptedException e) { }
                    return "推荐结果";
                })
                .completeOnTimeout("默认推荐（降级）", 100, TimeUnit.MILLISECONDS)
                .join();
    }

    // ② 重试：只重试幂等的读请求；退避时间 base * 2^(n-1)，封顶 cap
    static final AtomicInteger calls = new AtomicInteger();
    static String flakyQuery() {
        if (calls.incrementAndGet() < 3) throw new RuntimeException("连接被重置");
        return "查询成功";
    }
    static String retry(int maxAttempts, long base, long cap) {
        for (int i = 1; ; i++) {
            try { return flakyQuery() + "（第 " + i + " 次）"; }
            catch (RuntimeException e) {
                if (i == maxAttempts) return "放弃：" + e.getMessage();
                long backoff = Math.min(cap, base << (i - 1));  // 线上还要加随机抖动，防止重试风暴
                System.out.println("  第 " + i + " 次失败：" + e.getMessage() + "，等 " + backoff + "ms 后重试");
                try { Thread.sleep(backoff / 10); } catch (InterruptedException ie) { } // 演示时缩短 10 倍
            }
        }
    }

    // ③ 隔离舱：推荐服务最多占 2 个并发，满了直接拒绝，不拖垮下单链路
    static final Semaphore recommendSlots = new Semaphore(2);

    public static void main(String[] args) throws Exception {
        System.out.println("超时控制：" + callWithTimeout());
        System.out.println("重试：");
        System.out.println("  结果：" + retry(4, 100, 1000));

        int n = 5;
        CountDownLatch tried = new CountDownLatch(n), release = new CountDownLatch(1);
        AtomicInteger accepted = new AtomicInteger(), rejected = new AtomicInteger();
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            ts.add(Thread.ofVirtual().start(() -> {
                if (recommendSlots.tryAcquire()) {        // 抢不到不排队，立刻失败
                    accepted.incrementAndGet();
                    tried.countDown();
                    try { release.await(); } catch (InterruptedException e) { }
                    recommendSlots.release();
                } else { rejected.incrementAndGet(); tried.countDown(); }
            }));
        }
        tried.await();       // 等 5 个请求都尝试过
        release.countDown(); // 正在处理的 2 个请求完成
        for (Thread t : ts) t.join();
        System.out.println("隔离舱（上限 2）：放行 " + accepted.get() + "，拒绝 " + rejected.get());
        System.out.println("请求结束后空闲名额：" + recommendSlots.availablePermits());
    }
}
