# 年度技术栈回顾：把全年用过的技术按"熟练度 + 证据 + 最近使用"分到技术雷达四个环（数据为示例）
from dataclasses import dataclass

@dataclass(frozen=True)
class Tech:
    name: str
    layer: str
    level: int  # 1 用过、2 能独立写、3 能讲原理扛追问
    evidence: int  # 仓库里能拿出来的证据数（里程碑、测试、压测数据）
    last_week: int  # 最近一次在项目里用到是第几周
    jd_hot: bool  # 目标岗位 JD 里是否高频出现

STACK = [
    Tech("FastAPI", "Python 后端", 3, 6, 52, True),
    Tech("SQLAlchemy 2.0 异步", "Python 后端", 2, 4, 51, True),
    Tech("Celery", "Python 后端", 2, 1, 27, False),
    Tech("pgvector + 混合检索", "LLM / RAG", 3, 4, 47, True),
    Tech("LangGraph", "Agent 核心", 3, 5, 51, True),
    Tech("MCP", "Agent 核心", 2, 2, 46, True),
    Tech("OpenAI Agents SDK", "Agent 核心", 1, 1, 24, True),
    Tech("OpenTelemetry Trace", "Agent 工程化", 2, 3, 49, True),
    Tech("Docker 沙箱", "Agent 工程化", 2, 2, 44, True),
    Tech("Temporal", "Agent 工程化", 1, 0, 27, False),
]
NOW = 52

def ring(t: Tech) -> str:
    # 采用：能讲原理且有证据；试用：能写但证据少；评估：只是用过、但 JD 要；暂缓：不常用也不热门
    if t.level == 3 and t.evidence >= 3:
        return "采用 Adopt"
    if t.level >= 2:
        return "试用 Trial"
    return "评估 Assess" if t.jd_hot else "暂缓 Hold"

order = ["采用 Adopt", "试用 Trial", "评估 Assess", "暂缓 Hold"]
groups: dict[str, list[Tech]] = {r: [] for r in order}
for t in STACK:
    groups[ring(t)].append(t)
for r in order:
    names = "、".join(t.name for t in groups[r]) or "-"
    print(f"{r:<10} {names}")

print("== 提醒 ==")
for t in STACK:
    idle = NOW - t.last_week
    if idle >= 12 and t.jd_hot:  # 热门但 3 个月没碰，最容易在面试里露怯
        print(f"⚠ {t.name}：{idle} 周没用，JD 高频，下一年第一季度补一个小 Demo")
    elif t.level >= 2 and t.evidence <= 2:
        print(f"· {t.name}：能写但证据只有 {t.evidence} 个，补测试或数据")
