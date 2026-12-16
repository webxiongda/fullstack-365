# Day 274 · 秒杀系统设计

> 第 40 周 · 高并发实战（140 万用户） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-09-20（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能画出秒杀系统的分层漏斗，并用"Redis 原子预扣 + MQ 异步下单 + 数据库条件更新"讲清怎么防超卖

**为什么值得学**：秒杀是高并发场景题里出现频率最高的一道，几乎每家大厂后端 / 全栈二面都会问"库存怎么扣才不超卖"

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：java，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `java -version`，确认是 21.x（不是 8/11/17）
- 在仓库根目录运行命令，路径才对
- 这段代码只用 JDK 标准库，不用装依赖

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 274`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 274 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 274 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `错误: 找不到或无法加载主类` | 运行时写类名，不写 .class；public class 名必须和文件名一致 |
| `错误: 需要 class, interface 或 enum` | 检查大括号是否配对、行尾是否少了分号、引号是不是中文引号 |
| `NullPointerException` | 看堆栈第一行自己的文件，检查对象有没有 new / 是否为 null |
| `UnsupportedClassVersionError` | 编译和运行用的 JDK 版本不一致，统一用 JDK 21 |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 274 天：秒杀系统设计」，阶段目标：能画出秒杀系统的分层漏斗，并用"Redis 原子预扣 + MQ 异步下单 + 数据库条件更新"讲清怎么防超卖。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 秒杀怎么防超卖？
2. 秒杀系统的分层思路？
3. 什么是少卖，怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Lua 脚本 | Redis 内置的脚本语言，一段脚本整体执行、中途不被打断，所以是原子的 |
| SISMEMBER / SADD | Redis 集合命令：判断某人是否在集合里 / 把某人加进集合（一人一单） |
| DECR | Redis 命令：把数字原子地减 1，并返回减后的值 |
| CAS（compareAndSet） | 比较并交换：当前值等于预期才改，否则失败重试，像乐观锁 |
| CountDownLatch | 倒数计数器，减到 0 时放行等待的线程；见第 76 天 |
| 延迟消息 | 发出后到指定时间才能被消费的消息；见第 215 天 |

**结论**：秒杀的本质是**瞬时流量远大于库存**。设计思路只有一句话：**层层过滤，让绝大多数请求在到达数据库之前就失败**，真正碰数据库的请求数约等于库存数。

| 层 | 做什么 | 挡掉多少 |
| --- | --- | --- |
| 前端 | 按钮未开始置灰、点击后 loading 禁用、倒计时用**服务端时间**、答题或滑块验证码把 1 秒的尖峰拉成 10 秒 | 重复点击、脚本 |
| CDN / 静态化 | 商品详情页提前静态化放 CDN，秒杀接口地址开始前才下发（动态 URL） | 大部分读流量 |
| 网关 | 令牌桶限流、按用户 / IP 限频、黑名单 | 超过系统容量的部分 |
| Redis | **Lua 脚本原子预扣库存** + 一人一单校验；本地内存记"已售罄"标记，售罄后连 Redis 都不访问 | 库存之外的全部请求 |
| MQ | 抢到资格的请求发消息，订单服务按自己的速度消费（削峰填谷），前端轮询结果 | 把尖峰拉平 |
| 数据库 | `UPDATE stock SET n = n - 1 WHERE id = ? AND n > 0` 兜底；`(user_id, goods_id)` 唯一索引防重复下单 | 最后一道保险 |

**为什么"先查再扣"会超卖**：两个请求同时读到库存 1，都判断"有货"，都去扣，库存变成 -1。这叫 check-then-act 竞态。具体结果看扣减怎么写：写成 `UPDATE ... SET stock = stock - 1`（在当前值上减）两次都会执行，库存变 -1；写成 `setStock(s - 1)`（把读到的旧值减 1 写回）两次都写 0，库存显示 0 却卖了 2 件。两种都是超卖。解决办法是让"判断 + 扣减"变成**一个原子操作**：

- **悲观锁**：`SELECT ... FOR UPDATE`，请求排队，安全但慢，秒杀扛不住。
- **条件更新 / 乐观锁**：`WHERE n > 0` 或 `WHERE version = ?`，看影响行数是不是 1。数据库层兜底的标准写法。
- **Redis Lua**：Redis 单线程执行命令，一段 Lua 脚本整体原子，几万 QPS 没压力。秒杀的主力。

```
-- KEYS[1] 库存 key，KEYS[2] 已购用户集合，ARGV[1] 用户 ID
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then return 2 end  -- 重复
local stock = tonumber(redis.call('GET', KEYS[1]))
if stock <= 0 then return 0 end                                      -- 售罄
redis.call('DECR', KEYS[1])
redis.call('SADD', KEYS[2], ARGV[1])
return 1                                                             -- 抢到
```

**超卖解决了，还要防少卖**：Redis 扣成功但 MQ 发送失败或订单创建失败，要**回补 Redis 库存**；用户下单不付款，用**延迟消息**（如 15 分钟）关单并回补。热点库存单 key 扛不住时，可以把 100 件拆成 10 个 key 各 10 件（分段库存），请求按用户 ID 路由。

**示例代码**：1200 个请求（1000 个用户，200 人点了两次）抢 100 件，16 个线程并发。Redis 原子预扣后，抢到资格的永远是 100 个，数据库订单 100 条，剩余库存 0，加起来正好 100。

**和前端的对比**：按钮防抖、loading 禁用就是第一层漏斗，但它只是体验优化，脚本可以绕过；真正的保证在服务端。就像表单前端校验不能代替后端校验。

**面试这样答：**"秒杀的核心是层层削流，让落到数据库的请求接近库存数。前端做按钮控制和验证码削峰，详情页静态化放 CDN，网关按用户限流；库存放 Redis，用 Lua 脚本把'校验一人一单 + 判断库存 + 扣减'做成原子操作，售罄后在本地内存打标记直接返回；抢到资格的请求发 MQ 异步创建订单，数据库用 WHERE stock > 0 的条件更新和用户商品唯一索引兜底。另外要处理少卖：下单失败回补 Redis 库存，超时未支付用延迟消息关单回补。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Seckill.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 274        # 打开这一天
node study-days/day.js 274 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Seckill.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
```

