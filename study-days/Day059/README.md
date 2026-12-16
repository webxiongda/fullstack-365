# Day 059 · Redis 五大数据结构与 C 端场景

> 第 9 周 · 鉴权、安全与 Redis ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-17（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 Redis 五大数据结构各自的典型场景、底层编码，以及过期 key 是怎么被删掉的

**为什么值得学**："Redis 为什么快""ZSet 底层是什么""过期删除和内存淘汰"是后端一面必问；选错结构会直接造成大 key 和慢查询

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
- `node study-days/day.js 59`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 59 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 59 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 59 天：Redis 五大数据结构与 C 端场景」，阶段目标：说清 Redis 五大数据结构各自的典型场景、底层编码，以及过期 key 是怎么被删掉的。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Redis 五大结构和典型场景？
2. Redis 为什么快？
3. 过期 key 怎么删？内存满了怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| SDS | Redis 自己的字符串结构，记着长度、能扩容，像带长度的 Buffer |
| listpack | 数据少时用的紧凑连续内存，省空间，像把对象压成一行 |
| quicklist | 多个 listpack 串成的链表，List 的底层结构 |
| intset | 元素全是整数时用的有序整数数组，像 Int32Array |
| 跳表 | 多层有序链表，上层跳着走快速定位，查找约 O(log n) |
| epoll | Linux 的 IO 多路复用，一个线程盯上万连接，像事件循环 |
| UNLINK | 异步删 key：主线程只摘掉引用，后台线程再慢慢释放内存 |
| Caffeine | Java 进程内的本地缓存库，像前端内存里的 Map 缓存 |

**结论**：Redis 是一个**放在内存里的、带数据结构的 Map**。value 不只是字符串，还可以是 Hash、List、Set、ZSet，每种结构配一套原子命令，这才是它比"内存 KV"好用的地方。

| 结构 | 常用命令 | 典型场景 | 底层编码（7.x） | 前端类比 |
| --- | --- | --- | --- | --- |
| **String** | SET / GET / INCR / SETEX | 缓存 JSON、验证码、计数器、分布式锁 | SDS 动态字符串，数字用 int 编码 | localStorage 的一个 key |
| **Hash** | HSET / HGET / HINCRBY | 用户信息、购物车（字段可单独改） | 小时 listpack，大时 hashtable | 一个普通对象 |
| **List** | LPUSH / RPOP / LRANGE | 简单队列、最新 N 条消息 | quicklist（多个 listpack 串成链表） | 数组 push / shift |
| **Set** | SADD / SISMEMBER / SINTER | 去重、标签、共同关注、抽奖 | 全是整数且少时 intset，否则 hashtable | new Set() |
| **ZSet** | ZADD / ZINCRBY / ZREVRANGE | 排行榜、延时队列（score 放时间戳） | 小时 listpack，大时 **跳表 + 哈希表** | 按 score 排好序的数组 |

**为什么 ZSet 用跳表不用红黑树**：范围查询（取前 10 名）跳表直接沿底层链表往后走；实现简单，插入只改局部指针；按分数查平均 O(log n)。哈希表负责按成员 O(1) 查分数。

**Redis 为什么快**

- 数据全在内存，一次操作是微秒级；数据结构专门优化过（小数据用紧凑的 listpack 省内存）。
- **命令执行是单线程**：没有锁竞争和线程切换，每条命令天然原子。和 Node 的事件循环一个思路。
- **IO 多路复用**（epoll）：一个线程同时盯着上万个连接。6.0 起网络读写可以开多线程，但执行命令还是单线程。

**过期 key 怎么删**：**惰性删除**（访问时发现过期就删，代码里的 get 就是这么做的）+ **定期删除**（每秒若干次随机抽一批带过期时间的 key 检查）。两者都漏掉的 key 靠**内存淘汰策略**兜底：`maxmemory-policy` 常用 `allkeys-lru`（纯缓存）或 `volatile-lru`（只淘汰设了过期的）。默认 `noeviction` 内存满了直接写报错。

**三个生产坑**

- **大 key**：一个 Hash 塞百万字段、一个 String 存 10MB。读写和删除都会卡住单线程，用 `UNLINK` 异步删，业务上拆分。
- **热 key**：秒杀商品一个 key 扛全部流量，打满单个节点。用本地缓存（Caffeine）分担，或者 key 加后缀拆成多份。
- **不要在线上用 KEYS ***：O(n) 遍历会阻塞所有请求，用 `SCAN` 游标分批。

