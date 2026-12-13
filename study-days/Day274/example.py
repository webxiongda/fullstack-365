# JD 关键词拆解：从几份 JD 里统计高频要求，再和"我已经做到的能力"对照，找出缺口
from collections import Counter

# 关键词词典：标准名 -> 同义写法（JD 里写法五花八门，先归一）
LEXICON = {
    "Python": ["python"], "FastAPI": ["fastapi"], "Agent": ["agent", "智能体"],
    "RAG": ["rag", "检索增强", "知识库"], "MCP": ["mcp"], "LangGraph": ["langgraph", "langchain"],
    "Function Calling": ["function calling", "工具调用", "tool"], "关系型数据库": ["postgresql", "mysql"],
    "Redis": ["redis"], "消息队列": ["kafka", "rabbitmq", "消息队列"], "Docker": ["docker", "容器"], "K8s": ["k8s", "kubernetes"],
    "评测": ["评测", "eval"], "可观测": ["trace", "可观测", "监控"], "前端": ["react", "vue", "前端"],
    "Go": ["golang", "go 语言"], "微调": ["微调", "fine-tune", "sft"],
}

# 示例 JD：按公开招聘信息里常见的写法改写，不是某家公司的原文，用之前换成你抄下来的真实 JD
JDS = {
    "JD-A 平台研发": "熟悉 Python 或 Golang；有 Agent 平台、工具调用、MCP 经验；熟悉 MySQL、Redis、Kafka；了解 K8s",
    "JD-B 应用开发": "负责智能体应用开发，熟悉 LangChain / LangGraph、RAG 知识库；有 React 前端经验优先；关注效果评测",
    "JD-C Agent 工程": "精通 Python、FastAPI；熟悉 Function Calling、RAG；有 Trace 监控与 eval 体系建设经验；有微调经验加分",
}

# 我的能力：只写项目里真做到、能拿出代码和数据的
MINE = {"Python", "FastAPI", "Agent", "RAG", "MCP", "LangGraph", "Function Calling",
        "关系型数据库", "Redis", "消息队列", "Docker", "评测", "可观测", "前端"}

def extract(text: str) -> set[str]:
    low = text.lower()
    return {std for std, words in LEXICON.items() if any(w in low for w in words)}

counter: Counter[str] = Counter()
for name, text in JDS.items():
    hit = extract(text)
    counter.update(hit)
    cover = len(hit & MINE) / len(hit)
    print(f"{name}: 要求 {len(hit)} 项，我覆盖 {len(hit & MINE)} 项（{cover:.0%}），缺 {sorted(hit - MINE)}")

print("高频要求（出现次数 >= 2）:")
for kw, n in sorted(counter.items(), key=lambda x: (-x[1], x[0])):
    if n >= 2:
        print(f"  {kw}: {n} 份 JD {'✓ 已具备' if kw in MINE else '✗ 缺口'}")
gaps = sorted(kw for kw in counter if kw not in MINE)
print("缺口清单:", gaps, "→ 简历不写，面试被问到就说清楚了解程度")
