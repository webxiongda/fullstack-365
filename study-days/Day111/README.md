# Day 111 · 项目 M16：AI 全栈 v1 上线

> 第 16 周 · AI 全栈整合 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-04-03（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M16：知识库问答平台 v1 部署到 ECS（登录、知识库、流式问答、引用、用量统计），README 有架构图和指标，写好简历 v1，阶段二收官

**为什么值得学**：这是阶段二的收官里程碑：做完你就有了一个外网可访问、有数据、讲得清每一层取舍的 AI 全栈作品，保底可以投 AI 应用全栈岗；后面的 Agent 平台也都建在它上面

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. M16 上线的 5 个功能？
2. SSE 接口上线要配的 Nginx 参数？
3. 简历项目描述的写法？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时，可以拆成两次）**，比平时多一项简历。目标是 **M16：AI 全栈 v1 上线**。技术栈：React + FastAPI + pgvector。按下面 8 步做，**每一步都在本地验证通过再进行下一步**。

**第 1 步：功能盘点（15 分钟）**：对照下表逐项点一遍，没做完的先补最小版本，不要在今天加新功能。

| 模块 | 最小可演示 | 来自 |
| --- | --- | --- |
| 登录 | 账号密码登录，JWT，演示账号 | M7 |
| 知识库 | 新建知识库、上传 md / pdf、解析状态、删除 | M13、第 107 天 |
| 流式问答 | 多轮对话、停止、重新生成、Markdown | M9、M15 |
| 引用 | 回答下方显示出处文档和片段，可点开原文 | M13 |
| 用量统计 | 每个用户 / 租户的请求数、token、费用 | M11 |

**第 2 步：演示账号和演示数据（20 分钟）**：建一个演示租户，预置 1 个知识库（比如公开的员工手册样例）和 5 个推荐问题。演示账号**只读**（不能删知识库、不能上传超过 3 个文件），按账号限流（每分钟 5 次、每天 100 次），每天凌晨用定时任务重置演示数据。演示账号的密码放在 README 里可以，但它必须是只读、限流、和你的管理员账号完全隔离的。

**第 3 步：生产配置（20 分钟）**：模型 Key、数据库密码、JWT secret 全部放服务器上的 `.env`（`chmod 600`，不进 Git）；CORS 只允许自己的域名；关掉 FastAPI 的 `/docs` 或加鉴权；日志里不打印 prompt 全文和 Key；给模型调用设置每日费用上限（第 75 天的配额），防止被刷。

**第 4 步：部署（40 分钟）**：在 M8 的 compose 基础上加两个变化：PostgreSQL 换成 `pgvector/pgvector` 镜像；前端 `pnpm build` 后由 Nginx 直接托管静态文件。SSE 那一段 Nginx 配置：

```
location /api/ {
    proxy_pass http://api:8000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_buffering off;            # SSE 不缓冲
    proxy_read_timeout 300s;        # 长回答不被 60 秒掐断
    client_max_body_size 20m;       # 和上传接口的上限一致
}
location / {
    root /usr/share/nginx/html;
    try_files $uri /index.html;     # React Router 刷新不 404
}
```

如果服务器上已有宝塔等面板占用 80 / 443，按 M8 的做法 compose 里的 nginx 只监听 `127.0.0.1:8080`，在面板站点里反代过去，并在面板里同样关掉缓冲。

**第 5 步：冒烟脚本接到部署流程（20 分钟）**：今天的代码就是冒烟脚本：不设环境变量时起一个本地假服务演示；设了 `SMOKE_BASE_URL` 和 `SMOKE_PASSWORD` 就直接测线上。把它加到 GitHub Actions 的部署 job 最后一步，任何一项 FAIL 就回滚（第 54 天）。

**第 6 步：测指标写进 README（25 分钟）**

- **首 Token 时延**：用第 109 天的方法，在线上对 20 个评测问题各问一次，记录 TTFT P50 / P95、端到端 P50、平均 token 和单次成本，写明模型、并发数、测试日期。
- **评测指标**：第 14 周的评测集跑一遍，写召回率@5、MRR、忠实度，以及"优化前 → 优化后"的对比。
- 数字要真实，测出来不好看也照实写，再写一句"下一步怎么优化"。面试官看到具体的测试条件，比看到漂亮数字更信任你。

**第 7 步：README（20 分钟）**：结构是：一句话介绍 + 在线演示地址和演示账号 → 架构图（Mermaid，画出浏览器、Nginx、api、worker、PostgreSQL + pgvector、Redis、模型网关、上游模型）→ 功能截图 → 指标表 → 本地运行步骤（`docker compose up` 一条命令能跑起来）→ 关键设计取舍（3～5 条，每条两句话）。

**第 8 步：简历 v1（30 分钟）**：项目描述用下面的模板，数字全部来自第 6 步。

