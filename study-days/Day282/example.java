import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

// 短链核心：号段发号器生成唯一 ID → Base62 编码成短码；同一长链重复提交返回同一短码
public class ShortUrl {
    static final String ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

    // 模拟数据库里的号段表：UPDATE id_segment SET max_id = max_id + step，每次领一段
    static final AtomicLong DB_MAX_ID = new AtomicLong(56_800_235_584L); // 从 62^6 起步，保证短码至少 7 位
    static final int STEP = 1000;
    static long cur = 0, max = -1;
    static int dbCalls = 0;

    static synchronized long nextId() {
        if (cur > max) {                       // 本地号段用完，才访问一次数据库
            long end = DB_MAX_ID.addAndGet(STEP);
            cur = end - STEP; max = end - 1; dbCalls++;
        }
        return cur++;
    }

    static String encode(long id) {            // 十进制 → 62 进制，和 Number.toString(36) 同理
        StringBuilder sb = new StringBuilder();
        do { sb.append(ALPHABET.charAt((int) (id % 62))); id /= 62; } while (id > 0);
        return sb.reverse().toString();
    }

    static long decode(String code) {
        long id = 0;
        for (char c : code.toCharArray()) id = id * 62 + ALPHABET.indexOf(c);
        return id;
    }

    static final Map<String, String> codeToUrl = new HashMap<>(); // 生产上是 MySQL 表 + Redis 缓存
    static final Map<String, String> urlToCode = new HashMap<>(); // 长链去重：对长链 MD5 建唯一索引

    static String shorten(String url) {
        String exist = urlToCode.get(url);
        if (exist != null) return exist;      // 重复提交返回同一个短码，避免浪费号
        String code = encode(nextId());
        codeToUrl.put(code, url); urlToCode.put(url, code);
        return code;
    }

    public static void main(String[] args) {
        System.out.println("62^6 = " + (long) Math.pow(62, 6) + "，62^7 = " + (long) Math.pow(62, 7));
        System.out.println("encode(0)=" + encode(0) + "，encode(61)=" + encode(61) + "，encode(62)=" + encode(62));
        String a = shorten("https://example.com/article/2026/system-design?from=wechat");
        String b = shorten("https://example.com/item/9527");
        String c = shorten("https://example.com/article/2026/system-design?from=wechat");
        System.out.println("短码 a=" + a + "，b=" + b + "，c=" + c + "，a 和 c 相同：" + a.equals(c));
        System.out.println("decode(" + b + ") = " + decode(b));
        System.out.println("访问 /" + b + " → 302 " + codeToUrl.get(b));
        System.out.println("访问 /zzzzzzz → " + codeToUrl.getOrDefault("zzzzzzz", "404（布隆过滤器先挡掉不存在的码）"));
        for (int i = 0; i < 2500; i++) nextId();   // 再发 2500 个号
        System.out.println("共发号 " + (2500 + 2) + " 个，只访问数据库 " + dbCalls + " 次");
    }
}
