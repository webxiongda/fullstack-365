# 高频题速查表 + Leitner 盒子：答对升盒、答错回 1 盒，盒子越高隔得越久再考
BANK = """Python|GIL 与多线程什么时候有用
Python|默认参数陷阱
Python|迭代器、生成器与 yield
Python|装饰器原理
Python|asyncio 对照 JS Event Loop
后端|FastAPI 依赖注入 Depends
后端|PostgreSQL 索引失效与 EXPLAIN
后端|MVCC 与隔离级别
后端|缓存穿透、击穿、雪崩
后端|Redis 分布式锁
后端|SSE 还是 WebSocket
LLM|Token 与上下文窗口
LLM|temperature、top_p 与幻觉
LLM|Function Calling 完整调用链
LLM|Structured Output 与校验重试
RAG|RAG 全链路
RAG|切片策略
RAG|混合检索与 RRF
RAG|Recall、MRR 与忠实度
RAG|答非所问怎么排查
Agent|Agent 和普通 LLM 调用的区别
Agent|Agent Loop 的停止条件
Agent|MCP 的 Host、Client、Server
Agent|LangGraph Checkpoint 与 interrupt
Agent|Supervisor 还是 Handoff
工程化|断点续跑与幂等键
工程化|公平调度与令牌桶
工程化|沙箱与间接提示注入
工程化|Trace 与评测回归
工程化|成本优化：缓存、小模型、熔断""".splitlines()
INTERVAL = {1: 1, 2: 2, 3: 4, 4: 8, 5: 16}  # 盒子 -> 隔几天再考
TODAY = 327

# 历史记录：用固定公式造一份（真实使用时从复习页导出）
box = {i: (i * 7) % 5 + 1 for i in range(1, 31)}
last = {i: TODAY - (i * 3) % 9 for i in range(1, 31)}

due = [i for i in box if last[i] + INTERVAL[box[i]] <= TODAY]
due.sort(key=lambda i: (box[i], i))  # 盒子低（不熟）的先考
print(f"题库 {len(BANK)} 道，今天到期 {len(due)} 道")
by_topic: dict[str, int] = {}
for i in due:
    topic = BANK[i - 1].split("|")[0]
    by_topic[topic] = by_topic.get(topic, 0) + 1
print("按方向：", " ".join(f"{t}{n}" for t, n in by_topic.items()))

today = due[:8]  # 一次最多 8 道，20 分钟内答完
wrong = {10, 23}  # 假设今天这 2 道卡壳
print("今天的 8 道：")
for i in today:
    topic, q = BANK[i - 1].split("|")
    ok = i not in wrong
    new_box = min(box[i] + 1, 5) if ok else 1
    print(f"  #{i:02d} [{topic}] {q}  盒{box[i]}→盒{new_box} {'✅' if ok else '❌'}")
    box[i], last[i] = new_box, TODAY

print("盒子分布：", {b: sum(1 for v in box.values() if v == b) for b in range(1, 6)})
print("明天到期：", sum(1 for i in box if last[i] + INTERVAL[box[i]] <= TODAY + 1), "道")
