import java.util.*;

// RAG 评估：检索看召回率 / 命中率 / MRR，生成看忠实度（回答里的每句话能不能在检索到的上下文里找到依据）
public class RagEval {
    // 一条测试用例：问题、标准答案所在的文档（可能多篇）、检索返回的 Top-K
    record Case(String q, Set<String> relevant, List<String> retrieved) {}

    static double recallAtK(Case c, int k) {
        long hit = c.retrieved().stream().limit(k).filter(c.relevant()::contains).count();
        return (double) hit / c.relevant().size();
    }
    static boolean hitAtK(Case c, int k) { return recallAtK(c, k) > 0; }
    // MRR：第一个相关文档排第几，排第 1 得 1 分，排第 3 得 1/3 分
    static double reciprocalRank(Case c) {
        for (int i = 0; i < c.retrieved().size(); i++) if (c.relevant().contains(c.retrieved().get(i))) return 1.0 / (i + 1);
        return 0;
    }

    // 忠实度（简化版）：一句话的关键词全部出现在上下文里，才算有依据
    // 真实项目用大模型当裁判，逐句判断 supported / unsupported
    static double faithfulness(String answer, String context) {
        String[] sentences = answer.split("。");
        int supported = 0;
        for (String s : sentences) {
            boolean ok = Arrays.stream(s.split(" ")).filter(w -> !w.isBlank()).allMatch(context::contains);
            System.out.println("    " + (ok ? "✓ " : "✗ 无依据 ") + s.replace(" ", ""));
            if (ok) supported++;
        }
        return (double) supported / sentences.length;
    }

    public static void main(String[] args) {
        List<Case> cases = List.of(
            new Case("HikariCP 默认最大连接数", Set.of("pool"), List.of("pool", "mysql", "thread")),
            new Case("事务为什么失效", Set.of("tx", "aop"), List.of("tx", "mvcc", "lock")),
            new Case("深分页怎么优化", Set.of("page"), List.of("index", "slowsql", "page")),
            new Case("Redis 持久化方式", Set.of("rdb"), List.of("cache", "lock", "mq")));
        int k = 3;
        double recall = 0, mrr = 0; int hits = 0;
        System.out.println("问题 | Recall@3 | Hit@3 | RR");
        for (Case c : cases) {
            double r = recallAtK(c, k), rr = reciprocalRank(c);
            recall += r; mrr += rr; if (hitAtK(c, k)) hits++;
            System.out.printf("%s | %.2f | %s | %.2f%n", c.q(), r, hitAtK(c, k) ? "✓" : "✗", rr);
        }
        int n = cases.size();
        System.out.printf("平均 Recall@3=%.3f  Hit@3=%.1f%%  MRR=%.3f%n", recall / n, hits * 100.0 / n, mrr / n);

        // 生成阶段：检索对了，模型仍然可能编内容
        String context = "HikariCP 默认 maximumPoolSize 为 10，连接 超时 默认 30 秒";
        String answer = "HikariCP 默认 maximumPoolSize 为 10。连接 超时 默认 30 秒。官方 推荐 设置 为 CPU 核数 乘 4。";
        System.out.println("忠实度逐句检查：");
        System.out.printf("忠实度 = %.2f%n", faithfulness(answer, context));
    }
}
