# Day 290 · FastAPI 与 Web 闭卷

> 第 42 周 · Python 八股二轮 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-29（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：闭卷答清 FastAPI 与 Web 的 10 道高频题（ASGI、async def 与 def、路由顺序、参数来源、响应模型与 422、Depends、中间件顺序、lifespan、CORS 与鉴权、后台任务与流式响应），并用 TestClient 验证 3 个最容易答错的点

**为什么值得学**：YokeAgent 的 API 层就是 FastAPI，面试官会顺着你的项目问"依赖注入怎么做鉴权、流式接口怎么写、为什么 async 里不能用 requests"；这些在第 5 周学过，现在要能脱口而出

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 路由写 def 和 async def 的区别？
2. Depends 的两个关键特性？
3. 请求体校验失败返回什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天怎么用**：先闭卷，每题 30 秒，再对照；错的写进错题本，标上第 5 周（FastAPI）或第 7 周（鉴权）。代码以 fastapi 0.167.0、httpx 0.29.0 为准，用 TestClient 在进程内调用，不起服务。

**今天代码演示了什么**：Q1 先注册 `/runs/{run_id}`，`GET /runs/latest` 被它匹配，"latest"转 int 失败返回 422 `int_parsing`，固定路径先注册就正常；Q2 `/me` 和 `get_quota` 都依赖 `get_tenant`，同一个请求里只执行 1 次；Q3 请求体字段超范围返回 **422** 而不是 400，`loc` 是 `['body', 'max_steps']`。

#### 高频题

**Q1. FastAPI 由什么组成？ASGI 和 WSGI 有什么区别？**

**30 秒答：**FastAPI = Starlette（路由、中间件、请求响应、WebSocket）+ Pydantic（校验和序列化）+ 基于类型注解的依赖注入和 OpenAPI 生成，运行在 uvicorn 这样的 ASGI 服务器上。WSGI 是同步接口，一个请求占一个线程；ASGI 是异步接口，一个进程里的事件循环同时处理很多请求，还支持 WebSocket 和流式响应。

- 追问：生产怎么部署？→ uvicorn 多 worker（或 gunicorn 管理 uvicorn worker），前面 Nginx 反向代理，worker 数一般按 CPU 核数。
- 追问：FastAPI 为什么"快"？→ 快指的是 IO 并发高和开发快，CPU 密集的逻辑并不会因为它变快。

**Q2. 路由写 def 和 async def 有什么区别？**

**30 秒答：**async def 直接在事件循环里执行，里面必须全是非阻塞调用；def 会被放进线程池执行，里面可以调同步库，不会卡住事件循环，但线程池有上限（默认 40 个），并发高时会排队。规则：用异步库就写 async def，只能用同步库就写 def，千万不要在 async def 里调 requests 或 time.sleep。

- 追问：依赖函数也遵守这个规则吗？→ 是的，def 依赖也会在线程池里执行。
- 追问：同一个路由里既要调同步库又要 await？→ 写 async def，同步部分用 await asyncio.to_thread()。

**Q3. 路由匹配的顺序是怎样的？**

**30 秒答：**按注册顺序逐个匹配，第一个匹配上的生效。带参数的路径 `/runs/{run_id}` 能匹配 `/runs/latest`，如果它注册在前面，latest 会被当作 run_id，类型是 int 时返回 422（今天代码 Q1）。固定路径要写在参数路径前面，或者给参数加更严格的类型。

- 追问：APIRouter 拆到多个文件后顺序怎么算？→ 按 include_router 的顺序和每个 router 内部的注册顺序。
- 追问：对照前端？→ 和 React Router v5 的 Switch、Express 的路由一样，先到先得。

**Q4. FastAPI 怎么判断一个参数来自路径、查询还是请求体？**

**30 秒答：**名字出现在路径模板里的是路径参数；类型是 Pydantic 模型的是请求体；其余的简单类型（int、str、list）是查询参数；要从 Header、Cookie 取就显式写 `Header()`、`Cookie()`。都可以用 `Annotated[int, Query(ge=1)]` 加校验规则。

- 追问：请求体只有一个简单字段怎么写？→ 用 `Body(embed=True)`，否则会被当成查询参数。
- 追问：文件上传呢？→ UploadFile 配 File()，需要 python-multipart。

