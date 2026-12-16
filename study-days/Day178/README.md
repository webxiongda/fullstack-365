# Day 178 · AI 应用的错误处理与降级体验

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-16（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把 AI 应用的错误分类成"可重试 / 不可重试 / 需要降级"，设计主模型 → 备用模型 → 缓存 → 只给检索结果的降级阶梯，并给前端统一的错误结构

**为什么值得学**：大模型接口慢、贵、不稳定，上游一抖整个产品就不可用；面试官很爱问"模型挂了你的产品怎么办"，能讲出降级阶梯和用户体验细节的人很少

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. AI 应用的降级阶梯？
2. 哪些错误不应该重试？
3. 前端统一错误结构有哪些字段？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 错误分类 | 按原因把错误分成超时、限流、上下文超长、内容拦截、鉴权失败等，每类有固定的处理方式 |
| 降级阶梯 | 主路径失败后按顺序尝试更便宜或更保守的方案，直到给出一个可用结果 |
| 部分成功 | 流式输出到一半失败，已生成的内容保留并标记，用户可以继续或重试 |
| 统一错误结构 | 后端返回 code（给程序判断）+ message（给人看）+ action（前端显示什么按钮） |
| 重试预算 | 一次请求最多重试几次、最多花多少时间，超了就降级，防止重试把上游打得更挂 |

**结论**：AI 应用的错误处理 = **先分类，再决定重试、降级还是直接告诉用户**。能重试的（超时、限流、5xx）走第 72～73 天的重试和 Fallback；换模型也没用的（内容拦截、上下文超长）立刻返回明确提示；全部失败时宁可给"相关原文"，也不要给一个空白页。前端拿到的永远是统一结构，用户永远知道下一步能做什么。

**1. 错误分类表（今天代码的 classify）**

| 错误 | 典型原因 | 后端处理 | 用户看到 |
| --- | --- | --- | --- |
| 超时 | 上游慢、输出太长 | 按重试预算重试，再切备用模型 | "回答生成超时了" + 重试按钮 |
| 429 限流 | 超过厂商 RPM / TPM，或自己的配额 | 读 Retry-After 退避；自己的配额超了不重试 | 倒计时后自动重试 |
| 上下文超长 | 历史或检索资料太多 | 不重试，触发摘要压缩（第 156 天） | "已开启新会话并带上摘要" |
| 内容拦截 | 厂商安全策略或自己的审核 | 不重试、不换模型，记审计日志 | "这个问题暂时无法回答" |
| 鉴权失败 | API Key 失效、欠费 | 立刻告警，切备用厂商 | "服务暂时不可用"，**不暴露 Key 的问题** |
| 流中断 | 上游连接被重置 | 保留部分内容，状态 failed（第 176 天） | 已生成内容 + "继续生成" |

**2. 降级阶梯（今天代码的 answer）**

1. **主模型**：效果最好。
2. **备用模型**：另一家厂商或同厂商的小模型，第 129 天的 Fallback。
3. **缓存**：第 130 天的精确缓存或语义缓存，命中就直接给，标注"来自历史回答"。
4. **只给检索结果**：模型全挂了，RAG 的检索还能用，把最相关的原文片段和出处直接给用户。对知识库产品来说，这比报错有用得多。
5. **友好报错**：以上都不行，给明确的原因和下一步（重试 / 稍后再来 / 联系管理员）。

每一步降级都记进 `trail`，写入日志和 Trace，用来统计**降级率**（比如"过去 1 小时 12% 的请求走了备用模型"），超过阈值就告警。注意不可重试的错误要**立刻停在阶梯上**：今天的"内容被拦截"没有去试备用模型，因为换个模型绕过安全策略本身就有合规风险。

**3. 用户体验细节**

- **首 token 前别让用户干等**：先发 status 事件（"正在检索 3 个知识库…"），超过 10 秒还没首 token，提示"比平时慢一些"。
- **重试要幂等**：重试按钮带原 message_id，后端复用同一条占位消息，不产生重复的消息和计费。
- **部分内容保留**：流中断时已显示的内容不要清空，旁边显示"回答不完整"和"继续生成"。
- **限流给倒计时**：比"请稍后再试"好得多，前端按 Retry-After 倒计时后自动重试一次。
- **没有依据就说没有**：检索不到相关资料时，明确说"知识库里没有找到"，不要让模型硬编（第 151 天的失败模式）。
- **渲染层兜底**：Markdown 渲染出错用 ErrorBoundary 降级成纯文本，不要让一段奇怪的输出把整个页面搞白屏。

**4. 统一错误结构**

```
// 后端（HTTP 错误响应体和 SSE error 事件用同一个结构）
{"code": "RATE_LIMITED", "message": "请求太多，请 8 秒后再试", "action": "countdown",
 "retryable": true, "retry_after": 8, "request_id": "req_9f2c"}

// 前端：一张表把 action 映射成组件，code 用来埋点和多语言
const ACTIONS = { retry: RetryButton, countdown: Countdown, new_chat: NewChatButton, none: null };
```

