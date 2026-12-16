import java.util.*;

public class Day138Rerank {
    record Cand(String id, double score) {}

    static double pAt(List<Cand> list, int k, Set<String> rel) {
        int hit = 0;
        for (int i = 0; i < k && i < list.size(); i++) if (rel.contains(list.get(i).id())) hit++;
        return (double) hit / k;
    }

    public static void main(String[] args) {
        Set<String> rel = Set.of("d1", "d6");
        List<Cand> before = List.of(
            new Cand("d2", 0.88), new Cand("d5", 0.81), new Cand("d1", 0.79), new Cand("d6", 0.70));
        Map<String, Double> cross = Map.of("d1", 0.92, "d6", 0.85, "d2", 0.41, "d5", 0.30);
        List<Cand> after = new ArrayList<>(before);
        after.sort((a, b) -> Double.compare(cross.get(b.id()), cross.get(a.id())));
        System.out.printf("before P@2=%.1f%n", pAt(before, 2, rel));
        System.out.printf("after  P@2=%.1f order=%s%n", pAt(after, 2, rel), after.stream().map(Cand::id).toList());
        double maxScore = 0.28; // "发票怎么开" 的最高重排分
        System.out.println(maxScore < 0.5 ? "answer: 不知道：知识库里没有找到相关内容。" : "answer: 交给模型生成");
    }
}
