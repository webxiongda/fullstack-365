import java.util.*;

// Redis 补强：Cache Aside 下"先更新库再删缓存"仍会脏一次；用固定时序（不靠真线程）把问题和修复都演示出来
public class CacheConsistency {
    static Map<String, Integer> db = new HashMap<>(), cache = new HashMap<>();
    static Map<String, Integer> replica = new HashMap<>();     // 从库，有同步延迟
    static List<String> log = new ArrayList<>();

    static void reset() { db.clear(); cache.clear(); replica.clear(); log.clear(); db.put("price", 100); replica.put("price", 100); }
    static void step(String who, String what) { log.add(who + "：" + what); }

    public static void main(String[] args) {
        // 场景 1：经典并发窗口。读请求 R 缓存未命中 → 读到旧值 100 → 写请求 W 改库 + 删缓存 → R 才把 100 写回缓存
        reset();
        int old = db.get("price");              step("R", "缓存未命中，读库得到 " + old);
        db.put("price", 80);                    step("W", "更新库为 80");
        cache.remove("price");                  step("W", "删除缓存（此时缓存本来就是空的）");
        cache.put("price", old);                step("R", "把旧值 " + old + " 写回缓存");
        log.forEach(s -> System.out.println("  " + s));
        System.out.println("场景1 结果：库 " + db.get("price") + "，缓存 " + cache.get("price") + " → 脏到 TTL 过期");

        // 修复：延迟双删。W 删完缓存后，等"一次读请求的耗时"再删一次
        cache.remove("price");
        System.out.println("延迟双删后：缓存 " + cache.get("price") + "，下次读回源拿到 " + db.get("price"));

        // 场景 2：读写分离。W 改主库并删缓存，R 去从库回源，从库还没同步
        reset();
        cache.put("price", 100);
        db.put("price", 80); cache.remove("price");              // 主库已是 80
        int fromReplica = replica.get("price");                  // 从库延迟，还是 100
        cache.put("price", fromReplica);
        System.out.println("场景2 结果：主库 80，缓存 " + cache.get("price") + " → 回源必须读主库，或等 binlog 同步后再删");

        // 场景 3：删缓存失败。订阅 binlog，把删除放进带重试的队列，直到成功
        reset();
        cache.put("price", 100);
        db.put("price", 80);
        Deque<String> retryQueue = new ArrayDeque<>(List.of("price"));   // binlog 消费者投递的"删缓存"任务
        int attempt = 0; boolean redisUp = false;
        while (!retryQueue.isEmpty()) {
            attempt++;
            if (attempt == 3) redisUp = true;                            // 前两次 Redis 抖动
            String key = retryQueue.poll();
            if (redisUp) { cache.remove(key); System.out.println("场景3 第 " + attempt + " 次删除成功"); }
            else { retryQueue.offer(key); System.out.println("场景3 第 " + attempt + " 次删除失败，重新入队"); }
        }
        System.out.println("场景3 结果：缓存 " + cache.get("price") + "，最终一致");
    }
}
