import java.util.*;

public class Day135Ann {
    record Pt(String id, double x) {}

    public static void main(String[] args) {
        List<Pt> pts = List.of(
            new Pt("a", 3.5), new Pt("b", 4.0), new Pt("c", 4.2),
            new Pt("d", 4.4), new Pt("e", 4.5), new Pt("f", 5.0), new Pt("g", 5.2));
        double split = 4.3; // 两个桶：x < 4.3 和 x >= 4.3
        double query = 4.25;
        List<Pt> truth = new ArrayList<>(pts);
        truth.sort(Comparator.comparingDouble(p -> Math.abs(p.x() - query)));
        Set<String> gold = Set.of(truth.get(0).id(), truth.get(1).id(), truth.get(2).id());
        System.out.println("truth top3=" + new TreeSet<>(gold));

        for (int probes = 1; probes <= 2; probes++) {
            List<Pt> cand = new ArrayList<>();
            for (Pt p : pts) {
                int bucket = p.x() < split ? 0 : 1;
                boolean nearBucket = bucket == (query < split ? 0 : 1);
                if (probes == 2 || nearBucket) cand.add(p);
            }
            cand.sort(Comparator.comparingDouble(p -> Math.abs(p.x() - query)));
            List<String> top3 = cand.subList(0, Math.min(3, cand.size())).stream().map(Pt::id).toList();
            long hit = top3.stream().filter(gold::contains).count();
            System.out.printf("probes=%d scanned=%d top3=%s recall=%.2f%n", probes, cand.size(), top3, hit / 3.0);
        }
    }
}
