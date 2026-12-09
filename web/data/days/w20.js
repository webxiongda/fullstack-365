// 第 134～147 天（第 20～21 周：并发（中）、并发（下））
// 所有 verified: true 的代码都已在 JDK 21 / Node 24 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  134: {
    goal: "看懂 AQS 的\"state + 等待队列 + 模板方法\"三件套，能用 AQS 手写一把锁",
    why: "ReentrantLock、Semaphore、CountDownLatch、线程池的 Worker 底层都是 AQS；\"讲讲 AQS\"是大厂 Java 并发必问题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>JUC</td><td>java.util.concurrent 包：锁、线程池、原子类等并发工具</td></tr><tr><td>FIFO 双向队列</td><td>先来先服务的链表，每个节点同时记前一个和后一个</td></tr><tr><td>CLH</td><td>一种排队锁：每个线程只盯着前一个节点的状态，不抢同一个变量</td></tr><tr><td>CLH 变体</td><td>AQS 的改法：不自旋而是 park 睡眠，前驱释放时唤醒后继</td></tr><tr><td>独占模式</td><td>同一时刻只放一个线程进去，如 ReentrantLock</td></tr><tr><td>共享模式</td><td>可以同时放多个线程，如 Semaphore、CountDownLatch</td></tr></table>
<p><b>结论</b>：AQS（AbstractQueuedSynchronizer）是 JUC 的"锁骨架"。它只做两件事：用一个 <code>volatile int state</code> 表示资源状态，用一个 <b>FIFO 双向等待队列</b>管理抢不到资源的线程。至于"什么叫抢到"，交给子类重写 <code>tryAcquire</code> 去定义。</p>
<p>前端类比：像一个带排队功能的 <code>async-mutex</code>。<code>state</code> 是"有没有人在用"，等待队列是排队的 Promise 回调；不同的是 Java 线程排队时是真的被挂起（park），不占 CPU。</p>
<table>
<tr><th>组成</th><th>作用</th><th>关键点</th></tr>
<tr><td><b>state</b></td><td>资源状态</td><td>volatile 保证可见，<code>compareAndSetState</code> 用 CAS 保证原子</td></tr>
<tr><td><b>等待队列</b></td><td>抢不到的线程排队</td><td>CLH 变体，双向链表，入队用 CAS 改 tail</td></tr>
<tr><td><b>park / unpark</b></td><td>挂起和唤醒线程</td><td><code>LockSupport.park()</code>，释放时只唤醒队头的下一个</td></tr>
<tr><td><b>模板方法</b></td><td>子类定义规则</td><td>独占：<code>tryAcquire / tryRelease</code>；共享：<code>tryAcquireShared / tryReleaseShared</code></td></tr>
</table>
<p><b>acquire 的流程</b>（独占模式）：</p>
<ol>
<li>先调一次 <code>tryAcquire</code>，成功直接返回（没有竞争时只有一次 CAS，很快）。</li>
<li>失败就把当前线程包成 Node，CAS 挂到队尾。</li>
<li>看自己是不是队头后面第一个，是就再试一次 <code>tryAcquire</code>；不是或失败就 <code>park</code> 睡下。</li>
<li>持有者 <code>release</code> 时调 <code>tryRelease</code>，成功后 <code>unpark</code> 下一个节点，被唤醒的线程回到第 3 步。</li>
</ol>
<p><b>同一个 state，不同的含义</b>：</p>
<table>
<tr><th>同步器</th><th>state 表示</th><th>模式</th></tr>
<tr><td>ReentrantLock</td><td>重入次数，0 是空闲</td><td>独占</td></tr>
<tr><td>Semaphore</td><td>剩余许可数</td><td>共享</td></tr>
<tr><td>CountDownLatch</td><td>还剩几次 countDown</td><td>共享，归零后所有等待者一起放行</td></tr>
<tr><td>ReentrantReadWriteLock</td><td>高 16 位读锁次数，低 16 位写锁次数</td><td>读共享、写独占</td></tr>
</table>
<ul>
<li><b>公平 vs 非公平</b>：非公平锁新来的线程先 CAS 抢一次，抢到就插队；公平锁先调 <code>hasQueuedPredecessors()</code> 看前面有没有人排队。非公平吞吐更高，所以是默认值。</li>
<li><b>为什么要双向链表</b>：取消等待（超时、中断）的节点要从队列里摘掉，需要找到前驱。</li>
<li><b>和 synchronized 的区别</b>：synchronized 的排队在 JVM 的 ObjectMonitor 里（C++ 实现），AQS 是纯 Java 实现，所以能做超时、可中断、多条件队列。</li>
</ul>
<p>今天的代码用 AQS 手写了一把<b>不可重入</b>的独占锁和一个共享模式的"门闩"。注意同一线程第二次 <code>tryLock</code> 返回 false，这就是 ReentrantLock 要在 state 上记重入次数的原因。</p>
<p><b>CountDownLatch 的 countDown 具体做了什么</b>：它调用 <code>releaseShared(1)</code>，里面的 <code>tryReleaseShared</code> 用 CAS 自旋把 state 减 1（读到 c，CAS 成 c-1，失败就重读再试）；减到 0 的那一次返回 true，AQS 就唤醒队列里所有在 await 的线程。<code>await</code> 则是 <code>tryAcquireShared</code> 判断 state 是否为 0，不是 0 就入队睡眠。</p>
<p><b>面试这样答：</b>AQS 是 JUC 同步器的骨架，核心是一个 volatile 的 int state 加一个 CLH 变体的 FIFO 双向等待队列。抢资源时先 CAS 改 state，失败就封装成节点入队并 park；释放时改回 state 并唤醒后继节点。它用模板方法模式，子类只要重写 tryAcquire、tryRelease 或共享模式的两个方法，就能定义 state 的含义。ReentrantLock 用它记重入次数，Semaphore 记许可数，CountDownLatch 记剩余计数。公平和非公平的区别在于获取前要不要先看队列里有没有人排队。</p>`,
    code: { file: "MiniLock.java", verified: true, src: "import java.util.concurrent.CountDownLatch;\nimport java.util.concurrent.locks.AbstractQueuedSynchronizer;\n\n// 用 AQS 手写一把不可重入的独占锁 + 一个\"一次性门闩\"（共享模式）\npublic class MiniLock {\n    static class Mutex {\n        private static class Sync extends AbstractQueuedSynchronizer {\n            // 独占获取：state 从 0 CAS 成 1 才算抢到\n            @Override protected boolean tryAcquire(int arg) {\n                if (compareAndSetState(0, 1)) {\n                    setExclusiveOwnerThread(Thread.currentThread());\n                    return true;\n                }\n                return false; // 抢不到：AQS 会把当前线程包成 Node 放进等待队列并 park\n            }\n            @Override protected boolean tryRelease(int arg) {\n                if (getState() == 0) throw new IllegalMonitorStateException();\n                setExclusiveOwnerThread(null);\n                setState(0); // 释放后 AQS 负责唤醒队列里的下一个\n                return true;\n            }\n            int state() { return getState(); }\n        }\n        private final Sync sync = new Sync();\n        void lock() { sync.acquire(1); }\n        void unlock() { sync.release(1); }\n        boolean tryLock() { return sync.tryAcquire(1); }\n        int state() { return sync.state(); }\n    }\n\n    // 共享模式：state = 1 表示门开了，所有等待者一起放行\n    static class Gate extends AbstractQueuedSynchronizer {\n        @Override protected int tryAcquireShared(int arg) { return getState() == 1 ? 1 : -1; }\n        @Override protected boolean tryReleaseShared(int arg) { setState(1); return true; }\n    }\n\n    static int counter = 0;\n\n    public static void main(String[] args) throws Exception {\n        Mutex lock = new Mutex();\n        Thread[] ts = new Thread[4];\n        for (int i = 0; i < ts.length; i++) {\n            ts[i] = new Thread(() -> {\n                for (int j = 0; j < 10_000; j++) {\n                    lock.lock();\n                    try { counter++; } finally { lock.unlock(); }\n                }\n            });\n            ts[i].start();\n        }\n        for (Thread t : ts) t.join();\n        System.out.println(\"4 个线程各加 1 万次: \" + counter);\n        System.out.println(\"释放后 state = \" + lock.state());\n\n        lock.lock();\n        System.out.println(\"加锁后 state = \" + lock.state());\n        System.out.println(\"同一线程再次 tryLock: \" + lock.tryLock() + \"（不可重入）\");\n        lock.unlock();\n\n        Gate gate = new Gate();\n        CountDownLatch done = new CountDownLatch(3);\n        for (int i = 0; i < 3; i++) {\n            new Thread(() -> { gate.acquireShared(1); done.countDown(); }).start();\n        }\n        gate.releaseShared(1); // 开门：共享模式会把排队的线程依次全部唤醒\n        done.await();\n        System.out.println(\"开门后通过的线程数: \" + (3 - done.getCount()));\n    }\n}", run: "java MiniLock.java", output: "4 个线程各加 1 万次: 40000\n释放后 state = 0\n加锁后 state = 1\n同一线程再次 tryLock: false（不可重入）\n开门后通过的线程数: 3" },
    quiz: [
      { code: "AQS 的 state 为什么要用 volatile + CAS？", opts: ["volatile 保证可见性，CAS 保证\"比较并修改\"是原子的","只是为了性能，去掉也没关系","volatile 就能保证 state++ 是原子的"], ans: 0, explain: "volatile 只保证可见性和有序性，不保证复合操作原子；抢锁必须用 CAS 一步完成\"是 0 才改成 1\"。" },
      { code: "// 今天的 Mutex\nlock.lock();\nSystem.out.println(lock.tryLock());", opts: ["true","false","死锁卡住"], ans: 1, explain: "tryAcquire 只认 state 从 0 到 1，持有者自己再来也是 CAS 失败。tryLock 不会排队，直接返回 false；如果调 lock() 才会把自己卡死。" },
      { code: "CountDownLatch(3) 的 state 初始值是多少？countDown 做了什么？", opts: ["0，countDown 让它加 1","3，countDown 用 CAS 减 1，减到 0 时唤醒所有等待线程","3，countDown 会阻塞调用者"], ans: 1, explain: "CountDownLatch 用共享模式，tryAcquireShared 判断 state 是否为 0，tryReleaseShared 负责减 1。" },
      { code: "非公平锁的\"非公平\"体现在哪？", opts: ["随机挑一个排队线程唤醒","新来的线程不排队，先 CAS 抢一次，可能插到排队线程前面","持有锁的线程可以永远不释放"], ans: 1, explain: "队列内部依然是 FIFO 唤醒，只是新线程有一次插队机会。好处是少一次线程切换，吞吐更高。" },
    ],
    recall: [
      ["AQS 的核心结构？","一个 volatile int state + 一个 CLH 变体的 FIFO 双向等待队列，抢不到的线程入队 park，释放时唤醒后继。"],
      ["AQS 为什么用模板方法模式？","排队、阻塞、唤醒的通用逻辑放在 AQS；\"怎样算获取成功\"由子类重写 tryAcquire / tryRelease 等方法决定。"],
      ["ReentrantLock、Semaphore、CountDownLatch 的 state 分别表示什么？","重入次数、剩余许可数、剩余计数。"],
    ],
    task: "改造今天的 <code>MiniLock.java</code>，让 Mutex 变成<b>可重入</b>的：<code>tryAcquire</code> 里如果 owner 是当前线程，就把 state 加 1 并返回 true；<code>tryRelease</code> 减 1，减到 0 才清空 owner。验证：同一线程 lock 两次、unlock 两次后 state 为 0，4 个线程累加结果仍是 40000。",
    ai: "我今天学了 AQS。请你扮演阿里的 Java 面试官，围绕\"AQS 原理\"连续追问我 4 个问题（比如 state 的含义、入队过程、为什么双向链表、公平与非公平），一次只问一个，等我回答后指出漏掉的关键词，不要直接给标准答案。",
  },

  135: {
    goal: "会用 ReentrantLock 的 tryLock、可中断、公平锁，能用 Condition 写出生产者-消费者",
    why: "\"synchronized 和 ReentrantLock 的区别\"是并发第一高频题；Condition 是阻塞队列的实现原理，面试常让手写",
    theory: `
<p><b>结论</b>：ReentrantLock 是基于 AQS 的可重入独占锁，功能是 synchronized 的超集：能<b>超时</b>、能<b>响应中断</b>、能选<b>公平</b>、能挂<b>多个条件队列</b>。代价是必须手动在 finally 里 unlock。</p>
<pre>lock.lock();          // 放在 try 外面：加锁失败时不应该执行 unlock
try {
    // 临界区
} finally {
    lock.unlock();    // 一定在 finally，否则异常时锁永远不释放
}</pre>
<table>
<tr><th>对比</th><th>synchronized</th><th>ReentrantLock</th></tr>
<tr><td>实现</td><td>JVM 关键字，monitorenter / monitorexit</td><td>Java 类，基于 AQS</td></tr>
<tr><td>释放</td><td>自动（包括异常）</td><td>手动 unlock，写在 finally</td></tr>
<tr><td>超时 / 尝试</td><td>不支持</td><td><code>tryLock()</code>、<code>tryLock(100, MILLISECONDS)</code></td></tr>
<tr><td>可中断</td><td>等锁时不能被中断</td><td><code>lockInterruptibly()</code></td></tr>
<tr><td>公平性</td><td>非公平</td><td>默认非公平，<code>new ReentrantLock(true)</code> 公平</td></tr>
<tr><td>条件队列</td><td>一个（wait / notify）</td><td>多个 <code>newCondition()</code></td></tr>
<tr><td>可重入</td><td>是</td><td>是，state 记重入次数</td></tr>
</table>
<p><b>Condition 怎么工作</b>：</p>
<ul>
<li><code>await()</code>：<b>释放锁</b>，进入这个 Condition 自己的条件队列睡觉；被唤醒后要<b>重新抢锁</b>，抢到才从 await 返回。</li>
<li><code>signal()</code>：把条件队列里的第一个节点转移到 AQS 的同步队列，让它去排队抢锁。</li>
<li>await 必须放在 <code>while</code> 循环里判断条件，不能用 if。原因是虚假唤醒，以及被唤醒到抢到锁之间条件可能又被别人改了。</li>
<li>两个 Condition 的好处：生产者只叫醒消费者，消费者只叫醒生产者。用 <code>notifyAll</code> 会把同类线程也叫醒，白白竞争。</li>
</ul>
<p><b>什么时候用哪个</b>：简单互斥用 synchronized，代码短、不会忘记解锁，JDK 6 以后性能差不多；需要超时放弃、可中断、多个条件时用 ReentrantLock。读多写少用 <code>ReentrantReadWriteLock</code>，追求极致读性能用 <code>StampedLock</code> 的乐观读。</p>
<p><b>常见坑</b>：lock 写在 try 里面，加锁抛异常后 finally 去 unlock 别人的锁，会抛 <code>IllegalMonitorStateException</code>；重入了两次只 unlock 一次，锁永远不释放；在 await 之前没持有锁，同样抛 IllegalMonitorStateException。</p>
<p><b>面试这样答：</b>两者都是可重入的独占锁。synchronized 是 JVM 关键字，自动加解锁，异常时也会释放；ReentrantLock 是基于 AQS 的 API，需要在 finally 里手动 unlock，但多了 tryLock 超时、lockInterruptibly 可中断、公平锁选项和多个 Condition。Condition 的 await 会释放锁进入条件队列，signal 把节点转到同步队列重新抢锁，所以 await 要放在 while 里。简单场景我用 synchronized，需要超时放弃或多条件等待时用 ReentrantLock，比如手写阻塞队列。</p>`,
    code: { file: "BoundedBuffer.java", verified: true, src: "import java.util.ArrayDeque;\nimport java.util.concurrent.TimeUnit;\nimport java.util.concurrent.locks.Condition;\nimport java.util.concurrent.locks.ReentrantLock;\n\n// 用 ReentrantLock + 两个 Condition 写一个有界缓冲区（ArrayBlockingQueue 的核心原理）\npublic class BoundedBuffer {\n    private final ArrayDeque<Integer> items = new ArrayDeque<>();\n    private final int capacity;\n    private final ReentrantLock lock = new ReentrantLock();\n    private final Condition notFull = lock.newCondition();  // 生产者在这里等\"有空位\"\n    private final Condition notEmpty = lock.newCondition(); // 消费者在这里等\"有数据\"\n\n    BoundedBuffer(int capacity) { this.capacity = capacity; }\n\n    void put(int x) throws InterruptedException {\n        lock.lock();\n        try {\n            while (items.size() == capacity) notFull.await(); // 必须用 while，防虚假唤醒\n            items.addLast(x);\n            notEmpty.signal(); // 只叫醒消费者，不会误叫生产者\n        } finally { lock.unlock(); }\n    }\n\n    int take() throws InterruptedException {\n        lock.lock();\n        try {\n            while (items.isEmpty()) notEmpty.await();\n            int x = items.removeFirst();\n            notFull.signal();\n            return x;\n        } finally { lock.unlock(); }\n    }\n\n    public static void main(String[] args) throws Exception {\n        BoundedBuffer buf = new BoundedBuffer(2);\n        int[] sum = {0};\n        Thread producer = new Thread(() -> {\n            try { for (int i = 1; i <= 10; i++) buf.put(i); } catch (InterruptedException ignored) { }\n        });\n        Thread consumer = new Thread(() -> {\n            try { for (int i = 0; i < 10; i++) sum[0] += buf.take(); } catch (InterruptedException ignored) { }\n        });\n        producer.start(); consumer.start();\n        producer.join(); consumer.join();\n        System.out.println(\"消费总和: \" + sum[0]);\n\n        // 可重入：同一线程加锁两次，要解锁两次\n        ReentrantLock re = new ReentrantLock();\n        re.lock(); re.lock();\n        System.out.println(\"重入次数: \" + re.getHoldCount());\n        re.unlock(); re.unlock();\n        System.out.println(\"解锁后是否还被持有: \" + re.isLocked());\n\n        // tryLock 超时：锁被别人拿着时，等 100ms 拿不到就放弃\n        ReentrantLock busy = new ReentrantLock();\n        busy.lock();\n        boolean[] got = {true};\n        Thread other = new Thread(() -> {\n            try { got[0] = busy.tryLock(100, TimeUnit.MILLISECONDS); } catch (InterruptedException ignored) { }\n        });\n        other.start(); other.join();\n        busy.unlock();\n        System.out.println(\"另一个线程 tryLock(100ms): \" + got[0]);\n\n        System.out.println(\"默认是否公平锁: \" + new ReentrantLock().isFair());\n        System.out.println(\"new ReentrantLock(true) 是否公平: \" + new ReentrantLock(true).isFair());\n    }\n}", run: "java BoundedBuffer.java", output: "消费总和: 55\n重入次数: 2\n解锁后是否还被持有: false\n另一个线程 tryLock(100ms): false\n默认是否公平锁: false\nnew ReentrantLock(true) 是否公平: true" },
    quiz: [
      { code: "ReentrantLock lock = new ReentrantLock();\nlock.lock(); lock.lock();\nlock.unlock();\nSystem.out.println(lock.isLocked());", opts: ["true","false","抛 IllegalMonitorStateException"], ans: 0, explain: "加了两次只解了一次，state 还是 1，锁仍被持有。" },
      { code: "Condition 的 await() 为什么要写在 while 里？", opts: ["while 比 if 性能高","防虚假唤醒，并且醒来到抢到锁之间条件可能已被别人改掉","Java 语法要求"], ans: 1, explain: "被唤醒只代表\"可以再检查一次\"，不代表条件一定成立，必须重新判断。" },
      { code: "下面哪个是 synchronized 做不到、ReentrantLock 能做到的？", opts: ["可重入","异常时自动释放锁","等锁时设置超时，拿不到就放弃"], ans: 2, explain: "tryLock(timeout) 是 ReentrantLock 独有的。可重入两者都支持，自动释放反而是 synchronized 的优势。" },
      { code: "try {\n  lock.lock();\n  ...\n} finally {\n  lock.unlock();\n}\n这样写有什么问题？", opts: ["没问题","lock() 抛异常没拿到锁时 finally 仍会 unlock，释放没持有的锁会抛 IllegalMonitorStateException","会造成死锁"], ans: 1, explain: "规范写法是 lock() 放在 try 外面的上一行，确保只有加锁成功才进入 try。" },
    ],
    recall: [
      ["synchronized 和 ReentrantLock 的区别？","都可重入。前者 JVM 实现、自动释放；后者基于 AQS，手动 finally 解锁，支持 tryLock 超时、可中断、公平锁、多个 Condition。"],
      ["Condition 的 await / signal 做了什么？","await 释放锁进入条件队列等待，被唤醒后重新抢锁；signal 把条件队列的首节点转移到同步队列。"],
    ],
    task: "在今天的 <code>BoundedBuffer</code> 上加一个方法 <code>boolean offer(int x, long ms)</code>：缓冲区满时最多等 ms 毫秒，超时返回 false。提示：用 <code>notFull.awaitNanos(nanos)</code>，它返回剩余等待时间，小于等于 0 就是超时。写一个容量 1 的缓冲区验证：先 offer 成功，再 offer(…, 50) 返回 false。",
    ai: "我手写了一个基于 ReentrantLock + Condition 的有界缓冲区（代码贴在下面）。请你像代码评审一样，只指出并发安全问题和可以改进的地方（比如 signal 和 signalAll 的选择、中断处理），每个问题说明原因，不要直接给修改后的完整代码。\n（粘贴你的代码）",
  },

  136: {
    goal: "分清 CountDownLatch、Semaphore、CyclicBarrier 各自解决什么问题，能选对工具",
    why: "\"等多个子任务完成再汇总\"\"限制下游并发数\"是后端每天都会写的代码；三者的区别是面试常考对比题",
    theory: `
