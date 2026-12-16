# Day 214 · 统一异常处理与中间件

> 第 31 周 · FastAPI 入门 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-22（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把所有错误统一成 {code, message} 结构，理解中间件的洋葱模型和执行顺序

**为什么值得学**：M31 验收要求 404 / 422 / 500 返回统一结构；前端只需要一套错误处理逻辑，线上排查靠 Request ID 串起日志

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
- `node study-days/day.js 214`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 214 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 214 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 214 天：统一异常处理与中间件」，阶段目标：把所有错误统一成 {code, message} 结构，理解中间件的洋葱模型和执行顺序。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. FastAPI 统一错误要接哪几类异常？
2. FastAPI 中间件的执行顺序？
3. 为什么 500 响应拿不到中间件加的响应头？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| exception_handler | 注册"某类异常 → 怎么变成响应"的函数，相当于 Express 的错误处理中间件 (err, req, res, next) |
| HTTPException | FastAPI 自带的异常，带状态码和 detail |
| RequestValidationError | 参数校验失败时抛的异常，默认变成 422 |
| 中间件 middleware | 包在所有请求外面的函数，能在请求前后做事，和 Koa / Hono 中间件一样 |
| 洋葱模型 | 中间件一层套一层，请求从外往里进，响应从里往外出 |
| Request ID | 每个请求一个唯一编号，写进日志和响应头，排查问题时按它搜索 |

**先说结论**：业务代码只管 `raise`，不写 try/except；在 app 上为每类异常注册一个 handler，统一转成 `{code, message}`。中间件负责横切的事情：Request ID、日志、耗时统计。

#### 要接住的四类异常

| 异常 | 什么时候出现 | 建议返回 |
| --- | --- | --- |
| 自定义 AppError | service 层发现业务错误（agent 不存在、余额不足） | 业务 code，如 AGENT_NOT_FOUND |
| RequestValidationError | 参数校验失败 | 422 + VALIDATION_ERROR + 出错字段 |
| Starlette 的 HTTPException | 路径不存在 404、方法不对 405、代码里 raise HTTPException | HTTP_404 / HTTP_405 |
| Exception 兜底 | 没想到的 bug | 500 + 固定文案，堆栈只进日志 |

**坑 1：要注册 Starlette 的 HTTPException**。路由不存在时的 404 是 Starlette 抛的，它是 FastAPI HTTPException 的父类。如果你只给 `fastapi.HTTPException` 注册 handler，自己 raise 的能接住，但访问不存在的路径仍然返回默认的 `{"detail": "Not Found"}`。给父类 `starlette.exceptions.HTTPException` 注册，两种都能接住。

#### 中间件的顺序

`@app.middleware("http")` 每注册一个，就在**外面**再包一层。所以**后注册的在外层**，最先拿到请求、最后拿到响应。今天的输出：进入 request_id → 进入 inner → 处理 → 离开 inner → 离开 request_id。和 Koa 的 `await next()` 完全一样，只是 Koa 是先 use 的在外层，顺序相反，别记混。

**坑 2：500 兜底不经过你的中间件**。看今天最后一个请求：只打印了"进入"，没有"离开"，响应头里也没有 X-Request-ID。原因是 `Exception` 的 handler 被挂在最外层的 ServerErrorMiddleware 上，未处理的异常会穿过你所有的中间件直接冒到最外面。所以：

- 想让 500 也带 Request ID，要在中间件里自己 try/except，或者用纯 ASGI 中间件处理。
- 能预料的错误尽量变成 AppError，不要依赖兜底 handler。
- TestClient 默认会把服务端异常直接抛到测试代码里，想看到 500 响应要传 `raise_server_exceptions=False`。

#### 统一错误结构的写法

```
{"code": "AGENT_NOT_FOUND", "message": "agent 不存在"}
{"code": "VALIDATION_ERROR", "message": "body.name: string_too_short"}
{"code": "INTERNAL_ERROR", "message": "服务器内部错误"}
```

code 给程序判断（前端 switch），message 给人看。500 绝不能把异常原文返回给前端，可能带出 SQL、文件路径、密钥。

#### 在 YokeAgent 里

Request ID 后面会一路传到 Worker、模型调用和 Trace（第 37 周），一个 Agent Run 出问题时按它把所有日志串起来。

