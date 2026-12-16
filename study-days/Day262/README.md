# Day 262 · 断线重连与事件补发

> 第 38 周 · 实时通信与 Generative UI ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-08（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能实现 SSE 断线续传：服务端按 seq 保存事件，客户端重连时带 Last-Event-ID 只补发之后的，客户端按 seq 去重；缺口太大时让前端拉快照重建

**为什么值得学**：手机切网络、电脑合盖、服务端发版都会断线，长任务的 Agent 一跑几分钟，断一次就丢一半过程是不可接受的；M38 验收标准第一条就是"重连时用 Last-Event-ID 补发"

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
- `node study-days/day.js 262`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 262 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 262 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 262 天：断线重连与事件补发」，阶段目标：能实现 SSE 断线续传：服务端按 seq 保存事件，客户端重连时带 Last-Event-ID 只补发之后的，客户端按 seq 去重；缺口太大时让前端拉快照重建。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. SSE 断线续传的完整流程？
2. 缺口补不上怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Last-Event-ID | 浏览器重连时自动带上的请求头，值是上一次收到的最后一条事件的 id |
| 回放缓冲（Replay Buffer） | 服务端保存最近一批事件，供重连的客户端补发。真实项目放 Redis Stream 或数据库表 |
| 快照（Snapshot） | 某个时刻 Run 的完整状态（每一步、当前输出、审批状态），加上它对应的 last_seq |
| 至少一次（at-least-once） | 保证不丢，但可能重复。配合客户端按 seq 去重，效果上就是"恰好一次" |
| 指数退避 + 抖动 | 重连等待时间 1s、2s、4s…… 再加随机量，防止服务端重启时所有客户端同一秒涌进来 |

**结论**：续传要三方配合。**服务端**按 seq 存事件，收到 `Last-Event-ID` 就从它之后开始补发，再接上实时事件；**客户端**记住最后的 seq，丢弃 `seq  5` 的事件全部发出（今天输出里的 `补发 [6, 7, 8]`），然后切到实时推送。
4. 客户端 reducer 按 seq 去重，页面无感恢复。

**2. 最容易漏的一个坑：补发和实时之间的缝隙**

如果服务端先查历史、再订阅实时，查完历史到订阅成功之间产生的事件就丢了。正确顺序：**先订阅实时（先缓存起来），再查历史，发完历史后再发缓存里 seq 更大的部分**。用 Redis Stream 就简单得多：历史用 `XRANGE` 读，实时用 `XREAD BLOCK` 从同一个 id 接着读，SSE 的 id 直接用 seq，不会有缝隙。

```
@app.get("/runs/{run_id}/events")
async def run_events(run_id: str, request: Request):
    last = int(request.headers.get("last-event-id", "0"))
    async def gen():
        if last and last < await oldest_seq(run_id) - 1:        # 补不全
            yield "event: reset\ndata: {}\n\n"
            return
        async for ev in read_from(run_id, after=last):          # 历史 + 实时，同一个游标
            if await request.is_disconnected():                  # 客户端走了就退出，别空转
                break
            yield f"id: {ev.seq}\nevent: {ev.type}\ndata: {ev.json()}\n\n"
    return StreamingResponse(gen(), media_type="text/event-stream")
```

**3. 补不上时：reset + 快照**

今天代码只保留最近 5 条（seq 4～8）。客户端带 `Last-Event-ID=1` 回来，缺的 2、3 已经被淘汰，服务端发 `reset`，前端丢掉本地状态，`GET /runs/r1` 拿快照（里面带 `last_seq`），再用这个 seq 重新订阅。前端类比：React Query 的 `invalidateQueries` 之后重新拉数据。**快照接口本身就是"刷新页面"时的首屏接口**，等于一套代码解决两个问题。

**4. 客户端要点**

- **去重**：补发是"至少一次"，网络抖动时同一条可能到两次，reducer 第一行就判断 `ev.seq <= state.lastSeq`。
- **发现缺口**：收到的 seq 比 `lastSeq + 1` 大，说明中间漏了，主动断开重连补发。
- **用 fetch 实现时**：没有自动重连，要自己写指数退避 + 抖动（1s、2s、4s，上限 30s），并手动带 `Last-Event-ID` 头。
- **别无限重连**：收到 `run.finished` 后主动 `close()`；服务端返回 204 或非 `text/event-stream`，EventSource 会停止重连。
- **页面隐藏**：`visibilitychange` 时可以断开省资源，回来时带 lastSeq 重连，体验一样。

