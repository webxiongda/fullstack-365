# Day 208 · Semaphore 并发上限与 httpx 异步请求

> 第 30 周 · 并发与 asyncio ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-16（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 Semaphore 给并发加上限，用 httpx.AsyncClient 发异步请求并正确处理超时和错误状态码，用 MockTransport 写不依赖网络的测试

**为什么值得学**：大模型 API 都有并发和速率限制，不加上限一次 gather 几百个请求就会收到一片 429；httpx 是 OpenAI / Anthropic Python SDK 的底层 HTTP 库，YokeAgent 的模型网关直接用它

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
- `node study-days/day.js 208`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 208 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 208 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 208 天：Semaphore 并发上限与 httpx 异步请求」，阶段目标：用 Semaphore 给并发加上限，用 httpx.AsyncClient 发异步请求并正确处理超时和错误状态码，用 MockTransport 写不依赖网络的测试。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Semaphore 解决什么问题？和限流有什么区别？
2. httpx.AsyncClient 的三个使用要点？
3. 怎么测发 HTTP 请求的异步代码？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Semaphore 信号量 | 一个计数器形式的"许可证池"，`Semaphore(3)` 表示最多 3 个协程同时进入 |
| Lock | 只有 1 个许可证的特殊情况，同一时刻只允许一个协程进入 |
| httpx | 同时支持同步和异步的 HTTP 客户端，API 和 requests 很像，对照 axios |
| AsyncClient | httpx 的异步客户端，内部有连接池，应该复用一个实例 |
| 连接池 / keep-alive | 复用 TCP 连接，省掉每次握手的时间 |
| 429 Too Many Requests | 上游的限流响应，意思是"你太快了" |
| MockTransport | httpx 提供的假传输层，请求不出网，由你写的函数直接返回响应，对照 msw |

**结论**：**gather 负责"一起跑"，Semaphore 负责"最多几个一起跑"**。`async with sem:` 拿到许可证才往下执行，执行完自动归还，排队的协程按先来后到拿。HTTP 请求统一用一个 `httpx.AsyncClient`，设好超时，用 `raise_for_status()` 把 4xx / 5xx 变成异常。

**1. Semaphore 怎么用**

```
sem = asyncio.Semaphore(3)

async def fetch(path: str) -> str:
    async with sem:              # 拿许可证；满了就在这里排队等
        return await client.get(path)
                                 # 离开 with 自动归还，异常时也会归还
results = await asyncio.gather(*(fetch(p) for p in paths))
```

- 示例里 9 个请求、上限 3，记录到的最大并发是 3；9 个 0.1 秒的任务在上限 3 时总耗时约 0.3 秒（实测 `round(耗时, 1)` 为 0.3）。
- 前端类比：`p-limit(3)`。区别是 Python 标准库就带。
- **Semaphore 限的是"同时进行的数量"，不是"每秒多少个"**。上游按 RPM / TPM（每分钟请求数、token 数）限流时，要用令牌桶（第 28 周）。
- 任务量特别大（几万个）时，gather 会一次性创建几万个协程对象，更好的做法是 `asyncio.Queue` + 固定数量的 worker，M30 和第 34 周的 Worker 都是这个思路。

**2. httpx.AsyncClient 的正确姿势**

| 要点 | 写法 | 为什么 |
| --- | --- | --- |
| 复用一个客户端 | `async with httpx.AsyncClient(base_url=...) as client:` | 每次新建会丢掉连接池，重新握手；FastAPI 里在 lifespan 创建一个全局用 |
| 设超时 | `timeout=httpx.Timeout(30, connect=5)` | 默认 5 秒；流式输出的大模型请求要把 read 调大 |
| 连接池上限 | `limits=httpx.Limits(max_connections=100, max_keepalive_connections=20)` | 这就是默认值；Semaphore 再小也不会超过它 |
| 错误状态码 | `r.raise_for_status()` | 默认 500 也不会抛异常（实测 `r.is_success` 为 False），和 fetch 一样要自己判断 |
| 连接失败重试 | `httpx.AsyncHTTPTransport(retries=2)` | 只重试连接错误；429 / 5xx 重试要自己写（第 19 周） |

