"""第一个 FastAPI 服务：路由、APIRouter 与路由顺序"""
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient

app = FastAPI(title="YokeAgent")
AGENTS: dict[int, str] = {1: "planner", 2: "coder"}


@app.get("/health")
def health() -> dict[str, str]:
    # 健康检查：部署后 Nginx / 负载均衡会定时探测这个接口
    return {"status": "ok"}


# APIRouter 相当于 Express 的 express.Router()，按业务模块拆文件
router = APIRouter(prefix="/agents", tags=["agents"])


@router.get("")
async def list_agents() -> list[dict]:
    return [{"id": k, "name": v} for k, v in AGENTS.items()]


@router.get("/me")  # 固定路径必须写在 /{agent_id} 前面，否则 me 会被当成 id
def my_agent() -> dict:
    return {"id": 0, "name": "me"}


@router.get("/{agent_id}")
def get_agent(agent_id: int) -> dict:
    return {"id": agent_id, "name": AGENTS.get(agent_id, "unknown")}


@router.post("", status_code=201)
def create_agent(payload: dict) -> dict:
    new_id = max(AGENTS) + 1
    AGENTS[new_id] = payload["name"]
    return {"id": new_id, "name": payload["name"]}


app.include_router(router)

client = TestClient(app)
r = client.get("/health")
print("GET /health", r.status_code, r.json())
print("GET /agents", client.get("/agents").json())
print("GET /agents/me", client.get("/agents/me").json())
print("GET /agents/2", client.get("/agents/2").json())
r = client.get("/agents/abc")
print("GET /agents/abc", r.status_code, r.json()["detail"][0]["type"])
r = client.post("/agents", json={"name": "reviewer"})
print("POST /agents", r.status_code, r.json())
print("DELETE /agents/1", client.delete("/agents/1").status_code)
r = client.get("/nope")
print("GET /nope", r.status_code, r.json())
print("文档里的路径:", sorted(app.openapi()["paths"]))