**5. 多实例部署**

事件存在进程内存里，重连打到另一台机器就补不了。事件日志必须放共享存储：Redis Stream（设 `MAXLEN` 和过期时间）做热数据，PostgreSQL 的 `run_events(run_id, seq, type, payload)` 表做长期存储，回放和审计都从表里读。

**面试这样答：**我的事件都带一个 Run 内递增的 seq，作为 SSE 的 id。断线后浏览器自动重连并带上 Last-Event-ID，服务端从共享的事件日志里补发 seq 更大的事件，再接上实时流，历史和实时用同一个游标读，避免中间有缝隙。客户端按 seq 去重，所以至少一次投递在效果上就是恰好一次。如果缺口已经超出缓冲范围，服务端发 reset，前端拉快照重建，快照接口和刷新页面的首屏接口是同一个。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day220_resume.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 262        # 打开这一天
node study-days/day.js 262 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day220_resume.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `class Handler` |
| 13 | `def do_GET()` |
| 30 | `def log_message()` |
| 33 | `def events()` |
| 51 | `def consume()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# 断线补发：服务端按 seq 保存最近的事件，客户端重连时带 Last-Event-ID，只补发之后的；太旧就让前端拉快照
import http.client
import json
import threading
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
```

#### 第 2 段 · 原文件第 8～10 行

```python
BUFFER = deque(maxlen=5)                     # 只保留最近 5 条（真实项目放 Redis Stream / 数据库）
for seq in range(1, 9):
    BUFFER.append({"seq": seq, "type": "step.finished" if seq % 2 == 0 else "step.started"})
```

#### 第 3 段 · 原文件第 12～27 行

```python
class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        last = int(self.headers.get("Last-Event-ID") or 0)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        oldest = BUFFER[0]["seq"]
        if last and last < oldest - 1:       # 缺的那段已经被淘汰，补不全
            frames = [f"event: reset\ndata: {json.dumps({'snapshot_url': '/runs/r1'})}\n\n"]
        else:
            frames = [f"id: {e['seq']}\nevent: {e['type']}\ndata: {json.dumps(e)}\n\n"
                      for e in BUFFER if e["seq"] > last]
        try:
            for f in frames:
                self.wfile.write(f.encode())
        except (BrokenPipeError, ConnectionResetError):  # 客户端提前断开是常态，不算错误
```

#### 第 4 段 · 原文件第 28 行

```python
            pass
```

#### 第 5 段 · 原文件第 30～31 行

```python
    def log_message(self, *args) -> None:
        pass
```

#### 第 6 段 · 原文件第 33～45 行

```python
def events(port: int, last_id: int | None):
    conn = http.client.HTTPConnection("127.0.0.1", port)
    conn.request("GET", "/runs/r1/events", headers={"Last-Event-ID": str(last_id)} if last_id else {})
    block: dict[str, str] = {}
    for raw in iter(conn.getresponse().readline, b""):
        line = raw.decode().rstrip("\n")
        if line:
            k, _, v = line.partition(": ")
            block[k] = v
        elif block:
            yield block
            block = {}
    conn.close()
```

#### 第 7 段 · 原文件第 47～49 行

```python
server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
port, seen = server.server_address[1], []
```

#### 第 8 段 · 原文件第 51～65 行

```python
def consume(last_id: int | None, stop_at: int | None = None) -> None:
    got: list[int] = []
    for ev in events(port, last_id):
        if ev.get("event") == "reset":
            print(f"  收到 reset -> 丢弃本地状态，GET {json.loads(ev['data'])['snapshot_url']} 拉快照")
            return
        seq = int(ev["id"])
        if seen and seq <= seen[-1]:
            continue                          # 去重：重复到达的事件直接丢
        seen.append(seq)
        got.append(seq)
        if seq == stop_at:
            print(f"  收到 {got}，读到 seq={seq} 时网络断了")
            return
    print(f"  补发 {got}")
```

