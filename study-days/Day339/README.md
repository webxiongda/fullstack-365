# Day 339 · 薄弱点补强（三）

> 第 49 周 · 投递与面试（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-24（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：补强 Redis 缓存一致性：说清 Cache Aside 为什么“先更新库再删缓存”、剩下的三个脏数据场景，以及延迟双删、读主库、binlog 重试删除三种修复

**为什么值得学**：“缓存和数据库怎么保证一致”几乎是后端面试必问，追问会一直深入到并发时序和主从延迟。答“先删缓存再更新库”会被当场追问到卡住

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
- `node study-days/day.js 339`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 339 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 339 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 339 天：薄弱点补强（三）」，阶段目标：补强 Redis 缓存一致性：说清 Cache Aside 为什么“先更新库再删缓存”、剩下的三个脏数据场景，以及延迟双删、读主库、binlog 重试删除三种修复。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Cache Aside 写操作为什么先更新库再删缓存？
2. 先更新库再删缓存还会有哪些不一致？怎么修？
3. 为什么删缓存而不是更新缓存？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| TTL | 缓存的过期时间，到点自动删除（见第 118 天） |
| 回源 | 缓存没命中时回到数据库（源头）去查，像 CDN 回源站 |
| 读写分离 | 写走主库、读走从库，从库靠 binlog 复制主库，会有几毫秒到几秒延迟 |
| Canal | 伪装成 MySQL 从库订阅 binlog，把每条数据变更推出来（见第 61 天） |
| 布隆过滤器 | 见第 118 天 |
| 逻辑过期 | 见第 60 天 |
| 死信 | 见第 304 天 |

先说结论：**缓存和数据库做不到强一致**，Cache Aside 的目标是“不一致的窗口尽量小，并且最终一定一致”。真要强一致的数据（余额、库存扣减），不要依赖缓存。

**Cache Aside 标准流程**

- 读：先读缓存，未命中就读库，再写回缓存（带 TTL）。
- 写：**先更新数据库，再删除缓存**。

**为什么是删缓存，不是更新缓存**：两个写请求并发时，更新缓存的顺序可能和更新库的顺序相反，缓存留下旧值；而且很多缓存值要计算，写多读少时更新缓存是浪费。删掉后让下一次读自己回源。

**为什么先更新库再删，而不是先删再更新库**：先删缓存的话，删完到更新库之间（通常几毫秒到几十毫秒）任何一个读请求都会把旧值读回缓存。先更新库的话，要出问题需要一个很窄的时序（见下面场景 1），概率低得多。

**先更新库再删缓存，还剩三个场景会脏**（今天的代码按固定时序逐个演示）

| 场景 | 怎么发生 | 修复 |
| --- | --- | --- |
| 1. 读请求回写旧值 | R 缓存未命中读到旧值 → W 更新库并删缓存 → R 才把旧值写回 | 延迟双删：W 删完后隔一次读耗时（如 500ms）再删一次；TTL 兜底 |
| 2. 主从延迟 | W 改主库并删缓存，R 回源读从库，从库还没同步，旧值又进缓存 | 刚写过的 key 回源强制读主库；或订阅从库 binlog，同步完再删 |
| 3. 删缓存失败 | 库改了，Redis 抖动删除失败，缓存一直是旧值 | 订阅 binlog（Canal）→ MQ → 消费者删缓存，失败重试直到成功 |

**binlog 方案为什么好**：删除缓存的动作和业务代码解耦，不会因为业务代码漏写删除而出错；MQ 天然支持重试；从库 binlog 能保证“从库同步完才删”。代价是链路更长，要监控消费延迟。

```
// 业务代码只管写库
orderMapper.updatePrice(id, 80);
// Canal 监听 binlog → 发到 MQ 主题 cache-invalidate
// 消费者：
void onMessage(String key) { redis.delete(key); } // 抛异常就重试，超过次数进死信并告警
```

**顺带复习三个缓存问题**

