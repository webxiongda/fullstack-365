import java.util.*;
import java.util.concurrent.*;

// 秒杀场景模拟：一人一单去重 → 预扣库存（模拟 Redis Lua）→ 队列异步落库（模拟 MQ）
public class SeckillSim {
    static int stock = 10;                                                // Redis 里的库存
    static final Set<Integer> bought = new HashSet<>();                   // Redis Set：已抢到的用户
    static final BlockingQueue<Integer> mq = new LinkedBlockingQueue<>(); // MQ：下单消息
    static int dup = 0, soldOut = 0, ok = 0;

    // 对应 Redis Lua 脚本：Redis 单线程执行整段脚本，中间不会插入别的请求，这里用 synchronized 模拟
    // 顺序和 Lua 一致：先查是否买过 → 再查库存 → 扣减成功后才记入已购
    static synchronized void tryBuy(int userId) {
        if (bought.contains(userId)) { dup++; return; }   // 已经抢到过：重复请求被挡
        if (stock <= 0) { soldOut++; return; }             // 售罄：不记入已购，库存永远不会扣成负数
        stock--;
        bought.add(userId);                                // 扣减成功后才 SADD
        ok++;
        mq.offer(userId); // 不在请求线程里写数据库，只发消息
    }

    public static void main(String[] args) throws Exception {
        // 显式参数建线程池：16 个核心线程、有界队列 256、满了直接拒绝（不用 Executors 的无界队列）
        ThreadPoolExecutor pool = new ThreadPoolExecutor(16, 16, 0L, TimeUnit.MILLISECONDS,
                new ArrayBlockingQueue<>(256), new ThreadPoolExecutor.AbortPolicy());
        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(200);
        // 100 个用户，每人狂点 2 次，共 200 个并发请求
        for (int i = 0; i < 200; i++) {
            int userId = i % 100;
            pool.execute(() -> {
                try { start.await(); tryBuy(userId); } catch (InterruptedException ignored) {
                } finally { done.countDown(); }
            });
        }
        start.countDown(); // 所有请求同时放出去
        done.await();      // 等 200 个请求都处理完再统计，输出才确定
        pool.shutdown();

        // 消费者：异步创建订单（真实场景写 MySQL，用订单号唯一索引兜底防重）
        List<Integer> orders = new ArrayList<>();
        mq.drainTo(orders);
        synchronized (SeckillSim.class) {
            System.out.println("请求总数：200");
            System.out.println("抢购成功：" + ok + "，重复请求被挡：" + dup + "，已售罄：" + soldOut);
            System.out.println("剩余库存：" + stock + "（不会出现负数）");
            System.out.println("MQ 里的订单消息：" + orders.size() + " 条，用户不重复：" + (new HashSet<>(orders).size() == orders.size()));
        }
    }
}
