import java.util.*;
import java.util.stream.*;

// 混合检索：BM25（关键词）+ 向量（语义）两路召回，用 RRF 按名次融合
public class HybridSearch {
    // 文档已分好词（中文真实项目用 IK / jieba 分词，或直接用 ES / PG 全文检索）
    static final Map<String, String> DOCS = new LinkedHashMap<>();
    static {
        DOCS.put("d1", "HikariCP 连接池 默认 最大 连接数 是 10");
        DOCS.put("d2", "数据库 连接 不够用 时 请求 会 排队 等待 超时");
        DOCS.put("d3", "线程池 核心 线程数 与 最大 线程数 的 区别");
        DOCS.put("d4", "MySQL 最大 连接数 max_connections 默认 151");
    }

    // BM25：词在本文出现越多越相关（有上限 k1），越稀有的词权重越高（IDF），长文档要惩罚（b）
    static Map<String, Double> bm25(String query) {
        double k1 = 1.2, b = 0.75;
        Map<String, List<String>> tokens = new LinkedHashMap<>();
        DOCS.forEach((id, text) -> tokens.put(id, List.of(text.split(" "))));
        double avgLen = tokens.values().stream().mapToInt(List::size).average().orElse(1);
        int n = DOCS.size();
        Map<String, Double> scores = new LinkedHashMap<>();
        for (var e : tokens.entrySet()) {
            double s = 0;
            for (String q : query.split(" ")) {
                long tf = e.getValue().stream().filter(q::equals).count();
                long df = tokens.values().stream().filter(t -> t.contains(q)).count();
                double idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
                s += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * e.getValue().size() / avgLen));
            }
            if (s > 0) scores.put(e.getKey(), s);
        }
        return scores;
    }

    static List<String> rank(Map<String, Double> scores) {
        return scores.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed())
            .map(Map.Entry::getKey).limit(3).collect(Collectors.toList()); // 每路只取 Top-3
    }

    // RRF：只看名次不看分数，score = Σ 1 / (k + 名次)，k 一般取 60
    static Map<String, Double> rrf(List<List<String>> rankings, int k) {
        Map<String, Double> fused = new HashMap<>();
        for (List<String> r : rankings)
            for (int i = 0; i < r.size(); i++) fused.merge(r.get(i), 1.0 / (k + i + 1), Double::sum);
        return fused;
    }

    public static void main(String[] args) {
        String query = "HikariCP 最大 连接数";
        Map<String, Double> kw = bm25(query);
        List<String> kwRank = rank(kw);
        System.out.println("BM25 排名：");
        kwRank.forEach(id -> System.out.printf("  %s %.3f  %s%n", id, kw.get(id), DOCS.get(id)));

        // 向量路：假设 Embedding 余弦得分如下（真实项目来自向量库），语义上 d2 也很相关
        Map<String, Double> vec = Map.of("d2", 0.86, "d1", 0.81, "d4", 0.74, "d3", 0.52);
        List<String> vecRank = rank(vec);
        System.out.println("向量排名：" + vecRank);

        // 两路分数量纲不同（本例 d1 的 BM25 是 2.317，余弦最多是 1），不能直接相加，所以用名次融合
        Map<String, Double> fused = rrf(List.of(kwRank, vecRank), 60);
        System.out.println("RRF 融合：");
        List<String> candidates = fused.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed())
            .map(Map.Entry::getKey).toList();
        candidates.forEach(id -> System.out.printf("  %s %.5f%n", id, fused.get(id)));

        // 精排：把"问题 + 候选文档"成对交给 Rerank 模型打分（这里用固定分数模拟），取前 2 条进 Prompt
        Map<String, Double> rerank = Map.of("d1", 0.97, "d4", 0.41, "d2", 0.63, "d3", 0.05);
        System.out.println("Rerank 后进 Prompt：" + candidates.stream()
            .sorted(Comparator.comparingDouble((String id) -> rerank.get(id)).reversed()).limit(2).toList());
    }
}