key 命名约定：`业务:对象:id`，例如 `user:1`、`rank:week`，冒号分层方便在可视化工具里按目录看。

**补充两个命令**：`SCAN 0 MATCH user:* COUNT 100` 里，`0` 是起始游标，`MATCH` 按模式过滤 key，`COUNT` 是每批大约扫多少个；每次返回下一个游标，游标回到 0 表示扫完。`FLUSHALL` 是清空整个 Redis 的所有数据，线上应该禁用。

**代码里的 Java 写法**：`computeIfAbsent(k, fn)` = 没有这个 key 就用 fn 创建并放进去，再返回；`` 是泛型方法（见第 11 天）；`Deque` 是双端队列，两头都能进出，像数组的 push / shift；`retainAll` 只保留两个集合都有的元素，也就是求交集。

**面试这样答：**Redis 常用五种结构：String 做缓存和计数器，Hash 存对象，List 做简单队列，Set 去重和求交集，ZSet 做排行榜，ZSet 底层是跳表加哈希表。它快是因为纯内存、命令单线程执行没有锁竞争、用 IO 多路复用处理大量连接。过期 key 用惰性删除加定期删除，内存满了按 maxmemory-policy 淘汰，缓存场景一般配 allkeys-lru。线上要避免大 key、热 key 和 KEYS 命令。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniRedis.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 59        # 打开这一天
node study-days/day.js 59 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniRedis.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～7 行

```java
// 用 JDK 集合模拟 Redis 五大结构 + 过期时间（用逻辑时钟代替真实时间，保证输出确定）
public class MiniRedis {
    static long now = 0;                                    // 逻辑时钟（毫秒）
    static Map<String, Object> db = new HashMap<>();
    static Map<String, Long> expireAt = new HashMap<>();
```

#### 第 3 段 · 原文件第 9～22 行

```java
    // 惰性删除：读之前先检查是否过期，和 Redis 的思路一样
    static Object get(String key) {
        Long t = expireAt.get(key);
        if (t != null && now >= t) { db.remove(key); expireAt.remove(key); return null; }
        return db.get(key);
    }
    static void setEx(String key, String val, long ttlMs) { db.put(key, val); expireAt.put(key, now + ttlMs); }
    static long incr(String key) {                          // String 当计数器：阅读量、限流次数
        long v = Long.parseLong((String) Objects.requireNonNullElse(get(key), "0")) + 1;
        db.put(key, String.valueOf(v));
        return v;
    }
    @SuppressWarnings("unchecked")
    static <T> T of(String key, T init) { return (T) db.computeIfAbsent(key, k -> init); }
```

#### 第 4 段 · 原文件第 24～30 行

```java
    public static void main(String[] args) {
        // 1. String：验证码 60 秒过期 + 计数器
        setEx("sms:138", "4821", 60_000);
        now = 59_999; System.out.println("59.999s 取验证码 " + get("sms:138"));
        now = 60_000; System.out.println("60.000s 取验证码 " + get("sms:138"));
        incr("pv:article:1"); incr("pv:article:1");
        System.out.println("阅读量 " + incr("pv:article:1"));
```

#### 第 5 段 · 原文件第 32～36 行

```java
        // 2. Hash：对象的字段可以单独改，不用整体序列化
        Map<String, String> user = of("user:1", new HashMap<>());
        user.put("name", "Bear"); user.put("vip", "0");
        user.put("vip", "1");                               // 相当于 HSET user:1 vip 1
        System.out.println("Hash " + new TreeMap<>(user));
```

#### 第 6 段 · 原文件第 38～41 行

```java
        // 3. List：LPUSH + RPOP 当简单队列（先进先出）
        Deque<String> q = of("queue:mail", new ArrayDeque<>());
        q.addFirst("邮件A"); q.addFirst("邮件B"); q.addFirst("邮件C");
        System.out.println("List 出队 " + q.pollLast() + " 剩余 " + q.size());
```

#### 第 7 段 · 原文件第 43～47 行