**Q5. response_model 有什么用？校验失败返回什么？**

**30 秒答：**response_model（或返回类型注解）决定响应的结构：只输出模型里的字段，自动过滤密码哈希这类内部字段，同时生成 OpenAPI 文档。请求校验失败返回 422 Unprocessable Entity，detail 里每个错误有 loc（哪个位置哪个字段）、msg、type（今天代码 Q3）。

- 追问：想把 422 改成统一的错误格式怎么办？→ 注册 RequestValidationError 的异常处理器，转成自己的 { code, message, fields } 结构。
- 追问：返回 ORM 对象能直接用 response_model 吗？→ 能，模型配置 from_attributes=True。

**Q6. Depends 依赖注入是怎么工作的？**

**30 秒答：**路由声明依赖函数，FastAPI 在每个请求里按依赖树解析并注入结果，依赖本身也可以有依赖。同一个请求里同一个依赖默认只执行一次并缓存结果（今天代码 Q2），不想缓存写 `Depends(fn, use_cache=False)`。用 yield 写的依赖可以做清理，比如数据库会话：yield 前开会话，yield 后提交或回滚、关闭。

- 追问：鉴权怎么做？→ get_current_user 依赖解析 JWT，require_role("admin") 返回一个依赖做权限检查，挂在路由或整个 router 上。
- 追问：测试时怎么替换依赖？→ `app.dependency_overrides[get_db] = fake_db`。

**Q7. 中间件、依赖、异常处理器分别适合做什么？执行顺序是怎样的？**

**30 秒答：**中间件包住所有请求，适合请求 ID、访问日志、计时、CORS、GZip 这种和具体路由无关的事，按洋葱模型执行：后添加的在外层，请求从外往里、响应从里往外。依赖适合和路由相关的事：鉴权、取数据库会话、分页参数。异常处理器把业务异常统一转成错误响应。

- 追问：中间件里能拿到当前用户吗？→ 可以自己解析 token，但通常把鉴权放依赖里，中间件只做通用的事。
- 追问：对照前端？→ 中间件像 Koa 的洋葱模型、axios 拦截器。

**Q8. lifespan 是什么？为什么不用 on_event？**

**30 秒答：**lifespan 是一个异步上下文管理器，yield 之前做启动工作（建数据库连接池、httpx.AsyncClient、加载配置），yield 之后做关闭清理，资源可以放到 app.state 上。on_event("startup") 已经不推荐，lifespan 把启动和关闭写在一处，资源的生命周期更清楚。

- 追问：httpx.AsyncClient 为什么要全局复用？→ 复用连接池，每个请求新建客户端会重复 TCP 和 TLS 握手。
- 追问：多 worker 时 lifespan 执行几次？→ 每个 worker 进程各执行一次。

**Q9. CORS 预检请求是什么？前后端分离时怎么配？**

**30 秒答：**浏览器跨域发非简单请求（带 Authorization 头、Content-Type 是 application/json、PUT / DELETE）前，会先发一个 OPTIONS 预检，服务端返回允许的源、方法、头，浏览器才发真正的请求。FastAPI 用 CORSMiddleware 配 allow_origins 白名单；带 cookie 时 allow_credentials=True，此时源不能是 *。

- 追问：预检很多影响性能怎么办？→ 设置 max_age 让浏览器缓存预检结果，或者同域部署走 Nginx 反向代理。
- 追问：CORS 是安全措施吗？→ 它限制的是浏览器里的脚本读响应，不能防 curl 和服务端调用，鉴权还得靠 token。

**Q10. BackgroundTasks 和任务队列有什么区别？流式响应怎么写？**

**30 秒答：**BackgroundTasks 在响应发出后在同一个进程里执行，适合发通知、写日志这种几百毫秒、丢了也无所谓的小事；进程重启就丢，不能重试。Agent Run 这种长任务要放进任务队列（arq、Celery），持久化、可重试、可以多机消费。流式响应用 StreamingResponse 配 async 生成器，SSE 设 media_type 为 text/event-stream，每条以空行结尾。

