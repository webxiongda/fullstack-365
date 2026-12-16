import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;

public class VolatileDemo {
    // 1. 可见性：volatile 保证 main 改了 stop，worker 一定能看到
    static volatile boolean stop = false;

    // 2. 有序性：写 ready（volatile）之前的普通写，对读到 ready=true 的线程都可见
    static int data = 0;
    static volatile boolean ready = false;

    // 3. 不保证原子性
    static volatile int volatileCount = 0;

    // 4. 双重检查单例：instance 必须是 volatile，防止拿到"半初始化"的对象
    static class Config {
        private static volatile Config instance;
        final String url;
        private Config() { url = "jdbc:mysql://localhost/demo"; }
        static Config get() {
            if (instance == null) {
                synchronized (Config.class) {
                    if (instance == null) instance = new Config();
                }
            }
            return instance;
        }
    }

    public static void main(String[] args) throws Exception {
        CountDownLatch started = new CountDownLatch(1);
        Thread worker = new Thread(() -> {
            started.countDown();
            long loops = 0;
            while (!stop) loops++;              // 如果 stop 不是 volatile，这里可能永远读缓存里的 false
        });
        worker.start();
        started.await();
        stop = true;
        worker.join(3000);
        System.out.println("worker 已退出：" + !worker.isAlive());

        Thread reader = new Thread(() -> {
            while (!ready) Thread.onSpinWait();
            System.out.println("读到 ready=true 后，data = " + data);
        });
        reader.start();
        data = 42;                              // 普通写
        ready = true;                           // volatile 写：把前面的写一起"发布"出去
        reader.join();

        AtomicInteger atomicCount = new AtomicInteger();
        Runnable add = () -> { for (int i = 0; i < 10_000; i++) { volatileCount++; atomicCount.incrementAndGet(); } };
        Thread a = new Thread(add), b = new Thread(add);
        a.start(); b.start(); a.join(); b.join();
        System.out.println("volatile 计数 ≤ 20000：" + (volatileCount <= 20_000) + "（++ 不是原子操作，可能丢失更新）");
        System.out.println("AtomicInteger 计数 = " + atomicCount.get());

        Config[] got = new Config[2];
        Thread c1 = new Thread(() -> got[0] = Config.get()), c2 = new Thread(() -> got[1] = Config.get());
        c1.start(); c2.start(); c1.join(); c2.join();
        System.out.println("两个线程拿到同一个单例：" + (got[0] == got[1]) + "，url 已初始化：" + (got[0].url != null));
    }
}
