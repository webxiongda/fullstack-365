# Agent 三大失败模式：幻觉工具、参数错误、死循环。错误回传给模型自我修正，死循环直接停
import inspect
import json

def get_weather(city: str) -> str:
    return f"{city}：小雨 12 度"
def search_news(q: str) -> str:
    return "暂无相关新闻"
TOOLS = {"get_weather": get_weather, "search_news": search_news}

SCRIPT = [  # FakeLLM 每轮返回的 (工具名, 原始 arguments 字符串)，模拟真实模型会犯的错
    ("get_wether", '{"city": "武汉"}'),     # 幻觉工具：名字拼错
    ("get_weather", '{"city": 武汉}'),      # JSON 不合法：字符串没加引号
    ("get_weather", '{"town": "武汉"}'),    # 参数名编错
    ("get_weather", '{"city": "武汉"}'),    # 根据错误信息改对了
    ("search_news", '{"q": "武汉 天气"}'),
    ("search_news", '{"q": "武汉 天气"}'),
    ("search_news", '{"q": "武汉 天气"}'),  # 第 3 次一模一样的调用 → 判定死循环
    ("search_news", '{"q": "不会执行到这里"}'),
]

def execute(name: str, raw_args: str) -> tuple[bool, str]:
    """执行一次工具调用；任何错误都转成给模型看的文字，而不是让整个 Agent 崩掉"""
    if name not in TOOLS:
        return False, f"错误：不存在工具 {name}，可用工具：{sorted(TOOLS)}"
    try:
        args = json.loads(raw_args)
    except json.JSONDecodeError as e:
        return False, f"错误：arguments 不是合法 JSON（{e.msg}，第 {e.pos} 个字符），请重新生成"
    sig = inspect.signature(TOOLS[name])
    try:
        sig.bind(**args)  # 先对签名做绑定检查，参数不对不执行
    except TypeError as e:
        return False, f"错误：参数不匹配（{e}），{name} 的参数是 {list(sig.parameters)}"
    return True, TOOLS[name](**args)

def canonical(name: str, raw: str) -> str:
    try:  # 参数顺序不同但内容相同，也算同一个调用
        return name + json.dumps(json.loads(raw), sort_keys=True, ensure_ascii=False)
    except json.JSONDecodeError:
        return name + raw

def run(max_steps: int = 10, loop_limit: int = 3, max_errors: int = 4) -> str:
    history: list[str] = []  # 规范化后的调用签名，用于死循环检测
    errors = 0
    for step, (name, raw) in enumerate(SCRIPT[:max_steps], start=1):
        history.append(canonical(name, raw))
        if len(history) >= loop_limit and len(set(history[-loop_limit:])) == 1:
            return f"停止：死循环（{name} 相同参数连续调用 {loop_limit} 次），第 {step} 步"
        ok, out = execute(name, raw)
        errors = 0 if ok else errors + 1  # 连续错误计数，成功一次就清零
        print(f"第 {step} 步 {'✓' if ok else '✗'} {name} -> {out}")
        if errors >= max_errors:
            return f"停止：连续 {max_errors} 次工具错误"
    return "停止：步数上限"

print(run())
print("--- 把连续错误上限调成 2 ---")
print(run(max_errors=2))
