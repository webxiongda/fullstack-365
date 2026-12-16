import java.util.*;

// 用 JDK 集合模拟 Redis 五大结构 + 过期时间（用逻辑时钟代替真实时间，保证输出确定）
public class MiniRedis {
    static long now = 0;                                    // 逻辑时钟（毫秒）
    static Map<String, Object> db = new HashMap<>();
    static Map<String, Long> expireAt = new HashMap<>();

    // 惰性删除：读之前先检查是否过期，和 Redis 的思路一样
    static Object get(String key) {
        Long t = expireAt.get(key);
        if (t != null && now >= t) { db.remove(key); expireAt.remove(key); return null; }
        return db.get(key);
    }
    static void setEx(String key, String val, long ttlMs) { db.put(key, val); expireAt.put(key, now + ttlMs); }
    static long incr(String key) {                          // String 当计数器：阅读量、限流次数
        long v = Long.parseLong((String) Objects.requireNonNullElse(get(key), "0")) + 1;
        db.put(key, String.valueOf(v));
        return v;
    }
    @SuppressWarnings("unchecked")
    static <T> T of(String key, T init) { return (T) db.computeIfAbsent(key, k -> init); }

    public static void main(String[] args) {
        // 1. String：验证码 60 秒过期 + 计数器
        setEx("sms:138", "4821", 60_000);
        now = 59_999; System.out.println("59.999s 取验证码 " + get("sms:138"));
        now = 60_000; System.out.println("60.000s 取验证码 " + get("sms:138"));
        incr("pv:article:1"); incr("pv:article:1");
        System.out.println("阅读量 " + incr("pv:article:1"));

        // 2. Hash：对象的字段可以单独改，不用整体序列化
        Map<String, String> user = of("user:1", new HashMap<>());
        user.put("name", "Bear"); user.put("vip", "0");
        user.put("vip", "1");                               // 相当于 HSET user:1 vip 1
        System.out.println("Hash " + new TreeMap<>(user));

        // 3. List：LPUSH + RPOP 当简单队列（先进先出）
        Deque<String> q = of("queue:mail", new ArrayDeque<>());
        q.addFirst("邮件A"); q.addFirst("邮件B"); q.addFirst("邮件C");
        System.out.println("List 出队 " + q.pollLast() + " 剩余 " + q.size());

        // 4. Set：去重 + 求交集（共同关注）
        Set<String> a = of("follow:bear", new TreeSet<>(List.of("java", "ai", "react")));
        Set<String> b = of("follow:panda", new TreeSet<>(List.of("ai", "go", "react")));
        Set<String> both = new TreeSet<>(a); both.retainAll(b);   // SINTER
        System.out.println("Set 共同关注 " + both);

        // 5. ZSet：按分数排序的排行榜（Redis 底层是跳表 + 哈希表）
        Map<String, Double> score = of("rank:week", new HashMap<>());
        score.merge("Bear", 90.0, Double::sum);
        score.merge("Panda", 95.0, Double::sum);
        score.merge("Fox", 80.0, Double::sum);
        score.merge("Bear", 10.0, Double::sum);             // ZINCRBY rank:week 10 Bear
        List<Map.Entry<String, Double>> top = new ArrayList<>(score.entrySet());
        top.sort(Map.Entry.<String, Double>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()));
        System.out.println("ZSet Top2 " + top.subList(0, 2));
    }
}
