# Day 127 · OpenAI 兼容协议与多厂商适配

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-26（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 OpenAI 兼容协议是什么，并用适配器把一家"不兼容"的厂商接成统一的 Chat Completions 格式

**为什么值得学**：模型网关的第一件事就是"多家模型一个接口"；YokeAgent 的 Agent Runtime 只认统一格式，换模型、加厂商都不改业务代码，面试也常问"你们怎么接多家模型"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 什么是 OpenAI 兼容协议？切换厂商要改什么？
2. 不兼容的厂商怎么接进网关？
3. "兼容"厂商之间还有哪些常见差异？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| OpenAI 兼容协议 | 请求和响应长得跟 OpenAI 的 `/v1/chat/completions` 一样，换 base_url 和 api_key 就能用同一个 SDK 调 |
| base_url | SDK 发请求的根地址，比如 `https://api.deepseek.com`，指向谁就调谁 |
| 适配器 Adapter | 一层翻译：把统一格式翻成某家厂商的格式，再把它的响应翻回来 |
| finish_reason | 模型为什么停：stop 正常结束、length 被 max_tokens 截断、tool_calls 要调工具 |
| usage | 这次用了多少 token：prompt_tokens 输入、completion_tokens 输出，计费和配额都靠它 |
| 规范模型名 | 网关内部用"厂商/模型"的名字（如 deepseek/chat），业务方不用关心实际调到哪家 |

**结论**：选一种格式当网关的"内部标准"（几乎都选 OpenAI Chat Completions），兼容的厂商直接透传，不兼容的写适配器。业务代码只认这一种格式，换模型只改配置。

**1. 为什么 OpenAI 格式成了事实标准**

DeepSeek、通义千问（DashScope 的 compatible-mode）、Kimi、智谱，以及本地部署的 vLLM、Ollama，都提供了 `/v1/chat/completions` 兼容接口。对调用方来说，切换厂商只改三样：`base_url`、`api_key`、`model`。这跟前端把 axios 的 `baseURL` 从测试环境换到生产环境差不多。

```
# 以 openai==3.66.0 为准（3.x 底层用的是 httpx2）
from openai import OpenAI, DefaultHttpxClient
client = OpenAI(api_key=os.environ["DEEPSEEK_API_KEY"], base_url="https://api.deepseek.com",
                http_client=DefaultHttpxClient(trust_env=False))  # 本机开了系统代理时，可以不读代理环境变量
resp = client.chat.completions.create(model="deepseek-chat", messages=[{"role": "user", "content": "你好"}])
print(resp.choices[0].message.content, resp.usage.total_tokens)
```

**2. "兼容"不等于"完全一样"**：同样叫兼容，细节差异很多，网关必须收住这些差异。

| 差异点 | OpenAI 格式 | Anthropic Messages 这类格式 |
| --- | --- | --- |
| 系统提示 | messages 里一条 role=system | 顶层单独的 `system` 字段 |
| max_tokens | 可选 | 必填 |
| 返回内容 | choices[0].message.content 字符串 | content 是 block 数组（text / tool_use） |
| 结束原因 | stop / length / tool_calls | end_turn / max_tokens / tool_use |
| 用量字段 | prompt_tokens / completion_tokens | input_tokens / output_tokens |
| 流式事件 | 每个 chunk 是 choices[0].delta | message_start、content_block_delta 等多种事件 |

就算是"兼容"的厂商，也常有小差异：有的不支持 `response_format` 或并行工具调用；推理模型会多一个 `reasoning_content` 字段；temperature 的取值范围不同；错误码和错误体格式不同。这些都要在适配层处理或者显式报错，不能让业务方踩。

**3. 适配器怎么设计**

- **统一内部格式**：请求用 OpenAI 的 messages / tools / max_tokens，响应统一成 `{content, finish_reason, usage, tool_calls}`。
- **Provider 接口**：每家厂商实现 4 个函数：`to_request`（翻请求）、`from_response`（翻响应）、`from_stream_chunk`（翻流式块）、`map_error`（翻错误）。今天代码里的 `PROVIDERS` 表就是最小版本。
- **注册表**：按规范模型名的前缀找 Provider（`vendor-b/chat-large` → B 厂商适配器），发给上游前去掉前缀。新增厂商 = 新增一个适配器 + 一行注册，不改调用方。前端类比：axios 的 adapter、或者一个支付组件同时接微信和支付宝 SDK。

**4. 错误也要统一**：把各家的错误翻成几个内部类型：`rate_limited`（429）、`timeout`、`upstream_error`（5xx）、`invalid_request`（4xx 参数错）、`content_filter`（内容审核拦截）。明天的重试和后天的 Fallback 只看这几个类型做决定，不用懂每家的错误格式。

**5. 流式适配**：第 61 天学过 SSE。上游如果是 Anthropic 风格，要把 `content_block_delta` 里的文本翻成 OpenAI 的 `choices[0].delta.content` 再推给前端，最后一个事件里带上 usage。流式时 usage 常在最后一块才出现（OpenAI 要设 `stream_options={"include_usage": true}`），网关要等流结束再记账。