#### 第 2 段 · 原文件第 5～15 行

```java
// 秒杀模拟：Redis 预扣库存（原子脚本）+ 一人一单 + 异步下单队列 + 数据库乐观扣减
public class Seckill {
    // 模拟 Redis：库存和已购用户集合，tryBuy 相当于一段 Lua 脚本，整体原子执行
    static int redisStock = 100;
    static final Set<Integer> bought = new HashSet<>();
    static synchronized int tryBuy(int userId) {
        if (bought.contains(userId)) return 2;   // 重复下单
        if (redisStock <= 0) return 0;           // 售罄
        redisStock--; bought.add(userId);
        return 1;                                // 抢到资格
    }
```

#### 第 3 段 · 原文件第 17～25 行

```java
    // 模拟数据库：UPDATE stock SET n = n - 1 WHERE id = ? AND n > 0
    static final AtomicInteger dbStock = new AtomicInteger(100);
    static boolean dbDeduct() {
        while (true) {
            int n = dbStock.get();
            if (n <= 0) return false;
            if (dbStock.compareAndSet(n, n - 1)) return true;
        }
    }
```

#### 第 4 段 · 原文件第 27～33 行

```java
    public static void main(String[] args) throws Exception {
        // 反例：先查再扣（check-then-act），两个请求同时读到库存 1，都扣成功 → 超卖
        int stock = 1;
        int readByA = stock, readByB = stock;     // A、B 同时读
        if (readByA > 0) stock = readByA - 1;     // A 扣
        if (readByB > 0) stock = stock - 1;       // B 也扣（SQL 没带 n > 0 条件）
        System.out.println("先查再扣：库存变成 " + stock + "（超卖）");
```

#### 第 5 段 · 原文件第 35～49 行

```java
        BlockingQueue<Integer> orderQueue = new LinkedBlockingQueue<>(); // 模拟 MQ
        AtomicInteger ok = new AtomicInteger(), fail = new AtomicInteger();
        int requests = 1200;                      // 1000 个用户，其中 200 人点了两次
        ExecutorService pool = Executors.newFixedThreadPool(16);
        CountDownLatch done = new CountDownLatch(requests);
        for (int i = 0; i < requests; i++) {
            int userId = i % 1000;
            pool.submit(() -> {
                if (tryBuy(userId) == 1) { ok.incrementAndGet(); orderQueue.add(userId); }
                else fail.incrementAndGet();
                done.countDown();
            });
        }
        done.await();
        pool.shutdown();
```

#### 第 6 段 · 原文件第 51～54 行