**面试这样答：**我在 FastAPI 里用 exception_handler 统一错误：业务异常用自定义 AppError，校验失败接 RequestValidationError，404 / 405 接 Starlette 的 HTTPException，最后用 Exception 兜底返回 500，统一成 code + message 结构，堆栈只写日志。中间件是洋葱模型，后注册的在外层；要注意 Exception 兜底挂在最外层的 ServerErrorMiddleware 上，未处理异常不会经过自定义中间件的后半段，所以 Request ID 这类逻辑要在中间件里自己 try/except。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day32_errors_middleware.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 214        # 打开这一天
node study-days/day.js 214 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 python day32_errors_middleware.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `class AppError` |
| 12 | `def __init__()` |
| 19 | `def fail()` |
| 24 | `def on_app_error()` |
| 29 | `def on_http_error()` |
| 34 | `def on_validation()` |
| 40 | `def on_unknown()` |
| 45 | `def inner()` |
| 53 | `def request_id()` |
| 62 | `def get_agent()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
"""统一异常处理 {code, message} 与中间件的洋葱模型"""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from starlette.exceptions import HTTPException as StarletteHTTPException
```

#### 第 2 段 · 原文件第 9～10 行

```python
class AppError(Exception):
    """业务异常：service 层抛出，router 不用写 try/except"""
```

#### 第 3 段 · 原文件第 12～13 行

```python
    def __init__(self, code: str, message: str, status: int = 400) -> None:
        self.code, self.message, self.status = code, message, status
```

#### 第 4 段 · 原文件第 16 行

```python
app = FastAPI()
```

#### 第 5 段 · 原文件第 19～20 行

```python
def fail(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"code": code, "message": message})
```

#### 第 6 段 · 原文件第 23～25 行

```python
@app.exception_handler(AppError)
async def on_app_error(request: Request, exc: AppError) -> JSONResponse:
    return fail(exc.status, exc.code, exc.message)
```

#### 第 7 段 · 原文件第 28～30 行

```python
@app.exception_handler(StarletteHTTPException)  # 404 / 405 也走这里
async def on_http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    return fail(exc.status_code, f"HTTP_{exc.status_code}", str(exc.detail))
```

#### 第 8 段 · 原文件第 33～36 行

```python
@app.exception_handler(RequestValidationError)
async def on_validation(request: Request, exc: RequestValidationError) -> JSONResponse:
    msgs = [".".join(map(str, e["loc"])) + ": " + e["type"] for e in exc.errors()]
    return fail(422, "VALIDATION_ERROR", "; ".join(msgs))
```

#### 第 9 段 · 原文件第 39～41 行

```python
@app.exception_handler(Exception)  # 兜底：不把堆栈暴露给前端
async def on_unknown(request: Request, exc: Exception) -> JSONResponse:
    return fail(500, "INTERNAL_ERROR", "服务器内部错误")
```

#### 第 10 段 · 原文件第 44～49 行

```python
@app.middleware("http")
async def inner(request: Request, call_next):
    print("    → 进入 inner")
    response = await call_next(request)
    print("    ← 离开 inner")
    return response
```

#### 第 11 段 · 原文件第 52～58 行

```python
@app.middleware("http")  # 后注册的在外层，相当于 Koa 洋葱的最外圈
async def request_id(request: Request, call_next):
    print("  → 进入 request_id", request.url.path)
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.headers.get("X-Request-ID", "req-001")
    print("  ← 离开 request_id", response.status_code)
    return response
```

#### 第 12 段 · 原文件第 61～67 行

```python
@app.get("/agents/{agent_id}")
def get_agent(agent_id: int) -> dict:
    if agent_id == 404:
        raise AppError("AGENT_NOT_FOUND", "agent 不存在", 404)
    if agent_id == 500:
        raise RuntimeError("数据库连接断了")
    return {"id": agent_id}
```

#### 第 13 段 · 原文件第 70～74 行

