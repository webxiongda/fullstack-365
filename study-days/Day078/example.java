import java.util.*;
import java.util.stream.*;

// 用 Java 复刻线上排障最常用的一条命令：
// awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -3
public class LogTop {
    // 一段 Nginx 访问日志：IP 方法 路径 状态码 耗时(ms)
    static final String LOG = """
            10.0.0.1 GET /api/chat 200 120
            10.0.0.2 GET /api/chat 200 95
            10.0.0.1 POST /api/upload 500 3020
            10.0.0.3 GET /api/kb 200 40
            10.0.0.1 GET /api/chat 200 110
            10.0.0.2 POST /api/upload 500 2980
            10.0.0.4 GET /health 200 2
            10.0.0.1 GET /api/kb 404 8
            10.0.0.2 GET /api/chat 200 101
            10.0.0.3 POST /api/upload 200 870
            """;

    record Line(String ip, String method, String path, int status, int ms) {}

    static Line parse(String s) {
        String[] f = s.trim().split("\\s+"); // 相当于 awk 按空白切列
        return new Line(f[0], f[1], f[2], Integer.parseInt(f[3]), Integer.parseInt(f[4]));
    }

    public static void main(String[] args) {
        List<Line> lines = LOG.lines().map(LogTop::parse).toList();
        System.out.println("总请求 " + lines.size()); // wc -l

        // 1. 访问最多的 IP：sort | uniq -c | sort -rn | head -3
        System.out.println("== Top3 IP ==");
        lines.stream().collect(Collectors.groupingBy(Line::ip, TreeMap::new, Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(3)
                .forEach(e -> System.out.println(e.getValue() + " " + e.getKey()));

        // 2. 5xx 集中在哪个接口：grep ' 5[0-9][0-9] ' | awk '{print $3}' | sort | uniq -c
        System.out.println("== 5xx 接口 ==");
        new TreeMap<>(lines.stream().filter(l -> l.status() >= 500)
                .collect(Collectors.groupingBy(Line::path, Collectors.counting())))
                .forEach((p, c) -> System.out.println(c + " " + p));

        // 3. 慢请求（>1000ms）：awk '$5 > 1000'
        System.out.println("== 慢请求 ==");
        lines.stream().filter(l -> l.ms() > 1000)
                .forEach(l -> System.out.println(l.ms() + "ms " + l.method() + " " + l.path()));

        // 4. 耗时 P90：sort -n 后取第 90% 位
        int[] ms = lines.stream().mapToInt(Line::ms).sorted().toArray();
        int p90 = ms[(int) Math.ceil(ms.length * 0.9) - 1];
        System.out.println("P90 = " + p90 + "ms");
    }
}
