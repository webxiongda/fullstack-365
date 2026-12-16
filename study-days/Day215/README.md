# Day 215 · lifespan、CORS 与 OpenAPI 文档

> 第 31 周 · FastAPI 入门 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-23（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 lifespan 管理启动和关闭时的资源，配好 CORS，会读和定制 OpenAPI 文档

**为什么值得学**：连接池、模型客户端这类资源要在启动时建、关闭时放；前端联调第一个拦路虎就是 CORS；OpenAPI 文档可以直接生成前端 SDK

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
- `node study-days/day.js 215`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 215 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 215 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 215 天：lifespan、CORS 与 OpenAPI 文档」，阶段目标：用 lifespan 管理启动和关闭时的资源，配好 CORS，会读和定制 OpenAPI 文档。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. lifespan 和 yield 依赖有什么区别？
2. CORS 能防止恶意网站调用我的接口吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| lifespan | 应用的"开机 / 关机"钩子，用一个异步上下文管理器写，yield 前开机，yield 后关机 |
| app.state | 挂在应用上的全局存储，放连接池、配置这类整个进程共用的东西 |
| CORS | 跨域资源共享：浏览器询问服务器"这个网页能不能读你的响应"的规则 |
| 预检请求 preflight | 浏览器在真正请求前先发一个 OPTIONS，问"允许吗" |
| OpenAPI | 描述接口的 JSON 标准，FastAPI 自动生成，/docs 和 /redoc 都基于它 |

**先说结论**：lifespan 管进程级资源（一次创建，所有请求共用），Depends 管请求级资源（每个请求一份）。CORS 是**浏览器**的保护机制，服务器只负责回答"允许谁"。OpenAPI 是 FastAPI 白送的接口契约，前端可以用它生成 TS 类型。

#### lifespan

```
@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = create_async_engine(DB_URL)   # 开机：建连接池
    app.state.llm = httpx.AsyncClient(timeout=30)     # 开机：建模型客户端
    yield
    await app.state.llm.aclose()                      # 关机：按相反顺序释放
    await app.state.engine.dispose()

app = FastAPI(lifespan=lifespan)
```

- 旧写法 `@app.on_event("startup")` 已废弃，新项目只用 lifespan。
- 对照 Node：相当于 `server.listen` 之前建连接，`process.on('SIGTERM')` 里关连接。lifespan 把两半写在一个函数里，变量共享，不容易漏关。
- 测试时 **TestClient 必须用 with** 才会触发 lifespan。不用 with，`app.state.pool` 根本不存在，接口直接 500。
- Uvicorn 收到 SIGTERM 会先停止接新请求、等进行中的请求结束，再执行 yield 后面的代码。部署时 docker stop 默认等 10 秒，清理逻辑不要太慢。

#### CORS 三种情况（对照今天的输出）

| 情况 | 服务器返回 | 浏览器行为 |
| --- | --- | --- |
| 允许的源发预检 | 200 + Access-Control-Allow-Origin | 放行真正的请求 |
| 陌生源发预检 | 400，没有允许头 | 真正的请求不会发出 |
| 陌生源发简单 GET | 200，接口照常执行，但没有允许头 | 请求到了服务器，浏览器不让 JS 读响应 |

第三行是面试常考点：**CORS 拦不住请求到达服务器**，它只拦 JS 读取结果。所以 CORS 不是鉴权，有副作用的接口必须靠登录态和 CSRF 防护。

- `allow_credentials=True`（要带 Cookie）时，规范不允许 `Access-Control-Allow-Origin: *`，要写明具体域名。
- 开发环境写 Vite 的 `http://localhost:5173`，生产环境从配置读真实域名，不要图省事写 *。
- 如果前后端同域部署（Nginx 把 /api 转发给后端），就不需要 CORS。

#### OpenAPI 文档

`FastAPI(title=..., version=...)` 写进文档 info；路由上的 `tags` 分组、`summary` 写标题、函数 docstring 写描述。`app.openapi()` 返回完整 JSON，`/openapi.json` 可以直接下载。前端用 openapi-typescript 生成类型，接口字段改了，前端 tsc 会报错，联调问题提前暴露。生产环境如果不想公开文档，可以 `FastAPI(docs_url=None, redoc_url=None)`。

#### 在 YokeAgent 里

lifespan 里建 PostgreSQL 连接池（下周）、Redis 客户端（第 33 周）和模型网关客户端（第 19 周）；React 控制台用 OpenAPI 生成的类型调用接口。

**面试这样答：**lifespan 是 FastAPI 的应用生命周期钩子，用异步上下文管理器写，yield 前创建连接池等进程级资源，yield 后释放，替代了废弃的 on_event。CORS 是浏览器机制，服务端通过 CORSMiddleware 回答允许的源、方法和头，预检不通过时请求不会发出，但简单请求仍会到达服务器，所以 CORS 不能当鉴权用。OpenAPI 文档由类型注解自动生成，可以给前端生成类型，减少联调成本。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day33_lifespan_cors.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 215        # 打开这一天
node study-days/day.js 215 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 python day33_lifespan_cors.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `def lifespan()` |
| 31 | `def pool_status()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
"""lifespan 管理启动和关闭、CORS 预检、OpenAPI 文档"""
from contextlib import asynccontextmanager
from typing import AsyncIterator
```

#### 第 2 段 · 原文件第 5～7 行

