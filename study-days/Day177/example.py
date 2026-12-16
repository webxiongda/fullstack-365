# 文件上传 + 异步解析：校验类型和大小 → 内容哈希去重 → 先返回 202 → 后台解析切片 → 前端轮询状态
import hashlib
from pathlib import PurePosixPath

from fastapi import BackgroundTasks, FastAPI, HTTPException, UploadFile
from fastapi.testclient import TestClient

app = FastAPI()
FILES: dict[str, dict] = {}  # 代替 files 表：id、kb_id、sha256、status、chunks、error
ALLOWED = {".md", ".txt"}
MAX_BYTES = 2048  # 演示用 2KB，线上一般 20MB，同时在 Nginx 配 client_max_body_size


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
    return {"file_id": fid, "status": "pending", "dedup": False}  # 立刻返回，不让用户等解析


@app.get("/api/files/{file_id}")
def status(file_id: str) -> dict:
    f = FILES.get(file_id) or {}
    if not f:
        raise HTTPException(404, "文件不存在")
    return {k: f[k] for k in ("name", "status", "chunks", "error")}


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
