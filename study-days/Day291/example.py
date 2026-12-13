# 闭卷自测：数据库与缓存最容易答错的 3 个点（SQLite 内存库 + dict 模拟 Redis）
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE runs(id INTEGER PRIMARY KEY, tenant_id TEXT, status TEXT, created_at INT);
CREATE TABLE steps(id INTEGER PRIMARY KEY, run_id INT, name TEXT);
CREATE INDEX idx_runs ON runs(tenant_id, status, created_at);
""")
db.executemany("INSERT INTO runs VALUES(?,?,?,?)", [(i, f"t{i % 2}", "done", i) for i in range(1, 6)])
db.executemany("INSERT INTO steps VALUES(NULL,?,?)", [(r, f"step{s}") for r in range(1, 6) for s in range(2)])

# Q1 N+1：先查列表，再循环查每一条的明细
sqls: list[str] = []
db.set_trace_callback(sqls.append)               # 记录真正发到数据库的每条 SQL
for (run_id,) in db.execute("SELECT id FROM runs").fetchall():
    db.execute("SELECT name FROM steps WHERE run_id=?", (run_id,)).fetchall()
n_plus_one = len(sqls)
sqls.clear()
db.execute("SELECT r.id, s.name FROM runs r JOIN steps s ON s.run_id = r.id").fetchall()
db.set_trace_callback(None)
print(f"Q1 5 个 run 逐条查明细: {n_plus_one} 条 SQL；改成 JOIN: {len(sqls)} 条")


# Q2 复合索引 (tenant_id, status, created_at) 的最左前缀
def plan(sql: str) -> str:
    return " | ".join(row[3] for row in db.execute("EXPLAIN QUERY PLAN " + sql))


print("Q2 WHERE tenant_id=? AND status=? ->", plan("SELECT id FROM runs WHERE tenant_id='t1' AND status='done'"))
print("   WHERE status=?（跳过最左列）  ->", plan("SELECT id FROM runs WHERE status='done'"))
print("   WHERE tenant_id=? ORDER BY created_at ->", plan("SELECT id FROM runs WHERE tenant_id='t1' ORDER BY created_at"))


# Q3 缓存一致性：两种写法，在同一种并发交错下的结果
def simulate(order: list[str]) -> str:
    store, cache = {"agent:1": "v1"}, {}
    read_val = None
    for op in order:                              # 每个元素是一个原子步骤，顺序就是并发交错
        if op == "W:删缓存":
            cache.pop("agent:1", None)
        elif op == "W:写库":
            store["agent:1"] = "v2"
        elif op == "R:缓存未命中读库":
            read_val = cache.get("agent:1") or store["agent:1"]
        elif op == "R:回填缓存":
            cache["agent:1"] = read_val
    return f"库={store['agent:1']} 缓存={cache.get('agent:1')}"


print("Q3 先删缓存再写库:", simulate(["W:删缓存", "R:缓存未命中读库", "W:写库", "R:回填缓存"]), "<- 旧值被回填，长期不一致")
print("   先写库再删缓存:", simulate(["W:写库", "R:缓存未命中读库", "W:删缓存", "R:回填缓存"]), "<- 这种交错下一致")
print("   先写库再删缓存:", simulate(["R:缓存未命中读库", "W:写库", "W:删缓存", "R:回填缓存"]), "<- 读比\"写库+删缓存\"还慢才会出现，概率低，靠延迟双删或 TTL 兜底")
