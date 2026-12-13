# 项目日 M50：讲述稿定稿验收——每个亮点追问 3 层、题库 30 题、三版讲稿录音、模拟面试 3 轮
from collections import Counter

HIGHLIGHTS = ["断点续跑", "工具幂等", "沙箱与权限", "Trace 与评测", "成本控制", "YokeDev 测试闸门"]

# 题库：(亮点, 追问层级 1～3, 问题, 是否写好答案)。真实题库放在 docs/interview/followups.md
BANK: list[tuple[str, int, str, bool]] = []
for h in HIGHLIGHTS:
    BANK += [(h, 1, f"{h}是怎么做的？", True), (h, 2, f"{h}为什么不用现成方案？", True),
             (h, 3, f"{h}在量大 10 倍 / 出故障时会怎样？", True)]
BANK += [
    ("断点续跑", 3, "恢复时外部状态已经变了怎么办？", True),
    ("工具幂等", 3, "第三方接口不支持幂等键怎么办？", True),
    ("沙箱与权限", 3, "Prompt 注入让模型调高危工具怎么办？", True),
    ("Trace 与评测", 3, "评测成功率波动，怎么判断是真提升？", True),
    ("成本控制", 2, "怎么估一个 Run 的成本？", True),
    ("成本控制", 3, "预算熔断会不会误杀正常长任务？", False),  # 还没写答案
    ("YokeDev 测试闸门", 3, "测试本身写错了怎么办？", True),
    ("综合", 1, "这个项目最大的失败是什么？", True),
    ("综合", 1, "和 Dify / Coze 这类平台比有什么不同？", True),
    ("综合", 2, "如果重做一次你会改什么？", True),
    ("综合", 2, "这个项目有真实用户吗？", True),
    ("综合", 2, "一个人怎么保证代码质量？", True),
]
RECORDINGS = {"1 分钟": 58, "3 分钟": 186, "10 分钟": 0}  # 录音时长（秒），0 表示还没录
MOCKS = 2  # 已完成的模拟面试轮数

depths = {h: sorted({d for x, d, _, _ in BANK if x == h}) for h in HIGHLIGHTS}
shallow = [h for h, ds in depths.items() if ds != [1, 2, 3]]
unanswered = [q for _, _, q, ok in BANK if not ok]
per_layer = Counter(d for _, d, _, _ in BANK)
print(f"题库 {len(BANK)} 题，按层级: 第1层 {per_layer[1]}、第2层 {per_layer[2]}、第3层 {per_layer[3]}")
print("没写答案:", unanswered or "无")
print("追问不到 3 层的亮点:", shallow or "无")
not_recorded = [k for k, v in RECORDINGS.items() if v == 0]

checks = [
    ("三个版本都录音自测", not not_recorded, f"还没录: {not_recorded}" if not_recorded else ""),
    ("每个亮点都能被追问 3 层", not shallow, ""),
    ("准备 30 个追问和答案", len(BANK) >= 30 and not unanswered, f"有 {len(unanswered)} 题没写答案" if unanswered else ""),
    ("在模拟面试里练 3 轮", MOCKS >= 3, f"已练 {MOCKS} 轮"),
]
for name, ok, note in checks:
    print(("✅ " if ok else "⬜ ") + name + (f"（{note}）" if note and not ok else ""))
