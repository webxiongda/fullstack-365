# Day 076 · 项目 M11：模型网关

> 第 11 周 · 模型网关 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-02-27（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M11：给 YokeAgent 做一个模型网关：统一接口接入至少 2 家模型，带超时重试、自动切换和用量记录

**为什么值得学**：网关是 AI 全栈 v1 的心脏，之后的 RAG、Agent 都从这里调模型；能讲清"主模型挂了怎么办、钱怎么算"，面试里就有了可量化的工程故事

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M11 网关一次请求的处理顺序？
2. 怎么证明网关是"OpenAI 兼容"的？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M11：模型网关**。技术栈：FastAPI + httpx + OpenAI 兼容协议。下面 7 步按顺序做，每步都能单独提交一次。

**第 1 步：定接口和目录（20 分钟）**

```
yoke_agent/gateway/
  schemas.py      # ChatRequest / ChatResponse，和 OpenAI 格式对齐
  providers/      # base.py（Provider 协议）、openai_compat.py、anthropic_like.py
  router.py       # 规则路由，输出候选链
  retry.py        # 指数退避 + 抖动 + 总预算
  breaker.py      # 熔断器（先内存版，状态以后放 Redis）
  usage.py        # 配额预扣 / 结算 + 账本
  api.py          # POST /v1/chat/completions
```

对外接口就叫 `/v1/chat/completions`，这样官方 openai SDK 把 base_url 指向你的网关就能直接调，前端和 Agent Runtime 都不用写新客户端。

**第 2 步：接入 2 家模型（30 分钟）**：一家走 OpenAI 兼容透传（如 DeepSeek），另一家写适配器（第 71 天）。API Key 只从环境变量读：`DEEPSEEK_API_KEY`、`BACKUP_API_KEY`，启动时缺了就报错。开发和测试一律用 `httpx.MockTransport` 假上游，不花钱、结果可复现。**坑**：`httpx.Client` 要全局复用（连接池），并显式设置 `httpx.Timeout(60, connect=5)`。

**第 3 步：重试（25 分钟）**：照第 72 天的策略，超时、429、5xx 重试，等待 = `random(0, min(8, 0.5 × 2^i))`，429 优先听 Retry-After；每个模型最多 2 次尝试，整条链共享总预算。测试里把 sleep 换成记录函数，随机数用固定种子。

**第 4 步：Fallback + 熔断（30 分钟）**：按候选链依次调用，`call` 返回 None 表示"这个模型重试用完了"，换下一个；拿到 4xx 直接返回，不切换。熔断器连续失败 3 次打开 30 秒。响应里带实际使用的 `model`，日志记录切换原因。

**第 5 步：配额和账本（30 分钟）**

- 调用前：`需要 = 估算输入 token + max_tokens`，超过用户当日剩余额度返回 429，错误体 `{"error": {"type": "quota_exceeded"}}`。
- 调用后：按 usage 和价格表算费用（Decimal），写一行账本：用户、模型、输入 / 输出 token、费用、耗时、run_id。
- Alembic 建 `llm_usage` 表（第 75 天的 SQL），配额计数先用 Redis `INCRBY` + 日期 key。

**第 6 步：测试（30 分钟）**：验收要求"主模型超时或 5xx 时自动切到备用（有测试）"。至少覆盖：主模型超时后切备用；主模型 503 后切备用；400 不切换；全部失败返回 503；超配额 429；账本费用计算正确。用 `TestClient` + 假上游剧本，和下面的代码一样。

**第 7 步：用 openai SDK 验证兼容性（15 分钟）**

```
client = OpenAI(api_key="yoke-dev-token", base_url="http://127.0.0.1:8000/v1", max_retries=0)
r = client.chat.completions.create(model="auto", messages=[{"role": "user", "content": "你好"}])
print(r.model, r.usage)   # 能跑通，就证明网关真的"OpenAI 兼容"
```

下面的代码是整个闭环的**最小可运行版本**（内存代替 Redis 和 PostgreSQL，MockTransport 代替真实模型），先跑通理解流程，再拆进上面的目录结构。

**常见坑汇总**：SDK 的 max_retries 没设 0 导致重试相乘；4xx 也切换模型，把参数错误掩盖了；配额只检查不预扣，并发打穿；费用用 float 累加出现 0.30000000000000004；API Key 写进了日志（日志里只记 key 的后 4 位）。

