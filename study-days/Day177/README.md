# Day 177 · 文件上传与异步解析任务

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-15（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能实现"上传 → 校验 → 去重 → 返回 202 → 后台解析 → 前端轮询状态"的知识库文件上传，并说清直传 OSS、分片上传和解析状态机

**为什么值得学**：知识库产品的第一步就是传文件，上传和解析是 RAG 应用里最容易出线上问题的环节（大文件超时、重复解析、解析失败无提示）；也是全栈面试的常见实操题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 知识库上传接口做哪几件事？
2. 解析失败怎么处理？
3. 什么时候用前端直传 OSS？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| multipart/form-data | 浏览器上传文件用的请求格式，FastAPI 解析它需要安装 python-multipart |
| UploadFile | FastAPI 的上传文件对象，小文件在内存，超过约 1MB 自动落到临时文件，不会撑爆内存 |
| 202 Accepted | "收到了，正在处理"，适合解析这种耗时任务，配合查询状态的接口 |
| 内容哈希去重 | 用 sha256 算文件指纹，同一知识库里内容相同的文件不重复解析，也是"秒传"的原理 |
| 预签名 URL | 后端签一个有时效的上传地址，前端直接把文件传到 OSS，不经过业务服务器 |
| 魔数 | 文件开头的几个固定字节，比如 PDF 以 %PDF 开头，比看后缀更可靠 |

**结论**：上传接口只做四件事：**校验（类型、大小、文件名）→ 去重 → 落库 pending → 投递解析任务**，然后立刻返回 202。解析、切片、向量化放在 Worker 里，状态机是 `pending → parsing → ready / failed`，前端轮询或订阅状态。思路和第 232 天"API 只投递、Worker 执行"完全一样。

**1. 两种上传架构**

|  | 经后端中转（今天代码） | 前端直传 OSS |
| --- | --- | --- |
| 流程 | 浏览器 → Nginx → FastAPI → 存储 | 后端签预签名 URL → 浏览器直传 OSS → 回调或前端通知后端 |
| 优点 | 简单，校验都在后端 | 大文件不占业务服务器带宽和连接 |
| 缺点 | 大文件占连接，要调 client_max_body_size 和超时 | 多一步签名，回调要验签，内容校验放到 Worker 里做 |
| 适合 | 20MB 以内的文档 | 上百 MB 的文件、视频，配合分片上传和断点续传 |

**2. 校验清单（今天代码的 upload 函数）**

- **类型**：后缀白名单 + MIME，正式环境再看魔数（`%PDF`、docx 是 zip 以 `PK` 开头），防止 exe 改个后缀混进来。不支持的返回 415。
- **大小**：`await file.read(MAX + 1)`，多读 1 字节就能判断是否超限，超了返回 413。Nginx 的 `client_max_body_size` 也要配，在入口就挡掉。
- **文件名**：只取 basename，丢掉 `../`（路径穿越）；落盘时用生成的 id 做文件名，原始文件名只存数据库用来展示。今天输出里 `../../etc/报销制度.md` 被存成了 `报销制度.md`。
- **配额**：每个租户的文件数和总容量上限，超了返回 403 并提示升级。

**3. 去重和秒传**：按 `(kb_id, sha256)` 建唯一索引，同一知识库内容相同就返回已有的 file_id（今天的"重复上传"）。前端还能先在浏览器里算 hash（大文件用 Web Worker 分片算），先问后端"有没有"，有就直接秒传完成。

**4. 解析状态机和失败处理**

```
pending ──► parsing ──► chunking ──► embedding ──► ready
               │            │             │
               └────────────┴─────────────┴──► failed(error_code, error_msg)
                                                  │
                                         用户点"重新解析" ──► pending
```

- 每一步都更新状态和进度，失败原因落库（今天的 `UnicodeDecodeError`），前端显示"编码不支持，请另存为 UTF-8"这类可操作的提示，而不是"解析失败"。
- 解析任务要幂等：重试时先删掉这个文件已有的切片和向量再写，避免重复。
- 删除文件要级联删除切片和向量（第 143 天的元数据过滤靠 file_id）。

**5. BackgroundTasks 还是任务队列**：今天为了单文件演示用了 FastAPI 的 `BackgroundTasks`，它在同一个进程里、响应发出后执行，进程重启任务就丢了，也没有重试。**解析一律投递到 arq 队列**（第 50～51 天的重试、死信、幂等），BackgroundTasks 只适合发通知这种丢了也无所谓的小事。用 TestClient 测试时，后台任务会在请求返回前执行完，所以脚本里第二次上传时状态已经是 ready。

**6. 前端这边**

