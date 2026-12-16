# Day 115 · MCP 协议：Host / Client / Server

> 第 17 周 · Agent 与 MCP（Java 视角） ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-14（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出 MCP 的 initialize / tools/list / tools/call 三类 JSON-RPC 消息，讲清 MCP 和 Function Calling 的关系

**为什么值得学**：MCP 是 2025 年起 AI 应用岗的高频新题："MCP 解决什么问题、和 Function Calling 什么关系、协议长什么样"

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
- `node study-days/day.js 115`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 115 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 115 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 115 天：MCP 协议：Host / Client / Server」，阶段目标：能写出 MCP 的 initialize / tools/list / tools/call 三类 JSON-RPC 消息，讲清 MCP 和 Function Calling 的关系。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. MCP 解决什么问题？
2. MCP Server 提供哪三类能力？
3. 协议错误和工具错误怎么区分？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| JSON-RPC 2.0 | 用 JSON 描述"调哪个方法、传什么参数"的远程调用格式 |
| -32700 | Parse error：收到的不是合法 JSON |
| -32601 | Method not found：方法名不存在 |
| -32602 | Invalid params：方法存在但参数不对，含工具名不存在 |

**结论**：MCP（Model Context Protocol）是 Anthropic 在 2024 年底发布的开放协议，把"AI 应用怎么接入外部工具和数据"标准化。工具方写一个 MCP Server，所有支持 MCP 的客户端（Claude Desktop、Cursor、Kiro 等）都能直接用，不用每个应用各接一遍。类比前端熟悉的 **LSP**：一个 TypeScript 语言服务，VS Code 和 Vim 都能用。

**三个角色**：**Host** 是 AI 应用本身（比如 IDE）；**Client** 是 Host 里和某个 Server 一对一的连接；**Server** 对外提供能力。

| Server 能力 | 是什么 | 谁决定用 |
| --- | --- | --- |
| tools | 可执行的函数，可能有副作用 | 模型决定调用 |
| resources | 只读数据（文件、表结构） | 应用决定读取 |
| prompts | 预设的提示词模板 | 用户选择 |

**消息格式是 JSON-RPC 2.0**，只有三种消息：

- **请求**：`{ jsonrpc, id, method, params }`，必须回复；
- **响应**：`{ jsonrpc, id, result }` 或 `{ jsonrpc, id, error: { code, message } }`，id 和请求对应；
- **通知**：没有 id，对方**不回复**，比如 `notifications/initialized`。

**一次完整会话**：`initialize`（双方协商协议版本、声明能力 capabilities）→ 客户端发 `notifications/initialized` → `tools/list` 拿到工具名、描述和参数 `inputSchema` → `tools/call` 带 `name` 和 `arguments` 调用，结果放在 `result.content` 数组里。

**错误分两层**（面试加分点）：方法不存在、参数不对是**协议错误**，走 JSON-RPC 的 error（-32601、-32602）；工具执行失败（城市不存在、接口超时）是**业务结果**，正常返回 result，用 `isError: true` 标记，这样模型能看到错误并自己纠正。

**工具名不存在算哪类**：也返回 -32602。方法 `tools/call` 本身是存在的（不存在才是 -32601），错的是参数 `params.name`，MCP 规范的示例也是这样返回。**-32700** 是 Parse error：收到的内容根本不是合法 JSON，连是哪个方法都解析不出来。

**传输层**：本地用 **stdio**（Host 启动 Server 子进程，每行一条 JSON）；远程用 **Streamable HTTP**（2025-03-26 版起替代旧的 HTTP + SSE 方案）。

**和 Function Calling 的关系**：Function Calling 是"模型 ↔ 你的应用"之间表达"我要调工具"的格式；MCP 是"你的应用 ↔ 工具提供方"之间发现和调用工具的协议。Host 把 tools/list 拿到的工具转成 Function Calling 的 tools 参数发给模型，模型返回 tool_calls，Host 再转成 tools/call 发给 Server。两者配合，不是替代。

