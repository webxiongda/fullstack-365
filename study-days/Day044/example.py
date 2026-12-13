# RBAC + 多租户隔离：权限检查在入口，tenant_id 过滤在 repository 层统一加
from dataclasses import dataclass

# 角色 → 权限（RBAC 的核心就是这张表，用户只关联角色）
ROLE_PERMS: dict[str, set[str]] = {
    "admin": {"agent:read", "agent:write", "agent:delete"},
    "member": {"agent:read", "agent:write"},
    "viewer": {"agent:read"},
}


@dataclass(frozen=True)
class User:
    id: str
    tenant_id: str
    role: str


class Forbidden(Exception): ...  # 有这个资源，但你没权限 → 403
class NotFound(Exception): ...   # 资源不存在或不属于你的租户 → 404


def require(user: User, perm: str) -> None:
    if perm not in ROLE_PERMS.get(user.role, set()):
        raise Forbidden(f"{user.role} 没有 {perm}")


class AgentRepo:
    """所有查询都必须带 tenant_id，业务代码拿不到不带租户条件的方法"""

    def __init__(self) -> None:
        self._rows = [
            {"id": "a1", "tenant_id": "acme", "name": "客服助手"},
            {"id": "a2", "tenant_id": "acme", "name": "周报助手"},
            {"id": "b1", "tenant_id": "globex", "name": "合同审查"}]

    def list(self, tenant_id: str) -> list[str]:
        return [r["name"] for r in self._rows if r["tenant_id"] == tenant_id]

    def get(self, tenant_id: str, agent_id: str) -> dict:
        for r in self._rows:
            if r["id"] == agent_id and r["tenant_id"] == tenant_id:
                return r
        raise NotFound(agent_id)  # 别的租户的数据一律当"不存在"，不暴露它存在过

    def delete(self, tenant_id: str, agent_id: str) -> None:
        self._rows.remove(self.get(tenant_id, agent_id))


repo = AgentRepo()


def api(user: User, action: str, agent_id: str = "") -> str:
    # 相当于 FastAPI 里的 Depends(require_perm(...)) + 路由函数
    perm = {"list": "agent:read", "get": "agent:read", "delete": "agent:delete"}[action]
    try:
        require(user, perm)
        if action == "list":
            return f"200 {repo.list(user.tenant_id)}"
        if action == "get":
            return f"200 {repo.get(user.tenant_id, agent_id)['name']}"
        repo.delete(user.tenant_id, agent_id)
        return "204 已删除"
    except Forbidden as e:
        return f"403 {e}"
    except NotFound as e:
        return f"404 找不到 {e}"


alice, boss = User("u1", "acme", "member"), User("u0", "acme", "admin")
eve = User("u9", "globex", "admin")

print("alice 列表:", api(alice, "list"))
print("eve 列表:", api(eve, "list"))
print("alice 看 a2:", api(alice, "get", "a2"))
print("alice 删 a2:", api(alice, "delete", "a2"))
print("eve 看 a1（跨租户）:", api(eve, "get", "a1"))
print("eve 删 a1（跨租户）:", api(eve, "delete", "a1"))
print("boss 删 a2:", api(boss, "delete", "a2"))
print("alice 再列表:", api(alice, "list"))
