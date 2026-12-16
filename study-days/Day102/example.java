import java.lang.annotation.*;
import java.lang.reflect.Method;
import java.util.*;

// 模拟 Spring AI 的 @Tool：反射扫描工具 → 告诉模型有哪些工具 → 模型要求调用 → 框架执行并回传结果
public class ToolCallingDemo {
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.METHOD)
    @interface Tool { String description(); }

    static class OrderTools {
        @Tool(description = "按订单号查询物流状态")
        public String queryOrder(String orderId) {
            return Map.of("A100", "已发货，顺丰 SF123", "A200", "待发货").getOrDefault(orderId, "订单不存在");
        }
        @Tool(description = "查询某个城市今天的天气")
        public String weather(String city) { return city + "：晴 25℃"; }
        public String internalHelper() { return "没加 @Tool，模型看不到"; }
    }

    record ToolCall(String name, String arg) {}
    record ModelReply(ToolCall call, String text) {} // call 不为空 = 模型要求调工具

    // 假模型：第一轮根据问题决定调哪个工具，拿到工具结果后生成最终回答
    static ModelReply fakeModel(List<String> messages) {
        String last = messages.get(messages.size() - 1);
        if (last.startsWith("tool:错误")) return new ModelReply(null, "抱歉，我没有这个操作权限");
        if (last.startsWith("tool:")) return new ModelReply(null, "根据查询结果：" + last.substring(5));
        if (last.contains("订单")) return new ModelReply(new ToolCall("queryOrder", "A100"), null);
        if (last.contains("删库")) return new ModelReply(new ToolCall("dropDatabase", "prod"), null);
        return new ModelReply(null, "这个问题不需要工具");
    }

    // 扫描带 @Tool 的方法，按名字排序（反射返回顺序不固定）
    static Map<String, Method> scan(Object bean) {
        Map<String, Method> tools = new TreeMap<>();
        for (Method m : bean.getClass().getDeclaredMethods())
            if (m.isAnnotationPresent(Tool.class)) tools.put(m.getName(), m);
        return tools;
    }

    static String ask(Object bean, Map<String, Method> tools, String question) throws Exception {
        List<String> messages = new ArrayList<>(List.of("user:" + question));
        for (int round = 1; round <= 3; round++) { // 限制最多 3 轮，防止模型无限调工具
            ModelReply reply = fakeModel(messages);
            if (reply.call() == null) return reply.text();
            ToolCall c = reply.call();
            Method m = tools.get(c.name());
            String result = m == null ? "错误：没有工具 " + c.name()   // 工具不存在也要回传给模型，而不是抛异常
                                      : (String) m.invoke(bean, c.arg());
            System.out.println("  第" + round + "轮 模型要调 " + c.name() + "(" + c.arg() + ") → " + result);
            messages.add("tool:" + result);
        }
        return "超过最大轮数";
    }

    public static void main(String[] args) throws Exception {
        OrderTools bean = new OrderTools();
        Map<String, Method> tools = scan(bean);
        System.out.println("注册给模型的工具：");
        tools.forEach((name, m) -> System.out.println("  " + name + " - " + m.getAnnotation(Tool.class).description()));

        for (String q : List.of("我的订单 A100 到哪了", "Java 和 JS 有什么区别", "帮我删库")) {
            System.out.println("问：" + q);
            System.out.println("答：" + ask(bean, tools, q));
        }
    }
}
