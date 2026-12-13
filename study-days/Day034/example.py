"""M5 精简版：router → service → repository，统一错误，依赖注入可替换存储"""
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

class AgentIn(BaseModel):
    name: str = Field(min_length=2, max_length=30)
    max_steps: int = Field(default=10, ge=1, le=50)

class AgentOut(AgentIn):
    id: int

class NotFound(Exception): ...

class MemoryRepo:  # repository：只管存取，下周换成 PostgreSQL 版本，接口不变
    def __init__(self) -> None:
        self.rows: dict[int, dict] = {}

    def add(self, data: dict) -> dict:
        row = {"id": len(self.rows) + 1, **data}
        self.rows[row["id"]] = row
        return row

    def get(self, agent_id: int) -> dict | None:
        return self.rows.get(agent_id)

class AgentService:  # service：业务规则写在这里，不碰 Request / Response
    def __init__(self, repo: MemoryRepo) -> None:
        self.repo = repo

    def create(self, body: AgentIn) -> dict:
        return self.repo.add(body.model_dump())

    def get(self, agent_id: int) -> dict:
        if (row := self.repo.get(agent_id)) is None:
            raise NotFound(f"agent {agent_id} 不存在")
        return row

_repo = MemoryRepo()
def get_repo() -> MemoryRepo:  # 依赖：提供存储层，测试里可替换
    return _repo

def get_service(repo: Annotated[MemoryRepo, Depends(get_repo)]) -> AgentService:
    return AgentService(repo)

Svc = Annotated[AgentService, Depends(get_service)]
router = APIRouter(prefix="/agents", tags=["agents"])

@router.post("", response_model=AgentOut, status_code=201)
def create(body: AgentIn, svc: Svc) -> dict:
    return svc.create(body)

@router.get("/{agent_id}", response_model=AgentOut)
def detail(agent_id: int, svc: Svc) -> dict:
    return svc.get(agent_id)

app = FastAPI(title="YokeAgent")
app.include_router(router)

@app.exception_handler(NotFound)
async def on_not_found(_: Request, e: NotFound) -> JSONResponse:
    return JSONResponse(status_code=404, content={"code": "NOT_FOUND", "message": str(e)})

@app.exception_handler(RequestValidationError)
async def on_invalid(_: Request, e: RequestValidationError) -> JSONResponse:
    loc = ".".join(map(str, e.errors()[0]["loc"]))  # 只返回第一个出错字段
    return JSONResponse(status_code=422, content={"code": "VALIDATION_ERROR", "message": loc})

test_repo = MemoryRepo()  # 测试专用存储，不污染真实数据
app.dependency_overrides[get_repo] = lambda: test_repo
c = TestClient(app)
print("创建", c.post("/agents", json={"name": "planner"}).json())
print("详情", c.get("/agents/1").json())
print("不存在", c.get("/agents/9").json())
print("非法", c.post("/agents", json={"name": "p"}).json())
print("测试存储", len(test_repo.rows), "条；真实存储", len(_repo.rows), "条")
