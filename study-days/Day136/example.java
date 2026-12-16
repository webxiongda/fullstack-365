import java.util.*;

public class Day136Bm25 {
    static List<String> tokenize(String s) {
        List<String> out = new ArrayList<>();
        StringBuilder ascii = new StringBuilder();
        StringBuilder cjk = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c < 128 && Character.isLetterOrDigit(c)) {
                ascii.append(Character.toLowerCase(c));
                if (cjk.length() > 0) { addBigrams(cjk.toString(), out); cjk.setLength(0); }
            } else if (c >= 0x4e00 && c <= 0x9fff) {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                cjk.append(c);
            } else {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                if (cjk.length() > 0) { addBigrams(cjk.toString(), out); cjk.setLength(0); }
            }
        }
        if (ascii.length() > 0) out.add(ascii.toString());
        if (cjk.length() > 0) addBigrams(cjk.toString(), out);
        return out;
    }

    static void addBigrams(String s, List<String> out) {
        if (s.length() == 1) { out.add(s); return; }
        for (int i = 0; i < s.length() - 1; i++) out.add(s.substring(i, i + 2));
    }

    public static void main(String[] args) {
        List<String> docs = List.of(
            "ERR-4031 报错：先检查 API Key 是否过期",
            "退款申请提交后 1 到 3 个工作日到账",
            "ERR-4031 处理步骤：重新生成 API Key 再重试",
            "发票怎么开：电子发票 3 个工作日开出");
        List<List<String>> toks = docs.stream().map(Day136Bm25::tokenize).toList();
        List<String> q = tokenize("ERR-4031 怎么处理");
        System.out.println("query tokens=" + q);
        double k1 = 1.2, b = 0.75, avgdl = toks.stream().mapToInt(List::size).average().orElse(1);
        int N = docs.size();
        List<double[]> scored = new ArrayList<>();
        for (int i = 0; i < N; i++) {
            double score = 0;
            Map<String, Integer> tf = new HashMap<>();
            for (String t : toks.get(i)) tf.merge(t, 1, Integer::sum);
            for (String term : new HashSet<>(q)) {
                int n = 0;
                for (List<String> d : toks) if (d.contains(term)) n++;
                if (n == 0) continue;
                double idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
                int f = tf.getOrDefault(term, 0);
                if (f == 0) continue;
                double len = toks.get(i).size();
                score += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * len / avgdl));
            }
            scored.add(new double[]{i, score});
        }
        scored.sort((x, y) -> Double.compare(y[1], x[1]));
        for (int i = 0; i < 2; i++) System.out.printf("doc%d score=%.2f%n", (int) scored.get(i)[0], scored.get(i)[1]);
    }
}
