# STAR 讲稿体检：每段多长、讲多久、行动占比够不够、结果有没有数字、是"我"还是"我们"
import re

SPEED = 4  # 面试口语约每秒 4 个字（240 字/分钟）

story = {
    "S": "YokeAgent 是我做的企业级多 Agent 执行平台。最早的版本是一个模型调用接口，长任务跑到一半进程挂了就全部重来，工具也可能被重复执行。",
    "T": "我的目标是让任务可以暂停、可以恢复、有副作用的工具不重复执行，并且每一步都能回放排查。",
    "A": "我先手写了 Agent Loop，加上步数、token、超时三道闸和死循环检测；然后用 LangGraph 重写，"
         "把 Checkpoint 存进 PostgreSQL，危险工具前用 interrupt 等人工审批；工具调用带幂等键，"
         "键是 run_id 加 tool_call_id，恢复时先查结果表；最后给每次 Run 接了 Trace，在 CI 里跑 30 个任务的评测集。",
    "R": "现在执行中杀掉进程，重启后从最后一个 Checkpoint 继续，已执行的工具不会重复；评测成功率下降超过 5% 时 CI 直接拦住。",
}

def check(story: dict[str, str]) -> None:
    lengths = {k: len(re.sub(r"\s", "", v)) for k, v in story.items()}
    total = sum(lengths.values())
    for k, n in lengths.items():
        print(f"{k}: {n:>3} 字 ≈ {n / SPEED:>4.0f} 秒  占比 {n / total:.0%}")
    print(f"合计 {total} 字 ≈ {total / SPEED:.0f} 秒")
    tips = []
    if lengths["A"] / total < 0.5:
        tips.append("行动 A 少于一半：多讲你做的决策和取舍")
    if lengths["S"] + lengths["T"] > lengths["A"]:
        tips.append("背景铺垫比行动还长")
    numbers = re.findall(r"\d+", story["R"])
    if not numbers:
        tips.append("结果 R 没有数字")
    text = "".join(story.values())
    we, me = text.count("我们"), text.count("我") - text.count("我们")
    if we > me:
        tips.append("“我们”比“我”多：面试官分不清你做了什么")
    print(f"结果里的数字: {numbers}；“我” {me} 次，“我们” {we} 次")
    print("建议:", tips if tips else "结构合格，可以开始计时练习")

check(story)
