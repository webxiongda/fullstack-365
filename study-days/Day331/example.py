# 框架升级前先做"影响面分析"：只看和我们用到的 API 有关的变更
# agentkit 是虚构的框架名，changelog 也是示例数据，真实升级请读官方 changelog
import re

USED_APIS = {"Agent.run", "Runner.stream", "tool", "Checkpointer.put", "Handoff"}  # 来自 grep 自己的代码
CURRENT, TARGET = "1.4.2", "2.1.0"

CHANGELOG = [  # (版本, 类型, API, 说明)
    ("1.5.0", "added", "Agent.run_async", "新增异步入口"),
    ("1.5.0", "deprecated", "Runner.stream", "改用 Runner.stream_events，2.0 移除"),
    ("1.6.1", "fixed", "Checkpointer.put", "修复并发写丢失"),
    ("2.0.0", "removed", "Runner.stream", "已移除"),
    ("2.0.0", "changed", "tool", "参数 schema 默认开启 strict"),
    ("2.0.0", "changed", "Memory.search", "返回值改成对象"),
    ("2.1.0", "added", "Handoff.filter", "交接时可过滤历史消息"),
    ("2.2.0", "removed", "Handoff", "不在本次升级范围"),
]
RISK = {"removed": 3, "changed": 2, "deprecated": 1, "fixed": 0, "added": 0}


def ver(v: str) -> tuple[int, ...]:
    return tuple(int(x) for x in re.findall(r"\d+", v))


def in_range(v: str) -> bool:
    return ver(CURRENT) < ver(v) <= ver(TARGET)  # 只看 (当前, 目标] 之间的版本


major_jump = ver(TARGET)[0] - ver(CURRENT)[0]
print(f"升级 agentkit {CURRENT} -> {TARGET}，跨 {major_jump} 个大版本（semver：大版本号变化 = 可能有破坏性变更）")
hits = [e for e in CHANGELOG if in_range(e[0]) and (e[2] in USED_APIS or e[2].split(".")[0] in USED_APIS)]
for v, kind, api, note in sorted(hits, key=lambda e: (-RISK[e[1]], ver(e[0]))):
    mark = {3: "🔴 必须改", 2: "🟠 要验证", 1: "🟡 尽早迁移", 0: "🟢 收益"}[RISK[kind]]
    print(f"  {mark} {v} {kind:<10} {api}: {note}")
skipped = [e[2] for e in CHANGELOG if in_range(e[0]) and e not in hits]
print("  与我们无关，跳过：", skipped)
score = max(RISK[e[1]] for e in hits)
print("升级风险：", ["低", "中", "高", "高（有删除）"][score])
print("动作：开分支 -> 改掉 🔴 -> 跑单测和 Agent 评测集 -> 对比轨迹 -> 灰度 -> 合并")