**6. 用开源网关还是自研**：LiteLLM、One API / New API 已经做好了上百家适配，原型阶段可以直接用。YokeAgent 选择自研一层薄网关，原因是要和自己的租户、配额、审计、Trace 打通；适配器本身可以参考 LiteLLM 的写法。

**在 YokeAgent 里**：Agent 配置里只写规范模型名（如 `deepseek/chat`），Runtime 调网关的统一接口；第 132 天的 M19 就是在这层上加重试、Fallback 和用量统计。

**面试这样答：**我们网关内部统一用 OpenAI Chat Completions 格式，兼容的厂商直接改 base_url 透传，不兼容的写适配器，每个适配器负责请求、响应、流式块和错误四种翻译，比如把 system 消息提到顶层、把 input_tokens 改名成 prompt_tokens、把 end_turn 映射成 stop。模型用"厂商/模型"的规范名注册，业务只认一个接口，新增厂商只加一个适配器。错误统一成限流、超时、上游错误、参数错误几类，后面的重试和切换只看这几类。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day71_adapters.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 127        # 打开这一天
node study-days/day.js 127 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with httpx==0.29.0 python day71_adapters.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class FakeVendors` |
| 9 | `def log_message()` |
| 10 | `def do_POST()` |
| 28 | `def to_vendor_b()` |
| 38 | `def from_vendor_b()` |
| 47 | `def from_openai()` |
| 59 | `def chat()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 模型网关的第一层：统一用 OpenAI Chat Completions 格式，对"非兼容厂商"写适配器
import json, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import httpx
```

#### 第 2 段 · 原文件第 7～22 行

```python
class FakeVendors(BaseHTTPRequestHandler):
    """本地假服务：/a 是 OpenAI 兼容厂商，/b 是 Anthropic 风格厂商（字段名都不一样）"""
    def log_message(self, *args): pass
    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        last = req["messages"][-1]["content"]
        if self.path == "/a/v1/chat/completions":
            out = {"choices": [{"message": {"role": "assistant", "content": f"A 答：{last}"}, "finish_reason": "stop"}],
                   "usage": {"prompt_tokens": 12, "completion_tokens": 5, "total_tokens": 17}}
        else:  # /b/v1/messages：system 单独一个字段、必须给 max_tokens、内容是 block 数组
            assert "max_tokens" in req and all(m["role"] != "system" for m in req["messages"])
            out = {"content": [{"type": "text", "text": f"B 答（system={req['system']}）：{last}"}],
                   "stop_reason": "max_tokens", "usage": {"input_tokens": 20, "output_tokens": 8}}
        data = json.dumps(out, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
```

#### 第 3 段 · 原文件第 23～25 行

```python
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
```

#### 第 4 段 · 原文件第 28～32 行

```python
def to_vendor_b(req: dict) -> dict:
    # 统一格式 → B 厂商格式：抽出 system，补默认 max_tokens
    system = "\n".join(m["content"] for m in req["messages"] if m["role"] == "system")
    msgs = [m for m in req["messages"] if m["role"] != "system"]
    return {"model": req["model"], "system": system, "messages": msgs, "max_tokens": req.get("max_tokens", 1024)}
```

#### 第 5 段 · 原文件第 35 行

```python
STOP_MAP = {"end_turn": "stop", "max_tokens": "length", "tool_use": "tool_calls"}
```

#### 第 6 段 · 原文件第 38～44 行

```python
def from_vendor_b(resp: dict) -> dict:
    # B 厂商响应 → 统一格式：拼文本、映射结束原因、改 usage 字段名
    text = "".join(b["text"] for b in resp["content"] if b["type"] == "text")
    u = resp["usage"]
    return {"content": text, "finish_reason": STOP_MAP[resp["stop_reason"]],
            "usage": {"prompt_tokens": u["input_tokens"], "completion_tokens": u["output_tokens"],
                      "total_tokens": u["input_tokens"] + u["output_tokens"]}}
```

#### 第 7 段 · 原文件第 47～49 行

```python
def from_openai(resp: dict) -> dict:
    c = resp["choices"][0]
    return {"content": c["message"]["content"], "finish_reason": c["finish_reason"], "usage": resp["usage"]}
```

#### 第 8 段 · 原文件第 52～56 行

```python
# 模型名 → (厂商前缀, 路径, 请求转换, 响应转换)
PROVIDERS = {
    "vendor-a/chat-small": ("/a", "/v1/chat/completions", lambda r: r, from_openai),
    "vendor-b/chat-large": ("/b", "/v1/messages", to_vendor_b, from_vendor_b),
}
```

#### 第 9 段 · 原文件第 59～64 行

```python
def chat(client: httpx.Client, req: dict) -> dict:
    prefix, path, to_req, from_resp = PROVIDERS[req["model"]]
    upstream = {**to_req(req), "model": req["model"].split("/")[1]}  # 去掉厂商前缀再发给上游
    r = client.post(prefix + path, json=upstream)
    r.raise_for_status()
    return {"model": req["model"], **from_resp(r.json())}
```

#### 第 10 段 · 原文件第 67～77 行

```python
srv = ThreadingHTTPServer(("127.0.0.1", 0), FakeVendors)
threading.Thread(target=srv.serve_forever, daemon=True).start()
# trust_env=False：不读系统代理环境变量，本地假服务直连
with httpx.Client(base_url=f"http://127.0.0.1:{srv.server_port}", trust_env=False, timeout=5) as client:
    for model in PROVIDERS:
        req = {"model": model, "messages": [{"role": "system", "content": "你是客服"},
                                            {"role": "user", "content": "退款多久到账"}]}
        print(json.dumps(chat(client, req), ensure_ascii=False))
print("B 请求体:", json.dumps(to_vendor_b({"model": "x", "messages": [{"role": "system", "content": "s"},
                                                                    {"role": "user", "content": "u"}]}), ensure_ascii=False))
srv.shutdown()
```

### 参考输出（你的程序最后应该打印出这些）

```text
{"model": "vendor-a/chat-small", "content": "A 答：退款多久到账", "finish_reason": "stop", "usage": {"prompt_tokens": 12, "completion_tokens": 5, "total_tokens": 17}}
{"model": "vendor-b/chat-large", "content": "B 答（system=你是客服）：退款多久到账", "finish_reason": "length", "usage": {"prompt_tokens": 20, "completion_tokens": 8, "total_tokens": 28}}
B 请求体: {"model": "x", "system": "s", "messages": [{"role": "user", "content": "u"}], "max_tokens": 1024}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，B 厂商返回 stop_reason = "max_tokens"
print(chat(client, req)["finish_reason"])
```

- A. max_tokens
- B. length
- C. stop

<details><summary>答案与解析</summary>

**正确答案：B**。STOP_MAP 把 max_tokens 映射成统一格式里的 length，表示输出被截断。

</details>

### 2. 看代码，猜输出

```python
print(to_vendor_b({"model": "x", "messages": [
  {"role": "system", "content": "s"}, {"role": "user", "content": "u"}]})["messages"])
```

- A. [{'role': 'system', 'content': 's'}, {'role': 'user', 'content': 'u'}]
- B. [{'role': 'user', 'content': 'u'}]
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。B 厂商要求 system 放在顶层字段，适配器把它从 messages 里抽出来，只留 user 消息。

</details>

### 3. 先作答

公司要从 OpenAI 换到一家 OpenAI 兼容的国产模型，用官方 openai SDK，最少要改什么？

- A. 重写所有调用代码
- B. 改 base_url、api_key 和 model 名
- C. 只改 model 名

<details><summary>答案与解析</summary>

**正确答案：B**。兼容协议的意义就是 SDK 不变，只改指向的地址、密钥和模型名；但仍要回归测试参数支持差异。

</details>

### 4. 先作答

网关为什么要把各家的错误统一成 rate_limited / timeout / upstream_error / invalid_request 几类？

- A. 为了好看
- B. 重试和 Fallback 只看统一类型做决策，不用懂每家的错误格式
- C. 厂商要求这样做

<details><summary>答案与解析</summary>

**正确答案：B**。上层策略和厂商细节解耦，新增厂商时只要在适配器里写 map_error。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 什么是 OpenAI 兼容协议？切换厂商要改什么？</summary>

请求响应格式和 OpenAI 的 /v1/chat/completions 一致，同一个 SDK 改 base_url、api_key、model 就能调别家。

</details>

<details><summary>2. 不兼容的厂商怎么接进网关？</summary>

写适配器：请求、响应、流式块、错误四种翻译，比如 system 提到顶层、补 max_tokens、usage 改名、结束原因映射；按规范模型名前缀注册。

</details>

<details><summary>3. "兼容"厂商之间还有哪些常见差异？</summary>

response_format、并行工具调用支持不一，推理模型多 reasoning_content，temperature 范围、错误格式、流式 usage 的返回方式不同。

</details>

## 动手任务

运行今天的代码，然后给适配器加一个能力：**工具调用**。① 在假服务 B 的响应里加一个 `{"type": "tool_use", "id": "t1", "name": "get_weather", "input": {"city": "大厂"}}` block、stop_reason 改为 `tool_use`；② 在 `from_vendor_b` 里把它翻成 OpenAI 格式的 `tool_calls: [{"id", "type": "function", "function": {"name", "arguments": JSON 字符串}}]`，finish_reason 为 `tool_calls`。交付：代码 + 输出，输出里能看到 arguments 是字符串而不是 dict。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天写了一个模型网关的适配器，把 Anthropic 风格的接口翻成 OpenAI Chat Completions 格式（粘贴代码）。请你扮演 AI 平台方向的面试官：先问我统一格式为什么选 OpenAI、适配器要处理哪几类翻译；再追问流式和工具调用的适配难点。一次只问一个问题，等我回答后点评哪里说得不准，不要直接给出完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 127 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day126](../Day126/README.md) ｜ [总目录](../INDEX.md) ｜ [Day128 →](../Day128/README.md)