| 问题 | 原因 | 解决 |
| --- | --- | --- |
| 穿透 | 查不存在的数据，每次都打到库 | 缓存空值（短 TTL）、布隆过滤器 |
| 击穿 | 一个热点 key 过期，大量请求同时回源 | 互斥锁只放一个回源、逻辑过期异步刷新 |
| 雪崩 | 大量 key 同时过期或 Redis 宕机 | TTL 加随机值、多级缓存、限流降级 |

前端类比：SWR / React Query 的“先展示缓存、后台重新请求”就是接受短暂不一致换速度；mutate 之后 invalidateQueries 就相当于“写完删缓存”。

**面试这样答：**“我用 Cache Aside：读的时候缓存没有就读库再回填，写的时候先更新库再删缓存。删而不是更新，是为了避免并发写导致缓存顺序错乱。剩下三种情况会脏：读请求回写旧值，用延迟双删解决；读写分离的主从延迟，刚写过的 key 回源读主库；删缓存失败，用 binlog 加 MQ 异步删除并重试。所有 key 都带 TTL 兜底。这套方案是最终一致，像余额这种要求强一致的数据我不放缓存，直接读库。”

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `CacheConsistency.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 339        # 打开这一天
node study-days/day.js 339 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java CacheConsistency.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～7 行

```java
// Redis 补强：Cache Aside 下"先更新库再删缓存"仍会脏一次；用固定时序（不靠真线程）把问题和修复都演示出来
public class CacheConsistency {
    static Map<String, Integer> db = new HashMap<>(), cache = new HashMap<>();
    static Map<String, Integer> replica = new HashMap<>();     // 从库，有同步延迟
    static List<String> log = new ArrayList<>();
```

#### 第 3 段 · 原文件第 9～10 行

```java
    static void reset() { db.clear(); cache.clear(); replica.clear(); log.clear(); db.put("price", 100); replica.put("price", 100); }
    static void step(String who, String what) { log.add(who + "：" + what); }
```

#### 第 4 段 · 原文件第 12～20 行

```java
    public static void main(String[] args) {
        // 场景 1：经典并发窗口。读请求 R 缓存未命中 → 读到旧值 100 → 写请求 W 改库 + 删缓存 → R 才把 100 写回缓存
        reset();
        int old = db.get("price");              step("R", "缓存未命中，读库得到 " + old);
        db.put("price", 80);                    step("W", "更新库为 80");
        cache.remove("price");                  step("W", "删除缓存（此时缓存本来就是空的）");
        cache.put("price", old);                step("R", "把旧值 " + old + " 写回缓存");
        log.forEach(s -> System.out.println("  " + s));
        System.out.println("场景1 结果：库 " + db.get("price") + "，缓存 " + cache.get("price") + " → 脏到 TTL 过期");
```

#### 第 5 段 · 原文件第 22～24 行

```java
        // 修复：延迟双删。W 删完缓存后，等"一次读请求的耗时"再删一次
        cache.remove("price");
        System.out.println("延迟双删后：缓存 " + cache.get("price") + "，下次读回源拿到 " + db.get("price"));
```

#### 第 6 段 · 原文件第 26～32 行

```java
        // 场景 2：读写分离。W 改主库并删缓存，R 去从库回源，从库还没同步
        reset();
        cache.put("price", 100);
        db.put("price", 80); cache.remove("price");              // 主库已是 80
        int fromReplica = replica.get("price");                  // 从库延迟，还是 100
        cache.put("price", fromReplica);
        System.out.println("场景2 结果：主库 80，缓存 " + cache.get("price") + " → 回源必须读主库，或等 binlog 同步后再删");
```

#### 第 7 段 · 原文件第 34～49 行

```java
        // 场景 3：删缓存失败。订阅 binlog，把删除放进带重试的队列，直到成功
        reset();
        cache.put("price", 100);
        db.put("price", 80);
        Deque<String> retryQueue = new ArrayDeque<>(List.of("price"));   // binlog 消费者投递的"删缓存"任务
        int attempt = 0; boolean redisUp = false;
        while (!retryQueue.isEmpty()) {
            attempt++;
            if (attempt == 3) redisUp = true;                            // 前两次 Redis 抖动
            String key = retryQueue.poll();
            if (redisUp) { cache.remove(key); System.out.println("场景3 第 " + attempt + " 次删除成功"); }
            else { retryQueue.offer(key); System.out.println("场景3 第 " + attempt + " 次删除失败，重新入队"); }
        }
        System.out.println("场景3 结果：缓存 " + cache.get("price") + "，最终一致");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
  R：缓存未命中，读库得到 100
  W：更新库为 80
  W：删除缓存（此时缓存本来就是空的）
  R：把旧值 100 写回缓存
场景1 结果：库 80，缓存 100 → 脏到 TTL 过期
延迟双删后：缓存 null，下次读回源拿到 80
场景2 结果：主库 80，缓存 100 → 回源必须读主库，或等 binlog 同步后再删
场景3 第 1 次删除失败，重新入队
场景3 第 2 次删除失败，重新入队
场景3 第 3 次删除成功
场景3 结果：缓存 null，最终一致
```

## 自测题（先作答，再点开答案）

### 1. 先作答

“先删缓存，再更新数据库”，最主要的问题是？

- A. 删除太慢
- B. 删完到更新库之间的读请求会把旧值写回缓存，窗口比先更新库大得多
- C. Redis 不支持删除

<details><summary>答案与解析</summary>

**正确答案：B**。这个窗口就是一次写库的耗时，读请求很容易落进去。

</details>

### 2. 先作答

写请求更新主库后删了缓存，但缓存里很快又出现旧值。系统是读写分离架构，最可能的原因？

- A. Redis 坏了
- B. 读请求回源读了还没同步的从库
- C. TTL 太长

<details><summary>答案与解析</summary>

**正确答案：B**。主从延迟场景。刚写过的 key 回源要读主库，或等从库 binlog 同步后再删。

</details>

### 3. 先作答

某热点商品详情 key 过期的瞬间，2 万个请求同时打到数据库。这叫？

- A. 缓存穿透
- B. 缓存击穿
- C. 缓存雪崩

<details><summary>答案与解析</summary>

**正确答案：B**。单个热点 key 过期是击穿；不存在的数据是穿透；大量 key 同时失效是雪崩。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Cache Aside 写操作为什么先更新库再删缓存？</summary>

先删缓存时，删除到写库之间的读会回填旧值，窗口大；先写库再删，出问题需要很窄的并发时序，概率低。

</details>

<details><summary>2. 先更新库再删缓存还会有哪些不一致？怎么修？</summary>

读请求回写旧值用延迟双删；主从延迟用回源读主库；删除失败用 binlog + MQ 重试删除；都带 TTL 兜底。

</details>

<details><summary>3. 为什么删缓存而不是更新缓存？</summary>

并发写时更新缓存的顺序可能和写库顺序相反留下旧值；写多读少时更新缓存是浪费。

</details>

## 动手任务

① 运行 `CacheConsistency.java`，给场景 1 加一个对照组“先删缓存再更新库”，按同样的固定时序写出来，看脏数据窗口差在哪。② 画出你项目里一个缓存 key 的完整读写路径，标出它属于三个场景里的哪几个、现在有没有处理。③ 如果真实面试被问到缓存一致性卡住了，到“求职”页记录追问链，每一层都加一张复习卡。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是腾讯的后端面试官。请从“缓存和数据库怎么保证一致”开始，逐层追问：为什么删不更新、为什么先写库、还有哪些场景会脏、主从延迟怎么办、删除失败怎么办、强一致怎么做。每次只问一个问题，我答完你判断对错并只提示方向，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 339 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day338](../Day338/README.md) ｜ [总目录](../INDEX.md) ｜ [Day340 →](../Day340/README.md)