```python
client = TestClient(app, raise_server_exceptions=False)
for path in ["/agents/1", "/agents/404", "/agents/abc", "/nope", "/agents/500"]:
    print("GET", path)
    r = client.get(path)
    print(" ", r.status_code, r.json(), r.headers.get("x-request-id"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
GET /agents/1
  → 进入 request_id /agents/1
    → 进入 inner
    ← 离开 inner
  ← 离开 request_id 200
  200 {'id': 1} req-001
GET /agents/404
  → 进入 request_id /agents/404
    → 进入 inner
    ← 离开 inner
  ← 离开 request_id 404
  404 {'code': 'AGENT_NOT_FOUND', 'message': 'agent 不存在'} req-001
GET /agents/abc
  → 进入 request_id /agents/abc
    → 进入 inner
    ← 离开 inner
  ← 离开 request_id 422
  422 {'code': 'VALIDATION_ERROR', 'message': 'path.agent_id: int_parsing'} req-001
GET /nope
  → 进入 request_id /nope
    → 进入 inner
    ← 离开 inner
  ← 离开 request_id 404
  404 {'code': 'HTTP_404', 'message': 'Not Found'} req-001
GET /agents/500
  → 进入 request_id /agents/500
    → 进入 inner
  500 {'code': 'INTERNAL_ERROR', 'message': '服务器内部错误'} None
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
只注册了 @app.exception_handler(fastapi.HTTPException)
返回 {"code": "X"}。
请求一个不存在的路径，响应体是？
```

- A. {"code": "X"}
- B. {"detail": "Not Found"}

<details><summary>答案与解析</summary>

**正确答案：B**。路由 404 是 Starlette 的 HTTPException 抛的，它是父类，子类的 handler 接不住。我实际运行：自己 raise 的返回 {"code": "X"}，不存在的路径返回 {"detail": "Not Found"}。

</details>

### 2. 看代码，猜输出

```python
先注册中间件 inner，再注册 request_id。
请求进来时谁先执行？
```

- A. inner
- B. request_id

<details><summary>答案与解析</summary>

**正确答案：B**。后注册的包在外层，先拿到请求、最后拿到响应。

</details>

### 3. 看代码，猜输出

```python
路由里抛 RuntimeError，被 Exception 兜底 handler 转成 500。
中间件 request_id 设置的 X-Request-ID 响应头还在吗？
```

- A. 在
- B. 不在

<details><summary>答案与解析</summary>

**正确答案：B**。兜底 handler 在最外层的 ServerErrorMiddleware，异常直接穿过自定义中间件，"离开"那一半没执行，所以没有这个头。

</details>

### 4. 先作答

500 错误应该返回什么 message？

- A. str(exc)，方便前端排查
- B. 固定文案，异常详情只写服务端日志

<details><summary>答案与解析</summary>

**正确答案：B**。异常原文可能包含 SQL、路径、密钥，返回给前端是安全隐患。前端拿 Request ID 找后端查日志。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. FastAPI 统一错误要接哪几类异常？</summary>

自定义业务异常、RequestValidationError、Starlette 的 HTTPException、Exception 兜底。

</details>

<details><summary>2. FastAPI 中间件的执行顺序？</summary>

洋葱模型，后注册的在外层：请求从外往里，响应从里往外。

</details>

<details><summary>3. 为什么 500 响应拿不到中间件加的响应头？</summary>

Exception 兜底挂在最外层 ServerErrorMiddleware，未处理异常不会走完自定义中间件的后半段。

</details>

## 动手任务

给 YokeAgent 加 `src/yoke/api/errors.py`：① 定义 `AppError(code, message, status)`；② 注册 4 个 handler，统一返回 `{code, message}`；③ 写 Request ID 中间件：优先用请求头里的 X-Request-ID，没有就生成 uuid4，写进响应头；④ 测试覆盖 404 / 405 / 422 / 500 四种情况的响应结构。交付：代码 + 4 个测试。（测试里不要断言 uuid 的具体值，只断言存在。）

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在给 FastAPI 项目做统一错误处理和 Request ID 中间件，代码如下（粘贴）。请你像资深后端一样 Review：有没有漏接的异常类型、500 会不会泄露内部信息、中间件顺序对不对、500 时 Request ID 还在不在。只指出问题并问我打算怎么改，不要直接给代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 214 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day213](../Day213/README.md) ｜ [总目录](../INDEX.md) ｜ [Day215 →](../Day215/README.md)
