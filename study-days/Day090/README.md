# Day 090 · 项目 M13：知识库 RAG

> 第 13 周 · RAG 工程 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-03-13（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M13：做出知识库 RAG：上传文档 → Worker 异步解析 → 切片 → 入库 → 问答，回答附引用来源，检索不到明确说"不知道"

**为什么值得学**：这是 YokeAgent 第一个完整的 AI 业务闭环，也是简历上"企业知识库 RAG"那一条的实物证据；面试项目深挖时会从这里问到解析、切片、检索、引用每一环

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M13 的上传到问答链路是怎样的？
2. 为什么解析要放在 Worker 里？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M13：知识库 RAG**，技术栈 FastAPI + pgvector（第 12 周的向量检索服务）+ 第 8 周的任务队列。下面 7 步按顺序做，每步单独提交。

**第 1 步：表结构（20 分钟）**

```
documents(id, tenant_id, kb_id, filename, sha256, status, progress, error, parser_version, created_at)
-- status: queued / parsing / indexing / done / failed
chunks(id, tenant_id, kb_id, doc_id FK, parent_id, chunk_index, heading_path, page, content,
       embedding vector(1024), tsv tsvector, chunker_version)
CREATE UNIQUE INDEX ON documents (tenant_id, kb_id, sha256);   -- 同一文件不重复入库
```

**坑**：chunks 表也要冗余 tenant_id，检索时直接过滤，不要每次 join documents（第 87 天）。

**第 2 步：上传接口（20 分钟）**：`POST /kb/{kb_id}/documents` 用 `UploadFile`（要装 python-multipart），校验扩展名（.pdf / .md）和大小上限（比如 20MB），原文件存本地目录或对象存储，插入 documents（status=queued），投递 `parse_document(doc_id)`，返回 **202** 和 doc_id。不支持的格式返回 415。

**第 3 步：Worker 解析（40 分钟）**：arq 任务按扩展名调用第 85 天的 `parse_pdf` / `parse_md`，每完成一个阶段更新 status 和 progress（parsing 30 → indexing 70 → done 100）。**坑**：异常要捕获后把 status 改成 failed 并写 error，不然前端永远卡在"解析中"；任务要幂等（第 51 天）：重跑前先删掉这个 doc_id 已有的切片。

**第 4 步：切片和入库（30 分钟）**：用第 86 天的递归切片，切片前面拼标题路径；批量调用 Embedding（经过第 11 周的模型网关，一次 32～64 条），同时写 tsvector 给关键词召回用。**坑**：Embedding 接口有每分钟请求数限制，批量 + 重试退避。

**第 5 步：进度查询（15 分钟）**：`GET /kb/documents/{id}` 返回 status / progress / error。前端先用 2 秒轮询，第 32 周再换成 SSE 推送。

**第 6 步：问答接口（40 分钟）**

```
@router.post("/kb/{kb_id}/ask")
async def ask(kb_id: int, body: AskIn, repo: KnowledgeRepo = Depends(get_kb_repo)):
    query = await rewrite(body.question, body.history)          # 第 88 天，超时退回原问题
    hits = await repo.hybrid_search(kb_id, query, k=20)         # 向量 + BM25 + RRF，自带租户过滤
    hits = (await rerank(query, hits))[:5]
    if not hits or hits[0].score < settings.min_score:
        return AskOut(answer="不知道：知识库里没有相关内容。", sources=[])
    raw = await llm.chat(build_prompt(body.question, hits))     # 第 89 天的编号 Prompt
    return verify_citations(raw, hits)                          # 校验后返回 answer + sources
```

**第 7 步：测试（25 分钟）**：至少覆盖：上传 .md 后进度走到 done；上传 .exe 返回 415；能答的问题回答里有 `[1]` 且 sources 指向正确文档；答不了的问题返回"不知道"；另一个租户问同样的问题拿不到这份文档的内容。测试里 LLM 和 Embedding 用 `app.dependency_overrides` 换成假实现。

下面的代码是整个闭环的**最小可运行版本**：内存代替数据库和队列，`worker_step()` 每调用一次推进一个阶段，所以能看到进度从 0 到 100 的变化；检索用字二元组覆盖率代替混合检索，回答用抽取式假模型。先跑通理解流程，再按上面 7 步换成真实组件。

