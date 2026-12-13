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

class Upload(BaseModel):   # 演示用 JSON + base64；真实接口用 UploadFile（需要 python-multipart）
    filename: str
    content_b64: str
class Ask(BaseModel):
    question: str

def parse_md(raw: bytes) -> list[tuple[str, str]]:
    # 返回 (标题路径, 正文)；PDF 换成第 85 天的 parse_pdf 即可，接口不变
    out = []
    for part in re.split(r"\n(?=#)", raw.decode().strip()):
        head, _, body = part.partition("\n")
        out.append((head.lstrip("# "), body.strip()))
    return out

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
@app.get("/kb/jobs/{job_id}")
def job(job_id: str):
    if job_id not in JOBS: raise HTTPException(404, "任务不存在")
    return JOBS[job_id]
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

def score(q: str, t: str) -> float:   # 字二元组覆盖率，代替向量 + BM25 混合检索
    g = lambda s: {s[i:i + 2] for i in range(len(s) - 1)}
    return len(g(q) & g(t)) / (len(g(q)) or 1)

@app.post("/kb/ask")
def ask(body: Ask):
    hits = sorted((c for c in CHUNKS if score(body.question, c["text"]) >= 0.5), key=lambda c: -score(body.question, c["text"]))[:2]
    if not hits:
        return {"answer": "不知道：知识库里没有相关内容。", "sources": []}
    # 假模型：抽取式回答，每句带 [n]；真实项目这里调模型网关，再做第 89 天的引用校验
    answer = "".join(h["text"].rstrip("。") + f"[{i}]。" for i, h in enumerate(hits, 1))
    return {"answer": answer, "sources": [{"n": i, "doc": h["doc"], "loc": h["loc"]} for i, h in enumerate(hits, 1)]}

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
