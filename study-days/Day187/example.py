# 事件溯源：只追加事件，当前状态 = 把事件从头"折叠"一遍；还能回到任意时刻、按事件重建读模型
import json
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE events (
  run_id TEXT NOT NULL, seq INTEGER NOT NULL, type TEXT NOT NULL, data TEXT NOT NULL,
  PRIMARY KEY (run_id, seq)            -- (run_id, seq) 唯一：并发追加时第二个写入者会冲突
);
CREATE TABLE snapshots (run_id TEXT PRIMARY KEY, seq INTEGER, state TEXT);
""")


def append(run_id: str, expected_seq: int, type_: str, **data) -> int:
    seq = expected_seq + 1               # 乐观并发：调用方声明"我看到的最后一条是 expected_seq"
    db.execute("INSERT INTO events VALUES (?, ?, ?, ?)",
               (run_id, seq, type_, json.dumps(data, ensure_ascii=False)))
    db.commit()
    return seq


def apply(state: dict, type_: str, data: dict) -> dict:
    # 纯函数：旧状态 + 事件 -> 新状态（和 Redux reducer 一个意思）
    match type_:
        case "RunCreated":
            return {"status": "pending", "goal": data["goal"], "steps": 0, "tokens": 0}
        case "StepCompleted":
            return {**state, "status": "running", "steps": state["steps"] + 1,
                    "tokens": state["tokens"] + data["tokens"]}
        case "ApprovalRequested":
            return {**state, "status": "waiting"}
        case "ApprovalGranted":
            return {**state, "status": "running", "approver": data["by"]}
        case "RunSucceeded":
            return {**state, "status": "succeeded"}
    return state


def load(run_id: str, upto: int | None = None, use_snapshot: bool = True) -> tuple[dict, int]:
    state, seq = {}, 0
    snap = db.execute("SELECT seq, state FROM snapshots WHERE run_id = ?", (run_id,)).fetchone()
    if use_snapshot and snap and (upto is None or snap[0] <= upto):
        seq, state = snap[0], json.loads(snap[1])   # 从快照开始，只折叠快照之后的事件
    rows = db.execute("SELECT seq, type, data FROM events WHERE run_id = ? AND seq > ? AND seq <= ? ORDER BY seq",
                      (run_id, seq, upto if upto is not None else 1 << 62))
    for seq, type_, data in rows:
        state = apply(state, type_, json.loads(data))
    return state, seq


s = append("r1", 0, "RunCreated", goal="写周报")
s = append("r1", s, "StepCompleted", tool="search", tokens=800)
s = append("r1", s, "StepCompleted", tool="write", tokens=1500)
s = append("r1", s, "ApprovalRequested", action="send_email")
state, last = load("r1")
db.execute("INSERT INTO snapshots VALUES ('r1', ?, ?)", (last, json.dumps(state, ensure_ascii=False)))
s = append("r1", s, "ApprovalGranted", by="polarBear")
s = append("r1", s, "StepCompleted", tool="send_email", tokens=200)
s = append("r1", s, "RunSucceeded")

print("当前状态:", load("r1"))
print("回到 seq=3:", load("r1", upto=3))
print("快照与全量重放一致:", load("r1") == load("r1", use_snapshot=False))

try:                                      # 另一个 Worker 也以为最后一条是 seq=6，想追加
    append("r1", 6, "StepCompleted", tool="dup", tokens=1)
except sqlite3.IntegrityError:
    print("并发追加冲突：seq=7 已存在，需要重新读取再决定")

# 读模型（投影）：从同一份事件流算出"每个工具花了多少 token"，加新报表不用改写入逻辑
usage: dict[str, int] = {}
for (data,) in db.execute("SELECT data FROM events WHERE type = 'StepCompleted' ORDER BY seq"):
    d = json.loads(data)
    usage[d["tool"]] = usage.get(d["tool"], 0) + d["tokens"]
print("按工具的 token 投影:", usage)