```
YokeAgent 企业知识库问答平台（个人项目，2026.12 - 2027.04）  github.com/xxx/yoke-agent | 在线演示
技术栈：React 19 / TypeScript / FastAPI / PostgreSQL + pgvector / Redis / arq / Docker / Nginx
- 设计多租户 RAG 链路：文档异步解析切片，BM25 + 向量混合检索 + RRF + 重排，
  基于 50 条评测集把召回率@5 从 __% 提升到 __%，忠实度 __
- 自研模型网关：OpenAI 兼容多厂商适配、指数退避重试、Fallback、语义缓存、按租户配额限流，
  缓存命中率 __%，单次问答成本 __ 元
- 流式问答全链路：SSE 事件协议、停止 / 重新生成、断开落库；首 Token P95 __ 秒
- 多轮对话上下文管理：按轮裁剪 + 增量结构化摘要，提示注入三道闸门 + __ 条红队回归用例
- docker compose 部署阿里云 ECS，GitHub Actions 跑 ruff + pytest + 冒烟测试，失败自动回滚
```

**常见坑汇总**：pgvector 镜像和本地 PostgreSQL 大版本不一致导致迁移失败；前端 `VITE_API_BASE` 打包时写死成了 localhost；SSE 在面板 Nginx 那一层被缓冲；演示账号能删数据；模型 Key 写进了前端代码；README 的指标没有测试条件。

**做完之后面试怎么讲**：这是我的 AI 全栈基本盘：前端、后端、模型网关、RAG、评测、部署都是自己做的。我可以从一次提问的全链路讲起，每一层都能说清做了什么、为什么这样选、数据是多少。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day111_smoke.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 111        # 打开这一天
node study-days/day.js 111 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day111_smoke.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `class FakeYoke` |
| 15 | `def log_message()` |
| 18 | `def reply()` |
| 24 | `def do_GET()` |
| 30 | `def do_POST()` |
| 44 | `def call()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～7 行

```python
# M16 上线冒烟脚本：设了 SMOKE_BASE_URL 就测真实线上环境；没设就起一个本地假服务演示
import json
import os
import threading
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
```

#### 第 2 段 · 原文件第 9～11 行

```python
VERSION = "v1.0.0"
PASSWORD = os.environ.get("SMOKE_PASSWORD", "placeholder-local-only")  # 演示账号密码只从环境变量读
USAGE = {"requests": 0}
```

#### 第 3 段 · 原文件第 14～16 行

```python
class FakeYoke(BaseHTTPRequestHandler):
    def log_message(self, *args) -> None:  # 关掉访问日志，输出保持干净
        pass
```

#### 第 4 段 · 原文件第 18～22 行

```python
    def reply(self, code: int, body: dict) -> None:
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())
```

#### 第 5 段 · 原文件第 24～28 行

```python
    def do_GET(self) -> None:
        if self.path == "/health":
            return self.reply(200, {"status": "ok", "db": True, "redis": True, "version": VERSION})
        authed = self.headers.get("Authorization") == "Bearer t1"
        self.reply(200, USAGE) if authed and self.path == "/api/usage/me" else self.reply(401, {})
```

#### 第 6 段 · 原文件第 30～41 行

```python
    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/api/auth/login":
            ok = body == {"username": "demo", "password": PASSWORD}
            return self.reply(200, {"access_token": "t1"}) if ok else self.reply(401, {})
        USAGE["requests"] += 1
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for event, data in [("meta", {"message_id": "m1"}), ("delta", {"text": "30 天内"}),
                            ("citations", [{"doc": "报销制度.pdf"}]), ("done", {})]:
            self.wfile.write(f"event: {event}\ndata: {json.dumps(data)}\n\n".encode())
