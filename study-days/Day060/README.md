# Day 060 · 缓存穿透、击穿、雪崩

> 第 9 周 · 鉴权、安全与 Redis ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-18（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：分清缓存穿透、击穿、雪崩，能写出空值缓存、布隆过滤器、互斥锁重建、随机过期这四种解法

**为什么值得学**：这是 Redis 面试出现频率最高的一组题，回答时要能讲清"现象 → 原因 → 解法 → 各自代价"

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
- `node study-days/day.js 60`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 60 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 60 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 60 天：缓存穿透、击穿、雪崩」，阶段目标：分清缓存穿透、击穿、雪崩，能写出空值缓存、布隆过滤器、互斥锁重建、随机过期这四种解法。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 穿透、击穿、雪崩的区别？
2. 布隆过滤器的特点？
3. 击穿的两种解法和代价？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| synchronized | Java 关键字，同一时刻只让一个线程进入这段代码 |
| CountDownLatch | 倒数计数器，减到 0 时等待的线程一起放行 |
| SET NX 锁 | key 不存在才写入成功，谁写成功谁拿到锁，见第 82 天 |
| Redisson | Redis 的 Java 客户端，封装了分布式锁、布隆过滤器等 |
| 哨兵 / Cluster | 哨兵：主节点挂了自动选新主；Cluster：数据分片存到多台 |
| 熔断降级 | 下游错误太多就暂停调用，直接返回兜底结果 |
| 逻辑过期 | 过期了先返回旧值，另起线程后台重建缓存，像 SWR |
| 哈希函数 | 把任意输入算成固定范围的数字，同样输入永远同样结果 |

**结论**：三个问题的共同点是**大量请求绕过缓存，直接打到数据库**。区别在于"绕过"的原因不同。

|  | 现象 | 原因 | 主要解法 |
| --- | --- | --- | --- |
| **穿透** | 查的数据**根本不存在** | 缓存和库里都没有，每次都查库；常见于恶意刷 id=-1 | 空值缓存、布隆过滤器、参数校验 |
| **击穿** | **一个热点 key** 过期 | 过期瞬间成千上万请求同时未命中，一起去重建 | 互斥锁、逻辑过期、热点永不过期 |
| **雪崩** | **大批 key** 同时失效或 Redis 挂了 | 同一时间批量写入且 TTL 相同，或缓存节点宕机 | 随机 TTL、高可用集群、多级缓存、限流降级 |

**1. 穿透的解法**

- **空值缓存**：库里没有也缓存一个占位值，TTL 设短（如 60 秒）。代价是攻击者换着 id 刷时会存大量垃圾 key。
- **布隆过滤器**：一个位数组 + k 个哈希函数。添加时把 k 个位置置 1；查询时只要有一位是 0 就**一定不存在**，全是 1 则**可能存在**（有误判）。100 万元素、1% 误判率只要约 1.2MB。缺点是不支持删除，数据变化后要定期重建。Redisson 提供 `RBloomFilter`。
- 最前面先做**参数校验**：id <= 0 直接拒绝，成本最低。

**2. 击穿的解法**

- **互斥锁**：未命中时先抢锁，抢到的去查库重建，没抢到的稍等再读缓存。拿到锁后要**再查一次缓存**（双重检查），否则排队的线程还会一个个去查库。单机用 synchronized，多实例用 Redis 分布式锁。代价是等待期间接口变慢。
- **逻辑过期**：key 不设 TTL，value 里放一个 expireAt 字段。发现逻辑过期时返回旧值，同时开一个线程异步重建。可用性高，但会短暂返回旧数据。
- Spring 里 `@Cacheable(sync = true)` 能在单个实例内做到同一个 key 只有一个线程加载。

**3. 雪崩的解法**

- **TTL 加随机值**：基础 1 小时 + 0～10 分钟随机，代码里同一秒最多过期的 key 从 1000 降到个位数。
- Redis 本身要高可用：主从 + 哨兵或 Cluster。
- 多级缓存：本地 Caffeine + Redis，Redis 挂了本地还能顶一会儿。
- 最后一道防线：接口限流、熔断降级，保护数据库不被打死。

