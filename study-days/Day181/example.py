# M26 上线前的冒烟测试：创建 Agent → 选工具 → 运行 → 待审批 → 审批 → 完成，一条链路跑通（用 TestClient，不起真服务）
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel

app = FastAPI()
TOOLS = {"search_kb": False, "query_order": False, "refund": True}  # 工具名 -> 是否危险
AGENTS: dict[int, dict] = {}
RUNS: dict[int, dict] = {}


class AgentIn(BaseModel):
    name: str
    tools: list[str]


@app.post("/agents", status_code=201)
def create_agent(body: AgentIn) -> dict:
    unknown = sorted(set(body.tools) - set(TOOLS))
    if unknown:  # 页面上只能选已注册的工具，接口也要再校验一遍
        raise HTTPException(422, f"未注册的工具 {unknown}")
    aid = len(AGENTS) + 1
    AGENTS[aid] = {"id": aid, **body.model_dump()}
    return AGENTS[aid]


@app.post("/agents/{aid}/runs", status_code=202)
def start_run(aid: int, task: dict) -> dict:
    if aid not in AGENTS:
        raise HTTPException(404, "Agent 不存在")
    rid = len(RUNS) + 1
    # 假模型的计划：查订单 → 退款；遇到危险工具就停在 waiting_approval
    plan = [t for t in ["query_order", "refund"] if t in AGENTS[aid]["tools"]]
    first_danger = next((i for i, t in enumerate(plan) if TOOLS[t]), len(plan))
    done = plan[:first_danger]
    status = "waiting_approval" if len(done) < len(plan) else "succeeded"
    RUNS[rid] = {"id": rid, "task": task["input"], "status": status, "steps": done, "plan": plan}
    return {"id": rid, "status": status}


@app.get("/runs/{rid}")
def get_run(rid: int) -> dict:
    run = RUNS.get(rid) or {}
    return {k: run.get(k) for k in ("id", "status", "steps")}


@app.post("/runs/{rid}/approval")
def approve(rid: int, body: dict) -> dict:
    run = RUNS[rid]
    if run["status"] != "waiting_approval":  # 重复点"通过"不能退两次款
        raise HTTPException(409, f"当前状态 {run['status']}，不能审批")
    run["status"] = "succeeded" if body["approved"] else "cancelled"
    if body["approved"]:
        run["steps"] = run["plan"]
    return {"id": rid, "status": run["status"]}


c = TestClient(app)
print("1 创建:", c.post("/agents", json={"name": "售后助手", "tools": ["query_order", "refund"]}).json())
print("2 乱填工具:", c.post("/agents", json={"name": "x", "tools": ["rm_rf"]}).status_code)
r = c.post("/agents/1/runs", json={"input": "订单 1024 退款"}).json()
print("3 运行:", r)
print("4 查询:", c.get(f"/runs/{r['id']}").json())
print("5 审批:", c.post(f"/runs/{r['id']}/approval", json={"approved": True}).json())
print("6 重复审批:", c.post(f"/runs/{r['id']}/approval", json={"approved": True}).status_code)
print("7 最终:", c.get(f"/runs/{r['id']}").json())
print("8 不存在的 Agent:", c.post("/agents/9/runs", json={"input": "x"}).status_code)
