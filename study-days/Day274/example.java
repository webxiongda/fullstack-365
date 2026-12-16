import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

// 秒杀模拟：Redis 预扣库存（原子脚本）+ 一人一单 + 异步下单队列 + 数据库乐观扣减
public class Seckill {
    // 模拟 Redis：库存和已购用户集合，tryBuy 相当于一段 Lua 脚本，整体原子执行
    static int redisStock = 100;
    static final Set<Integer> bought = new HashSet<>();
    static synchronized int tryBuy(int userId) {
        if (bought.contains(userId)) return 2;   // 重复下单
        if (redisStock <= 0) return 0;           // 售罄
        redisStock--; bought.add(userId);
        return 1;                                // 抢到资格
    }

    // 模拟数据库：UPDATE stock SET n = n - 1 WHERE id = ? AND n > 0
    static final AtomicInteger dbStock = new AtomicInteger(100);
    static boolean dbDeduct() {
        while (true) {
            int n = dbStock.get();
            if (n <= 0) return false;
            if (dbStock.compareAndSet(n, n - 1)) return true;
        }
    }

    public static void main(String[] args) throws Exception {
        // 反例：先查再扣（check-then-act），两个请求同时读到库存 1，都扣成功 → 超卖
        int stock = 1;
        int readByA = stock, readByB = stock;     // A、B 同时读
        if (readByA > 0) stock = readByA - 1;     // A 扣
        if (readByB > 0) stock = stock - 1;       // B 也扣（SQL 没带 n > 0 条件）
        System.out.println("先查再扣：库存变成 " + stock + "（超卖）");

        BlockingQueue<Integer> orderQueue = new LinkedBlockingQueue<>(); // 模拟 MQ
        AtomicInteger ok = new AtomicInteger(), fail = new AtomicInteger();
        int requests = 1200;                      // 1000 个用户，其中 200 人点了两次
        ExecutorService pool = Executors.newFixedThreadPool(16);
        CountDownLatch done = new CountDownLatch(requests);
        for (int i = 0; i < requests; i++) {
            int userId = i % 1000;
            pool.submit(() -> {
                if (tryBuy(userId) == 1) { ok.incrementAndGet(); orderQueue.add(userId); }
                else fail.incrementAndGet();
                done.countDown();
            });
        }
        done.await();
        pool.shutdown();

        // 消费者：异步创建订单，数据库层再兜底一次
        Set<Integer> orders = new HashSet<>();
        Integer uid;
        while ((uid = orderQueue.poll()) != null) if (dbDeduct()) orders.add(uid);

        System.out.println("总请求：" + requests);
        System.out.println("抢到资格：" + ok.get());
        System.out.println("失败（售罄或重复）：" + fail.get());
        System.out.println("Redis 剩余库存：" + redisStock);
        System.out.println("数据库订单数：" + orders.size());
        System.out.println("数据库剩余库存：" + dbStock.get());
        System.out.println("没有超卖：" + (orders.size() + dbStock.get() == 100));
    }
}
