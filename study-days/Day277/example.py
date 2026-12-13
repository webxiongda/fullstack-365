# 把 YokeDev 的运行记录算成讲稿里能说的数字（示例数据，换成你自己评测集跑出来的）
from collections import Counter
from dataclasses import dataclass
from statistics import median

@dataclass
class DevRun:
    req: str  # 需求名
    rounds: int  # 编码 → 测试 → 修复 跑了几轮
    passed: bool  # 测试是否全绿
    cost_yuan: float  # 模型调用总费用
    human: int  # 人工介入次数（改方案、审批合并、处理高危意见）
    minutes: int  # 从需求到可合并的总耗时
    fail_reason: str = ""

RUNS = [
    DevRun("用户管理 CRUD", 2, True, 1.0, 3, 9),
    DevRun("登录限流", 1, True, 0.9, 1, 8),
    DevRun("导出 CSV", 3, True, 2.6, 2, 21),
    DevRun("分页与排序", 1, True, 0.7, 1, 7),
    DevRun("软删除", 2, True, 1.5, 2, 12),
    DevRun("头像上传", 3, False, 3.4, 3, 30, "依赖对象存储，沙箱无网络"),
    DevRun("审计日志", 2, True, 1.9, 2, 15),
    DevRun("批量导入", 3, False, 3.9, 3, 33, "测试数据构造不对，修复在原地打转"),
    DevRun("修改密码", 1, True, 0.8, 1, 9),
    DevRun("角色权限", 3, True, 2.9, 3, 26),
]

ok = [r for r in RUNS if r.passed]
print(f"需求数: {len(RUNS)}，3 轮内测试全绿: {len(ok)}/{len(RUNS)} = {len(ok) / len(RUNS):.0%}")
print(f"成功需求平均轮数: {sum(r.rounds for r in ok) / len(ok):.1f}")
print("轮数分布:", dict(sorted(Counter(r.rounds for r in ok).items())))
print(f"单需求费用中位数: {median(r.cost_yuan for r in RUNS):.2f} 元，最高 {max(r.cost_yuan for r in RUNS):.1f} 元")
print(f"平均人工介入: {sum(r.human for r in RUNS) / len(RUNS):.1f} 次/需求")
print(f"成功需求耗时中位数: {median(r.minutes for r in ok)} 分钟")
print("失败原因:")
for r in RUNS:
    if not r.passed:
        print(f"  {r.req}: {r.fail_reason}（{r.rounds} 轮后停止，转人工）")
demo = next(r for r in RUNS if r.req == "用户管理 CRUD")
print(f"演示需求: {demo.req}，{demo.rounds} 轮全绿，{demo.minutes} 分钟，{demo.cost_yuan} 元，人工介入 {demo.human} 次")
