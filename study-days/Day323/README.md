# Day 323 · 场景题：高并发设计

> 第 47 周 · 面试冲刺（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-08（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用"先问量级 → 画链路 → 逐层削峰 → 一致性兜底"的框架答秒杀等高并发场景题，并能讲清防超卖和一人一单

**为什么值得学**：高并发场景题是大厂二面的固定环节，考的不是背方案，而是能不能把每一层为什么这么做、出问题怎么兜底讲清楚

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 高并发场景题的答题框架？
2. 秒杀怎么防超卖和一人一单？
3. Redis 扣了库存但下单失败怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| synchronized | 给方法加锁，同一时刻只让一个线程进，模拟 Redis 单线程执行 Lua |
| ThreadPoolExecutor | 线程池本体，显式写核心数、队列、拒绝策略（见第 317 天） |
| CountDownLatch | 倒数计数器，减到 0 才放行，像 Promise.all 等全部完成 |
| 死信 | 重试多次仍失败的消息，单独存放等人工处理（见第 304 天） |

**先说结论**：高并发设计就是**一层层把流量挡在数据库之前**，每一层都要说清"挡掉多少、挡不住怎么办"。

**答题框架（5 步）**：① 先问量级（多少人抢、多少库存、峰值 QPS 多少）→ ② 画请求链路 → ③ 逐层说削峰手段 → ④ 说一致性怎么兜底 → ⑤ 说监控和降级。上来就说"用 Redis + MQ"会被打断。

**连环追问链**（起点："设计一个秒杀系统"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | 整体怎么设计？ | 前端：按钮置灰防连点、答题或验证码打散峰值；静态页走 CDN；网关按用户和接口限流；Redis 预扣库存；MQ 异步下单；数据库只承接成功的那几千单 |
| 2 | 怎么防超卖？ | Redis 里"判断库存 + 扣减"用 Lua 脚本原子执行；数据库兜底用 `UPDATE ... SET stock = stock - 1 WHERE id = ? AND stock > 0`，影响行数为 0 就是卖完了 |
| 3 | 怎么保证一人一单？ | Lua 里先查 Redis Set 是否买过，和扣库存放在同一个脚本里；数据库建 (用户 ID, 活动 ID) 唯一索引做最后一道防线 |
| 4 | Redis 扣了库存，下单失败怎么办？ | MQ 消费失败重试，超过次数进死信并回补 Redis 库存；发消息用事务消息或本地消息表保证不丢；每晚 Redis 和数据库对账 |
| 5 | 热点和极端情况？ | 库存 key 是热点：拆成多个分段 key 分散到不同节点；售罄后在本地内存打标记，后续请求不再访问 Redis；Redis 挂了直接降级成"活动太火爆"，绝不放流量打数据库 |

**Redis Lua 脚本参考**（今天的代码用 synchronized 方法模拟它：Redis 单线程执行整段脚本，相当于整段加锁，顺序同样是"先查是否买过 → 再查库存 → 扣减成功后才记入已购"，售罄的用户不会被记成已购）：

```
-- KEYS[1] 库存 key，KEYS[2] 已购用户 Set，ARGV[1] 用户 ID
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then return 2 end  -- 重复购买
local stock = tonumber(redis.call('GET', KEYS[1]))
if stock == nil or stock <= 0 then return 1 end                     -- 售罄
redis.call('DECR', KEYS[1])
redis.call('SADD', KEYS[2], ARGV[1])
return 0                                                             -- 成功，发 MQ
```

**为什么"查库存"和"扣库存"必须原子**：库存剩 1，请求 A 执行 GET 得到 1，还没来得及 DECR；这时请求 B 也 GET，同样得到 1。两个都认为有货，各自 DECR，库存变成 -1，超卖。两步之间这段空档就是并发窗口，放进同一个 Lua 脚本后，Redis 执行完 A 的整段才处理 B。

**代码里的线程池**：按第 317 天的规范用 `new ThreadPoolExecutor` 显式写核心线程数、有界队列和拒绝策略，不用 `Executors.newFixedThreadPool`（它的队列无界，任务堆积会撑爆内存）。

**其他高频高并发题**：点赞 / 计数（Redis 计数 + 定时批量落库）、热点新闻 Feed（推拉结合、大 V 用拉模式）、短链生成（发号器 + Base62）、排行榜（ZSet）。框架都一样：先问量级，再逐层削峰。

前端类比：按钮置灰、防抖就是第一层削峰，你天天在做，答题时可以从这里讲起，显得很自然。

