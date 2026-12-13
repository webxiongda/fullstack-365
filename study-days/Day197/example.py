# Agent 威胁模型：列出威胁 → 按"可能性 × 影响"排优先级 → 检查每个 Agent 的工具组合有没有"致命三要素"
from dataclasses import dataclass


@dataclass(frozen=True)
class Threat:
    name: str
    stride: str        # STRIDE 分类
    entry: str         # 攻击从哪进来
    likelihood: int    # 可能性 1～3
    impact: int        # 影响 1～3
    fix: str           # 主要缓解措施

    @property
    def score(self) -> int:
        return self.likelihood * self.impact


THREATS = [
    Threat("间接提示注入", "Tampering", "网页 / 邮件 / 文档内容", 3, 3, "不可信内容打标 + 高危工具审批"),
    Threat("数据外泄", "Info Disclosure", "能发请求 / 发邮件的工具", 2, 3, "出网白名单 + 收件人校验"),
    Threat("越权调用工具", "Elevation", "模型生成的 tool_call", 2, 3, "按租户 / 角色的工具白名单"),
    Threat("执行恶意代码", "Elevation", "code_exec 工具", 2, 3, "Docker 沙箱 + 资源限制"),
    Threat("耗尽预算", "DoS", "无限循环 / 超长上下文", 3, 2, "步数上限 + token 预算熔断"),
    Threat("冒用身份", "Spoofing", "伪造的 user_id / API Key", 1, 3, "JWT 校验 + 租户隔离"),
    Threat("不认账", "Repudiation", "谁批准了这次转账", 1, 2, "哈希链审计日志"),
]

# 工具的能力标签：private 读私有数据 / untrusted 读外部内容 / exfil 能把数据发出去
TOOLS = {
    "read_crm": {"private"}, "search_kb": {"private"}, "web_fetch": {"untrusted", "exfil"},
    "read_email": {"private", "untrusted"}, "send_email": {"exfil"}, "calc": set(),
}
AGENTS = {
    "客服助手": ["search_kb", "calc"],
    "调研助手": ["web_fetch", "calc"],
    "邮件秘书": ["read_email", "read_crm", "send_email"],
}
TRIFECTA = {"private", "untrusted", "exfil"}

print("== 威胁优先级（分数 = 可能性 × 影响）")
for t in sorted(THREATS, key=lambda t: (-t.score, t.name)):
    print(f"{t.score} {t.name}（{t.stride}）入口: {t.entry} -> {t.fix}")

print("== 工具组合检查")
for agent, tools in AGENTS.items():
    caps = set().union(*(TOOLS[t] for t in tools))
    missing = sorted(TRIFECTA - caps)
    if missing:
        print(f"{agent}: 缺 {missing}，风险可控")
    else:
        print(f"{agent}: 三要素齐全 -> 拆分 Agent 或给 send_email 加人工审批")
