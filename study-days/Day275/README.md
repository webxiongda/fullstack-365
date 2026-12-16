# Day 275 · 多级缓存架构

> 第 40 周 · 高并发实战（140 万用户） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-09-21（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计"本地缓存 + Redis + 数据库"三级缓存，说清每一级的命中路径和数据一致性方案

**为什么值得学**：热点数据只靠 Redis 会遇到单分片瓶颈和网络开销；多级缓存和它的一致性问题是缓存类面试题的进阶追问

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
- `node study-days/day.js 275`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 275 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 275 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 275 天：多级缓存架构」，阶段目标：能设计"本地缓存 + Redis + 数据库"三级缓存，说清每一级的命中路径和数据一致性方案。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 为什么有 Redis 还要加本地缓存？
2. 多级缓存怎么保证一致性？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Cache Aside | 最常用的缓存模式：读先查缓存没有再查库回填；写先改库再删缓存 |
| binlog | MySQL 记录所有改动的日志；见第 207 天 |
| Canal | 阿里开源工具，伪装成从库订阅 binlog，数据一变就通知你删缓存 |
| 序列化 | 把对象转成字节或字符串才能存进 Redis，像 JSON.stringify |
| 分片 | 数据按 key 分散到多台 Redis，热点 key 会压垮其中一台 |
| OOM | OutOfMemoryError，堆内存用完，程序直接报错崩溃 |
| Full GC | 对整个堆做垃圾回收，耗时长，期间程序暂停 |

**结论**：多级缓存就是**离用户越近越快，但越难保持一致**。读路径从近到远逐级找，找到后回填上一级；写路径要把每一级的旧数据清掉。

| 级别 | 典型实现 | 耗时量级 | 特点 |
| --- | --- | --- | --- |
| 浏览器 / CDN | HTTP 缓存、CDN 边缘节点 | 0～几十 ms | 只适合静态或公共数据 |
| Nginx 本地 | OpenResty lua_shared_dict | 微秒级 | 京东、淘宝详情页常用 |
| **L1 进程内** | Caffeine、Guava Cache | 纳秒～微秒 | 每台实例各一份，不共享，容量受 JVM 堆限制 |
| **L2 分布式** | Redis | 0.2～1 ms（一次网络往返） | 所有实例共享，容量大 |
| 数据源 | MySQL | 几～几十 ms | 最终真相 |

**为什么有了 Redis 还要本地缓存**：① 热点 key（比如大促爆款）全打在 Redis 同一个分片上，单分片约十万 QPS 就到顶了；② 每次都走网络，序列化反序列化也有成本。本地缓存把最热的那一小撮数据放在 JVM 里，Redis 的压力降一个数量级。

**一致性是难点**，每个实例的 L1 互相看不见：

- **写操作**：先更新数据库，再删除 Redis（Cache Aside），然后通过 **Redis Pub/Sub 或 MQ 广播**，让所有实例删除本地缓存。更可靠的做法是用 Canal 订阅 binlog，统一由它删缓存。
- **兜底**：L1 设**短 TTL**（几秒到几十秒），广播丢了最多脏这么久；L2 的 TTL 可以长一些，并加随机值防雪崩。
- **容量**：L1 一定设 `maximumSize`，否则会把堆撑爆（缓存越积越多，先是频繁 Full GC，最后 OOM）；只放热点，不放全量。
- **适用场景**：读多写少、能容忍秒级不一致的数据（商品详情、配置、字典）。库存、余额这类强一致数据不要放 L1。

```
// Caffeine 本地缓存：容量上限 + 写入后 30 秒过期 + 统计命中率
Cache<String, Product> l1 = Caffeine.newBuilder()
    .maximumSize(10_000)
    .expireAfterWrite(Duration.ofSeconds(30))
    .recordStats()
    .build();

Product get(String id) {
    return l1.get(id, k -> {                       // L1 没有才执行
        Product p = redis.get("product:" + k);       // 查 L2
        if (p == null) {
            p = productMapper.selectById(k);         // 查 DB
            redis.set("product:" + k, p, Duration.ofMinutes(10 + rand(5)));
        }
        return p;
    });
}

// 收到广播后删除本实例的 L1
@RedisListener(topic = "cache:evict")  // 伪代码：实际用 RedisMessageListenerContainer
void onEvict(String key) { l1.invalidate(key); }
```

