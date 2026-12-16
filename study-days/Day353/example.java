import java.util.*;

// 项目讲出深度第一步：用分位数说话，不说"快了很多"
public class MetricsStory {
    // 最近邻排名法求分位数：排序后取第 ceil(p * n) 个
    static int pct(int[] data, double p) {
        int[] s = data.clone();
        Arrays.sort(s);
        int idx = (int) Math.ceil(p * s.length) - 1;
        return s[Math.max(idx, 0)];
    }

    static double avg(int[] data) { return Arrays.stream(data).average().orElse(0); }

    static void row(String name, int before, int after) {
        long drop = Math.round((before - after) * 100.0 / before);
        System.out.println(name + "：" + before + " ms → " + after + " ms（降 " + drop + "%）");
    }

    public static void main(String[] args) {
        // 示例：RAG 问答接口首字延迟，优化前后各采样 20 次（单位 ms）
        int[] before = {820, 790, 860, 910, 780, 840, 3200, 800, 870, 830,
                        900, 810, 2900, 850, 790, 880, 820, 860, 4100, 840};
        int[] after = {610, 590, 630, 650, 600, 620, 980, 580, 640, 600,
                       660, 590, 900, 610, 600, 630, 620, 640, 1150, 610};
        System.out.printf("平均值：%.0f ms → %.0f ms%n", avg(before), avg(after));
        row("P50", pct(before, 0.50), pct(after, 0.50));
        row("P95", pct(before, 0.95), pct(after, 0.95));
        row("P99", pct(before, 0.99), pct(after, 0.99));
        // 长尾比例：超过 2 秒的请求数
        long slowB = Arrays.stream(before).filter(x -> x > 2000).count();
        long slowA = Arrays.stream(after).filter(x -> x > 2000).count();
        System.out.println("超过 2 秒的请求：" + slowB + " 次 → " + slowA + " 次");
        System.out.println("讲法：P95 从 " + pct(before, 0.95) + "ms 降到 " + pct(after, 0.95)
            + "ms，长尾主要来自向量检索冷启动，做了预热 + 缓存后消失");
    }
}
