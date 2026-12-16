import java.util.*;

public class Day180TraceStory {
    record Span(String name, long ms) {}

    public static void main(String[] args) {
        List<Span> spans = List.of(
            new Span("auth", 1), new Span("session", 12), new Span("rewrite", 180),
            new Span("bm25", 35), new Span("vector", 48), new Span("rrf", 5),
            new Span("rerank", 65), new Span("context", 20), new Span("gateway.prefill", 343));
        long ttft = spans.stream().mapToLong(Span::ms).sum();
        long decode = 4508;
        System.out.println("TTFT=" + ttft + "ms total=" + (ttft + decode) + "ms");
        spans.stream().sorted((a, b) -> Long.compare(b.ms(), a.ms())).limit(3)
            .forEach(s -> System.out.printf("  %s %dms %.0f%%%n", s.name(), s.ms(), s.ms() * 100.0 / ttft));
        System.out.println("验收四类数据: 效果 intent=0.92 recall@5=0.86 | 体验 TTFT_P95=1.2s | 成本 0.012元/次 | 业务 人工工单-18%");
        System.out.println("灰度: 5% -> 20% -> 50% -> 100%，超阈值关开关回滚原流程");
    }
}
