# ADR 检查器：校验决策文档必备章节、状态是否合法、"被取代"的链接是否前后一致，并生成索引（ADR 内容为示例）
import re

REQUIRED = ("背景", "决策", "备选方案", "后果", "复审条件")
STATUSES = {"提议", "已接受", "已废弃", "被取代"}

ADRS = {
    "0001-任务队列选型.md": """# ADR-0001 任务队列选型
状态：被取代（ADR-0003）
## 背景
Agent 任务单次 10 秒到 10 分钟，需要重试和取消。
## 决策
用 Celery + Redis。
## 备选方案
arq；自研 PostgreSQL 队列。
## 后果
多一个 Redis 依赖，取消信号要自己传。
## 复审条件
任务量超过每秒 50 个，或需要跨服务编排时。""",
    "0002-向量库选型.md": """# ADR-0002 向量库选型
状态：已接受
## 背景
知识库 20 万条以内，团队已运维 PostgreSQL。
## 决策
用 pgvector，HNSW 索引。
## 后果
和业务库共用资源，量大时要拆库。""",
    "0003-持久化执行.md": """# ADR-0003 持久化执行改用数据库队列 + 检查点
状态：已接受
取代：ADR-0001
## 背景
需要断点续跑和租约，Celery 的 ack 语义不够。
## 决策
PostgreSQL 任务表 + SKIP LOCKED 领任务，每步写检查点。
## 备选方案
Temporal；继续用 Celery。
## 后果
自己维护租约和心跳；少一个中间件。
## 复审条件
需要跨团队复用工作流时评估 Temporal。""",
}

errors: list[str] = []
index: list[tuple[str, str, str]] = []
for fname, text in ADRS.items():
    num = fname[:4]
    title = text.splitlines()[0].split(" ", 2)[2]
    m = re.search(r"^状态：(\S+?)(?:（ADR-(\d{4})）)?$", text, re.M)
    status = m.group(1) if m else "缺失"
    if status not in STATUSES:
        errors.append(f"ADR-{num} 状态不合法：{status}")
    sections = re.findall(r"^## (.+)$", text, re.M)
    for sec in REQUIRED:
        if sec not in sections:
            errors.append(f"ADR-{num} 缺少章节：{sec}")
    if status == "被取代":  # 双向链接：旧的写"被取代（新编号）"，新的写"取代：旧编号"
        new = m.group(2)
        new_text = next((t for f, t in ADRS.items() if f.startswith(new or "----")), "")
        if f"取代：ADR-{num}" not in new_text:
            errors.append(f"ADR-{num} 说被 ADR-{new} 取代，但 ADR-{new} 没写反向链接")
    index.append((num, status, title))

print("== ADR 索引 ==")
for num, status, title in index:
    print(f"ADR-{num} [{status}] {title}")
print(f"== 检查结果：{len(errors)} 个问题 ==")
for e in errors:
    print("❌", e)
