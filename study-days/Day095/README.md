# Day 095 · Function Calling 原理

> 第 14 周 · LLM 原理（面试向） ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-03-25（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 Function Calling 的完整流程，能写出带步数上限、参数校验、错误回传的工具调度循环

**为什么值得学**：Agent、MCP 都建立在 Function Calling 之上；"模型是怎么调用工具的""工具调用怎么保证安全"是 AI 应用岗核心题

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：node，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `node -v`，确认 ≥ 18
- 在仓库根目录运行命令
- `.mjs` 文件直接用 node 跑，不需要构建

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 95`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 95 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 95 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `SyntaxError: Cannot use import statement outside a module` | 确认文件后缀是 .mjs，或 package.json 里 type=module |
| `ERR_MODULE_NOT_FOUND` | 检查相对路径是否带 ./ 和后缀，依赖是否安装 |
| `TypeError: Cannot read properties of undefined` | 打印上一行变量，确认对象是否为 undefined |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 95 天：Function Calling 原理」，阶段目标：说清 Function Calling 的完整流程，能写出带步数上限、参数校验、错误回传的工具调度循环。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Function Calling 的完整流程？
2. 工具调用的安全措施？
3. MCP 是什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| finish_reason | 停止原因：stop 正常结束，tool_calls 要调工具，length 超长 |
| ReAct | 思考→调工具→看结果→再思考的循环，第 113 天细讲 |
| MCP | 把工具接入标准化的协议，第 115 天细讲 |
| LSP | 编辑器和语言服务之间的标准协议，VS Code 靠它支持各种语言 |
| @Tool | Spring AI 注解，标在方法上就成为模型可调用的工具，第 102 天细讲 |

**结论**：模型**从来不会自己执行函数**。你把工具清单（名字、描述、参数 Schema）发给它，它只返回"我想调用哪个工具、参数是什么"；**你的代码**去执行，把结果作为 tool 消息塞回对话，再请求一次，直到它给出最终回答。这个循环就是最简单的 Agent。

**1. 一次完整的调用**

```
// 第 1 次请求：带上 tools
{ "model": "...", "messages": [{ "role": "user", "content": "订单 1001 到哪了" }],
  "tools": [{ "type": "function", "function": {
      "name": "get_order", "description": "按订单号查询订单状态",
      "parameters": { "type": "object", "properties": { "orderId": { "type": "string" } }, "required": ["orderId"] } } }] }

// 模型返回：finish_reason = "tool_calls"
{ "role": "assistant", "tool_calls": [{ "id": "call_1", "type": "function",
    "function": { "name": "get_order", "arguments": "{\"orderId\":\"1001\"}" } }] }