**示例代码**用逻辑时钟模拟：L1 容量 2（LRU），p1 被挤出 L1 后从 L2 拿回来；更新 p2 后三级都清掉，下一次读到新值；时间到 20 后 Redis 过期，重新查库。示例只有一个实例，`update` 里直接删本实例的 L1 来代替"广播"；真实多实例部署时要发 Pub/Sub 消息，每个实例订阅后各自删自己的 L1（见上面的参考代码）。7 次请求只读了 5 次库，是因为样本太少，真实热点数据的 L1 命中率通常在 90% 以上。

**和前端的对比**：L1 像 React Query / SWR 在内存里的缓存，L2 像 Service Worker 或 HTTP 缓存，数据库就是源站。React Query 的 staleTime 对应 L1 的短 TTL，invalidateQueries 对应广播失效。

**面试这样答：**"我们做了两级缓存：Caffeine 本地缓存放热点数据，Redis 放全量缓存，读的时候 L1 → L2 → DB 逐级查找并回填。本地缓存解决热点 key 打爆 Redis 单分片和网络开销的问题。一致性上，写操作先更新数据库再删 Redis，同时通过 Pub/Sub 广播所有实例删除本地缓存；L1 设 30 秒短 TTL 兜底，容量设上限防止 OOM。只有读多写少、能容忍秒级不一致的数据才进 L1，库存这类强一致数据不进。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MultiLevelCache.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 275        # 打开这一天
node study-days/day.js 275 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MultiLevelCache.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～14 行

```java
// 多级缓存：L1 本地缓存（LRU，容量 2）→ L2 Redis（带 TTL）→ 数据库
// 用逻辑时钟 now 代替真实时间，保证输出确定
public class MultiLevelCache {
    static int now = 0;
    static int dbReads = 0;
    static final Map<String, String> db = new HashMap<>(Map.of("p1", "iPhone", "p2", "MacBook", "p3", "AirPods"));
    // LinkedHashMap 第三个参数 true = 按访问顺序排序，超过容量淘汰最久没用的
    static final Map<String, String> l1 = new LinkedHashMap<>(16, 0.75f, true) {
        protected boolean removeEldestEntry(Map.Entry<String, String> e) { return size() > 2; }
    };
    record Entry(String value, int expireAt) {}
    static final Map<String, Entry> l2 = new HashMap<>();
```

#### 第 3 段 · 原文件第 16～26 行

```java
    static String get(String key) {
        String v = l1.get(key);
        if (v != null) return v + " ← L1 本地";
        Entry e = l2.get(key);
        if (e != null && e.expireAt() > now) { l1.put(key, e.value()); return e.value() + " ← L2 Redis（回填 L1）"; }
        dbReads++;
        v = db.get(key);
        l2.put(key, new Entry(v, now + 10));     // Redis TTL = 10 个时间单位
        l1.put(key, v);
        return v + " ← DB（回填 L2、L1）";
    }
```

#### 第 4 段 · 原文件第 28～34 行

```java
    // 更新：先写库，再删 Redis，再广播让所有实例删本地缓存（模拟 Redis Pub/Sub）
    static void update(String key, String value) {
        db.put(key, value);
        l2.remove(key);
        l1.remove(key);
        System.out.println("[更新] " + key + " → " + value + "，已删 L2 并广播删除 L1");
    }
```

#### 第 5 段 · 原文件第 36～46 行

