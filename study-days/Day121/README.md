# Day 121 · Tool Calling 完整调用链

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-20（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 Tool Calling 的完整两轮调用链，并能在 Java 里模拟“模型选工具 → 执行 → 结果回填 → 模型总结”

**为什么值得学**：Agent 的核心机制就是工具调用；面试必问“一次工具调用发了几次请求、参数怎么校验、结果怎么回传”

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
- `node study-days/day.js 121`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 121 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 121 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 121 天：Tool Calling 完整调用链」，阶段目标：说清 Tool Calling 的完整两轮调用链，并能在 Java 里模拟“模型选工具 → 执行 → 结果回填 → 模型总结”。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Tool Calling 完整链路是哪几步？
2. 未知工具名怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Tool Calling | 模型返回“要调用哪个工具、参数是什么”，应用执行后再把结果发回模型 |
| tool_call | 模型输出里的结构化工具调用请求 |
| tool 消息 | 工具执行结果回填给模型的消息 |
| 工具白名单 | 只允许模型调用注册过的工具 |
| 两轮请求 | 第一轮模型选工具，第二轮把结果给模型生成最终回答 |

#### 1. 完整链路

用户提问 → 模型返回 `tool_call(name, args)` → Java 校验参数、执行本地工具 → 把结果作为 `tool` 消息再次发给模型 → 模型生成最终回答。一次工具调用至少两轮模型请求。

#### 2. 为什么要工具白名单

模型可能编造不存在的工具名。Java 侧维护 `Map`，不认识的名字直接返回 `UNKNOWN_TOOL`，不能让异常冒泡。

#### 3. 代码里看什么

今天的 `fakeLlm` 只做两件事：需要查订单就返回 `queryOrder`，否则返回 null 直接回答。看 `main` 里两轮消息怎么串起来。

**面试这样答：**Tool Calling 是两轮请求：第一轮模型返回工具名和参数，我在 Java 侧用白名单和 Schema 校验后执行，把结果作为 tool 消息回传，第二轮模型生成最终回答；未知工具、超时和异常都回传结构化错误。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day121ToolCall.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 121        # 打开这一天
node study-days/day.js 121 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day121ToolCall.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day121ToolCall {
    record ToolCall(String name, Map<String, String> args) {}
```

#### 第 3 段 · 原文件第 6～8 行

```java
    static ToolCall fakeLlm(String user) {
        return user.contains("订单") ? new ToolCall("queryOrder", Map.of("orderId", "A1024")) : null;
    }
```

#### 第 4 段 · 原文件第 10～13 行

```java
    static String execute(ToolCall call) {
        if (!call.name().equals("queryOrder")) return "{\"error\":\"UNKNOWN_TOOL\"}";
        return "{\"orderId\":\"" + call.args().get("orderId") + "\",\"status\":\"PAID\"}";
    }
```

#### 第 5 段 · 原文件第 15～28 行

```java
    public static void main(String[] args) {
        for (String user : List.of("帮我查订单 A1024", "今天天气怎么样")) {
            System.out.println("user: " + user);
            ToolCall call = fakeLlm(user);
            if (call == null) {
                System.out.println("assistant: 直接回答，不调用工具");
                continue;
            }
            System.out.println("assistant -> tool_call: " + call.name() + call.args());
            System.out.println("tool -> " + execute(call));
            System.out.println("assistant -> 第二轮汇总: 订单 A1024 已支付");
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
user: 帮我查订单 A1024
assistant -> tool_call: queryOrder{orderId=A1024}
tool -> {"orderId":"A1024","status":"PAID"}
assistant -> 第二轮汇总: 订单 A1024 已支付
user: 今天天气怎么样
assistant: 直接回答，不调用工具
```

## 自测题（先作答，再点开答案）

### 1. 先作答

一次 Tool Calling 通常需要几轮模型请求？

- A. 1 轮
- B. 2 轮：选工具 + 汇总结果
- C. 不需要模型请求

<details><summary>答案与解析</summary>

**正确答案：B**。模型先返回工具调用，应用执行后再发一轮让模型生成最终回答。

</details>

### 2. 先作答

模型返回了没注册的工具名，Java 侧应该？

- A. 直接执行反射调用
- B. 返回 UNKNOWN_TOOL 错误给模型
- C. 崩溃重启

<details><summary>答案与解析</summary>

**正确答案：B**。工具白名单挡住未知工具，错误结构化回传，不能任意执行。

</details>

### 3. 先作答

工具参数为什么要在 Java 侧校验？

- A. 模型可能编造/类型错
- B. 减少模型调用次数
- C. 让日志更好看

<details><summary>答案与解析</summary>

**正确答案：A**。模型参数不可信，执行前必须校验。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Tool Calling 完整链路是哪几步？</summary>

模型返回 tool_call → Java 校验并执行 → 结果作为 tool 消息回传 → 模型生成最终回答。

</details>

<details><summary>2. 未知工具名怎么处理？</summary>

工具白名单拦截，返回 UNKNOWN_TOOL 结构化错误给模型，不执行。

</details>

## 动手任务

1. 运行代码，观察“查订单”和“普通问题”两条输出。
2. 新增一个 `queryCoupon` 工具，让含“优惠券”的问题走它。
3. 写出第二轮发给模型的消息包含哪些字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Agent 面试官。请围绕 Tool Calling 一次问一个问题：两轮请求分别发什么、参数怎么校验、未知工具怎么办、结果太长怎么裁剪。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 121 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day120](../Day120/README.md) ｜ [总目录](../INDEX.md) ｜ [Day122 →](../Day122/README.md)
