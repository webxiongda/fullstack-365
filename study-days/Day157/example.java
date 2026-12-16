import java.util.*;

public class Day157Context {
    record Chunk(String id, double score, int tokens, String dupOf) {}

    public static void main(String[] args) {
        int budget = 110;
        int used = 20 + 10 + 15; // system + 当前问题 + 按意图选的 1 个工具
        List<String> picked = new ArrayList<>(List.of("system", "question", "tool"));

        List<Chunk> raw = List.of(
            new Chunk("c1", 0.82, 25, null),
            new Chunk("c2", 0.78, 25, "c1"),
            new Chunk("c3", 0.31, 20, null),
            new Chunk("c4", 0.65, 20, null));
        Set<String> seen = new HashSet<>();
        List<Chunk> chunks = new ArrayList<>();
        for (Chunk c : raw) {
            if (c.score() < 0.5 || c.dupOf() != null) continue;
            if (seen.add(c.dupOf() == null ? c.id() : c.dupOf())) chunks.add(c);
        }
        int chunkTokens = chunks.stream().mapToInt(Chunk::tokens).sum();
        used += chunkTokens;
        picked.add("chunks=" + chunks.size());

        int memory = 0, history = 0;
        for (int i = 0; i < 3; i++) {
            if (used + 15 > budget) break;
            used += 15;
            memory++;
        }
        for (int i = 0; i < 2; i++) {
            if (used + 15 > budget) break;
            used += 15;
            history++;
        }
        System.out.println("kept: " + picked + " memory=" + memory + " history=" + history);
        System.out.println("used=" + used + "/" + budget);
        System.out.println("dropped: duplicate c2, low-score c3, old history");
    }
}
