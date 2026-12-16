import java.util.*;

// 总监面常问"你怎么做技术选型"：用加权决策矩阵把取舍写成数字，再看约束一变结论会不会变
public class TechChoice {
    record Option(String name, int[] scores) {}

    static final String[] CRITERIA = {"团队熟悉度", "运维成本", "规模上限", "混合检索", "迁移风险"};

    // 加权总分：每项 1～5 分 × 权重，权重合计 100，所以满分 500
    static int total(Option o, int[] w) {
        int sum = 0;
        for (int i = 0; i < w.length; i++) sum += o.scores()[i] * w[i];
        return sum;
    }

    static void rank(String scene, List<Option> opts, int[] w) {
        System.out.println("== " + scene + " 权重 " + Arrays.toString(w));
        List<Option> sorted = new ArrayList<>(opts);
        sorted.sort((a, b) -> total(b, w) - total(a, w));
        for (Option o : sorted) System.out.println("  " + o.name() + " " + total(o, w) + " / 500");
        System.out.println("  结论：选 " + sorted.get(0).name());
    }

    public static void main(String[] args) {
        // 示例：AI 知识库的向量存储选型，分数是团队讨论后的主观评分
        List<Option> opts = List.of(
            new Option("pgvector", new int[]{5, 5, 2, 4, 5}),
            new Option("Milvus", new int[]{2, 2, 5, 3, 3}),
            new Option("ES 向量", new int[]{4, 3, 4, 5, 4}));
        System.out.println("评估维度：" + String.join(" / ", CRITERIA));
        // 场景一：百万级文档、3 人小团队，最看重好运维
        rank("百万级 · 小团队", opts, new int[]{30, 30, 10, 15, 15});
        // 场景二：十亿级向量、有专职中间件团队，规模权重拉高
        rank("十亿级 · 有平台团队", opts, new int[]{10, 10, 50, 15, 15});
    }
}
