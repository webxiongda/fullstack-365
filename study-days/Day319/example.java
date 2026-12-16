import java.util.*;

// RAG 连环问的"现场演示"：向量召回 + 关键词召回，用 RRF 融合排序，再过阈值拒答
public class HybridSearch {
    record Doc(String id, String text, double[] vec) {}

    // 余弦相似度：向量方向越接近，语义越相近
    static double cosine(double[] a, double[] b) {
        double dot = 0, na = 0, nb = 0;
        for (int i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }

    // 关键词得分：命中的查询词个数（真实系统用 BM25，这里简化）
    static int keyword(String text, List<String> terms) {
        int s = 0;
        for (String t : terms) if (text.contains(t)) s++;
        return s;
    }

    static List<String> rank(List<Doc> docs, Comparator<Doc> cmp) {
        return docs.stream().sorted(cmp).map(Doc::id).toList();
    }

    public static void main(String[] args) {
        List<Doc> docs = List.of(
            new Doc("D1", "年假规定：入职满一年享受 5 天年假", new double[]{0.9, 0.1, 0.0}),
            new Doc("D2", "请假流程：在 OA 提交请假单，主管审批", new double[]{0.6, 0.7, 0.3}),
            new Doc("D3", "错误码 E1024 表示年假余额不足", new double[]{0.3, 0.2, 0.9}),
            new Doc("D4", "公司团建安排在每年十月", new double[]{0.1, 0.9, 0.0}));
        double[] q = {0.6, 0.5, 0.6};   // 查询"请假报 E1024 年假不足怎么办"的向量（示意）
        List<String> terms = List.of("E1024", "年假");

        // 向量召回擅长语义，对错误码、型号这种"精确词"不敏感
        List<String> byVec = rank(docs, Comparator.comparingDouble((Doc d) -> -cosine(q, d.vec())));
        // 关键词召回擅长精确词，但不懂同义词
        List<String> byKw = rank(docs, Comparator.comparingInt((Doc d) -> -keyword(d.text(), terms))
                .thenComparing(Doc::id));
        System.out.println("向量召回顺序：" + byVec);
        System.out.println("关键词召回顺序：" + byKw);

        // RRF：score = Σ 1 / (k + 名次)，不用管两路分数量纲不同，k 一般取 60
        int k = 60;
        Map<String, Double> rrf = new TreeMap<>();
        for (List<String> list : List.of(byVec, byKw))
            for (int i = 0; i < list.size(); i++) rrf.merge(list.get(i), 1.0 / (k + i + 1), Double::sum);
        List<Map.Entry<String, Double>> fused = new ArrayList<>(rrf.entrySet());
        fused.sort(Map.Entry.<String, Double>comparingByValue().reversed());
        for (var e : fused) System.out.printf("RRF %s = %.5f%n", e.getKey(), e.getValue());

        // 拒答阈值：最相关文档的向量分太低时，宁可回答"知识库里没有"，也不要让模型编
        double best = cosine(q, docs.stream().filter(d -> d.id().equals(fused.get(0).getKey())).findFirst().get().vec());
        System.out.printf("Top1=%s 余弦=%.3f -> %s%n", fused.get(0).getKey(), best, best >= 0.6 ? "送进 Prompt" : "拒答");
    }
}
