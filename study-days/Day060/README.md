# Day 060 · Chat Completions API 与多轮消息

> 第 9 周 · LLM 基础原理 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-02-11（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 openai SDK 调 Chat Completions，能管理多轮对话历史，看懂响应里的 finish_reason 和 usage

**为什么值得学**：国内外大多数模型都兼容 OpenAI 的 Chat Completions 协议，它是 YokeAgent 模型网关的"通用语"；"多轮对话怎么实现""模型为什么记不住上一轮"是基础必问

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 模型为什么能"记住"上一轮？
2. finish_reason 常见值和含义？
3. 怎么换一家 OpenAI 兼容的模型？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Chat Completions | POST /v1/chat/completions，传一组消息，返回模型的下一条回复 |
| messages | 消息数组，每条有 role（system / user / assistant / tool）和 content |
| 无状态 | 服务端不记得你上次说了什么，历史要每次自己带上 |
| finish_reason | 这次为什么停：stop 正常结束、length 被截断、tool_calls 要调工具、content_filter 被拦截 |
| usage | 本次消耗的 token：prompt_tokens（输入）、completion_tokens（输出）、total_tokens |
| OpenAI 兼容 | 别的厂商实现同样的接口格式，换 base_url 和 api_key 就能用同一个 SDK |

**结论**：Chat Completions 是**无状态**的，模型"记得"上一轮，是因为你把完整历史又发了一遍。多轮对话 = 客户端（或你的后端）维护一个 messages 数组，每轮把用户新消息和模型回复都 append 进去，下一轮整组发出去。今天代码里"新开会话"问名字，模型就不知道了。

**1. 请求和响应长什么样**

```
POST {base_url}/chat/completions
Authorization: Bearer sk-...
{
  "model": "xxx",
  "messages": [
    {"role": "system", "content": "你是助手"},
    {"role": "user", "content": "我叫polarBear"},
    {"role": "assistant", "content": "你好，记住了。"},
    {"role": "user", "content": "我叫什么？"}
  ],
  "temperature": 0,
  "max_tokens": 512
}
→ {"id": "...", "choices": [{"index": 0, "finish_reason": "stop",
     "message": {"role": "assistant", "content": "你叫polarBear。"}}],
   "usage": {"prompt_tokens": 27, "completion_tokens": 12, "total_tokens": 39}}
```

**2. Python SDK 用法（以 openai 3.66.0 为准）**

```
from openai import OpenAI, AsyncOpenAI
client = OpenAI(api_key=os.environ["LLM_API_KEY"], base_url="https://厂商地址/v1",
                timeout=30, max_retries=2)          # 默认 max_retries=2，默认读超时很长，务必自己设
resp = client.chat.completions.create(model="...", messages=messages, temperature=0)
text = resp.choices[0].message.content
# FastAPI 里用 AsyncOpenAI，await client.chat.completions.create(...)
# 错误类型：openai.APITimeoutError、RateLimitError(429)、APIStatusError(带 status_code)
```

- 今天代码用 `httpx.MockTransport` 把 SDK 的网络层换成一个本地函数，**不联网也能跑通真实 SDK**，测试里同样这么做。前端类比：MSW 拦截 fetch。
- 换厂商只改 `base_url`、`api_key`、`model`，国内主流厂商大多提供 OpenAI 兼容地址，但细节（参数是否支持、错误格式）不完全一样，第 11 周的模型网关就是把这些差异收拢。
- OpenAI 自家还有更新的 Responses API，能在服务端存会话；但兼容最广的仍是 Chat Completions，YokeAgent 网关以它为基准协议。

**3. 多轮历史的管理要点**

| 要点 | 做法 | 不做的后果 |
| --- | --- | --- |
| assistant 回复也要存 | 每轮把 message.content append 回历史 | 模型不知道自己说过什么，前后矛盾 |
| 历史会越来越长 | 按 token 预算裁剪或摘要（第 57 天的 fit） | 成本线性增长，最后超窗口报错 |
| 历史存哪 | 后端按 conversation_id 存数据库，前端只传新消息 | 前端传全量历史可被篡改，伪造 assistant 消息 |
| system 每次都要带 | 放在数组第一条，不进裁剪 | 裁剪后模型"失忆"，规则失效 |

