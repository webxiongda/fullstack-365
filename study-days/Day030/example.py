"""路径参数、查询参数、请求体与响应模型"""
from typing import Annotated

from fastapi import FastAPI, HTTPException, Path, Query
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field


class AgentIn(BaseModel):
    name: str = Field(min_length=2, max_length=20)
    model: str = "deepseek-chat"
    max_steps: int = Field(default=10, ge=1, le=50)
    api_key: str  # 敏感字段：只进不出


class AgentOut(BaseModel):
    id: int
    name: str
    model: str
    max_steps: int


app = FastAPI()
DB: dict[int, dict] = {}


@app.post("/agents", response_model=AgentOut, status_code=201)
def create_agent(body: AgentIn) -> dict:
    agent_id = len(DB) + 1
    DB[agent_id] = {"id": agent_id, **body.model_dump()}
    return DB[agent_id]  # 里面有 api_key，但 response_model 会把它过滤掉


@app.get("/agents", response_model=list[AgentOut])
def list_agents(
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 10,
    keyword: str | None = None,
) -> list[dict]:
    rows = [a for a in DB.values() if keyword is None or keyword in a["name"]]
    return rows[(page - 1) * size : page * size]


@app.get("/agents/{agent_id}", response_model=AgentOut)
def get_agent(agent_id: Annotated[int, Path(ge=1)]) -> dict:
    if agent_id not in DB:
        raise HTTPException(status_code=404, detail="agent 不存在")
    return DB[agent_id]


client = TestClient(app)
for name in ["coder", "coach", "planner"]:
    r = client.post("/agents", json={"name": name, "api_key": "sk-test"})
print("创建", r.status_code, r.json())
r = client.post("/agents", json={"name": "x", "max_steps": "99"})
print("非法请求体", r.status_code, [(e["loc"], e["type"]) for e in r.json()["detail"]])
r = client.get("/agents", params={"keyword": "co", "size": 1, "page": 2})
print("查询参数", r.json())
r = client.get("/agents", params={"page": 0})
print("page=0", r.status_code, r.json()["detail"][0]["loc"])
print("路径参数", client.get("/agents/2").json()["name"])
r = client.get("/agents/0")
print("id=0", r.status_code, r.json()["detail"][0]["type"])
r = client.get("/agents/9")
print("id=9", r.status_code, r.json())