// 第 2 次请求：把 assistant 消息和工具结果都追加进去
{ "role": "tool", "tool_call_id": "call_1", "content": "{\"status\":\"已发货\"}" }
```

- `arguments` 是**字符串**，可能不是合法 JSON，也可能缺参数、类型不对，必须解析 + 校验。
- `tool_call_id` 要和请求里的 id 对上，一轮里有多个调用时靠它对应结果。
- 模型是根据 **description** 决定用哪个工具的，描述写清"什么时候用、参数是什么格式"，比改 Prompt 更管用。

**2. 控制参数**

| 参数 | 作用 |
| --- | --- |
| `tool_choice: 'auto'` | 模型自己决定调不调（默认） |
| `tool_choice: 'required'` 或指定函数名 | 强制调用，常用来做结构化抽取 |
| `parallel_tool_calls` | 一次返回多个调用（查北京和上海天气），可以用 Promise.all 并行执行 |

**3. 调度循环必须有的工程保护**

- **步数上限**：防止模型反复调用陷入死循环、烧光 Token。
- **工具白名单 + 参数校验**：未知工具、非法参数直接返回错误。
- **错误回传**：工具报错时把错误信息作为结果返回给模型，它通常会换参数重试或向用户澄清，而不是整个请求崩掉。
- **权限与确认**：工具以**当前登录用户的身份**执行，只能查自己的订单；转账、删除、发邮件这类写操作要用户二次确认。
- **超时与日志**：每次调用记录工具名、参数、耗时、结果，方便排查和计费。

**4. 和 Agent、MCP 的关系**

- **ReAct**：思考（Reason）→ 行动（Act，调用工具）→ 观察结果 → 再思考，本质就是这个循环。
- **MCP**（Model Context Protocol）：把"工具清单 + 调用"标准化成协议，工具写一次，任何支持 MCP 的客户端都能用。前端类比：像 LSP 让编辑器和语言服务解耦。
- Java 生态里 Spring AI 用 `@Tool` 注解声明方法，框架自动生成 Schema 并跑这个循环。

**面试这样答：**Function Calling 是把工具的名称、描述和参数 JSON Schema 随请求发给模型，模型判断需要时返回 tool_calls，里面有工具名和字符串形式的参数；由我们的代码解析校验参数、执行工具，再把结果用 tool 角色和对应的 tool_call_id 追加进对话发回去，循环直到模型给出最终回答。工程上要加步数上限、工具白名单、参数校验、错误回传、按用户身份做权限控制，写操作要人工确认。Agent 的 ReAct 就是这个循环，MCP 是把工具接入标准化的协议。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `toolLoop.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 95        # 打开这一天
node study-days/day.js 95 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node toolLoop.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const tools` |
| 18 | `function mockModel` |
| 49 | `const r` |

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～14 行

```javascript
// Function Calling 的本质：模型只负责"决定调哪个工具、传什么参数"，真正执行的是你的代码
// 这里用 mockModel 模拟模型的决策，重点看调度循环（不调用真实模型）
const tools = {
  get_order: {
    description: '按订单号查询订单状态',
    parameters: { type: 'object', properties: { orderId: { type: 'string' } }, required: ['orderId'] },
    run: ({ orderId }) => ({ orderId, status: '已发货', company: '顺丰' }),
  },
  get_logistics: {
    description: '按快递公司查询物流',
    parameters: { type: 'object', properties: { company: { type: 'string' } }, required: ['company'] },
    run: ({ company }) => ({ company, at: '深圳转运中心', eta: '明天' }),
  },
}
```

#### 第 2 段 · 原文件第 16～24 行

```javascript
// 模拟模型：看最后一条消息决定下一步（真实模型会根据 tools 的 description 和 parameters 自己判断）
// 返回结构和真实接口一致：tool_calls[i].function.name / .function.arguments
function mockModel(messages) {
  const last = messages.at(-1)
  if (last.role === 'user') return { tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'get_order', arguments: '{"orderId":"1001"}' } }] }
  const data = JSON.parse(last.content)
  if (data.status) return { tool_calls: [{ id: 'call_2', type: 'function', function: { name: 'get_logistics', arguments: `{"company":"${data.company}"}` } }] }
  return { content: `您的订单已发货（${data.company}），目前在${data.at}，预计${data.eta}送达。` }
}
```

#### 第 3 段 · 原文件第 26～41 行

```javascript
async function agent(question, maxSteps = 5) {
  const messages = [{ role: 'user', content: question }]
  for (let step = 1; step <= maxSteps; step++) {             // 必须有步数上限，防止死循环烧 token
    const res = mockModel(messages)
    if (!res.tool_calls) { messages.push({ role: 'assistant', content: res.content }); return { answer: res.content, steps: step, messages } }
    messages.push({ role: 'assistant', tool_calls: res.tool_calls })
    for (const call of res.tool_calls) {
      const { name, arguments: argStr } = call.function      // 和真实接口一样，从 function 字段里取
      const tool = tools[name]
      let result
      try {
        if (!tool) throw new Error('未知工具 ' + name)
        const args = JSON.parse(argStr)               // 参数是模型生成的字符串，必须解析 + 校验
        for (const k of tool.parameters.required) if (!(k in args)) throw new Error('缺少参数 ' + k)
        result = await tool.run(args)
      } catch (e) { result = { error: e.message } }           // 错误也回给模型，让它自己调整
```

#### 第 4 段 · 原文件第 42～47 行

```javascript
      console.log(`第 ${step} 步 调用 ${name}(${argStr}) → ${JSON.stringify(result)}`)
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
    }
  }
  return { answer: '步骤过多，已停止', steps: maxSteps, messages }
}
```

#### 第 5 段 · 原文件第 49～52 行

```javascript
const r = await agent('我的订单 1001 到哪了？')
console.log(`第 ${r.steps} 步 模型给出最终回答：${r.answer}`)
console.log('消息序列：' + r.messages.map(m => m.role).join(' → '))
console.log('发给模型的工具清单：' + Object.entries(tools).map(([n, t]) => `${n}(${t.parameters.required})`).join(', '))
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 步 调用 get_order({"orderId":"1001"}) → {"orderId":"1001","status":"已发货","company":"顺丰"}
第 2 步 调用 get_logistics({"company":"顺丰"}) → {"company":"顺丰","at":"深圳转运中心","eta":"明天"}
第 3 步 模型给出最终回答：您的订单已发货（顺丰），目前在深圳转运中心，预计明天送达。
消息序列：user → assistant → tool → assistant → tool → assistant
发给模型的工具清单：get_order(orderId), get_logistics(company)
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Function Calling 中，get_weather 函数是谁执行的？

