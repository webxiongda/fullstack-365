import java.util.*;

// AI 对话平台两个核心算法：① 按 Token 预算截断上下文（保留 system + 摘要 + 最近几轮）② 按问题难度和用户套餐路由模型
public class ChatContext {
    record Msg(String role, String content) {}

    // 粗估 Token：中文约 1 字 1 Token，英文约 4 字符 1 Token；生产用厂商的 tokenizer
    static int tokens(String s) {
        int cn = 0, other = 0;
        for (char c : s.toCharArray()) if (c >= 0x4e00 && c <= 0x9fff) cn++; else other++;
        return cn + (other + 3) / 4 + 4;                          // +4 是每条消息的角色等固定开销
    }

    // budget 是整个上下文的预算：先扣掉 system 和摘要，剩下的从最新往前按"轮"（user + assistant 两条）装，装不下就停；丢掉的旧轮次用摘要代替
    static List<Msg> fit(Msg system, List<Msg> history, int budget) {
        Msg summary = new Msg("system", "前情摘要：用户在准备系统设计面试，已讨论短链和 Feed");
        int used = tokens(system.content()) + tokens(summary.content());
        Deque<Msg> kept = new ArrayDeque<>();
        int i = history.size() - 2;
        for (; i >= 0; i -= 2) {                                   // 一次退一整轮，避免只剩回答没有问题
            int t = tokens(history.get(i).content()) + tokens(history.get(i + 1).content());
            if (used + t > budget) break;
            used += t; kept.addFirst(history.get(i + 1)); kept.addFirst(history.get(i));
        }
        List<Msg> out = new ArrayList<>(List.of(system));
        if (i >= 0) out.add(summary);                              // 有轮次被丢掉才加摘要
        out.addAll(kept);
        return out;
    }

    // 路由：免费用户 + 简单问题走便宜模型；长上下文或代码 / 推理类走强模型
    static String route(String plan, String question, int ctxTokens) {
        boolean hard = question.contains("设计") || question.contains("代码") || question.length() > 60;
        if (ctxTokens > 6000) return "long-ctx-model（长上下文）";
        if (hard && plan.equals("pro")) return "strong-model（强模型，示意价 ¥0.02 / 千 Token）";
        if (hard) return "mid-model（免费用户的难题，降一档）";
        return "cheap-model（便宜模型，示意价 ¥0.001 / 千 Token）";
    }

    public static void main(String[] args) {
        Msg sys = new Msg("system", "你是系统设计面试教练，回答先给结论再给细节。");
        List<Msg> history = new ArrayList<>();
        String[][] turns = {
            {"user", "短链系统怎么估算 QPS？"}, {"assistant", "先从日活和人均写入算出每天写入量，再除以十万秒，峰值乘三。"},
            {"user", "Feed 流推模式和拉模式怎么选？"}, {"assistant", "普通用户推，大 V 拉，读的时候合并。"},
            {"user", "IM 消息怎么保证不丢不重？"}, {"assistant", "客户端 msgId 去重，服务端会话内 seq 递增，缺口按 seq 补拉。"},
        };
        for (String[] t : turns) history.add(new Msg(t[0], t[1]));
        int all = tokens(sys.content()) + history.stream().mapToInt(m -> tokens(m.content())).sum();
        System.out.println("完整历史 " + (history.size() + 1) + " 条，约 " + all + " Token");

        List<Msg> ctx = fit(sys, history, 100);                   // 整个上下文（system + 摘要 + 历史）共 100 Token 预算
        int used = ctx.stream().mapToInt(m -> tokens(m.content())).sum();
        System.out.println("预算 100 Token → 发送 " + ctx.size() + " 条，约 " + used + " Token：");
        ctx.forEach(m -> System.out.println("  [" + m.role() + "] " + m.content()));

        System.out.println("路由① free  \"你好\" → " + route("free", "你好", 300));
        System.out.println("路由② pro   \"设计一个秒杀系统\" → " + route("pro", "设计一个秒杀系统", 800));
        System.out.println("路由③ free  \"写段代码\" → " + route("free", "写段代码实现 LRU", 800));
        System.out.println("路由④ pro   上传长文档 → " + route("pro", "总结这份文档", 9000));
    }
}
