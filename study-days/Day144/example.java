import java.util.*;

public class Day144Rewrite {
    static Map<String, String> docs = new LinkedHashMap<>();
    static {
        docs.put("d1", "YokePro 会员 30 天内可退款 退款 5 个工作日返还");
        docs.put("d2", "YokePro 会员价格 每月 39 元");
        docs.put("d3", "YokePro 会员支持多设备同时登录");
        docs.put("d4", "退款到账时间一般为 5 个工作日");
        docs.put("d5", "发票开具后 3 个工作日发送邮箱");
    }

    static List<String> tokens(String s) {
        List<String> out = new ArrayList<>();
        StringBuilder ascii = new StringBuilder(), cjk = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c < 128 && Character.isLetterOrDigit(c)) ascii.append(Character.toLowerCase(c));
            else if (c >= 0x4e00 && c <= 0x9fff) {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                cjk.append(c);
            } else {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                if (cjk.length() > 0) { for (int i = 0; i < cjk.length() - 1; i++) out.add(cjk.substring(i, i + 2)); cjk.setLength(0); }
            }
        }
        if (ascii.length() > 0) out.add(ascii.toString());
        if (cjk.length() > 0) for (int i = 0; i < cjk.length() - 1; i++) out.add(cjk.substring(i, i + 2));
        return out;
    }

    static List<String> search(String q) {
        Set<String> qt = new HashSet<>(tokens(q));
        List<Map.Entry<String, Integer>> scored = new ArrayList<>();
        for (var e : docs.entrySet()) {
            int hit = 0;
            for (String t : new HashSet<>(tokens(e.getValue()))) if (qt.contains(t)) hit++;
            if (hit > 0) scored.add(Map.entry(e.getKey(), hit));
        }
        scored.sort((a, b) -> b.getValue() - a.getValue());
        return scored.stream().map(Map.Entry::getKey).toList();
    }

    static List<String> rrf(int k, List<List<String>> lists) {
        Map<String, Double> m = new HashMap<>();
        for (List<String> l : lists) for (int i = 0; i < l.size(); i++) m.merge(l.get(i), 1.0 / (k + i + 1), Double::sum);
        return m.entrySet().stream().sorted((a, b) -> Double.compare(b.getValue(), a.getValue())).map(Map.Entry::getKey).toList();
    }

    public static void main(String[] args) {
        String raw = "那它能退吗，多久到账？";
        String rewritten = "YokePro 会员能退款吗 退款多久到账";
        System.out.println("raw top=" + search(raw));
        System.out.println("rewritten top=" + search(rewritten));
        List<List<String>> lists = List.of(search("YokePro 会员 退款"), search("退款多久到账"), search("YokePro 会员 价格"));
        System.out.println("rrf top3=" + rrf(60, lists).stream().limit(3).toList());
    }
}
