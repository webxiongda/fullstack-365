import java.util.*;

public class Day142Chunking {
    static List<String> fixed(String s, int size, int overlap) {
        List<String> out = new ArrayList<>();
        int start = 0;
        while (start < s.length()) {
            int end = Math.min(start + size, s.length());
            out.add(s.substring(start, end));
            if (end == s.length()) break;
            start += size - overlap;
        }
        return out;
    }

    static List<String> splitKeep(String s, String sep) {
        List<String> out = new ArrayList<>();
        int start = 0, idx;
        while ((idx = s.indexOf(sep, start)) >= 0) {
            out.add(s.substring(start, idx + sep.length()));
            start = idx + sep.length();
        }
        if (start < s.length()) out.add(s.substring(start));
        return out;
    }

    static List<String> recursive(String s, int max, String[] seps, int si) {
        s = s.trim();
        if (s.length() <= max) return List.of(s);
        if (si >= seps.length) return fixed(s, max, 0);
        List<String> out = new ArrayList<>();
        String cur = "";
        for (String piece : splitKeep(s, seps[si])) {
            piece = piece.trim();
            if (piece.isEmpty()) continue;
            if (cur.isEmpty()) cur = piece;
            else if ((cur + piece).length() <= max) cur = cur + piece;
            else { out.addAll(recursive(cur, max, seps, si + 1)); cur = piece; }
        }
        if (!cur.isEmpty()) out.addAll(recursive(cur, max, seps, si + 1));
        return out;
    }

    public static void main(String[] args) {
        System.out.println("fixed=" + fixed("abcdefghij", 4, 1));
        String doc = "退款说明。VIP 用户 30 天内可退。普通用户 7 天内可退。\n\n"
            + "发票说明。电子发票 3 个工作日内开出。纸质发票需联系客服。\n\n"
            + "配送说明。全国包邮。";
        List<String> parents = Arrays.stream(doc.split("\n\n")).toList();
        List<String> children = new ArrayList<>();
        for (String p : parents) for (String c : p.split("。")) if (!c.isBlank()) children.add(c + "。");
        List<String> chunks = recursive(doc, 30, new String[]{"\n\n", "。"}, 0);
        System.out.println("recursive=" + chunks);
        System.out.println("parents=" + parents.size() + " children=" + children.size());
        System.out.println("child[0]=" + children.get(0));
    }
}
