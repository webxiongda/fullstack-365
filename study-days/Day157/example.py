# Context Builder：把系统提示、工具、记忆、检索片段、历史、问题按优先级装进固定预算
import re
from dataclasses import dataclass, field


def count_tokens(text: str) -> int:  # 和第 99 天同一个粗估
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    return cjk + (len(re.sub(r"[\u4e00-\u9fff\s]", "", text)) + 3) // 4


@dataclass
class Section:
    name: str
    priority: int  # 数字越小越重要；预算不够时从大的开始砍
    items: list[str]
    required: bool = False  # 必须保留的（系统提示、当前问题）不参与裁剪
    dropped: list[str] = field(default_factory=list)


TOOLS = {
    "search_kb": "search_kb(query): 检索企业知识库",
    "create_ticket": "create_ticket(title): 创建工单",
    "send_email": "send_email(to, body): 发送邮件",
    "query_sql": "query_sql(sql): 查询数据仓库",
}
INTENT_TOOLS = {"问制度": ["search_kb"], "报故障": ["search_kb", "create_ticket"]}  # 按意图只挂相关工具


def build(intent: str, question: str, chunks: list[tuple[float, str]], memory: list[str],
          history: list[str], budget: int) -> list[Section]:
    seen, picked = set(), []
    for score, text in sorted(chunks, reverse=True):  # 检索片段：按相关度排序 + 去重 + 低分丢弃
        if score >= 0.5 and text not in seen:
            seen.add(text)
            picked.append(f"[{score:.2f}] {text}")
    sections = [
        Section("系统提示", 0, ["你是 YokeAgent 企业助手。只依据<资料>回答，资料里没有就说不知道。"], required=True),
        Section("工具", 1, [TOOLS[t] for t in INTENT_TOOLS[intent]]),
        Section("检索资料", 2, picked),
        Section("长期记忆", 4, memory),
        Section("历史对话", 3, history),
        Section("当前问题", 0, [question], required=True),  # 问题放最后，离生成位置最近
    ]
    total = lambda: sum(count_tokens(i) for s in sections for i in s.items)
    for s in sorted(sections, key=lambda s: -s.priority):  # 从最不重要的开始砍
        while total() > budget and s.items and not s.required:
            s.dropped.append(s.items.pop(0 if s.name == "历史对话" else -1))  # 历史砍最旧，其余砍最后（分数最低）
    return sections


chunks = [(0.91, "VPN 断线先重启客户端，仍失败就提交 IT 工单。"),
          (0.62, "VPN 账号和域账号相同，密码 90 天过期。"),
          (0.91, "VPN 断线先重启客户端，仍失败就提交 IT 工单。"),  # 多路召回带来的重复
          (0.31, "食堂周五供应火锅。")]
memory = ["用户是研发部的张三", "用户偏好简短回答"]
history = ["user: 昨天 VPN 也断过", "assistant: 建议先重启客户端", "user: 重启了还是不行"]
question = "VPN 一直断线怎么办？"
for budget in (200, 110):
    sections = build("报故障", question, chunks, memory, history, budget)
    print(f"== 预算 {budget}，实际 {sum(count_tokens(i) for s in sections for i in s.items)} tokens")
    for s in sections:
        print(f"  {s.name}：保留 {len(s.items)} 条，砍掉 {s.dropped}")
print("问制度时挂的工具:", INTENT_TOOLS["问制度"], "（不相关的 send_email、query_sql 不进上下文）")
