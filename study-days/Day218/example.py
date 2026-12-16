"""建表、约束与 JSON 字段（用 SQLite 演示，PostgreSQL 写法见讲解）"""
import json
import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("PRAGMA foreign_keys = ON")  # SQLite 默认不检查外键，PostgreSQL 默认检查
conn.executescript("""
CREATE TABLE agents (
    id        INTEGER PRIMARY KEY,
    name      TEXT    NOT NULL UNIQUE,
    max_steps INTEGER NOT NULL DEFAULT 10 CHECK (max_steps BETWEEN 1 AND 50)
);
CREATE TABLE runs (
    id       INTEGER PRIMARY KEY,
    agent_id INTEGER NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    status   TEXT    NOT NULL DEFAULT 'pending'
             CHECK (status IN ('pending', 'running', 'succeeded', 'failed')),
    meta     TEXT    NOT NULL DEFAULT '{}' CHECK (json_valid(meta))
);
""")


def try_sql(label: str, sql: str, params: tuple = ()) -> None:
    try:
        conn.execute(sql, params)
        print(f"{label}: OK")
    except sqlite3.IntegrityError as e:
        print(f"{label}: {e}")


try_sql("新建 planner", "INSERT INTO agents (name) VALUES (?)", ("planner",))
try_sql("重名", "INSERT INTO agents (name) VALUES (?)", ("planner",))
try_sql("缺 name", "INSERT INTO agents (max_steps) VALUES (5)")
try_sql("步数 99", "INSERT INTO agents (name, max_steps) VALUES ('coder', 99)")
try_sql("不存在的 agent", "INSERT INTO runs (agent_id) VALUES (999)")
try_sql("非法状态", "INSERT INTO runs (agent_id, status) VALUES (1, 'done')")
try_sql("非法 JSON", "INSERT INTO runs (agent_id, meta) VALUES (1, '{bad')")

metas = [
    {"model": "deepseek-chat", "priority": "high", "tools": ["search", "sql"]},
    {"model": "qwen-max", "priority": "low", "tools": []},
]
for m in metas:
    conn.execute("INSERT INTO runs (agent_id, meta) VALUES (1, ?)", (json.dumps(m),))

# ->> 取出文本值，和 PostgreSQL JSONB 的 ->> 写法一样
rows = conn.execute(
    "SELECT id, meta ->> '$.model', json_array_length(meta, '$.tools') "
    "FROM runs WHERE meta ->> '$.priority' = 'high'"
).fetchall()
print("高优先级 run:", rows)
print("status 走默认值:", conn.execute("SELECT status, meta FROM runs WHERE id = 1").fetchone())

conn.execute("DELETE FROM agents WHERE id = 1")  # 级联删除它的 runs
print("删除 agent 后剩余 runs:", conn.execute("SELECT count(*) FROM runs").fetchone()[0])
