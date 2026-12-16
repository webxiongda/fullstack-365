# Day 113 · Agent 与 ReAct 模式

> 第 17 周 · Agent 与 MCP（Java 视角） ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-12（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用"想 → 做 → 看"的循环讲清 ReAct，并手写一个带最大步数保护的 Agent 主循环

**为什么值得学**：AI 应用岗必问"Agent 和普通对话有什么区别、怎么防死循环"；所有 Agent 框架（LangChain、Spring AI、OpenAI Agents SDK）底层都是这个循环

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
- `node study-days/day.js 113`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 113 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 113 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 113 天：Agent 与 ReAct 模式」，阶段目标：能用"想 → 做 → 看"的循环讲清 ReAct，并手写一个带最大步数保护的 Agent 主循环。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. ReAct 是什么？
2. Agent 循环要有哪些护栏？
3. 模型会自己执行工具吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**结论**：Agent = 大模型 + 工具 + 循环。ReAct（Reason + Act）让模型在一个循环里交替做三件事：**想**（Thought）下一步做什么 → **做**（Action）调用一个工具 → **看**（Observation）工具返回了什么。把观察结果追加进上下文，再进入下一轮，直到模型认为信息够了，给出最终答案。

**和普通对话的区别**：普通对话一问一答，模型只能用训练时学到的知识；Agent 能查库、调接口、算数，答案建立在"现查"的事实上，也能完成多步任务。

| 组成 | 做什么 | 前端类比 |
| --- | --- | --- |
| 模型决策 | 读问题 + 历史观察，输出下一步 | reducer：(state, action) => next |
| 工具 | 名字 + 参数 JSON Schema + 实现函数 | 注册在对象上的 API 函数 |
| 循环控制器 | 你写的 while 循环：执行工具、拼接观察 | redux-saga 里的 while(true) |
| 终止条件 | 给出答案 / 超过最大步数 / 超过 token 预算 | 请求超时 |

#### 核心讲解

**真实项目怎么写**：早期 ReAct 让模型输出 "Action: weather[深圳]" 这样的文本再用正则解析，很容易解析失败。现在统一用厂商的 **Function Calling（Tool Calling）**：请求里带 `tools` 列表，模型返回结构化的 `tool_calls`，你执行后用 `role: "tool"` 的消息把结果回传。循环结构不变，只是 Action 从文本变成了 JSON。

```
while (step++ < maxSteps) {
  const res = await llm({ messages, tools })
  const call = res.tool_calls?.[0]
  if (!call) return res.content                 // 不再要工具 = 最终答案
  const out = await TOOLS[call.name](JSON.parse(call.arguments))
  messages.push(res, { role: 'tool', tool_call_id: call.id, content: out })
}
```

**注意**：模型从来不会自己执行工具，它只输出"我想调用什么"。真正执行的是你的代码，所以权限控制也必须在你这一侧做（第 117 天细讲）。

**工程上必须有的护栏**：

- **最大步数**：模型可能反复调同一个工具死循环。示例里 maxSteps=2 时直接停下，返回已知信息。
- **工具出错当观察**：工具报错不要直接抛异常结束，把错误文本喂回去，模型经常能自己换参数重试。
- **可观测**：每一步的 Thought / Action / Observation 都写 trace 日志，排查"模型为什么这么做"全靠它。
- **成本和延迟**：每一轮都要把完整历史再发一遍，步数越多越贵越慢。能一步查完的就别拆三步。

