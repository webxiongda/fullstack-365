import java.util.*;
import java.util.function.Function;

public class Planner {
    // 计划里的一个子任务：名字、依赖哪些任务、调用哪个工具
    record Task(String name, List<String> deps, Function<Map<String, String>, String> tool) {}

    static int logisticsCalls = 0; // 模拟物流接口第一次超时

    // 按依赖关系分层（拓扑排序 Kahn 算法）：入度 = 还没完成的依赖个数，入度为 0 的进入当前层
    static List<List<Task>> layers(List<Task> plan) {
        Map<String, Integer> indeg = new LinkedHashMap<>();
        plan.forEach(t -> indeg.put(t.name(), t.deps().size()));
        List<List<Task>> result = new ArrayList<>();
        int doneCount = 0;
        while (doneCount < plan.size()) {
            List<Task> layer = plan.stream().filter(t -> indeg.get(t.name()) == 0).toList();
            if (layer.isEmpty()) throw new IllegalStateException("计划里有环，无法执行");
            for (Task t : layer) {
                indeg.put(t.name(), -1); // 标记已完成
                // 依赖它的任务入度减 1
                for (Task d : plan) if (d.deps().contains(t.name())) indeg.merge(d.name(), -1, Integer::sum);
            }
            doneCount += layer.size();
            result.add(layer);
        }
        return result;
    }

    // 执行单个任务：失败重试 1 次，还失败就把错误写进结果，不让整个计划崩掉
    static String exec(Task t, Map<String, String> ctx) {
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                return t.tool().apply(ctx);
            } catch (RuntimeException e) {
                System.out.println("  " + t.name() + " 第 " + attempt + " 次失败：" + e.getMessage());
            }
        }
        return "失败";
    }

    public static void main(String[] args) {
        // 用户问题："我的订单到哪了？有没有能用的优惠券？" —— 规划器拆成 4 步
        List<Task> plan = List.of(
                new Task("查订单", List.of(), c -> "订单#1001"),
                new Task("查优惠券", List.of(), c -> "满100减10"),
                new Task("查物流", List.of("查订单"), c -> {
                    if (++logisticsCalls == 1) throw new RuntimeException("超时");
                    return c.get("查订单") + " 已到深圳";
                }),
                new Task("写回复", List.of("查物流", "查优惠券"),
                        c -> c.get("查物流") + "；可用券：" + c.get("查优惠券")));

        Map<String, String> ctx = new LinkedHashMap<>(); // 任务之间共享的结果
        List<List<Task>> ls = layers(plan);
        for (int i = 0; i < ls.size(); i++) {
            List<String> names = ls.get(i).stream().map(Task::name).toList();
            System.out.println("第 " + (i + 1) + " 层（可并行）：" + names);
            // 演示版同层先串行执行，方便看清顺序；真实执行器用 CompletableFuture.allOf 并行（今天的任务就是改成并行）
            for (Task t : ls.get(i)) ctx.put(t.name(), exec(t, ctx));
        }
        System.out.println("最终回复：" + ctx.get("写回复"));

        // 规划出错：A 依赖 B，B 又依赖 A
        try {
            layers(List.of(new Task("A", List.of("B"), c -> ""), new Task("B", List.of("A"), c -> "")));
        } catch (IllegalStateException e) {
            System.out.println("校验计划：" + e.getMessage());
        }
    }
}