**版本说明**：本课按 2025-06-18 版规范的生命周期演示。MCP 还在快速迭代，后续版本对握手流程和元数据字段有调整，具体字段、错误码**以 modelcontextprotocol.io 官方规范为准**。示例里的 -32002"未初始化"是自定义错误码，仅作示意。

**面试这样答：**MCP 是把 AI 应用接入工具和数据标准化的开放协议，分 Host、Client、Server 三个角色，Server 提供 tools、resources、prompts 三类能力。消息用 JSON-RPC 2.0，先 initialize 协商版本和能力，再 tools/list 发现工具、tools/call 调用；协议错误走 JSON-RPC error，工具执行失败用 isError 返回给模型。传输有 stdio 和 Streamable HTTP。它和 Function Calling 是配合关系：Function Calling 管模型怎么表达调用，MCP 管应用怎么发现和调用外部工具。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `mcp.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 115        # 打开这一天
node study-days/day.js 115 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node mcp.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const tools` |
| 13 | `function handle` |
| 44 | `function send` |

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～10 行

```javascript
// 纯 Node 模拟 MCP：客户端和服务端之间传的都是 JSON-RPC 2.0 消息
// 字段以 MCP 官方规范（modelcontextprotocol.io）为准，这里按 2025-06-18 版的生命周期演示
const tools = {
  get_weather: {
    description: '查询城市气温',
    inputSchema: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] },
    run: ({ city }) => ({ 深圳: '28°C', 北京: '12°C' })[city],
  },
}
let initialized = false
```

#### 第 2 段 · 原文件第 12～27 行

```javascript
// 服务端：按 method 分发；没有 id 的是通知（notification），不回复
function handle(msg) {
  const ok = result => ({ jsonrpc: '2.0', id: msg.id, result })
  const err = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } })
  switch (msg.method) {
    case 'initialize':
      return ok({
        protocolVersion: '2025-06-18', // 版本协商：服务端回一个自己支持的版本
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'weather-server', version: '1.0.0' },
      })
    case 'notifications/initialized':
      initialized = true
      return null
    case 'tools/list':
      return ok({ tools: Object.entries(tools).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })) })
```

#### 第 3 段 · 原文件第 28～40 行

```javascript
    case 'tools/call': {
      if (!initialized) return err(-32002, '还没完成初始化') // 示意：-32000～-32099 是实现自定义的错误码段
      const t = tools[msg.params.name]
      if (!t) return err(-32602, `未知工具: ${msg.params.name}`) // 协议层错误
      const text = t.run(msg.params.arguments ?? {})
      // 工具执行失败不算协议错误：正常返回 result，用 isError 告诉模型
      if (!text) return ok({ content: [{ type: 'text', text: '没有这个城市的数据' }], isError: true })
      return ok({ content: [{ type: 'text', text }], isError: false })
    }
    default:
      return err(-32601, `Method not found: ${msg.method}`)
  }
}
```

#### 第 4 段 · 原文件第 42～49 行

```javascript
// 客户端：按顺序发消息，打印往返的 JSON（真实传输是 stdio 每行一条，或 Streamable HTTP）
let id = 0
function send(method, params, notify = false) {
  const msg = notify ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: ++id, method, params }
  console.log('→', JSON.stringify(msg))
  const res = handle(msg)
  console.log('←', res ? JSON.stringify(res) : '(通知，无响应)')
}
```

#### 第 5 段 · 原文件第 51～57 行

```javascript
send('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'demo-client', version: '0.1' } })
send('notifications/initialized', undefined, true)
send('tools/list', {})
send('tools/call', { name: 'get_weather', arguments: { city: '深圳' } })
send('tools/call', { name: 'get_weather', arguments: { city: '火星' } })
send('tools/call', { name: 'delete_db', arguments: {} })
send('resources/foo', {})
```

### 参考输出（你的程序最后应该打印出这些）

