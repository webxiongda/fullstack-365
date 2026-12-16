# Day 211 · FastAPI 第一个接口与路由

> 第 31 周 · FastAPI 入门 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-19（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 FastAPI 写出第一个接口，会用 APIRouter 拆路由，并用 TestClient 在脚本里调接口

**为什么值得学**：YokeAgent 的所有能力最后都要以 HTTP 接口暴露给前端和其他服务；面试官常让你拿 FastAPI 和 Express / NestJS 做对比

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 211`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 211 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 211 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 211 天：FastAPI 第一个接口与路由」，阶段目标：用 FastAPI 写出第一个接口，会用 APIRouter 拆路由，并用 TestClient 在脚本里调接口。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. FastAPI 由哪两个库撑起来？
2. async def 和 def 的接口有什么区别？
3. APIRouter 是干什么的？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| FastAPI | Python 的 Web 框架，用类型注解声明参数，自动校验、自动出文档 |
| ASGI | Python 异步 Web 服务的接口标准，框架和服务器靠它对接，类似 Node 的 http.createServer 回调约定 |
| Uvicorn | 运行 ASGI 应用的服务器进程，相当于 node server.js 里真正监听端口的那部分 |
| 路径操作 path operation | "方法 + 路径 + 处理函数"的组合，就是 Express 里的一条路由 |
| APIRouter | 可以单独写在一个文件里的一组路由，最后挂到 app 上，等于 express.Router() |
| TestClient | 不用真的起服务，直接在代码里给 app 发请求，类似 supertest |

**先说结论**：FastAPI = Starlette（负责 HTTP、路由、中间件）+ Pydantic（负责校验和序列化）+ 类型注解驱动。你在函数签名里写清参数类型，它就自动完成解析、校验、报错和 OpenAPI 文档，这几样在 Express 里要分别装 zod、swagger-jsdoc 才能拼出来。

#### 和你熟悉的框架对照

| 事情 | Express | Hono | NestJS | FastAPI |
| --- | --- | --- | --- | --- |
| 定义路由 | app.get('/x', fn) | app.get('/x', c => ...) | @Get() 装饰器 | @app.get("/x") 装饰器 |
| 参数校验 | 自己接 zod / joi | @hono/zod-validator | class-validator + DTO | 类型注解 + Pydantic，内置 |
| 接口文档 | 手写或插件 | @hono/zod-openapi | @nestjs/swagger | 内置，/docs 直接看 |
| 依赖注入 | 没有 | 没有（靠 c.set） | 完整的 IoC 容器 | Depends，轻量函数式 |
| 拆模块 | express.Router() | new Hono() + route() | Module | APIRouter + include_router |

NestJS 的写法和 FastAPI 最像，都是"装饰器 + 类型"。区别是 FastAPI 没有 Module / Provider 那一套，依赖注入只是一个函数参数，学习成本低很多。

#### 真正启动服务

```
uv add fastapi uvicorn
uv run uvicorn main:app --reload --port 8000   # main.py 里的 app 对象
# 浏览器打开 http://127.0.0.1:8000/docs 看自动生成的接口文档
```

`main:app` 的意思是"main 模块里叫 app 的变量"，`--reload` 相当于 nodemon。今天的代码用 TestClient 直接调接口，不需要起服务。运行时 stderr 可能出现一行 StarletteDeprecationWarning（提示改装 httpx2），不影响结果。

#### 四个要点

- **返回值自动转 JSON**：直接 return dict / list / Pydantic 模型，FastAPI 帮你序列化，不用 res.json()。
- **路由按注册顺序匹配**：`/agents/me` 必须写在 `/agents/{agent_id}` 前面，否则 me 会被当成 id，因为声明了 int，结果是 422 而不是你想要的接口。Express 也是先注册先匹配，同一个坑。
- **404 和 405 的区别**：路径不存在是 404；路径存在但方法不对（对只有 GET 的路径发 DELETE）是 405。
- **def 和 async def 都能用**：`async def` 直接跑在事件循环上，里面**绝对不能**调用 time.sleep、requests 这类阻塞函数，否则整个服务卡住；普通 `def` 会被丢到线程池执行，阻塞也不影响别人。规则：里面用 await 就写 async def，调用同步库就写 def。这和 Node 不同，Node 只有一个线程，没有"自动丢线程池"这回事。

#### 在 YokeAgent 里

今天的 `/health` 会一直保留，第 34 周部署时给 Nginx 和 docker compose 的健康检查用；`/agents` 路由组是第 216 天项目日 M31 的起点，之后还会有 `/tasks`、`/runs` 等路由组，每组一个文件。

**面试这样答：**FastAPI 基于 Starlette 和 Pydantic，用类型注解声明参数，框架自动完成解析、校验和 OpenAPI 文档生成。路由用装饰器定义，按注册顺序匹配，大项目用 APIRouter 按模块拆分。async def 的接口跑在事件循环上，不能写阻塞调用；普通 def 会被放进线程池执行。和 Express 比，它把校验和文档内置了；和 NestJS 比，它的依赖注入更轻，只是函数参数。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day29_first_api.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 211        # 打开这一天
node study-days/day.js 211 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 python day29_first_api.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def health()` |
| 20 | `def list_agents()` |
| 25 | `def my_agent()` |
| 30 | `def get_agent()` |
| 35 | `def create_agent()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
"""第一个 FastAPI 服务：路由、APIRouter 与路由顺序"""
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient
```

