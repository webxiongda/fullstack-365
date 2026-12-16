import java.util.*;

public class Day137Rrf {
    static Map<String, Double> rrf(List<String>... lists) {
        Map<String, Double> score = new HashMap<>();
        double k = 60;
        for (List<String> list : lists) {
            for (int i = 0; i < list.size(); i++) {
                score.merge(list.get(i), 1.0 / (k + i + 1), Double::sum);
            }
        }
        return score;
    }

    public static void main(String[] args) {
        List<String> vec = List.of("d7", "d2", "d3", "d4", "d1");
        List<String> bm25 = List.of("d1", "d4", "d7", "d8", "d3");
        Map<String, Double> fused = rrf(vec, bm25);
        List<Map.Entry<String, Double>> top = new ArrayList<>(fused.entrySet());
        top.sort((a, b) -> Double.compare(b.getValue(), a.getValue()));
        System.out.println("原始分数相加: d1 0.95+12.0=12.95, d7 0.99+6.0=6.99 -> d1 第一");
        for (int i = 0; i < 3; i++) {
            Map.Entry<String, Double> e = top.get(i);
            System.out.printf("rrf #%d %s %.5f%n", i + 1, e.getKey(), e.getValue());
        }
        System.out.println("d7 向量第 1 + BM25 第 3 = " + String.format("%.5f", fused.get("d7")));
        System.out.println("d1 向量第 5 + BM25 第 1 = " + String.format("%.5f", fused.get("d1")));
    }
}
