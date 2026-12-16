public class SyncDemo {
    static int unsafeCount = 0;   // 不加锁
    static int safeCount = 0;     // 加锁
    static final Object LOCK = new Object();

    // 两个线程各加 n 次，join 等它们都结束
    static void runTwice(Runnable r) throws InterruptedException {
        Thread a = new Thread(r), b = new Thread(r);
        a.start(); b.start();
        a.join(); b.join();
    }

    // synchronized 修饰实例方法：锁的是 this
    static class Account {
        private int balance = 100;
        synchronized boolean withdraw(int n) {
            if (balance < n) return false;
            balance -= n;
            return true;
        }
        // 可重入：已经持有 this 锁，再调另一个 synchronized 方法不会把自己锁死
        synchronized boolean withdrawTwice(int n) { return withdraw(n) && withdraw(n); }
        synchronized int balance() { return balance; }
    }

    public static void main(String[] args) throws InterruptedException {
        int n = 10_000;
        // count++ 是"读-改-写"三步，不是原子操作
        runTwice(() -> { for (int i = 0; i < n; i++) unsafeCount++; });
        runTwice(() -> { for (int i = 0; i < n; i++) synchronized (LOCK) { safeCount++; } });

        // 不加锁的值每次可能不同，所以只打印确定的结论
        System.out.println("不加锁结果 ≤ 20000：" + (unsafeCount <= 2 * n));
        System.out.println("加锁后结果 = " + safeCount);

        Account acc = new Account();
        System.out.println("可重入：连续取两次 30 成功 " + acc.withdrawTwice(30) + "，余额 " + acc.balance());

        // 10 个线程同时抢着取 10 元，余额 40 只够 4 次
        int[] ok = new int[1];
        Thread[] ts = new Thread[10];
        for (int i = 0; i < ts.length; i++) {
            ts[i] = new Thread(() -> { if (acc.withdraw(10)) synchronized (ok) { ok[0]++; } });
            ts[i].start();
        }
        for (Thread t : ts) t.join();
        System.out.println("成功取款 " + ok[0] + " 次，余额 " + acc.balance() + "，没有扣成负数：" + (acc.balance() >= 0));
    }
}
