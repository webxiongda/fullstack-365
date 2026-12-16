import java.util.*;

public class Memory {
    record Msg(String role, String text) {
        int tokens() { return text.length(); } // 粗估：1 个汉字约 1 个 token，真实项目用 tokenizer 计算
    }

    // 规则摘要：从被挤出窗口的旧消息里抽出"用户事实"，真实项目里这一步交给模型做
    // maxTokens：摘要最多能占的 token，超出就截断，保证不突破总预算
    static String summarize(List<Msg> old, int maxTokens) {
        List<String> facts = old.stream()
                .filter(m -> m.role().equals("user") && m.text().startsWith("我"))
                .map(Msg::text).toList();
        String s = "早期对话摘要：" + String.join("；", facts);
        return s.length() <= maxTokens ? s : s.substring(0, Math.max(0, maxTokens - 1)) + "…";
    }

    // 组装发给模型的上下文：system 永远保留 + 摘要 + 从新到旧尽量多放最近的消息
    static List<Msg> build(Msg system, List<Msg> history, int budget) {
        int used = system.tokens();
        LinkedList<Msg> recent = new LinkedList<>();
        int i = history.size() - 1;
        for (; i >= 0; i--) {
            Msg m = history.get(i);
            if (used + m.tokens() > budget * 0.7) break; // 最近消息最多占预算的 70%，剩下的留给摘要
            used += m.tokens();
            recent.addFirst(m);
        }
        List<Msg> ctx = new ArrayList<>(List.of(system));
        if (i >= 0) ctx.add(new Msg("system", summarize(history.subList(0, i + 1), budget - used)));
        ctx.addAll(recent);
        return ctx;
    }

    static int total(List<Msg> ms) { return ms.stream().mapToInt(Msg::tokens).sum(); }

    public static void main(String[] args) {
        Msg system = new Msg("system", "你是简历助手");
        List<Msg> history = List.of(
                new Msg("user", "我叫张小明"),
                new Msg("assistant", "你好，有什么可以帮你"),
                new Msg("user", "我做了7年前端"),
                new Msg("assistant", "经验很丰富，想投什么岗位"),
                new Msg("user", "目标是大厂AI应用岗"),
                new Msg("assistant", "那项目要突出RAG和Agent"),
                new Msg("user", "帮我改一下项目经历"));
        int budget = 60;
        System.out.println("原始历史：" + history.size() + " 条，" + total(history) + " tokens，预算 " + budget);
        List<Msg> ctx = build(system, history, budget);
        for (Msg m : ctx) System.out.println("  [" + m.role() + "] " + m.text());
        System.out.println("压缩后：" + ctx.size() + " 条，" + total(ctx) + " tokens");
        // 只截断不摘要的话，"我叫张小明"这个事实就丢了
        boolean kept = ctx.stream().anyMatch(m -> m.text().contains("张小明"));
        System.out.println("名字还在上下文里：" + kept);
    }
}