<p><b>结论</b>：三个工具解决三种不同的"协调"问题。</p>
<table>
<tr><th>工具</th><th>一句话</th><th>能重用吗</th><th>典型场景</th></tr>
<tr><td><b>CountDownLatch</b></td><td>一个（或多个）线程<b>等其他 N 件事做完</b></td><td>不能，归零就结束</td><td>主线程等 5 个子任务完成再汇总；服务启动等依赖就绪</td></tr>
<tr><td><b>Semaphore</b></td><td>同一时刻<b>最多 N 个</b>线程进去</td><td>能，许可借了还</td><td>限制调用大模型 API 的并发数、限制数据库导出任务数</td></tr>
<tr><td><b>CyclicBarrier</b></td><td>N 个线程<b>互相等</b>，到齐了一起走</td><td>能，一轮结束自动重置</td><td>多线程分阶段计算，每阶段结束合并一次结果</td></tr>
</table>
<p>前端类比：CountDownLatch 像 <code>await Promise.all(tasks)</code>；Semaphore 像 <code>p-limit(3)</code> 控制最多 3 个请求同时发出；CyclicBarrier 前端没有直接对应，可以想成"多人游戏每一关所有人准备好才开始"。</p>
<p><b>常用 API</b>：</p>
<pre>CountDownLatch latch = new CountDownLatch(5);
latch.countDown();                       // 子任务完成时调用，计数减 1
latch.await(3, TimeUnit.SECONDS);        // 线上一定带超时，返回 false 说明没等齐

Semaphore sem = new Semaphore(3);
sem.acquire();                           // 拿不到许可就阻塞
try { callLlm(); } finally { sem.release(); }   // 一定在 finally 还
boolean ok = sem.tryAcquire(200, TimeUnit.MILLISECONDS); // 拿不到就降级

