# Day 283 · Feed 流系统

> 第 41 周 · 系统设计（上） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-09-29（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个关注流（Feed）系统，讲清推模式、拉模式、推拉结合的取舍和游标分页

**为什么值得学**：微博、朋友圈、抖音关注页都是 Feed 流，"大 V 发帖怎么办"是字节、腾讯最爱问的追问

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
- `node study-days/day.js 283`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 283 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 283 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 283 天：Feed 流系统」，阶段目标：能设计一个关注流（Feed）系统，讲清推模式、拉模式、推拉结合的取舍和游标分页。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 推模式和拉模式的区别？
2. Feed 流怎么处理大 V？
3. Feed 为什么用游标分页？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Redis ZSet | 有序集合：每个成员带一个分数，按分数排序取范围，适合按时间排的列表 |
| 雪花算法 | 见第 282 天 |
| fanout（扩散） | 把一条帖子复制写进 N 个粉丝的收件箱，像群发消息 |

**结论**：普通用户发帖用**推模式**（写扩散到粉丝收件箱），大 V 发帖用**拉模式**（只写自己的发件箱，粉丝读时去拉），读的时候把两边**按时间合并**。翻页用**游标**，不用 offset。

**① 需求澄清**：功能：发帖、关注 / 取关、刷新关注流（按时间倒序）、下拉翻页。非功能：读 P99 在 200 毫秒内；发帖后几秒内粉丝可见就行（最终一致）；读远多于写。

**② 容量估算**：日活 1 亿，人均每天刷 20 次 → 20 亿次读 → 平均 2 万 QPS，峰值约 6 万。人均每天发 0.1 条 → 1000 万条 → 发帖 QPS 约 100。平均每人 200 个粉丝，纯推模式每天要写 20 亿次收件箱，约 2 万 QPS；而一个 1000 万粉丝的大 V 发一条，就要写 1000 万次，这就是纯推模式的死穴。

**③ 核心架构**：发帖服务写帖子表 → 发 MQ → 扩散服务（fanout worker）异步写粉丝收件箱；Feed 服务读收件箱 + 拉关注的大 V 发件箱 → 合并排序 → 批量查帖子内容（帖子缓存）→ 返回。

| 模式 | 怎么做 | 优点 | 缺点 |
| --- | --- | --- | --- |
| 推（写扩散） | 发帖时写到每个粉丝的收件箱 | 读极快，只读自己的收件箱 | 大 V 写放大；存储多份 |
| 拉（读扩散） | 读时遍历关注的人，取各自最新帖合并 | 写一次就好，存储少 | 关注 2000 人就要查 2000 个发件箱，读慢 |
| **推拉结合** | 普通人推，大 V 拉；也可以只推给活跃粉丝 | 兼顾读写 | 实现复杂，要维护大 V 名单 |

**④ 数据模型**：

- 帖子表 `post(id, author_id, content, created_at)`：id 用雪花算法，本身带时间，可直接当排序依据。
- 关注关系要存两张：`following(user_id, followee_id)` 查我关注谁，`follower(user_id, fan_id)` 查谁关注我，各自按 user_id 分片。
- 发件箱 / 收件箱：Redis ZSet，`outbox:{uid}` 和 `inbox:{uid}`，member 是帖子 id，score 是时间。**只存 id**，内容单独缓存，收件箱只保留最近 500～1000 条。示例代码为了打印方便，直接把整个 Post 对象放进了收件箱；生产里只放"帖子 id + 时间"，读时再批量查帖子内容。

**⑤ 关键流程**：读 Feed 时，取收件箱里 cursor 之前的 20 条，再对每个关注的大 V 取发件箱里 cursor 之前的 20 条，合并后按时间倒序取前 20，返回最后一条的时间作为下一页游标。示例代码里，小明关注了大 V 和同事，读到的是两边合并后的结果。

**为什么不用 offset 分页**：刷第二页之前有新帖插入，offset=20 会让第一页最后一条再出现一次。游标（"给我比这条更早的 20 条"）不受新数据影响。这和前端无限滚动用 `lastId` 请求下一页是一回事。

**⑥ 扩展与瓶颈**：

