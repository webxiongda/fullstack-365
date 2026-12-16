import java.util.*;

// 向量检索最小版：余弦相似度 + 归一化 + Top-K
// 真实 Embedding 有 768～3072 维，这里用 4 维假向量，维度含义大致是 [Java, 前端, 数据库, 美食]
public class CosineSearch {
    record Doc(String title, double[] vec) {}

    static double dot(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }
    static double norm(double[] a) { return Math.sqrt(dot(a, a)); }

    // 余弦 = 点积 / (长度 × 长度)，只看方向，不看长度
    static double cosine(double[] a, double[] b) {
        if (a.length != b.length) throw new IllegalArgumentException("维度不一致：" + a.length + " vs " + b.length);
        return dot(a, b) / (norm(a) * norm(b));
    }

    // 归一化：长度变成 1，之后点积就等于余弦，向量库常用这招提速
    static double[] normalize(double[] a) {
        double n = norm(a);
        return Arrays.stream(a).map(x -> x / n).toArray();
    }

    static double l2(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += (a[i] - b[i]) * (a[i] - b[i]);
        return Math.sqrt(s);
    }

    public static void main(String[] args) {
        List<Doc> docs = List.of(
            new Doc("Spring Bean 生命周期", new double[]{0.9, 0.1, 0.2, 0.0}),
            new Doc("React Hooks 原理", new double[]{0.1, 0.9, 0.0, 0.0}),
            new Doc("MySQL 索引与 JVM 调优", new double[]{0.6, 0.0, 0.7, 0.0}),
            new Doc("成都火锅推荐", new double[]{0.0, 0.0, 0.0, 1.0}));
        double[] query = {0.8, 0.0, 0.3, 0.0}; // "Java 后端怎么优化性能"

        System.out.println("按余弦相似度排序：");
        docs.stream()
            .sorted(Comparator.comparingDouble((Doc d) -> cosine(query, d.vec())).reversed())
            .forEach(d -> System.out.printf("  %.4f  %s%n", cosine(query, d.vec()), d.title()));

        // 方向相同、长度不同：余弦为 1，欧氏距离却很大
        double[] shortV = {1, 1, 0, 0}, longV = {5, 5, 0, 0};
        System.out.printf("同方向不同长度：cos=%.4f  L2=%.4f%n", cosine(shortV, longV), l2(shortV, longV));

        // 归一化后：点积 == 余弦
        double[] q = normalize(query), d0 = normalize(docs.get(0).vec());
        System.out.printf("归一化后点积=%.4f  原始余弦=%.4f%n", dot(q, d0), cosine(query, docs.get(0).vec()));

        // 不同模型的向量不能混用：维度都可能不一样
        try {
            cosine(query, new double[]{0.1, 0.2, 0.3});
        } catch (IllegalArgumentException e) {
            System.out.println("报错：" + e.getMessage());
        }
    }
}
