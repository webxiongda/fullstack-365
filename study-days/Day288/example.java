import java.util.*;

// 搜索核心：倒排索引（词 → 文档列表）+ 多词求交集 + TF-IDF 打分排序
public class InvertedIndex {
    static final Map<String, TreeMap<Integer, Integer>> index = new TreeMap<>(); // 词 → {文档ID → 词频}
    static final Map<Integer, String> docs = new LinkedHashMap<>();

    // 分词：这里文档已用空格切好；中文生产上用 IK 分词器，"线程池" 会切成 线程池 / 线程 / 池
    static List<String> tokenize(String text) { return Arrays.asList(text.toLowerCase().split("\\s+")); }

    static void add(int id, String text) {
        docs.put(id, text);
        for (String w : tokenize(text)) index.computeIfAbsent(w, k -> new TreeMap<>()).merge(id, 1, Integer::sum);
    }

    // TF-IDF：词在这篇文档里出现越多（tf）、在所有文档里越少见（idf），得分越高
    static double score(String w, int doc) {
        Map<Integer, Integer> postings = index.getOrDefault(w, new TreeMap<>());
        int tf = postings.getOrDefault(doc, 0);
        double idf = Math.log((double) docs.size() / postings.size()) + 1;
        return tf * idf;
    }

    static List<String> search(String query) {
        List<String> words = tokenize(query);
        Set<Integer> hit = null;
        for (String w : words) {                    // AND 查询：每个词的文档列表求交集
            Set<Integer> ids = index.getOrDefault(w, new TreeMap<>()).keySet();
            if (hit == null) hit = new TreeSet<>(ids); else hit.retainAll(ids);
        }
        List<Integer> ids = new ArrayList<>(hit == null ? Set.of() : hit);
        Map<Integer, Double> s = new HashMap<>();
        for (int id : ids) s.put(id, words.stream().mapToDouble(w -> score(w, id)).sum());
        ids.sort((a, b) -> Double.compare(s.get(b), s.get(a)));
        return ids.stream().map(id -> String.format("doc%d(%.2f) %s", id, s.get(id), docs.get(id))).toList();
    }

    public static void main(String[] args) {
        add(1, "Java 线程池 参数 详解");
        add(2, "Java 线程池 拒绝策略 线程池 监控");
        add(3, "React Hooks 原理");
        add(4, "Java 虚拟线程 入门");
        System.out.println("倒排表 java → " + index.get("java"));
        System.out.println("倒排表 线程池 → " + index.get("线程池"));
        System.out.println("搜 \"Java 线程池\"：");
        search("Java 线程池").forEach(r -> System.out.println("  " + r));
        System.out.println("搜 \"React\"：" + search("React"));
        System.out.println("搜 \"Vue\"：" + search("Vue"));
        // 对比 MySQL：LIKE '%线程池%' 要扫全表，倒排索引直接查到 2 篇
        System.out.println("词典大小：" + index.size() + " 个词");
    }
}
