import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

// 用 ConcurrentHashMap 模拟 Redis，演示穿透 / 击穿 / 雪崩三种问题和对应解法
public class CacheProblems {
    static final String NULL = "<null>";                       // 空值占位符
    static Map<String, String> cache = new ConcurrentHashMap<>();
    static Set<Long> dbIds = Set.of(1L, 2L, 3L);
    static AtomicInteger dbHits = new AtomicInteger();

    // 简易布隆过滤器：3 个哈希函数映射到 1024 位，说"没有"就一定没有
    static BitSet bloom = new BitSet(1024);
    static int[] idx(long id) { return new int[]{(int) Math.floorMod(id * 31, 1024), (int) Math.floorMod(id * 131, 1024), (int) Math.floorMod(id * 1313, 1024)}; }
    static void bloomAdd(long id) { for (int i : idx(id)) bloom.set(i); }
    static boolean mightHave(long id) { for (int i : idx(id)) if (!bloom.get(i)) return false; return true; }

    static String queryDb(long id) { dbHits.incrementAndGet(); return dbIds.contains(id) ? "商品" + id : null; }

    // 穿透：查不存在的 id。布隆过滤器挡一层，漏网的再缓存空值
    static String getWithNullCache(long id, boolean useBloom) {
        if (useBloom && !mightHave(id)) return null;
        String v = cache.get("p:" + id);
        if (v != null) return NULL.equals(v) ? null : v;
        String db = queryDb(id);
        cache.put("p:" + id, db == null ? NULL : db);           // 真实场景空值 TTL 设短一些，如 60s
        return db;
    }

    // 击穿：热点 key 过期瞬间并发涌入。互斥锁 + 双重检查，只放一个线程查库
    static final Object lock = new Object();
    static String getHot(long id) {
        String v = cache.get("hot:" + id);
        if (v != null) return v;
        synchronized (lock) {                                   // 分布式场景换成 SET NX 锁
            v = cache.get("hot:" + id);                         // 拿到锁后再查一次，别人可能已经重建好了
            if (v == null) { v = queryDb(id); cache.put("hot:" + id, v); }
        }
        return v;
    }

    public static void main(String[] args) throws Exception {
        dbIds.forEach(CacheProblems::bloomAdd);
        for (int i = 0; i < 100; i++) getWithNullCache(-1, false);   // 不存在的 id 刷 100 次
        System.out.println("穿透：只用空值缓存，100 次请求查库 " + dbHits.get() + " 次");
        dbHits.set(0);
        for (int i = 0; i < 100; i++) getWithNullCache(-7, true);
        System.out.println("穿透：布隆过滤器拦截，100 次请求查库 " + dbHits.get() + " 次");
        getWithNullCache(1, true); getWithNullCache(1, true);
        System.out.println("正常 id 查两次，查库 " + dbHits.get() + " 次（第二次命中缓存）");

        dbHits.set(0);
        int n = 50;
        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(n);
        for (int i = 0; i < n; i++) new Thread(() -> {
            try { start.await(); getHot(2); } catch (InterruptedException ignored) {}
            done.countDown();
        }).start();
        start.countDown(); done.await();                       // 50 个线程同时冲进来
        System.out.println("击穿：50 并发请求，查库 " + dbHits.get() + " 次");

        // 雪崩：1000 个 key 同一时刻写入。固定 TTL 会在同一秒集体过期，加随机抖动打散
        Random r = new Random(42);                              // 固定种子保证输出可复现
        Map<Integer, Integer> fixed = new HashMap<>(), jitter = new HashMap<>();
        for (int i = 0; i < 1000; i++) {
            fixed.merge(3600, 1, Integer::sum);
            jitter.merge(3600 + r.nextInt(600), 1, Integer::sum);   // 基础 1 小时 + 0~10 分钟
        }
        System.out.println("雪崩：固定 TTL 同一秒最多过期 " + Collections.max(fixed.values()) + " 个");
        System.out.println("雪崩：随机 TTL 同一秒最多过期 " + Collections.max(jitter.values()) + " 个");
    }
}
