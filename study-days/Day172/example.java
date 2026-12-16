import java.util.List;

public class Day172Trace {
    record Span(String id, String parent, String name, int ms, int tokens) {}

    public static void main(String[] args) {
        var spans = List.of(
            new Span("s1", null, "run", 1200, 0),
            new Span("s2", "s1", "llm.plan", 400, 800),
            new Span("s3", "s1", "tool.queryOrder", 120, 0),
            new Span("s4", "s1", "llm.answer", 650, 1200));
        int tokens = 0;
        for (Span span : spans) {
            System.out.println((span.parent() == null ? "" : "  ") + span.name() + " " + span.ms() + "ms " + span.tokens() + "tok");
            tokens += span.tokens();
        }
        System.out.println("trace total=1200ms, tokens=" + tokens);
        System.out.println("replay: s1 -> s2 -> s3 -> s4");
    }
}
