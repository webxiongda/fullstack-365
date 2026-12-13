# 项目讲述再打磨：检查 1 / 3 / 10 分钟三版讲稿的时长、结构和必备要素
CHARS_PER_MIN = 240  # 普通人正常语速约每分钟 220～260 字，取 240
TOLERANCE = 0.15  # 时长允许 ±15%

# 每版讲稿 = [(段落, 字数, 这段覆盖的要素)]，字数用编辑器统计后填进来
VERSIONS: dict[str, tuple[int, list[tuple[str, int, set[str]]]]] = {
    "1 分钟": (60, [
        ("结论", 70, {"是什么", "结果数字"}),
        ("我做了什么", 120, {"我的职责", "关键设计"}),
        ("钩子", 50, {"留追问点"}),
    ]),
    "3 分钟": (180, [
        ("结论", 70, {"是什么", "结果数字"}),
        ("背景和目标", 110, {"业务问题"}),
        ("架构一句话", 90, {"架构"}),
        ("两个难点", 300, {"关键设计", "取舍"}),
        ("结果", 90, {"结果数字"}),
        ("钩子", 40, {"留追问点"}),
    ]),
    "10 分钟": (600, [
        ("背景和目标", 260, {"业务问题"}),  # 故意没有把结论放在最前面
        ("架构", 400, {"架构", "我的职责"}),
        ("难点 1：断点续跑", 420, {"关键设计", "取舍"}),
        ("难点 2：工具安全", 380, {"关键设计"}),
        ("评测和数据", 300, {"结果数字"}),
        ("踩过的坑", 240, {"失败与改进"}),
        ("下一步", 120, {"规划"}),
    ]),
}
REQUIRED = {
    "1 分钟": {"是什么", "我的职责", "结果数字", "留追问点"},
    "3 分钟": {"是什么", "业务问题", "架构", "关键设计", "取舍", "结果数字"},
    "10 分钟": {"是什么", "业务问题", "架构", "我的职责", "关键设计", "取舍", "结果数字", "失败与改进"},
}

def check(name: str, target: int, sections: list[tuple[str, int, set[str]]]) -> list[str]:
    chars = sum(c for _, c, _ in sections)
    seconds = round(chars / CHARS_PER_MIN * 60)
    problems: list[str] = []
    low, high = target * (1 - TOLERANCE), target * (1 + TOLERANCE)
    if not low <= seconds <= high:
        problems.append(f"时长 {seconds}s 超出 {low:.0f}～{high:.0f}s")
    if sections[0][0] != "结论":
        problems.append("第一段不是结论，面试官前 20 秒抓不到重点")
    covered = set().union(*(tags for _, _, tags in sections))
    missing = sorted(REQUIRED[name] - covered)
    if missing:
        problems.append("缺要素: " + "、".join(missing))
    print(f"{name}: {chars} 字 ≈ {seconds} 秒（目标 {target} 秒）", "✅" if not problems else "❌")
    for p in problems:
        print("   -", p)
    return problems

failed = [n for n, (t, s) in VERSIONS.items() if check(n, t, s)]
print("需要再改:", failed or "无")