CyclicBarrier barrier = new CyclicBarrier(3, () -&gt; merge()); // 最后一个到达的线程执行 merge
barrier.await();</pre>
<ul>
<li><b>CountDownLatch</b> 基于 AQS 共享模式，state 是计数。countDown 的次数要和 N 对上，<b>countDown 要写在 finally 里</b>，不然某个子任务抛异常，主线程会一直等。</li>
<li><b>Semaphore</b> 基于 AQS 共享模式，state 是许可数，也有公平 / 非公平两种。注意它限的是<b>并发数</b>，不是 QPS（每秒请求数），限 QPS 要用令牌桶，比如 Guava RateLimiter。</li>
<li><b>CyclicBarrier</b> 内部用 ReentrantLock + Condition 实现，不直接继承 AQS。某个线程等待超时或被中断，屏障会变成 broken，其他线程收到 <code>BrokenBarrierException</code>。</li>
<li>更灵活的还有 <code>Phaser</code>（参与者数量可以动态变化），用得少，知道名字即可。</li>
</ul>
<p><b>实际项目里</b>：很多"等全部完成"的场景现在用 <code>CompletableFuture.allOf</code> 更方便（第 143 天）；但 Semaphore 限并发依然常用，比如第 146 天的文档入库和第 35 周的批量 Embedding，都要控制同时调用上游接口的数量，避免触发 429 限流。</p>
<p><b>面试这样答：</b>CountDownLatch 是一个线程等其他 N 个任务完成，计数减到 0 后放行，只能用一次；CyclicBarrier 是 N 个线程互相等，到齐后一起继续，还能执行一个汇总动作，可以循环使用；Semaphore 是许可证，控制同时访问资源的线程数。前两个一个是"等别人"，一个是"互相等"。CountDownLatch 和 Semaphore 基于 AQS 共享模式，CyclicBarrier 基于 ReentrantLock 加 Condition。项目里我用 Semaphore 限制调用大模型接口的并发，countDown 和 release 都放在 finally 里。</p>`,
    code: { file: "SyncTools.java", verified: true, src: "import java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicInteger;\n\n// 三件套：CountDownLatch 等大家做完、Semaphore 限并发、CyclicBarrier 大家到齐再一起走\npublic class SyncTools {\n    public static void main(String[] args) throws Exception {\n        // 1. CountDownLatch：5 个线程各算一段，主线程等全部算完再汇总\n        CountDownLatch latch = new CountDownLatch(5);\n        long[] parts = new long[5];\n        for (int i = 0; i < 5; i++) {\n            int idx = i;\n            new Thread(() -> {\n                long s = 0;\n                for (int k = idx * 200 + 1; k <= (idx + 1) * 200; k++) s += k; // 每段 200 个数\n                parts[idx] = s;\n                latch.countDown();\n            }).start();\n        }\n        latch.await(); // 计数归零前一直阻塞\n        long total = 0;\n        for (long p : parts) total += p;\n        System.out.println(\"1～1000 分 5 段求和: \" + total);\n\n        // 2. Semaphore：10 个任务抢 3 个许可，同一时刻最多 3 个在跑\n        Semaphore sem = new Semaphore(3);\n        AtomicInteger running = new AtomicInteger(), peak = new AtomicInteger();\n        ExecutorService pool = Executors.newFixedThreadPool(10);\n        for (int i = 0; i < 10; i++) {\n            pool.submit(() -> {\n                sem.acquire();\n                try {\n                    int now = running.incrementAndGet();\n                    peak.accumulateAndGet(now, Math::max); // 记录出现过的最大并发\n                    Thread.sleep(30);\n                    running.decrementAndGet();\n                } finally { sem.release(); }\n                return null;\n            });\n        }\n        pool.shutdown();\n        pool.awaitTermination(5, TimeUnit.SECONDS);\n        System.out.println(\"峰值并发不超过 3: \" + (peak.get() <= 3));\n        System.out.println(\"许可全部归还: \" + (sem.availablePermits() == 3));\n\n        // 3. CyclicBarrier：3 个线程跑 2 轮，每轮到齐后触发一次汇总动作，屏障可重复使用\n        AtomicInteger rounds = new AtomicInteger();\n        CyclicBarrier barrier = new CyclicBarrier(3, rounds::incrementAndGet);\n        Thread[] ts = new Thread[3];\n        for (int i = 0; i < 3; i++) {\n            ts[i] = new Thread(() -> {\n                try {\n                    for (int r = 0; r < 2; r++) barrier.await();\n                } catch (Exception e) { throw new RuntimeException(e); }\n            });\n            ts[i].start();\n        }\n        for (Thread t : ts) t.join();\n        System.out.println(\"屏障触发轮数: \" + rounds.get());\n        System.out.println(\"latch 用完后的计数: \" + latch.getCount() + \"（一次性，不能重置）\");\n    }\n}", run: "java SyncTools.java", output: "1～1000 分 5 段求和: 500500\n峰值并发不超过 3: true\n许可全部归还: true\n屏障触发轮数: 2\nlatch 用完后的计数: 0（一次性，不能重置）" },
    quiz: [
      { code: "CountDownLatch latch = new CountDownLatch(3);\n// 只有 2 个子任务调用了 countDown，第 3 个抛异常没调用\nlatch.await();", opts: ["正常返回","主线程永远阻塞","抛 BrokenBarrierException"], ans: 1, explain: "计数停在 1，await 不带超时就会一直等。countDown 要写在 finally，await 线上要带超时。" },
      { code: "想做到\"每秒最多调用 100 次接口\"，用哪个？", opts: ["Semaphore(100)","CountDownLatch(100)","令牌桶限流（如 Guava RateLimiter）"], ans: 2, explain: "Semaphore 限制的是同一时刻的并发数，不是单位时间的次数。请求很快时，Semaphore(100) 每秒可能放过几千次。" },
      { code: "CyclicBarrier barrier = new CyclicBarrier(3, action);\n3 个线程各调用 2 次 await，action 执行几次？", opts: ["1 次","2 次","6 次"], ans: 1, explain: "每凑齐 3 个算一轮，执行一次 action 后自动重置，2 轮就是 2 次。" },
      { code: "哪个工具不是直接基于 AQS 实现的？", opts: ["CountDownLatch","Semaphore","CyclicBarrier"], ans: 2, explain: "CyclicBarrier 内部用 ReentrantLock + Condition（ReentrantLock 才基于 AQS）。" },
    ],
    recall: [
      ["CountDownLatch 和 CyclicBarrier 的区别？","前者一个线程等 N 个任务完成，一次性；后者 N 个线程互相等到齐再走，可循环使用，还能执行汇总动作。"],
      ["Semaphore 用来做什么？要注意什么？","控制同时访问资源的线程数（并发数），release 必须放在 finally；它不能直接限制 QPS。"],
    ],
    task: "写 <code>LlmLimiter.java</code>：模拟 20 个\"调用大模型\"的任务（每个 sleep 20ms），用 <code>Semaphore(5)</code> 限制最多 5 个同时调用，用 <code>CountDownLatch(20)</code> 等全部完成后打印\"完成 20 个，峰值并发不超过 5: true\"。要求 countDown 和 release 都写在 finally 里。",
    ai: "请你出 4 个真实业务场景（比如\"导出报表时限制同时只有 2 个任务\"\"服务启动时等配置和缓存都加载完\"），让我判断该用 CountDownLatch、Semaphore、CyclicBarrier 还是 CompletableFuture。一次给一个场景，我回答后你点评理由，不要先公布答案。",
  },

  137: {
    goal: "讲清 ConcurrentHashMap 在 JDK 8 的 put / get / 扩容 / size 原理，会用 merge、compute 写并发安全的代码",
    why: "ConcurrentHashMap 是本地缓存、计数器的首选容器；\"JDK 7 和 8 的区别\"\"为什么不能放 null\"是 HashMap 之后的必问追问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>红黑树</td><td>自平衡的二叉查找树，查找 O(log n)，链表太长时转成它</td></tr><tr><td>sizeCtl</td><td>CHM 的控制字段：-1 表示正在初始化，负数扩容中，正数是扩容阈值</td></tr><tr><td>Thread.yield()</td><td>提示调度器“我先让一下”，线程回到就绪状态等再次调度</td></tr><tr><td>helpTransfer</td><td>put 时发现正在扩容，先帮忙搬一段桶，搬完再写</td></tr><tr><td>hash 高位异或</td><td>h ^ (h &gt;&gt;&gt; 16)：让高位也影响下标，数组小时少冲突</td></tr></table>
<p><b>结论</b>：JDK 8 的 ConcurrentHashMap 结构和 HashMap 一样（数组 + 链表 + 红黑树），并发控制靠两招：<b>空桶用 CAS 放</b>，<b>非空桶用 synchronized 锁住桶的头节点</b>。锁的粒度是一个桶，不同桶的写入互不影响。</p>
<table>
<tr><th>版本</th><th>结构</th><th>加锁方式</th><th>并发度</th></tr>
<tr><td>JDK 7</td><td>Segment 数组，每个 Segment 是一个小 HashMap</td><td>Segment 继承 ReentrantLock，锁整段</td><td>默认 16，创建后不能变</td></tr>
<tr><td>JDK 8+</td><td>Node 数组 + 链表 + 红黑树</td><td>CAS + synchronized 锁桶头</td><td>等于桶的数量，随扩容增长</td></tr>
</table>
<p><b>put 的流程</b>：</p>
<ol>
<li>key 或 value 为 null，直接抛 NPE。</li>
<li>算 hash（高 16 位异或低 16 位，再保证是正数）。为什么这样做：下标是 <code>hash &amp; (n - 1)</code>，数组长度 n 小的时候只用到 hash 的低几位，高位完全浪费；把高 16 位异或进来，高位不同的 key 也能分到不同的桶。保证正数是因为负数 hash 被留作特殊标记（如 MOVED = -1）。</li>
<li>数组还没初始化：CAS 修改 <code>sizeCtl</code> 抢到初始化权的线程负责建数组，其他线程 <code>Thread.yield()</code> 等待。</li>
<li>目标桶为空：CAS 放入新节点，失败就重试，<b>不加锁</b>。</li>
<li>桶头节点的 hash 是 <code>MOVED(-1)</code>：说明正在扩容，当前线程先去<b>帮忙迁移</b>（helpTransfer）。</li>
<li>否则 <code>synchronized (头节点)</code>，在链表或红黑树里插入或覆盖。</li>
<li>链表长度到 8 且数组长度至少 64 时转红黑树；最后 <code>addCount</code> 计数，超过阈值触发扩容。</li>
</ol>
<ul>
<li><b>get 不加锁</b>：Node 的 val 和 next 都是 volatile，读操作总能看到最新写入的值。</li>
<li><b>多线程协作扩容</b>：每个线程认领一段桶（至少 16 个）去迁移，迁完的桶放一个 <code>ForwardingNode</code>，读到它的 get 会去新数组找。</li>
<li><b>size 怎么算</b>：借鉴 LongAdder，用 <code>baseCount</code> 加 <code>CounterCell[]</code> 分散计数，减少 CAS 冲突。size 是一个估计值，大 Map 推荐用 <code>mappingCount()</code>（返回 long）。</li>
</ul>
<p><b>为什么不允许 null</b>：<code>get(k)</code> 返回 null 时，单线程的 HashMap 可以再调 <code>containsKey</code> 区分"没有这个 key"和"值就是 null"；并发场景下两次调用之间别的线程可能改了数据，这个歧义无法消除，所以直接禁止。</p>
<p><b>最容易写错的地方</b>：每个方法单独是线程安全的，但组合起来不是。</p>
<pre>// ❌ 先 get 再 put：两个线程可能都读到 5，都写回 6，丢一次更新
Integer old = map.get(k);
map.put(k, old == null ? 1 : old + 1);

// ✅ 原子方法
map.merge(k, 1, Integer::sum);
map.computeIfAbsent(userId, id -&gt; loadFromDb(id));   // 并发加载只执行一次
map.putIfAbsent(k, v);</pre>
<p>注意 <code>compute</code> 系列的函数会在锁住桶的情况下执行，里面<b>不要放慢操作</b>（如远程调用），也不要在里面修改同一个 Map（JDK 8 可能死循环，JDK 9+ 抛 <code>IllegalStateException: Recursive update</code>）。高并发计数优先用 <code>LongAdder</code>，或者 <code>ConcurrentHashMap&lt;String, LongAdder&gt;</code>。</p>
<p><b>面试这样答：</b>JDK 7 用 Segment 分段锁，每段是一个继承 ReentrantLock 的小哈希表，并发度默认 16。JDK 8 改成数组加链表加红黑树，put 时空桶用 CAS 插入，非空桶用 synchronized 锁桶头节点，锁粒度细到单个桶；get 不加锁，靠 volatile 保证可见。扩容时多个线程按区间协作迁移，迁完的桶放 ForwardingNode；size 用 baseCount 加 CounterCell 分散计数。key 和 value 不允许 null，是为了避免并发下无法区分"不存在"和"值为 null"。使用时复合操作要用 merge、compute 这类原子方法。</p>`,
    code: { file: "ChmDemo.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicInteger;\nimport java.util.concurrent.atomic.LongAdder;\n\n// ConcurrentHashMap 的正确用法：用原子方法（merge / compute），不要\"先 get 再 put\"\npublic class ChmDemo {\n    public static void main(String[] args) throws Exception {\n        String[] words = {\"java\", \"react\", \"java\", \"vue\", \"java\", \"react\"};\n        ConcurrentHashMap<String, Integer> counts = new ConcurrentHashMap<>();\n        ExecutorService pool = Executors.newFixedThreadPool(4);\n        // 4 个线程，每个把 words 统计 1000 遍\n        for (int t = 0; t < 4; t++) {\n            pool.submit(() -> {\n                for (int r = 0; r < 1000; r++)\n                    for (String w : words) counts.merge(w, 1, Integer::sum); // 原子的\"读-改-写\"\n            });\n        }\n        pool.shutdown();\n        pool.awaitTermination(5, TimeUnit.SECONDS);\n        System.out.println(\"词频: \" + new TreeMap<>(counts)); // TreeMap 排序，输出稳定\n\n        // computeIfAbsent：同一个 key 并发加载，加载函数只执行一次（适合本地缓存）\n        ConcurrentHashMap<String, String> cache = new ConcurrentHashMap<>();\n        AtomicInteger loads = new AtomicInteger();\n        CountDownLatch start = new CountDownLatch(1);\n        Thread[] ts = new Thread[8];\n        for (int i = 0; i < ts.length; i++) {\n            ts[i] = new Thread(() -> {\n                try { start.await(); } catch (InterruptedException ignored) { }\n                cache.computeIfAbsent(\"user:1\", k -> { loads.incrementAndGet(); return \"Bear\"; });\n            });\n            ts[i].start();\n        }\n        start.countDown(); // 8 个线程同时开跑\n        for (Thread t : ts) t.join();\n        System.out.println(\"8 个线程抢着加载，加载次数: \" + loads.get());\n\n        // LongAdder：高并发计数比 AtomicLong 更快（分段累加，读时求和）\n        LongAdder pv = new LongAdder();\n        Thread[] adders = new Thread[4];\n        for (int i = 0; i < 4; i++) {\n            adders[i] = new Thread(() -> { for (int k = 0; k < 25_000; k++) pv.increment(); });\n            adders[i].start();\n        }\n        for (Thread t : adders) t.join();\n        System.out.println(\"LongAdder 计数: \" + pv.sum());\n\n        // 和 HashMap 不同：key / value 都不能是 null\n        try {\n            counts.put(null, 1);\n        } catch (NullPointerException e) {\n            System.out.println(\"put(null, 1): NullPointerException\");\n        }\n        Map<String, Integer> hm = new HashMap<>();\n        hm.put(null, 1);\n        System.out.println(\"HashMap 允许 null key: \" + hm.containsKey(null));\n    }\n}", run: "java ChmDemo.java", output: "词频: {java=12000, react=8000, vue=4000}\n8 个线程抢着加载，加载次数: 1\nLongAdder 计数: 100000\nput(null, 1): NullPointerException\nHashMap 允许 null key: true" },
    quiz: [
      { code: "ConcurrentHashMap<String, Integer> m = new ConcurrentHashMap<>();\nm.put(\"a\", null);", opts: ["正常存入","抛 NullPointerException","存入后 get 返回 0"], ans: 1, explain: "key 和 value 都不允许为 null。" },
      { code: "// 多线程同时执行\nInteger v = map.get(k);\nmap.put(k, v == null ? 1 : v + 1);\n结果一定准确吗？", opts: ["准确，ConcurrentHashMap 是线程安全的","不准确，get 和 put 之间可能被其他线程插入，会丢更新"], ans: 1, explain: "单个方法安全不等于组合安全。应该用 merge(k, 1, Integer::sum)。" },
      { code: "JDK 8 的 ConcurrentHashMap put 到一个空桶时：", opts: ["synchronized 锁整个数组","CAS 放入节点，不加锁","ReentrantLock 锁住 Segment"], ans: 1, explain: "空桶用 CAS；非空桶才 synchronized 锁头节点。锁 Segment 是 JDK 7 的做法。" },
      { code: "get 方法为什么不用加锁也能读到最新值？", opts: ["get 内部偷偷加了读锁","Node 的 val 和 next 用 volatile 修饰","因为 get 只在单线程调用"], ans: 1, explain: "volatile 写对后续的 volatile 读可见，配合 table 本身的 volatile 读，get 全程无锁。" },
    ],
    recall: [
      ["JDK 7 和 JDK 8 的 ConcurrentHashMap 区别？","7 用 Segment 分段锁（ReentrantLock），并发度固定 16；8 用 CAS + synchronized 锁桶头，结构是数组 + 链表 + 红黑树，粒度更细。"],
      ["ConcurrentHashMap 为什么不允许 null？","并发下 get 返回 null 无法区分\"不存在\"和\"值为 null\"，两次调用之间数据可能被改，所以直接禁止。"],
      ["怎么用 ConcurrentHashMap 写一个并发安全的计数？","用 merge(k, 1, Integer::sum) 或 compute，计数量很大时值用 LongAdder；不要先 get 再 put。"],
    ],
    task: "写 <code>LocalCache.java</code>：用 <code>ConcurrentHashMap</code> 实现一个带过期时间的本地缓存，方法 <code>get(String key, Function&lt;String,String&gt; loader)</code>，没命中或已过期时用 loader 加载。要求：8 个线程同时 get 同一个 key，loader 只执行 1 次（提示：<code>compute</code> 里判断是否过期）。打印加载次数验证。",
    ai: "请你扮演字节的面试官，从\"HashMap 线程不安全的表现\"开始，逐步追问到 ConcurrentHashMap 的 put 流程、扩容、size 计算。每次只问一个问题，我答完你先说\"答到了哪些点、漏了哪些点\"，再问下一个，不要直接给出完整答案。",
  },

  138: {
    goal: "分清 5 种常用阻塞队列和 4 组存取方法，知道线程池为什么必须用有界队列",
    why: "阻塞队列是线程池、MQ 消费、延迟任务的底座；\"Executors 为什么被禁用\"的答案就藏在队列里",
    theory: `
<p><b>结论</b>：阻塞队列 = 线程安全的队列 + 两种自动阻塞：<b>满了放不进去就等</b>，<b>空了取不到就等</b>。用它写生产者-消费者，不需要自己写 wait / notify。</p>
<p>前端类比：像一个有容量上限的异步消息通道，<code>await channel.send()</code> 满了会挂起，<code>await channel.receive()</code> 空了会挂起。浏览器里的 Streams API 背压（backpressure）是同一个思路。</p>
<table>
<tr><th>操作</th><th>抛异常</th><th>返回特殊值</th><th>一直阻塞</th><th>超时退出</th></tr>
<tr><td>放入</td><td>add</td><td>offer → false</td><td><b>put</b></td><td>offer(e, 时间)</td></tr>
<tr><td>取出</td><td>remove</td><td>poll → null</td><td><b>take</b></td><td>poll(时间)</td></tr>
<tr><td>查看队头</td><td>element</td><td>peek</td><td>-</td><td>-</td></tr>
</table>
<table>
<tr><th>队列</th><th>结构 / 容量</th><th>特点</th><th>谁在用</th></tr>
<tr><td><b>ArrayBlockingQueue</b></td><td>数组，有界，必须指定</td><td>一把锁 + notEmpty / notFull 两个 Condition</td><td>自定义线程池首选</td></tr>
<tr><td><b>LinkedBlockingQueue</b></td><td>链表，默认 Integer.MAX_VALUE</td><td>putLock、takeLock 两把锁，存取可并行，吞吐高</td><td>newFixedThreadPool（无界，危险）</td></tr>
<tr><td><b>SynchronousQueue</b></td><td>容量 0</td><td>放的人必须等到取的人，一手交一手</td><td>newCachedThreadPool</td></tr>
<tr><td><b>PriorityBlockingQueue</b></td><td>堆，无界</td><td>按优先级出队</td><td>VIP 任务优先</td></tr>
<tr><td><b>DelayQueue</b></td><td>优先级堆，无界</td><td>元素到期才能取出</td><td>订单超时取消、定时重试</td></tr>
</table>
<ul>
<li><b>为什么阿里规范禁止用 Executors 创建线程池</b>：<code>newFixedThreadPool</code> 和 <code>newSingleThreadExecutor</code> 用的是不传容量的 LinkedBlockingQueue，任务堆积到几百万个会 OOM；<code>newCachedThreadPool</code> 用 SynchronousQueue + 最大线程数 Integer.MAX_VALUE，会创建海量线程。正确做法是 <code>new ThreadPoolExecutor</code> + 有界队列。</li>
<li><b>ArrayBlockingQueue vs LinkedBlockingQueue</b>：前者一把锁，内存连续，没有节点对象的 GC 压力；后者两把锁，生产和消费可以同时进行。容量都要明确指定。</li>
<li><b>优雅停止消费者</b>：放一个"毒丸"对象（今天代码里的 -1），消费者取到就退出；或者调用消费者线程的 <code>interrupt()</code>，take 会抛 InterruptedException。</li>
<li><b>DelayQueue 的局限</b>：只在单机内存里，服务重启任务就没了。分布式场景用 Redis ZSet（score 存到期时间）或 RocketMQ 延时消息，第 31 周讲 MQ 时展开。</li>
</ul>
<p><b>面试这样答：</b>阻塞队列在队列满时让生产者阻塞、空时让消费者阻塞，存取有抛异常、返回特殊值、阻塞、超时四组方法，阻塞的是 put 和 take。常用的有：ArrayBlockingQueue 数组有界、一把锁两个条件；LinkedBlockingQueue 链表、默认近乎无界、存取两把锁；SynchronousQueue 不存元素，用在 CachedThreadPool；PriorityBlockingQueue 按优先级；DelayQueue 到期才能取。Executors 的 Fixed 和 Single 用了无界 LinkedBlockingQueue，Cached 最大线程数无上限，都有 OOM 风险，所以线上用 ThreadPoolExecutor 加有界队列。</p>`,
    code: { file: "QueueDemo.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\n\n// 常用阻塞队列的行为对比：满了 / 空了的时候分别会怎样\npublic class QueueDemo {\n    // DelayQueue 的元素：到期时间越早越先出队\n    record Job(String name, long runAt) implements Delayed {\n        public long getDelay(TimeUnit unit) { return unit.convert(runAt - System.nanoTime(), TimeUnit.NANOSECONDS); }\n        public int compareTo(Delayed o) { return Long.compare(runAt, ((Job) o).runAt); }\n    }\n\n    public static void main(String[] args) throws Exception {\n        // 1. ArrayBlockingQueue：有界，满了 offer 返回 false，add 抛异常，put 阻塞\n        BlockingQueue<String> abq = new ArrayBlockingQueue<>(2);\n        System.out.println(\"offer a: \" + abq.offer(\"a\"));\n        System.out.println(\"offer b: \" + abq.offer(\"b\"));\n        System.out.println(\"满了 offer c: \" + abq.offer(\"c\"));\n        System.out.println(\"满了 offer(c, 50ms): \" + abq.offer(\"c\", 50, TimeUnit.MILLISECONDS));\n        try { abq.add(\"c\"); } catch (IllegalStateException e) { System.out.println(\"满了 add c: \" + e.getMessage()); }\n\n        // 2. 生产者-消费者：put / take 自动阻塞，用\"毒丸\"通知消费者结束\n        BlockingQueue<Integer> q = new ArrayBlockingQueue<>(3);\n        int[] sum = {0};\n        Thread consumer = new Thread(() -> {\n            try {\n                while (true) {\n                    int x = q.take();       // 空了就阻塞等待\n                    if (x == -1) break;     // 毒丸\n                    sum[0] += x;\n                }\n            } catch (InterruptedException ignored) { }\n        });\n        consumer.start();\n        for (int i = 1; i <= 100; i++) q.put(i); // 满了就阻塞等待\n        q.put(-1);\n        consumer.join();\n        System.out.println(\"消费 1～100 总和: \" + sum[0]);\n\n        // 3. LinkedBlockingQueue 不传容量 = Integer.MAX_VALUE，几乎无界，线上容易 OOM\n        System.out.println(\"LinkedBlockingQueue 默认剩余容量: \" + new LinkedBlockingQueue<>().remainingCapacity());\n\n        // 4. PriorityBlockingQueue：按优先级出队，不是按插入顺序\n        PriorityBlockingQueue<Integer> pq = new PriorityBlockingQueue<>(List.of(5, 1, 4, 2, 3));\n        List<Integer> order = new ArrayList<>();\n        while (!pq.isEmpty()) order.add(pq.take());\n        System.out.println(\"优先级队列出队: \" + order);\n\n        // 5. DelayQueue：到期才能取出，适合\"订单 30 分钟未支付自动取消\"\n        DelayQueue<Job> dq = new DelayQueue<>();\n        long now = System.nanoTime();\n        dq.put(new Job(\"取消订单C\", now + TimeUnit.MILLISECONDS.toNanos(300)));\n        dq.put(new Job(\"取消订单A\", now + TimeUnit.MILLISECONDS.toNanos(100)));\n        dq.put(new Job(\"取消订单B\", now + TimeUnit.MILLISECONDS.toNanos(200)));\n        System.out.println(\"还没到期 poll: \" + dq.poll());\n        List<String> fired = new ArrayList<>();\n        for (int i = 0; i < 3; i++) fired.add(dq.take().name());\n        System.out.println(\"延迟队列执行顺序: \" + fired);\n\n        // 6. SynchronousQueue：容量为 0，没人接手时 offer 直接失败\n        System.out.println(\"SynchronousQueue 无消费者 offer: \" + new SynchronousQueue<String>().offer(\"x\"));\n    }\n}", run: "java QueueDemo.java", output: "offer a: true\noffer b: true\n满了 offer c: false\n满了 offer(c, 50ms): false\n满了 add c: Queue full\n消费 1～100 总和: 5050\nLinkedBlockingQueue 默认剩余容量: 2147483647\n优先级队列出队: [1, 2, 3, 4, 5]\n还没到期 poll: null\n延迟队列执行顺序: [取消订单A, 取消订单B, 取消订单C]\nSynchronousQueue 无消费者 offer: false" },
    quiz: [
      { code: "BlockingQueue<String> q = new ArrayBlockingQueue<>(1);\nq.offer(\"a\");\nSystem.out.println(q.offer(\"b\"));", opts: ["true","false","一直阻塞"], ans: 1, explain: "offer 满了立刻返回 false；put 才会阻塞，add 会抛 IllegalStateException。" },
      { code: "Executors.newFixedThreadPool(10) 最大的风险是？", opts: ["线程数会无限增长","任务队列默认无界，任务堆积可能 OOM","会丢弃任务"], ans: 1, explain: "它用的是不传容量的 LinkedBlockingQueue，容量 Integer.MAX_VALUE。线程无限增长是 newCachedThreadPool 的风险。" },
      { code: "new SynchronousQueue<String>().offer(\"x\") 在没有消费者等待时返回？", opts: ["true","false"], ans: 1, explain: "SynchronousQueue 容量为 0，必须有线程正在 take 才能交接成功。" },
      { code: "\"下单 30 分钟未支付自动取消\"，单机实现最合适的是？", opts: ["PriorityBlockingQueue","DelayQueue","SynchronousQueue"], ans: 1, explain: "DelayQueue 按到期时间出队，未到期 take 会阻塞。分布式场景要换成 Redis ZSet 或 MQ 延时消息。" },
    ],
    recall: [
      ["阻塞队列的 4 组方法？","抛异常 add / remove；特殊值 offer / poll；阻塞 put / take；超时 offer(e,t) / poll(t)。"],
      ["ArrayBlockingQueue 和 LinkedBlockingQueue 的区别？","前者数组、必须指定容量、一把锁；后者链表、默认 Integer.MAX_VALUE、存取两把锁吞吐更高。"],
      ["为什么不能用 Executors 创建线程池？","Fixed / Single 用无界队列，Cached 线程数无上限，都可能 OOM；应该 new ThreadPoolExecutor 并用有界队列。"],
    ],
    task: "写 <code>LogPipeline.java</code>：2 个生产者各产生 500 条\"日志\"（整数），放进容量 50 的 <code>ArrayBlockingQueue</code>；1 个消费者每次用 <code>drainTo</code> 批量取最多 100 条累加。生产者结束后放毒丸让消费者退出。打印\"消费总条数 1000\"。思考：为什么日志、埋点上报常用批量消费？",
    ai: "我是前端转后端。请你用\"浏览器 Streams 背压\"或\"消息队列\"做类比，向我提问来检验我是否真正理解阻塞队列的阻塞时机和有界的意义。一次一个问题，我答错时只给提示，不要直接告诉我答案。",
  },

  139: {
    goal: "项目日 M20：把知识库检索做成 MCP Server，让 Claude / Kiro 等客户端能直接调用",
    why: "MCP 是 2025 年起 AI 应用岗面试的热点；把自己的服务暴露成 Agent 工具，是\"AI 应用 + 后端\"复合能力最直观的证明",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>JSON-RPC 2.0</td><td>用 JSON 写“调哪个方法、传什么参数”的调用格式，靠 id 对应响应</td></tr><tr><td>STDIO 传输</td><td>客户端把 Server 当子进程启动，用标准输入输出收发消息</td></tr><tr><td>Streamable HTTP</td><td>Server 是独立 HTTP 服务，可用 SSE 流式推；旧版叫 SSE 传输</td></tr><tr><td>ToolCallbackProvider</td><td>Spring AI 里把 @Tool 方法打包成 MCP 工具的 Bean</td></tr><tr><td>M4</td><td>第 4 周里程碑“登录与多会话”：每个用户只能看到自己的数据</td></tr><tr><td>M7～M8</td><td>第 7、8 周里程碑：RAG 问答和混合检索，今天复用它们的检索逻辑</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，完成里程碑 <b>M20：MCP Server</b>。交付物：把知识库检索做成 MCP 工具，在一个 MCP 客户端里实际调通，并且调用要鉴权。</p>
<p><b>MCP 是什么</b>：Model Context Protocol，一套让 AI 客户端（Claude Desktop、Kiro、Cursor 等）发现和调用外部工具的标准协议，底层是 JSON-RPC 2.0。前端类比：像浏览器扩展的标准 API，你按协议实现一次，所有支持 MCP 的客户端都能装上。</p>
<p><b>第 1 步：理解协议的三个动作（20 分钟）</b></p>
<ul>
<li><code>initialize</code>：握手，交换协议版本和能力。</li>
<li><code>tools/list</code>：客户端问"你有哪些工具"，服务端返回工具名、描述、参数的 JSON Schema。</li>
<li><code>tools/call</code>：模型决定调用某个工具，客户端带参数请求，服务端返回结果。</li>
<li>先跑一遍今天的 <code>McpSim.java</code>，看清分发、鉴权、错误码这几块。<b>坑</b>：工具描述写得太简略，模型就不知道什么时候该调用它。</li>
</ul>
<p><b>第 2 步：加依赖和配置（20 分钟）</b></p>
<pre>&lt;dependency&gt;
  &lt;groupId&gt;org.springframework.ai&lt;/groupId&gt;
  &lt;artifactId&gt;spring-ai-starter-mcp-server-webmvc&lt;/artifactId&gt;
&lt;/dependency&gt;

# application.yml
spring.ai.mcp.server:
  name: kb-mcp-server
  version: 1.0.0
  type: SYNC
  protocol: STREAMABLE    # 不设置时默认是已不推荐的 SSE 传输</pre>
<p><b>第 3 步：把检索服务包装成工具（40 分钟）</b></p>
<pre>@Service
public class KbTools {
    private final RetrievalService retrieval;   // 复用 M7～M8 的检索逻辑
    public KbTools(RetrievalService retrieval) { this.retrieval = retrieval; }

    @Tool(description = "在用户的知识库里按语义检索，返回最相关的切片和来源文档")
    public List&lt;Hit&gt; searchKnowledgeBase(String query, int topK) {
        return retrieval.search(query, Math.min(topK, 10));   // 限制上限，防止一次拉太多
    }

    @Tool(description = "按文档 id 读取文档全文摘要")
    public String getDocument(String docId) { return retrieval.summary(docId); }
}

@Bean
ToolCallbackProvider kbToolProvider(KbTools tools) {
    return MethodToolCallbackProvider.builder().toolObjects(tools).build();
}</pre>
<p><b>坑</b>：工具方法的返回值会被序列化成文本交给模型，别返回整篇文档，控制在几千字以内，否则浪费 token；返回内容太长还会挤占对话的上下文窗口，超过模型的上下文长度上限时请求会直接报错或被截断。</p>
<p><b>第 4 步：加鉴权（30 分钟）</b></p>
<ul>
<li>用 Spring Security 给 MCP 端点（默认 <code>/mcp</code>）加一个过滤器，校验 <code>Authorization: Bearer xxx</code>。</li>
<li>Token 对应到用户，检索时只查<b>该用户</b>的知识库，和 M4 的防越权原则一致。</li>
<li>Token 从环境变量或数据库读，<b>不写进代码</b>。</li>
</ul>
<p><b>第 5 步：用客户端调通（40 分钟）</b></p>
<ul>
<li>先用官方调试工具 MCP Inspector（<code>npx @modelcontextprotocol/inspector</code>）连上，确认 tools/list 能看到 2 个工具。</li>
<li>再在 Kiro 或 Claude Desktop 的 MCP 配置里加上你的服务地址和 Header，问一句"我的知识库里关于线程池的资料有哪些"，确认模型真的调用了工具。</li>
<li><b>坑</b>：本地 http 地址有的客户端不支持，需要时用 STDIO 方式或给服务配 https。</li>
</ul>
<p><b>第 6 步：并发与稳定性（20 分钟）</b></p>
<ul>
<li>Agent 可能同时发起多个工具调用。检索里如果调用 Embedding 接口，用本周学的 <b>Semaphore</b> 限制并发。</li>
<li>工具内部异常要转成清晰的错误信息返回，不要把异常栈暴露给模型。</li>
</ul>
<p><b>第 7 步：写 README 和录屏（10 分钟）</b>：写清楚工具列表、接入配置示例、鉴权方式，录一段客户端调用的 GIF。</p>`,
    code: { file: "McpSim.java", verified: true, src: "import java.util.*;\nimport java.util.function.Function;\n\n// 用纯 JDK 模拟 MCP Server 的核心：工具注册 + tools/list + tools/call + 鉴权\npublic class McpSim {\n    record Tool(String name, String description, String inputSchema, Function<Map<String, String>, String> handler) {}\n\n    static final Map<String, String> DOCS = new LinkedHashMap<>();\n    static final Map<String, Tool> TOOLS = new LinkedHashMap<>();\n    // 真实项目从环境变量读 Token，这里没配置时用本地占位值\n    static final String TOKEN = System.getenv().getOrDefault(\"MCP_TOKEN\", \"local-dev-token\");\n\n    static void register(Tool t) { TOOLS.put(t.name(), t); }\n\n    // 处理一条 JSON-RPC 请求：先鉴权，再按 method 分发\n    static String handle(int id, String auth, String method, Map<String, String> params) {\n        if (!(\"Bearer \" + TOKEN).equals(auth))\n            return \"{\\\"id\\\":\" + id + \",\\\"error\\\":{\\\"code\\\":-32001,\\\"message\\\":\\\"unauthorized\\\"}}\";\n        return switch (method) {\n            case \"tools/list\" -> \"{\\\"id\\\":\" + id + \",\\\"result\\\":{\\\"tools\\\":\"\n                    + TOOLS.keySet().stream().map(n -> \"\\\"\" + n + \"\\\"\").toList() + \"}}\";\n            case \"tools/call\" -> {\n                Tool t = TOOLS.get(params.get(\"name\"));\n                if (t == null) yield \"{\\\"id\\\":\" + id + \",\\\"error\\\":{\\\"code\\\":-32602,\\\"message\\\":\\\"unknown tool\\\"}}\";\n                yield \"{\\\"id\\\":\" + id + \",\\\"result\\\":{\\\"content\\\":\\\"\" + t.handler().apply(params) + \"\\\"}}\";\n            }\n            default -> \"{\\\"id\\\":\" + id + \",\\\"error\\\":{\\\"code\\\":-32601,\\\"message\\\":\\\"method not found\\\"}}\";\n        };\n    }\n\n    public static void main(String[] args) {\n        DOCS.put(\"doc-1\", \"线程池核心参数有 7 个\");\n        DOCS.put(\"doc-2\", \"AQS 用 state 加 CLH 队列实现锁\");\n        DOCS.put(\"doc-3\", \"ConcurrentHashMap 在 JDK8 用 CAS 加 synchronized\");\n\n        register(new Tool(\"search_kb\", \"按关键词检索知识库，返回命中的文档 id\",\n                \"{\\\"query\\\":\\\"string\\\",\\\"topK\\\":\\\"integer\\\"}\", p -> {\n            int topK = Integer.parseInt(p.getOrDefault(\"topK\", \"3\"));\n            List<String> hits = DOCS.entrySet().stream()\n                    .filter(e -> e.getValue().contains(p.get(\"query\")))\n                    .map(Map.Entry::getKey).limit(topK).toList();\n            return \"hits=\" + hits;\n        }));\n        register(new Tool(\"get_doc\", \"按 id 读取文档全文\", \"{\\\"id\\\":\\\"string\\\"}\",\n                p -> DOCS.getOrDefault(p.get(\"id\"), \"not found\")));\n\n        String ok = \"Bearer \" + TOKEN;\n        System.out.println(handle(1, ok, \"tools/list\", Map.of()));\n        System.out.println(handle(2, ok, \"tools/call\", Map.of(\"name\", \"search_kb\", \"query\", \"AQS\", \"topK\", \"2\")));\n        System.out.println(handle(3, ok, \"tools/call\", Map.of(\"name\", \"get_doc\", \"id\", \"doc-2\")));\n        System.out.println(handle(4, \"Bearer wrong\", \"tools/list\", Map.of()));\n        System.out.println(handle(5, ok, \"tools/call\", Map.of(\"name\", \"delete_all\")));\n        System.out.println(handle(6, ok, \"resources/list\", Map.of()));\n    }\n}", run: "java McpSim.java", output: "{\"id\":1,\"result\":{\"tools\":[\"search_kb\", \"get_doc\"]}}\n{\"id\":2,\"result\":{\"content\":\"hits=[doc-2]\"}}\n{\"id\":3,\"result\":{\"content\":\"AQS 用 state 加 CLH 队列实现锁\"}}\n{\"id\":4,\"error\":{\"code\":-32001,\"message\":\"unauthorized\"}}\n{\"id\":5,\"error\":{\"code\":-32602,\"message\":\"unknown tool\"}}\n{\"id\":6,\"error\":{\"code\":-32601,\"message\":\"method not found\"}}" },
    quiz: [
      { code: "MCP 客户端怎么知道服务端有哪些工具、参数是什么？", opts: ["写死在客户端代码里","调用 tools/list，服务端返回工具名、描述和参数的 JSON Schema","模型自己猜"], ans: 1, explain: "工具发现是协议的一部分，描述和 Schema 直接影响模型能否正确调用。" },
      { code: "工具调用的鉴权应该放在哪一层？", opts: ["只靠提示词告诉模型不要越权","服务端校验 Token，并在数据访问层按用户隔离","前端隐藏按钮"], ans: 1, explain: "模型和客户端都不可信，权限必须在服务端校验，并且查询条件带上用户 id。" },
      { code: "检索工具直接返回 50 篇完整文档，主要问题是？", opts: ["没有问题，信息越多越好","浪费 token、挤占上下文，还可能超出模型上下文长度","MCP 协议不允许返回文本"], ans: 1, explain: "工具结果会进入模型上下文，要截断、限制 topK、只返回切片和来源。" },
    ],
    recall: [
      ["MCP 是什么？核心有哪几个调用？","让 AI 客户端发现和调用外部工具的标准协议，基于 JSON-RPC；核心是 initialize、tools/list、tools/call。"],
      ["Spring AI 怎么把方法暴露成 MCP 工具？","方法上加 @Tool(description)，用 MethodToolCallbackProvider 注册成 Bean，引入 mcp-server 启动器后自动暴露。"],
    ],
    task: "① 按理论里的步骤给你的 Spring Boot 项目加上 MCP Server，至少 2 个工具（检索 + 读文档）。② 给 <code>/mcp</code> 端点加 Bearer Token 鉴权，错误 Token 返回 401。③ 用 MCP Inspector 和一个真实客户端（Kiro / Claude Desktop 任选）调通，截图保存。④ README 里写接入配置示例。⑤ 到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我刚给知识库做了一个 MCP Server。请你扮演 AI 应用岗面试官，针对这个项目追问我：为什么用 MCP 而不是普通 REST、工具描述怎么写才能让模型调对、怎么鉴权和做租户隔离、工具调用超时怎么办。一次问一个，我回答后指出不足，不要替我回答。",
  },

  140: {
    goal: "闭卷复盘第 20 周：AQS、锁、同步工具、ConcurrentHashMap、阻塞队列能串成一条线讲出来",
    why: "这一周的内容是大厂 Java 一面并发部分的主体，面试官喜欢从一个点一路追问到底层，必须能连起来讲",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看资料</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出本周的知识地图（下面的结构先别看），重点写 AQS 的 state 和队列、ReentrantLock 和 synchronized 的区别、三个同步工具的区别、ConcurrentHashMap 的 put 流程、阻塞队列的 4 组方法。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页过一遍本周卡片。</li>
<li><b>15 分钟</b>：对照第 134～138 天，找出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股</b>，做一轮以并发为主题的模拟面试；M20 的 MCP Server 可以再选一轮<b>AI 应用</b>面试来讲。</li>
<li><b>5 分钟</b>：错题记进错题本，规划下周（线程池和 CompletableFuture）。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>层</th><th>内容</th><th>一句话</th></tr>
<tr><td>底座</td><td>CAS + volatile + park / unpark</td><td>原子修改、可见性、挂起唤醒</td></tr>
<tr><td>骨架</td><td>AQS</td><td>state + FIFO 等待队列 + 模板方法</td></tr>
<tr><td>锁</td><td>ReentrantLock + Condition</td><td>可超时、可中断、可公平、多条件队列</td></tr>
<tr><td>同步工具</td><td>CountDownLatch / Semaphore / CyclicBarrier</td><td>等别人做完 / 限并发 / 互相等</td></tr>
<tr><td>容器</td><td>ConcurrentHashMap</td><td>CAS 放空桶 + synchronized 锁桶头</td></tr>
<tr><td>容器</td><td>阻塞队列</td><td>满了等、空了等，线程池的任务队列</td></tr>
</table>
<p><b>一条追问链（试着一口气讲完）</b>：synchronized 和 ReentrantLock 有什么区别 → ReentrantLock 怎么实现的 → AQS 的队列为什么是双向的 → 公平锁怎么实现 → Semaphore 和 CountDownLatch 也是 AQS 吗 → 线程池的队列用哪种阻塞队列 → 为什么不能用 Executors。</p>`,
    quiz: [
      { code: "ReentrantLock 的 state 等于 2 表示什么？", opts: ["有 2 个线程持有锁","持有锁的线程重入了 2 次","有 2 个线程在排队"], ans: 1, explain: "独占锁同一时刻只有一个持有者，state 记录它的重入次数。" },
      { code: "Condition.await() 被调用后，当前线程持有的锁会怎样？", opts: ["继续持有","释放锁，进入条件队列等待；醒来后要重新抢锁","锁被永久丢弃"], ans: 1, explain: "和 Object.wait() 一样，等待期间释放锁，否则别人无法改变条件。" },
      { code: "主线程要等 10 个子任务都完成再汇总，子任务之间不用互相等，选？", opts: ["CyclicBarrier","CountDownLatch","Semaphore"], ans: 1, explain: "\"一个等多个\"是 CountDownLatch；\"多个互相等\"才是 CyclicBarrier。" },
      { code: "JDK 8 ConcurrentHashMap 发现桶头节点 hash 为 MOVED(-1)，put 线程会？", opts: ["直接覆盖","先帮忙迁移数据（helpTransfer），再继续 put","抛异常"], ans: 1, explain: "MOVED 表示这个桶已迁移、正在扩容，写线程会参与协作扩容。" },
      { code: "ConcurrentHashMap 中统计词频，哪种写法是对的？", opts: ["map.put(w, map.get(w) + 1)","map.merge(w, 1, Integer::sum)","synchronized (this) { map.get(w); } map.put(...)"], ans: 1, explain: "merge 是原子的读改写；第一种既有并发丢更新，又有首次 get 返回 null 拆箱 NPE。" },
      { code: "newCachedThreadPool 用的是哪种队列？", opts: ["LinkedBlockingQueue","ArrayBlockingQueue","SynchronousQueue"], ans: 2, explain: "SynchronousQueue 不存任务，每个任务要么交给空闲线程，要么新建线程，配合最大线程数无上限有风险。" },
    ],
    recall: [
      ["用 30 秒讲 AQS","volatile int state + CLH 变体的 FIFO 双向队列。抢不到就入队 park，释放时唤醒后继；子类重写 tryAcquire / tryRelease 定义规则。"],
      ["本周最容易混的 3 个点？","CountDownLatch 一次性、CyclicBarrier 可循环；Semaphore 限并发不限 QPS；ConcurrentHashMap 单方法安全但组合不安全。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week20-review.md</code> 写周复盘：① 画出本周知识地图（AQS 在中间，其余工具连到它）；② 周测错题和原因；③ 模拟面试里答得最差的一题，重写成 30 秒标准回答；④ M20 的完成情况和截图。push 到 GitHub。",
    ai: "请你扮演腾讯后台开发的一面面试官，针对 Java 并发（AQS、ReentrantLock 与 Condition、CountDownLatch / Semaphore / CyclicBarrier、ConcurrentHashMap、阻塞队列）对我做 20 分钟模拟面试。规则：从 synchronized 和 ReentrantLock 的区别开始，根据我的回答一路追问到底层实现；一次只问一个问题；我答完后你先打分（1～5）并指出漏掉的关键词，再问下一题；最后总结我最薄弱的 2 个点。不要提前给答案。",
  },

  141: {
    goal: "背熟线程池 7 个参数和任务提交的 4 步流程，能用确定的例子说明 4 种拒绝策略",
    why: "\"线程池参数、执行流程、拒绝策略\"几乎是所有 Java 后端面试的必考题；M21 文档入库异步化要直接用到",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>ctl 高 3 位 / 低 29 位</td><td>一个 int 拆两半：高 3 位存状态，低 29 位存线程数，一次 CAS 改完</td></tr><tr><td>RUNNING / SHUTDOWN</td><td>正常接任务 / 不接新任务但把队列里的做完（shutdown()）</td></tr><tr><td>STOP</td><td>不接新任务、丢弃队列、中断正在跑的线程（shutdownNow()）</td></tr><tr><td>TIDYING / TERMINATED</td><td>任务和线程都清空了，正在执行 / 已执行完 terminated() 钩子</td></tr><tr><td>UncaughtExceptionHandler</td><td>线程抛出没人 catch 的异常时的回调，像 window.onerror</td></tr><tr><td>MQ</td><td>消息队列（如 RocketMQ、Kafka），把任务存起来异步处理</td></tr><tr><td>补偿</td><td>失败后用重试或定时任务把数据修正回正确状态</td></tr></table>
<p><b>结论</b>：线程池 = 一组复用的工作线程 + 一个任务队列。新任务来了，按<b>核心线程 → 队列 → 非核心线程 → 拒绝</b>的顺序处理。注意顺序：<b>队列满了才会扩到最大线程数</b>，很多人以为是先加线程。</p>
<pre>new ThreadPoolExecutor(
    4,                                   // corePoolSize 核心线程数，常驻
    8,                                   // maximumPoolSize 最大线程数
    60, TimeUnit.SECONDS,                // keepAliveTime 非核心线程空闲多久回收
    new ArrayBlockingQueue&lt;&gt;(200),       // workQueue 任务队列，必须有界
    namedFactory("ingest"),              // threadFactory 给线程起名字
    new ThreadPoolExecutor.CallerRunsPolicy()); // handler 拒绝策略</pre>
<p><b>execute 的 4 步</b>：</p>
<ol>
<li>当前线程数 &lt; corePoolSize：<b>新建核心线程</b>执行这个任务（即使有空闲线程也新建）。</li>
<li>否则尝试 <code>workQueue.offer</code>：成功就<b>排队</b>。</li>
<li>队列满了，线程数 &lt; maximumPoolSize：<b>新建非核心线程</b>执行这个任务。</li>
<li>线程数也到上限了：<b>执行拒绝策略</b>。</li>
</ol>
<p>今天代码的配置是核心 1、最大 2、队列 1，任务先被闸门卡住：任务 1 进核心线程，任务 2 进队列，任务 3 进非核心线程，任务 4、5 触发拒绝。因为提交顺序固定，结果每次都一样。</p>
<table>
<tr><th>拒绝策略</th><th>行为</th><th>适用场景</th></tr>
<tr><td><b>AbortPolicy</b>（默认）</td><td>抛 RejectedExecutionException</td><td>调用方能感知并处理，比如返回"系统繁忙"</td></tr>
<tr><td><b>CallerRunsPolicy</b></td><td>提交任务的线程自己执行</td><td>任务不能丢，同时让提交方变慢，形成天然的反压</td></tr>
<tr><td><b>DiscardPolicy</b></td><td>静默丢弃</td><td>可丢的数据，如非关键埋点。线上慎用，出问题很难查</td></tr>
<tr><td><b>DiscardOldestPolicy</b></td><td>丢掉队列里最老的任务，再重新提交当前任务</td><td>只关心最新数据，如行情刷新。今天的例子里任务 2、4 被挤掉</td></tr>
</table>
<ul>
<li><b>自定义拒绝策略</b>：实现 <code>RejectedExecutionHandler</code>，常见做法是记日志 + 告警 + 把任务落库或发 MQ，稍后补偿。</li>
<li><b>线程池状态</b>：<code>ctl</code> 一个 int 同时存两样东西，高 3 位是运行状态（RUNNING、SHUTDOWN、STOP、TIDYING、TERMINATED），低 29 位是线程数。</li>
<li><b>shutdown vs shutdownNow</b>：前者不接新任务，队列里的继续执行完；后者中断正在执行的线程，并返回队列里没执行的任务。</li>
<li><b>execute vs submit</b>：execute 的任务抛异常会打到线程的 UncaughtExceptionHandler，这个工作线程会被替换掉；submit 把异常包进 Future，<b>不调用 get 就看不到</b>，这是"线程池吞异常"的常见原因。</li>
<li><b>核心线程会回收吗</b>：默认不会，<code>allowCoreThreadTimeOut(true)</code> 之后会。<code>prestartAllCoreThreads()</code> 可以预热。</li>
</ul>
<p><b>面试这样答：</b>ThreadPoolExecutor 有 7 个参数：核心线程数、最大线程数、非核心线程空闲存活时间和单位、任务队列、线程工厂、拒绝策略。提交任务时，线程数小于核心数就新建核心线程；否则放进队列；队列满了且线程数小于最大值就建非核心线程；都满了就执行拒绝策略。JDK 自带 4 种策略：默认的 AbortPolicy 抛异常，CallerRunsPolicy 让提交线程自己执行，DiscardPolicy 静默丢弃，DiscardOldestPolicy 丢队头最老的任务。我在项目里用有界队列，拒绝时记日志告警并给前端返回"系统繁忙"，关键任务落库补偿。</p>`,
    code: { file: "RejectDemo.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\n\n// 核心 1、最大 2、队列 1：同时最多容纳 3 个任务，第 4、5 个看拒绝策略怎么处理\npublic class RejectDemo {\n    static List<Integer> run(String label, RejectedExecutionHandler handler) throws Exception {\n        CountDownLatch gate = new CountDownLatch(1);          // 闸门：任务先卡住，保证提交顺序决定结果\n        List<Integer> done = Collections.synchronizedList(new ArrayList<>());\n        List<Integer> rejected = new ArrayList<>();\n        List<Integer> byCaller = Collections.synchronizedList(new ArrayList<>());\n        ThreadPoolExecutor pool = new ThreadPoolExecutor(1, 2, 60, TimeUnit.SECONDS,\n                new ArrayBlockingQueue<>(1), handler);\n        for (int id = 1; id <= 5; id++) {\n            int task = id;\n            Runnable r = () -> {\n                if (Thread.currentThread().getName().equals(\"main\")) { byCaller.add(task); return; }\n                try { gate.await(); } catch (InterruptedException ignored) { }\n                done.add(task);\n            };\n            try {\n                pool.execute(r);\n            } catch (RejectedExecutionException e) {\n                rejected.add(task);                              // AbortPolicy 抛异常，调用方自己兜底\n            }\n            if (id == 3) System.out.println(label + \" 提交 3 个后: 线程数=\" + pool.getPoolSize() + \" 队列=\" + pool.getQueue().size());\n        }\n        gate.countDown();\n        pool.shutdown();\n        pool.awaitTermination(5, TimeUnit.SECONDS);\n        List<Integer> sorted = new ArrayList<>(done);\n        Collections.sort(sorted);\n        System.out.println(label + \" 被拒绝(抛异常): \" + rejected + \" 调用者自己执行: \" + byCaller + \" 线程池执行完: \" + sorted);\n        return sorted;\n    }\n\n    public static void main(String[] args) throws Exception {\n        run(\"AbortPolicy\", new ThreadPoolExecutor.AbortPolicy());\n        run(\"CallerRunsPolicy\", new ThreadPoolExecutor.CallerRunsPolicy());\n        run(\"DiscardPolicy\", new ThreadPoolExecutor.DiscardPolicy());\n        run(\"DiscardOldestPolicy\", new ThreadPoolExecutor.DiscardOldestPolicy());\n    }\n}", run: "java RejectDemo.java", output: "AbortPolicy 提交 3 个后: 线程数=2 队列=1\nAbortPolicy 被拒绝(抛异常): [4, 5] 调用者自己执行: [] 线程池执行完: [1, 2, 3]\nCallerRunsPolicy 提交 3 个后: 线程数=2 队列=1\nCallerRunsPolicy 被拒绝(抛异常): [] 调用者自己执行: [4, 5] 线程池执行完: [1, 2, 3]\nDiscardPolicy 提交 3 个后: 线程数=2 队列=1\nDiscardPolicy 被拒绝(抛异常): [] 调用者自己执行: [] 线程池执行完: [1, 2, 3]\nDiscardOldestPolicy 提交 3 个后: 线程数=2 队列=1\nDiscardOldestPolicy 被拒绝(抛异常): [] 调用者自己执行: [] 线程池执行完: [1, 3, 5]" },
    quiz: [
      { code: "核心 2、最大 10、队列容量 100，同时提交 50 个长任务，线程数是多少？", opts: ["10","2","50"], ans: 1, explain: "队列没满就不会创建非核心线程，48 个任务都在排队。这也是\"最大线程数设了却不生效\"的原因。" },
      { code: "核心 1、最大 2、队列 1，任务都卡住不结束，依次提交任务 1～4，用 AbortPolicy，哪个被拒绝？", opts: ["任务 2","任务 3","任务 4"], ans: 2, explain: "1 进核心线程，2 进队列，3 进非核心线程，4 被拒绝。" },
      { code: "pool.submit(() -> { throw new RuntimeException(\"x\"); });\n// 不调用 future.get()", opts: ["控制台打印异常栈","异常被包进 Future，什么都看不到","线程池停止工作"], ans: 1, explain: "submit 包装成 FutureTask，异常存在 Future 里。要么调 get，要么用 execute + UncaughtExceptionHandler，要么在任务里自己 try-catch 记日志。" },
      { code: "想让任务不丢，同时在高峰时自动让上游变慢，选哪种拒绝策略？", opts: ["DiscardPolicy","CallerRunsPolicy","DiscardOldestPolicy"], ans: 1, explain: "提交线程自己执行任务，就没空继续提交新任务，形成反压。缺点是如果提交线程是 Tomcat 线程，接口会变慢。" },
    ],
    recall: [
      ["线程池 7 个参数？","corePoolSize、maximumPoolSize、keepAliveTime、unit、workQueue、threadFactory、handler。"],
      ["任务提交的执行顺序？","核心线程未满 → 建核心线程；否则入队；队列满且未到最大线程数 → 建非核心线程；否则拒绝。"],
      ["4 种拒绝策略？","AbortPolicy 抛异常（默认）、CallerRunsPolicy 调用者执行、DiscardPolicy 静默丢弃、DiscardOldestPolicy 丢最老的任务。"],
    ],
    task: "写 <code>MyReject.java</code>：实现一个自定义拒绝策略 <code>LogAndSavePolicy</code>，被拒绝时把任务编号加进一个\"待补偿列表\"，并计数。用核心 1、最大 1、队列 2 的线程池 + 闸门，提交 6 个任务，打印\"待补偿任务: [4, 5, 6]\"。先自己推算结果，再运行验证。",
    ai: "我刚学了线程池执行流程。请你给我出 3 道\"推算题\"：给出核心数、最大数、队列容量、拒绝策略和提交顺序，让我推算每个任务的去向（核心线程 / 队列 / 非核心线程 / 被拒绝）。一次一道，我答完你再判断并解释，不要先给答案。",
  },

  142: {
    goal: "能根据任务类型估算线程数，给线程池加上命名、监控指标、异常统计和动态调参",
    why: "面试官问完参数一定追问\"你们线上线程数怎么定的、怎么监控\"；线程池打满是接口超时的常见根因",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Micrometer</td><td>Java 的指标采集门面，统一记录计数、耗时，像前端埋点 SDK</td></tr><tr><td>Actuator</td><td>见第 120 天：Spring Boot 的运维端点，可暴露指标</td></tr><tr><td>Prometheus</td><td>定时来拉指标、按时间存起来的监控系统</td></tr><tr><td>Grafana</td><td>把 Prometheus 的数据画成监控看板</td></tr><tr><td>配置中心</td><td>Nacos、Apollo 这类服务：改配置不用重启，推送给各实例</td></tr><tr><td>dynamic-tp / Hippo4j</td><td>开源动态线程池：运行时改参数，带监控告警</td></tr></table>
<p><b>结论</b>：线程数没有标准答案，先用公式估一个起点，再<b>压测 + 监控</b>调出来。线上的线程池必须做到：<b>有名字、有界、有监控、能动态调、按业务隔离</b>。</p>
<table>
<tr><th>任务类型</th><th>经验公式</th><th>原因</th></tr>
<tr><td>CPU 密集（计算、加解密、序列化）</td><td>N + 1（N 是 CPU 核数）</td><td>线程再多只会增加上下文切换，+1 用来顶替偶尔缺页阻塞的线程</td></tr>
<tr><td>IO 密集（调接口、查库、调大模型）</td><td>N × (1 + 等待时间 / 计算时间)</td><td>线程大部分时间在等，CPU 空着，可以多开</td></tr>
<tr><td>按吞吐估算</td><td>线程数 ≈ 目标 QPS × 平均耗时（秒）</td><td>利特尔法则：200 QPS × 0.1 秒 = 20 个线程同时在忙</td></tr>
</table>
<p>前端类比：浏览器对同一域名限制 6 个并发连接，就是一个"IO 密集型的池子"；Web Worker 数量一般设成 <code>navigator.hardwareConcurrency</code>，就是 CPU 密集型的 N。</p>
<p><b>要监控哪些指标</b>（ThreadPoolExecutor 自带）：</p>
<table>
<tr><th>方法</th><th>含义</th><th>告警建议</th></tr>
<tr><td>getActiveCount()</td><td>正在执行任务的线程数</td><td>活跃数 / 最大线程数 &gt; 80%</td></tr>
<tr><td>getQueue().size()</td><td>排队任务数</td><td>队列使用率 &gt; 80%</td></tr>
<tr><td>getPoolSize() / getLargestPoolSize()</td><td>当前线程数 / 历史最大</td><td>历史最大经常顶到 max，说明配小了</td></tr>
<tr><td>getCompletedTaskCount()</td><td>已完成任务数</td><td>做成吞吐曲线</td></tr>
<tr><td>拒绝次数（自定义策略里计数）</td><td>被拒绝的任务数</td><td>大于 0 就告警</td></tr>
</table>
<ul>
<li><b>接入监控</b>：Spring Boot 里用 Micrometer 的 <code>ExecutorServiceMetrics.monitor(registry, pool, "ingest")</code>，Actuator + Prometheus + Grafana 画曲线。</li>
<li><b>钩子方法</b>：继承 ThreadPoolExecutor 重写 <code>beforeExecute / afterExecute</code>，可以统计耗时、成功失败数。execute 提交的任务抛异常时，<code>afterExecute</code> 的第二个参数就是这个异常。</li>
<li><b>动态调参</b>：<code>setCorePoolSize</code>、<code>setMaximumPoolSize</code> 可以运行时改。<b>调大时先改 max 再改 core</b>，因为 core 大于 max 会抛 IllegalArgumentException。队列容量不能直接改，美团的做法是自定义一个容量可变的队列；开源方案有 dynamic-tp、Hippo4j，配合配置中心热更新。</li>
<li><b>线程池隔离</b>：不同业务用不同的池（文档解析、发通知、导出报表各一个）。共用一个池时，慢业务会把线程占满，拖垮所有业务。这叫舱壁模式（Bulkhead）。</li>
<li><b>上下文传递</b>：线程池里拿不到调用方的 ThreadLocal，比如日志的 traceId。Spring 用 <code>TaskDecorator</code> 复制 MDC；阿里开源的 TransmittableThreadLocal 解决同类问题。用完 ThreadLocal 要 remove，线程复用会导致数据串到下一个任务。</li>
<li><b>优雅停机</b>：Spring 的 <code>ThreadPoolTaskExecutor</code> 设置 <code>setWaitForTasksToCompleteOnShutdown(true)</code> 和 <code>setAwaitTerminationSeconds(30)</code>，发版时正在处理的任务不会被强行打断。</li>
</ul>
<p><b>利特尔法则为什么成立</b>：L = λ × W，系统里平均同时在处理的请求数 = 每秒到达数 × 每个请求平均停留的秒数。系统稳定时，每秒进来 λ 个，每个待 W 秒，那任意一刻里面就叠着 λ × W 个，就像奶茶店每分钟来 3 人、每人等 5 分钟，店里平均就有 15 人。把“同时在处理的请求”换成“同时在忙的线程”，就得到线程数的估算。</p>
<p><b>ThreadLocal 的两个问题要分清</b>：看到的是<b>上一个请求的值</b>，说明线程复用后没 remove，属于残留；看到的是<b>空值</b>，说明调用方的值没传进线程池，要用 TaskDecorator 传递。实际项目两件事一起做：提交时用 TaskDecorator 复制进去，任务结束在 finally 里 remove。</p>
<p><b>面试这样答：</b>线程数先按任务类型估算：CPU 密集型设核数加一，IO 密集型按核数乘以一加等待计算比，或者用 QPS 乘平均耗时估算，然后压测调整。线上线程池我会做四件事：自定义 ThreadFactory 给线程起业务名，方便 jstack 定位；用有界队列和自定义拒绝策略，拒绝时计数告警；通过 Micrometer 暴露活跃线程数、队列长度、拒绝次数，队列使用率超过 80% 告警；按业务隔离线程池，并接配置中心动态调整核心数和最大数，调大时先改最大数。</p>`,
    code: { file: "PoolMonitor.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicInteger;\n\n// 可监控的线程池：自定义线程名 + 钩子统计成功 / 失败 + 运行时快照 + 动态调参\npublic class PoolMonitor {\n    static class MonitoredPool extends ThreadPoolExecutor {\n        final AtomicInteger ok = new AtomicInteger(), failed = new AtomicInteger();\n        MonitoredPool(int core, int max, int queue, ThreadFactory f) {\n            super(core, max, 60, TimeUnit.SECONDS, new ArrayBlockingQueue<>(queue), f, new AbortPolicy());\n        }\n        @Override protected void afterExecute(Runnable r, Throwable t) {\n            super.afterExecute(r, t);\n            if (t == null) ok.incrementAndGet(); else failed.incrementAndGet(); // execute 提交的异常会传到这里\n        }\n        String snapshot() {\n            return \"线程数=\" + getPoolSize() + \" 活跃=\" + getActiveCount() + \" 排队=\" + getQueue().size()\n                    + \" 剩余容量=\" + getQueue().remainingCapacity();\n        }\n    }\n\n    public static void main(String[] args) throws Exception {\n        // 线程数估算（假设 8 核）：CPU 密集 N+1；IO 密集 N*(1+等待时间/计算时间)\n        int n = 8, waitMs = 90, cpuMs = 10;\n        System.out.println(\"CPU 密集建议: \" + (n + 1) + \"，IO 密集建议: \" + n * (1 + waitMs / cpuMs));\n\n        List<String> names = Collections.synchronizedList(new ArrayList<>());\n        AtomicInteger seq = new AtomicInteger();\n        ThreadFactory factory = r -> {\n            Thread t = new Thread(r, \"ingest-\" + seq.incrementAndGet()); // 有业务含义的线程名，jstack 一眼认出\n            names.add(t.getName());\n            return t;\n        };\n        MonitoredPool pool = new MonitoredPool(2, 4, 10, factory);\n\n        CountDownLatch started = new CountDownLatch(2), gate = new CountDownLatch(1);\n        for (int i = 1; i <= 6; i++) {\n            int id = i;\n            pool.execute(() -> {\n                started.countDown();\n                try { gate.await(); } catch (InterruptedException ignored) { }\n                if (id == 6) throw new IllegalStateException(\"解析失败: doc-\" + id);\n            });\n        }\n        started.await(); // 等 2 个核心线程都开始干活，快照才稳定\n        System.out.println(\"快照: \" + pool.snapshot());\n        System.out.println(\"队列没满，不会扩到最大线程数: \" + (pool.getPoolSize() == 2));\n\n        pool.setCorePoolSize(3); // 动态调大核心线程数（Spring 的 ThreadPoolTaskExecutor 也支持）\n        System.out.println(\"调参后核心线程数: \" + pool.getCorePoolSize());\n\n        Thread.setDefaultUncaughtExceptionHandler((t, e) -> { }); // 示例里不打印异常栈，线上要记日志\n        pool.shutdown();   // 先 shutdown 再放闸：不再接新任务，已排队的照常执行完\n        gate.countDown();\n        pool.awaitTermination(5, TimeUnit.SECONDS);\n        System.out.println(\"成功=\" + pool.ok.get() + \" 失败=\" + pool.failed.get()\n                + \" 完成总数=\" + pool.getCompletedTaskCount() + \" 历史最大线程数=\" + pool.getLargestPoolSize());\n        List<String> sorted = new ArrayList<>(names);\n        Collections.sort(sorted);\n        System.out.println(\"创建过的线程: \" + sorted);\n    }\n}", run: "java PoolMonitor.java", output: "CPU 密集建议: 9，IO 密集建议: 80\n快照: 线程数=2 活跃=2 排队=4 剩余容量=6\n队列没满，不会扩到最大线程数: true\n调参后核心线程数: 3\n成功=5 失败=1 完成总数=6 历史最大线程数=3\n创建过的线程: [ingest-1, ingest-2, ingest-3]" },
    quiz: [
      { code: "8 核机器，一个任务计算 10ms、等待下游 90ms，IO 密集公式估算线程数约为？", opts: ["9","16","80"], ans: 2, explain: "8 × (1 + 90 / 10) = 80。9 是 CPU 密集型的估算。" },
      { code: "pool 当前 core = 4, max = 8，想调成 core = 10, max = 16，正确顺序是？", opts: ["先 setCorePoolSize(10)，再 setMaximumPoolSize(16)","先 setMaximumPoolSize(16)，再 setCorePoolSize(10)","顺序无所谓"], ans: 1, explain: "先改 core 会出现 core(10) > max(8)，JDK 会抛 IllegalArgumentException。" },
      { code: "多个业务共用一个线程池，最大的风险是？", opts: ["占用内存多","一个慢业务占满线程，其他业务全部排队甚至被拒绝","线程名字重复"], ans: 1, explain: "要按业务做线程池隔离（舱壁模式）。" },
      { code: "线程池里的任务打日志，发现 traceId 是上一个请求的，原因是？", opts: ["日志框架 bug","ThreadLocal 没有 remove，线程复用后残留了旧值","线程池参数配错"], ans: 1, explain: "看到的是上一个请求的值（不是空值），说明线程复用时旧值还留着，根因是没有 remove。没传递只会拿到空值；正确做法是 TaskDecorator 传入 + finally 里 remove 两件一起做。" },
    ],
    recall: [
      ["线程数怎么设置？","CPU 密集 N+1；IO 密集 N×(1+等待/计算)；或 QPS×平均耗时；最终以压测和监控为准。"],
      ["线程池要监控哪些指标？","活跃线程数、队列长度和使用率、当前与历史最大线程数、完成任务数、拒绝次数。"],
      ["为什么要线程池隔离？","防止一个慢业务占满共享线程池，拖垮其他业务，也就是舱壁模式。"],
    ],
    task: "给今天的 <code>MonitoredPool</code> 加两个能力：① <code>beforeExecute</code> 记录开始时间（存在 ThreadLocal 里），<code>afterExecute</code> 算耗时并累加到总耗时，最后打印\"平均耗时是否大于 0: true\"，并记得 remove ThreadLocal；② 自定义拒绝策略计数，提交超过容量的任务后打印拒绝次数。",
    ai: "我在做\"文档入库\"的线程池（IO 密集，主要等待 Embedding 接口，接口限流 20 并发）。请你像架构评审一样，一步步问我：线程数怎么定、队列多大、拒绝了怎么办、怎么监控、上游限流怎么配合。每次只问一个问题，我答完后你指出风险点，不要直接给出完整方案。",
  },

  143: {
    goal: "会用 CompletableFuture 做并行、串联、合并、批量等待、异常兜底和超时降级",
    why: "聚合接口（详情页同时查用户、订单、推荐）是后端最常见的提速手段；CompletableFuture 和前端 Promise 几乎一一对应，是你的优势区",
    theory: `
<p><b>结论</b>：CompletableFuture 就是 Java 版的 Promise。会 Promise 链，你已经会了 80%；剩下 20% 是 Java 特有的坑：<b>线程池要自己传</b>、<b>异常会被包一层</b>、<b>超时不会取消原任务</b>。</p>
<table>
<tr><th>Promise 写法</th><th>CompletableFuture</th><th>说明</th></tr>
<tr><td><code>new Promise / async 函数</code></td><td><code>supplyAsync(() -&gt; v, pool)</code></td><td>有返回值；没返回值用 runAsync</td></tr>
<tr><td><code>.then(x =&gt; y)</code></td><td><code>thenApply</code></td><td>同步转换结果</td></tr>
<tr><td><code>.then(x =&gt; fetch(...))</code></td><td><code>thenCompose</code></td><td>下一步返回的也是异步结果，拍平</td></tr>
<tr><td><code>.then(x =&gt; console.log(x))</code></td><td><code>thenAccept / thenRun</code></td><td>只消费不返回</td></tr>
<tr><td><code>Promise.all([a, b])</code> 取两个</td><td><code>a.thenCombine(b, (x, y) -&gt; ...)</code></td><td>两个都完成后合并</td></tr>
<tr><td><code>Promise.all(list)</code></td><td><code>allOf(...)</code></td><td>返回 Void，结果要逐个 join</td></tr>
<tr><td><code>Promise.race / any</code></td><td><code>anyOf(...)</code></td><td>任意一个完成</td></tr>
<tr><td><code>.catch</code></td><td><code>exceptionally</code></td><td>出错时给降级值</td></tr>
<tr><td><code>.finally</code></td><td><code>whenComplete</code> / <code>handle</code></td><td>handle 能同时拿结果和异常并改写结果</td></tr>
<tr><td><code>await</code></td><td><code>join()</code> / <code>get()</code></td><td>阻塞当前线程等结果</td></tr>
</table>
<p><b>Java 特有的 5 个坑</b>：</p>
<ul>
<li><b>默认线程池</b>：不传 executor 时用 <code>ForkJoinPool.commonPool()</code>，线程数是 CPU 核数减 1，全 JVM 共享（并行流也用它）。IO 任务把它堵住，别的地方也跟着慢。<b>IO 任务一律传自定义线程池</b>。</li>
<li><b>Async 后缀</b>：<code>thenApply</code> 在"完成上一步的线程"或"调用 thenApply 的线程"里执行；<code>thenApplyAsync</code> 会再提交到线程池。耗时的回调用 Async 版本并传线程池。</li>
<li><b>异常包装</b>：异步任务里抛的异常会被包成 <code>CompletionException</code>，所以代码里用 <code>ex.getCause()</code> 拿原始异常。规则是：异常在 supplyAsync、thenApply 这类阶段<b>里面抛出</b>，或者从上游阶段<b>传下来</b>，exceptionally 拿到的都是 CompletionException；只有对一个被 <code>completeExceptionally(ex)</code> 直接标记失败的 future 调 exceptionally，拿到的才是原始 ex。稳妥写法：<code>Throwable cause = ex instanceof CompletionException ? ex.getCause() : ex;</code><code>join()</code> 抛非受检的 CompletionException，<code>get()</code> 抛受检的 ExecutionException。</li>
<li><b>超时</b>：Java 9 起有 <code>orTimeout</code>（到点抛 TimeoutException）和 <code>completeOnTimeout</code>（到点给默认值）。它们只是让这个 Future 提前结束，<b>原来的任务还在跑</b>，下游调用本身也要配超时。</li>
<li><b>allOf 的一个失败</b>：任何一个失败，allOf 也以异常结束；要"部分成功也返回"，就给每个子任务先加 exceptionally 兜底，再 allOf。</li>
</ul>
<p><b>聚合接口的标准写法</b>：</p>
<pre>var user   = supplyAsync(() -&gt; userApi.get(id), io).completeOnTimeout(User.EMPTY, 200, MILLISECONDS);
var orders = supplyAsync(() -&gt; orderApi.list(id), io).exceptionally(ex -&gt; List.of());
var recs   = supplyAsync(() -&gt; recApi.top(id), io).completeOnTimeout(List.of(), 150, MILLISECONDS);
allOf(user, orders, recs).join();
return new DetailVO(user.join(), orders.join(), recs.join());   // 耗时 ≈ 最慢的那个，而不是三者之和</pre>
<p><b>面试这样答：</b>CompletableFuture 用来编排异步任务，supplyAsync 发起，thenApply 转换结果，thenCompose 串联有依赖的异步调用，thenCombine 合并两个独立结果，allOf 和 anyOf 处理一批任务，exceptionally 和 handle 做异常兜底，Java 9 之后用 orTimeout 和 completeOnTimeout 做超时降级。我在聚合接口里把互不依赖的下游调用并行化，耗时从三者之和降到最慢的一个。要注意三点：一定传自定义线程池，不用公共的 ForkJoinPool；异常会被包成 CompletionException，要取 getCause；超时只结束 Future，不会取消原任务，下游也要设超时。</p>`,
    code: { file: "CfDemo.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\n\n// CompletableFuture 编排：并行查询 → 合并 → 串联 → 批量等待 → 异常兜底 → 超时降级\npublic class CfDemo {\n    static String sleepThen(String v, long ms) {\n        try { Thread.sleep(ms); } catch (InterruptedException e) { throw new RuntimeException(e); }\n        return v;\n    }\n\n    public static void main(String[] args) {\n        // 一定要传自定义线程池，默认的 ForkJoinPool.commonPool 是全局共享的\n        ExecutorService io = Executors.newFixedThreadPool(4);\n\n        // 1. 两个互不依赖的查询并行跑，都完成后合并（类似 Promise.all 取两个结果）\n        CompletableFuture<String> user = CompletableFuture.supplyAsync(() -> sleepThen(\"Bear\", 50), io);\n        CompletableFuture<Integer> orders = CompletableFuture.supplyAsync(() -> sleepThen(\"3\", 30), io)\n                .thenApply(Integer::parseInt);                       // 类似 .then(x => parseInt(x))\n        String profile = user.thenCombine(orders, (u, o) -> u + \" 有 \" + o + \" 个订单\").join();\n        System.out.println(\"thenCombine: \" + profile);\n\n        // 2. 有依赖的串联：先查 userId，再用 userId 查积分（类似 then 里返回 Promise）\n        int points = CompletableFuture.supplyAsync(() -> 1001L, io)\n                .thenCompose(id -> CompletableFuture.supplyAsync(() -> id == 1001L ? 520 : 0, io))\n                .join();\n        System.out.println(\"thenCompose: 积分 \" + points);\n\n        // 3. 批量：allOf 等全部完成，再按提交顺序收集结果（顺序稳定）\n        List<CompletableFuture<String>> chunks = new ArrayList<>();\n        for (int i = 1; i <= 5; i++) {\n            int idx = i;\n            chunks.add(CompletableFuture.supplyAsync(() -> sleepThen(\"片段\" + idx, 60 - idx * 10L), io));\n        }\n        CompletableFuture.allOf(chunks.toArray(new CompletableFuture[0])).join();\n        System.out.println(\"allOf: \" + chunks.stream().map(CompletableFuture::join).toList());\n\n        // 4. 异常兜底：exceptionally 相当于 .catch，返回降级值\n        String rec = CompletableFuture.supplyAsync(() -> {\n                    if (true) throw new IllegalStateException(\"推荐服务挂了\");\n                    return \"推荐列表\";\n                }, io)\n                .exceptionally(ex -> \"默认推荐（原因: \" + ex.getCause().getMessage() + \"）\")\n                .join();\n        System.out.println(\"exceptionally: \" + rec);\n\n        // 5. 超时：一个永远不完成的调用，orTimeout 到点抛 TimeoutException；completeOnTimeout 直接给默认值\n        CompletableFuture<String> hang = new CompletableFuture<>();\n        try {\n            hang.orTimeout(50, TimeUnit.MILLISECONDS).join();\n        } catch (CompletionException e) {\n            System.out.println(\"orTimeout: \" + e.getCause().getClass().getSimpleName());\n        }\n        String v = new CompletableFuture<String>().completeOnTimeout(\"缓存兜底值\", 50, TimeUnit.MILLISECONDS).join();\n        System.out.println(\"completeOnTimeout: \" + v);\n\n        // 6. handle 同时拿到结果和异常，适合统一记录日志\n        String h = CompletableFuture.supplyAsync(() -> 10 / 0, io)\n                .handle((r, ex) -> ex == null ? \"结果 \" + r : \"失败: \" + ex.getCause().getClass().getSimpleName())\n                .join();\n        System.out.println(\"handle: \" + h);\n        io.shutdown();\n    }\n}", run: "java CfDemo.java", output: "thenCombine: Bear 有 3 个订单\nthenCompose: 积分 520\nallOf: [片段1, 片段2, 片段3, 片段4, 片段5]\nexceptionally: 默认推荐（原因: 推荐服务挂了）\norTimeout: TimeoutException\ncompleteOnTimeout: 缓存兜底值\nhandle: 失败: ArithmeticException" },
    quiz: [
      { code: "先查 userId，再用 userId 异步查积分，第二步本身返回 CompletableFuture，用哪个方法？", opts: ["thenApply","thenCompose","thenCombine"], ans: 1, explain: "thenApply 会得到 CompletableFuture<CompletableFuture<T>> 嵌套；thenCompose 负责拍平，类似 then 里 return 一个 Promise。" },
      { code: "CompletableFuture.supplyAsync(() -> 1 / 0)\n  .exceptionally(ex -> ex.getClass().getSimpleName())\n  .join();\n// 返回值的类型名是？（假设泛型兼容）", opts: ["ArithmeticException","CompletionException"], ans: 1, explain: "异步阶段抛出的异常会被包成 CompletionException 传给 exceptionally，原始异常要用 ex.getCause()。" },
      { code: "supplyAsync(task) 不传线程池时用的是？", opts: ["每次新建一个线程","ForkJoinPool.commonPool()，全 JVM 共享","Tomcat 的请求线程池"], ans: 1, explain: "commonPool 并行度是核数减 1，IO 任务会把它堵住，所以要传自定义线程池。" },
      { code: "future.orTimeout(1, SECONDS) 超时后，原来正在执行的下游调用会？", opts: ["被自动中断取消","继续执行，只是这个 Future 以 TimeoutException 结束"], ans: 1, explain: "orTimeout 只影响 Future 的结果，不会中断执行任务的线程。下游 HTTP 调用本身要配超时。" },
    ],
    recall: [
      ["thenApply、thenCompose、thenCombine 的区别？","thenApply 同步转换结果；thenCompose 串联返回 Future 的下一步并拍平；thenCombine 合并两个独立 Future 的结果。"],
      ["CompletableFuture 的三个常见坑？","默认用共享的 commonPool，要传自定义线程池；异常被包成 CompletionException；orTimeout 不会取消原任务。"],
    ],
    task: "写 <code>Detail.java</code>：模拟详情页聚合接口，三个下游分别 sleep 80ms、50ms、300ms 返回\"用户\"\"订单\"\"推荐\"。要求：推荐超过 100ms 用 <code>completeOnTimeout</code> 降级为\"默认推荐\"，订单服务抛异常时用 <code>exceptionally</code> 返回\"订单暂不可用\"。最后打印三个结果拼成的一行（不要打印耗时数字，打印\"总耗时小于 200ms: true\"这样的布尔结论）。",
    ai: "我是 React 前端，很熟悉 Promise 和 async/await。请你给我 3 段用 Promise 写的前端代码（Promise.all、链式 then、catch 降级、超时 race），让我翻译成 Java CompletableFuture。一次一段，我写完你只指出错误和不地道的地方，不要直接给出翻译。",
  },

  144: {
    goal: "理解虚拟线程的原理（挂载 / 卸载、载体线程）和适用场景，知道 Java 21 的 pinning 坑",
    why: "虚拟线程是 Java 21 最重要的特性，Spring Boot 3.2 一个配置就能开启；面试官会问\"它和线程池、协程、Node 事件循环有什么区别\"",
    theory: `
<p><b>结论</b>：虚拟线程是 JVM 管理的<b>轻量级线程</b>，创建成本只有几百字节到几 KB，可以一个请求一个线程开到百万级。它遇到阻塞（IO、sleep、锁等待）时会从底层的<b>载体线程</b>上"卸下来"，载体线程马上去跑别的虚拟线程。效果是：<b>写同步阻塞的代码，拿到异步的吞吐</b>。</p>
<p>前端类比：Node 靠事件循环 + async/await 让一个线程扛住大量 IO，但你得把代码写成 async。虚拟线程是 JVM 替你做了这件事，代码还是普通的 <code>Thread.sleep</code>、<code>jdbc.query</code>，不需要回调，也不需要到处写 async。</p>
<table>
<tr><th>对比</th><th>平台线程</th><th>虚拟线程</th></tr>
<tr><td>对应关系</td><td>1 : 1 对应操作系统线程</td><td>M : N，大量虚拟线程跑在少量载体线程上</td></tr>
<tr><td>栈内存</td><td>默认约 1MB，预先分配</td><td>按需增长，存在堆上</td></tr>
<tr><td>能开多少</td><td>几千个</td><td>几百万个</td></tr>
<tr><td>阻塞的代价</td><td>占着一个 OS 线程干等</td><td>卸载，载体线程去干别的</td></tr>
<tr><td>适合</td><td>CPU 密集计算</td><td>IO 密集、大量并发等待</td></tr>
</table>
<pre>Thread.ofVirtual().name("vt-1").start(task);          // 创建单个
try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    exec.submit(task);                                // 每个任务一个新虚拟线程，不复用
}                                                     // close 时等待所有任务完成

# Spring Boot 3.2+，Tomcat 请求和 @Async 都换成虚拟线程
spring.threads.virtual.enabled: true</pre>
<p><b>原理</b>：载体线程是一个专用的 ForkJoinPool，并行度默认等于 CPU 核数。虚拟线程阻塞时，JVM 把它的栈帧拷贝到堆上（卸载 unmount），载体线程空出来；IO 就绪后再把栈帧拷回某个载体线程继续执行（挂载 mount）。</p>
<p><b>要注意的坑</b>：</p>
<ul>
<li><b>pinning（钉住）</b>：Java 21 里，在 <code>synchronized</code> 块内部阻塞，或者在 native 方法里阻塞，虚拟线程卸不下来，会占住载体线程。载体线程总共就几个，很快全被钉死。Java 21 的解决办法是把这类 synchronized 换成 <code>ReentrantLock</code>；用 <code>-Djdk.tracePinnedThreads=full</code> 或 JFR 的 <code>jdk.VirtualThreadPinned</code> 事件排查。JDK 24（JEP 491）已经让 synchronized 不再导致 pinning。</li>
<li><b>不要池化</b>：虚拟线程很便宜，用完就扔。需要限制对下游的并发时用 <code>Semaphore</code>，不是用固定大小的线程池。</li>
<li><b>ThreadLocal 要克制</b>：百万个线程各存一份大对象，内存会爆。Java 21 有预览特性 ScopedValue 作为替代。</li>
<li><b>CPU 密集没收益</b>：计算任务不阻塞，不会卸载，虚拟线程不会让它更快。</li>
<li><b>下游才是瓶颈</b>：开了虚拟线程，一万个请求可能同时打到数据库。连接池（HikariCP）大小没变，请求会在拿连接时排队，要配合连接池上限和限流。</li>
</ul>
<p><b>守护线程（daemon）</b>：JVM 不会等守护线程。所有非守护线程（比如 main）结束，JVM 就直接退出，守护线程跑到一半也会被丢掉，类似关掉页面后没跑完的 setTimeout 也就没了。普通线程可以 <code>setDaemon(true)</code> 变成守护线程；虚拟线程固定是守护线程，<code>isDaemon()</code> 总是 true，所以 main 里要 join 或用 try-with-resources 的执行器等它们跑完。</p>
<p><b>面试这样答：</b>虚拟线程是 Java 21 正式发布的轻量级线程，由 JVM 调度，多个虚拟线程跑在少量载体线程上，载体线程来自一个并行度等于核数的 ForkJoinPool。虚拟线程遇到 IO 或锁等待时，JVM 把它的栈保存到堆上并卸载，载体线程去执行其他虚拟线程，所以能用同步阻塞的写法支撑大量并发，适合 IO 密集型场景，对 CPU 密集没有帮助。使用上不要池化，限流用 Semaphore；Java 21 在 synchronized 里阻塞会产生 pinning，要换成 ReentrantLock，JDK 24 已修复；另外要注意 ThreadLocal 的内存和数据库连接池会成为新的瓶颈。</p>`,
    code: { file: "VirtualDemo.java", verified: true, src: "import java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicInteger;\nimport java.util.stream.IntStream;\n\n// 虚拟线程（JDK 21）：一个请求一个线程，阻塞也不心疼；限流靠 Semaphore 而不是池子大小\npublic class VirtualDemo {\n    public static void main(String[] args) throws Exception {\n        Thread vt = Thread.ofVirtual().name(\"vt-demo\").start(() -> { });\n        vt.join();\n        System.out.println(\"ofVirtual 是虚拟线程: \" + vt.isVirtual());\n        Thread pt = Thread.ofPlatform().start(() -> { });\n        pt.join();\n        System.out.println(\"ofPlatform 是虚拟线程: \" + pt.isVirtual());\n\n        // 1 万个任务，每个\"调用下游\"阻塞 50ms。平台线程池 200 个线程要排 50 轮，虚拟线程几乎一轮完成\n        AtomicInteger done = new AtomicInteger();\n        try (ExecutorService exec = Executors.newVirtualThreadPerTaskExecutor()) { // try 结束时自动等待全部完成\n            IntStream.range(0, 10_000).forEach(i -> exec.submit(() -> {\n                Thread.sleep(50);          // 阻塞时虚拟线程从载体线程上卸下，载体线程去跑别的虚拟线程\n                done.incrementAndGet();\n                return null;\n            }));\n        }\n        System.out.println(\"完成任务数: \" + done.get());\n\n        // 下游只能扛 20 并发：用 Semaphore 限流（虚拟线程不要池化）\n        Semaphore permits = new Semaphore(20);\n        AtomicInteger running = new AtomicInteger(), peak = new AtomicInteger();\n        try (ExecutorService exec = Executors.newVirtualThreadPerTaskExecutor()) {\n            for (int i = 0; i < 200; i++) {\n                exec.submit(() -> {\n                    permits.acquire();\n                    try {\n                        peak.accumulateAndGet(running.incrementAndGet(), Math::max);\n                        Thread.sleep(10);\n                        running.decrementAndGet();\n                    } finally { permits.release(); }\n                    return null;\n                });\n            }\n        }\n        System.out.println(\"峰值并发不超过 20: \" + (peak.get() <= 20));\n\n        // 虚拟线程默认是守护线程，名字默认是空字符串\n        Thread anon = Thread.startVirtualThread(() -> { });\n        anon.join();\n        System.out.println(\"守护线程: \" + anon.isDaemon() + \"，默认名字为空: \" + anon.getName().isEmpty());\n    }\n}", run: "java VirtualDemo.java", output: "ofVirtual 是虚拟线程: true\nofPlatform 是虚拟线程: false\n完成任务数: 10000\n峰值并发不超过 20: true\n守护线程: true，默认名字为空: true" },
    quiz: [
      { code: "一个任务纯计算（算 1 亿次哈希），换成虚拟线程会更快吗？", opts: ["会，虚拟线程更轻量","基本不会，计算不阻塞就不会卸载，载体线程数等于核数"], ans: 1, explain: "虚拟线程提升的是\"等待时的利用率\"，不是计算速度。" },
      { code: "Java 21 中，虚拟线程在 synchronized 块里调用阻塞 IO，会发生什么？", opts: ["正常卸载","pinning：虚拟线程钉在载体线程上，载体线程被占住","抛异常"], ans: 1, explain: "Java 21 的 synchronized 会导致 pinning，改用 ReentrantLock；JDK 24 的 JEP 491 已解决。" },
      { code: "用虚拟线程调用一个只能承受 20 并发的下游，正确做法是？", opts: ["Executors.newFixedThreadPool(20) 里跑虚拟线程","每个任务一个虚拟线程，用 Semaphore(20) 限制同时调用数","不用限制，虚拟线程会自动限流"], ans: 1, explain: "虚拟线程不应该池化，并发控制交给 Semaphore。" },
      { code: "Thread.startVirtualThread(task).isDaemon() 返回？", opts: ["true","false"], ans: 0, explain: "虚拟线程总是守护线程，main 结束时不会等它们，所以要用 join 或 try-with-resources 的执行器等待完成。" },
    ],
    recall: [
      ["虚拟线程的原理？","M:N 调度，大量虚拟线程跑在 ForkJoinPool 载体线程上；阻塞时把栈存到堆上卸载，就绪后再挂载继续执行。"],
      ["虚拟线程的注意事项？","适合 IO 密集不适合 CPU 密集；不要池化，用 Semaphore 限流；Java 21 synchronized 内阻塞会 pinning；ThreadLocal 要克制。"],
    ],
    task: "写 <code>VtVsPool.java</code>：同样 2000 个\"sleep 20ms\"的任务，分别用 <code>newFixedThreadPool(50)</code> 和 <code>newVirtualThreadPerTaskExecutor()</code> 执行，比较哪个先完成。注意：输出不要打印毫秒数，只打印\"虚拟线程更快: true\"和两边完成的任务数。思考：如果任务换成纯计算，结论还成立吗？",
    ai: "请你扮演面试官，围绕\"Java 虚拟线程 vs 线程池 vs Node 事件循环 vs Go 协程\"让我做对比回答。一次只问一个角度（调度方式、写法、适用场景、坑），我答完你指出不准确的地方和缺失的关键词，最后让我把四个对比浓缩成一段 1 分钟回答。不要直接给标准答案。",
  },

  145: {
    goal: "能说出死锁的 4 个必要条件，会用 jstack / Arthas 定位死锁和 CPU 飙高，知道 3 种预防办法",
    why: "\"线上死锁怎么排查\"\"CPU 100% 怎么定位\"是考察实战经验的必问题，答得出排查命令才像真正上过线",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>jps</td><td>JDK 命令：列出本机所有 Java 进程和它们的 pid</td></tr><tr><td>jcmd</td><td>JDK 多功能诊断命令：导线程快照、堆信息、看 JVM 参数</td></tr><tr><td>Arthas</td><td>阿里开源的线上诊断工具，挂到进程上看线程、方法耗时</td></tr><tr><td>ThreadMXBean</td><td>JDK 的管理接口，在代码里查线程信息和死锁</td></tr><tr><td>Full GC</td><td>回收整个堆的 GC，停顿长，频繁发生会让 CPU 飙高</td></tr><tr><td>正则回溯</td><td>正则匹配失败时反复退回重试，写不好会指数级耗 CPU</td></tr></table>
<p><b>结论</b>：死锁是两个以上线程<b>各拿着一把锁、又等对方手里的锁</b>，谁都不放手。破坏 4 个必要条件中的任意一个就不会死锁，最常用的是<b>固定加锁顺序</b>和 <b>tryLock 超时</b>。</p>
<table>
<tr><th>必要条件</th><th>含义</th><th>怎么破坏</th></tr>
<tr><td>互斥</td><td>一把锁同一时刻只能一个线程持有</td><td>一般改不了（锁的本义）</td></tr>
<tr><td>持有并等待</td><td>拿着一把，再去等另一把</td><td>一次性申请所有资源</td></tr>
<tr><td>不可剥夺</td><td>别人不能强行抢走</td><td><b>tryLock 超时</b>，拿不到就释放已有的</td></tr>
<tr><td>循环等待</td><td>A 等 B，B 等 A</td><td><b>按统一顺序加锁</b>，比如按账户 id 从小到大</td></tr>
</table>
<p><b>线上死锁排查</b>（现象：接口卡住不返回，CPU 却不高）：</p>
<pre>jps -l                         # 找到 Java 进程 pid
jstack 12345 &gt; dump.txt        # 导出线程快照，也可以用 jcmd 12345 Thread.print
grep -A 20 "Found one Java-level deadlock" dump.txt
# 输出里会写清楚：线程 A 在等哪把锁、这把锁被线程 B 持有，以及各自的代码行号

# Arthas（阿里开源的诊断工具），线上更方便
thread -b                      # 直接找出持有锁并阻塞其他线程的线程
thread -n 3                    # CPU 占用最高的 3 个线程及堆栈</pre>
<p><b>CPU 100% 排查</b>（现象和死锁相反，CPU 打满）：</p>
<ol>
<li><code>top</code> 找到 CPU 最高的 Java 进程 pid。</li>
<li><code>top -Hp pid</code> 找到 CPU 最高的线程 id。</li>
<li><code>printf "%x" 线程id</code> 转成十六进制，例如 <code>printf "%x" 12345</code> 输出 3039，jstack 里就搜 <code>nid=0x3039</code>。手算也行：12345 = 3×4096 + 0×256 + 3×16 + 9，按 16 的幂从高到低取每位，得到 3、0、3、9。</li>
<li><code>jstack pid | grep -A 20 nid=0x十六进制</code> 看这个线程在执行哪行代码。常见原因：死循环、正则回溯、频繁 Full GC（看是不是 GC 线程）。</li>
</ol>
<p><b>线程状态怎么看</b>：<code>BLOCKED</code> 是在等 synchronized 的锁；<code>WAITING</code> 是 park、wait、join 无限期等待（ReentrantLock 等锁也显示这个）；<code>TIMED_WAITING</code> 是 sleep 或带超时的等待；<code>RUNNABLE</code> 是在跑或在等 IO。</p>
<p><b>其他并发问题</b>：</p>
<ul>
<li><b>活锁</b>：线程没阻塞，但一直互相谦让重试，谁都做不成。tryLock 失败后加<b>随机退避</b>可以缓解。</li>
<li><b>饥饿</b>：某个线程一直抢不到资源，比如非公平锁下的极端情况，或低优先级任务一直排不上。</li>
<li><b>先检查后执行</b>：<code>if (!map.containsKey(k)) map.put(k, v)</code> 不是原子的，用 putIfAbsent。</li>
<li><b>数据库死锁不一样</b>：MySQL InnoDB 会自动检测并回滚其中一个事务，报 <code>Deadlock found when trying to get lock</code>，第 30 周讲 MySQL 锁时再展开。</li>
</ul>
<p>今天的代码真的制造了一个死锁，用 <code>ThreadMXBean.findDeadlockedThreads()</code>（jstack 用的是同一套能力）检测出来；两个死锁线程设成了守护线程，所以程序能正常退出。</p>
<p><b>面试这样答：</b>死锁的四个必要条件是互斥、持有并等待、不可剥夺、循环等待，破坏一个就行，常用固定加锁顺序破坏循环等待，用 tryLock 超时破坏不可剥夺。线上排查时先 jps 找进程，再 jstack 导出线程快照，搜 "Found one Java-level deadlock"，能看到每个线程在等哪把锁、被谁持有、在哪一行；用 Arthas 的话 thread -b 能直接找到阻塞者。CPU 飙高则用 top -Hp 找到最忙的线程，转十六进制后在 jstack 里按 nid 查堆栈。</p>`,
    code: { file: "DeadlockDemo.java", verified: true, src: "import java.lang.management.*;\nimport java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.locks.ReentrantLock;\n\n// 制造一个死锁 → 用 ThreadMXBean 检测出来（jstack 底层同一套能力）→ 演示两种修复思路\npublic class DeadlockDemo {\n    static final Object A = new Object(), B = new Object();\n\n    // 两个线程拿锁顺序相反，用 latch 保证双方都拿到第一把锁后再去抢第二把，必然死锁\n    static Thread worker(String name, Object first, Object second, CountDownLatch bothHold) {\n        Thread t = new Thread(() -> {\n            synchronized (first) {\n                bothHold.countDown();\n                try { bothHold.await(); } catch (InterruptedException ignored) { }\n                synchronized (second) { System.out.println(\"不会执行到这里\"); }\n            }\n        }, name);\n        t.setDaemon(true); // 守护线程：main 结束时 JVM 直接退出，不会被死锁卡住\n        return t;\n    }\n\n    public static void main(String[] args) throws Exception {\n        CountDownLatch bothHold = new CountDownLatch(2);\n        worker(\"转账线程-1\", A, B, bothHold).start();\n        worker(\"转账线程-2\", B, A, bothHold).start();\n\n        ThreadMXBean mx = ManagementFactory.getThreadMXBean();\n        long[] ids = null;\n        for (int i = 0; i < 300 && ids == null; i++) { // 最多轮询约 3 秒\n            Thread.sleep(10);\n            ids = mx.findDeadlockedThreads();\n        }\n        List<String> report = new ArrayList<>();\n        for (ThreadInfo info : mx.getThreadInfo(ids)) {\n            report.add(info.getThreadName() + \" 状态=\" + info.getThreadState() + \" 等待的锁被 \" + info.getLockOwnerName() + \" 持有\");\n        }\n        Collections.sort(report);\n        System.out.println(\"检测到死锁线程数: \" + ids.length);\n        report.forEach(System.out::println);\n\n        // 修复 1：所有线程按同一顺序加锁（比如按账户 id 从小到大），环路条件被破坏\n        int[] balance = {100, 100};\n        Object[] locks = {new Object(), new Object()};\n        Thread[] ts = new Thread[2];\n        for (int k = 0; k < 2; k++) {\n            int from = k, to = 1 - k;\n            ts[k] = new Thread(() -> {\n                Object lo = locks[Math.min(from, to)], hi = locks[Math.max(from, to)];\n                for (int n = 0; n < 1000; n++) {\n                    synchronized (lo) { synchronized (hi) { balance[from] -= 1; balance[to] += 1; } }\n                }\n            });\n            ts[k].start();\n        }\n        for (Thread t : ts) t.join();\n        System.out.println(\"固定加锁顺序后互转 1000 次，余额: \" + Arrays.toString(balance));\n\n        // 修复 2：tryLock 带超时，拿不到就放弃并报警，而不是无限等\n        ReentrantLock lock = new ReentrantLock();\n        CountDownLatch held = new CountDownLatch(1), release = new CountDownLatch(1);\n        Thread holder = new Thread(() -> {\n            lock.lock();\n            try { held.countDown(); release.await(); } catch (InterruptedException ignored) { }\n            finally { lock.unlock(); }\n        });\n        holder.start();\n        held.await();\n        boolean got = lock.tryLock(100, TimeUnit.MILLISECONDS);\n        System.out.println(\"锁被占用时 tryLock(100ms): \" + got + \" → 放弃本次操作并记录告警\");\n        release.countDown();\n        holder.join();\n    }\n}", run: "java DeadlockDemo.java", output: "检测到死锁线程数: 2\n转账线程-1 状态=BLOCKED 等待的锁被 转账线程-2 持有\n转账线程-2 状态=BLOCKED 等待的锁被 转账线程-1 持有\n固定加锁顺序后互转 1000 次，余额: [100, 100]\n锁被占用时 tryLock(100ms): false → 放弃本次操作并记录告警" },
    quiz: [
      { code: "线程 1：lock(A) → lock(B)\n线程 2：lock(B) → lock(A)\n最简单的修复办法是？", opts: ["把两个线程都改成先 A 后 B","加大线程池","把锁改成 volatile"], ans: 0, explain: "统一加锁顺序，循环等待就不成立了。" },
      { code: "接口卡住、CPU 很低，jstack 里大量线程状态是 BLOCKED，最可能的原因是？", opts: ["死循环","锁竞争严重或死锁","频繁 Full GC"], ans: 1, explain: "BLOCKED 表示在等 synchronized 的锁。死循环和 Full GC 的特征是 CPU 高。" },
      { code: "CPU 100% 时，top -Hp 得到线程 id 为 12345，要在 jstack 里搜什么？", opts: ["tid=12345","nid=0x3039","pid=12345"], ans: 1, explain: "jstack 里的 nid 是操作系统线程 id 的十六进制，12345 = 0x3039。" },
      { code: "两个线程 tryLock 失败后立刻释放已有锁并重试，结果一直都做不成，这是？", opts: ["死锁","活锁","饥饿"], ans: 1, explain: "线程没阻塞，却一直互相让步。加随机退避时间可以缓解。" },
    ],
    recall: [
      ["死锁的 4 个必要条件和预防方法？","互斥、持有并等待、不可剥夺、循环等待；常用固定加锁顺序、tryLock 超时、一次性申请所有资源。"],
      ["线上怎么排查死锁？","jps 找进程 → jstack 导出快照 → 搜 Found one Java-level deadlock 看等待关系和代码行；或 Arthas thread -b。"],
      ["CPU 100% 怎么定位到代码？","top 找进程 → top -Hp 找线程 → printf %x 转十六进制 → jstack 按 nid 查堆栈。"],
    ],
    task: "① 把今天的代码去掉 <code>setDaemon(true)</code> 和 ThreadMXBean 检测部分，单独运行，让它真的卡住；② 另开一个终端执行 <code>jps -l</code> 和 <code>jstack &lt;pid&gt;</code>，找到 \"Found one Java-level deadlock\" 那一段，截图并标出两个线程分别在等哪把锁、卡在哪一行；③ <code>Ctrl+C</code> 结束进程，把截图和你的分析写进笔记。",
    ai: "请你扮演线上故障复盘会的主持人，给我描述一个\"订单服务接口全部超时\"的故障现象（只给现象和监控数据，不给原因），让我一步步说出排查命令和判断。我每说一步，你告诉我这一步会看到什么输出，直到我定位根因。不要提前透露原因。",
  },

  146: {
    goal: "项目日 M21：文档上传后立刻返回，后台线程池解析和向量化，前端轮询进度，失败可重试",
    why: "把同步的长耗时操作改成异步任务，是后端最常见的性能改造；\"线程池参数有依据\"这条验收标准就是面试里最好讲的故事",
    theory: `
<p>今天是<b>项目日（3 小时）</b>，完成里程碑 <b>M21：文档入库异步化</b>。验收标准：自定义线程池且参数有依据；任务状态有排队 / 处理中 / 成功 / 失败；失败可重试，异常有日志。</p>
<p>先运行今天的 <code>IngestService.java</code>：它用纯 JDK 模拟了整条链路，包括有界队列满了以后的拒绝、可重试错误的指数退避（演示时间缩短 100 倍），以及重试前覆盖旧切片。</p>
<p><b>第 1 步：建任务表（20 分钟）</b></p>
<pre>CREATE TABLE ingest_task (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id     BIGINT NOT NULL,
  file_name   VARCHAR(255) NOT NULL,
  status      VARCHAR(16) NOT NULL,          -- QUEUED / RUNNING / SUCCESS / FAILED
  attempts    INT NOT NULL DEFAULT 0,
  progress    INT NOT NULL DEFAULT 0,        -- 0～100，给前端进度条
  error_msg   VARCHAR(500),
  created_at  DATETIME NOT NULL,
  updated_at  DATETIME NOT NULL,
  KEY idx_user_created (user_id, created_at)
);</pre>
<p><b>坑</b>：状态只放内存里，服务重启就全丢了。一定落库。</p>
<p><b>第 2 步：定义线程池，参数写出依据（30 分钟）</b></p>
<pre>@Bean("ingestExecutor")
ThreadPoolTaskExecutor ingestExecutor() {
    var e = new ThreadPoolTaskExecutor();
    e.setCorePoolSize(8);              // IO 密集：4 核 × (1 + 等待/计算 ≈ 1)，再受 Embedding 限流约束
    e.setMaxPoolSize(16);
    e.setQueueCapacity(200);           // 有界：最多积压 200 个文档，约 10 分钟处理量
    e.setThreadNamePrefix("ingest-");
    e.setRejectedExecutionHandler(new ThreadPoolExecutor.AbortPolicy()); // 拒绝时接口返回"系统繁忙"
    e.setWaitForTasksToCompleteOnShutdown(true);
    e.setAwaitTerminationSeconds(30);
    return e;
}</pre>
<p><b>坑</b>：直接用 <code>@Async</code> 不指定线程池，Spring Boot 会用默认配置的执行器，参数不受你控制。写成 <code>@Async("ingestExecutor")</code>。</p>
<p><b>第 3 步：上传接口立刻返回（20 分钟）</b>：保存文件、插入 QUEUED 任务、提交线程池，返回 <code>{ taskId }</code>。提交被拒绝时把任务标成失败（status 就用 FAILED，error_msg 写“系统繁忙”，不另加状态，和表结构的 4 种状态一致），并返回 503 和"系统繁忙，请稍后重试"。</p>
<p><b>第 4 步：后台任务和状态流转（40 分钟）</b>：开始时改 RUNNING，解析、切片、向量化每完成一段更新 progress，成功改 SUCCESS，失败写 error_msg。调 Embedding 的地方用 <b>Semaphore</b> 控制并发，不超过上游的速率限制。</p>
<p><b>第 5 步：重试（30 分钟）</b></p>
<ul>
<li>区分<b>可重试</b>（429 限流、超时、5xx）和<b>不可重试</b>（文件加密、格式不支持）。不可重试的直接失败，不要白白重试。</li>
<li>重试加<b>指数退避</b>（1 秒、2 秒、4 秒），最多 3 次；提供手动重试接口 <code>POST /ingest/{id}/retry</code>。</li>
<li>重试要<b>幂等</b>：先删掉这个文档已经写进去的切片再重新写，避免重复入库。另一种做法是给切片表加 <code>(doc_id, chunk_index)</code> 唯一键，写入用 <b>upsert</b>（有就更新、没有就插入，像 Map.set；MySQL 写 <code>INSERT ... ON DUPLICATE KEY UPDATE</code>，PostgreSQL 写 <code>ON CONFLICT ... DO UPDATE</code>）。</li>
</ul>
<p><b>第 6 步：前端轮询（30 分钟）</b>：上传后每 2 秒请求 <code>GET /ingest/{id}</code>，显示状态和进度条，成功或失败后停止轮询；页面卸载时清掉定时器。这部分是你的强项，注意 loading、失败、超时三种兜底。</p>
<p><b>第 7 步：日志和监控（10 分钟）</b>：任务失败打 ERROR 日志，带 taskId 和文件名；用 Micrometer 暴露这个线程池的队列长度和活跃线程数。</p>`,
    code: { file: "IngestService.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicInteger;\n\n// M21 原理模拟：上传立即返回任务 id，后台线程池解析 + 向量化，状态可轮询，失败按退避重试\npublic class IngestService {\n    enum Status { QUEUED, RUNNING, SUCCESS, FAILED }                // 和 ingest_task.status 的 4 种取值一致\n    record Task(String id, String file, Status status, int attempts, String error) {}\n\n    static final int MAX_ATTEMPTS = 3;\n    final Map<String, Task> tasks = new ConcurrentHashMap<>();      // 真实项目存数据库表 ingest_task\n    final Map<String, List<String>> chunks = new ConcurrentHashMap<>(); // 模拟向量库：文件 -> 已写入的切片\n    final Map<String, AtomicInteger> calls = new ConcurrentHashMap<>();\n    final AtomicInteger seq = new AtomicInteger();\n    final CountDownLatch upstreamSlow = new CountDownLatch(1);       // 演示用：先卡住任务，模拟上传洪峰\n    final ThreadPoolExecutor pool = new ThreadPoolExecutor(2, 4, 60, TimeUnit.SECONDS,\n            new ArrayBlockingQueue<>(4),                                   // 有界队列，防止上传洪峰打爆内存\n            r -> new Thread(r, \"ingest-\" + seq.incrementAndGet()),\n            new ThreadPoolExecutor.AbortPolicy());\n\n    // 模拟解析 + Embedding：先清掉旧切片保证幂等；flaky 第 1 次写了一半后 429，bad 永远失败\n    void parseAndEmbed(String file) {\n        int n = calls.computeIfAbsent(file, k -> new AtomicInteger()).incrementAndGet();\n        if (file.startsWith(\"bad\")) throw new IllegalArgumentException(\"PDF 加密，无法解析\");\n        List<String> list = new CopyOnWriteArrayList<>();\n        chunks.put(file, list);                                         // 覆盖 = 先删旧切片再写，重试不会重复入库\n        list.add(file + \"#0\");\n        if (file.startsWith(\"flaky\") && n == 1) throw new IllegalStateException(\"Embedding 接口 429\");\n        list.add(file + \"#1\");\n    }\n\n    String submit(String file) {\n        String id = \"T\" + (tasks.size() + 1);\n        tasks.put(id, new Task(id, file, Status.QUEUED, 0, null));\n        try {\n            pool.execute(() -> run(id, file));\n        } catch (RejectedExecutionException e) {                        // 拒绝：标成失败 + 写原因，接口返回 503\n            tasks.put(id, new Task(id, file, Status.FAILED, 0, \"系统繁忙，请稍后重试\"));\n        }\n        return id; // 立刻返回，前端拿 id 轮询进度\n    }\n\n    void run(String id, String file) {\n        try { upstreamSlow.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }\n        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {\n            tasks.put(id, new Task(id, file, Status.RUNNING, attempt, null));\n            try {\n                parseAndEmbed(file);\n                tasks.put(id, new Task(id, file, Status.SUCCESS, attempt, null));\n                return;\n            } catch (IllegalArgumentException e) {           // 不可重试的错误：直接失败\n                tasks.put(id, new Task(id, file, Status.FAILED, attempt, e.getMessage()));\n                return;\n            } catch (RuntimeException e) {                    // 可重试的错误：指数退避 1s、2s、4s 后再试\n                tasks.put(id, new Task(id, file, Status.FAILED, attempt, e.getMessage()));\n                long backoffMs = 1000L << (attempt - 1);\n                try { Thread.sleep(backoffMs / 100); }        // 演示缩短 100 倍，线上 sleep(backoffMs) 或延迟队列\n                catch (InterruptedException ie) { Thread.currentThread().interrupt(); return; }\n            }\n        }\n    }\n\n    public static void main(String[] args) throws Exception {\n        IngestService s = new IngestService();\n        List<String> ids = new ArrayList<>();\n        for (String f : List.of(\"a.md\", \"flaky.pdf\", \"bad.pdf\", \"b.md\", \"c.html\", \"d.md\", \"e.md\", \"f.md\", \"g.md\", \"h.md\"))\n            ids.add(s.submit(f));                          // 最多 4 个线程 + 4 个排队，第 9、10 个被拒绝\n        System.out.println(\"提交后立即返回: \" + ids);\n        s.upstreamSlow.countDown();\n        s.pool.shutdown();\n        s.pool.awaitTermination(5, TimeUnit.SECONDS);     // 真实项目里是前端每 2 秒轮询 GET /ingest/{id}\n        for (String id : ids) {\n            Task t = s.tasks.get(id);\n            System.out.println(id + \" \" + t.file() + \" \" + t.status() + \" 尝试\" + t.attempts() + \"次\"\n                    + (t.error() == null ? \"\" : \" 原因: \" + t.error()));\n        }\n        System.out.println(\"flaky.pdf 重试后的切片: \" + s.chunks.get(\"flaky.pdf\")); // 没有重复的 #0\n    }\n}\n", run: "java IngestService.java", output: "提交后立即返回: [T1, T2, T3, T4, T5, T6, T7, T8, T9, T10]\nT1 a.md SUCCESS 尝试1次\nT2 flaky.pdf SUCCESS 尝试2次\nT3 bad.pdf FAILED 尝试1次 原因: PDF 加密，无法解析\nT4 b.md SUCCESS 尝试1次\nT5 c.html SUCCESS 尝试1次\nT6 d.md SUCCESS 尝试1次\nT7 e.md SUCCESS 尝试1次\nT8 f.md SUCCESS 尝试1次\nT9 g.md FAILED 尝试0次 原因: 系统繁忙，请稍后重试\nT10 h.md FAILED 尝试0次 原因: 系统繁忙，请稍后重试\nflaky.pdf 重试后的切片: [flaky.pdf#0, flaky.pdf#1]" },
    quiz: [
      { code: "文档入库任务的状态应该存在哪里？", opts: ["ConcurrentHashMap 就够了","数据库任务表，服务重启后还能查到和恢复","前端 localStorage"], ans: 1, explain: "内存状态在重启和多实例部署时都会丢。模拟代码用 Map 只是为了能单文件运行。" },
      { code: "\"PDF 已加密无法解析\"这个错误应该重试吗？", opts: ["应该，重试 3 次","不应该，属于不可重试错误，直接标记失败并提示用户"], ans: 1, explain: "只有限流、超时、5xx 这类临时错误才值得重试。" },
      { code: "重试向量化时，怎么避免同一文档的切片被写入两遍？", opts: ["不用管，向量库会去重","重试前先删除该文档已写入的切片，或用 (docId, chunkIndex) 做唯一键 upsert","只重试一次就不会重复"], ans: 1, explain: "重试必须幂等，常见做法是先清理再写入，或按唯一键覆盖。" },
    ],
    recall: [
      ["文档入库为什么要异步化？","解析和向量化耗时长，同步会让接口超时并占住 Tomcat 线程；异步后接口立刻返回任务 id，前端轮询进度。"],
      ["M21 的线程池参数怎么讲？","IO 密集按核数和等待比估算核心数，队列有界防止积压打爆内存，拒绝时返回系统繁忙，Embedding 调用再用 Semaphore 限并发。"],
    ],
    task: "① 建 <code>ingest_task</code> 表，实现上传接口立即返回 taskId；② 自定义 <code>ingestExecutor</code> 线程池，在代码注释里写出每个参数的依据；③ 实现状态流转、可重试错误的指数退避重试和手动重试接口；④ 前端上传页轮询显示进度条；⑤ 压一次：同时上传 300 个小文件，确认超出容量的请求得到\"系统繁忙\"而不是服务崩溃。⑥ 到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我刚完成知识库的\"文档入库异步化\"（线程池 + 任务表 + 轮询 + 重试）。请你扮演阿里的面试官做项目深挖：先让我 1 分钟介绍，然后追问线程池参数依据、任务丢失怎么办（服务重启、机器宕机）、重试的幂等、为什么不用 MQ。一次一个问题，我答完你指出薄弱点，不要替我回答。",
  },

  147: {
    goal: "闭卷复盘第 21 周：线程池、CompletableFuture、虚拟线程、死锁排查能结合 M21 项目讲出来",
    why: "并发三周到此结束，面试官最爱问\"你项目里线程池怎么配的\"，要能把八股和项目串成一个故事",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，先闭卷：</p>
<ol>
<li><b>10 分钟</b>：白纸写出线程池 7 个参数、execute 4 步、4 种拒绝策略；CompletableFuture 常用方法和 3 个坑；虚拟线程原理和 pinning；死锁 4 个条件和排查命令。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页过一遍本周卡片。</li>
<li><b>15 分钟</b>：对照第 141～145 天找漏，尤其是"队列满了才扩到最大线程数"这种反直觉的点。</li>
<li><b>30 分钟</b>：到"面试"页先选 <b>项目深挖</b>，用 M21 讲线程池参数依据和失败重试；再选一轮 <b>Java 后端八股</b>，主题设成并发。</li>
<li><b>5 分钟</b>：错题记进错题本。下周进入新主题，三周并发的卡片会继续出现在间隔复习里。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>主题</th><th>必须能讲的</th><th>项目里的落点</th></tr>
<tr><td>线程池参数</td><td>7 个参数、execute 4 步、拒绝策略、Executors 的坑</td><td>M21 的 ingestExecutor</td></tr>
<tr><td>调优与监控</td><td>CPU / IO 公式、监控指标、动态调参、隔离</td><td>入库池单独隔离，暴露队列长度</td></tr>
<tr><td>CompletableFuture</td><td>thenApply / Compose / Combine、allOf、异常、超时</td><td>聚合接口并行查询</td></tr>
<tr><td>虚拟线程</td><td>M:N、卸载、pinning、不池化、Semaphore 限流</td><td>第 35 周批量 Embedding 三种方式对比</td></tr>
<tr><td>死锁与排查</td><td>4 个条件、固定顺序、tryLock、jstack、Arthas</td><td>线上故障排查话术</td></tr>
</table>
<p><b>三周并发串讲（试着 3 分钟讲完）</b>：JMM 与 volatile → synchronized 与锁升级 → CAS 与原子类 → AQS → ReentrantLock 与同步工具 → ConcurrentHashMap 与阻塞队列 → 线程池 → CompletableFuture → 虚拟线程。每一层说出"它解决了上一层的什么问题"。</p>`,
    quiz: [
      { code: "核心 4、最大 8、队列 10，任务都很慢，提交第 15 个任务时线程数是多少？", opts: ["4","5","8"], ans: 1, explain: "前 4 个进核心线程，第 5～14 个进队列（10 个），第 15 个队列满了，新建 1 个非核心线程，共 5 个。" },
      { code: "线上线程池被拒绝的任务\"不能丢\"，又不想拖慢 Tomcat 线程，最合适的是？", opts: ["DiscardPolicy","自定义拒绝策略：记日志告警，把任务落库或发 MQ，稍后补偿","把队列改成无界"], ans: 1, explain: "CallerRuns 会拖慢请求线程，无界队列会 OOM，丢弃会丢数据。" },
      { code: "CompletableFuture 里，三个互不依赖的下游调用要并行，总耗时约等于？", opts: ["三者之和","最慢的那个","最快的那个"], ans: 1, explain: "并行发起后 allOf 等全部完成，耗时取决于最慢的一个，所以慢的那个要加超时降级。" },
      { code: "下面哪种情况最适合用虚拟线程？", opts: ["视频转码","每个请求要调 3 个外部 HTTP 接口，大部分时间在等","计算密集的矩阵乘法"], ans: 1, explain: "IO 等待多才有收益，计算密集用平台线程池，线程数约等于核数。" },
      { code: "jstack 输出里出现 \"Found one Java-level deadlock\"，下一步看什么？", opts: ["GC 日志","每个线程在等哪把锁、这把锁被谁持有、对应的代码行","堆内存大小"], ans: 1, explain: "死锁报告会列出等待关系和堆栈，据此改成统一加锁顺序或 tryLock。" },
      { code: "submit 提交的任务抛了异常，日志里什么都没有，原因是？", opts: ["线程池吞掉了异常，存在 Future 里没人 get","JVM 关闭了日志","异常被拒绝策略处理了"], ans: 0, explain: "submit 把异常包进 FutureTask。任务内部 try-catch 记日志，或者用 execute 配合 afterExecute / UncaughtExceptionHandler。" },
    ],
    recall: [
      ["用 30 秒讲 M21 的线程池设计","IO 密集按核数和等待比定核心数，队列有界 200 防积压，拒绝时返回系统繁忙，Embedding 调用用 Semaphore 限并发，失败按可重试与否分类，指数退避最多 3 次。"],
      ["本周最反直觉的 3 个点？","队列满了才扩到最大线程数；submit 会吞异常；orTimeout 不会取消原任务。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week21-review.md</code> 写周复盘：① 画一张\"三周并发知识地图\"（从 JMM 到虚拟线程）；② 周测错题和原因；③ 把\"你们项目的线程池怎么配的\"写成 1 分钟的回答，结合 M21 的真实参数；④ M21 完成截图（任务状态页、进度条、拒绝时的提示）。push 到 GitHub。",
    ai: "请你扮演字节跳动后端二面面试官，用 25 分钟对我做\"并发 + 项目\"模拟面试。从\"你项目里哪里用了线程池\"开始，追问参数依据、拒绝策略、监控、任务丢失与重试，再延伸到 CompletableFuture 编排、虚拟线程的适用场景、线上死锁和 CPU 飙高的排查。规则：一次只问一个问题；我回答后先打分（1～5）并指出漏掉的关键点，再追问；最后给出\"能不能过这一轮\"的判断和最需要补的 2 个点。不要提前给答案。",
  },
});

Object.assign(window.VISUALS, {
  134: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">AQS = 一个<b>状态数字 state</b> + 一条<b>排队队伍</b>，子类只定义"怎样算抢到"</div></div>
<div class="meta"><div class="emo">🏦</div><div class="txt">像银行<b>叫号机</b>：窗口牌显示"空闲 / 有人"（state），没轮到的人拿号去椅子上<b>睡着等</b>（park），前一个人办完会<b>叫醒下一个号</b>（unpark）。</div></div>
<h4 class="vt">lock() 抢锁走 4 步</h4>
<div class="steps">
  <div class="st"><b>1</b><span>tryAcquire：CAS 把 state 从 0 改成 1，成功直接返回</span></div>
  <div class="st"><b>2</b><span>失败：把自己包成 Node，CAS 挂到队尾</span></div>
  <div class="st"><b>3</b><span>前面就是队头？再试一次；否则 park 睡下，不占 CPU</span></div>
  <div class="st ok"><b>✓</b><span>持有者 unlock：state 改回 0，unpark 唤醒下一个节点</span></div>
</div>
<h4 class="vt">等待队列长这样</h4>
<div class="arr"><span class="al">持有</span><i>T1</i></div>
<div class="arr"><span class="al">排队</span><i class="z">T2</i><i class="z">T3</i><i class="z">T4</i></div>
<div class="arr"><span class="al">state</span><i>1</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>窗口牌</td><td>state（volatile int）</td><td>一个共享的 flag</td></tr>
  <tr><td>排队的椅子</td><td>CLH 变体等待队列</td><td>排队中的 Promise 回调</td></tr>
  <tr><td>睡着等 / 叫醒</td><td>park / unpark</td><td>await / resolve</td></tr>
  <tr><td>比较后再改</td><td>CAS</td><td>-</td></tr>
  <tr><td>子类填空</td><td>模板方法 tryAcquire</td><td>钩子函数</td></tr></table>`,

  135: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">ReentrantLock 是<b>手动挡</b>的 synchronized：功能更多，但必须自己在 <b>finally</b> 里解锁</div></div>
<div class="meta"><div class="emo">🚗</div><div class="txt">synchronized 是<b>自动挡</b>，上手简单不会熄火。ReentrantLock 是<b>手动挡</b>，能"等 3 秒不行就换道"（tryLock），但忘了踩离合（unlock）就会熄火。</div></div>
<div class="duo">
  <div class="side a"><h4>🅰 synchronized</h4><div class="sr">JVM 关键字</div><div class="sr ok">异常也自动释放</div><div class="sr">只有一个等待队列</div><div class="sr bad">等锁不能超时、不能中断</div></div>
  <div class="side b"><h4>🅱 ReentrantLock</h4><div class="sr">基于 AQS 的类</div><div class="sr bad">必须 finally unlock</div><div class="sr">可以有多个 Condition</div><div class="sr ok">tryLock 超时、可中断、可公平</div></div>
</div>
<h4 class="vt">Condition：生产者和消费者各睡各的房间</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🔒</div><b>加锁</b><span>lock()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">💤</div><b>满了就等</b><span>notFull.await()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">📦</div><b>放入</b><span>items.add</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔔</div><b>叫消费者</b><span>notEmpty.signal()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🔓</div><b>解锁</b><span>finally unlock</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ if (满了) await()</b>醒来时可能又满了，照样放进去</div>
  <div class="box right"><b>✅ while (满了) await()</b>醒来重新检查一遍条件</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>同一个人能进多次</td><td>可重入</td><td>-</td></tr>
  <tr><td>等一会儿不行就算了</td><td>tryLock(timeout)</td><td>Promise.race 加超时</td></tr>
  <tr><td>按先来后到</td><td>公平锁</td><td>严格 FIFO 队列</td></tr>
  <tr><td>各自的休息室</td><td>Condition</td><td>不同事件的监听队列</td></tr>
  <tr><td>没有原因地醒了</td><td>虚假唤醒</td><td>-</td></tr></table>`,

  136: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>等别人做完</b>用 CountDownLatch，<b>限人数</b>用 Semaphore，<b>互相等到齐</b>用 CyclicBarrier</div></div>
<div class="meta"><div class="emo">🎢</div><div class="txt">游乐场：<b>倒计时牌</b>归零才开园（Latch）；过山车<b>只有 3 个座位</b>，下来一个才能上一个（Semaphore）；团队游<b>人到齐才发车</b>，下一站再集合（Barrier）。</div></div>
<div class="tree">
  <div class="tn top">🧰 JUC 同步工具<i>都在协调"谁等谁"</i></div>
  <div class="tk">
    <div class="tn">⏳ CountDownLatch<i>一个等 N 个 · 一次性</i></div>
    <div class="tn">🎟 Semaphore<i>最多 N 个同时进 · 许可要还</i></div>
    <div class="tn shared">🚌 CyclicBarrier<i>N 个互相等 · 可循环</i></div>
  </div>
</div>
<h4 class="vt">Semaphore(3)：10 个任务抢 3 个座位</h4>
<div class="arr"><span class="al">在跑</span><i>1</i><i>2</i><i>3</i></div>
<div class="arr"><span class="al">等许可</span><i class="z">4</i><i class="z">5</i><i class="z">6</i><i class="z">…</i><i class="z">10</i></div>
<div class="pair"><div class="box wrong"><b>❌ countDown 写在 try 最后</b>任务抛异常 → 计数永远不归零 → 主线程一直等</div>
  <div class="box right"><b>✅ 写在 finally</b>await 再加超时，等不到就报警</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>倒计时牌</td><td>CountDownLatch</td><td>await Promise.all</td></tr>
  <tr><td>座位票</td><td>Semaphore 许可</td><td>p-limit 并发上限</td></tr>
  <tr><td>集合点</td><td>CyclicBarrier</td><td>-</td></tr>
  <tr><td>集合点坏了</td><td>BrokenBarrierException</td><td>-</td></tr>
  <tr><td>每秒限多少次</td><td>令牌桶 RateLimiter</td><td>throttle</td></tr></table>`,

  137: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">空格子<b>CAS 抢着放</b>，有人的格子<b>只锁这一格</b>，读的时候<b>不加锁</b></div></div>
<div class="meta"><div class="emo">🗄</div><div class="txt">像一排<b>快递柜</b>：空柜子谁先投谁的（CAS）；同一个柜子有人在放，只等这一格，旁边的柜子照常用；取件看一眼就行（get 无锁）。</div></div>
<h4 class="vt">put 时，不同的桶走不同的路</h4>
<div class="arr"><span class="al">桶 0</span><i class="z">空</i><i>CAS</i></div>
<div class="arr"><span class="al">桶 1</span><i>头</i><i>→</i><i>→</i><i>🔒</i></div>
<div class="arr"><span class="al">桶 2</span><i class="z">MOVED</i><i>帮迁</i></div>
<div class="traps">
  <div class="trap"><code>put(null, 1)</code><b>NPE</b><span>key、value 都不能是 null</span></div>
  <div class="trap"><code>get 再 put</code><b>丢更新</b><span>组合操作不原子</span></div>
  <div class="trap ok"><code>merge(k, 1, sum)</code><b>正确</b><span>原子的读-改-写</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>JDK 7</h4><div class="sr">Segment 分段锁</div><div class="sr">继承 ReentrantLock</div><div class="sr bad">并发度固定 16</div></div>
  <div class="side b"><h4>JDK 8+</h4><div class="sr">数组 + 链表 + 红黑树</div><div class="sr">CAS + synchronized 锁桶头</div><div class="sr ok">粒度细到每个桶</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一格柜子</td><td>桶 bin</td><td>-</td></tr>
  <tr><td>正在搬家的标记</td><td>ForwardingNode / MOVED</td><td>-</td></tr>
  <tr><td>分散记账再求和</td><td>CounterCell / LongAdder</td><td>-</td></tr>
  <tr><td>没有就加载一次</td><td>computeIfAbsent</td><td>缓存 Promise 去重</td></tr>
  <tr><td>原子累加</td><td>merge</td><td>-</td></tr></table>`,

  138: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">阻塞队列<b>满了让生产者等</b>，<b>空了让消费者等</b>，线程池一定要用<b>有界</b>的</div></div>
<div class="meta"><div class="emo">🍣</div><div class="txt">像<b>回转寿司传送带</b>：盘子放满了，厨师停手等；传送带空了，客人等着。传送带要是无限长，厨师一直做，店里迟早被盘子堆满（OOM）。</div></div>
<h4 class="vt">常用队列的"传送带长度"</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">Synchronous</span><i style="width:3%;--c:#ff7eb6"></i><em>容量 0 · 一手交一手 · CachedThreadPool</em></div>
  <div class="cup"><span class="cup-n">Array</span><i style="width:35%;--c:#3ecf8e"></i><em>有界，必须指定容量 · 自定义线程池首选</em></div>
  <div class="cup"><span class="cup-n">Linked</span><i style="width:100%;--c:#ff6b6b"></i><em>默认 21 亿 ≈ 无界 · FixedThreadPool 的坑</em></div>
  <div class="cup"><span class="cup-n">Priority</span><i style="width:100%;--c:#f5b94a"></i><em>无界 · 按优先级出队</em></div>
  <div class="cup"><span class="cup-n">Delay</span><i style="width:100%;--c:#b18cff"></i><em>无界 · 到期才能取 · 订单超时取消</em></div>
</div>
<div class="traps">
  <div class="trap ok"><code>put / take</code><b>阻塞</b><span>生产者-消费者用这对</span></div>
  <div class="trap ok"><code>offer / poll</code><b>false / null</b><span>不想等就用这对，可带超时</span></div>
  <div class="trap"><code>add / remove</code><b>抛异常</b><span>满了抛 Queue full</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>满了等、空了等</td><td>阻塞队列</td><td>带背压的 Stream</td></tr>
  <tr><td>有长度上限</td><td>有界 bounded</td><td>highWaterMark</td></tr>
  <tr><td>通知下班的特殊盘子</td><td>毒丸 poison pill</td><td>流结束信号</td></tr>
  <tr><td>到点才能取</td><td>DelayQueue</td><td>setTimeout 队列</td></tr>
  <tr><td>一次取一批</td><td>drainTo</td><td>批量上报埋点</td></tr></table>`,

  139: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：把知识库检索包装成 <b>MCP 工具</b>，任何支持 MCP 的 AI 客户端都能<b>直接调用</b></div></div>
<div class="meta"><div class="emo">🔌</div><div class="txt">MCP 像 AI 世界的 <b>USB 接口</b>：你按标准做一次"U 盘"（MCP Server），Claude、Kiro、Cursor 这些"电脑"插上就能用。</div></div>
<h4 class="vt">一次工具调用的完整路径</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">💬</div><b>用户提问</b><span>Kiro / Claude</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">📋</div><b>发现工具</b><span>tools/list</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🧠</div><b>模型决定调用</b><span>search_kb</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔎</div><b>执行检索</b><span>tools/call</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">✍</div><b>带结果回答</b><span>附来源</span></div>
</div>
<h4 class="vt">每个请求都要过三道门</h4>
<div class="gates">
  <div class="gt g-in"><b>MCP 客户端</b>Authorization: Bearer xxx<span>Token 从配置读</span></div>
  <div class="gt g-chk"><b>鉴权过滤器</b>Token 无效 → 401<span>工具名不存在 → 错误码</span></div>
  <div class="gt g-safe"><b>知识库</b>只查当前用户的数据<span>topK 有上限</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>AI 工具的统一接口</td><td>MCP</td><td>浏览器扩展 API</td></tr>
  <tr><td>远程函数调用格式</td><td>JSON-RPC 2.0</td><td>-</td></tr>
  <tr><td>工具说明书</td><td>description + JSON Schema</td><td>组件 props 类型</td></tr>
  <tr><td>暴露成工具</td><td>@Tool</td><td>-</td></tr>
  <tr><td>调试工具</td><td>MCP Inspector</td><td>Postman</td></tr></table>`,

  140: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">本周所有工具都长在 <b>AQS</b> 这棵树上，复盘时<b>从底往上</b>串起来讲</div></div>
<div class="meta"><div class="emo">🏗</div><div class="txt">像盖楼：CAS 和 volatile 是<b>地基</b>，AQS 是<b>承重墙</b>，锁、同步工具、并发容器是上面的<b>房间</b>。面试官会从任意一间房一路问到地基。</div></div>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#ff6b6b"><b>第 138 天</b>阻塞队列</div><div class="fl-r">put / take 阻塞，有界队列，Executors 的坑<em>高频：为什么禁用 Executors</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>第 137 天</b>ConcurrentHashMap</div><div class="fl-r">CAS 空桶、synchronized 锁桶头、协作扩容<em>高频：JDK 7 和 8 的区别</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>第 136 天</b>同步三件套</div><div class="fl-r">Latch 等别人、Semaphore 限并发、Barrier 互相等<em>高频：三者区别和场景</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>第 135 天</b>ReentrantLock</div><div class="fl-r">tryLock、可中断、公平、Condition<em>高频：和 synchronized 的区别</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>第 134 天</b>AQS</div><div class="fl-r">state + FIFO 队列 + 模板方法<em>高频：讲讲 AQS</em></div></div>
  <div class="base"></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 背孤立的知识点</b>被追问第二层就断</div>
  <div class="box right"><b>✅ 沿着追问链讲</b>synchronized → ReentrantLock → AQS → 队列 → 线程池</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td></tr>
  <tr><td>沿着一个问题往深挖</td><td>追问链</td></tr>
  <tr><td>同步器的骨架</td><td>AQS</td></tr></table>`,

  141: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">新任务按<b>核心线程 → 队列 → 加临时工 → 拒绝</b>的顺序处理，<b>队列满了才加人</b></div></div>
<div class="meta"><div class="emo">🍜</div><div class="txt">像面馆：先让<b>正式厨师</b>做（核心线程），忙不过来让客人<b>排队</b>（队列），队排满了才叫<b>临时工</b>（非核心线程），还不够就挂"今日已满"（拒绝）。</div></div>
<h4 class="vt">execute(任务) 的 4 步</h4>
<div class="steps">
  <div class="st"><b>1</b><span>线程数 &lt; core → 新建核心线程执行</span></div>
  <div class="st"><b>2</b><span>否则 workQueue.offer → 排队</span></div>
  <div class="st"><b>3</b><span>队列满了且线程数 &lt; max → 新建非核心线程执行</span></div>
  <div class="st ok"><b>4</b><span>都满了 → 交给拒绝策略 handler</span></div>
</div>
<h4 class="vt">核心 1、最大 2、队列 1，依次提交 5 个任务</h4>
<div class="arr"><span class="al">核心</span><i>1</i></div>
<div class="arr"><span class="al">队列</span><i>2</i></div>
<div class="arr"><span class="al">临时</span><i>3</i></div>
<div class="arr"><span class="al">拒绝</span><i class="z">4</i><i class="z">5</i></div>
<div class="traps">
  <div class="trap"><code>AbortPolicy</code><b>抛异常</b><span>默认，调用方自己兜底</span></div>
  <div class="trap ok"><code>CallerRunsPolicy</code><b>自己做</b><span>不丢任务，顺便让上游变慢</span></div>
  <div class="trap"><code>DiscardOldestPolicy</code><b>挤掉最老的</b><span>例子里 2、4 被挤掉</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>正式厨师</td><td>核心线程 corePoolSize</td><td>常驻 Web Worker</td></tr>
  <tr><td>临时工</td><td>非核心线程</td><td>-</td></tr>
  <tr><td>临时工闲多久辞退</td><td>keepAliveTime</td><td>空闲超时</td></tr>
  <tr><td>排队区</td><td>workQueue</td><td>请求队列</td></tr>
  <tr><td>挂"已满"牌子</td><td>拒绝策略 handler</td><td>429 Too Many Requests</td></tr></table>`,

  142: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">线程数先<b>用公式估</b>，再<b>压测 + 监控</b>调；线上的池子要<b>有名字、有界、有监控、能热调</b></div></div>
<div class="meta"><div class="emo">🚦</div><div class="txt">像<b>收费站开几个口</b>：车主要是现金找零（计算），开口数约等于收费员数；车主大多在掏卡等待（IO），一个收费员可以同时照看好几个口。</div></div>
<h4 class="vt">8 核机器，不同任务的线程数（估算）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">CPU 密集</span><i style="width:11%;--c:#6c8cff"></i><em>N + 1 = 9</em></div>
  <div class="cup"><span class="cup-n">IO 密集</span><i style="width:100%;--c:#3ecf8e"></i><em>N × (1 + 90/10) = 80</em></div>
  <div class="cup"><span class="cup-n">按吞吐</span><i style="width:25%;--c:#f5b94a"></i><em>200 QPS × 0.1 秒 = 20</em></div>
</div>
<h4 class="vt">一个能上线的线程池要带齐这些</h4>
<div class="rec">
  <code>new MonitoredPool(core, max, queue, factory)</code>
  <div class="chips"><span>线程名 ingest-1</span><span>活跃线程数</span><span>队列长度</span><span>历史最大线程数</span><span>成功 / 失败计数</span><span>拒绝次数</span><span class="lock">🔧 setCorePoolSize 热调</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 所有业务共用一个池</b>导出报表一慢，下单、通知全排队</div>
  <div class="box right"><b>✅ 按业务隔离</b>入库、通知、导出各一个池，互不拖累</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>算得多 / 等得多</td><td>CPU 密集 / IO 密集</td><td>Worker 计算 / fetch 等待</td></tr>
  <tr><td>同时在忙的数量</td><td>利特尔法则</td><td>-</td></tr>
  <tr><td>执行前后的钩子</td><td>beforeExecute / afterExecute</td><td>请求拦截器</td></tr>
  <tr><td>各管各的池子</td><td>舱壁隔离 Bulkhead</td><td>-</td></tr>
  <tr><td>把 traceId 带过去</td><td>TaskDecorator / TTL</td><td>-</td></tr></table>`,

  143: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">CompletableFuture 就是 <b>Java 版 Promise</b>，记住三件事：<b>传线程池</b>、<b>异常取 getCause</b>、<b>超时不取消原任务</b></div></div>
<div class="meta"><div class="emo">🍱</div><div class="txt">像点外卖拼单：<b>同时</b>下单三家店（并行），哪家超时就换成便利店饭团（降级），三份<b>都到齐</b>再开吃（allOf），耗时看最慢那家。</div></div>
<h4 class="vt">详情页聚合接口：三路并行</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">👤</div><b>查用户</b><span>supplyAsync</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">📦</div><b>查订单</b><span>exceptionally 兜底</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⭐</div><b>查推荐</b><span>completeOnTimeout</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🧩</div><b>等齐合并</b><span>allOf + join</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🟨 Promise</h4><div class="sr">.then(x =&gt; y)</div><div class="sr">.then(x =&gt; fetch())</div><div class="sr">Promise.all</div><div class="sr">.catch</div><div class="sr">await</div></div>
  <div class="side b"><h4>☕ CompletableFuture</h4><div class="sr">thenApply</div><div class="sr">thenCompose</div><div class="sr">allOf / thenCombine</div><div class="sr">exceptionally / handle</div><div class="sr">join()</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>异步发起一个任务</td><td>supplyAsync</td><td>async 函数</td></tr>
  <tr><td>拍平嵌套的异步</td><td>thenCompose</td><td>then 里 return Promise</td></tr>
  <tr><td>两个结果合一个</td><td>thenCombine</td><td>Promise.all 取两个</td></tr>
  <tr><td>出错给默认值</td><td>exceptionally</td><td>.catch</td></tr>
  <tr><td>到点给默认值</td><td>completeOnTimeout</td><td>Promise.race 加 setTimeout</td></tr></table>`,

  144: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">虚拟线程<b>一阻塞就让位</b>：用同步写法，拿到异步吞吐，适合 <b>IO 多</b>的场景</div></div>
<div class="meta"><div class="emo">🛋</div><div class="txt">像餐厅<b>服务员和客人</b>：客人（虚拟线程）看菜单发呆时，服务员（载体线程）不站着陪，先去招呼别桌；客人举手了再回来。几个服务员就能照顾几百桌。</div></div>
<div class="nest"><div class="nb n1"><div class="nl"><b>操作系统线程</b>真正被 CPU 调度<i>数量 ≈ 核数</i></div>
  <div class="nb n2"><div class="nl"><b>载体线程 Carrier</b>ForkJoinPool，并行度 = 核数<i>≈ 服务员</i></div>
    <div class="nb n3"><div class="nl"><b>虚拟线程</b>阻塞时栈存到堆上，卸下让位<i>≈ 客人，可以有一百万个</i></div></div></div></div></div>
<div class="traps">
  <div class="trap"><code>synchronized 里阻塞</code><b>pinning</b><span>Java 21 卸不下来，改用 ReentrantLock</span></div>
  <div class="trap"><code>newFixedThreadPool 装虚拟线程</code><b>多此一举</b><span>不要池化，限流用 Semaphore</span></div>
  <div class="trap ok"><code>每个请求调 3 个接口</code><b>适合</b><span>大部分时间在等 IO</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>轻量的线程</td><td>虚拟线程 Virtual Thread</td><td>async 函数（但不用写 await）</td></tr>
  <tr><td>真正干活的服务员</td><td>载体线程 Carrier</td><td>事件循环线程</td></tr>
  <tr><td>让位 / 回来</td><td>卸载 unmount / 挂载 mount</td><td>await 挂起 / 恢复</td></tr>
  <tr><td>被钉住走不开</td><td>pinning</td><td>同步阻塞了事件循环</td></tr>
  <tr><td>一键开启</td><td>spring.threads.virtual.enabled</td><td>-</td></tr></table>`,

  145: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">死锁是<b>各拿一把、互等对方</b>；<b>固定加锁顺序</b>或 <b>tryLock 超时</b>就能避免</div></div>
<div class="meta"><div class="emo">🚗</div><div class="txt">像<b>窄路会车</b>：两辆车各占一半路，都等对方先倒车，谁也不动。规定"单号先过"（固定顺序），或者"等 10 秒就倒车"（超时放弃），路就通了。</div></div>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">T1</span></div><div class="ma">拿着 A，等</div>
    <div class="mo heap"><span class="zl">锁 B 被 T2 持有</span><span class="obj">BLOCKED</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">T2</span></div><div class="ma">拿着 B，等</div>
    <div class="mo heap"><span class="zl">锁 A 被 T1 持有</span><span class="obj">BLOCKED</span></div></div>
</div>
<h4 class="vt">线上排查死锁 4 步</h4>
<div class="steps">
  <div class="st"><b>1</b><span>jps -l 找到进程 pid</span></div>
  <div class="st"><b>2</b><span>jstack pid 导出线程快照（或 Arthas thread -b）</span></div>
  <div class="st"><b>3</b><span>搜 Found one Java-level deadlock，看谁等谁、卡在哪一行</span></div>
  <div class="st ok"><b>✓</b><span>改代码：统一加锁顺序，或改成 tryLock 超时 + 告警</span></div>
</div>
<div class="pair"><div class="box wrong"><b>CPU 低 + 接口卡住</b>大量 BLOCKED → 锁竞争或死锁</div>
  <div class="box right"><b>CPU 100%</b>top -Hp → 转十六进制 → jstack 按 nid 查</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>各拿一把互相等</td><td>死锁 deadlock</td><td>两个 Promise 互相 await</td></tr>
  <tr><td>一直让来让去</td><td>活锁 livelock</td><td>-</td></tr>
  <tr><td>一直轮不到</td><td>饥饿 starvation</td><td>-</td></tr>
  <tr><td>线程快照</td><td>jstack / Thread.print</td><td>Performance 面板调用栈</td></tr>
  <tr><td>线上诊断工具</td><td>Arthas</td><td>Chrome DevTools</td></tr></table>`,

  146: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：上传<b>立刻返回任务号</b>，后台线程池慢慢做，前端<b>轮询进度</b>，失败能<b>重试</b></div></div>
<div class="meta"><div class="emo">🧺</div><div class="txt">像<b>干洗店</b>：衣服交给你一张<b>取衣单</b>（taskId）就可以走了，店里按顺序洗；你随时打电话问进度；洗坏了能返工的返工，不能返工的告诉你原因。</div></div>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>前端</b>上传页</div><div class="fl-r">拿到 taskId 后每 2 秒轮询，显示进度条<em>成功 / 失败后停止轮询，卸载时清定时器</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>上传接口</b>Controller</div><div class="fl-r">存文件 → 插 QUEUED 任务 → 提交线程池 → 立即返回<em>被拒绝时返回 503"系统繁忙"</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>ingestExecutor</b>线程池</div><div class="fl-r">核心 8、最大 16、队列 200，线程名 ingest-<em>参数依据写进注释</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>入库任务</b>解析 + 向量化</div><div class="fl-r">Semaphore 限制 Embedding 并发，可重试错误指数退避<em>重试前清理旧切片，保证幂等</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#ff6b6b"><b>任务表</b>ingest_task</div><div class="fl-r">status、attempts、progress、error_msg<em>重启不丢</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">任务状态怎么流转</h4>
<div class="arr"><span class="al">正常</span><i>排队</i><i>处理</i><i>成功</i></div>
<div class="arr"><span class="al">重试</span><i>处理</i><i class="z">429</i><i>重试</i><i>成功</i></div>
<div class="arr"><span class="al">失败</span><i>处理</i><i class="z">加密</i><i class="z">失败</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>取衣单</td><td>taskId</td><td>上传返回的 id</td></tr>
  <tr><td>隔一会儿问一次</td><td>轮询 polling</td><td>setInterval + fetch</td></tr>
  <tr><td>越等越久再试</td><td>指数退避</td><td>重试库的 backoff</td></tr>
  <tr><td>做几遍结果都一样</td><td>幂等</td><td>PUT 请求</td></tr>
  <tr><td>店满了不接</td><td>拒绝策略</td><td>503</td></tr></table>`,

  147: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">并发三周收尾：把<b>八股</b>和 <b>M21 项目</b>拧成一个故事，面试官问哪层都接得住</div></div>
<div class="meta"><div class="emo">🧵</div><div class="txt">像<b>串珠子</b>：每个知识点是一颗珠子，"它解决了上一层的什么问题"是那根线。只有珠子没有线，一追问就散。</div></div>
<div class="wk">
  <div class="wd" style="--c:#6c8cff"><b>第 141～145 天 · 课程日</b>线程池、调优监控、CompletableFuture、虚拟线程、死锁<i>每天一个确定输出的并发实验</i></div>
  <div class="wd" style="--c:#3ecf8e"><b>第 146 天 · 项目日</b>M21 文档入库异步化<i>线程池 + 任务表 + 轮询 + 重试</i></div>
  <div class="wd" style="--c:#f5b94a"><b>第 147 天 · 复盘日</b>闭卷 + 项目深挖 + 八股<i>今天</i></div>
</div>
<h4 class="vt">三周并发一条线</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">👁</div><b>可见性</b><span>JMM / volatile</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔒</div><b>互斥</b><span>synchronized / CAS</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🧱</div><b>骨架</b><span>AQS</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🏊</div><b>复用</b><span>线程池</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🪶</div><b>轻量</b><span>虚拟线程</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>把知识讲进项目里</td><td>项目深挖</td></tr>
  <tr><td>标准问答</td><td>八股</td></tr>
  <tr><td>反直觉的点</td><td>队列满了才扩线程、submit 吞异常</td></tr></table>`,
});
