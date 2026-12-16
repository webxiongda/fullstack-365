"""依赖注入 Depends：存储层、yield 资源、鉴权、测试替换"""
from typing import Annotated, Iterator

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.testclient import TestClient


class AgentRepo:
    def list(self) -> list[str]:
        return ["planner", "coder"]


def get_repo() -> AgentRepo:
    return AgentRepo()


def get_session() -> Iterator[str]:
    # yield 之前是"打开资源"，之后是"清理资源"，相当于 try/finally
    print("  打开数据库会话")
    try:
        yield "session-1"
    finally:
        print("  关闭数据库会话")


def current_user(
    session: Annotated[str, Depends(get_session)],
    x_token: Annotated[str | None, Header()] = None,
) -> str:
    if x_token != "demo-token":
        raise HTTPException(status_code=401, detail="未登录")
    return "bear"


RepoDep = Annotated[AgentRepo, Depends(get_repo)]
UserDep = Annotated[str, Depends(current_user)]
SessionDep = Annotated[str, Depends(get_session)]

app = FastAPI()


@app.get("/agents")
def list_agents(repo: RepoDep, user: UserDep, session: SessionDep) -> dict:
    # get_session 被 current_user 和这里各依赖一次，同一请求内只执行一次
    print(f"  处理请求 user={user} session={session}")
    return {"user": user, "agents": repo.list()}


client = TestClient(app)
print("1) 带 token：")
r = client.get("/agents", headers={"X-Token": "demo-token"})
print(" ", r.status_code, r.json())
print("2) 不带 token：")
r = client.get("/agents")
print(" ", r.status_code, r.json())


class FakeRepo(AgentRepo):
    def list(self) -> list[str]:
        return ["fake-agent"]


print("3) 测试里替换依赖：")
app.dependency_overrides[get_repo] = FakeRepo
app.dependency_overrides[current_user] = lambda: "test-user"
r = client.get("/agents")
print(" ", r.status_code, r.json())
app.dependency_overrides.clear()
