import java.util.*;

// 多级缓存：L1 本地缓存（LRU，容量 2）→ L2 Redis（带 TTL）→ 数据库
// 用逻辑时钟 now 代替真实时间，保证输出确定
public class MultiLevelCache {
    static int now = 0;
    static int dbReads = 0;
    static final Map<String, String> db = new HashMap<>(Map.of("p1", "iPhone", "p2", "MacBook", "p3", "AirPods"));
    // LinkedHashMap 第三个参数 true = 按访问顺序排序，超过容量淘汰最久没用的
    static final Map<String, String> l1 = new LinkedHashMap<>(16, 0.75f, true) {
        protected boolean removeEldestEntry(Map.Entry<String, String> e) { return size() > 2; }
    };
    record Entry(String value, int expireAt) {}
    static final Map<String, Entry> l2 = new HashMap<>();

    static String get(String key) {
        String v = l1.get(key);
        if (v != null) return v + " ← L1 本地";
        Entry e = l2.get(key);
        if (e != null && e.expireAt() > now) { l1.put(key, e.value()); return e.value() + " ← L2 Redis（回填 L1）"; }
        dbReads++;
        v = db.get(key);
        l2.put(key, new Entry(v, now + 10));     // Redis TTL = 10 个时间单位
        l1.put(key, v);
        return v + " ← DB（回填 L2、L1）";
    }

    // 更新：先写库，再删 Redis，再广播让所有实例删本地缓存（模拟 Redis Pub/Sub）
    static void update(String key, String value) {
        db.put(key, value);
        l2.remove(key);
        l1.remove(key);
        System.out.println("[更新] " + key + " → " + value + "，已删 L2 并广播删除 L1");
    }

    public static void main(String[] args) {
        String[] reqs = {"p1", "p1", "p2", "p3", "p1"};
        for (String k : reqs) { now++; System.out.println("t=" + now + " get " + k + " = " + get(k)); }
        update("p2", "MacBook Pro");
        now++; System.out.println("t=" + now + " get p2 = " + get("p2"));
        now = 20;  // 时间流逝，Redis 里的数据过期，L1 也被清空（模拟本地缓存过期）
        l1.clear();
        System.out.println("t=" + now + " get p3 = " + get("p3"));
        System.out.println("数据库共被读 " + dbReads + " 次，总请求 7 次");
    }
}
