# Day 285 · 计数系统：点赞、评论、浏览量

> 第 41 周 · 系统设计（上） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-01（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计点赞、评论数、浏览量的计数系统，讲清去重、热点 key 分片、写合并和最终一致

**为什么值得学**：计数无处不在，面试常问"热门帖子每秒十万点赞怎么扛""Redis 和数据库计数不一致怎么办"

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
- `node study-days/day.js 285`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 285 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 285 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 285 天：计数系统：点赞、评论、浏览量」，阶段目标：能设计点赞、评论数、浏览量的计数系统，讲清去重、热点 key 分片、写合并和最终一致。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 点赞计数怎么保证一人一次？
2. 热点计数 key 怎么处理？
3. 浏览量为什么可以本地聚合？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 行锁 | MySQL 改某一行时锁住这一行，别人要改同一行得排队 |
| HMGET | 一次读取一个 Redis Hash 里的多个字段，少走几次网络 |
| pipeline | 把多条 Redis 命令打包一次发出去，像前端把多个请求合并成 batch |
| listpack | Redis 小 Hash 的紧凑存储格式，字段少时比普通哈希表省内存 |
| Lua 脚本（Redis） | 把几条命令写成一段脚本交给 Redis 一次执行，中间不会插进别的命令 |

**结论**：计数不用 `COUNT(*)` 现查，而是**单独存一份计数**放 Redis。点赞要精确，先**去重**再计数；浏览量允许误差，**本地聚合后批量写**；热点帖子把一个 key **拆成多个分片**，读时合并。

**① 需求澄清**：功能：点赞 / 取消点赞（一人一次）、评论数、浏览量；帖子列表一次展示 20 条帖子的三种计数；"我是否点过赞"。非功能：点赞数要准；浏览量晚几秒、差一点没关系；列表页读延迟要低。

**② 容量估算**：列表页峰值 5 万 QPS，每页 20 条帖子、每条 3 个计数 → 每秒约 300 万次计数读，必须用 Redis 批量读（HMGET / pipeline），不能逐个查。点赞写平均 1 万 QPS，但一条爆款帖子可能单 key 每秒 10 万次写，Redis 单线程单 key 会成为热点。

**③ 核心架构**：

- **写路径**：点赞 API → Redis 去重（SADD 或按帖子的用户集合）→ 成功才 INCR 计数 → 发 MQ → 消费者批量写 MySQL（点赞记录 + 计数表）。
- **读路径**：Redis Hash 一次取 like / comment / view 三个字段；未命中查 MySQL 计数表回填。
- **对账**：定时任务对热门帖子用点赞记录表重新统计，修正 Redis 和计数表的偏差。

**④ 数据模型**：

```
like_record(user_id, post_id, status, updated_at)
  UNIQUE (user_id, post_id)        -- 一人一次；"我的点赞列表"按 user_id 查
post_counter(post_id PRIMARY KEY, like_cnt, comment_cnt, view_cnt)
Redis：cnt:{post_id} -> Hash {like, comment, view}
```

为什么计数要单独一张表：在帖子表上做 `UPDATE post SET like_cnt = like_cnt + 1`，热门帖子会产生行锁竞争，还会让帖子表的缓存频繁失效。

**⑤ 关键流程**：

| 场景 | 做法 |
| --- | --- |
| 点赞去重 | 先写"谁点过"，写入成功（之前没点过）才 +1；取消同理 −1。示例代码 48000 次请求里有 7000 次重复，最终精确是 41000 |
| 热点 key | 把 `like:{post}` 拆成 8 个分片 key，按 userId 取模写入，读时 8 个相加。示例中 8 个分片各 5125 |
| 写合并 | 浏览量在本机内存累加，每 1000 次或每秒刷一次，示例 1 万次浏览只写 10 次 |
| 读热点 | 爆款帖子的计数在本地缓存几秒，列表页展示"10 万+"即可，不追求实时 |

**⑥ 扩展与瓶颈**：