```text
→ {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"demo-client","version":"0.1"}}}
← {"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18","capabilities":{"tools":{"listChanged":false}},"serverInfo":{"name":"weather-server","version":"1.0.0"}}}
→ {"jsonrpc":"2.0","method":"notifications/initialized"}
← (通知，无响应)
→ {"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
← {"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"get_weather","description":"查询城市气温","inputSchema":{"type":"object","properties":{"city":{"type":"string"}},"required":["city"]}}]}}
→ {"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"get_weather","arguments":{"city":"深圳"}}}
← {"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"28°C"}],"isError":false}}
→ {"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_weather","arguments":{"city":"火星"}}}
← {"jsonrpc":"2.0","id":4,"result":{"content":[{"type":"text","text":"没有这个城市的数据"}],"isError":true}}
→ {"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"delete_db","arguments":{}}}
← {"jsonrpc":"2.0","id":5,"error":{"code":-32602,"message":"未知工具: delete_db"}}
→ {"jsonrpc":"2.0","id":6,"method":"resources/foo","params":{}}
← {"jsonrpc":"2.0","id":6,"error":{"code":-32601,"message":"Method not found: resources/foo"}}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

发送 notifications/initialized 后，为什么打印"(通知，无响应)"？

- A. 服务端出错了
- B. 它没有 id，是通知，JSON-RPC 规定通知不回复
- C. 网络丢包了

<details><summary>答案与解析</summary>

**正确答案：B**。没有 id 的消息是 notification，接收方不回复。

</details>

### 2. 先作答

tools/call 查"火星"天气，服务端返回什么？

- A. JSON-RPC error，code -32602
- B. result 里 isError: true，content 写明原因
- C. 直接断开连接

<details><summary>答案与解析</summary>

**正确答案：B**。工具执行失败属于业务结果，用 isError 告诉模型，而不是协议错误。

</details>

### 3. 先作答

MCP 和 Function Calling 的关系？

- A. MCP 取代了 Function Calling
- B. Function Calling 管模型怎么表达调用，MCP 管应用怎么发现和调用外部工具，两者配合
- C. 两者是同一个东西的不同名字

<details><summary>答案与解析</summary>

**正确答案：B**。Host 把 MCP 工具转成 Function Calling 的 tools 给模型，再把 tool_calls 转成 tools/call。

</details>

### 4. 先作答

调用不存在的方法 resources/foo，返回的错误码是？

- A. -32601
- B. -32700
- C. 404

<details><summary>答案与解析</summary>

**正确答案：A**。JSON-RPC 规定 -32601 是 Method not found；-32700 是 JSON 解析错误。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. MCP 解决什么问题？</summary>

把 AI 应用接入工具和数据标准化：工具写一次 MCP Server，所有支持 MCP 的客户端都能用。

</details>

<details><summary>2. MCP Server 提供哪三类能力？</summary>

tools（模型调用，可有副作用）、resources（只读数据）、prompts（提示词模板）。

</details>

<details><summary>3. 协议错误和工具错误怎么区分？</summary>

方法不存在、参数非法走 JSON-RPC error；工具执行失败正常返回 result，isError 为 true，让模型能看到并纠正。

</details>

## 动手任务

在 `mcp.mjs` 里：① 加一个工具 `add`，inputSchema 要求两个 number 参数 a、b；② 在 tools/call 里校验必填参数，缺参数时返回 -32602；③ 加一个 `ping` 方法，返回空对象 result `{}`（规范里用来探活）。交付：代码 + 每种情况的往返 JSON。完成后去 modelcontextprotocol.io 对照一下 tools/call 的结果字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 MCP 协议。请你扮演面试官，依次考我：MCP 的三个角色、三类能力、JSON-RPC 三种消息、initialize 握手做了什么、和 Function Calling 的关系、stdio 和 Streamable HTTP 怎么选。一次只问一个，我答完你指出不准确的地方再追问，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 115 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day114](../Day114/README.md) ｜ [总目录](../INDEX.md) ｜ [Day116 →](../Day116/README.md)