- 大 V 阈值不固定，可以按粉丝数（比如 10 万）划分；还可以只推给最近 7 天活跃的粉丝，不活跃的回来时再拉。
- 删帖：不去逐个删收件箱，读的时候批量查帖子状态，已删的过滤掉。
- 取关：收件箱里残留的帖子读时按关注关系过滤，或后台异步清理。
- Redis 内存：1 亿用户 × 500 条 × 约 16 字节 ≈ 800 GB，要用 Redis 集群，冷用户的收件箱可以不保留，回来时重建。

**⑦ 面试追问**：粉丝刚关注一个人，Feed 里马上有他的帖子吗？（关注时把对方最近 N 条帖子异步补进收件箱。）推送的 MQ 积压了怎么办？（扩散任务按粉丝分批，扩容 worker；大 V 本来就不走推送，积压主要来自突发流量。）

**面试这样答：**"Feed 流我用推拉结合。按日活 1 亿估算，读峰值 6 万 QPS，发帖只有 100 QPS，但纯推模式下千万粉丝的大 V 发一条就要写千万次。所以普通用户发帖后通过 MQ 异步写扩散到粉丝的 Redis 收件箱，只存帖子 id；粉丝数超过阈值的大 V 只写自己的发件箱。读的时候取收件箱，再拉关注的大 V 发件箱，按时间合并取前 20 条，用最后一条的时间做游标翻页，避免 offset 分页出现重复。删帖和取关在读时过滤，不去改每个收件箱。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `FeedDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 283        # 打开这一天
node study-days/day.js 283 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java FeedDemo.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
// Feed 推拉结合：普通作者发帖"推"到粉丝收件箱；大 V 发帖只写自己的发件箱，粉丝读时再"拉"
public class FeedDemo {
    record Post(long ts, String author, String text) {}
```

#### 第 3 段 · 原文件第 7～12 行

```java
    static final int BIG_V = 3;                                    // 粉丝数 ≥ 3 算大 V（生产上是几十万）
    static final Map<String, List<String>> fans = new HashMap<>();
    static final Map<String, List<String>> follows = new HashMap<>();
    static final Map<String, Deque<Post>> outbox = new HashMap<>(); // 发件箱：每个作者自己的帖子
    static final Map<String, Deque<Post>> inbox = new HashMap<>();  // 收件箱：推给粉丝的帖子
    static int pushWrites = 0;
```

#### 第 4 段 · 原文件第 14～17 行

```java
    static void follow(String fan, String author) {
        fans.computeIfAbsent(author, k -> new ArrayList<>()).add(fan);
        follows.computeIfAbsent(fan, k -> new ArrayList<>()).add(author);
    }
```

#### 第 5 段 · 原文件第 19 行

```java
    static boolean isBigV(String author) { return fans.getOrDefault(author, List.of()).size() >= BIG_V; }
```

#### 第 6 段 · 原文件第 21～28 行

```java
    static void publish(Post p) {
        outbox.computeIfAbsent(p.author(), k -> new ArrayDeque<>()).addFirst(p);
        if (isBigV(p.author())) return;                            // 大 V 不写扩散，避免一次写几百万
        for (String f : fans.getOrDefault(p.author(), List.of())) { // 普通作者：写扩散到每个粉丝
            inbox.computeIfAbsent(f, k -> new ArrayDeque<>()).addFirst(p);
            pushWrites++;
        }
    }
```

#### 第 7 段 · 原文件第 30～37 行

```java
    // 读 Feed：自己的收件箱 + 拉取关注的大 V 发件箱，按时间倒序合并，取前 n 条
    static List<String> timeline(String user, int n) {
        List<Post> all = new ArrayList<>(inbox.getOrDefault(user, new ArrayDeque<>()));
        for (String a : follows.getOrDefault(user, List.of()))
            if (isBigV(a)) outbox.get(a).stream().limit(n).forEach(all::add); // 每个大 V 只取最新 n 条
        all.sort(Comparator.comparingLong(Post::ts).reversed());
        return all.stream().limit(n).map(p -> p.ts() + " " + p.author() + "：" + p.text()).toList();
    }
```

#### 第 8 段 · 原文件第 39～43 行

```java
    public static void main(String[] args) {
        for (String u : List.of("小明", "小红", "小刚")) follow(u, "科技博主");  // 科技博主 3 个粉丝 → 大 V
        follow("小明", "同事A");
        follow("小红", "同事A");
        System.out.println("科技博主是大 V：" + isBigV("科技博主") + "，同事A是大 V：" + isBigV("同事A"));
```

#### 第 9 段 · 原文件第 45～49 行

```java
        publish(new Post(1001, "同事A", "今天上线了"));
        publish(new Post(1002, "科技博主", "新品发布会"));
        publish(new Post(1003, "同事A", "周末爬山"));
        publish(new Post(1004, "科技博主", "感谢大家支持"));
        System.out.println("写扩散次数：" + pushWrites + "（大 V 的 2 条帖子没有扩散）");
```

#### 第 10 段 · 原文件第 51～56 行

```java
        System.out.println("小明的 Feed：");
        timeline("小明", 3).forEach(s -> System.out.println("  " + s));
        System.out.println("小刚的 Feed：");
        timeline("小刚", 3).forEach(s -> System.out.println("  " + s));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
科技博主是大 V：true，同事A是大 V：false
写扩散次数：4（大 V 的 2 条帖子没有扩散）
小明的 Feed：
  1004 科技博主：感谢大家支持
  1003 同事A：周末爬山
  1002 科技博主：新品发布会
小刚的 Feed：
  1004 科技博主：感谢大家支持
  1002 科技博主：新品发布会
```

## 自测题（先作答，再点开答案）

### 1. 先作答

纯推模式最大的问题是？

- A. 读太慢
- B. 大 V 发一条帖子要写几百万个收件箱，写放大严重
- C. 无法按时间排序
- D. 不能删帖

<details><summary>答案与解析</summary>

**正确答案：B**。推模式读快写慢，粉丝越多写放大越严重。

</details>

### 2. 先作答

刷 Feed 第二页时，第一页的最后一条又出现了一次，最可能的原因？

- A. 前端渲染了两次
- B. Redis 数据丢了
- C. 用了 offset 分页，期间有新帖插入，整体往后挪了
- D. 帖子 id 重复

<details><summary>答案与解析</summary>

**正确答案：C**。应改用游标分页：请求"比上一页最后一条更早的 N 条"。

</details>

### 3. 先作答

示例代码中，小刚只关注了大 V"科技博主"，他的 Feed 数据来自？

- A. 数据库全表扫描
- B. 同事A的收件箱
- C. 他的收件箱
- D. 读时拉取大 V 的发件箱

<details><summary>答案与解析</summary>

**正确答案：D**。大 V 的帖子不扩散，小刚的收件箱是空的，Feed 全部来自读时拉取。

</details>

### 4. 先作答

Redis 收件箱里应该存什么？

- A. 只存帖子 id 和时间，内容单独缓存
- B. 粉丝列表
- C. 帖子的评论
- D. 完整帖子内容和图片

<details><summary>答案与解析</summary>

**正确答案：A**。只存 id 能节省大量内存，帖子内容改了也只需改一处。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 推模式和拉模式的区别？</summary>

推：发帖时写到每个粉丝收件箱，读快写放大；拉：读时遍历关注的人合并，写一次但读慢。

</details>

<details><summary>2. Feed 流怎么处理大 V？</summary>

推拉结合：普通用户写扩散，大 V 只写发件箱，粉丝读时拉取后按时间合并。

</details>

<details><summary>3. Feed 为什么用游标分页？</summary>

offset 分页遇到新数据插入会重复或遗漏，游标按"上一页最后一条之前"查询，结果稳定。

</details>

## 动手任务

改造 `FeedDemo.java`：① 给 `timeline` 增加 `cursor` 参数（只返回 ts < cursor 的帖子），连续翻两页并打印 ② 增加"取关"：小明取关同事A后，读 Feed 时过滤掉同事A的帖子（不去删收件箱）。运行并贴出输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备 Feed 流系统设计。请你扮演面试官，先让我讲推拉结合的整体方案，然后依次追问：大 V 阈值怎么定、删帖和取关怎么处理、刚关注的人怎么出现在 Feed、Redis 内存怎么估算。每次一个问题，我答完你点评漏洞再追问，不要给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 283 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day282](../Day282/README.md) ｜ [总目录](../INDEX.md) ｜ [Day284 →](../Day284/README.md)
