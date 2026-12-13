# Feature Flag 与回滚：开关的判断顺序 + 指标护栏触发自动回滚 + 审计日志
import hashlib
from dataclasses import dataclass, field


@dataclass
class Flag:
    name: str
    kill: bool = False                                 # 总闸：一拉全关，优先级最高
    tenants_on: set[str] = field(default_factory=set)  # 定向开启的租户
    percent: int = 0                                   # 其余用户按哈希分桶放量


def bucket(flag: str, user: str) -> int:
    return int(hashlib.sha256(f"{flag}:{user}".encode()).hexdigest()[:8], 16) % 100


def is_on(f: Flag, tenant: str, user: str) -> tuple[bool, str]:
    if f.kill:
        return False, "kill switch"
    if tenant in f.tenants_on:
        return True, "租户定向"
    return bucket(f.name, user) < f.percent, f"百分比 {f.percent}%"


audit: list[str] = []
labels = {"support-agent": 4}                          # 配置版本指针：当前生产是 v4
history = [3, 4]                                       # 上线过的版本，回滚就是把指针指回去


def change(who: str, what: str) -> None:
    audit.append(f"[{len(audit) + 1}] {who}: {what}")  # 真实项目写进 append-only 表，带时间和工单号


flag = Flag("parallel_tools", tenants_on={"acme"})
change("bear", "parallel_tools 开给 acme")
print("acme/u1:", is_on(flag, "acme", "u1"), " tiny/u1:", is_on(flag, "tiny", "u1"))

flag.percent = 10
change("bear", "parallel_tools 放量到 10%")
users = [f"u{i}" for i in range(200)]
on_users = [u for u in users if is_on(flag, "tiny", u)[0]]
print("10% 放量命中:", len(on_users), "人")

# 护栏：开启组的错误率和对照组比，超过阈值自动回滚（假数据：开启组 19 人里 2 人失败，对照组 181 人里 3 人失败）
err_on, err_off = 2 / len(on_users), 3 / (len(users) - len(on_users))
print(f"错误率 开启组 {err_on:.1%} 对照组 {err_off:.1%}")
if err_on - err_off > 0.05:
    flag.kill = True
    change("guardrail", f"错误率高出 {err_on - err_off:.1%}，自动拉下 kill switch")
print("拉闸后 acme/u1:", is_on(flag, "acme", "u1"))

# 配置回滚：不重新部署代码，只把指针从 v4 指回上一个版本
prev = history[history.index(labels["support-agent"]) - 1]
change("bear", f"support-agent 配置 v{labels['support-agent']} -> v{prev}")
labels["support-agent"] = prev
print("当前生产配置版本:", labels)
print("\n".join(audit))