```java
    public static void main(String[] args) {
        String[] reqs = {"p1", "p1", "p2", "p3", "p1"};
        for (String k : reqs) { now++; System.out.println("t=" + now + " get " + k + " = " + get(k)); }
        update("p2", "MacBook Pro");
        now++; System.out.println("t=" + now + " get p2 = " + get("p2"));
        now = 20;  // 时间流逝，Redis 里的数据过期，L1 也被清空（模拟本地缓存过期）
        l1.clear();
        System.out.println("t=" + now + " get p3 = " + get("p3"));
        System.out.println("数据库共被读 " + dbReads + " 次，总请求 7 次");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
t=1 get p1 = iPhone ← DB（回填 L2、L1）
t=2 get p1 = iPhone ← L1 本地
t=3 get p2 = MacBook ← DB（回填 L2、L1）
t=4 get p3 = AirPods ← DB（回填 L2、L1）
t=5 get p1 = iPhone ← L2 Redis（回填 L1）
[更新] p2 → MacBook Pro，已删 L2 并广播删除 L1
t=6 get p2 = MacBook Pro ← DB（回填 L2、L1）
t=20 get p3 = AirPods ← DB（回填 L2、L1）
数据库共被读 5 次，总请求 7 次
```

## 自测题（先作答，再点开答案）

### 1. 先作答

L1 容量 2（LRU），依次访问 p1、p2、p3、p1。最后一次 p1 从哪里拿到？

- A. L1 本地缓存
- B. L2 Redis（p1 已被挤出 L1）
- C. 数据库

<details><summary>答案与解析</summary>

**正确答案：B**。访问 p3 时 L1 已满，淘汰最久没用的 p1。p1 还在 Redis 里，所以从 L2 拿到并回填 L1。

</details>

### 2. 先作答

服务部署了 4 台实例，都有本地缓存。更新商品后只删了 Redis，会怎样？

- A. 所有实例马上读到新值
- B. 其他实例的本地缓存还是旧值，直到 TTL 过期
- C. Redis 会自动通知各实例

<details><summary>答案与解析</summary>

**正确答案：B**。本地缓存是进程内的，Redis 不知道它的存在。要靠 Pub/Sub / MQ 广播删除，并用短 TTL 兜底。

</details>

### 3. 先作答

下面哪种数据最不适合放进本地缓存？

- A. 商品详情
- B. 城市字典
- C. 账户余额

<details><summary>答案与解析</summary>

**正确答案：C**。余额要求强一致，多实例的本地副本无法实时同步，读到旧余额会出资损。

</details>

### 4. 先作答

本地缓存不设 maximumSize，最可能出什么问题？

- A. 命中率变低
- B. 缓存越积越多，最终 OOM 或频繁 Full GC
- C. 读到脏数据

<details><summary>答案与解析</summary>

**正确答案：B**。本地缓存占用的是 JVM 堆，没有上限就会无限增长。一定要设容量上限和过期时间。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么有 Redis 还要加本地缓存？</summary>

热点 key 会打爆 Redis 单分片，且每次都有网络和序列化开销；本地缓存放最热的数据，纳秒级访问，Redis 压力下降一个数量级。

</details>

<details><summary>2. 多级缓存怎么保证一致性？</summary>

先更新 DB 再删 Redis，再用 Pub/Sub / MQ（或 Canal 订阅 binlog）广播删除各实例本地缓存；本地缓存设短 TTL 兜底。

</details>

## 动手任务

改造示例代码：① 把 L1 容量改成 3，预测并验证 7 次请求的数据库读取次数 ② 增加 `l1Hits / l2Hits` 两个计数器，最后打印各级命中率 ③ 模拟"广播丢失"：update 时不删 L1，观察读到的值，写一句话说明为什么要有短 TTL 兜底。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学多级缓存（Caffeine + Redis）。请你出 3 个场景题让我判断数据会不会不一致、脏多久、怎么修复，例如"广播消息丢了""先删缓存后更新数据库""Redis 主从切换"。一次一题，我答完你再点评，不要先给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 275 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day274](../Day274/README.md) ｜ [总目录](../INDEX.md) ｜ [Day276 →](../Day276/README.md)