`request_id` 一定要带上：用户截图反馈时，你能直接在日志和 Trace 里找到这次请求。

**5. 不要做的事**：把上游原始报错（可能带 Key 前缀、内部地址）直接透传给前端；无限重试；吞掉错误返回空字符串；所有错误都显示"网络错误"。

**在 YokeAgent 里**：模型网关负责分类和 Fallback，对话服务负责缓存和"只给检索结果"这两级降级，前端只认统一错误结构。Agent 场景还多一种：工具失败要把错误回传给模型让它换个方法（第 122 天），而不是直接报错给用户。

**面试这样答：**我先把错误分类：超时、限流、5xx 可以重试，按重试预算重试后切备用模型；内容拦截、上下文超长换模型也没用，直接给明确提示；Key 失效立刻告警但不对用户暴露。降级阶梯是主模型、备用模型、缓存、只返回检索原文，最后才是友好报错，每一步写进 trail 统计降级率。前端只认统一的 code、message、action 结构，限流显示倒计时，流中断保留已生成内容，重试带原 message_id 保证幂等。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day108_degrade.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 178        # 打开这一天
node study-days/day.js 178 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day108_degrade.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class LLMError` |
| 7 | `def __init__()` |
| 13 | `class UserError` |
| 20 | `def classify()` |
| 31 | `def provider()` |
| 32 | `def call()` |
| 45 | `def answer()` |
| 71 | `def main()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# AI 应用的错误分类 + 降级阶梯：主模型 → 备用模型 → 缓存 → 只给检索结果 → 友好报错
import asyncio
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 6～9 行

```python
class LLMError(Exception):
    def __init__(self, kind: str, status: int = 0, retry_after: int = 0) -> None:
        super().__init__(kind)
        self.kind, self.status, self.retry_after = kind, status, retry_after
```

#### 第 3 段 · 原文件第 12～17 行

```python
@dataclass
class UserError:  # 返回给前端的统一错误结构：code 给程序判断，message 给人看，action 决定按钮
    code: str
    message: str
    action: str
    retryable: bool
```

#### 第 4 段 · 原文件第 20～28 行

```python
def classify(e: LLMError) -> UserError:
    table = {
        "timeout": UserError("LLM_TIMEOUT", "回答生成超时了", "retry", True),
        "rate_limit": UserError("RATE_LIMITED", f"请求太多，请 {e.retry_after} 秒后再试", "countdown", True),
        "context_too_long": UserError("CONTEXT_TOO_LONG", "对话太长了，已为你开启新会话并带上摘要", "new_chat", False),
        "content_filter": UserError("CONTENT_BLOCKED", "这个问题暂时无法回答", "none", False),
        "auth": UserError("SERVICE_UNAVAILABLE", "服务暂时不可用，我们已收到告警", "none", False),  # 不把"Key 失效"暴露给用户
    }
    return table.get(e.kind, UserError("UNKNOWN", "出了点问题，请稍后再试", "retry", True))
```

#### 第 5 段 · 原文件第 31～38 行

```python
def provider(name: str, script: dict[str, str]):
    async def call(question: str) -> str:
        await asyncio.sleep(0)
        outcome = script.get(name, "ok")
        if outcome != "ok":
            raise LLMError(outcome, retry_after=8 if outcome == "rate_limit" else 0)
        return f"[{name}] 发票 30 天内提交"
    return call
```

#### 第 6 段 · 原文件第 41～42 行

```python
CACHE = {"发票多久内报销？": "[缓存] 发票 30 天内提交"}
DOCS = ["《报销制度》第 3 条：发票应在开具后 30 天内提交"]
```

#### 第 7 段 · 原文件第 45～59 行

```python
async def answer(question: str, script: dict[str, str]) -> dict:
    trail: list[str] = []  # 记录走过的降级路径，写进日志和 Trace
    for name in ("gpt-main", "qwen-backup"):
        try:
            return {"text": await provider(name, script)(question), "degraded": bool(trail), "trail": trail}
        except LLMError as e:
            err = classify(e)
            trail.append(f"{name}:{e.kind}")
            if not err.retryable:  # 内容拦截、上下文超长换模型也没用，直接告诉用户
                return {"error": err.__dict__, "trail": trail}
    if question in CACHE:
        return {"text": CACHE[question], "degraded": True, "trail": trail + ["cache:hit"]}
    if DOCS:
        return {"text": "模型繁忙，先给你相关原文：" + DOCS[0], "degraded": True, "trail": trail + ["retrieval_only"]}
    return {"error": classify(LLMError("timeout")).__dict__, "trail": trail}
```

#### 第 8 段 · 原文件第 62～68 行

```python
SCENARIOS = {
    "一切正常": ("发票多久内报销？", {}),
    "主模型超时": ("发票多久内报销？", {"gpt-main": "timeout"}),
    "两家都限流，命中缓存": ("发票多久内报销？", {"gpt-main": "rate_limit", "qwen-backup": "rate_limit"}),
    "两家都挂，没有缓存": ("丢了发票怎么办？", {"gpt-main": "timeout", "qwen-backup": "timeout"}),
    "内容被拦截": ("发票多久内报销？", {"gpt-main": "content_filter"}),
}
```

