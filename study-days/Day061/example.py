# SSE 增量解析：网络分包会切断一行、甚至切断一个汉字，必须用缓冲区按"空行"切事件
import codecs
import json

# 上游按 OpenAI 格式推送的 SSE 原文（每个事件以空行结束，: 开头是注释 / 心跳）
deltas = ["你好", "，我是", " YokeAgent", "。"]
raw = ": ping\n\n"
for d in deltas:
    raw += "data: " + json.dumps({"choices": [{"delta": {"content": d}}]}, ensure_ascii=False) + "\n\n"
raw += "data: [DONE]\n\n"
data = raw.encode()
chunks = [data[i:i + 7] for i in range(0, len(data), 7)]  # 模拟网络每次只到 7 个字节
print("总字节", len(data), "分成", len(chunks), "个包")

# 错误写法：每个包单独 decode，汉字的 3 个字节被切开就会报错
try:
    for c in chunks:
        c.decode()
except UnicodeDecodeError as e:
    print("逐包 decode 失败:", e.reason)


class SSEParser:
    def __init__(self) -> None:
        self.decoder = codecs.getincrementaldecoder("utf-8")()  # 不完整的字节先留着，等下个包
        self.buf = ""

    def feed(self, chunk: bytes) -> list[str]:
        self.buf += self.decoder.decode(chunk)
        self.buf = self.buf.replace("\r\n", "\n")
        events = []
        while "\n\n" in self.buf:  # 空行 = 一个事件结束
            block, self.buf = self.buf.split("\n\n", 1)
            lines = [ln[5:].lstrip(" ") for ln in block.split("\n") if ln.startswith("data:")]
            if lines:  # 只有注释的块（心跳）没有 data，跳过
                events.append("\n".join(lines))  # 多行 data 用换行拼起来
        return events


parser, text, n_events = SSEParser(), "", 0
for c in chunks:
    for ev in parser.feed(c):
        n_events += 1
        if ev == "[DONE]":
            print("收到 [DONE]，结束")
            break
        piece = json.loads(ev)["choices"][0]["delta"].get("content", "")
        text += piece
        print(f"事件 {n_events}: {piece!r} -> 当前屏幕: {text}")
print("最终文本:", text)
print("缓冲区剩余:", repr(parser.buf))