```python
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient
```

#### 第 3 段 · 原文件第 10～17 行

```python
@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # yield 之前：启动时执行一次（建连接池、加载模型配置）
    print("[启动] 创建连接池")
    app.state.pool = {"size": 5, "in_use": 0}
    yield
    # yield 之后：关闭时执行一次（释放连接、等待任务收尾）
    print("[关闭] 释放连接池")
```

#### 第 4 段 · 原文件第 20～27 行

```python
app = FastAPI(title="YokeAgent API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # 前端 Vite 开发地址，生产写真实域名
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

#### 第 5 段 · 原文件第 30～32 行

```python
@app.get("/pool", tags=["system"], summary="连接池状态")
def pool_status(request: Request) -> dict:
    return request.app.state.pool
```

#### 第 6 段 · 原文件第 35～50 行

```python
print("创建 TestClient 之前")
with TestClient(app) as client:  # with 才会触发 lifespan
    print("GET /pool", client.get("/pool").json())
    ok = client.options(
        "/pool",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"},
    )
    print("预检(允许的源)", ok.status_code, ok.headers.get("access-control-allow-origin"))
    bad = client.options(
        "/pool",
        headers={"Origin": "http://evil.com", "Access-Control-Request-Method": "GET"},
    )
    print("预检(陌生的源)", bad.status_code, bad.headers.get("access-control-allow-origin"))
    simple = client.get("/pool", headers={"Origin": "http://evil.com"})
    print("简单请求(陌生的源)", simple.status_code, simple.headers.get("access-control-allow-origin"))
    spec = app.openapi()
```

#### 第 7 段 · 原文件第 51～53 行

```python
    op = spec["paths"]["/pool"]["get"]
    print("OpenAPI", spec["openapi"], spec["info"], op["tags"], op["summary"])
print("TestClient 已退出")
```

### 参考输出（你的程序最后应该打印出这些）

```text
创建 TestClient 之前
[启动] 创建连接池
GET /pool {'size': 5, 'in_use': 0}
预检(允许的源) 200 http://localhost:5173
预检(陌生的源) 400 None
简单请求(陌生的源) 200 None
OpenAPI 3.1.0 {'title': 'YokeAgent API', 'version': '0.1.0'} ['system'] 连接池状态
[关闭] 释放连接池
TestClient 已退出
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
lifespan 里设置了 app.state.pool。
client = TestClient(app, raise_server_exceptions=False)
# 不用 with
client.get("/pool").status_code 是？
```

- A. 200
- B. 500

<details><summary>答案与解析</summary>

**正确答案：B**。不用 with 不会触发 lifespan，app.state.pool 不存在，接口报错。我实际运行得到 500；改成 with TestClient(app) 后返回 {"pool": 1}。

</details>

### 2. 先作答

陌生源 http://evil.com 发了一个简单 GET 请求，服务端接口会执行吗？

- A. 不会，CORS 在服务端拦住了
- B. 会执行，只是响应里没有允许头，浏览器不让 JS 读

<details><summary>答案与解析</summary>

**正确答案：B**。今天的输出：简单请求(陌生的源) 200 None。CORS 只限制读取，不能当作鉴权。

</details>

### 3. 先作答

allow_credentials=True 时，Access-Control-Allow-Origin 能返回 * 吗？

- A. 能
- B. 不能，必须是具体的源

<details><summary>答案与解析</summary>

**正确答案：B**。规范规定带凭据的跨域请求不接受通配符，所以 allow_origins 要写具体域名。

</details>

### 4. 先作答

lifespan 里 yield 之后的代码什么时候执行？

- A. 每个请求结束后
- B. 应用关闭时执行一次

<details><summary>答案与解析</summary>

**正确答案：B**。lifespan 是进程级的，开机和关机各执行一次；每个请求的清理用 yield 依赖。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. lifespan 和 yield 依赖有什么区别？</summary>

lifespan 管进程级资源，启动和关闭各执行一次；yield 依赖管请求级资源，每个请求执行一次。

</details>

<details><summary>2. CORS 能防止恶意网站调用我的接口吗？</summary>

不能完全防止。简单请求仍会到达服务器并执行，CORS 只阻止浏览器 JS 读取响应，副作用要靠鉴权和 CSRF 防护。

</details>

## 动手任务

给 YokeAgent 加 `src/yoke/api/app.py` 的 `create_app()` 工厂函数：① lifespan 里创建一个假的连接池对象放进 `app.state`，关闭时打印日志；② CORS 允许的源从环境变量 `YOKE_CORS_ORIGINS` 读（逗号分隔）；③ 给所有路由加 tags 和 summary；④ 用 `npx openapi-typescript http://127.0.0.1:8000/openapi.json -o api.d.ts` 生成前端类型，看一眼生成的 AgentOut 类型。交付：代码 + api.d.ts。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端转 AI 全栈，今天学了 FastAPI 的 lifespan、CORS 和 OpenAPI。请你问我 3 个问题：一个让我区分 lifespan 和依赖注入的资源管理，一个 CORS 的场景题（比如"为什么接口被执行了但前端报跨域错误"），一个关于 OpenAPI 在前后端协作中的用法。一次只问一个，听完我的回答再追问一层，最后再点评，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 215 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day214](../Day214/README.md) ｜ [总目录](../INDEX.md) ｜ [Day216 →](../Day216/README.md)