- **上传进度**：fetch 目前拿不到上传进度，用 XMLHttpRequest 的 `upload.onprogress`（axios 的 `onUploadProgress` 就是基于它）。
- **状态更新**：轮询 `GET /api/files/{id}`，间隔从 1 秒逐渐退避到 5 秒，ready 或 failed 就停；文件多时改用一个 SSE 连接推送整个知识库的解析进度。
- 多文件并发上传限制 3 个（第 208 天 Semaphore 的前端版：p-limit）。

**在 YokeAgent 里**：知识库文件管理页就是今天的接口；第 17 周以后，Agent 的"读取附件"工具也复用这套上传和解析流程。

**面试这样答：**上传接口只负责校验、去重、落库和投递：后缀加魔数校验类型，多读 1 字节判断大小，文件名只取 basename 防路径穿越，按知识库加 sha256 去重，然后返回 202 和 file_id。解析、切片、向量化在 arq Worker 里执行，状态机是 pending、parsing、ready、failed，失败原因落库并支持重新解析，重试前先清掉旧切片保证幂等。前端用 XHR 拿上传进度，轮询状态并逐步退避。大文件改成预签名 URL 直传 OSS 加分片上传。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day107_upload_parse.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 177        # 打开这一天
node study-days/day.js 177 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 --with python-multipart==0.0.34 python day107_upload_parse.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def parse_job()` |
| 29 | `def upload()` |
| 48 | `def status()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 文件上传 + 异步解析：校验类型和大小 → 内容哈希去重 → 先返回 202 → 后台解析切片 → 前端轮询状态
import hashlib
from pathlib import PurePosixPath
```

#### 第 2 段 · 原文件第 5～6 行

```python
from fastapi import BackgroundTasks, FastAPI, HTTPException, UploadFile
from fastapi.testclient import TestClient
```

#### 第 3 段 · 原文件第 8～11 行

```python
app = FastAPI()
FILES: dict[str, dict] = {}  # 代替 files 表：id、kb_id、sha256、status、chunks、error
ALLOWED = {".md", ".txt"}
MAX_BYTES = 2048  # 演示用 2KB，线上一般 20MB，同时在 Nginx 配 client_max_body_size
```

#### 第 4 段 · 原文件第 14～25 行

```python
def parse_job(file_id: str, data: bytes) -> None:
    """解析任务：生产环境投递到第 50 天的 arq 队列，这里用 BackgroundTasks 演示"""
    f = FILES[file_id]
    f["status"] = "parsing"
    try:
        text = data.decode("utf-8")
        chunks = [c.strip() for c in text.split("\n## ") if c.strip()]  # 按二级标题切片
        if not chunks:
            raise ValueError("文件没有可解析的正文")
        f.update(status="ready", chunks=len(chunks))
    except (UnicodeDecodeError, ValueError) as e:
        f.update(status="failed", error=type(e).__name__)  # 失败原因要落库，前端展示"重新上传"
```

#### 第 5 段 · 原文件第 28～43 行

```python
@app.post("/api/kb/{kb_id}/files", status_code=202)
async def upload(kb_id: str, file: UploadFile, background: BackgroundTasks) -> dict:
    name = PurePosixPath(file.filename or "").name  # 只取文件名，丢掉 ../ 之类的路径
    ext = PurePosixPath(name).suffix.lower()
    if ext not in ALLOWED:
        raise HTTPException(415, f"不支持的类型 {ext or '无后缀'}")
    data = await file.read(MAX_BYTES + 1)  # 多读 1 字节就能判断是否超限，不把大文件整个读进内存
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "文件过大")
    sha = hashlib.sha256(data).hexdigest()
    for fid, f in FILES.items():  # 同一知识库里内容相同的文件不重复解析
        if f["kb"] == kb_id and f["sha"] == sha:
            return {"file_id": fid, "status": f["status"], "dedup": True}
    fid = f"f_{len(FILES) + 1}"
    FILES[fid] = {"kb": kb_id, "name": name, "sha": sha, "status": "pending", "chunks": 0, "error": None}
    background.add_task(parse_job, fid, data)
```

#### 第 6 段 · 原文件第 44 行

```python
    return {"file_id": fid, "status": "pending", "dedup": False}  # 立刻返回，不让用户等解析
```

#### 第 7 段 · 原文件第 47～52 行

```python
@app.get("/api/files/{file_id}")
def status(file_id: str) -> dict:
    f = FILES.get(file_id) or {}
    if not f:
        raise HTTPException(404, "文件不存在")
    return {k: f[k] for k in ("name", "status", "chunks", "error")}