```java
        // 4. Set：去重 + 求交集（共同关注）
        Set<String> a = of("follow:bear", new TreeSet<>(List.of("java", "ai", "react")));
        Set<String> b = of("follow:panda", new TreeSet<>(List.of("ai", "go", "react")));
        Set<String> both = new TreeSet<>(a); both.retainAll(b);   // SINTER
        System.out.println("Set 共同关注 " + both);
```

#### 第 8 段 · 原文件第 49～59 行

```java
        // 5. ZSet：按分数排序的排行榜（Redis 底层是跳表 + 哈希表）
        Map<String, Double> score = of("rank:week", new HashMap<>());
        score.merge("Bear", 90.0, Double::sum);
        score.merge("Panda", 95.0, Double::sum);
        score.merge("Fox", 80.0, Double::sum);
        score.merge("Bear", 10.0, Double::sum);             // ZINCRBY rank:week 10 Bear
        List<Map.Entry<String, Double>> top = new ArrayList<>(score.entrySet());
        top.sort(Map.Entry.<String, Double>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()));
        System.out.println("ZSet Top2 " + top.subList(0, 2));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
59.999s 取验证码 4821
60.000s 取验证码 null
阅读量 3
Hash {name=Bear, vip=1}
List 出队 邮件A 剩余 2
Set 共同关注 [ai, react]
ZSet Top2 [Bear=100.0, Panda=95.0]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

做"本周积分排行榜，取前 10 名"，用哪种结构？

- A. List
- B. Hash
- C. ZSet
- D. Set

<details><summary>答案与解析</summary>

**正确答案：C**。ZSet 按 score 自动排序，ZINCRBY 加分、ZREVRANGE 0 9 取前 10。

</details>

### 2. 看代码，猜输出

```python
SET code 4821 EX 60
60 秒后没人访问这个 key，它会立刻从内存消失吗？
```

- A. 会，到点立刻删除
- B. 不一定，要等惰性删除或定期删除扫到它

<details><summary>答案与解析</summary>

**正确答案：B**。Redis 不会给每个 key 配定时器，靠访问时检查和后台抽样清理，所以过期 key 可能多活一会儿，但读不到。

</details>

### 3. 先作答

线上排查"有哪些 user: 开头的 key"，该用？

- A. KEYS user:*
- B. SCAN 0 MATCH user:* COUNT 100
- C. FLUSHALL

<details><summary>答案与解析</summary>

**正确答案：B**。KEYS 是 O(n) 全量遍历，会阻塞单线程；SCAN 用游标分批返回。

</details>

### 4. 先作答

Redis 6.0 引入多线程后，命令执行还是原子的吗？

- A. 不是，要自己加锁
- B. 是，多线程只处理网络读写，命令执行仍是单线程

<details><summary>答案与解析</summary>

**正确答案：B**。IO 线程负责读请求、写响应，真正执行命令的还是主线程。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Redis 五大结构和典型场景？</summary>

String 缓存 / 计数，Hash 对象，List 队列，Set 去重 / 交集，ZSet 排行榜。

</details>

<details><summary>2. Redis 为什么快？</summary>

纯内存、命令单线程无锁竞争、IO 多路复用、紧凑高效的数据结构。

</details>

<details><summary>3. 过期 key 怎么删？内存满了怎么办？</summary>

惰性删除 + 定期抽样删除；满了按 maxmemory-policy 淘汰，缓存常用 allkeys-lru。

</details>

## 动手任务

用 Docker 起一个 Redis（`docker run -d -p 6379:6379 redis:7`），在 `redis-cli` 里把今天代码的 5 个场景用真命令敲一遍：`SETEX` + `TTL` 看倒计时、`INCR`、`HSET`/`HGETALL`、`LPUSH`/`RPOP`、`SINTER`、`ZINCRBY`/`ZREVRANGE rank:week 0 1 WITHSCORES`。再用 `OBJECT ENCODING` 看看 ZSet 在 3 个成员时是什么编码。把命令和结果贴进 `day78.md`。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Redis 五大数据结构。请你给我 4 个业务场景（例如"用户签到""附近的人""文章点赞去重""延时取消订单"），一次一个，让我说选什么结构、用哪些命令、key 怎么设计。我答完你再点评，不要先给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 59 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day058](../Day058/README.md) ｜ [总目录](../INDEX.md) ｜ [Day060 →](../Day060/README.md)