```

#### 第 7 段 · 原文件第 44～51 行

```python
def call(base: str, path: str, data: dict | None = None, token: str = "") -> tuple[int, str, bytes]:
    req = urllib.request.Request(base + path, data=json.dumps(data).encode() if data else None,
                                 headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.headers.get("Content-Type", ""), r.read()
    except urllib.error.HTTPError as e:
        return e.code, "", b""
```

#### 第 8 段 · 原文件第 54～58 行

```python
base = os.environ.get("SMOKE_BASE_URL")
if not base:
    server = ThreadingHTTPServer(("127.0.0.1", 0), FakeYoke)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
```

#### 第 9 段 · 原文件第 60～75 行

```python
checks: list[tuple[str, bool]] = []
code, _, raw = call(base, "/health")
checks.append(("健康检查 200 且版本正确", code == 200 and json.loads(raw)["version"] == VERSION))
checks.append(("错误密码被拒绝", call(base, "/api/auth/login", {"username": "demo", "password": "wrong"})[0] == 401))
code, _, raw = call(base, "/api/auth/login", {"username": "demo", "password": PASSWORD})
token = json.loads(raw)["access_token"] if code == 200 else ""
checks.append(("演示账号能登录", bool(token)))
before = json.loads(call(base, "/api/usage/me", token=token)[2] or b"{}").get("requests", 0)
code, ctype, raw = call(base, "/api/chat/stream", {"conversation_id": "smoke", "message": "发票多久内报销？"}, token)
events = [line[7:] for line in raw.decode().splitlines() if line.startswith("event: ")]
checks.append(("流式接口是 text/event-stream", ctype.startswith("text/event-stream")))
checks.append(("事件顺序 meta → delta → citations → done", events[:1] == ["meta"] and events[-2:] == ["citations", "done"]))
after = json.loads(call(base, "/api/usage/me", token=token)[2] or b"{}").get("requests", 0)
checks.append(("用量统计 +1", after == before + 1))
checks.append(("未登录不能看用量", call(base, "/api/usage/me")[0] == 401))
for name, ok in checks:
```

#### 第 10 段 · 原文件第 76～77 行

```python
    print("PASS" if ok else "FAIL", name)
print(f"{sum(ok for _, ok in checks)}/{len(checks)} 通过")
```

### 参考输出（你的程序最后应该打印出这些）

```text
PASS 健康检查 200 且版本正确
PASS 错误密码被拒绝
PASS 演示账号能登录
PASS 流式接口是 text/event-stream
PASS 事件顺序 meta → delta → citations → done
PASS 用量统计 +1
PASS 未登录不能看用量
7/7 通过
```

## 本周项目里程碑 M16

**AI 全栈 v1 上线** ｜ 技术栈：React + FastAPI + pgvector

知识库问答平台 v1 部署到 ECS：登录、知识库、流式问答、引用、用量统计；写简历 v1

验收标准：

- [ ] 外网可访问，有演示账号
- [ ] README 有架构图和本地运行步骤
- [ ] 首 Token 时延和评测指标写进 README
- [ ] 简历 v1 写好，项目描述有数据

**面试讲法**：这是我的 AI 全栈基本盘：前端、后端、模型网关、RAG、评测、部署都是自己做的，可以讲清每一层的取舍。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的冒烟脚本（本地假服务）
# 最后一行输出是？
```

- A. 7/7 通过
- B. 6/7 通过
- C. 0/7 通过

<details><summary>答案与解析</summary>

**正确答案：A**。健康检查、错误密码被拒、登录、content-type、事件顺序、用量 +1、未登录被拒，7 项全部 PASS。

</details>

### 2. 先作答

线上演示账号最重要的限制是？

- A. 密码足够复杂
- B. 只读、按账号限流、和管理员账号隔离、每天重置演示数据
- C. 只能在工作时间登录

<details><summary>答案与解析</summary>

**正确答案：B**。演示账号的密码是公开的，安全靠权限和限流，而不是靠密码。

</details>

### 3. 先作答

React 前端部署到 Nginx 后，在 /chat/123 页面刷新出现 404，怎么修？

- A. 改用 HashRouter 以外没有办法
- B. 后端加一个 /chat/123 接口
- C. location / 里加 try_files $uri /index.html

<details><summary>答案与解析</summary>

**正确答案：C**。前端路由由 React Router 处理，Nginx 找不到对应文件时要回退到 index.html。

</details>

### 4. 先作答

README 里写"首 Token 时延 0.3 秒"，最需要补充的是？

- A. 测试条件：模型、prompt 长度、并发数、P50 还是 P95、测试日期
- B. 不用补充
- C. 换一个更好看的数字

<details><summary>答案与解析</summary>

**正确答案：A**。没有测试条件的数字没法比较，也经不起面试官追问。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M16 上线的 5 个功能？</summary>

登录（演示账号）、知识库（上传解析）、流式问答（停止、重新生成）、引用溯源、用量统计。

</details>

<details><summary>2. SSE 接口上线要配的 Nginx 参数？</summary>

proxy_buffering off、proxy_read_timeout 调大、proxy_http_version 1.1；上传接口配 client_max_body_size。

</details>

<details><summary>3. 简历项目描述的写法？</summary>

每条"做了什么 + 用了什么方案 + 结果数字"，数字来自评测集和线上测量，README 里能找到出处。

</details>

## 动手任务

按上面 8 步完成 M16。**验收标准**（和"项目"页一致）：① 外网可访问，有演示账号；② README 有架构图和本地运行步骤；③ 首 Token 时延和评测指标写进 README；④ 简历 v1 写好，项目描述有数据。交付：在线地址、仓库链接、冒烟脚本对线上环境运行 7/7 通过的截图、简历 v1 PDF。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了阶段二的收官里程碑 M16：React + FastAPI + pgvector 的知识库问答平台 v1 部署到阿里云 ECS，有演示账号、流式问答、引用、用量统计，README 写了架构图、首 Token 时延和评测指标，也写好了简历 v1（粘贴项目描述）。请你扮演 AI 应用公司的技术面试官做 20 分钟项目深挖：先看我的简历项目描述，挑出最可疑的 2 个数字追问它是怎么测出来的，再围绕部署安全、演示账号防滥用、线上故障排查连环追问。一次只问一个问题，不要替我回答，最后告诉我简历里哪一条最需要改、怎么改。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 111 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day110](../Day110/README.md) ｜ [总目录](../INDEX.md) ｜ [Day112 →](../Day112/README.md)
