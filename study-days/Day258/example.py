# M37 YokeDev：需求 → 需求拆解 → 技术方案 → 人工确认（可打回 / 可改）→ Markdown 入库（假模型，langgraph 1.3.2）
import json
import sqlite3
from typing import Literal, TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


def fake_llm(stage: str, payload: dict) -> str:
    # 假模型：按阶段返回固定 JSON；收到人工意见时给出修订版（真实项目这里是结构化输出调用）
    if stage == "analyze":
        return json.dumps([{"id": "F1", "name": "创建用户", "acceptance": ["邮箱唯一", "返回 201"]},
                           {"id": "F2", "name": "用户列表", "acceptance": ["分页 20 条"]}], ensure_ascii=False)
    fields = ["id", "email", "created_at"] + (["phone"] if "phone" in payload.get("feedback", "") else [])
    return json.dumps({"tables": {"users": fields},
                       "apis": ["POST /users", "GET /users?page="]}, ensure_ascii=False)


class State(TypedDict, total=False):
    requirement: str
    features: list[dict]
    design: dict
    feedback: str
    log: list[str]


def analyze(s: State) -> dict:
    features = json.loads(fake_llm("analyze", {"req": s["requirement"]}))
    assert all(f["acceptance"] for f in features), "每个功能都要有验收标准"   # 结构校验，失败就重试
    return {"features": features, "log": s.get("log", []) + ["analyze"]}


def design(s: State) -> dict:
    d = json.loads(fake_llm("design", {"features": s["features"], "feedback": s.get("feedback", "")}))
    return {"design": d, "log": s["log"] + ["design"]}


def review(s: State) -> Command[Literal["design", "save"]]:
    decision = interrupt({"stage": "design", "tables": s["design"]["tables"]})   # 暂停，等人
    if decision["action"] == "redo":
        return Command(goto="design", update={"feedback": decision["feedback"], "log": s["log"] + ["review:redo"]})
    edited = {**s["design"], **decision.get("edit", {})}                        # 人直接改方案
    return Command(goto="save", update={"design": edited, "log": s["log"] + ["review:approve"]})


db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE design_docs(run_id TEXT, version INT, markdown TEXT)")


def save(s: State, config) -> dict:
    lines = ["# 技术方案：" + s["requirement"], "## 功能与验收标准"]
    lines += [f"- {f['id']} {f['name']}：{'；'.join(f['acceptance'])}" for f in s["features"]]
    lines += ["## 数据模型"] + [f"- {t}({', '.join(c)})" for t, c in s["design"]["tables"].items()]
    lines += ["## 接口"] + [f"- {a}" for a in s["design"]["apis"]]
    run_id = config["configurable"]["thread_id"]
    version = db.execute("SELECT COUNT(*) FROM design_docs WHERE run_id = ?", (run_id,)).fetchone()[0] + 1
    db.execute("INSERT INTO design_docs VALUES (?, ?, ?)", (run_id, version, "\n".join(lines)))
    return {"log": s["log"] + ["save"]}


g = StateGraph(State)
for name, fn in [("analyze", analyze), ("design", design), ("review", review), ("save", save)]:
    g.add_node(name, fn)
g.add_edge(START, "analyze")
g.add_edge("analyze", "design")
g.add_edge("design", "review")
g.add_edge("save", END)
app = g.compile(checkpointer=InMemorySaver())
cfg = {"configurable": {"thread_id": "dev-run-1"}}

out = app.invoke({"requirement": "用户管理 CRUD"}, cfg)
print("暂停 1:", out["__interrupt__"][0].value)
out = app.invoke(Command(resume={"action": "redo", "feedback": "users 表加 phone"}), cfg)
print("暂停 2:", out["__interrupt__"][0].value)
edit = {"apis": ["POST /users", "GET /users?page=", "DELETE /users/{id}"]}
out = app.invoke(Command(resume={"action": "approve", "edit": edit}), cfg)
print("阶段流转:", " -> ".join(out["log"]))
print(db.execute("SELECT markdown FROM design_docs WHERE run_id = 'dev-run-1'").fetchone()[0])
