# ReAct（文本版）：模型输出 Thought / Action / Action Input，程序解析后执行工具，把 Observation 拼回去
import json
import re

PROMPT = """回答问题，可用工具：search(query)、calc(expr)。
严格按格式输出：
Thought: 你的思考
Action: 工具名
Action Input: JSON 参数
（程序会把工具结果以 Observation: 追加给你）
得到答案后输出：
Thought: ...
Final Answer: 最终答案"""

SCRIPT = [  # FakeLLM 每一轮的原始文本输出
    'Thought: 需要先知道 YokeAgent 有几个付费租户\nAction: search\nAction Input: {"query": "付费租户数"}',
    'Thought: 有 12 个租户，每个月费 2999 元，算一下月收入\nAction: calc\nAction Input: {"expr": "12 * 2999"}\nObservation: 30000',
    "Thought: 已经算出来了\nFinal Answer: 月收入 35988 元",
]

def fake_llm(prompt: str, turn: int, stop: list[str]) -> str:
    text = SCRIPT[turn]
    for s in stop:  # 模拟 API 的 stop 参数：遇到 "Observation:" 就截断，防止模型自己编工具结果
        text = text.split(s)[0]
    return text.rstrip()

TOOLS = {
    "search": lambda query: "付费租户 12 个，月费 2999 元/租户",
    "calc": lambda expr: str(eval(expr, {"__builtins__": {}})),  # 演示用，生产环境禁止 eval
}
ACTION_RE = re.compile(r"Action:\s*(\w+)\s*\nAction Input:\s*(\{.*\})", re.S)

def react(question: str, max_turns: int = 5) -> str:
    scratchpad = ""  # 每一轮的 Thought / Action / Observation 都累积在这里
    for turn in range(max_turns):
        out = fake_llm(f"{PROMPT}\nQuestion: {question}\n{scratchpad}", turn, stop=["\nObservation:"])
        print(f"--- 第 {turn + 1} 轮模型输出 ---\n{out}")
        if "Final Answer:" in out:
            return out.split("Final Answer:")[1].strip()
        m = ACTION_RE.search(out)
        if not m:  # 格式不对也要回传给模型，而不是直接崩
            obs = "格式错误：缺少 Action / Action Input"
        else:
            obs = TOOLS[m.group(1)](**json.loads(m.group(2)))
        print(f"Observation: {obs}")
        scratchpad += f"{out}\nObservation: {obs}\n"
    return "超过最大轮数"

print("答案:", react("YokeAgent 现在一个月收入多少？"))