#### 第 9 段 · 原文件第 67～71 行

```python
print("第 1 次连接（服务端只剩 seq 4～8）:"); consume(None, stop_at=5)
print("第 2 次连接 Last-Event-ID=5:"); consume(seen[-1])
print("收到的 seq:", seen)
print("另一个客户端很久才回来 Last-Event-ID=1:"); consume(1)
server.shutdown()
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 次连接（服务端只剩 seq 4～8）:
  收到 [4, 5]，读到 seq=5 时网络断了
第 2 次连接 Last-Event-ID=5:
  补发 [6, 7, 8]
收到的 seq: [4, 5, 6, 7, 8]
另一个客户端很久才回来 Last-Event-ID=1:
  收到 reset -> 丢弃本地状态，GET /runs/r1 拉快照
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 今天的代码里，带 Last-Event-ID=1 的客户端为什么收到 reset？

- A. 服务端出 bug 了
- B. 缓冲只剩 seq 4～8，客户端缺的 2、3 已经被淘汰，补不全
- C. Last-Event-ID 不能是 1
- D. 客户端没有带请求头

<details><summary>答案与解析</summary>

**正确答案：B**。判断条件 last &lt; oldest - 1，即 1 &lt; 3，缺口补不上，只能拉快照。

</details>

### 2. 先作答

服务端实现补发时，"先查历史事件，再订阅实时事件"有什么问题？

- A. 没问题
- B. 查完历史到订阅成功之间产生的事件会丢
- C. 会让 seq 变小
- D. 浏览器会报错

<details><summary>答案与解析</summary>

**正确答案：B**。要先订阅再查历史，或者用 Redis Stream 这种历史和实时共用一个游标的结构。

</details>

### 3. 先作答

既然服务端按 Last-Event-ID 补发，为什么客户端还要按 seq 去重？

- A. 不需要
- B. 补发是至少一次，网络抖动或缝隙处理时同一条可能到两次
- C. 为了排序
- D. 为了压缩

<details><summary>答案与解析</summary>

**正确答案：B**。至少一次 + 幂等处理 = 效果上恰好一次。

</details>

### 4. 先作答

YokeAgent 部署了 3 个实例，事件保存在进程内存的 deque 里，会出什么问题？

- A. 性能太好
- B. 重连打到别的实例时找不到事件，补发失败
- C. 没有问题
- D. seq 会重复

<details><summary>答案与解析</summary>

**正确答案：B**。事件日志要放 Redis Stream 或数据库这种所有实例共享的存储。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. SSE 断线续传的完整流程？</summary>

事件带递增 seq 作为 id；浏览器重连自动带 Last-Event-ID；服务端从共享事件日志补发之后的事件再接实时；客户端按 seq 去重。

</details>

<details><summary>2. 缺口补不上怎么办？</summary>

服务端发 reset，前端丢弃本地状态，拉快照（带 last_seq）重建，再从这个 seq 订阅；快照接口复用刷新页面的首屏接口。

</details>

## 动手任务

在今天代码的基础上：① 把 `BUFFER` 换成 SQLite 表 `run_events(run_id, seq, type, payload)`，补发用 `SELECT ... WHERE seq > ? ORDER BY seq`；② 加一个 `GET /runs/r1` 快照接口，返回所有步骤状态和 `last_seq`；③ 客户端收到 reset 后真的去拉快照，并从 `last_seq` 继续订阅。输出要能看到"拉快照 → 从 seq=N 继续 → 收到剩余事件"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我用 SSE + Last-Event-ID 实现了 Agent 事件的断线续传（下面粘贴服务端和客户端代码）。请你扮演资深后端，帮我找边界情况：服务端重启、多实例、补发和实时之间的缝隙、缓冲淘汰、客户端重复收到、页面切到后台。每次只提一个场景，问我"这时会发生什么"，等我回答后再告诉我有没有想漏，不要直接写出修复代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 262 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day261](../Day261/README.md) ｜ [总目录](../INDEX.md) ｜ [Day263 →](../Day263/README.md)
