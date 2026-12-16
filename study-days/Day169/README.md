# Day 169 · 任务状态机与幂等键

> 第 25 周 · Java Agent 工程化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-07（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用状态机约束 Agent 的合法流转，用幂等键挡住重复执行，说清为什么这两件事是 Agent 平台的底座

**为什么值得学**：Agent 长任务会崩溃、重试、人工审批；没有状态机和幂等，恢复时就会重复发券、重复扣款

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
- `node study-days/day.js 169`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 169 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 169 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 169 天：任务状态机与幂等键」，阶段目标：用状态机约束 Agent 的合法流转，用幂等键挡住重复执行，说清为什么这两件事是 Agent 平台的底座。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 任务状态机最小集合是什么？
2. 幂等键和租约分别解决什么问题？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 状态机 | 把任务状态和允许的流转写死，非法流转直接拒绝 |
| 幂等键 | 一次业务动作的唯一标识，重复执行只生效一次 |
| 租约 | Worker 领取任务后的有效期，过期可被其他 Worker 接管 |
| 事件日志 | 每次状态变化都追加一条记录，可回放、可审计 |

**结论**：Agent 的平台能力不是 Prompt，而是**状态、幂等、租约、事件**。模型可以不确定，但任务状态必须确定。

#### 1. 状态怎么设计

最小集合：PENDING → RUNNING → WAITING_HUMAN → SUCCEEDED / FAILED / CANCELLED。每个状态只允许有限出口；终态不能再回到运行态。状态变化用数据库条件更新，例如 `UPDATE run SET state='RUNNING' WHERE id=? AND state='PENDING'`，影响行数为 0 说明被别人抢了。

#### 2. 幂等键怎么放

一次 Run 的某个副作用（发券、退款、发消息）用 `runId:action` 作为唯一键，写进业务表唯一索引。重复执行时插入冲突，直接返回第一次结果。不要用“先查再插”，并发下会双写。

#### 3. 租约和恢复

Worker 领取任务时写 `leased_until`，心跳续租；崩溃后租约过期，其他 Worker 接管。接管后先读事件日志，从最后一个成功步骤继续，已完成的副作用靠幂等键跳过。

#### 4. 事件日志

每次状态变化写 `run_event(run_id, seq, type, payload, created_at)`，按 seq 回放。前端展示进度、排障、审计都靠它。

**面试这样答：**Agent 长任务用状态机约束合法流转，数据库条件更新保证只有一个 Worker 能抢到；副作用用 runId:action 做幂等键，唯一索引挡住重复执行；Worker 用租约和心跳，崩溃后其他 Worker 接管；所有状态变化写事件日志，支持回放和审计。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day169State.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 169        # 打开这一天
node study-days/day.js 169 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day169State.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```java
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
```

#### 第 2 段 · 原文件第 6～7 行

```java
public class Day169State {
    enum State { PENDING, RUNNING, WAITING_HUMAN, SUCCEEDED, FAILED, CANCELLED }
```

#### 第 3 段 · 原文件第 9～15 行

```java
    static Map<State, Set<State>> ALLOWED = Map.of(
        State.PENDING, Set.of(State.RUNNING, State.CANCELLED),
        State.RUNNING, Set.of(State.WAITING_HUMAN, State.SUCCEEDED, State.FAILED, State.CANCELLED),
        State.WAITING_HUMAN, Set.of(State.RUNNING, State.CANCELLED),
        State.SUCCEEDED, Set.of(),
        State.FAILED, Set.of(),
        State.CANCELLED, Set.of());
```

#### 第 4 段 · 原文件第 17～20 行

```java
    static State move(State from, State to) {
        if (!ALLOWED.get(from).contains(to)) throw new IllegalStateException(from + " -> " + to + " 不允许");
        return to;
    }
```

#### 第 5 段 · 原文件第 22～37 行

```java
    public static void main(String[] args) {
        State state = State.PENDING;
        for (State to : List.of(State.RUNNING, State.WAITING_HUMAN, State.RUNNING, State.SUCCEEDED)) {
            state = move(state, to);
            System.out.println("state=" + state);
        }
        try {
            move(State.SUCCEEDED, State.RUNNING);
        } catch (IllegalStateException e) {
            System.out.println("reject: " + e.getMessage());
        }
        Set<String> done = new HashSet<>();
        System.out.println("idempotent first=" + done.add("run-1024:send-coupon"));
        System.out.println("idempotent second=" + done.add("run-1024:send-coupon"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
state=RUNNING
state=WAITING_HUMAN
state=RUNNING
state=SUCCEEDED
reject: SUCCEEDED -> RUNNING 不允许
idempotent first=true
idempotent second=false
```

## 自测题（先作答，再点开答案）

### 1. 先作答

两个 Worker 同时抢同一个 PENDING 任务，最稳的防重是？

- A. 先查状态再更新
- B. 数据库条件更新 WHERE state=PENDING
- C. 在内存里加锁

<details><summary>答案与解析</summary>

**正确答案：B**。条件更新是原子操作，影响行数为 0 就说明没抢到；先查再改有并发窗口。

</details>

### 2. 先作答

幂等键推荐怎么设计？

- A. 用随机 UUID，每次请求都新生成
- B. 用 runId:action，稳定标识一次副作用
- C. 用用户 ID 就够了

<details><summary>答案与解析</summary>

**正确答案：B**。幂等键要稳定标识同一次业务动作；随机 UUID 每次都不同，挡不住重复。

</details>

### 3. 先作答

Worker 崩溃后，任务靠什么被其他 Worker 接管？

- A. 人工重启
- B. 租约过期 + 心跳
- C. 把所有任务改成同步

<details><summary>答案与解析</summary>

**正确答案：B**。租约到期后其他 Worker 可以领取；心跳用于续租和判断存活。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 任务状态机最小集合是什么？</summary>

PENDING、RUNNING、WAITING_HUMAN、SUCCEEDED、FAILED、CANCELLED；终态不可回到运行态。

</details>

<details><summary>2. 幂等键和租约分别解决什么问题？</summary>

幂等键防重复副作用；租约解决 Worker 崩溃后的任务接管。

</details>

## 动手任务

1. 画一个你熟悉的业务任务状态机，标出所有合法流转。
2. 给一个有副作用的步骤设计幂等键和唯一索引。
3. 写一段伪代码：Worker 崩溃后如何接管并跳过已完成步骤。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Agent 平台面试官。我给你一个任务状态机和幂等设计（粘贴），一次问一个问题：非法流转怎么防、Worker 崩溃怎么接管、重复副作用怎么挡。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 169 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day168](../Day168/README.md) ｜ [总目录](../INDEX.md) ｜ [Day170 →](../Day170/README.md)
