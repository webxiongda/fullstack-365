# Day 133 · 复盘日：MCP（闭卷 + 模拟面试）

> 第 19 周 · MCP ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-25（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 19 周 MCP：能画出 Host / Client / Server 架构和一次调用的报文流程，讲清三种能力、Server 写法、Client 接入、两种传输和鉴权

**为什么值得学**：MCP 是 Agent 岗位 JD 里出现频率很高的关键词，面试官常从"MCP 是什么"一路追问到"远程 Server 怎么鉴权、第三方 Server 安不安全"；这周的内容要能连起来讲

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 用 30 秒讲清 MCP
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**全程先闭卷**：

1. **10 分钟**：白纸画出 YokeAgent（Host）→ McpHub → 2 个 Client → 知识库 Server（stdio）和远程 Server（Streamable HTTP）的架构，在箭头上标出 initialize、tools/list、tools/call 和鉴权头。
2. **15 分钟**：做下面的周测，再到"复习"页过本周回忆卡。
3. **15 分钟**：对照知识地图，每天用一句话说出核心点，说不出来的标红。
4. **40 分钟**：到"面试"页先选 **Agent 架构** 做一轮（重点讲 MCP 和 Tool Registry 的关系），再选 **项目深挖** 讲 M19。
5. **20 分钟**：写周复盘文档，补完 M19 没做完的验收项。

#### 第 19 周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 127 协议与角色 | Host / Client / Server 职责；JSON-RPC 请求、响应、通知；initialize → initialized → list → call；协议错误和 isError 的区别 | 以为模型直接连 Server；以为 MCP 替代了 Function Calling |
| 128 三种能力 | Tool 模型控制、Resource 应用控制、Prompt 用户控制；资源模板；annotations 只是提示 | 文档内容只做成 Resource，模型用不上；相信第三方的只读标注 |
| 129 写 Server | MCPServer 装饰器、类型注解生成 Schema、lifespan + Context、ToolError 与未预期异常、Client(server) 进程内测试 | 照 v1 教程导入 FastMCP；@server.tool 忘了加括号；未预期异常把内部信息暴露给模型 |
| 130 接入 Agent | list_tools → 加前缀 → inputSchema 当 parameters；按前缀路由 call_tool；错误回填；AsyncExitStack 管连接 | 工具名用 "/" 分隔被模型 API 拒绝；一个 Server 起不来导致整个 Agent 起不来 |
| 131 传输与鉴权 | stdio vs Streamable HTTP；有状态 / 无状态；401 + 资源元数据 → OAuth 拿 token → 403 scope；env 隔离；禁止 token 透传 | stdio 往 stdout 打日志；tenant 从参数取；把用户 token 转发给下游 |
| 132 M19 | kb Server（2 tool + 1 resource）+ 配置驱动的 McpHub + 第三方 Server + Inspector 验证 | 第三方工具默认直接执行；没固定第三方包版本 |

#### 一张表串起本周

| 问题 | 一句话答案 |
| --- | --- |
| MCP 解决什么 | 工具接入标准化，N×M 变 N+M |
| 模型怎么用 MCP 工具 | Host 转成 tools 给模型，模型返回 tool_calls，Host 用 Client 调用 |
| 工具报错怎么办 | 放在 isError 结果里回填，模型自己修正 |
| 本地还是远程 | 本地工具 stdio，共享和多租户用 Streamable HTTP + OAuth |
| 安全底线 | 权限控制在 Host；第三方描述和标注不可信；不透传 token；租户从 token 取 |

#### 模拟面试建议

第一轮选 **Agent 架构**：准备"手写 Tool Registry 和 MCP 是什么关系、为什么两个都要"的 1 分钟回答。第二轮选 **项目深挖**，讲 M19，重点准备"接第三方 Server 的安全风险"和"多租户怎么改"。时间够再选 **系统设计**，题目：设计一个给 20 个租户共享的 MCP 工具平台。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

一次 MCP 会话里，客户端发出的第一条消息是？（握手时代的版本）

- A. tools/list
- B. initialize
- C. notifications/initialized

<details><summary>答案与解析</summary>

**正确答案：B**。先 initialize 协商版本和能力，收到结果后再发 initialized 通知，之后才能 list / call。

</details>

### 2. 先作答

