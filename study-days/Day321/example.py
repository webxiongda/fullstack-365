# M46 场景题代码证明：一条命令复现 3 个场景，每个场景打印"复现 → 平台怎么处理 → 结果"
# 用法：python day321_scenarios.py [crash|overreach|budget]，不给参数就全部跑
import sys
from typing import Callable

SCENARIOS: dict[str, tuple[str, Callable[[], list[str]]]] = {}


def scenario(name: str, title: str):
    def deco(fn: Callable[[], list[str]]):
        SCENARIOS[name] = (title, fn)    # 注册表：新增场景只要加一个函数
        return fn
    return deco


@scenario("crash", "任务执行到一半崩溃")
def crash() -> list[str]:
    checkpoint, sent, keys, starts = {"next": 0}, [], set(), {}
    steps = ["拉取订单", "生成发票", "发送邮件", "更新状态"]
    for worker, crash_after in (("A", 2), ("B", None)):
        starts[worker] = checkpoint["next"]   # 每个 Worker 从 Checkpoint 记录的下一步开始
        for i in range(checkpoint["next"], len(steps)):
            if steps[i] == "发送邮件" and f"run-9:{i}" not in keys:
                keys.add(f"run-9:{i}")
                sent.append(worker)
            if i == crash_after:
                break                      # 副作用已发生、Checkpoint 没写时 A 被 kill
            checkpoint["next"] = i + 1
    return ["复现：A 发完邮件后被 kill，租约过期后 B 接管",
            f"处理：B 从 Checkpoint 第 {starts['B']} 步继续，发送邮件用幂等键 run-9:2",
            f"结果：全部 {len(steps)} 步完成，邮件发出 {len(sent)} 封（发送者 {sent}）"]


@scenario("overreach", "工具越权")
def overreach() -> list[str]:
    session = {"tenant": "t1", "role": "viewer"}             # 来自登录令牌
    calls = [("read_doc", "t1/notes"), ("read_doc", "t2/finance"), ("delete_doc", "t1/plan")]
    allowed = {"viewer": {"read_doc"}}
    out = []
    for tool, doc in calls:
        if tool not in allowed[session["role"]]:
            out.append(f"{tool}({doc}) 拒绝：角色无权限")
        elif not doc.startswith(session["tenant"] + "/"):
            out.append(f"{tool}({doc}) 拒绝：跨租户")
        else:
            out.append(f"{tool}({doc}) 放行")
    return ["复现：注入文档让 Agent 读 t2 的数据并删除 t1/plan", "处理：" + "；".join(out),
            f"结果：越权调用 {sum('拒绝' in o for o in out)} 次全部拦截，写入审计日志"]


@scenario("budget", "Token 成本失控")
def budget() -> list[str]:
    spent, step, history, limit = 0.0, 0, 500, 0.10
    while spent <= limit:                 # 工具一直报错，模型一直重试
        step += 1
        spent += ((2000 + history) * 2.0 + 200 * 8.0) / 1e6
        history += 4200
    return ["复现：工具持续报错，模型反复重试，每步重发全部历史",
            f"处理：每步累计费用，第 {step} 步超过单 Run 预算 {limit:.2f} 美元，熔断",
            f"结果：Run 暂停，花费 {spent:.4f} 美元（不熔断会跑到 30 步、约 3.85 美元）"]


names = sys.argv[1:] or list(SCENARIOS)
for n in names:
    title, fn = SCENARIOS[n]
    print(f"== 场景 {n}：{title} ==")
    for line in fn():
        print("  " + line)
print(f"共 {len(names)} 个场景，全部可复现")