**常见坑汇总**：在接口里同步解析导致上传超时；解析失败没有改状态；重复上传同一文件生成两份切片；切片没带 tenant_id；回答里引用了不存在的编号却原样返回；阈值随便拍，没用无答案题校准。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day90_m13_kb_rag.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 90        # 打开这一天
node study-days/day.js 90 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 --with pydantic==2.14.4 python day90_m13_kb_rag.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `class Upload` |
| 16 | `class Ask` |
| 19 | `def parse_md()` |
| 29 | `def upload()` |
| 38 | `def job()` |
| 41 | `def worker_step()` |
| 57 | `def score()` |
| 62 | `def ask()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～11 行

```python
# M13 最小闭环：上传 → 入队 → Worker 解析/切片/入库（可查进度）→ 问答带引用 → 查不到答"不知道"
import base64, re, warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel
app = FastAPI()
JOBS: dict[str, dict] = {}                  # 代替 Postgres 的 jobs 表
QUEUE: list[tuple[str, str, bytes]] = []    # 代替 arq / Celery 队列
CHUNKS: list[dict] = []                     # 代替 pgvector 的 chunks 表
STAGING: dict[str, list] = {}               # 解析结果的中间存储（真实项目放对象存储 / 临时表）
```

#### 第 2 段 · 原文件第 13～17 行

```python
class Upload(BaseModel):   # 演示用 JSON + base64；真实接口用 UploadFile（需要 python-multipart）
    filename: str
    content_b64: str
class Ask(BaseModel):
    question: str
```

#### 第 3 段 · 原文件第 19～25 行

```python
def parse_md(raw: bytes) -> list[tuple[str, str]]:
    # 返回 (标题路径, 正文)；PDF 换成第 85 天的 parse_pdf 即可，接口不变
    out = []
    for part in re.split(r"\n(?=#)", raw.decode().strip()):
        head, _, body = part.partition("\n")
        out.append((head.lstrip("# "), body.strip()))
    return out
```

#### 第 4 段 · 原文件第 27～36 行

```python
PARSERS = {".md": parse_md}
@app.post("/kb/documents", status_code=202)
def upload(body: Upload):
    ext = body.filename[body.filename.rfind("."):]
    if ext not in PARSERS:
        raise HTTPException(415, f"不支持的格式 {ext}")
    job_id = f"job{len(JOBS) + 1}"
    JOBS[job_id] = {"status": "queued", "progress": 0}
    QUEUE.append((job_id, body.filename, base64.b64decode(body.content_b64)))
    return {"job_id": job_id}               # 接口立刻返回，不等解析
```

#### 第 5 段 · 原文件第 37～40 行

```python
@app.get("/kb/jobs/{job_id}")
def job(job_id: str):
    if job_id not in JOBS: raise HTTPException(404, "任务不存在")
    return JOBS[job_id]
```

#### 第 6 段 · 原文件第 41～55 行

```python
def worker_step() -> None:
    # Worker 每次推进一个阶段，前端轮询 / SSE 就能看到进度变化
    job_id, name, raw = QUEUE[0]
    j = JOBS[job_id]
    if j["status"] == "queued":
        STAGING[job_id] = PARSERS[name[name.rfind("."):]](raw)
        j.update(status="parsing", progress=30)
    elif j["status"] == "parsing":
        j.update(status="indexing", progress=70)
        for loc, text in STAGING.pop(job_id):
            for sent in (s for s in text.split("。") if s):
                CHUNKS.append({"id": f"{job_id}-{len(CHUNKS)}", "doc": name, "loc": loc, "text": sent + "。"})
    else:
        j.update(status="done", progress=100)
        QUEUE.pop(0)
```

#### 第 7 段 · 原文件第 57～59 行

```python
def score(q: str, t: str) -> float:   # 字二元组覆盖率，代替向量 + BM25 混合检索
    g = lambda s: {s[i:i + 2] for i in range(len(s) - 1)}
    return len(g(q) & g(t)) / (len(g(q)) or 1)
```

#### 第 8 段 · 原文件第 61～68 行

```python
@app.post("/kb/ask")
def ask(body: Ask):
    hits = sorted((c for c in CHUNKS if score(body.question, c["text"]) >= 0.5), key=lambda c: -score(body.question, c["text"]))[:2]
    if not hits:
        return {"answer": "不知道：知识库里没有相关内容。", "sources": []}
    # 假模型：抽取式回答，每句带 [n]；真实项目这里调模型网关，再做第 89 天的引用校验
    answer = "".join(h["text"].rstrip("。") + f"[{i}]。" for i, h in enumerate(hits, 1))
    return {"answer": answer, "sources": [{"n": i, "doc": h["doc"], "loc": h["loc"]} for i, h in enumerate(hits, 1)]}
