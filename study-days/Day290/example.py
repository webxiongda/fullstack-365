# 闭卷自测：FastAPI 最容易答错的 3 个点（TestClient 在进程内调用，不起服务、不联网）
import warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

# Q1 路由顺序：按注册顺序匹配，/runs/{run_id} 写在前面会先吃掉 /runs/latest
bad = FastAPI()


@bad.get("/runs/{run_id}")
def get_run(run_id: int) -> dict:
    return {"run_id": run_id}


@bad.get("/runs/latest")
def latest_run() -> dict:
    return {"run_id": "latest"}


r = TestClient(bad).get("/runs/latest")
print("Q1 先注册 /runs/{run_id} 时 GET /runs/latest ->", r.status_code, r.json()["detail"][0]["type"])
good = FastAPI()
good.get("/runs/latest")(latest_run)          # 固定路径先注册
good.get("/runs/{run_id}")(get_run)
print("   固定路径先注册 ->", TestClient(good).get("/runs/latest").json())

# Q2 同一个请求里多处依赖同一个 Depends，默认只执行一次（按请求缓存）
calls: list[str] = []
app = FastAPI()


def get_tenant() -> str:
    calls.append("get_tenant")               # 真实项目里这里会解析 JWT、查数据库
    return "t1"


def get_quota(tenant: str = Depends(get_tenant)) -> int:
    return 100 if tenant == "t1" else 0


@app.get("/me")
def me(tenant: str = Depends(get_tenant), quota: int = Depends(get_quota)) -> dict:
    return {"tenant": tenant, "quota": quota}


client = TestClient(app)
print("Q2 /me 依赖了两次 get_tenant ->", client.get("/me").json(), "实际执行次数:", len(calls))


# Q3 请求体校验失败返回 422，不是 400；detail 里的 loc 指出具体字段
class AgentIn(BaseModel):
    name: str = Field(min_length=1)
    max_steps: int = Field(ge=1, le=50)


@app.post("/agents", status_code=201)
def create_agent(body: AgentIn) -> AgentIn:
    return body


r = client.post("/agents", json={"name": "coder", "max_steps": 100})
print("Q3 max_steps=100 ->", r.status_code, [(e["loc"], e["type"]) for e in r.json()["detail"]])
print("   合法请求 ->", client.post("/agents", json={"name": "coder", "max_steps": 8}).status_code)