**面试这样答：**网关把多家模型的差异收在一层，对外就是 OpenAI 兼容的 /v1/chat/completions，业务和 Agent Runtime 只认这一个接口。请求进来先按 prompt 加 max_tokens 预扣用户当日配额，再按候选链调用：每个模型对超时、429、5xx 做指数退避加抖动的重试，重试用完切到备用模型，4xx 不重试也不切换；拿到 usage 后按价格表用 Decimal 算费用、写账本并结算配额。主模型超时切备用、参数错误不切换、超配额 429 都有测试覆盖。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day76_m11_gateway.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 76        # 打开这一天
node study-days/day.js 76 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 --with pydantic==2.14.4 python day76_m11_gateway.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def fake_upstream()` |
| 27 | `class ChatReq` |
| 33 | `def call()` |
| 48 | `def chat()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～8 行

```python
# M11 最小闭环：OpenAI 兼容入口 → 重试（指数退避 + 抖动）→ 主模型挂了切备用 → 记用量和费用 → 每日配额 429
import random, warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
import httpx
from fastapi import FastAPI, Header
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel
```

#### 第 2 段 · 原文件第 10～12 行

```python
SCRIPT = {"primary": [], "backup": []}  # 假上游的剧本：每次调用弹出一个动作
PRICE = {"primary": (10, 40), "backup": (1, 4)}  # 示例价：元 / 百万 token
DAILY_LIMIT, USED, LEDGER, SLEPT = 3500, {}, [], []
```

#### 第 3 段 · 原文件第 14～22 行

```python
def fake_upstream(request: httpx.Request) -> httpx.Response:
    name = request.url.host.split(".")[0]
    act = SCRIPT[name].pop(0) if SCRIPT[name] else "ok"
    if act == "timeout":
        raise httpx.ReadTimeout("上游超时", request=request)
    if isinstance(act, int):
        return httpx.Response(act, json={"error": {"message": f"{name} {act}"}})
    return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": f"{name} 回答"}}],
                                     "usage": {"prompt_tokens": 800, "completion_tokens": 200}})
```

#### 第 4 段 · 原文件第 24～25 行

```python
client = httpx.Client(transport=httpx.MockTransport(fake_upstream), trust_env=False, timeout=10)
rng = random.Random(11)  # 固定种子让演示可复现；线上不固定
```

#### 第 5 段 · 原文件第 27～30 行

```python
class ChatReq(BaseModel):
    model: str = "auto"
    messages: list[dict]
    max_tokens: int = 1000
```

#### 第 6 段 · 原文件第 33～43 行

```python
def call(name: str, body: dict, attempts: int = 2) -> httpx.Response | None:
    for i in range(attempts):
        try:
            r = client.post(f"http://{name}.llm.local/v1/chat/completions", json=body)
            if r.status_code < 500 and r.status_code != 429:
                return r  # 成功或 4xx（参数错）都不重试
        except httpx.TimeoutException:
            pass
        if i < attempts - 1:
            SLEPT.append(round(rng.uniform(0, 0.5 * 2 ** i), 2))  # 真实代码这里 await asyncio.sleep
    return None  # 本模型重试用完，交给下一个
```

#### 第 7 段 · 原文件第 46～61 行

```python
app = FastAPI()
@app.post("/v1/chat/completions")
def chat(req: ChatReq, x_user: str = Header()):
    need = sum(len(m["content"]) for m in req.messages) + req.max_tokens  # 粗估，项目里用 tokenizer
    if USED.get(x_user, 0) + need > DAILY_LIMIT:
        return JSONResponse({"error": {"type": "quota_exceeded", "message": "今日 token 配额已用完"}}, 429)
    for name in ["primary", "backup"]:
        r = call(name, req.model_dump())
        if r is None:
            continue
        if r.status_code != 200:
            return JSONResponse(r.json(), r.status_code)  # 4xx 是请求本身的问题，换模型也没用
        u = r.json()["usage"]
        pin, pout = PRICE[name]
        LEDGER.append((x_user, name, u["prompt_tokens"], u["completion_tokens"],
                       (pin * u["prompt_tokens"] + pout * u["completion_tokens"]) / 1e6))
```

#### 第 8 段 · 原文件第 62～64 行

```python
        USED[x_user] = USED.get(x_user, 0) + u["prompt_tokens"] + u["completion_tokens"]
        return {**r.json(), "model": name}
    return JSONResponse({"error": {"type": "upstream_unavailable", "message": "所有模型暂不可用"}}, 503)
```

#### 第 9 段 · 原文件第 67～79 行