异常层级：`httpx.TimeoutException`（连接、读、写、等连接池超时都算）和 `httpx.HTTPStatusError`（raise_for_status 抛的）是最常用的两个，前者可以重试，后者要看状态码：429 和 5xx 可以重试，400、401 重试没有意义。

**3. MockTransport：测试不出网**

- 示例里 `fake_upstream` 是一个 async 函数，接收 `httpx.Request`，返回 `httpx.Response`；可以按路径返回 500、模拟延迟，还能统计并发数。
- 代码不用改：生产传真实 transport，测试传 MockTransport。这也是依赖注入（第 200 天）。
- MockTransport 不会触发 httpx 自己的网络超时，所以示例用 `asyncio.timeout(0.2)` 演示"慢请求被掐掉"，取消后 `running` 回到 0，说明上游处理函数的 finally 执行了。

**4. 对照 Node**

|  | Node / 前端 | Python |
| --- | --- | --- |
| HTTP 客户端 | fetch / axios / undici | httpx（异步）/ requests（只有同步） |
| 并发上限 | p-limit | asyncio.Semaphore |
| 超时 | AbortSignal.timeout | httpx.Timeout / asyncio.timeout |
| 测试替身 | msw / nock | httpx.MockTransport / respx |

**在协程里绝不用 requests**：它是同步阻塞的，会卡住事件循环（第 205 天）。

**在 YokeAgent 里**：模型网关为每个厂商维护一个 AsyncClient 和一个 Semaphore（按厂商的并发配额设置）；Agent 并行工具调用也套一层 Semaphore，防止一次打出几十个请求；所有对外请求的单元测试都用 MockTransport。

