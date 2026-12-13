# M40 最小闭环：YokeDev 端到端流水线（假模型 + 假时钟），自动生成演示报告和验收清单
from dataclasses import dataclass, field

PRICE = {"big": 0.02, "small": 0.002}  # 每 1K token 的示例单价（元），以你网关里的实际价格为准

@dataclass
class Ledger:
    clock_s: int = 0
    cost: float = 0.0
    human: list[str] = field(default_factory=list)
    rows: list[tuple[str, str, int, float]] = field(default_factory=list)

    def agent(self, stage: str, model: str, ktokens: float, seconds: int, note: str) -> None:
        fee = ktokens * PRICE[model]
        self.clock_s += seconds
        self.cost += fee
        self.rows.append((stage, note, seconds, fee))

    def ask_human(self, stage: str, decision: str, seconds: int) -> None:
        self.clock_s += seconds  # 人工等待时间也算进总耗时，面试时要如实讲
        self.human.append(f"{stage}：{decision}")
        self.rows.append((stage, "人工 " + decision, seconds, 0.0))

def fake_test_run(round_no: int) -> list[str]:
    # 假的沙箱测试结果：第 1 轮有 2 个失败，第 2 轮全绿
    return ["test_delete_requires_admin", "test_list_pagination"] if round_no == 1 else []

led = Ledger()
led.agent("需求分析", "big", 6, 40, "拆出 5 个功能点和 8 条验收标准")
led.ask_human("需求分析", "补充'删除需要管理员'", 60)
led.agent("方案设计", "big", 9, 55, "生成数据模型和 5 个接口的方案文档")
led.ask_human("方案设计", "确认方案", 30)
for rnd in range(1, 4):  # 最多 3 轮编码 → 测试 → 修复
    led.agent("编码", "big", 14, 90, f"第 {rnd} 轮生成 / 修改代码")
    failed = fake_test_run(rnd)
    led.agent("测试", "small", 2, 45, f"第 {rnd} 轮沙箱测试，失败 {len(failed)} 个")
    if not failed:
        break
led.agent("Review", "big", 8, 50, "高危 0 条，中危 1 条，低危 2 条")
led.ask_human("发布", "点击确认合并", 20)
led.agent("发布", "small", 1, 10, "生成变更说明和部署说明")

print("| 阶段 | 做了什么 | 耗时(秒) | 费用(元) |")
print("|---|---|---|---|")
for stage, note, sec, fee in led.rows:
    print(f"| {stage} | {note} | {sec} | {fee:.3f} |")
print(f"总耗时 {led.clock_s // 60} 分 {led.clock_s % 60} 秒，总费用 {led.cost:.2f} 元，人工介入 {len(led.human)} 次")
for h in led.human:
    print("  人工:", h)
checks = {
    "从需求到合并全流程录屏": False,  # 录屏是人做的，录完再改成 True
    "记录总耗时、总成本、人工介入次数": led.clock_s > 0 and led.cost > 0,
    "简历每个项目 3 个亮点都有数据": False,  # 下午改完简历再勾
    "投递第一批目标公司": False,
}
for name, ok in checks.items():
    print(f"{'✅' if ok else '⬜'} {name}")
