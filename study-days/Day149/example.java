import java.util.*;

public class Day149Metrics {
    record Case(Set<String> gold, List<String> vec, List<String> hyb) {}

    static double hit(List<String> r, Set<String> g, int k) {
        for (int i = 0; i < Math.min(k, r.size()); i++) if (g.contains(r.get(i))) return 1;
        return 0;
    }

    static double recall(List<String> r, Set<String> g, int k) {
        if (g.isEmpty()) return 1;
        int hit = 0;
        for (int i = 0; i < Math.min(k, r.size()); i++) if (g.contains(r.get(i))) hit++;
        return (double) hit / g.size();
    }

    static double rr(List<String> r, Set<String> g) {
        for (int i = 0; i < r.size(); i++) if (g.contains(r.get(i))) return 1.0 / (i + 1);
        return 0;
    }

    static double ndcg(List<String> r, Set<String> g, int k) {
        double dcg = 0;
        for (int i = 0; i < Math.min(k, r.size()); i++) if (g.contains(r.get(i))) dcg += 1.0 / (Math.log(i + 2) / Math.log(2));
        double idcg = 0;
        for (int j = 1; j <= Math.min(k, g.size()); j++) idcg += 1.0 / (Math.log(j + 1) / Math.log(2));
        return idcg == 0 ? 1 : dcg / idcg;
    }

    public static void main(String[] args) {
        List<Case> cases = List.of(
            new Case(Set.of("c1"), List.of("c1", "c2", "c3"), List.of("c1", "c2", "c3")),
            new Case(Set.of("c2"), List.of("c1", "c3", "c2"), List.of("c2", "c1", "c3")),
            new Case(Set.of("c1", "c3"), List.of("c1", "c2", "c4"), List.of("c1", "c3", "c2")),
            new Case(Set.of("c4"), List.of("c1", "c2", "c3"), List.of("c4", "c1", "c2")),
            new Case(Set.of("c2"), List.of("c1", "c2", "c3"), List.of("c2", "c3", "c1")));
        for (String name : List.of("vec", "hyb")) {
            double h = 0, rec = 0, mrr = 0, nd = 0;
            for (Case c : cases) {
                List<String> r = name.equals("vec") ? c.vec() : c.hyb();
                h += hit(r, c.gold(), 3);
                rec += recall(r, c.gold(), 3);
                mrr += rr(r, c.gold());
                nd += ndcg(r, c.gold(), 3);
            }
            int n = cases.size();
            System.out.printf("%s Hit@3=%.2f Recall@3=%.2f MRR=%.4f nDCG@3=%.4f%n", name, h / n, rec / n, mrr / n, nd / n);
        }
    }
}