**面试这样答：**并发上限我用 asyncio.Semaphore 控制，async with 拿到许可才发请求，异常时也会自动归还，配合 gather 使用；它限制的是同时进行的数量，按每分钟请求数限流还需要令牌桶。HTTP 用 httpx.AsyncClient，整个应用复用一个实例以利用连接池，显式设置超时，用 raise_for_status 把错误状态码转成异常，再区分超时、429、5xx 这类可重试错误和 4xx 不可重试错误。测试里用 MockTransport 替换传输层，不依赖网络，还能模拟慢响应和 500。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day26_semaphore_httpx.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 208        # 打开这一天
node study-days/day.js 208 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with httpx==0.29.0 python day26_semaphore_httpx.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def fake_upstream()` |
| 25 | `def fetch()` |
| 37 | `def main()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""Semaphore 限制并发 + httpx 异步请求。用 MockTransport 模拟上游，不依赖网络。"""
import asyncio
```

#### 第 2 段 · 原文件第 4 行

```python
import httpx
```

#### 第 3 段 · 原文件第 6～7 行

```python
running = 0  # 当前有多少请求正在"上游"处理
peak = 0  # 观察到的最大并发数
```

#### 第 4 段 · 原文件第 10～22 行

```python
async def fake_upstream(request: httpx.Request) -> httpx.Response:
    """模拟模型 API：每个请求耗时 50ms；/slow 很慢；/boom 返回 500。"""
    global running, peak
    running += 1
    peak = max(peak, running)
    try:
        path = request.url.path
        await asyncio.sleep(1.0 if path == "/slow" else 0.05)
        if path == "/boom":
            return httpx.Response(500, json={"error": "upstream down"})
        return httpx.Response(200, json={"id": path.strip("/"), "q": request.url.params.get("q")})
    finally:
        running -= 1
```

#### 第 5 段 · 原文件第 25～34 行

```python
async def fetch(client: httpx.AsyncClient, sem: asyncio.Semaphore, path: str) -> str:
    async with sem:  # 拿到"许可证"才发请求，最多 3 个同时在路上
        try:
            r = await client.get(path, params={"q": "hi"})
            r.raise_for_status()  # 4xx / 5xx 变成异常，对照 fetch 要自己判断 res.ok
            return f"{path} -> {r.json()}"
        except httpx.TimeoutException:
            return f"{path} -> 超时"
        except httpx.HTTPStatusError as e:
            return f"{path} -> HTTP {e.response.status_code}"
```

#### 第 6 段 · 原文件第 37～48 行

```python
async def main() -> None:
    sem = asyncio.Semaphore(3)
    transport = httpx.MockTransport(fake_upstream)
    # 一个 AsyncClient 复用连接池，别在循环里每次新建（对照复用同一个 axios 实例）
    async with httpx.AsyncClient(
        transport=transport, base_url="https://llm.local", timeout=httpx.Timeout(0.5)
    ) as client:
        paths = [f"/r{i}" for i in range(8)] + ["/boom"]
        results = await asyncio.gather(*(fetch(client, sem, p) for p in paths))
        for line in results:
            print(line)
        print("最大并发:", peak)
```

#### 第 7 段 · 原文件第 50～56 行

```python
        # MockTransport 不会真的触发网络超时，这里用 asyncio.timeout 演示"慢请求被掐掉"
        try:
            async with asyncio.timeout(0.2):
                await client.get("/slow")
        except TimeoutError:
            print("/slow -> 0.2 秒超时，已取消")
        print("取消后正在处理的请求数:", running)
```

#### 第 8 段 · 原文件第 59 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
/r0 -> {'id': 'r0', 'q': 'hi'}
/r1 -> {'id': 'r1', 'q': 'hi'}
/r2 -> {'id': 'r2', 'q': 'hi'}
/r3 -> {'id': 'r3', 'q': 'hi'}
/r4 -> {'id': 'r4', 'q': 'hi'}
/r5 -> {'id': 'r5', 'q': 'hi'}
/r6 -> {'id': 'r6', 'q': 'hi'}
/r7 -> {'id': 'r7', 'q': 'hi'}
/boom -> HTTP 500
最大并发: 3
/slow -> 0.2 秒超时，已取消
取消后正在处理的请求数: 0
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
sem = asyncio.Semaphore(3)
# 9 个任务，每个在 async with sem 里 await asyncio.sleep(0.1)
# 用 gather 一起跑，总耗时约？
```

- A. 0.1 秒
- B. 0.3 秒
- C. 0.9 秒

<details><summary>答案与解析</summary>

**正确答案：B**。每批最多 3 个，9 个分 3 批，约 0.3 秒（实测 round 后为 0.3）。

</details>

### 2. 看代码，猜输出

```python
r = await client.get("/x")   # 上游返回 500
print(r.status_code, r.is_success)
```

- A. 抛出 HTTPStatusError
- B. 500 False
- C. 500 True

<details><summary>答案与解析</summary>

**正确答案：B**。httpx 默认不会因为状态码抛异常，和 fetch 一样，要调用 r.raise_for_status()。

</details>

### 3. 先作答

上游限制"每分钟最多 60 次请求"，用 Semaphore(60) 够不够？

- A. 够
- B. 不够，Semaphore 限的是同时进行的数量，不是速率
- C. 设成 Semaphore(1) 就够

<details><summary>答案与解析</summary>

**正确答案：B**。请求很快时，Semaphore(60) 一分钟内可能发出几百次。按速率限流要用令牌桶 / 漏桶。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Semaphore 解决什么问题？和限流有什么区别？</summary>

限制同时进行的协程数量；它不限每秒 / 每分钟的请求数，速率限制要用令牌桶。

</details>

<details><summary>2. httpx.AsyncClient 的三个使用要点？</summary>

全局复用一个实例（连接池）、显式设置超时、用 raise_for_status 把 4xx / 5xx 变成异常。

</details>

<details><summary>3. 怎么测发 HTTP 请求的异步代码？</summary>

用 httpx.MockTransport 注入假的传输层，按路径返回响应、模拟延迟和错误，不依赖网络。

</details>

## 动手任务

写 `day26.py`（`uv run --with httpx==0.29.0 python day26.py`）：用 MockTransport 模拟一个"每次最多处理 2 个请求，超过就返回 429"的上游（在处理函数里统计并发）。先不加 Semaphore 发 6 个请求，统计 429 的数量；再加 `Semaphore(2)` 重跑，确认 429 为 0。交付：两次运行的输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 asyncio.Semaphore 和 httpx 异步请求。请你扮演模型网关的技术负责人，问我 4 个设计问题：并发上限设多少、AsyncClient 在哪里创建和关闭、哪些错误该重试、怎么在测试里模拟上游 429。一次问一个，根据我的回答追问细节，指出我考虑不周的地方，不要直接给方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 208 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day207](../Day207/README.md) ｜ [总目录](../INDEX.md) ｜ [Day209 →](../Day209/README.md)
