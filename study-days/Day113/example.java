import java.util.*;
import java.util.function.Function;

public class ReactAgent {
    // 模型每一步的决策：要么调用工具（action + input），要么给最终答案（answer）
    record Step(String thought, String action, String input, String answer) {}

    // 工具注册表：名字 -> 函数，相当于前端的 { [name]: fn }
    static final Map<String, Function<String, String>> TOOLS = new LinkedHashMap<>();
    static {
        TOOLS.put("weather", city -> Map.of("深圳", "28", "北京", "12").getOrDefault(city, "未知城市"));
        TOOLS.put("calc", expr -> {
            String[] p = expr.split("-");
            return String.valueOf(Integer.parseInt(p[0].trim()) - Integer.parseInt(p[1].trim()));
        });
    }

    // 用固定规则代替大模型：看已有的观察结果，决定下一步（真实项目里这里是一次 LLM 调用）
    static Step decide(String question, List<String> obs) {
        return switch (obs.size()) {
            case 0 -> new Step("要比较两地，先查深圳气温", "weather", "深圳", null);
            case 1 -> new Step("再查北京气温", "weather", "北京", null);
            case 2 -> new Step("两个数都有了，算差值", "calc", obs.get(0) + " - " + obs.get(1), null);
            default -> new Step("信息够了，直接回答", null, null, "深圳比北京高 " + obs.get(2) + " 度");
        };
    }

    // ReAct 主循环：Thought → Action → Observation，直到给出答案或超过最大步数
    static String run(String question, int maxSteps) {
        List<String> obs = new ArrayList<>();
        for (int i = 1; i <= maxSteps; i++) {
            Step s = decide(question, obs);
            System.out.println("[" + i + "] Thought: " + s.thought());
            if (s.answer() != null) return s.answer();
            Function<String, String> tool = TOOLS.get(s.action());
            // 工具不存在也不抛异常，把错误当成观察结果喂回去，让模型自己纠正
            String o = tool == null ? "错误：没有工具 " + s.action() : tool.apply(s.input());
            System.out.println("    Action: " + s.action() + "(" + s.input() + ")");
            System.out.println("    Observation: " + o);
            obs.add(o);
        }
        return "超过最大步数 " + maxSteps + "，停止并返回已知信息";
    }

    public static void main(String[] args) {
        System.out.println("== maxSteps = 6 ==");
        System.out.println("Final: " + run("深圳比北京高几度？", 6));
        System.out.println("== maxSteps = 2 ==");
        System.out.println("Final: " + run("深圳比北京高几度？", 2));
    }
}