#### 第 2 段 · 原文件第 5～6 行

```python
app = FastAPI(title="YokeAgent")
AGENTS: dict[int, str] = {1: "planner", 2: "coder"}
```

#### 第 3 段 · 原文件第 9～12 行

```python
@app.get("/health")
def health() -> dict[str, str]:
    # 健康检查：部署后 Nginx / 负载均衡会定时探测这个接口
    return {"status": "ok"}
```

#### 第 4 段 · 原文件第 15～16 行

```python
# APIRouter 相当于 Express 的 express.Router()，按业务模块拆文件
router = APIRouter(prefix="/agents", tags=["agents"])
```

#### 第 5 段 · 原文件第 19～21 行

```python
@router.get("")
async def list_agents() -> list[dict]:
    return [{"id": k, "name": v} for k, v in AGENTS.items()]
```

#### 第 6 段 · 原文件第 24～26 行

```python
@router.get("/me")  # 固定路径必须写在 /{agent_id} 前面，否则 me 会被当成 id
def my_agent() -> dict:
    return {"id": 0, "name": "me"}
```

#### 第 7 段 · 原文件第 29～31 行

```python
@router.get("/{agent_id}")
def get_agent(agent_id: int) -> dict:
    return {"id": agent_id, "name": AGENTS.get(agent_id, "unknown")}
```

#### 第 8 段 · 原文件第 34～38 行

```python
@router.post("", status_code=201)
def create_agent(payload: dict) -> dict:
    new_id = max(AGENTS) + 1
    AGENTS[new_id] = payload["name"]
    return {"id": new_id, "name": payload["name"]}
```

#### 第 9 段 · 原文件第 41 行

```python
app.include_router(router)
```

#### 第 10 段 · 原文件第 43～56 行

```python
client = TestClient(app)
r = client.get("/health")
print("GET /health", r.status_code, r.json())
print("GET /agents", client.get("/agents").json())
print("GET /agents/me", client.get("/agents/me").json())
print("GET /agents/2", client.get("/agents/2").json())
r = client.get("/agents/abc")
print("GET /agents/abc", r.status_code, r.json()["detail"][0]["type"])
r = client.post("/agents", json={"name": "reviewer"})
print("POST /agents", r.status_code, r.json())
print("DELETE /agents/1", client.delete("/agents/1").status_code)
r = client.get("/nope")
print("GET /nope", r.status_code, r.json())
print("文档里的路径:", sorted(app.openapi()["paths"]))
```

