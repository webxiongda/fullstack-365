# M10 最小闭环：计算器 + 查数据库两个工具，Pydantic 校验参数，非法参数回传模型重试（最多 2 次），记录调用日志
import ast, json, operator, sqlite3
from typing import Literal
from pydantic import BaseModel, Field, ValidationError

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE runs (id TEXT, status TEXT, cost REAL)")
db.executemany("INSERT INTO runs VALUES (?, ?, ?)", [("r1", "failed", 0.12), ("r2", "succeeded", 0.30), ("r3", "failed", 0.05)])

class CalcArgs(BaseModel):
    expression: str = Field(max_length=50)

class QueryRunsArgs(BaseModel):
    status: Literal["failed", "succeeded"]
    limit: int = Field(default=10, ge=1, le=20)

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}

def calc(a: CalcArgs) -> float:  # 用 AST 只允许四则运算，绝不 eval 模型给的字符串
    def ev(n: ast.AST) -> float:
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
            return n.value
        if isinstance(n, ast.BinOp) and type(n.op) in OPS:
            return OPS[type(n.op)](ev(n.left), ev(n.right))
        raise ValueError("只支持数字和 + - * /")
    return ev(ast.parse(a.expression, mode="eval").body)

def query_runs(a: QueryRunsArgs) -> list[dict]:  # 参数化查询，模型拿不到拼 SQL 的机会
    rows = db.execute("SELECT id, cost FROM runs WHERE status = ? ORDER BY id LIMIT ?", (a.status, a.limit))
    return [{"id": i, "cost": c} for i, c in rows]

TOOLS = {"calc": (CalcArgs, calc, 3), "query_runs": (QueryRunsArgs, query_runs, 12)}  # 第 3 项：假耗时 ms
LOGS: list[dict] = []
MAX_RETRY = 2
retries: dict[str, int] = {}

def execute(call: dict) -> dict:
    name = call["name"]
    model, fn, fake_ms = TOOLS[name]
    try:
        args = model.model_validate_json(call["arguments"])
        content = {"ok": True, "result": fn(args)}
    except (ValidationError, ValueError) as e:
        retries[name] = retries.get(name, 0) + 1
        if isinstance(e, ValidationError):  # 注意 ValidationError 本身也是 ValueError 的子类
            errs = [f"{'.'.join(map(str, x['loc']))}: {x['msg']}" for x in e.errors()]
        else:
            errs = [str(e)]
        hint = "请修正参数后重试" if retries[name] <= MAX_RETRY else "已超过重试次数，不要再调用"
        content = {"ok": False, "error": errs, "hint": hint}
    LOGS.append({"tool": name, "args": call["arguments"], "ok": content["ok"], "ms": fake_ms})  # 真实项目用 perf_counter
    return {"role": "tool", "tool_call_id": call["id"], "content": json.dumps(content, ensure_ascii=False)}

SCRIPT = iter([  # 假模型：一次返回两个工具调用，第二个参数非法；看到错误后改正
    [{"id": "c1", "name": "calc", "arguments": '{"expression": "(0.12 + 0.05) * 100"}'},
     {"id": "c2", "name": "query_runs", "arguments": '{"status": "failed", "limit": 50}'}],
    [{"id": "c3", "name": "query_runs", "arguments": '{"status": "FAILED", "limit": 5}'}],
    [{"id": "c4", "name": "query_runs", "arguments": '{"status": "failed", "limit": 5}'}],
    []])

messages: list[dict] = [{"role": "user", "content": "失败的运行一共花了多少分钱？列出来"}]
for round_no in range(1, 6):
    calls = next(SCRIPT)
    if not calls:
        print(f"第 {round_no} 轮：模型给出最终回答")
        break
    messages.append({"role": "assistant", "tool_calls": calls})
    for c in calls:
        out = execute(c)
        messages.append(out)
        print(f"第 {round_no} 轮 {c['name']} -> {out['content']}")
print("重试计数:", retries)
for log in LOGS:
    print("日志:", log)
