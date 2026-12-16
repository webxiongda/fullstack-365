import java.util.concurrent.*;

public class ThreadLifecycle {
    // 自旋等待：直到线程真的进入目标状态再打印，保证输出确定
    static void waitState(Thread t, Thread.State s) {
        while (t.getState() != s) Thread.onSpinWait();
        System.out.println(t.getName() + " 现在是 " + s);
    }

    public static void main(String[] args) throws Exception {
        // 方式 1：Runnable（最常用，任务和线程分离）
        int[] box = new int[1];
        Thread t1 = new Thread(() -> box[0] = 1 + 2, "runnable-线程");
        System.out.println(t1.getName() + " 刚 new 出来是 " + t1.getState());
        t1.start();
        t1.join();                                            // 等它跑完再读结果
        System.out.println("t1 结果 = " + box[0] + "，状态 " + t1.getState());

        // 方式 2：Callable + FutureTask，能拿返回值、能抛异常
        FutureTask<Integer> task = new FutureTask<>(() -> 10 * 10);
        new Thread(task, "callable-线程").start();
        System.out.println("Callable 返回 = " + task.get()); // get 会阻塞到结果出来

        // 方式 3：Java 21 虚拟线程，写法和普通线程一样
        Thread vt = Thread.ofVirtual().name("虚拟线程").start(() -> box[0] = 42);
        vt.join();
        System.out.println(vt.getName() + " 是虚拟线程 " + vt.isVirtual() + "，结果 = " + box[0]);

        // run() 和 start() 的区别：run 只是普通方法调用，在当前线程执行
        Thread t2 = new Thread(() -> System.out.println("run() 里当前线程是 " + Thread.currentThread().getName()), "t2");
        t2.run();

        // 演示 BLOCKED / WAITING / TIMED_WAITING 三种等待状态
        Object lock = new Object();
        Thread blocked = new Thread(() -> { synchronized (lock) { } }, "抢锁线程");
        Thread waiting = new Thread(() -> {
            synchronized (lock) { try { lock.wait(); } catch (InterruptedException ignored) { } }
        }, "wait线程");
        Thread sleeping = new Thread(() -> {
            try { Thread.sleep(60_000); } catch (InterruptedException e) { System.out.println("sleep线程 被中断，提前醒来"); }
        }, "sleep线程");

        waiting.start();
        waitState(waiting, Thread.State.WAITING);             // wait() 会释放锁
        synchronized (lock) {
            blocked.start();
            waitState(blocked, Thread.State.BLOCKED);         // main 拿着锁，它只能排队
            lock.notifyAll();                                 // 唤醒 wait线程，它要等 main 释放锁
        }
        sleeping.start();
        waitState(sleeping, Thread.State.TIMED_WAITING);
        sleeping.interrupt();                                 // 中断是"礼貌地请求停止"
        for (Thread t : new Thread[]{blocked, waiting, sleeping}) t.join();
        System.out.println("全部结束：" + blocked.getState() + " " + waiting.getState() + " " + sleeping.getState());
    }
}