**4. finish_reason 一定要检查**

- `length`：输出被 max_tokens 截断。今天代码 max_tokens=4 时回答只剩"你叫po"。生成 JSON 时遇到 length，结果一定不完整，要报错或调大重试。
- `tool_calls`：模型想调工具，content 通常为空（下周的重点）。
- `content_filter`：被厂商安全策略拦截，要给用户友好提示。

**5. usage 是计费依据**：每次调用都把 usage 和模型名、用户、租户一起落库，后面第 10 周的成本计算、第 11 周的配额限流都靠它。注意 prompt_tokens 包含整段历史，多轮对话越往后每轮越贵。

**在 YokeAgent 里**：会话表存 messages（JSONB），每次请求从库里取历史、裁剪、拼上 system 再调模型；Agent 的每一步 Step 都记录 usage。

**面试这样答：**Chat Completions 是无状态接口，传 messages 数组，返回下一条 assistant 消息、finish_reason 和 usage。多轮对话是我在后端按会话 id 存历史，每轮把用户消息和模型回复都追加进去，下一轮连同 system 整组发送，超过 token 预算就裁剪或摘要；历史放后端，不让前端传全量，防止伪造 assistant 消息。每次调用检查 finish_reason，length 说明被截断，tool_calls 说明要执行工具；usage 落库做计费和限额。不同厂商用 OpenAI 兼容协议接入，只换 base_url 和 key，差异在网关层处理。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day60_chat_multiturn.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 60        # 打开这一天
node study-days/day.js 60 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with openai==3.66.0 --with httpx==0.29.0 python day60_chat_multiturn.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `def fake_llm()` |
| 34 | `def chat()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Chat Completions 多轮对话：接口无状态，历史要自己每次带上（openai SDK + 本地假模型）
import json
import re
```

#### 第 2 段 · 原文件第 5～6 行

```python
import httpx
from openai import OpenAI
```

#### 第 3 段 · 原文件第 9～24 行

```python
def fake_llm(req: httpx.Request) -> httpx.Response:
    # 假模型：只看本次请求里的 messages，从历史里找"我叫 X"
    body = json.loads(req.content)
    msgs = body["messages"]
    names = [m.group(1) for x in msgs if x["role"] == "user" and (m := re.search(r"我叫(?!什么)(\w+)", x["content"]))]
    last = msgs[-1]["content"]
    if "我叫什么" in last:
        text = f"你叫{names[-1]}。" if names else "我不知道你叫什么，你还没告诉我。"
    else:
        text = "你好，记住了。"
    finish = "stop"
    if body.get("max_tokens") and len(text) > body["max_tokens"]:
        text, finish = text[: body["max_tokens"]], "length"  # 输出被 max_tokens 截断
    prompt_tokens = sum(len(x["content"]) for x in msgs)  # 假的计数：按字符数
    return httpx.Response(200, json={
        "id": f"chatcmpl-{len(msgs)}", "object": "chat.completion", "created": 0, "model": body["model"],
```

#### 第 4 段 · 原文件第 25～27 行

```python
        "choices": [{"index": 0, "finish_reason": finish, "message": {"role": "assistant", "content": text}}],
        "usage": {"prompt_tokens": prompt_tokens, "completion_tokens": len(text),
                  "total_tokens": prompt_tokens + len(text)}})
```

#### 第 5 段 · 原文件第 30～31 行

```python
client = OpenAI(api_key="sk-fake", base_url="http://fake.local/v1", max_retries=0,
                http_client=httpx.Client(transport=httpx.MockTransport(fake_llm)))
```

#### 第 6 段 · 原文件第 34～42 行

```python
def chat(history: list[dict], user_text: str, **kw) -> str:
    history.append({"role": "user", "content": user_text})
    resp = client.chat.completions.create(model="fake-mini", messages=history, temperature=0, **kw)
    choice = resp.choices[0]
    history.append({"role": "assistant", "content": choice.message.content})  # 回答也要存进历史
    u = resp.usage
    print(f"[{len(history) - 1} 条入参] {choice.message.content} | finish={choice.finish_reason} "
          f"| tokens {u.prompt_tokens}+{u.completion_tokens}={u.total_tokens}")
    return choice.message.content
```

