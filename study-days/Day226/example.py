# Agent 配置灰度：按用户 ID 做确定的哈希分桶，同一个用户永远落在同一个桶里
import hashlib
from dataclasses import dataclass, field


@dataclass(frozen=True)
class AgentConfig:                       # 一份完整的 Agent 配置快照：Prompt 版本 + 模型 + 工具 + 参数
    version: int
    prompt_version: int
    model: str
    tools: tuple[str, ...]
    temperature: float


@dataclass
class Rollout:
    agent: str
    stable: AgentConfig
    canary: AgentConfig
    percent: int                         # 0～100：新版本拿到多少比例的用户
    salt: str                            # 每次灰度换一个 salt，避免总是同一批用户当小白鼠
    allowlist: set[str] = field(default_factory=set)   # 内部员工先体验


def bucket(agent: str, salt: str, user_id: str) -> int:
    # 不能用内置 hash()：它每个进程的随机种子不同，重启后用户会换桶
    digest = hashlib.sha256(f"{agent}:{salt}:{user_id}".encode()).hexdigest()
    return int(digest[:8], 16) % 100


def pick(r: Rollout, user_id: str) -> AgentConfig:
    if user_id in r.allowlist:
        return r.canary
    return r.canary if bucket(r.agent, r.salt, user_id) < r.percent else r.stable


v3 = AgentConfig(3, 7, "model-a-2026-06", ("search_kb",), 0.2)
v4 = AgentConfig(4, 8, "model-a-2026-06", ("search_kb", "create_ticket"), 0.2)
r = Rollout("support-agent", stable=v3, canary=v4, percent=0, salt="r-0412", allowlist={"staff-01"})
users = [f"u{i:04d}" for i in range(1000)]

print("u0001 的桶号:", bucket(r.agent, r.salt, "u0001"), "再算一次:", bucket(r.agent, r.salt, "u0001"))
print("percent=0 时 staff-01 拿到 v", pick(r, "staff-01").version, sep="")

previous: set[str] = set()
for p in [5, 20, 50, 100]:
    r.percent = p
    hit = {u for u in users if pick(r, u).version == 4}
    print(f"灰度 {p:>3}%：命中 {len(hit):>4} 人，上一档的人全部还在：{previous <= hit}")
    previous = hit

r.percent = 20
r2 = Rollout(r.agent, v3, v4, 20, salt="r-0520")       # 下一次灰度换 salt
first = {u for u in users if pick(r, u).version == 4}
second = {u for u in users if pick(r2, u).version == 4}
print("换 salt 后两次灰度的重合人数:", len(first & second), "/", len(first))