```python
tc = TestClient(app)
ask = lambda mt=1000: tc.post("/v1/chat/completions", headers={"X-User": "u1"},
                              json={"messages": [{"role": "user", "content": "你好"}], "max_tokens": mt})
SCRIPT["primary"] = ["timeout", 503]
r = ask(); print("主模型超时+503:", r.status_code, r.json()["model"], "| 退避等待:", SLEPT)
r = ask(); print("主模型恢复:", r.status_code, r.json()["model"])
SCRIPT["primary"] = [400]
r = ask(); print("参数错误不切换:", r.status_code, r.json()["error"]["message"])
SCRIPT["primary"], SCRIPT["backup"] = [502, 502], ["timeout", "timeout"]
r = ask(); print("全部挂掉:", r.status_code, r.json()["error"]["type"])
r = ask(2000); print("max_tokens=2000 超配额:", r.status_code, r.json()["error"]["type"], "| u1 已用:", USED["u1"])
for row in LEDGER:
    print("用量记录:", row[:4], f"¥{row[4]:.4f}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
主模型超时+503: 200 backup | 退避等待: [0.23]
主模型恢复: 200 primary
参数错误不切换: 400 primary 400
全部挂掉: 503 upstream_unavailable
max_tokens=2000 超配额: 429 quota_exceeded | u1 已用: 2000
用量记录: ('u1', 'backup', 800, 200) ¥0.0016
用量记录: ('u1', 'primary', 800, 200) ¥0.0160
```

## 本周项目里程碑 M11

**模型网关** ｜ 技术栈：OpenAI 兼容协议

统一接口接入至少 2 家模型，带超时重试、自动切换和用量记录

验收标准：

- [ ] 主模型超时或 5xx 时自动切到备用模型（有测试）
- [ ] 重试用指数退避加随机抖动
- [ ] 每次调用记录模型、输入输出 token 和费用
- [ ] 按用户的每日 token 配额限流

**面试讲法**：网关把多家模型的差异收在一层，业务只认一个接口；切换策略只对可重试的错误生效，4xx 不重试。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：SCRIPT["primary"] = ["timeout", 503]，每个模型最多 2 次尝试
r = ask(); print(r.status_code, r.json()["model"])
```

- A. 503 primary
- B. 200 backup
- C. 200 primary

<details><summary>答案与解析</summary>

**正确答案：B**。主模型第 1 次超时、第 2 次 503，重试用完返回 None，切到 backup 成功。

</details>

### 2. 看代码，猜输出

```python
# SCRIPT["primary"] = [400]
r = ask(); print(r.status_code)
```

- A. 200（切到 backup）
- B. 400
- C. 503

<details><summary>答案与解析</summary>

**正确答案：B**。4xx 是请求本身的问题，网关直接返回，不切换模型。

</details>

### 3. 看代码，猜输出

```python
# 每日配额 3500，u1 已用 2000，本次 max_tokens=2000、输入估算 2
r = ask(2000); print(r.status_code)
```

- A. 200
- B. 429
- C. 400

<details><summary>答案与解析</summary>

**正确答案：B**。2000 + 2 + 2000 = 4002 &gt; 3500，预扣不通过，返回 429 quota_exceeded。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M11 网关一次请求的处理顺序？</summary>

校验请求 → 配额预扣 → 路由出候选链 → 每个模型带退避重试 → 失败按链切换（4xx 不切）→ 按 usage 记账结算 → 返回带实际模型名的 OpenAI 格式响应。

</details>

<details><summary>2. 怎么证明网关是"OpenAI 兼容"的？</summary>

对外接口就是 /v1/chat/completions，用官方 openai SDK 把 base_url 指向网关能直接调通，并拿到 usage。

</details>

## 动手任务

按上面 7 步完成 M11，提交到 YokeAgent 仓库，README 加一节"模型网关"画出请求流程。**验收标准**（和"项目"页一致）：① 主模型超时或 5xx 时自动切到备用模型（有测试）；② 重试用指数退避加随机抖动；③ 每次调用记录模型、输入输出 token 和费用；④ 按用户的每日 token 配额限流。跑一遍 `uv run pytest -q` 截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M11 模型网关：OpenAI 兼容接口、2 家模型、重试退避、Fallback、熔断、配额和账本（粘贴 api.py、retry.py、usage.py 的关键代码）。请按大厂 Code Review 的标准列出问题和风险等级，重点看并发下的配额正确性、重试放大、密钥泄露和账单精度。只说问题和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 76 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day075](../Day075/README.md) ｜ [总目录](../INDEX.md) ｜ [Day077 →](../Day077/README.md)
