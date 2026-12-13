# 面试高频点一次演示：Agent Loop、并行工具调用、错误回填给模型、步数上限、token 预算
import json

TEMPS = {"武汉": 12, "北京": -3}
TOOLS = {"weather": lambda city: f"{city} {TEMPS[city]}℃", "calc": lambda expr: str(sum(map(int, expr.split("+"))))}


def call(cid: str, name: str, args: str) -> dict:
    return {"id": cid, "name": name, "arguments": args}


SCRIPTS = {
    "正常": [
        [call("c1", "weather", '{"city": "武汉"}'), call("c2", "weather", '{"city": "北京"}')],  # 一轮并行两个调用
        [call("c3", "search", '{"q": "x"}')],          # 幻觉出不存在的工具
        [call("c4", "calc", '{"expr": "12+3"')],       # JSON 少了右括号
        [call("c5", "calc", '{"expr": "12+3"}')],      # 看到错误后自己改对
        "武汉 12℃，北京 -3℃，武汉高 15℃",
    ],
    "死循环": [[call(f"d{i}", "weather", '{"city": "武汉"}')] for i in range(20)],
}


def fake_llm(script: list, turn: int):
    return script[turn]


def run_tool(tc: dict) -> str:
    if tc["name"] not in TOOLS:  # 不抛异常让循环崩掉，而是把错误当观察结果还给模型
        return f"错误：没有工具 {tc['name']}，可用的是 {sorted(TOOLS)}"
    try:
        args = json.loads(tc["arguments"])
    except json.JSONDecodeError as e:
        return f"错误：参数不是合法 JSON（{e.msg}），请重新生成"
    return TOOLS[tc["name"]](*args.values())


def agent(name: str, max_steps: int = 6, token_budget: int = 2000) -> None:
    messages: list[dict] = [{"role": "user", "content": "武汉和北京天气差多少"}]
    used = 0
    for step in range(max_steps):
        reply = fake_llm(SCRIPTS[name], step)
        used += 100 + 20 * len(messages)  # 粗略模拟：每轮都要把全部历史再发一次
        if isinstance(reply, str):
            print(f"[{name}] 第 {step + 1} 轮结束：{reply}（约 {used} token）")
            return
        if used > token_budget:
            print(f"[{name}] 第 {step + 1} 轮超出 token 预算 {token_budget}，停止")
            return
        messages.append({"role": "assistant", "tool_calls": reply})
        for tc in reply:  # 同一轮的多个调用互不依赖，真实实现用 asyncio.gather 并行
            out = run_tool(tc)
            messages.append({"role": "tool", "tool_call_id": tc["id"], "content": out})
            print(f"[{name}] 第 {step + 1} 轮 {tc['name']} -> {out}")
    print(f"[{name}] 达到步数上限 {max_steps}，停止并返回部分结果")


agent("正常")
agent("死循环", max_steps=3)
agent("死循环", max_steps=10, token_budget=500)
