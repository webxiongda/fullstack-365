# 行为面 STAR 体检：四段是否齐全、A 段占比是否过半、R 段有没有数字、有没有反思
import re

STORIES = {
    "最有挑战的一件事": {
        "S": "去年负责的中后台接入 AI 助手，上线后用户反馈回答慢、偶尔白屏。",
        "T": "我要在两周内降低首字时间，并且异常时不白屏。",
        "A": "我先按 Trace 把时延拆成网关、检索、模型三段，发现检索串行占了一半；"
             "把两路检索改成并行，模型调用改成流式，首字前先推一个状态事件；"
             "前端把流式渲染改成按帧合并更新，并给超时、断流、空结果都做了兜底和重试入口，再补了一个模拟断流的 E2E 用例。",
        "R": "首字时间 P95 从 4.2 秒降到 1.6 秒，白屏投诉从每周 9 次降到 0 次。"
             "复盘下来，如果一开始就有 Trace，定位能少花 3 天，所以后面的项目我都先接 Trace。",
    },
    "和同事意见不合": {
        "S": "我们组在讨论要不要上多 Agent。",
        "A": "我觉得没必要，就说服了大家。",
        "R": "最后效果挺好的。",
    },
}


def check(story: dict[str, str]) -> list[str]:
    issues = [f"缺少 {k} 段" for k in "STAR" if k not in story]
    lens = {k: len(re.sub(r"\s", "", v)) for k, v in story.items()}
    total = sum(lens.values())
    a_ratio = lens.get("A", 0) / total
    if a_ratio < 0.45:
        issues.append(f"A 段只占 {a_ratio:.0%}，行动讲得太少")
    r = story.get("R", "")
    if not re.search(r"\d", r):
        issues.append("R 段没有数字")
    if not any(w in r for w in ("复盘", "如果", "下次", "后来")):
        issues.append("R 段没有反思或改进")
    if story.get("A", "").count("我们") > story.get("A", "").count("我") / 2:
        issues.append("A 段主语是我们")
    secs = round(total / 4)                    # 每秒约 4 个字
    print(f"  约 {secs} 秒，A 段占比 {a_ratio:.0%}")
    return issues


for title, story in STORIES.items():
    print(f"【{title}】")
    problems = check(story)
    print("  ✅ 可以直接用" if not problems else "  ❌ " + "；".join(problems))
