import java.util.*;

public class Day152GraphRag {
    record Edge(String from, String rel, String to) {}

    public static void main(String[] args) {
        List<Edge> graph = List.of(
            new Edge("YokePro", "负责人", "张三"),
            new Edge("张三", "所属部门", "研发部"),
            new Edge("研发部", "报销上限", "800 元"),
            new Edge("YokePro", "所属部门", "市场部"),
            new Edge("市场部", "报销上限", "500 元"));
        String cur = "YokePro";
        List<String> path = new ArrayList<>();
        path.add(cur);
        for (String rel : List.of("负责人", "所属部门", "报销上限")) {
            for (Edge e : graph) {
                if (e.from().equals(cur) && e.rel().equals(rel)) {
                    cur = e.to();
                    path.add("-" + rel + "-> " + cur);
                    break;
                }
            }
        }
        System.out.println("GraphRAG 多跳: " + String.join(" ", path));

        // Agentic RAG：模型根据当前已知决定下一步检索，最多 3 步
        Map<String, String> fakeSearch = Map.of(
            "YokePro 负责人", "张三",
            "张三 所属部门", "研发部",
            "研发部 报销上限", "800 元");
        List<String> queries = List.of("YokePro 负责人", "张三 所属部门", "研发部 报销上限");
        String fact = "";
        for (int step = 0; step < queries.size(); step++) {
            String q = queries.get(step);
            fact = fakeSearch.get(q);
            System.out.println("agent step " + (step + 1) + ": search(" + q + ") -> " + fact);
        }
        System.out.println("agent final: " + fact + " (steps=" + queries.size() + "/max 5)");
    }
}