```

#### 第 8 段 · 原文件第 55～68 行

```python
client = TestClient(app)
doc = "# 报销制度\n## 时限\n30 天内提交\n## 材料\n发票和审批单\n## 例外\n丢票写情况说明".encode()
cases = [
    ("正常上传", ("../../etc/报销制度.md", doc)),
    ("重复上传", ("报销-副本.md", doc)),
    ("类型不对", ("setup.exe", b"MZ")),
    ("文件过大", ("big.txt", b"x" * 4096)),
    ("编码错误", ("gbk.txt", "报销".encode("gbk"))),
]
for label, (name, content) in cases:
    r = client.post("/api/kb/kb_hr/files", files={"file": (name, content)})
    print(f"{label}: {r.status_code} {r.json()}")
for fid in sorted(FILES):
    print("轮询", fid, client.get(f"/api/files/{fid}").json())
```

### 参考输出（你的程序最后应该打印出这些）

```text
正常上传: 202 {'file_id': 'f_1', 'status': 'pending', 'dedup': False}
重复上传: 202 {'file_id': 'f_1', 'status': 'ready', 'dedup': True}
类型不对: 415 {'detail': '不支持的类型 .exe'}
文件过大: 413 {'detail': '文件过大'}
编码错误: 202 {'file_id': 'f_2', 'status': 'pending', 'dedup': False}
轮询 f_1 {'name': '报销制度.md', 'status': 'ready', 'chunks': 4, 'error': None}
轮询 f_2 {'name': 'gbk.txt', 'status': 'failed', 'chunks': 0, 'error': 'UnicodeDecodeError'}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
r = client.post("/api/kb/kb_hr/files", files={"file": ("报销-副本.md", doc)})
print(r.status_code, r.json())
```

- A. 409 {'detail': '文件已存在'}
- B. 202 {'file_id': 'f_2', 'status': 'pending', 'dedup': False}
- C. 202 {'file_id': 'f_1', 'status': 'ready', 'dedup': True}

<details><summary>答案与解析</summary>

**正确答案：C**。内容和第一次上传完全一样，sha256 相同，直接返回已有的 f_1；TestClient 下后台任务已经跑完，所以是 ready。

</details>

### 2. 先作答

上传 setup.exe 和一个 4KB 的 big.txt，状态码分别是？

- A. 415 和 413
- B. 400 和 400
- C. 413 和 415

<details><summary>答案与解析</summary>

**正确答案：A**。415 Unsupported Media Type 表示类型不支持；413 Content Too Large 表示超过大小限制。

</details>

### 3. 先作答

为什么用 await file.read(MAX_BYTES + 1) 而不是 await file.read()？

- A. 速度更快
- B. 只需多读 1 字节就能判断是否超限，不会把超大文件整个读进内存
- C. 这样能读出文件类型

<details><summary>答案与解析</summary>

**正确答案：B**。读到的长度大于 MAX_BYTES 就说明超了，直接 413。

</details>

### 4. 先作答

前端要显示文件上传进度条，用什么？

- A. EventSource
- B. fetch 的 onprogress
- C. XMLHttpRequest 的 upload.onprogress（或 axios 的 onUploadProgress）

<details><summary>答案与解析</summary>

**正确答案：C**。fetch 目前拿不到上传进度，下载进度可以通过读 ReadableStream 自己算。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 知识库上传接口做哪几件事？</summary>

校验类型（后缀 + 魔数）、大小、文件名 → 按知识库 + sha256 去重 → 落库 pending → 投递解析任务 → 返回 202 和 file_id。

</details>

<details><summary>2. 解析失败怎么处理？</summary>

状态改 failed 并落库错误码和可操作的提示；支持重新解析；解析任务幂等，重试前先删旧切片和向量。

</details>

<details><summary>3. 什么时候用前端直传 OSS？</summary>

大文件（上百 MB）时，后端签预签名 URL，浏览器直传并分片、断点续传，避免占用业务服务器带宽和连接。

</details>

## 动手任务

在今天的代码上：① 加魔数校验：后缀是 .pdf 但内容不以 `%PDF` 开头就返回 415；② 加 `POST /api/files/{id}/reparse`，只有 failed 状态能重新解析，其他状态返回 409；③ 给 FILES 加租户配额：同一个 kb 最多 3 个文件，超过返回 403。打印每种情况的状态码。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了知识库文件上传：类型和大小校验、文件名清洗、sha256 去重、202 + 后台解析、状态轮询。请你扮演面试官，给我一个需求："支持用户一次上传 50 个文件，单个最大 200MB"，让我设计前后端方案，然后追问上传中断、重复上传、解析失败、删除文件时向量怎么处理。一次只问一个问题，等我回答后再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 177 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day176](../Day176/README.md) ｜ [总目录](../INDEX.md) ｜ [Day178 →](../Day178/README.md)