#### 第 7 段 · 原文件第 45～48 行

```python
history = [{"role": "system", "content": "你是助手"}]
chat(history, "我叫polarBear")
chat(history, "我叫什么？")
print("历史角色:", [m["role"] for m in history])
```

#### 第 8 段 · 原文件第 50～51 行

```python
print("--- 新开一个会话（不带历史）")
chat([{"role": "system", "content": "你是助手"}], "我叫什么？")
```

#### 第 9 段 · 原文件第 53～54 行

```python
print("--- max_tokens 太小")
chat(history, "我叫什么？", max_tokens=4)
```

### 参考输出（你的程序最后应该打印出这些）

```text
[2 条入参] 你好，记住了。 | finish=stop | tokens 15+7=22
[4 条入参] 你叫polarBear。 | finish=stop | tokens 27+12=39
历史角色: ['system', 'user', 'assistant', 'user', 'assistant']
--- 新开一个会话（不带历史）
[2 条入参] 我不知道你叫什么，你还没告诉我。 | finish=stop | tokens 9+16=25
--- max_tokens 太小
[6 条入参] 你叫po | finish=length | tokens 44+4=48
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：新开一个会话，只带 system
chat([{"role": "system", "content": "你是助手"}], "我叫什么？")
```

- A. 你叫polarBear。
- B. 我不知道你叫什么，你还没告诉我。
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。接口无状态，新的 messages 里没有"我叫polarBear"，模型无从得知。

</details>

### 2. 先作答

chat(history, "我叫什么？", max_tokens=4)   # finish_reason 是？

- A. stop
- B. length
- C. content_filter

<details><summary>答案与解析</summary>

**正确答案：B**。输出达到 max_tokens 被截断，finish_reason 为 length，回答只剩"你叫po"。

</details>

### 3. 先作答

多轮对话里，模型的回复为什么也要 append 进 history？

- A. 为了计费
- B. 下一轮模型需要知道自己说过什么，否则上下文断裂
- C. SDK 强制要求

<details><summary>答案与解析</summary>

**正确答案：B**。模型只看本次请求里的 messages，自己说过的话也得由你带回去。

</details>

### 4. 先作答

为什么不建议由前端把完整历史 messages 传给后端？

- A. 前端存不下
- B. 历史可被篡改，用户能伪造 assistant 或 system 消息
- C. 浏览器不支持 JSON

<details><summary>答案与解析</summary>

**正确答案：B**。历史应由后端按会话 id 存储，前端只传新消息。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 模型为什么能"记住"上一轮？</summary>

它记不住，接口无状态；是后端把完整历史 messages（含 assistant 回复）每轮重新发送。

</details>

<details><summary>2. finish_reason 常见值和含义？</summary>

stop 正常结束；length 被 max_tokens 截断；tool_calls 要调工具；content_filter 被安全策略拦截。

</details>

<details><summary>3. 怎么换一家 OpenAI 兼容的模型？</summary>

改 base_url、api_key、model 三项；参数支持和错误格式的差异放在网关层适配。

</details>

## 动手任务

在今天代码基础上：① 把 `history` 换成一个 `ConversationStore` 类（dict 模拟数据库，按 conversation_id 存消息）；② 调用前用第 57 天的 `fit()` 裁剪；③ 当 finish_reason 为 length 时打印告警并把 max_tokens 翻倍重试一次。交付：代码 + 运行输出，输出里能看到"截断 → 重试成功"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我用 openai SDK 加 MockTransport 跑通了多轮对话（粘贴代码）。请你扮演面试官，围绕"多轮对话历史怎么存、怎么裁剪、finish_reason 怎么处理、怎么接入多家厂商"连环追问我 4 个问题，一次一个，每个问题我答完你只指出漏洞，不给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 60 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day059](../Day059/README.md) ｜ [总目录](../INDEX.md) ｜ [Day061 →](../Day061/README.md)
