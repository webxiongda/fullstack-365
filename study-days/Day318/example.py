# 场景题：RAG 答非所问。用 4 个线上反馈的问题复现，逐个判断是"检索没找对"还是"生成没用对"，再修复
CHUNKS = [  # (块 id, 租户, 文档版本, 父文档, 文本)
    ("c1", "t1", 1, "年假", "年假未休完可以结转到次年，最多 10 天。"),
    ("c2", "t1", 2, "年假", "自 2026 年起年假不再结转，未休部分按日工资折算。"),
    ("c3", "t1", 2, "报销", "报销需要提供发票，发票抬头请填写"),
    ("c4", "t1", 2, "报销", "公司全称：武汉白熊数字科技有限公司，税号见财务群公告。"),
    ("c5", "t2", 1, "年假", "年假可以结转，没有上限。"),  # 另一个租户的制度
]
LATEST = {"年假": 2, "报销": 2}  # 每份文档当前生效的版本


def sim(q: str, text: str) -> float:
    """假 Embedding：字符二元组的 Jaccard 相似度，输出确定"""
    a = {q[i:i + 2] for i in range(len(q) - 1)}
    b = {text[i:i + 2] for i in range(len(text) - 1)}
    return len(a & b) / len(a | b)


def retrieve(q: str, tenant: str, fixed: bool) -> list[tuple]:
    pool = CHUNKS
    if fixed:  # 修复 1：租户和版本是硬过滤，在算相似度之前就过滤
        pool = [c for c in CHUNKS if c[1] == tenant and c[2] == LATEST[c[3]]]
    ranked = sorted(pool, key=lambda c: (-sim(q, c[4]), c[0]))
    top = ranked[0]
    if fixed and sim(q, top[4]) < 0.05:  # 修复 3：最高分都很低，说明知识库里没有，拒答
        return []
    if fixed:  # 修复 2：命中的块把同一父文档的相邻块一起带上（父子块 / 扩窗）
        return [c for c in pool if c[3] == top[3]]
    return [top]


def answer(ctx: list[tuple]) -> str:
    """假模型：只会照抄上下文；没有上下文时按 Prompt 要求说不知道"""
    return "".join(c[4] for c in ctx) if ctx else "知识库里没有找到相关规定，请联系 HR。"


TESTS = [  # (问题, 期望答案里必须出现的关键词)
    ("今年没休完的年假能结转吗", "不再结转"),
    ("报销发票抬头写什么", "白熊数字科技"),
    ("年假结转有上限吗", "不再结转"),
    ("公司有健身补贴吗", "没有找到"),
]
for fixed in (False, True):
    print("== 修复后 ==" if fixed else "== 修复前 ==")
    ok = 0
    for q, must in TESTS:
        ctx = retrieve(q, "t1", fixed)
        ans = answer(ctx)
        ids = [c[0] for c in ctx]
        good = must in ans
        ok += good
        print(f"{'✓' if good else '✗'} {q} → 召回 {ids} → {ans[:24]}")
    print(f"通过 {ok}/{len(TESTS)}")
