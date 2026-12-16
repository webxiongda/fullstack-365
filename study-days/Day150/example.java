import java.util.*;

public class Day150Judge {
    static String fakeJudge(String claim, int attempt) {
        if (claim.contains("30 天")) return "{\"verdict\":\"supported\"}";
        if (claim.contains("5 个工作日")) return "```json\n{\"verdict\":\"supported\"}\n```";
        return attempt == 1 ? "好的，我认为这条结论没问题" : "无法判断";
    }

    static String parseVerdict(String raw) {
        String s = raw.replace("```json", "").replace("```", "").trim();
        int i = s.indexOf("\"verdict\"");
        if (i < 0) return "invalid";
        return s.contains("supported") && !s.contains("unsupported") ? "supported" : "unsupported";
    }

    public static void main(String[] args) {
        List<String> claims = List.of("VIP 30 天内可退", "5 个工作日到账", "赠送优惠券");
        int supported = 0;
        for (String c : claims) {
            String v = parseVerdict(fakeJudge(c, 1));
            if (v.equals("invalid")) v = parseVerdict(fakeJudge(c, 2));
            if (v.equals("invalid")) v = "unsupported";
            System.out.println(c + " -> " + v);
            if (v.equals("supported")) supported++;
        }
        System.out.printf("faithfulness=%.2f (%d/%d)%n", (double) supported / claims.size(), supported, claims.size());
        String offTopic = "VIP 有专属客服和免运费券";
        String rel = parseVerdict("{\"verdict\":\"unsupported\"}");
        System.out.println("答案相关性: " + offTopic + " -> " + rel);
    }
}
