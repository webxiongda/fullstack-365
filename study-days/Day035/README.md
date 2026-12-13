# Day 035 · 复盘日：FastAPI 入门（闭卷 + 模拟面试）

> 第 5 周 · FastAPI 入门 ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-17（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 5 周 FastAPI：先测再看，能用 30 秒讲清路由、参数、依赖注入、错误处理和生命周期

**为什么值得学**：FastAPI 是 Python 后端岗和 AI 应用岗的必考框架；复盘日用模拟面试检查"会写"能不能变成"会讲"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 用一句话讲清 FastAPI 的依赖注入
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，不学新内容，**先不要翻笔记**：

1. **10 分钟**：白纸闭卷画一张"一个请求在 FastAPI 里经过了什么"的图，从 Uvicorn 收到请求画到返回响应。
2. **15 分钟**：做下面的周测，再到"复习"页把本周卡片过一遍。
3. **15 分钟**：对照第 29～33 天和下面的知识地图，找出漏掉和做错的。
4. **30 分钟**：到"面试"页选 **Python 后端**做一轮模拟面试，重点让面试官追问依赖注入和错误处理。
5. **10 分钟**：把 M5 的分层架构用 1 分钟讲给自己听（录音），再写周复盘。

#### 本周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 29 | FastAPI = Starlette + Pydantic；APIRouter；路由按注册顺序匹配；def 进线程池，async def 跑事件循环 | 固定路径写在参数路径后面；async def 里调用 time.sleep / requests |
| 30 | 参数来源三条规则；Annotated + Query / Path 约束；In / Out 模型分离；422 的 loc | 以为 "20" 会被拒绝（实际被宽松转换）；分页没上限；敏感字段原样返回 |
| 31 | Depends 依赖树；同请求缓存；yield 依赖清理；dependency_overrides | override 的 key 写成别名；value 写成类名导致每次新实例 |
| 32 | 四类异常 handler；{code, message}；中间件洋葱，后注册在外层 | 只注册 fastapi.HTTPException 接不住路由 404；500 兜底不经过自定义中间件 |
| 33 | lifespan 管进程级资源；CORS 预检；OpenAPI 生成前端类型 | TestClient 不用 with；以为 CORS 能拦住请求；带凭据时写 * |
| 34 | router → service → repository；Protocol 定存储接口；测试隔离 | router 里直接改存储；PATCH 没用 exclude_unset |

#### 请求的完整路径（白纸图的参考答案）

```
Uvicorn 收到请求
  → ServerErrorMiddleware（Exception 兜底在这里）
  → 你的中间件和 CORSMiddleware（按注册顺序，后注册的在外层）
  → ExceptionMiddleware（HTTPException / AppError 的 handler 在这里）
  → 路由匹配（不匹配 → 404 / 405）
  → 解析并校验参数（失败 → RequestValidationError → 422）
  → 解析依赖树（yield 依赖执行到 yield）
  → 执行路由函数 → 按 response_model 过滤序列化
  → yield 依赖的清理代码 → 响应从里往外穿过中间件
```

#### 怎么判断自己真的掌握了

- 周测 6 题对 5 题以上，错题能说出原因。
- 能不看代码说清"为什么 500 响应里没有 Request ID"。
- 能用 1 分钟讲 M5：分了几层、每层干什么、测试怎么隔离、下周换数据库改哪里。

#### 模拟面试建议

去"面试"页选 **Python 后端**。本周重点练两类问题：一是对比题（FastAPI 和 Express / NestJS / Flask 的区别），用你的前端经验答，这是你的优势；二是原理题（依赖注入怎么解析、异常在哪一层被处理），先给结论再画链路。答不出的题记成"知识点：正确答案"，会自动变成复习卡。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
@app.get("/agents/{agent_id}")  # agent_id: int，先注册
@app.get("/agents/me")          # 后注册
GET /agents/me 返回？
```

- A. 200
- B. 422
- C. 404

<details><summary>答案与解析</summary>

**正确答案：B**。第 29 天：先注册先匹配，me 被当成 int 解析失败，返回 422。

</details>

### 2. 看代码，猜输出

```python
def list(page: int = 1, body: AgentIn = ...)
body 从哪里来？
```

- A. 查询参数
- B. 请求体

<details><summary>答案与解析</summary>

**正确答案：B**。第 30 天：类型是 Pydantic 模型的参数来自请求体。

</details>

### 3. 看代码，猜输出

```python
依赖 A 和路由都依赖 get_session（yield 依赖）。
一次请求打开几次会话？
```

- A. 1 次
- B. 2 次

<details><summary>答案与解析</summary>

**正确答案：A**。第 31 天：同一请求内依赖结果缓存复用。

</details>

### 4. 看代码，猜输出

```python
先注册中间件 X，再注册中间件 Y。
响应返回时，谁最后处理响应？
```

- A. X
- B. Y

<details><summary>答案与解析</summary>

**正确答案：B**。第 32 天：后注册的 Y 在最外层，最先拿到请求，也最后拿到响应。

</details>

### 5. 先作答

TestClient(app) 不用 with，lifespan 会执行吗？

- A. 会
- B. 不会

<details><summary>答案与解析</summary>

**正确答案：B**。第 33 天：只有 with TestClient(app) 才会触发启动和关闭。

</details>

### 6. 先作答

陌生源的简单 GET 请求，CORS 不允许。服务端的接口代码会执行吗？

- A. 会
- B. 不会

<details><summary>答案与解析</summary>

**正确答案：A**。第 33 天：CORS 只限制浏览器读取响应，请求本身照常到达服务器。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用一句话讲清 FastAPI 的依赖注入</summary>

用 Depends 声明，调用路由前按依赖树解析，同请求缓存，yield 依赖负责清理，测试用 dependency_overrides 替换。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

路由顺序导致 422、只注册 fastapi.HTTPException 接不住路由 404、TestClient 不用 with 不触发 lifespan。（写出你自己的版本）

</details>

## 动手任务

在 YokeAgent 仓库写 `docs/weekly/week05.md`：① 本周掌握了什么（用自己的话画出请求链路）；② 周测和模拟面试错了哪些、为什么；③ M5 完成情况和还没做完的部分；④ 下周目标：接入 PostgreSQL。push 到 GitHub。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位武汉 AI 公司的 Python 后端面试官，我是 7 年前端转 AI 全栈，刚学完一周 FastAPI 并完成了一个分层的 Agent 增删改查服务。请对我做 20 分钟模拟面试：先让我 1 分钟介绍这个服务的架构，然后围绕路由匹配、参数校验、依赖注入、统一错误处理、中间件顺序、lifespan 和 CORS 追问，每次只问一个问题，根据我的回答往深处追问两层。结束后按"知识准确性、表达结构、深度"三项各打 10 分制分数，列出我答得最弱的 3 个点，不要在面试过程中给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day034](../Day034/README.md) ｜ [总目录](../INDEX.md) ｜ [Day036 →](../Day036/README.md)
