import java.util.HashMap;
import java.util.Map;

public class Day87Cache {
    static Map<String, String> db = new HashMap<>(Map.of("u1", "v1"));
    static Map<String, String> cache = new HashMap<>();
    static int hits = 0, misses = 0;

    static String get(String key) {
        if (cache.containsKey(key)) {
            hits++;
            return cache.get(key);
        }
        misses++;
        String value = db.get(key);
        if (value != null) cache.put(key, value);
        return value;
    }

    static void update(String key, String value) {
        db.put(key, value);
        cache.remove(key); // 先更新数据库，再删除缓存
    }

    public static void main(String[] args) {
        System.out.println("get u1 -> " + get("u1"));
        System.out.println("get u1 -> " + get("u1"));
        update("u1", "v2");
        System.out.println("after update -> " + get("u1"));
        System.out.println("hits=" + hits + ", misses=" + misses);
        System.out.println("TX: 订单 + 流水同一事务，任一步失败整体回滚");
    }
}