**面试这样答：**"我先确认量级，假设 100 万人抢 1000 件。设计上一层层削峰：前端置灰和验证码打散请求，网关按用户限流，Redis 用 Lua 原子地判断一人一单并预扣库存，成功的只发 MQ 消息，消费者异步写库，数据库用 stock > 0 条件更新和唯一索引兜底。下单失败会回补库存，每晚对账。Redis 不可用时直接降级，不让流量打到数据库。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `SeckillSim.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 323        # 打开这一天
node study-days/day.js 323 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java SeckillSim.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.concurrent.*;
```

#### 第 2 段 · 原文件第 4～9 行

```java
// 秒杀场景模拟：一人一单去重 → 预扣库存（模拟 Redis Lua）→ 队列异步落库（模拟 MQ）
public class SeckillSim {
    static int stock = 10;                                                // Redis 里的库存
    static final Set<Integer> bought = new HashSet<>();                   // Redis Set：已抢到的用户
    static final BlockingQueue<Integer> mq = new LinkedBlockingQueue<>(); // MQ：下单消息
    static int dup = 0, soldOut = 0, ok = 0;
```

#### 第 3 段 · 原文件第 11～20 行

```java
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
```

#### 第 4 段 · 原文件第 22～37 行

```java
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
```

#### 第 5 段 · 原文件第 39～49 行

```java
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
```

### 参考输出（你的程序最后应该打印出这些）

```text
请求总数：200
抢购成功：10，重复请求被挡：10，已售罄：180
剩余库存：0（不会出现负数）
MQ 里的订单消息：10 条，用户不重复：true
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
UPDATE goods SET stock = stock - 1 WHERE id = 1 AND stock > 0;
库存已经是 0 时执行，结果是？
```

- A. 库存变成 -1
- B. 影响 0 行，库存不变
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。条件不满足就不更新，应用层根据影响行数判断是否售罄，这是数据库层防超卖的兜底。

</details>

### 2. 先作答

SeckillSim 中 100 个用户各请求 2 次、库存 10，扣减成功才记入已购。"重复请求被挡"是多少？

- A. 10
- B. 90
- C. 100

<details><summary>答案与解析</summary>

**正确答案：A**。只有抢到的 10 个用户会被记入已购，他们的另一次请求被挡，共 10 次；没抢到的 90 人没被记入已购，两次请求都返回售罄，共 180 次。

</details>

### 3. 先作答

为什么"判断库存"和"扣减库存"要放在一个 Lua 脚本里？

- A. 写起来更短
- B. 两步分开会有并发窗口，多个请求同时看到库存为 1，导致超卖
- C. Lua 比 Java 快

<details><summary>答案与解析</summary>

**正确答案：B**。Redis 单线程执行一个 Lua 脚本，中间不会插入其他命令，保证"先查后改"是原子的。

</details>

### 4. 先作答

秒杀时 Redis 集群挂了，最合理的处理是？

- A. 所有请求改走数据库扣库存
- B. 降级返回"活动太火爆"，保护数据库
- C. 无限重试 Redis

<details><summary>答案与解析</summary>

**正确答案：B**。数据库扛不住秒杀流量，放过去会让整个系统一起挂。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 高并发场景题的答题框架？</summary>

先问量级 → 画链路 → 逐层削峰（前端、CDN、网关限流、Redis、MQ）→ 一致性兜底 → 监控降级。

</details>

<details><summary>2. 秒杀怎么防超卖和一人一单？</summary>

Redis Lua 原子地判断已购 + 扣库存；数据库用 stock &gt; 0 条件更新和 (用户, 活动) 唯一索引兜底。

</details>

<details><summary>3. Redis 扣了库存但下单失败怎么办？</summary>

MQ 重试，超限进死信并回补 Redis 库存；事务消息或本地消息表防丢；定时对账。

</details>

## 动手任务

① 运行 `SeckillSim.java`，把库存改成 0、把每人请求次数改成 3，先预测三个计数再运行核对。② 在 `interview/scenario-seckill.md` 里画出你的秒杀链路图（ASCII 或 Mermaid），每一层标注"挡掉多少流量、挡不住怎么办"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是阿里的系统设计面试官。请出题"设计一个 100 万人抢 1000 件商品的秒杀系统"，先看我会不会主动问量级。然后按：整体链路 → 防超卖 → 一人一单 → 扣库存后下单失败 → 热点 key 和 Redis 故障，连环追问 5 层。一次一个问题，不给答案；我漏掉兜底方案时，追问"如果这一步失败了呢"。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 323 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day322](../Day322/README.md) ｜ [总目录](../INDEX.md) ｜ [Day324 →](../Day324/README.md)
