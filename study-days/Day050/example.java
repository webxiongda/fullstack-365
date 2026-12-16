import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

public class MiniPool {
    // 模拟一条物理连接：真实场景是 TCP + MySQL 握手 + 认证，创建很贵
    record RealConn(int id) {}

    // 借出去的"代理连接"：业务调 close() 时不是真关闭，而是还回池子
    static class PooledConn implements AutoCloseable {
        final RealConn real; final MiniPool pool; boolean closed;
        PooledConn(RealConn real, MiniPool pool) { this.real = real; this.pool = pool; }
        String query(String sql) { return "conn-" + real.id() + " 执行 " + sql; }
        @Override public void close() {
            if (closed) return;          // 防止重复归还
            closed = true;
            pool.idle.offer(real);       // 还回空闲队列
        }
    }

    final BlockingQueue<RealConn> idle = new LinkedBlockingQueue<>();
    final AtomicInteger created = new AtomicInteger();
    final int maxSize; final long timeoutMs;

    MiniPool(int maxSize, long timeoutMs) { this.maxSize = maxSize; this.timeoutMs = timeoutMs; }

    PooledConn borrow() throws InterruptedException {
        RealConn c = idle.poll();                            // 1. 先拿空闲的
        if (c == null && created.get() < maxSize) {          // 2. 没空闲且没到上限，新建（演示版，HikariCP 用 CAS 保证并发安全）
            c = new RealConn(created.incrementAndGet());
            System.out.println("新建物理连接 conn-" + c.id());
        }
        if (c == null) c = idle.poll(timeoutMs, TimeUnit.MILLISECONDS); // 3. 到上限就排队等
        if (c == null) throw new IllegalStateException("获取连接超时：池已满 " + maxSize + " 个");
        return new PooledConn(c, this);
    }

    public static void main(String[] args) throws Exception {
        MiniPool pool = new MiniPool(2, 100);
        // try-with-resources：用完自动 close，也就是自动归还
        try (PooledConn a = pool.borrow()) {
            System.out.println(a.query("SELECT 1"));
        }
        try (PooledConn b = pool.borrow()) {
            System.out.println(b.query("SELECT 2") + "（复用，没有新建）");
        }
        PooledConn x = pool.borrow();
        PooledConn y = pool.borrow();
        System.out.println("借出 2 个，空闲 " + pool.idle.size());
        try {
            pool.borrow();                                   // 第 3 个：超过 maxSize
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
        x.close(); y.close(); x.close();                     // 重复 close 不会重复归还
        System.out.println("归还后空闲 " + pool.idle.size() + "，累计创建 " + pool.created.get());
    }
}