- Redis 宕机：计数可以从 MySQL 计数表恢复，最多丢最后一批未落库的增量；点赞关系以 MySQL 为准。
- 内存：亿级帖子计数用 Hash 存，小 Hash 会用紧凑编码（listpack），比一个计数一个 key 省很多内存。
- "我是否点过赞"：列表页一次判断 20 条，对用户最近的点赞集合做批量判断；超大用户量可以只缓存近期活跃数据。
- **SADD 和 INCR 不是原子的**：这是两条命令，SADD 成功后进程挂了，就会"记了人、没加数"。解决：用 Lua 脚本把"SADD 返回 1 才 INCR"合成一步原子执行；剩下的偏差由对账兜底，以点赞记录表（或集合大小 SCARD）为准覆盖计数。
- 本地聚合的代价：机器宕机会丢失未刷出的增量，所以只用于浏览量这类允许误差的计数。

**和前端的对比**：写合并就像前端的节流 / 批量上报埋点：先攒在内存里，到时间或数量阈值再一次发出去。

**⑦ 面试追问**：先写 Redis 还是先写 MySQL？（点赞这种高频写先写 Redis 再异步落库，换来高吞吐，接受短暂不一致，靠对账修正；钱相关的计数必须以数据库为准。）分片数怎么定？（按热点 key 的峰值写 QPS 除以单 key 能承受的 QPS，再留余量；大部分帖子不分片，只有探测到热点才拆。）

