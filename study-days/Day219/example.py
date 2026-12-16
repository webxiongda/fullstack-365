"""Join、聚合与窗口函数：统计每个 Agent 的运行情况"""
import sqlite3

conn = sqlite3.connect(":memory:")
conn.executescript("""
CREATE TABLE agents (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE runs (
    id INTEGER PRIMARY KEY, agent_id INTEGER NOT NULL,
    status TEXT NOT NULL, tokens INTEGER NOT NULL
);
INSERT INTO agents VALUES (1, 'planner'), (2, 'coder'), (3, 'reviewer');
INSERT INTO runs VALUES
    (1, 1, 'succeeded', 1200), (2, 1, 'failed', 300), (3, 2, 'succeeded', 5000),
    (4, 1, 'succeeded', 800), (5, 2, 'succeeded', 5000), (6, 2, 'succeeded', 100);
""")


def show(title: str, sql: str) -> None:
    print(f"-- {title}")
    for row in conn.execute(sql):
        print("  ", row)


show("INNER JOIN：没有 run 的 reviewer 消失了", """
SELECT a.name, count(*) FROM agents a JOIN runs r ON r.agent_id = a.id
GROUP BY a.id ORDER BY a.id""")

show("LEFT JOIN：count(*) 和 count(r.id) 的区别", """
SELECT a.name, count(*) AS all_rows, count(r.id) AS runs, coalesce(sum(r.tokens), 0) AS tokens
FROM agents a LEFT JOIN runs r ON r.agent_id = a.id
GROUP BY a.id ORDER BY a.id""")

show("HAVING：成功率低于 70% 的 Agent", """
SELECT a.name, round(avg(CASE WHEN r.status = 'succeeded' THEN 1.0 ELSE 0 END), 2)
FROM agents a JOIN runs r ON r.agent_id = a.id
GROUP BY a.id HAVING avg(CASE WHEN r.status = 'succeeded' THEN 1.0 ELSE 0 END) < 0.7""")

show("ROW_NUMBER：每个 Agent 最近一次 run", """
SELECT name, run_id, status FROM (
    SELECT a.name, r.id AS run_id, r.status,
           row_number() OVER (PARTITION BY r.agent_id ORDER BY r.id DESC) AS rn
    FROM runs r JOIN agents a ON a.id = r.agent_id
) WHERE rn = 1 ORDER BY run_id""")

show("RANK / DENSE_RANK / 累计 token", """
SELECT id, tokens,
       rank()       OVER (ORDER BY tokens DESC) AS rnk,
       dense_rank() OVER (ORDER BY tokens DESC) AS dense,
       sum(tokens)  OVER (ORDER BY id) AS running_total
FROM runs ORDER BY id""")
