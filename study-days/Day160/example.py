# M23 最小闭环：Planner 出结构化计划 → 校验 → Executor 逐步执行并记录 → Evaluator 验收 → 不过带原因重规划，超限转人工
import json
import operator
from typing import Annotated, Literal, TypedDict

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field, ValidationError

MAX_ATTEMPTS = 3

class Step(BaseModel):
    action: Literal["search", "calc", "write"]
    arg: str

class Plan(BaseModel):
    steps: list[Step] = Field(min_length=1, max_length=5)

def plan_json(*steps: str) -> str:
    return json.dumps({"steps": [dict(zip(["action", "arg"], s.split(":"))) for s in steps]})

SCRIPTS = {  # 假模型：按"第几次规划"返回固定输出，第 1 次故意给出非法 action
    "算 3 家公司平均薪资": [plan_json("browse:薪资"), plan_json("search:薪资", "write:报告"),
                     plan_json("search:薪资", "calc:平均", "write:报告")],
    "预测明年股价": [plan_json("search:股价", "write:预测")] * 3,
}

class S(TypedDict):
    task: str
    plan: list[dict]
    records: Annotated[list[str], operator.add]   # 每一步的执行记录，验收和排查都靠它
    feedback: str
    attempts: int
    verdict: str

def planner(s: S) -> dict:
    n = s["attempts"] + 1
    note = [f"规划#{n} 收到反馈: {s['feedback']}"] if s["feedback"] else []
    try:  # 真实项目把 feedback 拼进提示词，这里假模型按次数取脚本
        plan = Plan.model_validate_json(SCRIPTS[s["task"]][s["attempts"]])
    except ValidationError as e:
        err = e.errors()[0]
        return {"plan": [], "attempts": n, "records": note, "feedback": f"计划不合法 {err['loc']} {err['type']}"}
    return {"plan": [st.model_dump() for st in plan.steps], "attempts": n, "records": note, "feedback": ""}

def executor(s: S) -> dict:
    return {"records": [f"  执行#{s['attempts']} {st['action']}({st['arg']}) ok" for st in s["plan"]]}

def evaluator(s: S) -> dict:
    if s["feedback"]:
        return {}                                        # 计划本身不合法，直接带原因重规划
    done = {st["action"] for st in s["plan"]}
    if s["task"].startswith("算") and "calc" not in done:
        return {"feedback": "任务要求计算平均值，计划里没有 calc 步骤"}
    if "预测" in s["task"]:
        return {"feedback": "结论没有可验证的数据来源"}
    return {"verdict": "通过"}

def route(s: S) -> str:
    if s["verdict"]:
        return END
    return "human" if s["attempts"] >= MAX_ATTEMPTS else "planner"

g = StateGraph(S)
for name, fn in [("planner", planner), ("executor", executor), ("evaluator", evaluator),
                 ("human", lambda s: {"verdict": f"转人工，最后原因: {s['feedback']}"})]:
    g.add_node(name, fn)
g.add_edge(START, "planner")
g.add_edge("planner", "executor")
g.add_edge("executor", "evaluator")
g.add_conditional_edges("evaluator", route, ["planner", "human", END])
g.add_edge("human", END)
app = g.compile()

for task in SCRIPTS:
    out = app.invoke({"task": task, "plan": [], "records": [], "feedback": "", "attempts": 0, "verdict": ""})
    print(f"== {task}: {out['verdict']}（规划 {out['attempts']} 次）")
    print("\n".join(out["records"]))
