import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

// 并发补强：线程池的提交顺序是 核心线程 → 队列 → 非核心线程 → 拒绝；以及 count++ 为什么要换 LongAdder
public class PoolOrder {
    public static void main(String[] args) throws Exception {
        CountDownLatch gate = new CountDownLatch(1); // 先让所有任务卡住，方便观察池子状态
        AtomicInteger done = new AtomicInteger();
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
                1, 2, 30, TimeUnit.SECONDS,              // core=1, max=2
                new ArrayBlockingQueue<>(2),             // 有界队列，容量 2
                new ThreadPoolExecutor.AbortPolicy());   // 满了直接抛异常
        List<String> log = new ArrayList<>();
        for (int i = 1; i <= 6; i++) {
            int id = i;
            try {
                pool.execute(() -> {
                    try { gate.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                    done.incrementAndGet();
                });
                log.add("任务" + id + " → 线程数 " + pool.getPoolSize() + "，队列 " + pool.getQueue().size());
            } catch (RejectedExecutionException e) {
                log.add("任务" + id + " → 被拒绝");
            }
        }
        log.forEach(System.out::println);
        gate.countDown();
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("执行完成 " + done.get() + " 个，拒绝 " + (6 - done.get()) + " 个");

        // count++ 不是原子操作：读 → 加 1 → 写回。用 LongAdder 后 8 个线程各加 10 万次，结果一定对
        LongAdder adder = new LongAdder();
        ExecutorService es = Executors.newFixedThreadPool(8);
        CountDownLatch end = new CountDownLatch(8);
        for (int t = 0; t < 8; t++) es.execute(() -> {
            for (int j = 0; j < 100_000; j++) adder.increment();
            end.countDown();
        });
        end.await();
        es.shutdown();
        System.out.println("LongAdder 结果：" + adder.sum());

        // CompletableFuture 的异常不会自己打印，必须 exceptionally / handle 接住
        String r = CompletableFuture.supplyAsync(() -> { if (true) throw new IllegalStateException("下游超时"); return "ok"; })
                .exceptionally(e -> "降级结果（" + e.getCause().getMessage() + "）")
                .get();
        System.out.println(r);
    }
}