- A. 大模型在云端执行
- B. 我们自己的代码执行，模型只给出函数名和参数
- C. 浏览器执行

<details><summary>答案与解析</summary>

**正确答案：B**。模型只做决策，执行权始终在应用代码手里，这也是能做权限控制的前提。

</details>

### 2. 先作答

模型返回的 tool_calls[0].function.arguments 的类型是？

- A. 对象，可以直接用
- B. JSON 字符串，要解析并校验

<details><summary>答案与解析</summary>

**正确答案：B**。可能是非法 JSON 或缺字段，一定要 try/catch 加校验。

</details>

### 3. 先作答

调度循环为什么要设最大步数？

- A. 厂商规定
- B. 防止模型反复调用工具死循环，浪费 Token 和时间
- C. 提升回答质量

<details><summary>答案与解析</summary>

**正确答案：B**。达到上限时返回兜底回答或转人工。

</details>

### 4. 先作答

工具执行抛了异常，最好的处理是？

- A. 直接给用户返回 500
- B. 把错误信息作为 tool 结果回传给模型，让它调整或向用户澄清
- C. 忽略这次调用

<details><summary>答案与解析</summary>

**正确答案：B**。模型看到"缺少参数 orderId"之类的错误，往往会主动追问用户。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Function Calling 的完整流程？</summary>

发送 tools Schema → 模型返回 tool_calls → 代码解析校验并执行 → 结果以 tool 消息带 tool_call_id 回传 → 循环到最终回答。

</details>

<details><summary>2. 工具调用的安全措施？</summary>

白名单 + 参数校验、按当前用户身份做权限、写操作二次确认、步数上限、超时和日志。

</details>

<details><summary>3. MCP 是什么？</summary>

把工具发现和调用标准化的协议，工具写一次就能被所有支持 MCP 的客户端使用。

</details>

## 动手任务

给 `toolLoop.mjs` 加一个"并行调用"场景：用户问"订单 1001 和 1002 都到哪了"，`mockModel` 一次返回两个 `get_order` 调用，循环里用 `Promise.all` 并行执行，并确保 tool 消息的 `tool_call_id` 顺序与请求一致。再加一个 `cancel_order` 工具，要求执行前检查 `confirmed: true`，否则返回错误让模型先向用户确认。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 Function Calling 和 Agent。请你扮演面试官，给我出一道设计题："设计一个能查订单、改地址、申请退款的客服 Agent"。先让我讲整体流程，再追问：工具描述怎么写、参数怎么校验、怎么防止越权改别人的订单、退款这种写操作怎么确认、死循环怎么防。一次只问一个问题，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 95 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day094](../Day094/README.md) ｜ [总目录](../INDEX.md) ｜ [Day096 →](../Day096/README.md)