**面试这样答：**"计数我不用 COUNT 现查，而是单独维护计数。点赞要求精确：先在 Redis 里记录谁点过，写入成功才加一，再通过 MQ 批量落库到点赞记录表和计数表，定时对账修正偏差。读的时候用 Redis Hash 一次取三种计数，列表页批量读。热门帖子单 key 写压力大，就把计数拆成多个分片 key，按用户取模写，读时合并。浏览量允许误差，在本机内存聚合后每秒批量写一次。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `CounterShard.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 285        # 打开这一天
node study-days/day.js 285 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java CounterShard.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLongArray;
```

#### 第 2 段 · 原文件第 5～10 行

```java
// 计数系统：热点 key 拆成 N 个分片分散写压力，读时合并；点赞用"去重集合 + 计数"两步，保证一人只算一次
public class CounterShard {
    static final int SHARDS = 8;
    // 模拟 Redis 里的 like:count:{postId}:0 ~ like:count:{postId}:7 八个 key
    static final AtomicLongArray shards = new AtomicLongArray(SHARDS);
    static final long[] hits = new long[SHARDS];
```

#### 第 3 段 · 原文件第 12～15 行

```java
    static void incr(long userId) {
        int idx = (int) (userId % SHARDS);   // 按用户 ID 选分片，同一个热点帖的写压力被摊到 8 个 key
        shards.incrementAndGet(idx);
    }
```

#### 第 4 段 · 原文件第 17～21 行

```java
    static long total() {                     // 读时把所有分片加起来（可再缓存几秒）
        long sum = 0;
        for (int i = 0; i < SHARDS; i++) sum += shards.get(i);
        return sum;
    }
```

#### 第 5 段 · 原文件第 23～29 行

```java
    // 点赞去重：生产上是 Redis SADD like:users:{postId} uid，返回 1 才计数
    static final Set<Long> likedUsers = ConcurrentHashMap.newKeySet();
    static boolean like(long userId) {
        if (!likedUsers.add(userId)) return false;   // 已点过，直接忽略
        incr(userId);
        return true;
    }
```

#### 第 6 段 · 原文件第 31～46 行

```java
    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Future<Integer>> fs = new ArrayList<>();
        for (int t = 0; t < 8; t++) {
            final int base = t * 5000;
            fs.add(pool.submit(() -> {
                int ok = 0;
                // 每个线程模拟 6000 次点赞请求，其中 1000 次与下一个线程的用户重叠（重复点赞）
                for (int u = base; u < base + 6000; u++) if (like(u)) ok++;
                return ok;
            }));
        }
        int success = 0;
        for (Future<Integer> f : fs) success += f.get();   // 等所有线程结束，只打印最终结果
        pool.shutdown();
        System.out.println("请求 48000 次，成功点赞 " + success + " 次，总数 " + total());
```

#### 第 7 段 · 原文件第 47～48 行

```java
        for (int i = 0; i < SHARDS; i++) hits[i] = shards.get(i);
        System.out.println("各分片：" + Arrays.toString(hits));
```

#### 第 8 段 · 原文件第 50～58 行

```java
        // 浏览量这类可以不精确的计数：先在本机内存累加，每 N 次合并写一次存储（写合并）
        long pending = 0, flushes = 0, stored = 0;
        for (int i = 0; i < 10_000; i++) {
            pending++;
            if (pending == 1000) { stored += pending; pending = 0; flushes++; }
        }
        System.out.println("浏览 10000 次，只写存储 " + flushes + " 次，存储值 " + stored);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
请求 48000 次，成功点赞 41000 次，总数 41000
各分片：[5125, 5125, 5125, 5125, 5125, 5125, 5125, 5125]
浏览 10000 次，只写存储 10 次，存储值 10000
```

## 自测题（先作答，再点开答案）

### 1. 先作答

为什么不在帖子表上直接 UPDATE like_cnt = like_cnt + 1？

- A. 会导致计数为负
- B. 没有区别
- C. MySQL 不支持这种写法
- D. 热门帖子行锁竞争严重，还会让帖子缓存频繁失效

<details><summary>答案与解析</summary>

**正确答案：D**。计数和帖子内容的读写频率差别很大，应该分开存。

</details>

### 2. 先作答

示例代码中 8 个线程共发起 48000 次点赞请求，为什么最终总数是 41000？

- A. 有 7000 次是同一用户重复点赞，被去重集合挡掉
- B. 分片合并时算错了
- C. 线程池没跑完
- D. 线程不安全，丢了计数

<details><summary>答案与解析</summary>

**正确答案：A**。每个线程的最后 1000 个用户和下一个线程重叠，去重后共 41000 个不同用户。

</details>

### 3. 先作答

下面哪个计数最适合"本地内存聚合，定期批量写"？

- A. 账户余额
- B. 订单库存
- C. 文章浏览量
- D. 点赞关系

<details><summary>答案与解析</summary>

**正确答案：C**。本地聚合在宕机时会丢少量增量，只适合允许误差的计数。

</details>

### 4. 先作答

一条帖子的点赞 key 每秒 10 万次写，Redis 这个 key 所在节点 CPU 打满。最直接的办法？

- A. 改用 String 存
- B. 换成 MySQL
- C. 把 key 拆成多个分片 key，写时按用户取模，读时合并
- D. 把过期时间调短

<details><summary>答案与解析</summary>

**正确答案：C**。热点 key 分片把单节点压力分散到多个 key（可落在不同节点）。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 点赞计数怎么保证一人一次？</summary>

先记录点赞关系（Redis 集合 / 唯一索引），写入成功才加一；取消同理减一，定时对账。

</details>

<details><summary>2. 热点计数 key 怎么处理？</summary>

拆成 N 个分片 key，写按用户取模分散，读时合并求和，可再加几秒本地缓存。

</details>

<details><summary>3. 浏览量为什么可以本地聚合？</summary>

允许少量误差，内存累加后批量写，写次数降几个数量级，宕机最多丢一小批。

</details>

## 动手任务

在 `CounterShard.java` 里实现"取消点赞"：`unlike(userId)` 只有之前点过才减一（分片要减在同一个分片上）。并发跑 4 个线程，每个线程给 0～999 号用户先点赞再取消一半，最后打印总数并解释为什么是这个数。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练计数系统的设计题。请你扮演面试官问我："抖音一个爆款视频每秒十万点赞，点赞数和我是否点过赞怎么设计？"每次只问一个问题，依次追问去重、热点 key、Redis 宕机、缓存和数据库不一致。我答完你指出问题再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 285 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day284](../Day284/README.md) ｜ [总目录](../INDEX.md) ｜ [Day286 →](../Day286/README.md)
