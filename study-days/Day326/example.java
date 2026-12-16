import java.util.*;
import java.util.concurrent.*;

// 大厂四道高频手写题：LRU、生产者消费者、线程安全单例、令牌桶限流
public class HandWrite {
    // ① LRU：HashMap 负责 O(1) 查找，双向链表负责 O(1) 调整顺序；头部最新，尾部最旧
    static class LRU {
        class Node { int k, v; Node prev, next; Node(int k, int v) { this.k = k; this.v = v; } }
        final int cap; final Map<Integer, Node> map = new HashMap<>();
        final Node head = new Node(0, 0), tail = new Node(0, 0); // 哨兵节点，省掉判空
        LRU(int cap) { this.cap = cap; head.next = tail; tail.prev = head; }
        void unlink(Node n) { n.prev.next = n.next; n.next.prev = n.prev; }
        void addFirst(Node n) { n.next = head.next; n.prev = head; head.next.prev = n; head.next = n; }
        int get(int k) { Node n = map.get(k); if (n == null) return -1; unlink(n); addFirst(n); return n.v; }
        void put(int k, int v) {
            Node n = map.get(k);
            if (n != null) { n.v = v; unlink(n); addFirst(n); return; }
            if (map.size() == cap) { Node old = tail.prev; unlink(old); map.remove(old.k); } // 淘汰最久没用的
            n = new Node(k, v); map.put(k, n); addFirst(n);
        }
        public String toString() { StringBuilder sb = new StringBuilder(); for (Node n = head.next; n != tail; n = n.next) sb.append(n.k).append(' '); return sb.toString().trim(); }
    }

    // ② 生产者消费者：wait / notifyAll 手写有界缓冲区，判断条件必须用 while 防虚假唤醒
    static class Buffer {
        final Deque<Integer> q = new ArrayDeque<>(); final int cap;
        Buffer(int cap) { this.cap = cap; }
        synchronized void put(int x) throws InterruptedException { while (q.size() == cap) wait(); q.addLast(x); notifyAll(); }
        synchronized int take() throws InterruptedException { while (q.isEmpty()) wait(); int x = q.removeFirst(); notifyAll(); return x; }
    }

    // ③ 单例：双重检查锁，volatile 防止"先赋值引用、后执行构造"的指令重排
    static class Config {
        private static volatile Config instance;
        private Config() {}
        static Config get() {
            if (instance == null) { synchronized (Config.class) { if (instance == null) instance = new Config(); } }
            return instance;
        }
    }

    // ④ 令牌桶：按时间差补令牌，有令牌才放行；时间从外部传入，方便测试
    static class TokenBucket {
        final long capacity, ratePerSec; double tokens; long lastMs;
        TokenBucket(long capacity, long ratePerSec, long nowMs) { this.capacity = capacity; this.ratePerSec = ratePerSec; this.tokens = capacity; this.lastMs = nowMs; }
        synchronized boolean tryAcquire(long nowMs) {
            tokens = Math.min(capacity, tokens + (nowMs - lastMs) * ratePerSec / 1000.0); lastMs = nowMs;
            if (tokens >= 1) { tokens -= 1; return true; } return false;
        }
    }

    public static void main(String[] args) throws Exception {
        LRU lru = new LRU(2); lru.put(1, 1); lru.put(2, 2); lru.get(1); lru.put(3, 3);
        System.out.println("① LRU 链表（新→旧）：" + lru + "，get(2)=" + lru.get(2));

        Buffer buf = new Buffer(2); int[] sum = {0};
        Thread producer = new Thread(() -> { try { for (int i = 1; i <= 100; i++) buf.put(i); } catch (InterruptedException ignored) {} });
        Thread consumer = new Thread(() -> { try { for (int i = 0; i < 100; i++) sum[0] += buf.take(); } catch (InterruptedException ignored) {} });
        producer.start(); consumer.start(); producer.join(); consumer.join();
        System.out.println("② 消费总和：" + sum[0] + "（1 加到 100 应为 5050）");

        Set<Config> seen = ConcurrentHashMap.newKeySet(); CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < 50; i++) { Thread t = new Thread(() -> { try { go.await(); seen.add(Config.get()); } catch (InterruptedException ignored) {} }); ts.add(t); t.start(); }
        go.countDown(); for (Thread t : ts) t.join();
        System.out.println("③ 50 个线程拿到的实例个数：" + seen.size());

        TokenBucket tb = new TokenBucket(3, 2, 0); StringBuilder sb = new StringBuilder();
        long[] times = {0, 0, 0, 0, 500, 1000, 1000, 1000}; // 前 4 个同时到，之后每 500ms 补 1 个
        for (long t : times) sb.append(tb.tryAcquire(t) ? "通过 " : "拒绝 ");
        System.out.println("④ 令牌桶（容量 3，每秒 2 个）：" + sb.toString().trim());
    }
}
