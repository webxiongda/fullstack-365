# 项目日 M42：文档自检脚本，CI 里跑，检查 README 和 ADR 是否满足验收标准（示例文档写在字符串里）
import re

README = """# YokeAgent
企业级多 Agent 执行平台：把一个需求拆成多步任务，可暂停、可恢复、可审计。
## 30 秒看懂
## 架构
```mermaid
flowchart LR
  Console --> API --> Queue --> Worker --> Gateway
  Worker --> PG[(PostgreSQL)]
```
## 从零跑起来
1. uv sync
2. docker compose up -d
## 关键数据
"""
ADRS = {
    "0001-用 PostgreSQL 状态机而不是 Temporal.md": "## 背景\n任务量小\n## 决策\n状态机 + 租约\n## 备选方案\nTemporal\n## 后果\n迁移成本",
    "0002-事件流用 SSE.md": "## 背景\n只需服务端推送\n## 决策\nSSE + Last-Event-ID\n## 后果\n需要处理代理缓冲",
    "0003-前端 Monorepo 用 pnpm + Turborepo.md": "## 背景\n## 决策\npnpm workspace\n## 备选方案\nNx\n## 后果\n缓存命中",
}
ADR_SECTIONS = ["背景", "决策", "备选方案", "后果"]


def sections(md: str) -> dict[str, str]:
    parts = re.split(r"^## (.+)$", md, flags=re.M)      # [前言, 标题1, 内容1, 标题2, 内容2, ...]
    return {parts[i].strip(): parts[i + 1].strip() for i in range(1, len(parts), 2)}


def check_readme(md: str) -> list[str]:
    s, problems = sections(md), []
    for need in ["30 秒看懂", "架构", "从零跑起来", "关键数据"]:
        if need not in s:
            problems.append(f"缺少小节「{need}」")
        elif not s[need]:
            problems.append(f"小节「{need}」是空的")
    mermaid = re.findall(r"```mermaid\n(.*?)```", md, flags=re.S)
    if not any("PG" in m or "PostgreSQL" in m for m in mermaid):
        problems.append("架构图没有画出数据存储")
    steps = re.findall(r"^\d+\. ", s.get("从零跑起来", ""), flags=re.M)
    if len(steps) < 4:
        problems.append(f"从零跑起来只有 {len(steps)} 步，缺少配置 .env、迁移数据库、启动、验证等步骤")
    return problems


def check_adr(md: str) -> list[str]:
    s = sections(md)
    missing = [k for k in ADR_SECTIONS if k not in s]
    empty = [k for k in ADR_SECTIONS if k in s and not s[k]]
    return [f"缺少「{k}」" for k in missing] + [f"「{k}」是空的" for k in empty]


print("README:")
for p in check_readme(README) or ["通过"]:
    print("  -", p)
for name, md in ADRS.items():
    problems = check_adr(md)
    print(f"{name}: {'通过' if not problems else '；'.join(problems)}")
total = len(check_readme(README)) + sum(len(check_adr(m)) for m in ADRS.values())
print(f"共 {total} 个问题，{'可以合并' if total == 0 else 'CI 失败，补完再提交'}")