### 参考输出（你的程序最后应该打印出这些）

```text
GET /health 200 {'status': 'ok'}
GET /agents [{'id': 1, 'name': 'planner'}, {'id': 2, 'name': 'coder'}]
GET /agents/me {'id': 0, 'name': 'me'}
GET /agents/2 {'id': 2, 'name': 'coder'}
GET /agents/abc 422 int_parsing
POST /agents 201 {'id': 3, 'name': 'reviewer'}
DELETE /agents/1 405
GET /nope 404 {'detail': 'Not Found'}
文档里的路径: ['/agents', '/agents/me', '/agents/{agent_id}', '/health']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
@app.get("/agents/{agent_id}")
def get(agent_id: int): ...

@app.get("/agents/me")
def me(): ...

# 请求 GET /agents/me 的状态码？
```

- A. 200，命中 me()
- B. 422，被 /agents/{agent_id} 抢先匹配
- C. 404

<details><summary>答案与解析</summary>

**正确答案：B**。路由按注册顺序匹配，me 先被当成 agent_id，转 int 失败返回 422。固定路径要写在参数路径前面。

</details>

### 2. 看代码，猜输出

```python
只定义了 @app.get("/agents/{agent_id}")
请求 DELETE /agents/1 的状态码？
```

- A. 404
- B. 405
- C. 422

<details><summary>答案与解析</summary>

**正确答案：B**。路径存在但方法不支持，返回 405 Method Not Allowed。路径不存在才是 404。

</details>

### 3. 看代码，猜输出

```python
@app.get("/report")
async def report():
    time.sleep(3)  # 同步阻塞
    return {}

这样写有什么问题？
```

- A. 没问题，FastAPI 会自动放进线程池
- B. 会卡住事件循环，这 3 秒内其他请求都得等
- C. 会直接报错

<details><summary>答案与解析</summary>

**正确答案：B**。async def 跑在事件循环上，time.sleep 会阻塞整个循环。要么改成 await asyncio.sleep，要么去掉 async 用普通 def，让 FastAPI 放进线程池。

</details>

### 4. 先作答

请求一个不存在的路径，FastAPI 默认返回的 JSON 是？

- A. {"detail": "Not Found"}
- B. {"error": "Not Found"}
- C. 空响应体

<details><summary>答案与解析</summary>

**正确答案：A**。默认错误结构是 {"detail": ...}。第 32 天会把它统一改成 {code, message}。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. FastAPI 由哪两个库撑起来？</summary>

Starlette 负责 HTTP、路由和中间件，Pydantic 负责校验和序列化，类型注解把两者串起来。

</details>

<details><summary>2. async def 和 def 的接口有什么区别？</summary>

async def 跑在事件循环上，不能有阻塞调用；def 会被放进线程池执行，适合调用同步库。

</details>

<details><summary>3. APIRouter 是干什么的？</summary>

把一组路由拆到单独文件，带 prefix 和 tags，最后用 include_router 挂到 app 上，相当于 express.Router()。

</details>

## 动手任务

在 YokeAgent 仓库新建 `src/yoke/api/main.py` 和 `src/yoke/api/routers/agents.py`：① `/health` 返回 `{"status": "ok"}`；② agents 路由组有列表和详情两个接口；③ 用 `uv run uvicorn` 起服务，打开 `/docs` 截图；④ 写一个 pytest 用例用 TestClient 断言 `/health` 返回 200。交付：两个文件 + 1 个通过的测试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是 8 年前端，熟悉 Express 和 NestJS，今天刚学 FastAPI 的路由和 APIRouter。请你当面试官问我 3 个问题：一个对比 Express / NestJS，一个关于 async def 和 def 的区别，一个关于路由匹配顺序。一次只问一个，等我回答后指出不准确的地方，再给提示让我自己改，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 211 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day210](../Day210/README.md) ｜ [总目录](../INDEX.md) ｜ [Day212 →](../Day212/README.md)
