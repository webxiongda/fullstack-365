import java.util.*;

public class Day121ToolCall {
    record ToolCall(String name, Map<String, String> args) {}

    static ToolCall fakeLlm(String user) {
        return user.contains("订单") ? new ToolCall("queryOrder", Map.of("orderId", "A1024")) : null;
    }

    static String execute(ToolCall call) {
        if (!call.name().equals("queryOrder")) return "{\"error\":\"UNKNOWN_TOOL\"}";
        return "{\"orderId\":\"" + call.args().get("orderId") + "\",\"status\":\"PAID\"}";
    }

    public static void main(String[] args) {
        for (String user : List.of("帮我查订单 A1024", "今天天气怎么样")) {
            System.out.println("user: " + user);
            ToolCall call = fakeLlm(user);
            if (call == null) {
                System.out.println("assistant: 直接回答，不调用工具");
                continue;
            }
            System.out.println("assistant -> tool_call: " + call.name() + call.args());
            System.out.println("tool -> " + execute(call));
            System.out.println("assistant -> 第二轮汇总: 订单 A1024 已支付");
        }
    }
}
