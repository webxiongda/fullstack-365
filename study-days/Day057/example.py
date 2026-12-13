# 手写迷你 BPE + 上下文窗口裁剪：看懂"Token 不是字也不是词"
from collections import Counter


def merge(syms: list[str], pair: tuple[str, str]) -> list[str]:
    # 把相邻的 pair 合成一个新符号
    out, i = [], 0
    while i < len(syms):
        if i + 1 < len(syms) and (syms[i], syms[i + 1]) == pair:
            out.append(syms[i] + syms[i + 1])
            i += 2
        else:
            out.append(syms[i])
            i += 1
    return out


def train_bpe(corpus: list[str], num_merges: int) -> list[tuple[str, str]]:
    freq = Counter(corpus)
    split = {w: list(w) for w in freq}  # 一开始每个字符是一个 token
    merges: list[tuple[str, str]] = []
    for _ in range(num_merges):
        pairs: Counter[tuple[str, str]] = Counter()
        for w, n in freq.items():
            for a, b in zip(split[w], split[w][1:]):
                pairs[(a, b)] += n
        if not pairs:
            break
        best = max(pairs, key=lambda p: (pairs[p], p))  # 出现最多的相邻对，平局按字典序
        merges.append(best)
        split = {w: merge(s, best) for w, s in split.items()}
    return merges


def encode(word: str, merges: list[tuple[str, str]]) -> list[str]:
    syms = list(word)
    for p in merges:  # 按训练时的顺序依次合并
        syms = merge(syms, p)
    return syms


corpus = ["low"] * 5 + ["lower"] * 2 + ["newest"] * 6 + ["widest"] * 3
merges = train_bpe(corpus, num_merges=6)
print("学到的合并规则:", ["".join(p) for p in merges])
for w in ["newest", "lowest", "slow", "zoo"]:
    toks = encode(w, merges)
    print(f"{w:<7} -> {toks}  共 {len(toks)} 个 token")

# 真实模型是"字节级" BPE：没见过的字符先拆成 UTF-8 字节，所以中文常常更费 token
for s in ["agent", "智能体"]:
    print(f"{s}: {len(s)} 个字符, {len(s.encode())} 个 UTF-8 字节")

# 上下文窗口 = 输入 + 输出共用一个上限；超了就从最旧的历史开始丢，system 永远保留
WINDOW, RESERVED_OUTPUT = 40, 10


def count(text: str) -> int:
    return len(text.encode()) // 3 + 1  # 粗略估算：约 3 个字节 1 个 token


def fit(messages: list[dict]) -> list[dict]:
    system, history = messages[0], messages[1:]
    budget = WINDOW - RESERVED_OUTPUT - count(system["content"])
    kept: list[dict] = []
    for m in reversed(history):  # 从最新的往回装
        if count(m["content"]) > budget:
            break
        budget -= count(m["content"])
        kept.insert(0, m)
    return [system, *kept]


msgs = [{"role": "system", "content": "你是 YokeAgent 助手"},
        {"role": "user", "content": "帮我写一份周报，内容包括本周完成的三件事"},
        {"role": "assistant", "content": "好的，请告诉我是哪三件事"},
        {"role": "user", "content": "接入 Redis、JWT、限流"}]
print("裁剪前", len(msgs), "条，估算", sum(count(m["content"]) for m in msgs), "token")
kept = fit(msgs)
print("裁剪后", len(kept), "条:", [m["content"][:6] for m in kept])
