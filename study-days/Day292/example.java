import java.util.*;

// RAG 知识库的权限过滤检索：先按租户 + 部门 + 密级过滤，再在有权限的切片里算相似度取 TopK
public class RagAcl {
    record Chunk(String id, String tenant, Set<String> depts, int level, String text, double[] vec) {}
    record User(String name, String tenant, Set<String> depts, int level) {}

    static double cosine(double[] a, double[] b) {
        double dot = 0, na = 0, nb = 0;
        for (int i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }

    // 权限判断放在检索条件里（向量库的 metadata filter），而不是交给模型"别说出去"
    static boolean canRead(User u, Chunk c) {
        boolean deptOk = c.depts().contains("ALL") || c.depts().stream().anyMatch(u.depts()::contains);
        return c.tenant().equals(u.tenant()) && deptOk && u.level() >= c.level();
    }

    static List<String> search(List<Chunk> kb, User u, double[] q, int k, boolean preFilter) {
        List<Chunk> cand = new ArrayList<>(kb);
        if (preFilter) cand.removeIf(c -> !canRead(u, c));          // 前过滤：先筛权限再排相似度
        cand.sort((a, b) -> Double.compare(cosine(q, b.vec()), cosine(q, a.vec())));
        List<Chunk> top = cand.subList(0, Math.min(k, cand.size()));
        if (!preFilter) top = top.stream().filter(c -> canRead(u, c)).toList(); // 后过滤：TopK 之后再删
        return top.stream().map(c -> String.format("%s(%.3f)", c.id(), cosine(q, c.vec()))).toList();
    }

    public static void main(String[] args) {
        List<Chunk> kb = List.of(
            new Chunk("薪酬制度", "acme", Set.of("HR"), 3, "各职级薪资带宽", new double[]{0.9, 0.1, 0.0}),
            new Chunk("年终奖方案", "acme", Set.of("HR"), 3, "年终奖系数", new double[]{0.85, 0.2, 0.05}),
            new Chunk("报销流程", "acme", Set.of("ALL"), 1, "差旅报销标准", new double[]{0.6, 0.5, 0.1}),
            new Chunk("请假制度", "acme", Set.of("ALL"), 1, "年假与调休", new double[]{0.5, 0.6, 0.2}),
            new Chunk("别家薪酬", "other", Set.of("ALL"), 1, "其他租户的数据", new double[]{0.95, 0.05, 0.0}),
            new Chunk("研发规范", "acme", Set.of("R&D"), 2, "代码评审规范", new double[]{0.1, 0.2, 0.9}));

        double[] q = {0.9, 0.15, 0.0};                                 // "公司的薪资和奖金怎么定？"的向量
        User hr = new User("HR 经理", "acme", Set.of("HR"), 3);
        User dev = new User("研发小王", "acme", Set.of("R&D"), 2);

        System.out.println("HR 经理  前过滤：" + search(kb, hr, q, 3, true));
        System.out.println("研发小王 前过滤：" + search(kb, dev, q, 3, true));
        System.out.println("研发小王 后过滤：" + search(kb, dev, q, 3, false) + " ← TopK 被无权限的切片占满");
        // 引用溯源：回答里只允许出现本次检索到的切片 ID，模型编出来的引用直接丢弃
        Set<String> allowed = Set.of("报销流程", "请假制度");
        List<String> cited = List.of("报销流程", "薪酬制度");
        System.out.println("模型引用 " + cited + " → 合法引用 " + cited.stream().filter(allowed::contains).toList());
    }
}
