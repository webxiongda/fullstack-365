import java.util.*;

public class Day143TenantFilter {
    record Chunk(String id, String tenant, String role, double score) {}

    static List<String> search(String query, List<Chunk> all, String tenant, String role, boolean pre) {
        if (tenant == null || tenant.isBlank()) throw new IllegalArgumentException("tenant is required");
        List<Chunk> pool = all.stream()
            .filter(c -> c.tenant().equals(tenant) && (c.role().equals("member") || c.role().equals(role)))
            .toList();
        List<Chunk> ranked = new ArrayList<>(pre ? pool : all);
        ranked.sort((a, b) -> Double.compare(b.score(), a.score()));
        List<Chunk> top = ranked.subList(0, Math.min(3, ranked.size()));
        return top.stream().filter(c -> c.tenant().equals(tenant) && (c.role().equals("member") || c.role().equals(role)))
            .map(Chunk::id).toList();
    }

    public static void main(String[] args) {
        List<Chunk> all = List.of(
            new Chunk("a1", "acme", "member", 0.91),
            new Chunk("g3", "globex", "member", 0.88),
            new Chunk("a2", "acme", "admin", 0.85),
            new Chunk("a3", "acme", "member", 0.80));
        System.out.println("post-filter: " + search("报销规则 住宿", all, "acme", "member", false));
        System.out.println("pre-filter:  " + search("报销规则 住宿", all, "acme", "member", true));
        try {
            search("报销规则", all, null, "member", true);
        } catch (IllegalArgumentException e) {
            System.out.println("no tenant -> " + e.getMessage());
        }
    }
}
