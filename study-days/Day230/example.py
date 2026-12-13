# M33 最小闭环：Agent 配置不可变版本 + 评测结果绑定版本 + 按比例灰度 + 一键回滚 + 审计
import hashlib
import json
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE config_version (agent TEXT, version INTEGER, body TEXT NOT NULL, sha TEXT NOT NULL,
  PRIMARY KEY (agent, version));
CREATE TRIGGER cv_immutable BEFORE UPDATE ON config_version BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TABLE eval_result (agent TEXT, version INTEGER, suite TEXT, success REAL, p0_pass INTEGER,
  PRIMARY KEY (agent, version, suite));
CREATE TABLE release (agent TEXT PRIMARY KEY, stable INTEGER, canary INTEGER, percent INTEGER, salt TEXT);
CREATE TABLE audit (seq INTEGER PRIMARY KEY AUTOINCREMENT, agent TEXT, action TEXT);
""")


def publish(agent: str, body: dict) -> int:
    text = json.dumps(body, sort_keys=True, ensure_ascii=False)       # 规范化后再算 sha，key 顺序不影响
    v = db.execute("SELECT COALESCE(MAX(version), 0) + 1 FROM config_version WHERE agent=?", (agent,)).fetchone()[0]
    db.execute("INSERT INTO config_version VALUES (?, ?, ?, ?)", (agent, v, text, hashlib.sha256(text.encode()).hexdigest()[:8]))
    return v


def record_eval(agent: str, version: int, success: float, p0_pass: bool) -> None:
    db.execute("INSERT INTO eval_result VALUES (?, ?, 'regression-30', ?, ?)", (agent, version, success, p0_pass))


def log(agent: str, action: str) -> None:
    db.execute("INSERT INTO audit (agent, action) VALUES (?, ?)", (agent, action))


def start_canary(agent: str, version: int, percent: int) -> str:
    ev = db.execute("SELECT success, p0_pass FROM eval_result WHERE agent=? AND version=?", (agent, version)).fetchone()
    base = db.execute("SELECT e.success FROM release r JOIN eval_result e ON e.agent=r.agent AND e.version=r.stable "
                      "WHERE r.agent=?", (agent,)).fetchone()
    if ev is None or not ev[1] or ev[0] < base[0] - 0.02:             # 门禁：必须有评测、P0 全过、成功率不降超 2 点
        log(agent, f"拒绝灰度 v{version}，评测 {ev}")
        return f"拒绝灰度 v{version}"
    db.execute("UPDATE release SET canary=?, percent=?, salt=? WHERE agent=?", (version, percent, f"v{version}", agent))
    log(agent, f"灰度 v{version} {percent}%")
    return f"开始灰度 v{version} {percent}%"


def route(agent: str, user: str) -> int:
    stable, canary, percent, salt = db.execute("SELECT stable, canary, percent, salt FROM release WHERE agent=?", (agent,)).fetchone()
    b = int(hashlib.sha256(f"{agent}:{salt}:{user}".encode()).hexdigest()[:8], 16) % 100
    return canary if canary and b < percent else stable


def rollback(agent: str, to_version: int) -> None:                    # 一键回滚：只改指针，版本本身不动
    db.execute("UPDATE release SET stable=?, canary=NULL, percent=0 WHERE agent=?", (to_version, agent))
    log(agent, f"回滚到 v{to_version}")


A = "support-agent"
for body, ev in [({"prompt": 7, "model": "model-a", "tools": ["kb"]}, (0.80, True)),
                 ({"prompt": 8, "model": "model-a", "tools": ["kb", "ticket"]}, (0.86, True)),
                 ({"prompt": 8, "model": "model-b", "tools": ["kb", "ticket"]}, (0.90, False))]:
    record_eval(A, publish(A, body), *ev)
db.execute("INSERT INTO release VALUES (?, 1, NULL, 0, '')", (A,))
print(start_canary(A, 3, 10))
print(start_canary(A, 2, 10))
users = [f"u{i:03d}" for i in range(500)]
print("v2 灰度命中:", sum(route(A, u) == 2 for u in users), "/ 500")
print(start_canary(A, 2, 50), "| 命中:", sum(route(A, u) == 2 for u in users), "/ 500")
db.execute("UPDATE release SET stable=2, canary=NULL, percent=0 WHERE agent=?", (A,))
log(A, "v2 全量")
rollback(A, 1)
print("回滚后 u001 用的版本:", route(A, "u001"))
try:
    db.execute("UPDATE config_version SET body='{}' WHERE version=1")
except sqlite3.IntegrityError as e:
    print("改历史版本:", e)
for row in db.execute("SELECT c.version, c.sha, e.success, e.p0_pass FROM config_version c "
                      "LEFT JOIN eval_result e USING (agent, version) ORDER BY c.version"):
    print("版本 v%d sha=%s 成功率=%.2f P0全过=%d" % row)
print([a for (a,) in db.execute("SELECT action FROM audit ORDER BY seq")])