#### 第 9 段 · 原文件第 71～77 行

```python
async def main() -> None:
    for label, (q, script) in SCENARIOS.items():
        r = await answer(q, script)
        shown = r.get("text") or f"{r['error']['code']} / {r['error']['message']} / 按钮={r['error']['action']}"
        print(f"{label}：{shown}\n  降级={r.get('degraded', False)} 路径={r['trail']}")
    print("限流提示:", classify(LLMError("rate_limit", 429, retry_after=8)).message)
    print("Key 失效时用户看到:", classify(LLMError("auth", 401)).message)
```

#### 第 10 段 · 原文件第 80 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
一切正常：[gpt-main] 发票 30 天内提交
  降级=False 路径=[]
主模型超时：[qwen-backup] 发票 30 天内提交
  降级=True 路径=['gpt-main:timeout']
两家都限流，命中缓存：[缓存] 发票 30 天内提交
  降级=True 路径=['gpt-main:rate_limit', 'qwen-backup:rate_limit', 'cache:hit']
两家都挂，没有缓存：模型繁忙，先给你相关原文：《报销制度》第 3 条：发票应在开具后 30 天内提交
  降级=True 路径=['gpt-main:timeout', 'qwen-backup:timeout', 'retrieval_only']
内容被拦截：CONTENT_BLOCKED / 这个问题暂时无法回答 / 按钮=none
  降级=False 路径=['gpt-main:content_filter']
限流提示: 请求太多，请 8 秒后再试
Key 失效时用户看到: 服务暂时不可用，我们已收到告警
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 场景："两家都限流，命中缓存"
print(r["trail"])
```

- A. ['gpt-main:rate_limit', 'qwen-backup:rate_limit', 'cache:hit']
- B. ['cache:hit']
- C. ['gpt-main:rate_limit']

<details><summary>答案与解析</summary>

**正确答案：A**。两家模型都返回限流（可重试，所以继续往下走），最后命中缓存，trail 记录了完整的降级路径。

</details>

### 2. 看代码，猜输出

```python
# 场景："内容被拦截"
# 为什么没有去试 qwen-backup？
```

- A. 备用模型也挂了
- B. content_filter 被分类为不可重试，立刻返回明确提示
- C. 代码写错了

<details><summary>答案与解析</summary>

**正确答案：B**。换个模型绕过内容安全策略不仅没意义，还有合规风险，所以不可重试的错误立刻停止。

</details>

### 3. 先作答

print("Key 失效时用户看到:", classify(LLMError("auth", 401)).message)

- A. Key 失效时用户看到: 401
- B. Key 失效时用户看到: API Key 无效，请检查配置
- C. Key 失效时用户看到: 服务暂时不可用，我们已收到告警

<details><summary>答案与解析</summary>

**正确答案：C**。Key 的问题是内部问题，对用户只说服务暂不可用，同时立刻告警给运维。

</details>

### 4. 先作答

主模型和备用模型都挂了，没有缓存，知识库问答产品最好的做法是？

- A. 把检索到的最相关原文和出处直接返回，并说明模型繁忙
- B. 无限重试直到成功
- C. 显示"网络错误"

<details><summary>答案与解析</summary>

**正确答案：A**。检索不依赖大模型，"只给检索结果"是知识库产品很实用的一级降级。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. AI 应用的降级阶梯？</summary>

主模型 → 备用模型 → 缓存（精确 / 语义）→ 只返回检索原文 → 友好报错；每一步记 trail，统计降级率并告警。

</details>

<details><summary>2. 哪些错误不应该重试？</summary>

内容拦截、上下文超长、自己的配额用完、请求参数错误；换模型也没用，直接给用户明确提示和下一步。

</details>

<details><summary>3. 前端统一错误结构有哪些字段？</summary>

code（程序判断、埋点）、message（给人看）、action（显示什么按钮）、retryable、retry_after、request_id（排查用）。

</details>

## 动手任务

在今天的代码上：① 加一个"上下文超长"场景，确认它不走备用模型；② 给 `answer` 加重试预算：同一个模型遇到 timeout 最多重试 1 次再切下一个，trail 里能看到 `gpt-main:timeout` 出现两次；③ 给返回结果加 `request_id`（用传入的固定字符串，保持输出确定）。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 AI 应用的错误处理和降级：错误分类、降级阶梯（主模型、备用模型、缓存、只给检索结果）、统一错误结构、用户体验细节。请你扮演面试官，给我 4 个线上故障场景（比如"主厂商 API 大面积 429""某个用户的问题总是被内容拦截""流式回答总在 60 秒断开""Key 被误删"），让我说出排查思路、后端处理和用户看到什么。一次只给一个场景，等我回答后再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 178 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day177](../Day177/README.md) ｜ [总目录](../INDEX.md) ｜ [Day179 →](../Day179/README.md)
