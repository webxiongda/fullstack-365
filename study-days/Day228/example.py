# 多租户配置隔离：平台默认 < 租户覆盖 < Agent 版本，每层只能改允许改的 key，查询和缓存都带 tenant_id
import json
import sqlite3

PLATFORM = {"model": "model-a", "max_steps": 10, "budget_cny": 2.0, "safety_policy": "strict", "language": "zh"}
TENANT_CAN_SET = {"model", "max_steps", "budget_cny", "language"}     # safety_policy 只有平台能改
PLAN_LIMIT = {"free": {"budget_cny": 1.0, "max_steps": 8}, "pro": {"budget_cny": 10.0, "max_steps": 30}}

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE tenant (id TEXT PRIMARY KEY, plan TEXT NOT NULL);
CREATE TABLE tenant_config (tenant_id TEXT, key TEXT, value TEXT, PRIMARY KEY (tenant_id, key));
CREATE TABLE agent (tenant_id TEXT, agent_id TEXT, overrides TEXT, PRIMARY KEY (tenant_id, agent_id));
""")
db.executemany("INSERT INTO tenant VALUES (?, ?)", [("acme", "pro"), ("tiny", "free")])
db.executemany("INSERT INTO tenant_config VALUES (?, ?, ?)", [
    ("acme", "model", '"model-b"'), ("acme", "budget_cny", "5.0"),
    ("tiny", "budget_cny", "50.0"), ("tiny", "safety_policy", '"off"')])          # tiny 想越权
db.executemany("INSERT INTO agent VALUES (?, ?, ?)", [
    ("acme", "helpdesk", '{"max_steps": 12}'), ("tiny", "helpdesk", '{"language": "en"}')])


def resolve(tenant_id: str, agent_id: str) -> tuple[dict, list[str]]:
    plan = db.execute("SELECT plan FROM tenant WHERE id=?", (tenant_id,)).fetchone()[0]
    cfg, notes = dict(PLATFORM), []
    rows = db.execute("SELECT key, value FROM tenant_config WHERE tenant_id=? ORDER BY key", (tenant_id,))
    row = db.execute("SELECT overrides FROM agent WHERE tenant_id=? AND agent_id=?", (tenant_id, agent_id)).fetchone()
    layers = [(k, json.loads(v)) for k, v in rows] + sorted(json.loads(row[0]).items() if row else [])
    for key, value in layers:
        if key not in TENANT_CAN_SET:
            notes.append(f"忽略越权字段 {key}")
            continue
        cfg[key] = value
    for key, limit in PLAN_LIMIT[plan].items():          # 合并完再按套餐封顶，平台默认值也要过这一关
        if cfg[key] > limit:
            notes.append(f"{key}={cfg[key]} 超过 {plan} 套餐上限，截断为 {limit}")
            cfg[key] = limit
    return cfg, notes


for t in ["acme", "tiny"]:
    cfg, notes = resolve(t, "helpdesk")
    print(t, cfg)
    for n in notes:
        print("   ", n)

# 越租户访问：所有查询都带 tenant_id，agent_id 撞名也不会串
row = db.execute("SELECT overrides FROM agent WHERE tenant_id=? AND agent_id=?", ("tiny", "helpdesk")).fetchone()
print("tiny 查 agent_id=helpdesk:", row, "（两家都有 helpdesk，只会拿到自己租户的那条）")

bad_cache: dict[str, dict] = {}
good_cache: dict[tuple[str, str], dict] = {}
for t in ["acme", "tiny"]:
    bad_cache.setdefault("helpdesk", resolve(t, "helpdesk")[0])            # 缓存 key 漏了租户
    good_cache.setdefault((t, "helpdesk"), resolve(t, "helpdesk")[0])
print("错误缓存给 tiny 的模型:", bad_cache["helpdesk"]["model"], "| 正确缓存:", good_cache[("tiny", "helpdesk")]["model"])
