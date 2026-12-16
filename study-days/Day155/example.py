# 会话存储 + 按 token 预算裁剪：SQLite 演示，PostgreSQL 表结构一样
import re
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE conversations (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL, title TEXT);
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,            -- 自增 id 就是消息顺序，不靠时间戳排序
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  role TEXT NOT NULL CHECK (role IN ('system', 'user', 'assistant', 'tool')),
  content TEXT NOT NULL, tokens INT NOT NULL);
CREATE INDEX idx_msg_conv ON messages (conversation_id, id);
""")


def count_tokens(text: str) -> int:
    # 粗估：中文 1 字 ≈ 1 token，英文 / 数字约 4 个字符 1 token；生产环境换成模型对应的 tokenizer
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    other = len(re.sub(r"[\u4e00-\u9fff\s]", "", text))
    return cjk + (other + 3) // 4


def add(conv: str, role: str, content: str) -> None:
    db.execute("INSERT INTO messages (conversation_id, role, content, tokens) VALUES (?, ?, ?, ?)",
               (conv, role, content, count_tokens(content)))


def load(conv: str) -> list[dict]:
    rows = db.execute("SELECT role, content, tokens FROM messages WHERE conversation_id = ? ORDER BY id", (conv,))
    return [{"role": r, "content": c, "tokens": t} for r, c, t in rows]


def trim(msgs: list[dict], budget: int) -> list[dict]:
    system, rest = msgs[0], msgs[1:]
    turns: list[list[dict]] = []  # 按"轮"分组：一条 user + 它后面的 assistant / tool，整轮保留或整轮丢弃
    for m in rest:
        if m["role"] == "user" or not turns:
            turns.append([])
        turns[-1].append(m)
    kept, used = [], system["tokens"]
    for turn in reversed(turns):  # 从最新的一轮往回装
        cost = sum(m["tokens"] for m in turn)
        if kept and used + cost > budget:  # 最新一轮哪怕超预算也必须保留
            break
        kept.insert(0, turn)
        used += cost
    print(f"  预算 {budget}：保留 {len(kept)}/{len(turns)} 轮，共 {used} tokens")
    return [system] + [m for t in kept for m in t]


db.execute("INSERT INTO conversations VALUES ('c1', 't_acme', 'u_1', '请假制度')")
add("c1", "system", "你是 YokeAgent 的企业知识助手，只根据资料回答。")
add("c1", "user", "年假有几天？")
add("c1", "assistant", "入职满一年有 5 天年假，满十年 10 天。")
add("c1", "user", "病假怎么请？")
add("c1", "assistant", "调用工具查询制度。")
add("c1", "tool", "病假需在 OA 提交并附医院证明，3 天以内主管审批。")
add("c1", "assistant", "病假在 OA 提交，附医院证明，3 天内主管审批即可。")
add("c1", "user", "那婚假呢？")
db.commit()

msgs = load("c1")
print("库里消息数:", len(msgs), "总 tokens:", sum(m["tokens"] for m in msgs))
print("英文估算:", count_tokens("hello world"), "中文估算:", count_tokens("你好世界"))
for budget in (200, 80, 30):
    result = trim(msgs, budget)
    print("  发给模型:", [m["role"] for m in result])
