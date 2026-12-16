import java.util.*;

public class Day155Trim {
    record Msg(String role, String content, int tokens) {}

    static List<Msg> trim(List<Msg> all, int budget) {
        Msg system = all.get(0);
        List<List<Msg>> turns = new ArrayList<>();
        List<Msg> cur = null;
        for (int i = 1; i < all.size(); i++) {
            Msg m = all.get(i);
            if (m.role().equals("user")) { cur = new ArrayList<>(); turns.add(cur); }
            cur.add(m);
        }
        int used = system.tokens();
        List<List<Msg>> keep = new ArrayList<>();
        for (int i = turns.size() - 1; i >= 0; i--) {
            int t = turns.get(i).stream().mapToInt(Msg::tokens).sum();
            if (i == turns.size() - 1 || used + t <= budget) {
                keep.add(0, turns.get(i));
                used += t;
            } else break;
        }
        List<Msg> out = new ArrayList<>();
        out.add(system);
        for (List<Msg> t : keep) out.addAll(t);
        return out;
    }

    public static void main(String[] args) {
        List<Msg> all = List.of(
            new Msg("system", "你是 YokeAgent 助手", 20),
            new Msg("user", "查订单 A1024", 10),
            new Msg("assistant", "tool_call: queryOrder", 10),
            new Msg("tool", "status=PAID", 15),
            new Msg("assistant", "订单已支付", 10),
            new Msg("user", "那能退款吗", 10),
            new Msg("assistant", "30 天内可退", 10),
            new Msg("user", "怎么退", 10));
        for (int budget : new int[]{100, 70, 40}) {
            List<String> roles = trim(all, budget).stream().map(Msg::role).toList();
            System.out.println("budget=" + budget + " roles=" + roles);
        }
    }
}