**面试这样答：**ReAct 是让大模型在循环里交替推理和行动：每一轮模型根据问题和已有观察决定调用哪个工具，程序执行工具，把结果作为 Observation 追加到上下文，再进入下一轮，直到模型给出最终答案。工程上我用 Function Calling 拿结构化的工具调用，设置最大步数和 token 预算防死循环，工具报错作为观察回传让模型自我纠正，每一步记 trace 方便排查。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ReactAgent.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 113        # 打开这一天
node study-days/day.js 113 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ReactAgent.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.function.Function;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class ReactAgent {
    // 模型每一步的决策：要么调用工具（action + input），要么给最终答案（answer）
    record Step(String thought, String action, String input, String answer) {}
```

#### 第 3 段 · 原文件第 8～16 行

```java
    // 工具注册表：名字 -> 函数，相当于前端的 { [name]: fn }
    static final Map<String, Function<String, String>> TOOLS = new LinkedHashMap<>();
    static {
        TOOLS.put("weather", city -> Map.of("深圳", "28", "北京", "12").getOrDefault(city, "未知城市"));
        TOOLS.put("calc", expr -> {
            String[] p = expr.split("-");
            return String.valueOf(Integer.parseInt(p[0].trim()) - Integer.parseInt(p[1].trim()));
        });
    }
```

#### 第 4 段 · 原文件第 18～26 行

```java
    // 用固定规则代替大模型：看已有的观察结果，决定下一步（真实项目里这里是一次 LLM 调用）
    static Step decide(String question, List<String> obs) {
        return switch (obs.size()) {
            case 0 -> new Step("要比较两地，先查深圳气温", "weather", "深圳", null);
            case 1 -> new Step("再查北京气温", "weather", "北京", null);
            case 2 -> new Step("两个数都有了，算差值", "calc", obs.get(0) + " - " + obs.get(1), null);
            default -> new Step("信息够了，直接回答", null, null, "深圳比北京高 " + obs.get(2) + " 度");
        };
    }
```

#### 第 5 段 · 原文件第 28～43 行

```java
    // ReAct 主循环：Thought → Action → Observation，直到给出答案或超过最大步数
    static String run(String question, int maxSteps) {
        List<String> obs = new ArrayList<>();
        for (int i = 1; i <= maxSteps; i++) {
            Step s = decide(question, obs);
            System.out.println("[" + i + "] Thought: " + s.thought());
            if (s.answer() != null) return s.answer();
            Function<String, String> tool = TOOLS.get(s.action());
            // 工具不存在也不抛异常，把错误当成观察结果喂回去，让模型自己纠正
            String o = tool == null ? "错误：没有工具 " + s.action() : tool.apply(s.input());
            System.out.println("    Action: " + s.action() + "(" + s.input() + ")");
            System.out.println("    Observation: " + o);
            obs.add(o);
        }
        return "超过最大步数 " + maxSteps + "，停止并返回已知信息";
    }
```

#### 第 6 段 · 原文件第 45～51 行

```java
    public static void main(String[] args) {
        System.out.println("== maxSteps = 6 ==");
        System.out.println("Final: " + run("深圳比北京高几度？", 6));
        System.out.println("== maxSteps = 2 ==");
        System.out.println("Final: " + run("深圳比北京高几度？", 2));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
== maxSteps = 6 ==
[1] Thought: 要比较两地，先查深圳气温
    Action: weather(深圳)
    Observation: 28
[2] Thought: 再查北京气温
    Action: weather(北京)
    Observation: 12
[3] Thought: 两个数都有了，算差值
    Action: calc(28 - 12)
    Observation: 16
[4] Thought: 信息够了，直接回答
Final: 深圳比北京高 16 度
== maxSteps = 2 ==
[1] Thought: 要比较两地，先查深圳气温
    Action: weather(深圳)
    Observation: 28
[2] Thought: 再查北京气温
    Action: weather(北京)
    Observation: 12
Final: 超过最大步数 2，停止并返回已知信息
```

## 自测题（先作答，再点开答案）

### 1. 先作答

run("深圳比北京高几度？", 2) 最后打印的 Final 是？

- A. 深圳比北京高 16 度
- B. 超过最大步数 2，停止并返回已知信息
- C. 抛出异常，程序退出

<details><summary>答案与解析</summary>

**正确答案：B**。两步只查到两地气温，还没算差值就到了上限，循环退出返回兜底文案。

</details>

### 2. 先作答

模型让 Agent 调用一个不存在的工具 "wether"，示例代码怎么处理？

- A. 抛异常，结束整个循环
- B. 把"错误：没有工具 wether"当成 Observation 喂回给模型
- C. 静默跳过，不告诉模型

<details><summary>答案与解析</summary>

**正确答案：B**。把错误当成观察结果回传，模型下一轮可以自我纠正。

</details>

### 3. 先作答

Function Calling 模式下，模型怎么表达"我要调用工具"？

- A. 返回一段文本，由你用正则解析
- B. 返回结构化的 tool_calls（工具名 + JSON 参数）
- C. 模型在厂商服务端直接执行了工具

<details><summary>答案与解析</summary>

**正确答案：B**。模型只输出调用意图，执行永远在你的应用里。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. ReAct 是什么？</summary>

让模型在循环里交替 Thought（推理）、Action（调工具）、Observation（看结果），直到给出最终答案。

</details>

<details><summary>2. Agent 循环要有哪些护栏？</summary>

最大步数和 token 预算防死循环；工具错误作为观察回传；每步记录 trace。

</details>

<details><summary>3. 模型会自己执行工具吗？</summary>

不会。模型只输出调用意图，工具在应用侧执行，所以权限控制也在应用侧。

</details>

## 动手任务

在 `ReactAgent.java` 里：① 加一个工具 `toF`，把摄氏温差换算成华氏温差（×9/5）；② 修改 `decide`，在算完差值后再调一次 `toF`，最终答案同时给出两种单位；③ 把第 1 步的工具名故意写成 `wether`，观察输出里 Observation 怎么变，想一想真实模型拿到这条观察后会怎么做。交付：改后的代码和运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是转全栈的高级前端，今天学了 ReAct 和 Agent 主循环。请你扮演字节 AI 应用岗的面试官，围绕"Agent 循环怎么设计、怎么防死循环、工具报错怎么办、怎么排查模型乱调工具"追问我，一次只问一个问题，等我回答后再点评并追问，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 113 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day112](../Day112/README.md) ｜ [总目录](../INDEX.md) ｜ [Day114 →](../Day114/README.md)