- 追问：SSE 经过 Nginx 为什么收不到流？→ Nginx 默认缓冲响应，要关掉 proxy_buffering 或返回 X-Accel-Buffering: no。
- 追问：客户端断开了生成器还在跑怎么办？→ 在生成器里检查 request.is_disconnected()，或捕获取消，及时停止模型调用。

**前端类比**：Depends 像 React 的 Context + 自定义 Hook，按需注入；中间件像 axios 拦截器；422 的 detail 像表单库的字段级错误；路由顺序和前端路由表一样先到先得。

**面试这样答：**（以"你的 FastAPI 项目怎么组织鉴权和数据库"为例）数据库会话和当前用户都是依赖：get_db 用 yield 写，请求结束自动提交或回滚；get_current_user 解析 JWT，require_role 在它的基础上检查权限，挂在 router 上，同一个请求里依赖只执行一次。连接池和 httpx 客户端在 lifespan 里创建和关闭。路由全部 async def，用异步驱动，不在里面调同步库。请求校验失败默认 422，我注册了异常处理器转成统一格式；Agent 的长任务不用 BackgroundTasks，而是放进任务队列，进度用 SSE 推给前端。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day290_fastapi_closed_book.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 290        # 打开这一天
node study-days/day.js 290 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 python day290_fastapi_closed_book.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `def get_run()` |
| 18 | `def latest_run()` |
| 34 | `def get_tenant()` |
| 39 | `def get_quota()` |
| 44 | `def me()` |
| 53 | `class AgentIn` |
| 59 | `def create_agent()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# 闭卷自测：FastAPI 最容易答错的 3 个点（TestClient 在进程内调用，不起服务、不联网）
import warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field
```

#### 第 2 段 · 原文件第 8～9 行

```python
# Q1 路由顺序：按注册顺序匹配，/runs/{run_id} 写在前面会先吃掉 /runs/latest
bad = FastAPI()
```

#### 第 3 段 · 原文件第 12～14 行

```python
@bad.get("/runs/{run_id}")
def get_run(run_id: int) -> dict:
    return {"run_id": run_id}
```

#### 第 4 段 · 原文件第 17～19 行

```python
@bad.get("/runs/latest")
def latest_run() -> dict:
    return {"run_id": "latest"}
```

#### 第 5 段 · 原文件第 22～27 行

```python
r = TestClient(bad).get("/runs/latest")
print("Q1 先注册 /runs/{run_id} 时 GET /runs/latest ->", r.status_code, r.json()["detail"][0]["type"])
good = FastAPI()
good.get("/runs/latest")(latest_run)          # 固定路径先注册
good.get("/runs/{run_id}")(get_run)
print("   固定路径先注册 ->", TestClient(good).get("/runs/latest").json())
```

#### 第 6 段 · 原文件第 29～31 行

```python
# Q2 同一个请求里多处依赖同一个 Depends，默认只执行一次（按请求缓存）
calls: list[str] = []
app = FastAPI()
```

#### 第 7 段 · 原文件第 34～36 行

```python
def get_tenant() -> str:
    calls.append("get_tenant")               # 真实项目里这里会解析 JWT、查数据库
    return "t1"
```

#### 第 8 段 · 原文件第 39～40 行

```python
def get_quota(tenant: str = Depends(get_tenant)) -> int:
    return 100 if tenant == "t1" else 0
```

#### 第 9 段 · 原文件第 43～45 行

```python
@app.get("/me")
def me(tenant: str = Depends(get_tenant), quota: int = Depends(get_quota)) -> dict:
    return {"tenant": tenant, "quota": quota}
```

#### 第 10 段 · 原文件第 48～49 行

```python
client = TestClient(app)
print("Q2 /me 依赖了两次 get_tenant ->", client.get("/me").json(), "实际执行次数:", len(calls))
```

#### 第 11 段 · 原文件第 52～55 行

```python
# Q3 请求体校验失败返回 422，不是 400；detail 里的 loc 指出具体字段
class AgentIn(BaseModel):
    name: str = Field(min_length=1)
    max_steps: int = Field(ge=1, le=50)
```

#### 第 12 段 · 原文件第 58～60 行

```python
@app.post("/agents", status_code=201)
def create_agent(body: AgentIn) -> AgentIn:
    return body
```