```

#### 第 9 段 · 原文件第 70～80 行

```python
c = TestClient(app)
md = "# 退款\nVIP 用户 30 天内可退款。普通用户 7 天内可退款。\n# 发票\n电子发票付款后 24 小时开出。"
r = c.post("/kb/documents", json={"filename": "guide.md", "content_b64": base64.b64encode(md.encode()).decode()})
print(r.status_code, r.json())
for _ in range(3):
    print("进度:", c.get("/kb/jobs/job1").json())
    worker_step()
print("进度:", c.get("/kb/jobs/job1").json(), "切片数:", len(CHUNKS))
print(c.post("/kb/documents", json={"filename": "a.exe", "content_b64": ""}).status_code)
print(c.post("/kb/ask", json={"question": "VIP 用户多久内可退款"}).json())
print(c.post("/kb/ask", json={"question": "年会在哪里举办"}).json())
```

### 参考输出（你的程序最后应该打印出这些）

```text
202 {'job_id': 'job1'}
进度: {'status': 'queued', 'progress': 0}
进度: {'status': 'parsing', 'progress': 30}
进度: {'status': 'indexing', 'progress': 70}
进度: {'status': 'done', 'progress': 100} 切片数: 3
415
{'answer': 'VIP 用户 30 天内可退款[1]。', 'sources': [{'n': 1, 'doc': 'guide.md', 'loc': '退款'}]}
{'answer': '不知道：知识库里没有相关内容。', 'sources': []}
```

## 本周项目里程碑 M13

**知识库 RAG** ｜ 技术栈：FastAPI + pgvector

上传文档 → 异步解析 → 切片 → 入库 → 问答，回答附引用来源

验收标准：

- [ ] 支持 PDF 和 Markdown
- [ ] 解析在 Worker 里异步执行，前端能看到进度
- [ ] 回答里每个结论标注来源片段
- [ ] 检索不到时明确回答"不知道"

**面试讲法**：解析放到异步任务里，大文件不会卡住接口；回答要求带引用，用户可以点开原文核对。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，上传后第一次查进度
c.get("/kb/jobs/job1").json()
```

- A. {'status': 'done', 'progress': 100}
- B. {'status': 'queued', 'progress': 0}
- C. {'status': 'parsing', 'progress': 30}

<details><summary>答案与解析</summary>

**正确答案：B**。上传接口只入队就返回 202，Worker 还没推进，所以是 queued / 0。

</details>

### 2. 先作答

上传接口返回 202 而不是 200，含义是？

- A. 上传失败
- B. 请求已接受，正在异步处理
- C. 需要重定向

<details><summary>答案与解析</summary>

**正确答案：B**。202 Accepted 表示收到了但还没处理完，客户端要再去查进度。

</details>

### 3. 先作答

Worker 解析一个 PDF 到一半崩溃，重试时最需要注意？

- A. 直接再插一遍切片
- B. 先删除这个 doc_id 已有的切片再写入，保证幂等
- C. 把文件删掉让用户重新上传

<details><summary>答案与解析</summary>

**正确答案：B**。重试会再跑一遍入库，不先清理就会出现重复切片，检索时同一内容出现两次。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M13 的上传到问答链路是怎样的？</summary>

上传存文件、记 queued、投递任务、返回 202；Worker 解析 → 切片 → Embedding 入库并更新进度；问答走改写、混合检索、Rerank、阈值拒答、编号 Prompt、引用校验。

</details>

<details><summary>2. 为什么解析要放在 Worker 里？</summary>

大文件解析和批量 Embedding 要几十秒，放接口里会超时；Worker 可以重试、单独扩容，前端通过进度接口看状态。

</details>

## 动手任务

按上面 7 步完成 M13，提交到 YokeAgent 仓库，README 加一节"知识库 RAG 链路"（画一张从上传到回答的流程图）。**验收标准**（和"项目"页一致）：① 支持 PDF 和 Markdown；② 解析在 Worker 里异步执行，前端能看到进度；③ 回答里每个结论标注来源片段；④ 检索不到时明确回答"不知道"。录一段 1 分钟的演示视频或 GIF：上传 → 进度 → 提问 → 点开引用。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M13 知识库 RAG：上传、Worker 异步解析、切片入库、混合检索、引用校验和拒答。下面是关键代码（粘贴上传接口、Worker 任务和 ask 接口）。请按大厂 Code Review 的标准，从可靠性（失败、重试、幂等）、安全（租户隔离、文件上传）、效果（阈值、引用）三方面列出问题和风险等级，只说问题和原因，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 90 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day089](../Day089/README.md) ｜ [总目录](../INDEX.md) ｜ [Day091 →](../Day091/README.md)
