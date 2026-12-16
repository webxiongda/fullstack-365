import java.util.*;

// 用纯 JDK 模拟 Spring AI 的核心设计：ChatClient（流式 API）→ ChatModel（厂商实现），模型由配置决定
public class MiniChatClient {
    record Options(String model, double temperature) {
        // 请求级参数覆盖默认参数，没传的字段沿用默认值（演示约定：model 为 null、temperature 为负数表示"没传"）
        Options merge(Options o) {
            if (o == null) return this;
            return new Options(o.model != null ? o.model : model, o.temperature >= 0 ? o.temperature : temperature);
        }
    }
    record Prompt(String system, String user, Options options) {}

    // 每个厂商实现同一个接口，业务代码只依赖接口
    interface ChatModel { String call(Prompt p); }
    static class DeepSeekModel implements ChatModel {
        public String call(Prompt p) { return "[deepseek/" + p.options().model() + " t=" + p.options().temperature() + "] 回答：" + p.user(); }
    }
    static class QwenModel implements ChatModel {
        public String call(Prompt p) { return "[qwen/" + p.options().model() + " t=" + p.options().temperature() + "] 回答：" + p.user(); }
    }

    // 模拟自动配置：读配置项，决定创建哪个 ChatModel（相当于 starter 做的事）
    static ChatModel autoConfigure(Map<String, String> props) {
        return switch (props.get("ai.provider")) {
            case "deepseek" -> new DeepSeekModel();
            case "qwen" -> new QwenModel();
            default -> throw new IllegalStateException("未知厂商：" + props.get("ai.provider"));
        };
    }

    // ChatClient：持有默认 system 和默认参数，提供链式调用
    static class ChatClient {
        private final ChatModel model; private final String defaultSystem; private final Options defaults;
        ChatClient(ChatModel model, String defaultSystem, Options defaults) { this.model = model; this.defaultSystem = defaultSystem; this.defaults = defaults; }
        Spec prompt() { return new Spec(); }
        class Spec {
            private String user; private Options opts;
            Spec user(String u) { this.user = u; return this; }
            Spec options(Options o) { this.opts = o; return this; }
            String content() { return model.call(new Prompt(defaultSystem, user, defaults.merge(opts))); }
        }
    }

    static ChatClient build(Map<String, String> props) {
        Options defaults = new Options(props.get("ai.model"), Double.parseDouble(props.get("ai.temperature")));
        return new ChatClient(autoConfigure(props), "你是 Java 老师，回答简洁", defaults);
    }

    public static void main(String[] args) {
        Map<String, String> dev = Map.of("ai.provider", "deepseek", "ai.model", "deepseek-flash", "ai.temperature", "0.7");
        ChatClient client = build(dev);
        System.out.println(client.prompt().user("什么是 Bean").content());
        // 单次请求覆盖参数：只改 temperature，model 沿用默认
        System.out.println(client.prompt().user("出 3 道面试题").options(new Options(null, 0.2)).content());

        // 换厂商：只改配置，业务代码一行不动
        Map<String, String> prod = Map.of("ai.provider", "qwen", "ai.model", "qwen-plus", "ai.temperature", "0.3");
        System.out.println(build(prod).prompt().user("什么是 Bean").content());

        try {
            build(Map.of("ai.provider", "unknown", "ai.model", "x", "ai.temperature", "0"));
        } catch (IllegalStateException e) {
            System.out.println("启动失败：" + e.getMessage());
        }
    }
}
