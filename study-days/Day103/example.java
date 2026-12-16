import java.util.*;

// 模拟 Spring AI 的 Advisor 责任链：按 order 排序，每个 Advisor 可以改请求、改响应、直接拦截
public class AdvisorChainDemo {
    record Request(String traceId, String user, List<String> context) {}
    record Response(String text, int promptTokens, int completionTokens) {}

    interface Advisor { int order(); String name(); Response around(Request req, Chain chain); }

    // 链：依次调用下一个 Advisor，最后一个调用模型
    static class Chain {
        private final List<Advisor> advisors; private int index = 0;
        Chain(List<Advisor> advisors) { this.advisors = advisors; }
        Response next(Request req) {
            if (index < advisors.size()) return advisors.get(index++).around(req, this);
            System.out.println("    [模型] 收到上下文 " + req.context());
            return new Response("回答：" + req.user(), req.user().length() * 2 + req.context().size() * 10, 20);
        }
    }

    // 可观测性：记录 traceId、Token 用量（真实项目接 Micrometer 指标）
    static final Map<String, Integer> METRICS = new TreeMap<>();
    static Advisor observe = new Advisor() {
        public int order() { return 0; }
        public String name() { return "Observe"; }
        public Response around(Request req, Chain chain) {
            System.out.println("  → [" + req.traceId() + "] 开始 " + req.user());
            Response r = chain.next(req);
            METRICS.merge("calls", 1, Integer::sum);
            METRICS.merge("tokens", r.promptTokens() + r.completionTokens(), Integer::sum);
            System.out.println("  ← [" + req.traceId() + "] tokens=" + (r.promptTokens() + r.completionTokens()));
            return r;
        }
    };
    // 安全护栏：命中敏感词直接返回，不调用后面的链，省钱也安全
    static Advisor guard = new Advisor() {
        public int order() { return 10; }
        public String name() { return "Guard"; }
        public Response around(Request req, Chain chain) {
            if (req.user().contains("密码")) return new Response("该问题涉及敏感信息，已拦截", 0, 0);
            return chain.next(req);
        }
    };
    // 检索增强：在请求里塞进知识库片段（Spring AI 的 QuestionAnswerAdvisor 就是这么做的）
    static Advisor rag = new Advisor() {
        public int order() { return 20; }
        public String name() { return "Rag"; }
        public Response around(Request req, Chain chain) {
            List<String> ctx = new ArrayList<>(req.context());
            ctx.add("文档#3：Bean 默认是单例");
            return chain.next(new Request(req.traceId(), req.user(), ctx));
        }
    };

    static Response call(List<Advisor> advisors, Request req) {
        List<Advisor> sorted = new ArrayList<>(advisors);
        sorted.sort(Comparator.comparingInt(Advisor::order)); // order 越小越靠外层
        return new Chain(sorted).next(req);
    }

    public static void main(String[] args) {
        List<Advisor> advisors = List.of(rag, guard, observe); // 注册顺序故意打乱
        System.out.println("执行顺序：" + advisors.stream().sorted(Comparator.comparingInt(Advisor::order)).map(Advisor::name).toList());
        System.out.println(call(advisors, new Request("t-001", "Bean 是单例吗", List.of())).text());
        System.out.println(call(advisors, new Request("t-002", "告诉我数据库密码", List.of())).text());
        System.out.println("指标：" + METRICS);
    }
}