```
// 穿透 + 击穿的组合写法（伪代码）
String v = redis.get(key);
if (v != null) return "NULL".equals(v) ? null : v;
if (!bloom.mightContain(id)) return null;
if (lock.tryLock(key)) {
    try {
        v = redis.get(key);                      // 双重检查
        if (v == null) {
            v = db.find(id);
            redis.setEx(key, v == null ? "NULL" : v, v == null ? 60 : 3600 + random(600));
        }
    } finally { lock.unlock(key); }
}
```

**面试这样答：**穿透是查不存在的数据，缓存永远不命中，用参数校验、空值缓存和布隆过滤器挡掉；击穿是单个热点 key 过期瞬间大量并发查库，用互斥锁加双重检查只让一个请求重建，或者用逻辑过期异步重建；雪崩是大量 key 同时过期或 Redis 宕机，用随机 TTL 打散过期时间，再配合 Redis 高可用、多级缓存和限流降级兜底。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `CacheProblems.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 60        # 打开这一天
node study-days/day.js 60 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java CacheProblems.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
```

#### 第 2 段 · 原文件第 5～10 行

```java
// 用 ConcurrentHashMap 模拟 Redis，演示穿透 / 击穿 / 雪崩三种问题和对应解法
public class CacheProblems {
    static final String NULL = "<null>";                       // 空值占位符
    static Map<String, String> cache = new ConcurrentHashMap<>();
    static Set<Long> dbIds = Set.of(1L, 2L, 3L);
    static AtomicInteger dbHits = new AtomicInteger();
```

#### 第 3 段 · 原文件第 12～16 行

```java
    // 简易布隆过滤器：3 个哈希函数映射到 1024 位，说"没有"就一定没有
    static BitSet bloom = new BitSet(1024);
    static int[] idx(long id) { return new int[]{(int) Math.floorMod(id * 31, 1024), (int) Math.floorMod(id * 131, 1024), (int) Math.floorMod(id * 1313, 1024)}; }
    static void bloomAdd(long id) { for (int i : idx(id)) bloom.set(i); }
    static boolean mightHave(long id) { for (int i : idx(id)) if (!bloom.get(i)) return false; return true; }
```

#### 第 4 段 · 原文件第 18 行

```java
    static String queryDb(long id) { dbHits.incrementAndGet(); return dbIds.contains(id) ? "商品" + id : null; }
```

#### 第 5 段 · 原文件第 20～28 行

```java
    // 穿透：查不存在的 id。布隆过滤器挡一层，漏网的再缓存空值
    static String getWithNullCache(long id, boolean useBloom) {
        if (useBloom && !mightHave(id)) return null;
        String v = cache.get("p:" + id);
        if (v != null) return NULL.equals(v) ? null : v;
        String db = queryDb(id);
        cache.put("p:" + id, db == null ? NULL : db);           // 真实场景空值 TTL 设短一些，如 60s
        return db;
    }
```

#### 第 6 段 · 原文件第 30～40 行

```java
    // 击穿：热点 key 过期瞬间并发涌入。互斥锁 + 双重检查，只放一个线程查库
    static final Object lock = new Object();
    static String getHot(long id) {
        String v = cache.get("hot:" + id);
        if (v != null) return v;
        synchronized (lock) {                                   // 分布式场景换成 SET NX 锁
            v = cache.get("hot:" + id);                         // 拿到锁后再查一次，别人可能已经重建好了
            if (v == null) { v = queryDb(id); cache.put("hot:" + id, v); }
        }
        return v;
    }
```

#### 第 7 段 · 原文件第 42～50 行

```java
    public static void main(String[] args) throws Exception {
        dbIds.forEach(CacheProblems::bloomAdd);
        for (int i = 0; i < 100; i++) getWithNullCache(-1, false);   // 不存在的 id 刷 100 次
        System.out.println("穿透：只用空值缓存，100 次请求查库 " + dbHits.get() + " 次");
        dbHits.set(0);
        for (int i = 0; i < 100; i++) getWithNullCache(-7, true);
        System.out.println("穿透：布隆过滤器拦截，100 次请求查库 " + dbHits.get() + " 次");
        getWithNullCache(1, true); getWithNullCache(1, true);
        System.out.println("正常 id 查两次，查库 " + dbHits.get() + " 次（第二次命中缓存）");
```

#### 第 8 段 · 原文件第 52～60 行

