import java.util.*;
import java.util.concurrent.*;

// 核心 1、最大 2、队列 1：同时最多容纳 3 个任务，第 4、5 个看拒绝策略怎么处理
public class RejectDemo {
    static List<Integer> run(String label, RejectedExecutionHandler handler) throws Exception {
        CountDownLatch gate = new CountDownLatch(1);          // 闸门：任务先卡住，保证提交顺序决定结果
        List<Integer> done = Collections.synchronizedList(new ArrayList<>());
        List<Integer> rejected = new ArrayList<>();
        List<Integer> byCaller = Collections.synchronizedList(new ArrayList<>());
        ThreadPoolExecutor pool = new ThreadPoolExecutor(1, 2, 60, TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(1), handler);
        for (int id = 1; id <= 5; id++) {
            int task = id;
            Runnable r = () -> {
                if (Thread.currentThread().getName().equals("main")) { byCaller.add(task); return; }
                try { gate.await(); } catch (InterruptedException ignored) { }
                done.add(task);
            };
            try {
                pool.execute(r);
            } catch (RejectedExecutionException e) {
                rejected.add(task);                              // AbortPolicy 抛异常，调用方自己兜底
            }
            if (id == 3) System.out.println(label + " 提交 3 个后: 线程数=" + pool.getPoolSize() + " 队列=" + pool.getQueue().size());
        }
        gate.countDown();
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        List<Integer> sorted = new ArrayList<>(done);
        Collections.sort(sorted);
        System.out.println(label + " 被拒绝(抛异常): " + rejected + " 调用者自己执行: " + byCaller + " 线程池执行完: " + sorted);
        return sorted;
    }

    public static void main(String[] args) throws Exception {
        run("AbortPolicy", new ThreadPoolExecutor.AbortPolicy());
        run("CallerRunsPolicy", new ThreadPoolExecutor.CallerRunsPolicy());
        run("DiscardPolicy", new ThreadPoolExecutor.DiscardPolicy());
        run("DiscardOldestPolicy", new ThreadPoolExecutor.DiscardOldestPolicy());
    }
}
