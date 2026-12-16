# Day 061 · 缓存与数据库一致性

> 第 9 周 · 鉴权、安全与 Redis ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-19（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 Cache Aside 为什么是"先更新数据库，再删除缓存"，并给出删除失败和极端时序的兜底方案

**为什么值得学**："缓存和数据库怎么保证一致"几乎是 Redis 面试的最后一问，答不出时序分析会直接被判定为只会用不懂原理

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
- `node study-days/day.js 61`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 61 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 61 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 61 天：缓存与数据库一致性」，阶段目标：能说清 Cache Aside 为什么是"先更新数据库，再删除缓存"，并给出删除失败和极端时序的兜底方案。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Cache Aside 的读写流程？
2. 为什么不先删缓存再改库？
3. 先改库后删缓存还有什么问题？怎么兜底？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| MQ | 消息队列：发消息方不等处理结果，像异步任务队列 |
| 延迟消息 | 发出后过指定时间才投递给消费者，像 setTimeout |
| binlog | MySQL 记录每一次数据变更的日志 |
| Canal | 阿里开源工具，伪装成 MySQL 从库读 binlog 并推送变更 |
| 事务回滚 | 事务中途出错，把已经做的修改全部撤销 |
| @TransactionalEventListener(AFTER_COMMIT) | 事务监听的阶段：事务提交成功才执行，回滚就不执行 |
| Read / Write Through | 应用只读写缓存，由缓存层自己负责同步数据库 |

**结论**：缓存和数据库是两个系统，没法做到强一致，只能追求**最终一致**。业界标准做法是 **Cache Aside**：读时未命中再加载，写时**先更新数据库，再删除缓存**，最后用 TTL 兜底。

**1. Cache Aside 流程**

- 读：查缓存 → 命中返回；未命中 → 查库 → 写入缓存 → 返回。
- 写：更新数据库 → **删除**缓存（不是更新缓存）。

**2. 为什么是"删"而不是"改"缓存**

- 两个写请求乱序时，"后改库的先写缓存"，最终缓存是旧值（代码最后一段）。
- 缓存的值可能要联表计算，每次写都算一遍很浪费，而且写多读少时这些缓存根本没人读。删掉之后让下一次读去加载，是**懒加载**。

**3. 为什么先改库再删缓存**

| 顺序 | 出问题的时序 | 概率 |
| --- | --- | --- |
| 先删缓存，再改库 | 删缓存后、改库前，读请求把**旧值**写回缓存 | **高**：改库要几毫秒，读请求很容易插进来 |
| 先改库，再删缓存 | 缓存刚好过期，读请求读到旧值后卡住，等写请求改库 + 删缓存都结束了才写回旧值 | **很低**：需要"读库 + 写缓存"比"写库 + 删缓存"还慢 |

**4. 兜底方案**

- **TTL**：所有缓存都设过期时间，最坏情况下脏数据也只活一个 TTL。
- **延迟双删**：删一次缓存，过 500ms 左右再删一次，清掉极端时序写回的旧值。延迟时间要大于一次"读库 + 写缓存"的耗时，用 MQ 延迟消息比 Thread.sleep 更可靠。
- **删除失败重试**：删缓存失败（网络抖动）时，把 key 发到 MQ 重试。
- **订阅 binlog**：用 Canal 监听 MySQL binlog，数据变了由独立服务删缓存。业务代码完全不碰缓存，最解耦，大厂常用。

**5. 其他模式**（了解即可）

- Read / Write Through：应用只和缓存打交道，缓存层负责同步读写数据库。
- Write Behind：只写缓存，异步批量刷库。性能最好，但宕机会丢数据，适合点赞数这类允许误差的场景。

**要强一致怎么办**：余额、库存扣减这种场景，以数据库为准，直接读库或者读写加分布式锁。**强一致和高性能不能兼得**，这句话面试时可以主动说。

```
@Transactional
public void updateStock(Long id, int stock) {
    goodsMapper.updateStock(id, stock);          // 1. 先改库
}
// 事务提交后再删缓存，避免事务回滚但缓存已删 / 别人读到未提交数据
@TransactionalEventListener(phase = AFTER_COMMIT)
public void onStockChanged(StockChangedEvent e) {
    redis.delete("goods:" + e.id());
    mq.sendDelay("cache-double-delete", "goods:" + e.id(), Duration.ofMillis(500));
}
```

**面试这样答：**我用 Cache Aside：读时未命中查库再回填，写时先更新数据库、再删除缓存。删而不是改，是为了避免并发写乱序导致缓存是旧值，也省掉无效计算。先改库是因为反过来的顺序，读请求很容易在删缓存和改库之间把旧值写回。先改库后删缓存仍有极低概率脏读，我用 TTL 兜底，再加延迟双删或 MQ 重试删除；要求更高时订阅 binlog 异步删缓存。真正强一致的数据直接以数据库为准。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `CacheAside.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 61        # 打开这一天
node study-days/day.js 61 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java CacheAside.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
// 用"手动排好的执行顺序"模拟两个并发请求，看哪种更新顺序会留下脏缓存
public class CacheAside {
    static Map<String, Integer> db = new HashMap<>(), cache = new HashMap<>();
    static List<String> log = new ArrayList<>();
```

#### 第 3 段 · 原文件第 8～13 行

```java
    static void reset() { db.put("stock", 10); cache.clear(); cache.put("stock", 10); log.clear(); }
    static void step(String who, String what) { log.add(who + ":" + what); }
    static String result() {
        boolean ok = Objects.equals(db.get("stock"), cache.get("stock")) || !cache.containsKey("stock");
        return "DB=" + db.get("stock") + " 缓存=" + cache.getOrDefault("stock", null) + (ok ? " ✅ 一致" : " ❌ 脏数据");
    }
```

