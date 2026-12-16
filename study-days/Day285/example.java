import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLongArray;

// 计数系统：热点 key 拆成 N 个分片分散写压力，读时合并；点赞用"去重集合 + 计数"两步，保证一人只算一次
public class CounterShard {
    static final int SHARDS = 8;
    // 模拟 Redis 里的 like:count:{postId}:0 ~ like:count:{postId}:7 八个 key
    static final AtomicLongArray shards = new AtomicLongArray(SHARDS);
    static final long[] hits = new long[SHARDS];

    static void incr(long userId) {
        int idx = (int) (userId % SHARDS);   // 按用户 ID 选分片，同一个热点帖的写压力被摊到 8 个 key
        shards.incrementAndGet(idx);
    }

    static long total() {                     // 读时把所有分片加起来（可再缓存几秒）
        long sum = 0;
        for (int i = 0; i < SHARDS; i++) sum += shards.get(i);
        return sum;
    }

    // 点赞去重：生产上是 Redis SADD like:users:{postId} uid，返回 1 才计数
    static final Set<Long> likedUsers = ConcurrentHashMap.newKeySet();
    static boolean like(long userId) {
        if (!likedUsers.add(userId)) return false;   // 已点过，直接忽略
        incr(userId);
        return true;
    }

    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Future<Integer>> fs = new ArrayList<>();
        for (int t = 0; t < 8; t++) {
            final int base = t * 5000;
            fs.add(pool.submit(() -> {
                int ok = 0;
                // 每个线程模拟 6000 次点赞请求，其中 1000 次与下一个线程的用户重叠（重复点赞）
                for (int u = base; u < base + 6000; u++) if (like(u)) ok++;
                return ok;
            }));
        }
        int success = 0;
        for (Future<Integer> f : fs) success += f.get();   // 等所有线程结束，只打印最终结果
        pool.shutdown();
        System.out.println("请求 48000 次，成功点赞 " + success + " 次，总数 " + total());
        for (int i = 0; i < SHARDS; i++) hits[i] = shards.get(i);
        System.out.println("各分片：" + Arrays.toString(hits));

        // 浏览量这类可以不精确的计数：先在本机内存累加，每 N 次合并写一次存储（写合并）
        long pending = 0, flushes = 0, stored = 0;
        for (int i = 0; i < 10_000; i++) {
            pending++;
            if (pending == 1000) { stored += pending; pending = 0; flushes++; }
        }
        System.out.println("浏览 10000 次，只写存储 " + flushes + " 次，存储值 " + stored);
    }
}
