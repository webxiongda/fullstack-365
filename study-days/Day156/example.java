import java.util.*;

public class Day156Summary {
    record Msg(String role, String text, int tokens) {}

    static class Conv {
        List<Msg> history = new ArrayList<>();
        String summary = "";
        int cursor = 0;
        List<String> log = new ArrayList<>();

        void addTurn(String user, String assistant) {
            history.add(new Msg("user", user, 20));
            history.add(new Msg("assistant", assistant, 20));
            int total = history.stream().mapToInt(Msg::tokens).sum();
            if (total > 100) { // 阈值：预算 125 的 80%
                int keepFrom = Math.max(cursor, history.size() - 4); // 最近 2 轮保留原文
                if (keepFrom > cursor) {
                    log.add("带旧摘要=" + !summary.isEmpty() + " 新消息数=" + (keepFrom - cursor));
                    summary = "目标:买 YokePro; 约束:预算 3 万/对接飞书; 已确认:"
                        + (summary.isEmpty() ? "方案 A" : "方案 A, 发票");
                    cursor = keepFrom;
                }
            }
        }
    }

    public static void main(String[] args) {
        Conv c = new Conv();
        c.addTurn("我想买 YokePro，预算 3 万以内", "好的，预算 3 万");
        c.addTurn("要能对接飞书", "支持对接飞书");
        c.addTurn("还有别的吗", "还可以对接企业微信");
        c.addTurn("那就买 A 吧", "已确认 A 方案");
        c.addTurn("发票怎么开", "电子发票 3 个工作日");
        System.out.println("模型调用记录: " + c.log);
        System.out.println("全量历史仍有 " + c.history.size() + " 条消息");
        System.out.println("摘要: " + c.summary);
    }
}
