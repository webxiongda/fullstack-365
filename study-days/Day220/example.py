"""索引与 EXPLAIN：同一条查询，加索引前后执行计划的变化"""
import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("""CREATE TABLE steps (
    id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL, seq INTEGER NOT NULL,
    action TEXT NOT NULL)""")
# 造 1000 个 run，每个 20 步，共 2 万行
conn.executemany(
    "INSERT INTO steps (run_id, seq, action) VALUES (?, ?, ?)",
    [(r, s, "tool" if s % 2 else "llm") for r in range(1, 1001) for s in range(1, 21)],
)


def plan(title: str, sql: str) -> None:
    rows = conn.execute("EXPLAIN QUERY PLAN " + sql).fetchall()
    print(f"{title}\n  " + "\n  ".join(r[3] for r in rows))


REPLAY = "SELECT seq, action FROM steps WHERE run_id = 42 ORDER BY seq"
plan("① 回放某个 run（无索引）", REPLAY)

conn.execute("CREATE INDEX idx_steps_run_seq ON steps (run_id, seq)")
plan("② 加联合索引 (run_id, seq) 后", REPLAY)
plan("③ 只查索引里有的列：覆盖索引", "SELECT seq FROM steps WHERE run_id = 42")
plan("④ 跳过最左列，只按 seq 查", "SELECT * FROM steps WHERE seq = 3")
plan("⑤ 对索引列做运算", "SELECT * FROM steps WHERE run_id + 0 = 42")
plan("⑥ 范围查询", "SELECT * FROM steps WHERE run_id BETWEEN 10 AND 12")

print("回放结果前 3 步:", conn.execute(REPLAY).fetchall()[:3])
print("总行数:", conn.execute("SELECT count(*) FROM steps").fetchone()[0])
