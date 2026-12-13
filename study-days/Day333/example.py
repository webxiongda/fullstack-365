# 推理模型做规划、快模型做执行：计划是一张依赖图，失败时只重规划出错的那一块
# 两个模型都是假模型；价格和 token 是示例数字，只用来对比量级

PRICE = {"reasoning": 16.0, "fast": 2.0}  # 元 / 百万 token（示例）
usage: dict[str, int] = {"reasoning": 0, "fast": 0}


def fake_planner(goal: str, failure: str | None = None) -> dict[str, tuple[str, list[str]]]:
    """推理模型：先"想"很多 token，再输出结构化计划（步骤 -> (说明, 依赖)）"""
    if failure is None:
        usage["reasoning"] += 6000 + 800  # 思考 token + 输出 token，都要计费
        return {"s1": ("读需求文档", []), "s2": ("查现有表结构", []),
                "s3": ("写数据库迁移", ["s2"]), "s4": ("写 API 接口", ["s1", "s3"]),
                "s5": ("跑测试", ["s4"])}
    usage["reasoning"] += 3000 + 300  # 只针对失败点重新想，比从头规划便宜
    return {"s3a": ("回滚冲突的旧迁移", ["s2"]), "s3": ("重写数据库迁移", ["s3a"])}


def fake_executor(step: str, attempt: int) -> str | None:
    """快模型 + 工具：执行单步，返回错误信息或 None"""
    usage["fast"] += 1500
    return "迁移版本号冲突" if step == "s3" and attempt == 1 else None


def batches(plan: dict[str, tuple[str, list[str]]], done: set[str]) -> list[list[str]]:
    left, out = {k for k in plan if k not in done}, []
    finished = set(done)
    while left:
        ready = sorted(k for k in left if all(d in finished for d in plan[k][1]))
        out.append(ready)  # 同一批互不依赖，可以并行
        finished |= set(ready); left -= set(ready)
    return out


plan = fake_planner("给 YokeAgent 加一个任务标签接口")
print("初始计划批次：", batches(plan, set()))
done: set[str] = set()
attempts: dict[str, int] = {}
while len(done) < len(plan):
    for step in batches(plan, done)[0]:
        attempts[step] = attempts.get(step, 0) + 1
        err = fake_executor(step, attempts[step])
        if err:
            print(f"  ❌ {step} {plan[step][0]}：{err} -> 请推理模型局部重规划")
            plan.update(fake_planner("同上", failure=f"{step}: {err}"))
            print("  新的剩余批次：", batches(plan, done))
            break
        done.add(step)
        print(f"  ✅ {step} {plan[step][0]}")

cost = sum(usage[m] / 1e6 * PRICE[m] for m in usage)
print(f"token：推理 {usage['reasoning']}，快模型 {usage['fast']}，费用 {cost:.4f} 元")
steps_run = sum(attempts.values())
all_reasoning = (6800 + 3300 + steps_run * (1500 + 4000)) / 1e6 * PRICE["reasoning"]
print(f"对比：每步都用推理模型（每步多想 4000 token）约 {all_reasoning:.4f} 元")
