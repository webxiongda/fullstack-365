# Day 155 · 会话存储与消息裁剪

> 第 23 周 · 多轮对话与上下文工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-24（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：设计会话 / 消息两张表，并按 token 预算从最新一轮往回裁剪历史，保证工具调用和工具结果不被拆开

**为什么值得学**：大模型 API 本身不记事，"记得上一句"全靠后端每次把历史重新发过去；裁剪做错要么超出上下文窗口报错，要么把关键信息丢掉

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 模型为什么"记得"上一轮？
2. 按 token 裁剪历史的三条规则？
3. 为什么消息一条一行，而不是整个会话存一个 JSONB 数组？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 无状态 API | Chat Completions 每次请求都是独立的，模型不会替你保存上一轮，历史要自己带上 |
| 会话 conversation | 一次对话的容器：属于哪个租户、哪个用户、标题、摘要 |
| 消息 message | 会话里的一条记录，role 是 system / user / assistant / tool 之一 |
| 轮 turn | 一条 user 消息加上它引出的 assistant 回复和 tool 结果，裁剪时按轮整体保留或丢弃 |
| token 预算 | 这次请求允许输入多少 token = 上下文窗口 − 输出预留 − 安全余量 |

#### 1. 模型为什么"不记事"

它像 React 的纯函数组件：每次渲染都要把全部 props 传进去，组件自己不保存上次的 props。messages 数组就是这份 props，每一轮你都要把 system + 历史 + 新问题重新拼好发出去。历史越长，每次请求越贵、越慢。

#### 2. 表怎么设计

```
CREATE TABLE conversations (
  id BIGSERIAL PRIMARY KEY, tenant_id TEXT, user_id BIGINT,
  title TEXT, summary TEXT, created_at TIMESTAMPTZ);
CREATE TABLE messages (
  id BIGSERIAL PRIMARY KEY, conversation_id BIGINT,
  role TEXT, content TEXT, tool_calls JSONB, tool_call_id TEXT,
  tokens INT, created_at TIMESTAMPTZ);
CREATE INDEX ON messages (conversation_id, id);
```

消息一条一行，追加就是 INSERT，不会并发覆盖，可以分页加载，按自增 id 排序最稳。

#### 3. 裁剪的三条铁律

- **system 永远保留**；**最新的用户问题必须保留**。
- **按轮整体取舍**：从最新一轮往回装，装不下就停。
- **tool 调用和 tool 结果必须成对**：只留 tool 消息、前面发起调用的 assistant 消息被切掉，OpenAI 兼容接口会直接返回 400。

今天代码的预算 100 时全部保留；预算 70 时留下 system、turn2、turn3；预算 40 时只剩 system 和最新问题。库里一条都不删，删的只是"这次发给模型的那份"。

**面试这样答：**模型接口是无状态的，历史要后端每次拼好发过去。库里消息一条一行存全量，每次请求按 token 预算从最新一轮往回按轮装；system 永远保留、最新问题必须保留、tool_calls 和 tool 结果必须成对，否则接口 400。裁剪只影响发给模型的那份，数据库原文不删。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day155Trim.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 155        # 打开这一天
node study-days/day.js 155 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day155Trim.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day155Trim {
    record Msg(String role, String content, int tokens) {}
```

#### 第 3 段 · 原文件第 6～21 行

```java
    static List<Msg> trim(List<Msg> all, int budget) {
        Msg system = all.get(0);
        List<List<Msg>> turns = new ArrayList<>();
        List<Msg> cur = null;
        for (int i = 1; i < all.size(); i++) {
            Msg m = all.get(i);
            if (m.role().equals("user")) { cur = new ArrayList<>(); turns.add(cur); }
            cur.add(m);
        }
        int used = system.tokens();
        List<List<Msg>> keep = new ArrayList<>();
        for (int i = turns.size() - 1; i >= 0; i--) {
            int t = turns.get(i).stream().mapToInt(Msg::tokens).sum();
            if (i == turns.size() - 1 || used + t <= budget) {
                keep.add(0, turns.get(i));
                used += t;
```

#### 第 4 段 · 原文件第 22～28 行

```java
            } else break;
        }
        List<Msg> out = new ArrayList<>();
        out.add(system);
        for (List<Msg> t : keep) out.addAll(t);
        return out;
    }
```

#### 第 5 段 · 原文件第 30～45 行

```java
    public static void main(String[] args) {
        List<Msg> all = List.of(
            new Msg("system", "你是 YokeAgent 助手", 20),
            new Msg("user", "查订单 A1024", 10),
            new Msg("assistant", "tool_call: queryOrder", 10),
            new Msg("tool", "status=PAID", 15),
            new Msg("assistant", "订单已支付", 10),
            new Msg("user", "那能退款吗", 10),
            new Msg("assistant", "30 天内可退", 10),
            new Msg("user", "怎么退", 10));
        for (int budget : new int[]{100, 70, 40}) {
            List<String> roles = trim(all, budget).stream().map(Msg::role).toList();
            System.out.println("budget=" + budget + " roles=" + roles);
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
budget=100 roles=[system, user, assistant, tool, assistant, user, assistant, user]
budget=70 roles=[system, user, assistant, user]
budget=40 roles=[system, user]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

预算 70 时，发给模型的角色列表是？

- A. [system, user, assistant, tool, assistant, user, assistant, user]
- B. [system, user, assistant, user]
- C. [system, user]

<details><summary>答案与解析</summary>

**正确答案：B**。system 20 + 最新一轮 10 + turn2 20 = 50 ≤ 70；turn1 45 放不下，整体丢弃。

</details>

### 2. 先作答

裁剪时只保留了 role=tool 的消息，前面发起调用的 assistant 被切掉，会怎样？

- A. 没有影响
- B. 模型自动忽略这条 tool 消息
- C. OpenAI 兼容接口直接返回 400：tool 消息必须跟在带 tool_calls 的 assistant 后面

<details><summary>答案与解析</summary>

**正确答案：C**。tool 消息必须和发起它的 assistant tool_calls 成对出现。

</details>

### 3. 先作答

消息表用什么字段决定消息顺序最稳？

- A. 自增主键 id
- B. content 字母序
- C. created_at

<details><summary>答案与解析</summary>

**正确答案：A**。自增 id 单调递增，created_at 可能同毫秒冲突。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 模型为什么"记得"上一轮？</summary>

它不记得。接口无状态，后端每次把 system + 历史 + 新问题拼成 messages 重新发过去。

</details>

<details><summary>2. 按 token 裁剪历史的三条规则？</summary>

system 永远保留；最新用户问题必须保留；其余从最新一轮往回按轮整体装，tool_calls 和 tool 结果成对保留。

</details>

<details><summary>3. 为什么消息一条一行，而不是整个会话存一个 JSONB 数组？</summary>

追加就是 INSERT，不会并发覆盖；可以分页加载；按 id 排序稳定。

</details>

## 动手任务

1. 运行代码，把预算改成 50，观察保留的角色。
2. 把 tool 消息的 tokens 改成 30，看预算 70 时还能不能保留 turn2。
3. 写出 messages 表的 5 个必要字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 应用后端面试官。一次问一个问题：多轮对话怎么存、怎么按预算裁剪、tool 消息为什么要成对、上下文窗口怎么算预算。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 155 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day154](../Day154/README.md) ｜ [总目录](../INDEX.md) ｜ [Day156 →](../Day156/README.md)