#### 第 4 段 · 原文件第 15～23 行

```java
    public static void main(String[] args) {
        // 方案 1：先删缓存，再更新 DB。写请求 W 把库存改成 9，读请求 R 恰好插在中间
        reset();
        cache.remove("stock");            step("W", "删缓存");
        int read = db.get("stock");       step("R", "缓存未命中，读到旧值 " + read);
        cache.put("stock", read);         step("R", "把旧值写回缓存");
        db.put("stock", 9);               step("W", "更新 DB=9");
        System.out.println("先删缓存再改库  " + log);
        System.out.println("  → " + result());
```

#### 第 5 段 · 原文件第 25～32 行

```java
        // 方案 2：先更新 DB，再删缓存（Cache Aside 标准做法）
        reset();
        db.put("stock", 9);               step("W", "更新 DB=9");
        cache.remove("stock");            step("W", "删缓存");
        read = db.get("stock");           step("R", "未命中，读到 " + read);
        cache.put("stock", read);         step("R", "写回缓存");
        System.out.println("先改库再删缓存  " + log);
        System.out.println("  → " + result());
```

#### 第 6 段 · 原文件第 34～44 行

```java
        // 方案 2 的极端情况：缓存刚好过期，R 读到旧值后卡顿，晚于 W 删缓存才写回
        reset(); cache.remove("stock");
        read = db.get("stock");           step("R", "未命中，读到旧值 " + read);
        db.put("stock", 9);               step("W", "更新 DB=9");
        cache.remove("stock");            step("W", "删缓存");
        cache.put("stock", read);         step("R", "卡顿后写回旧值");
        System.out.println("极端时序        " + log);
        System.out.println("  → " + result());
        // 兜底 1：延迟双删，过一会儿再删一次
        cache.remove("stock");            step("W", "延迟 500ms 再删一次");
        System.out.println("  延迟双删后 → " + result());
```

#### 第 7 段 · 原文件第 46～55 行

```java
        // 为什么是"删"缓存而不是"改"缓存：两个写请求乱序到达
        reset();
        db.put("stock", 9);               step("W1", "DB=9");
        db.put("stock", 8);               step("W2", "DB=8");
        cache.put("stock", 8);            step("W2", "缓存=8");
        cache.put("stock", 9);            step("W1", "缓存=9（迟到）");
        System.out.println("写后更新缓存    " + log);
        System.out.println("  → " + result());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
先删缓存再改库  [W:删缓存, R:缓存未命中，读到旧值 10, R:把旧值写回缓存, W:更新 DB=9]
  → DB=9 缓存=10 ❌ 脏数据
先改库再删缓存  [W:更新 DB=9, W:删缓存, R:未命中，读到 9, R:写回缓存]
  → DB=9 缓存=9 ✅ 一致
极端时序        [R:未命中，读到旧值 10, W:更新 DB=9, W:删缓存, R:卡顿后写回旧值]
  → DB=9 缓存=10 ❌ 脏数据
  延迟双删后 → DB=9 缓存=null ✅ 一致
写后更新缓存    [W1:DB=9, W2:DB=8, W2:缓存=8, W1:缓存=9（迟到）]
  → DB=8 缓存=9 ❌ 脏数据
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
写请求：先删缓存 → 再更新 DB。
期间一个读请求未命中，读库拿到旧值并写回缓存。最终？
```

- A. 缓存是新值
- B. 缓存是旧值，直到过期
- C. 缓存为空

<details><summary>答案与解析</summary>

**正确答案：B**。这就是"先删缓存"方案的典型问题，而且发生概率不低。

</details>

### 2. 先作答

更新数据后为什么推荐"删缓存"而不是"更新缓存"？

- A. 删除比更新快
- B. 避免并发写乱序留下旧值，并且懒加载省掉无效计算
- C. Redis 不支持更新

<details><summary>答案与解析</summary>

**正确答案：B**。两个写请求乱序时，晚到的旧值会覆盖新值；删除则让下次读重新加载。

</details>

### 3. 先作答

延迟双删的"延迟时间"应该怎么定？

- A. 越短越好，1ms
- B. 大于一次"读库 + 写缓存"的耗时，通常几百毫秒
- C. 等于缓存 TTL

<details><summary>答案与解析</summary>

**正确答案：B**。第二次删除要晚于那个"卡住的读请求"写回旧值的时刻，才能把它清掉。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Cache Aside 的读写流程？</summary>

读：缓存未命中查库回填；写：先更新数据库，再删除缓存。

</details>

<details><summary>2. 为什么不先删缓存再改库？</summary>

删缓存和改库之间，读请求会把旧值写回缓存，概率很高。

</details>

<details><summary>3. 先改库后删缓存还有什么问题？怎么兜底？</summary>

极端时序下仍会写回旧值，删除也可能失败；用 TTL、延迟双删、MQ 重试、订阅 binlog 兜底。

</details>

## 动手任务

在 `CacheAside.java` 里补一个场景："先改库再删缓存，但删缓存失败了"（模拟 remove 抛异常），打印结果是脏数据；然后用一个 `Deque` 模拟 MQ 重试队列，消费一次后再打印结果变成一致。在 `day81.md` 画出 4 种时序图（可以用文字箭头）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我要练习"缓存与数据库一致性"的面试回答。请你先让我口述完整方案，然后按顺序追问：为什么删不改、为什么先改库、极端时序怎么出现、延迟双删的延迟怎么定、Canal 方案的优缺点。每次只问一个问题，最后给我的回答打分（满分 10）并指出漏掉的点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 61 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day060](../Day060/README.md) ｜ [总目录](../INDEX.md) ｜ [Day062 →](../Day062/README.md)
