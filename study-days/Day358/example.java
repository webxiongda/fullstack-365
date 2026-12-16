import java.util.*;

// ADR 加权打分：把"我觉得 A 好"变成可复查的数字，并找出"什么条件下结论会翻转"
public class AdrScore {
    // 候选方案：名字、各维度打分（1～5 分）、是否满足硬约束（不满足直接淘汰，不参与打分）
    record Option(String name, int[] scores, boolean mustHave, String note) {}

    // 加权总分：权重是百分比，用整数计算避免浮点误差，500 代表满分 5.00
    static int total(int[] weights, int[] scores) {
        int sum = 0;
        for (int i = 0; i < weights.length; i++) sum += weights[i] * scores[i];
        return sum;
    }

    static String fmt(int t) { return String.format("%d.%02d", t / 100, t % 100); }

    static String decide(String title, int[] weights, List<Option> options) {
        if (Arrays.stream(weights).sum() != 100) throw new IllegalArgumentException("权重之和必须是 100");
        System.out.println("== " + title + " ==");
        List<int[]> ranked = new ArrayList<>(); // [下标, 总分]
        for (int i = 0; i < options.size(); i++) {
            Option o = options.get(i);
            if (!o.mustHave()) { System.out.println(o.name() + "：淘汰（" + o.note() + "）"); continue; }
            ranked.add(new int[]{i, total(weights, o.scores())});
        }
        ranked.sort((a, b) -> b[1] - a[1]);
        for (int[] r : ranked) System.out.println(options.get(r[0]).name() + "：" + fmt(r[1]));
        int lead = ranked.get(0)[1] - ranked.get(1)[1];
        String best = options.get(ranked.get(0)[0]).name();
        // 领先不到 0.30 分说明两个方案差不多，ADR 里要写清"为什么不是第二名"
        System.out.println("结论：选 " + best + "，领先第二名 " + fmt(lead) + (lead < 30 ? "（差距小，需补充理由）" : ""));
        return best;
    }

    public static void main(String[] args) {
        // 维度：运维成本、团队熟悉度、千万级检索性能、混合检索、和业务数据的事务一致性
        List<Option> options = List.of(
            new Option("pgvector", new int[]{5, 5, 3, 3, 5}, true, ""),
            new Option("Milvus", new int[]{2, 2, 5, 4, 2}, true, ""),
            new Option("Elasticsearch", new int[]{3, 3, 4, 5, 2}, true, ""),
            new Option("某 SaaS 向量库", new int[]{5, 3, 5, 4, 2}, false, "数据不能出内网"));

        // 现状：文档 300 万条，2 个后端，没有专职运维 → 运维成本和熟悉度权重高
        String now = decide("现状：300 万条，无专职运维", new int[]{30, 20, 20, 15, 15}, options);
        // 敏感性分析：数据涨到 1 亿条、有了运维团队 → 性能权重升高，结论会不会变？
        String later = decide("假设：1 亿条，有运维团队", new int[]{10, 10, 50, 20, 10}, options);
        System.out.println(now.equals(later) ? "结论稳定" : "重新评估触发条件：数据量超过 5000 万或 P99 超过 200ms 时重开 ADR");
    }
}
