# 表达短板诊断：把模拟面试录音转成文字，检查结论先行、数字证据、口头禅和时长（转写稿为示例）
import re

FILLERS = ("然后", "就是", "那个", "其实", "嗯")
CONCLUSION = ("结论", "核心是", "一句话", "我的做法是", "分三点")  # 开头出现这些词算结论先行
SPEED = 220  # 正常语速约每分钟 220 字

ANSWERS = {
    "改前": "嗯就是我们那个项目其实一开始是用的同步调用然后后来发现就是会超时，"
            "然后我们就那个改成了队列，然后其实效果还可以，就是用户反馈好一些了。",
    "改后": "一句话：我把同步调用改成了队列加 Worker，超时率从 12% 降到 0.5%。"
            "原因是模型调用 P95 有 40 秒，HTTP 网关 30 秒就断开。"
            "取舍是多了一个 Redis 依赖，所以加了任务状态表兜底，Redis 挂了能从数据库恢复。",
}

def check(text: str) -> dict[str, object]:
    chars = len(re.sub(r"[，。：、\s]", "", text))
    first = re.split(r"[。：]", text)[0]
    return {
        "结论先行": any(w in first for w in CONCLUSION),
        "数字证据": len(re.findall(r"\d+(?:\.\d+)?%?", text)),
        "口头禅": {w: text.count(w) for w in FILLERS if text.count(w)},
        "秒数": round(chars / SPEED * 60),
        "讲了取舍": "取舍" in text or "代价" in text,
    }

for name, text in ANSWERS.items():
    r = check(text)
    filler_total = sum(r["口头禅"].values())
    verdict = "过关" if r["结论先行"] and r["数字证据"] >= 2 and filler_total <= 1 and r["讲了取舍"] else "要重练"
    print(f"== {name}：{verdict}")
    print(f"结论先行 {'✅' if r['结论先行'] else '❌'}  数字证据 {r['数字证据']} 个  约 {r['秒数']} 秒")
    print(f"口头禅 {filler_total} 次 {r['口头禅']}  讲了取舍 {'✅' if r['讲了取舍'] else '❌'}")
