import java.util.*;

// 查询改写 + 多路召回：把"口语化、带指代"的问题改成几条好检索的查询，分别召回后去重融合
public class QueryRewrite {
    static final Map<String, String> DOCS = new LinkedHashMap<>();
    static {
        DOCS.put("tx1", "Spring 事务 自调用 失效 原因 是 绕过 代理");
        DOCS.put("tx2", "@Transactional 只对 public 方法 生效");
        DOCS.put("tx3", "事务 传播 行为 REQUIRES_NEW 新开 一个");
        DOCS.put("idx", "联合 索引 最左 前缀 原则");
    }
    // 同义词表：用户说"不生效"，文档里写的是"失效"（真实项目让大模型改写，或维护业务词典）
    static final Map<String, String> SYNONYM = Map.of("不生效", "失效", "没用", "失效", "注解", "@Transactional");

    // 第 1 步：指代消解，把"它"换成上一轮聊的主题（真实项目交给大模型，带上最近几轮对话）
    static String resolve(String question, String lastTopic) {
        return question.replace("它", lastTopic);
    }

    static String synonym(String q) {
        for (var e : SYNONYM.entrySet().stream().sorted(Map.Entry.comparingByKey()).toList()) q = q.replace(e.getKey(), e.getValue());
        return q;
    }

    // 第 2 步：拆成子问题，每个子问题再出一个同义词版本（LinkedHashSet 去重并保持顺序）
    static List<String> expand(String q) {
        Set<String> queries = new LinkedHashSet<>();
        for (String part : q.split("，|还有")) {
            if (part.isBlank()) continue;
            queries.add(part.strip());
            queries.add(synonym(part.strip()));
        }
        return new ArrayList<>(queries);
    }

    // 简单关键词召回：查询里的词在文档里出现几个就得几分
    static List<String> recall(String query) {
        Map<String, Integer> score = new LinkedHashMap<>();
        DOCS.forEach((id, text) -> {
            int s = 0;
            for (String w : text.split(" ")) if (query.contains(w)) s++;
            if (s >= 2) score.put(id, s);
        });
        return score.entrySet().stream().sorted(Map.Entry.<String, Integer>comparingByValue().reversed()).map(Map.Entry::getKey).toList();
    }

    public static void main(String[] args) {
        String raw = "它为什么不生效，还有注解加在私有方法上行不行";
        System.out.println("原问题：" + raw);
        System.out.println("直接检索：" + recall(raw));

        String q = resolve(raw, "Spring 事务 自调用");
        System.out.println("指代消解：" + q);

        // 多路召回 + RRF 去重融合：同一篇文档被多条查询命中，排名越靠前
        Map<String, Double> fused = new HashMap<>();
        for (String sub : expand(q)) {
            List<String> hits = recall(sub);
            System.out.println("  查询「" + sub + "」→ " + hits);
            for (int i = 0; i < hits.size(); i++) fused.merge(hits.get(i), 1.0 / (60 + i + 1), Double::sum);
        }
        List<String> top = fused.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
            .map(Map.Entry::getKey).toList();
        System.out.println("融合结果：" + top);
    }
}
