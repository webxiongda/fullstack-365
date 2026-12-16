import java.util.*;
import java.util.regex.*;

public class Day145Citations {
    record Source(String title, String text) {}

    static List<String> check(String answer, List<Source> sources) {
        List<String> bad = new ArrayList<>();
        Matcher m = Pattern.compile("\\[(\\d+)\\]").matcher(answer);
        List<Integer> cited = new ArrayList<>();
        while (m.find()) cited.add(Integer.parseInt(m.group(1)));
        if (cited.isEmpty()) return List.of("无引用");
        for (int n : cited) if (n < 1 || n > sources.size()) bad.add("引用越界 [" + n + "]");
        Matcher num = Pattern.compile("(\\d+)\\s*个工作日").matcher(answer);
        while (num.find()) {
            boolean found = sources.stream().anyMatch(s -> s.text().contains(num.group(1) + " 个工作日"));
            if (!found) bad.add("数字不符 " + num.group(1) + " 个工作日");
        }
        return bad;
    }

    public static void main(String[] args) {
        List<Source> sources = List.of(
            new Source("退款制度", "VIP 用户 30 天内可以退款，5 个工作日到账"),
            new Source("发票制度", "电子发票 3 个工作日开出"));
        String a1 = "VIP 用户 30 天内可以退款[1]。5 个工作日到账[1]。";
        String a2 = "退款不收手续费[5]。";
        String a3 = "退款 7 个工作日到账[1]。";
        System.out.println("a1 -> " + check(a1, sources));
        System.out.println("a2 -> " + check(a2, sources));
        System.out.println("a3 -> " + check(a3, sources));
        double topScore = 0.12;
        System.out.println(topScore < 0.5 ? "拒绝回答: 不知道：知识库里没有找到相关内容。" : "调用模型生成");
    }
}
