import java.util.*;

// 拆分方案体检：每张表只能归一个服务写（数据自治）、服务之间不能循环依赖、同步调用链不能太深
public class SplitCheck {
    record Plan(String name, Map<String, List<String>> writes, Map<String, List<String>> calls) {}

    static List<String> check(Plan p) {
        List<String> issues = new ArrayList<>();
        // 1. 数据归属：一张表被多个服务写 = 共享数据库，拆了等于没拆
        Map<String, List<String>> owners = new TreeMap<>();
        new TreeMap<>(p.writes).forEach((svc, tables) -> tables.forEach(t -> owners.computeIfAbsent(t, k -> new ArrayList<>()).add(svc)));
        owners.forEach((t, svcs) -> { if (svcs.size() > 1) issues.add("表 " + t + " 被 " + svcs + " 同时写"); });
        // 2. 循环依赖：DFS 找环，有环就没法独立发布
        Set<String> visiting = new HashSet<>(), visited = new HashSet<>();
        for (String s : new TreeSet<>(p.calls.keySet())) dfs(s, p.calls, visiting, visited, new ArrayDeque<>(), issues);
        // 3. 调用链深度：同步链路越长，可用性越差（每跳 99.9% 时 5 跳只剩约 99.5%）
        for (String s : new TreeSet<>(p.calls.keySet())) {
            int d = depth(s, p.calls, new HashSet<>());
            if (d > 3) issues.add("从 " + s + " 出发同步调用 " + d + " 层");
        }
        return issues;
    }

    static void dfs(String s, Map<String, List<String>> g, Set<String> visiting, Set<String> visited, Deque<String> path, List<String> issues) {
        if (visited.contains(s)) return;
        if (visiting.contains(s)) {
            List<String> cycle = new ArrayList<>(path); Collections.reverse(cycle);
            issues.add("循环依赖：" + String.join(" → ", cycle.subList(cycle.indexOf(s), cycle.size())) + " → " + s);
            return;
        }
        visiting.add(s); path.push(s);
        for (String n : g.getOrDefault(s, List.of())) dfs(n, g, visiting, visited, path, issues);
        path.pop(); visiting.remove(s); visited.add(s);
    }

    static int depth(String s, Map<String, List<String>> g, Set<String> seen) {
        if (!seen.add(s)) return 0; // 遇到环就停，环已经在上面报过
        int max = 0;
        for (String n : g.getOrDefault(s, List.of())) max = Math.max(max, depth(n, g, new HashSet<>(seen)));
        return max + 1;
    }

    public static void main(String[] args) {
        // 方案 A：按技术分层拆（错误示范）
        Plan a = new Plan("按技术分层拆",
            Map.of("用户服务", List.of("user"), "订单服务", List.of("order", "quota"), "AI 服务", List.of("quota", "chat_log")),
            Map.of("网关", List.of("订单服务"), "订单服务", List.of("AI 服务"), "AI 服务", List.of("用户服务", "订单服务"), "用户服务", List.of()));
        // 方案 B：按业务能力拆，配额归计费服务，AI 服务通过 MQ 异步上报用量
        Plan b = new Plan("按业务能力拆",
            Map.of("用户服务", List.of("user"), "计费服务", List.of("quota", "order"), "AI 服务", List.of("chat_log")),
            Map.of("网关", List.of("AI 服务"), "AI 服务", List.of("计费服务", "用户服务"), "计费服务", List.of(), "用户服务", List.of()));
        for (Plan p : List.of(a, b)) {
            List<String> issues = check(p);
            System.out.println(p.name() + "：" + (issues.isEmpty() ? "通过" : issues.size() + " 个问题"));
            issues.forEach(i -> System.out.println("  - " + i));
        }
    }
}
