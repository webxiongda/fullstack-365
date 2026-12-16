import java.util.*;

public class Day179Ttft {
    static long pct(List<Long> xs, double p) {
        List<Long> s = new ArrayList<>(xs);
        Collections.sort(s);
        int idx = (int) Math.ceil(p * s.size()) - 1;
        return s.get(Math.max(0, idx));
    }

    public static void main(String[] args) {
        long prefill = 800, network = 80, tpot = 25, outTokens = 200;
        long ttft = prefill + network;
        long total = ttft + tpot * (outTokens - 1);
        System.out.println("ttft=" + ttft + "ms total=" + total + "ms");

        // 8 个请求，4 个并发槽位，每个请求占用 1000ms
        List<Long> ttfts = new ArrayList<>();
        for (int i = 0; i < 8; i++) ttfts.add((i < 4 ? 0L : 1000L) + 80L);
        System.out.println("8 req / 4 slots: ttft=" + ttfts);
        System.out.printf("P50=%dms P95=%dms%n", pct(ttfts, 0.5), pct(ttfts, 0.95));

        List<Long> samples = new ArrayList<>();
        for (int i = 0; i < 18; i++) samples.add(300L);
        samples.add(4000L);
        samples.add(9000L);
        long avg = Math.round(samples.stream().mapToLong(Long::longValue).average().orElse(0));
        System.out.printf("samples avg=%dms P50=%dms P95=%dms%n", avg, pct(samples, 0.5), pct(samples, 0.95));
    }
}