```java
        // 消费者：异步创建订单，数据库层再兜底一次
        Set<Integer> orders = new HashSet<>();
        Integer uid;
        while ((uid = orderQueue.poll()) != null) if (dbDeduct()) orders.add(uid);
```

#### 第 7 段 · 原文件第 56～64 行

```java
        System.out.println("总请求：" + requests);
        System.out.println("抢到资格：" + ok.get());
        System.out.println("失败（售罄或重复）：" + fail.get());
        System.out.println("Redis 剩余库存：" + redisStock);
        System.out.println("数据库订单数：" + orders.size());
        System.out.println("数据库剩余库存：" + dbStock.get());
        System.out.println("没有超卖：" + (orders.size() + dbStock.get() == 100));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
先查再扣：库存变成 -1（超卖）
总请求：1200
抢到资格：100
失败（售罄或重复）：1100
Redis 剩余库存：0
数据库订单数：100
数据库剩余库存：0
没有超卖：true
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
两个请求同时执行：
int s = getStock();   // 都读到 1
if (s > 0) setStock(s - 1);
最终库存和卖出件数？
```

- A. 库存 0，卖出 1 件
- B. 库存 0，卖出 2 件（超卖）
- C. 库存 -1，卖出 1 件

<details><summary>答案与解析</summary>

**正确答案：B**。两个请求都判断有货，都执行 setStock(0)，库存显示 0 却卖了 2 件。这是 check-then-act 竞态，判断和扣减必须合成一个原子操作。

</details>

### 2. 看代码，猜输出

```python
UPDATE goods SET stock = stock - 1 WHERE id = 1 AND stock > 0;
库存已经是 0 时执行，结果？
```

- A. 库存变成 -1
- B. 影响行数 0，代码据此判断"售罄"
- C. 抛出数据库异常

<details><summary>答案与解析</summary>

**正确答案：B**。条件不满足就不更新，影响行数为 0。业务代码看影响行数判断成功与否，这是数据库层防超卖的标准写法。

</details>

### 3. 先作答

Redis 预扣库存成功后，发 MQ 失败了，应该怎么办？

- A. 不用管，反正没超卖
- B. 回补 Redis 库存，否则会少卖
- C. 直接在 Redis 里把库存设为 0

<details><summary>答案与解析</summary>

**正确答案：B**。扣了 Redis 却没生成订单，这件商品就永远卖不出去（少卖）。失败要回补，超时未支付也要关单回补。

</details>

### 4. 先作答

为什么秒杀库存扣减更推荐 Redis Lua，而不是 MySQL 的 SELECT ... FOR UPDATE？

- A. Lua 更安全
- B. FOR UPDATE 让请求在行锁上排队，单行热点扛不住高 QPS；Lua 在内存里原子执行，吞吐高得多
- C. 两者性能一样

<details><summary>答案与解析</summary>

**正确答案：B**。单行行锁是串行的，每个事务还要走磁盘日志；Redis 单线程内存操作，一段脚本整体原子，适合扛尖峰，数据库只做兜底。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 秒杀怎么防超卖？</summary>

Redis Lua 原子执行"一人一单校验 + 判断库存 + 扣减"；数据库用 WHERE stock &gt; 0 条件更新和 (user_id, goods_id) 唯一索引兜底。

</details>

<details><summary>2. 秒杀系统的分层思路？</summary>

前端按钮控制和验证码削峰 → CDN 静态化 → 网关限流 → Redis 预扣库存 → MQ 异步下单 → 数据库兜底，让落库请求约等于库存数。

</details>

<details><summary>3. 什么是少卖，怎么处理？</summary>

Redis 扣了但订单没生成或没支付，库存回不来。下单失败回补 Redis，未支付用延迟消息关单回补。

</details>

## 动手任务

在示例代码基础上改造：① 把 `tryBuy` 拆成"先查库存、再扣减"两个不加锁的方法，多跑几次，记录是否出现超卖或数量对不上 ② 再改回原子版本 ③ 加一个 `soldOut` 的 `volatile boolean` 本地售罄标记，售罄后不再调用 `tryBuy`，统计调用次数少了多少。交付：代码 + 3 行观察记录。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备"设计一个秒杀系统"这道面试题。请你扮演面试官，先让我讲整体方案，然后一次只问一个追问（比如超卖、少卖、热点 key、MQ 消息丢失、前端轮询结果），根据我的回答点评漏洞并给提示，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 274 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day273](../Day273/README.md) ｜ [总目录](../INDEX.md) ｜ [Day275 →](../Day275/README.md)
