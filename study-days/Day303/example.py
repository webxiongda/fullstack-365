# YokeAgent 连环问模拟：面试官顺着你答案里的"钩子"往下问；同时检查每个答案有没有数据和取舍
import re

TREE = {  # 问题: [(答案里出现的关键词, 下一个问题)]，按顺序匹配第一个
    "介绍一下 YokeAgent": [("断点续跑", "崩溃后怎么恢复？"), ("调度", "多租户怎么公平调度？")],
    "崩溃后怎么恢复？": [("幂等", "副作用做完、检查点没写就崩了怎么办？"), ("租约", "老 Worker 卡住又醒了怎么办？")],
    "副作用做完、检查点没写就崩了怎么办？": [("对方不支持", "查询也查不到怎么办？")],
    "查询也查不到怎么办？": [],
    "老 Worker 卡住又醒了怎么办？": [],
    "多租户怎么公平调度？": [("令牌桶", "多实例怎么共享限额？")],
    "多实例怎么共享限额？": [],
}
DATA = re.compile(r"\d+(?:\.\d+)?\s*(?:%|秒|次|个|步|ms)|P95")      # 数字 + 单位才算"有数据"
TRADEOFF_WORDS = ("代价", "取舍", "缺点", "没选", "而不是")


def interview(answers: dict[str, str], max_depth: int = 5) -> None:
    q, depth, score = "介绍一下 YokeAgent", 0, 0
    while q and depth < max_depth:
        depth += 1
        a = answers.get(q, "")
        has_data = bool(DATA.search(a))
        has_trade = any(w in a for w in TRADEOFF_WORDS)
        score += bool(a) + has_data + has_trade
        flags = ("数据✅" if has_data else "数据❌") + " " + ("取舍✅" if has_trade else "取舍❌")
        print(f"  第 {depth} 问：{q}\n    {flags}" + ("" if a else "  ← 没准备，卡住了"))
        if not a:
            break
        q = next((nxt for kw, nxt in TREE[q] if kw in a), None)   # 顺着第一个被提到的钩子追问
    print(f"  追问深度 {depth}，得分 {score}/{depth * 3}")


GOOD = {
    "介绍一下 YokeAgent": "多 Agent 执行平台，我重点做了断点续跑和工具幂等，执行中 kill 进程能从检查点继续，已执行的 14 步不重跑",
    "崩溃后怎么恢复？": "每步写检查点，副作用工具带幂等键 run_id:step_id；故障注入 20 个场景重复副作用 0 次。"
                     "代价是每步多一次写库，而不是整个任务结束才落库",
    "副作用做完、检查点没写就崩了怎么办？": "重做不可避免，靠幂等键让重做无害；对方不支持幂等时先记意图再执行，"
                                      "恢复时先查对方状态，取舍是多一次查询",
    "查询也查不到怎么办？": "标记需要人工确认，付款这类高风险操作不自动重做，宁可慢也不重复，代价是 1 次人工介入",
}
WEAK = {
    "介绍一下 YokeAgent": "多 Agent 平台，有调度、有 Trace、有评测，功能挺全的",
    "多租户怎么公平调度？": "按租户轮转，再加一个令牌桶",
}
print("准备充分的回答：")
interview(GOOD)
print("功能清单式回答：")
interview(WEAK)