```java
        dbHits.set(0);
        int n = 50;
        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(n);
        for (int i = 0; i < n; i++) new Thread(() -> {
            try { start.await(); getHot(2); } catch (InterruptedException ignored) {}
            done.countDown();
        }).start();
        start.countDown(); done.await();                       // 50 个线程同时冲进来
        System.out.println("击穿：50 并发请求，查库 " + dbHits.get() + " 次");
```

#### 第 9 段 · 原文件第 62～72 行

```java
        // 雪崩：1000 个 key 同一时刻写入。固定 TTL 会在同一秒集体过期，加随机抖动打散
        Random r = new Random(42);                              // 固定种子保证输出可复现
        Map<Integer, Integer> fixed = new HashMap<>(), jitter = new HashMap<>();
        for (int i = 0; i < 1000; i++) {
            fixed.merge(3600, 1, Integer::sum);
            jitter.merge(3600 + r.nextInt(600), 1, Integer::sum);   // 基础 1 小时 + 0~10 分钟
        }
        System.out.println("雪崩：固定 TTL 同一秒最多过期 " + Collections.max(fixed.values()) + " 个");
        System.out.println("雪崩：随机 TTL 同一秒最多过期 " + Collections.max(jitter.values()) + " 个");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
穿透：只用空值缓存，100 次请求查库 1 次
穿透：布隆过滤器拦截，100 次请求查库 0 次
正常 id 查两次，查库 1 次（第二次命中缓存）
击穿：50 并发请求，查库 1 次
雪崩：固定 TTL 同一秒最多过期 1000 个
雪崩：随机 TTL 同一秒最多过期 7 个
```

## 自测题（先作答，再点开答案）

### 1. 先作答

黑产不停请求 /goods?id=-1、-2、-3……每个 id 都不存在。这是？

- A. 缓存穿透
- B. 缓存击穿
- C. 缓存雪崩

<details><summary>答案与解析</summary>

**正确答案：A**。数据本身不存在，缓存不可能命中。这种换 id 刷的情况空值缓存效果有限，要靠布隆过滤器和参数校验。

</details>

### 2. 先作答

布隆过滤器说"id=88 存在"，那么？

- A. 一定存在
- B. 可能存在，有误判
- C. 一定不存在

<details><summary>答案与解析</summary>

**正确答案：B**。多个元素的哈希位可能重叠，所以"存在"可能误判；"不存在"是确定的。

</details>

### 3. 先作答

互斥锁重建缓存时，拿到锁后为什么还要再查一次缓存？

- A. 多余，可以去掉
- B. 排队等锁的线程拿到锁时，缓存可能已被前一个线程重建好

<details><summary>答案与解析</summary>

**正确答案：B**。不做双重检查，50 个排队线程会依次查库 50 次，锁就白加了。

</details>

### 4. 先作答

凌晨 0 点批量预热 10 万个商品缓存，TTL 都是 24 小时。第二天 0 点会发生？

- A. 击穿
- B. 雪崩
- C. 什么都不会发生

<details><summary>答案与解析</summary>

**正确答案：B**。大量 key 同一时刻过期，请求集中打到数据库。TTL 要加随机值。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 穿透、击穿、雪崩的区别？</summary>

穿透：数据不存在；击穿：单个热点 key 过期；雪崩：大批 key 同时过期或 Redis 宕机。

</details>

<details><summary>2. 布隆过滤器的特点？</summary>

位数组 + 多个哈希，判断"不存在"一定准，"存在"可能误判；省内存但不支持删除。

</details>

<details><summary>3. 击穿的两种解法和代价？</summary>

互斥锁：数据一致但要等待；逻辑过期：不用等但短暂返回旧值。

</details>

## 动手任务

在 `CacheProblems.java` 基础上实现"逻辑过期"版本的 `getHotLogical`：value 里带 expireAt，过期时立即返回旧值，并用一个 `ExecutorService` 单线程异步重建（同样要加锁防止重复重建）。用 50 个线程并发调用，最后打印查库次数和每个线程拿到的值是否都非空。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请你扮演面试官，就"缓存穿透 / 击穿 / 雪崩"对我连续追问：先问区别，再根据我的回答追问解法的代价、布隆过滤器误判率怎么定、互斥锁等待超时怎么办。一次只问一个问题，我答完再点评并给出下一问。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 60 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day059](../Day059/README.md) ｜ [总目录](../INDEX.md) ｜ [Day061 →](../Day061/README.md)