#### 第 13 段 · 原文件第 63～65 行

```python
r = client.post("/agents", json={"name": "coder", "max_steps": 100})
print("Q3 max_steps=100 ->", r.status_code, [(e["loc"], e["type"]) for e in r.json()["detail"]])
print("   合法请求 ->", client.post("/agents", json={"name": "coder", "max_steps": 8}).status_code)
```

### 参考输出（你的程序最后应该打印出这些）

```text
Q1 先注册 /runs/{run_id} 时 GET /runs/latest -> 422 int_parsing
   固定路径先注册 -> {'run_id': 'latest'}
Q2 /me 依赖了两次 get_tenant -> {'tenant': 't1', 'quota': 100} 实际执行次数: 1
Q3 max_steps=100 -> 422 [(['body', 'max_steps'], 'less_than_equal')]
   合法请求 -> 201
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，先注册 /runs/{run_id}（run_id: int）后，GET /runs/latest 返回？

- A. 200 {"run_id": "latest"}
- B. 422，type 是 int_parsing
- C. 404

<details><summary>答案与解析</summary>

**正确答案：B**。参数路径先匹配，"latest" 转 int 失败。

</details>

### 2. 先作答

# 今天代码里 /me 和 get_quota 都依赖 get_tenant，一个请求里 get_tenant 执行几次？

- A. 2 次
- B. 1 次
- C. 0 次

<details><summary>答案与解析</summary>

**正确答案：B**。同一请求内依赖结果默认缓存。

</details>

### 3. 看代码，猜输出

```python
@app.get("/slow")
async def slow():
    time.sleep(2)
    return {}
# 并发 10 个请求会怎样？
```

- A. 10 个请求同时在 2 秒左右完成
- B. 事件循环被阻塞，请求一个接一个处理，总共约 20 秒
- C. FastAPI 自动把它放进线程池

<details><summary>答案与解析</summary>

**正确答案：B**。async def 在事件循环里执行，time.sleep 阻塞整个循环；写成 def 才会进线程池。

</details>

### 4. 先作答

Agent Run 可能跑 10 分钟，用 BackgroundTasks 执行行不行？

- A. 可以，它就是为长任务设计的
- B. 不合适，进程重启就丢、不能重试、不能多机消费，应该放任务队列
- C. 可以，只要加 timeout

<details><summary>答案与解析</summary>

**正确答案：B**。BackgroundTasks 只适合响应后的小事。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 路由写 def 和 async def 的区别？</summary>

async def 在事件循环里跑，不能有阻塞调用；def 放进线程池执行，可以调同步库，但线程池有上限。

</details>

<details><summary>2. Depends 的两个关键特性？</summary>

同一请求内同一依赖默认只执行一次（缓存）；yield 依赖可以在请求结束后做清理（提交 / 回滚、关闭会话）。

</details>

<details><summary>3. 请求体校验失败返回什么？</summary>

422，detail 里每个错误有 loc、msg、type；可以注册 RequestValidationError 处理器转成统一格式。

</details>

## 动手任务

20 分钟闭卷：① 写出 10 道题的关键词并自评；② 改今天的代码：给 Q3 加一个 RequestValidationError 处理器，把 422 转成 `{"code": "INVALID_PARAM", "fields": [...]}`，用 TestClient 打印结果；③ 低于 2 分的题写进错题本。交付：评分表、代码和输出、错题本更新。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Python Web 后端面试官，对我做 FastAPI 闭卷快问快答，结合我的 YokeAgent 项目。范围：ASGI 与 WSGI、async def 与 def、路由顺序、参数来源、response_model 与 422、Depends（缓存、yield 清理、dependency_overrides）、中间件顺序、lifespan、CORS 预检、BackgroundTasks 与任务队列、StreamingResponse 与 SSE。规则：一次一题，30 秒回答，答完追问一层"在你项目里怎么用"；答错只给提示不给答案；最后让我现场口述一个带鉴权依赖和 SSE 流式接口的路由该怎么写，并点评。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 290 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day289](../Day289/README.md) ｜ [总目录](../INDEX.md) ｜ [Day291 →](../Day291/README.md)
