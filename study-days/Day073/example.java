import java.util.*;

// 迷你 Sentinel：滑动窗口限流（1 秒拆成 4 个 250ms 小格）+ 熔断器状态机（关闭 → 打开 → 半开）
public class MiniSentinel {
    // 滑动窗口：每个小格记录所属时间段的起点和计数，过期的小格复用前清零（Sentinel 的 LeapArray）
    static class SlidingWindow {
        final int buckets = 4, span = 250; final long[] start = new long[4]; final int[] count = new int[4];
        int sum(long now) {
            int s = 0;
            for (int i = 0; i < buckets; i++) if (now - start[i] < buckets * span) s += count[i];
            return s;
        }
        boolean tryPass(long now, int limit) {
            int idx = (int) (now / span % buckets); long bs = now - now % span;
            if (start[idx] != bs) { start[idx] = bs; count[idx] = 0; } // 旧格子过期，清零复用
            if (sum(now) >= limit) return false;
            count[idx]++;
            return true;
        }
    }

    enum State { CLOSED, OPEN, HALF_OPEN }
    // 熔断器：统计最近调用的错误率，超过阈值就打开；打开一段时间后放一个探测请求
    static class Breaker {
        State state = State.CLOSED; long openedAt; int total, errors;
        final int minCalls = 5; final double ratio = 0.5; final long waitMs = 5000;
        boolean allow(long now) {
            if (state == State.OPEN && now - openedAt >= waitMs) state = State.HALF_OPEN; // 冷却结束，放行一个探测请求
            return state != State.OPEN;
        }
        void record(long now, boolean ok) {
            if (state == State.HALF_OPEN) { // 探测成功就恢复，失败就继续熔断
                if (ok) { state = State.CLOSED; total = errors = 0; } else { state = State.OPEN; openedAt = now; }
                return;
            }
            total++; if (!ok) errors++;
            if (total >= minCalls && (double) errors / total > ratio) { state = State.OPEN; openedAt = now; } // 错误率严格大于 50% 才打开，和 Sentinel 一致
        }
    }

    public static void main(String[] args) {
        SlidingWindow w = new SlidingWindow();
        int[] times = {0, 100, 200, 300, 600, 900, 1000, 1100, 1300};
        StringBuilder sb = new StringBuilder("限流 QPS=5：");
        for (int t : times) sb.append(t).append("ms").append(w.tryPass(t, 5) ? "✓ " : "✗ ");
        System.out.println(sb.toString().trim());

        Breaker b = new Breaker();
        // 下游大模型服务：100ms～9000ms 之间一直超时，之后恢复
        for (long now : new long[]{0, 100, 200, 300, 400, 500, 3000, 5400, 8000, 10400, 10500}) {
            if (!b.allow(now)) { System.out.println("t=" + now + " 熔断中 → 降级：返回缓存答案"); continue; }
            State before = b.state;
            boolean ok = now < 100 || now >= 9000;
            b.record(now, ok);
            System.out.println("t=" + now + " [" + before + "] 调用" + (ok ? "成功" : "超时") + " → " + b.state);
        }
    }
}