下面哪个最适合做成 MCP Prompt？

- A. 按关键词检索文档
- B. "把这篇文档总结成 3 句话并标注引用"的模板，用户用 /summarize 触发
- C. 当前知识库的文档总数

<details><summary>答案与解析</summary>

**正确答案：B**。用户主动触发的提示词模板是 Prompt；检索是 Tool；统计数据是 Resource。

</details>

### 3. 先作答

工具函数里抛了未预期的 KeyError，mcp 2.3.0 返回给模型的是？

- A. 完整异常信息和堆栈
- B. isError: true，只有 "Error executing tool 工具名"
- C. JSON-RPC error，Agent 崩溃

<details><summary>答案与解析</summary>

**正确答案：B**。未预期异常按崩溃处理，不外传细节；预期内的失败才用 ToolError 写清原因。

</details>

### 4. 先作答

Agent 接了 kb 和 web 两个 Server，都有 search 工具，模型返回 tool_calls 的 name 是 "web__search"，Host 怎么处理？

- A. 随机选一个 Server
- B. 按 "__" 拆出前缀 web，交给 web 的 Client 调用 search
- C. 报错，工具名不合法

<details><summary>答案与解析</summary>

**正确答案：B**。前缀既做命名空间也做路由。

</details>

### 5. 先作答

远程 MCP Server 收到没有 Authorization 头的请求，应该返回？

- A. 403
- B. 401，并在 WWW-Authenticate 里给出受保护资源元数据地址
- C. 200 但不返回工具

<details><summary>答案与解析</summary>

**正确答案：B**。客户端靠这份元数据找到授权服务器去拿 token。

</details>

### 6. 先作答

多租户的远程知识库 Server，tenant_id 应该从哪里取？

- A. 工具参数
- B. 请求里的 access token（claims）
- C. 让模型从对话里推断

<details><summary>答案与解析</summary>

**正确答案：B**。参数和对话都可能被篡改或注入，只有校验过的 token 可信。

</details>

### 7. 先作答

M19 要证明"第三方 Server 接入不改 Agent 代码"，最有说服力的证据是？

- A. 口头说明
- B. 接入前后的提交 diff 只有 mcp.json，且工具列表多了新工具并调用成功
- C. 截图 Agent 的代码

<details><summary>答案与解析</summary>

**正确答案：B**。可验证的证据比描述更有说服力，面试时也这样讲。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用 30 秒讲清 MCP</summary>

AI 应用接入工具和上下文的开放协议：Host 管理 Client，Client 和 Server 一对一，用 JSON-RPC 先握手再 list / call；Tool 模型控制、Resource 应用控制、Prompt 用户控制；本地用 stdio，远程用 Streamable HTTP + OAuth。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

以为模型直接连 Server；照 v1 教程导入 FastMCP；把 tenant 或用户 token 当参数传或透传给下游。（写出你自己的版本）

</details>

## 动手任务

在 `yoke-agent/docs/review/week19.md` 写周复盘并 push：① 本周周测和模拟面试的错题（错在哪 + 正确说法）；② 一张 Mermaid 图：Host、McpHub、Client、kb Server（stdio）、远程 Server（Streamable HTTP + OAuth）；③ 用自己的话写"Tool Registry 和 MCP 的关系"，200 字以内；④ M19 验收完成情况；⑤ 下周学 LangGraph 前，列出你手写 Agent Loop 里最难维护的 3 个地方（下周会用状态图解决）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位武汉 AI Agent 平台团队的面试官，现在对我做 20 分钟的 MCP 专题模拟面试。背景：我用 mcp 2.3.0 写了知识库 MCP Server，自研 Agent 通过 McpHub 按配置接入多个 Server，了解 stdio / Streamable HTTP 和 OAuth 鉴权。请从"MCP 是什么、和 Function Calling 的关系"开始，逐步深入到三种能力的取舍、工具错误处理、多 Server 路由、远程鉴权和租户隔离、第三方 Server 的安全风险，每个话题追问 2～3 层。一次只问一个问题，不要替我回答，最后按"概念准确 / 工程细节 / 安全意识"三项各打 10 分并给出改进建议。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day132](../Day132/README.md) ｜ [总目录](../INDEX.md) ｜ [Day134 →](../Day134/README.md)
