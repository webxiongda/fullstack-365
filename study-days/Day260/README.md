# Day 260 · 设计统一模型网关

> 第 38 周 · 系统设计（下） ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-08-30（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个统一模型网关：讲清协议统一、别名路由、租户配额、熔断与 Fallback、流式转发、计费对账，以及网关自身怎么做到高可用

**为什么值得学**：企业里所有 Agent 和 AI 应用都要经过模型网关，它决定了成本、稳定性和合规；小米、金山云这类公司的 AI 平台组几乎都有这个系统，YokeAgent 的 M11 就是它的雏形

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 模型网关一次请求的主链路？
2. 熔断器的三个状态？
3. 流式请求和 Fallback 的关系？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 模型别名 | 业务代码只写 "chat-default"，背后接哪家、哪个模型由网关配置决定 |
| 协议适配 | 把各家厂商不同的请求 / 响应格式统一成 OpenAI 兼容格式 |
| 熔断器 | 某个厂商连续失败就暂时不再请求它（open），冷却后放一个请求试探（half_open） |
| Fallback | 主模型不可用时按顺序切到备用模型 |
| TPM 配额 | 每个租户每分钟最多能用多少 token，超了网关直接返回 429 |

**结论**：模型网关是**所有模型调用的唯一出口**，一次请求的主链路是：**鉴权 → 租户配额预检 → 别名路由 → 熔断判断 → 调用厂商（失败就 Fallback）→ 统一响应 → 按实际 usage 计费**。它要在热路径上做很多事，所以每一步都要快（配额和熔断状态放内存 + Redis），而且网关本身不能成为单点。

**1. 需求澄清**

- 接哪些模型：公有云 API（OpenAI、DeepSeek、通义）、私有化部署的开源模型（vLLM）？是否需要 Embedding、Rerank？
- 调用方：内部多少个业务线 / 租户？要不要对外开放 API Key？
- 流式是否必须？首 Token 时延要求（例如网关额外增加不超过 20ms）？
- 合规：哪些租户的数据不能出境、不能发给某些厂商？要不要审计请求内容？

**2. 容量估算**：假设 50 个业务方，峰值 2000 次/秒调用，平均每次 2000 token、耗时 5 秒，流式。同时打开的连接 = 2000 × 5 = **1 万个长连接**（利特尔法则），网关必须是异步 I/O（Python 用 asyncio + httpx，或者 Go / Envoy）。每天调用量约 2000 × 86400 ÷ 3（平均比峰值低）≈ 5800 万次，计费流水每条 200 字节，每天约 12GB，要写入时序 / 列式存储做汇总。

**3. 架构**

| 模块 | 职责 | 关键实现 |
| --- | --- | --- |
| 接入 | API Key / JWT 鉴权，识别租户 | Key 哈希存储，内存缓存 |
| 配额与限流 | 租户 TPM / RPM、全局厂商限额 | Redis 令牌桶 + Lua；先按预估 token 预扣，结束后按实际 usage 多退少补 |
| 路由 | 别名 → 候选模型列表；按权重、成本、时延、合规标签选 | 配置中心下发，热更新 |
| 适配器 | 各厂商协议转 OpenAI 格式，包括流式 chunk 和 tool_calls | 每家一个 Adapter 类 |
| 可靠性 | 超时、重试（只对幂等错误）、熔断、Fallback | 熔断状态按"厂商 + 模型 + 区域"分 |
| 缓存 | 精确缓存 / 语义缓存 / 厂商 Prompt 缓存命中统计 | key 带租户（第 257 天） |
| 计量 | 按实际 usage 记流水、汇总账单、对账 | 异步写 Kafka → ClickHouse |

**4. 数据模型**

```
providers(id, name, base_url, region, tags)        -- tags: 可出境 / 私有化
models(id, provider_id, name, price_in, price_out, rpm, tpm)
routes(alias, tenant_id NULL, candidates jsonb)   -- 租户可覆盖默认路由
tenant_quota(tenant_id, tpm, monthly_budget)
usage_log(ts, tenant_id, alias, model, prompt_tokens, completion_tokens,
          cost, latency_ms, status, trace_id)
```

**5. 关键流程（今天的代码）**

1. t=0 acme 请求：配额够，路由到 openai，成功。
2. t=1、t=2：openai 连续超时 2 次，每次都 Fallback 到 deepseek，用户无感；第 2 次失败后熔断器**跳闸 10 秒**。
3. t=3、t=5：openai 处于 open 状态，网关**直接跳过它**，不再浪费一次超时等待。
4. t=4 globex：本分钟已用 3000，再要 3000 超过 5000 的配额，**在网关就返回 429**，没有打到任何厂商。
5. t=16：冷却结束进入 half_open，放一个试探请求，又超时了，立即重新跳闸；t=61 再试探成功，恢复 closed。
6. 最后按实际调用的厂商价格算账单：acme 1.65 分、globex 0.75 分。

**流式请求的特殊点**：Fallback 只能在**第一个 chunk 发出之前**做，已经给用户输出了一半就不能再换模型（否则前后不一致），只能报错并让客户端决定是否重试。usage 在流的最后一个 chunk 里（OpenAI 要开 `stream_options.include_usage`），网关要边转发边累计，客户端中途断开也要按已生成的 token 计费。

**6. 扩展与故障**

- **网关本身高可用**：无状态多实例 + 负载均衡；Redis 挂了时限流降级为单机内存令牌桶（宁可略超限也不要全停）。
- **厂商整体故障**：熔断 + 多厂商 Fallback；关键业务配置"私有化模型兜底"。
- **某租户突发刷量**：租户 TPM 先挡住，月预算超了自动降级到便宜模型或拒绝（第 34 周）。
- **价格调整**：价格表带生效时间，计费按调用时刻的价格，历史账单不变。
- **合规**：路由时按租户的合规标签过滤候选模型，"不能出境"的租户永远不会路由到海外厂商。

**7. 面试官追问**

- "重试和 Fallback 有什么区别？"→ 重试是同一个模型再来一次，只对超时、429、5xx 这类临时错误；Fallback 是换模型，要考虑输出格式和能力差异，工具调用场景要确认备用模型支持 tools。
- "配额为什么要预扣？"→ 请求开始时不知道输出多少 token，不预扣会让并发请求一起超额；按 max_tokens 预扣、结束后按实际多退少补。
- "网关增加了多少时延？"→ 热路径全是内存和一次 Redis 调用，目标 P99 小于 10ms；用 Trace 单独统计网关耗时和厂商耗时。

**面试这样答：**模型网关是所有模型调用的唯一出口。请求先鉴权识别租户，用 Redis 令牌桶做租户 TPM 预检，按预估 token 预扣；再按别名路由到候选模型列表，结合成本、时延和合规标签选择；每个厂商有熔断器，连续失败就跳闸、冷却后半开试探，主模型不可用时 Fallback 到备用模型，流式请求只在首个 chunk 之前切换；各家协议统一成 OpenAI 格式；最后按实际 usage 异步写计费流水。网关本身无状态多实例部署，Redis 故障时限流降级为单机模式。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day260_model_gateway.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 260        # 打开这一天
node study-days/day.js 260 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day260_model_gateway.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class Breaker` |
| 14 | `def state()` |
| 19 | `def record()` |
| 29 | `class Gateway` |
| 36 | `def provider_call()` |
| 40 | `def chat()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 统一模型网关的请求主链路：租户配额预检 → 按别名路由 → 熔断 + Fallback → 统一响应 + 计费
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 4～6 行

```python
ROUTES = {"chat-default": ["openai:gpt-4o-mini", "deepseek:deepseek-chat"]}   # 业务只认别名
PRICE = {"openai": 0.15, "deepseek": 0.10}                 # 每 1K token 的价格（假数据，单位分）
FAIL_AT = {"openai": {2, 3, 4}}                             # 假厂商：openai 第 2～4 次调用超时
```

#### 第 3 段 · 原文件第 9～12 行

```python
@dataclass
class Breaker:
    fails: int = 0
    open_until: int = -1                                    # -1 表示从没跳过闸
```

#### 第 4 段 · 原文件第 14～17 行

```python
    def state(self, now: int) -> str:
        if now < self.open_until:
            return "open"
        return "half_open" if self.open_until >= 0 else "closed"
```

#### 第 5 段 · 原文件第 19～25 行

```python
    def record(self, ok: bool, now: int) -> None:
        if ok:                                              # 成功一次就恢复 closed
            self.fails, self.open_until = 0, -1
            return
        self.fails += 1
        if self.state(now) == "half_open" or self.fails >= 2:   # 连续失败 2 次 / 试探失败 → 跳闸 10 秒
            self.open_until, self.fails = now + 10, 0
```

#### 第 6 段 · 原文件第 28～34 行

```python
@dataclass
class Gateway:
    tpm: dict[str, int]                                     # 每个租户每分钟 token 上限
    used: dict[tuple[str, int], int] = field(default_factory=dict)
    breakers: dict[str, Breaker] = field(default_factory=dict)
    calls: dict[str, int] = field(default_factory=dict)
    bill: dict[str, float] = field(default_factory=dict)
```

#### 第 7 段 · 原文件第 36～38 行

```python
    def provider_call(self, provider: str) -> bool:
        self.calls[provider] = self.calls.get(provider, 0) + 1
        return self.calls[provider] not in FAIL_AT.get(provider, set())
```

#### 第 8 段 · 原文件第 40～55 行

```python
    def chat(self, now: int, tenant: str, alias: str, tokens: int) -> str:
        minute = (tenant, now // 60)
        if self.used.get(minute, 0) + tokens > self.tpm[tenant]:
            return "429 租户配额不足（没打到厂商）"
        tried = []
        for target in ROUTES[alias]:
            provider, model = target.split(":")
            br = self.breakers.setdefault(provider, Breaker())
            state = br.state(now)
            if state == "open":
                tried.append(f"{provider}熔断中")
                continue
            ok = self.provider_call(provider)
            br.record(ok, now)
            if ok:
                self.used[minute] = self.used.get(minute, 0) + tokens
```

#### 第 9 段 · 原文件第 56～59 行

```python
                self.bill[tenant] = self.bill.get(tenant, 0) + tokens / 1000 * PRICE[provider]
                return f"200 {model}" + (f"（{'，'.join(tried)}）" if tried else "")
            tried.append(f"{provider}{'试探' if state == 'half_open' else ''}超时")
        return "503 所有厂商不可用：" + "，".join(tried)
```

#### 第 10 段 · 原文件第 62～68 行

```python
gw = Gateway(tpm={"acme": 20_000, "globex": 5_000})
REQUESTS = [(0, "acme", 3000), (1, "acme", 3000), (2, "acme", 3000), (3, "globex", 3000),
            (4, "globex", 3000), (5, "acme", 3000), (16, "acme", 3000), (61, "globex", 3000)]
for now, tenant, tokens in REQUESTS:
    print(f"t={now:>2}s {tenant:<6} -> {gw.chat(now, tenant, 'chat-default', tokens)}")
print("openai 熔断器:", gw.breakers["openai"].state(61), "| 厂商调用次数:", dict(sorted(gw.calls.items())))
print("租户账单(分):", {k: round(v, 2) for k, v in sorted(gw.bill.items())})
```

### 参考输出（你的程序最后应该打印出这些）

```text
t= 0s acme   -> 200 gpt-4o-mini
t= 1s acme   -> 200 deepseek-chat（openai超时）
t= 2s acme   -> 200 deepseek-chat（openai超时）
t= 3s globex -> 200 deepseek-chat（openai熔断中）
t= 4s globex -> 429 租户配额不足（没打到厂商）
t= 5s acme   -> 200 deepseek-chat（openai熔断中）
t=16s acme   -> 200 deepseek-chat（openai试探超时）
t=61s globex -> 200 gpt-4o-mini
openai 熔断器: closed | 厂商调用次数: {'deepseek': 5, 'openai': 5}
租户账单(分): {'acme': 1.65, 'globex': 0.75}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，t=4 globex 的请求结果是？

- A. 200 deepseek-chat
- B. 429 租户配额不足（没打到厂商）
- C. 503 所有厂商不可用

<details><summary>答案与解析</summary>

**正确答案：B**。globex 本分钟已用 3000，再要 3000 超过 5000 的配额，网关直接拒绝，厂商调用次数不增加。

</details>

### 2. 先作答

# t=16 acme 请求时，openai 熔断器处于什么状态，结果是？

- A. closed，返回 gpt-4o-mini
- B. half_open，试探超时后 Fallback 到 deepseek-chat
- C. open，直接跳过

<details><summary>答案与解析</summary>

**正确答案：B**。t=2 跳闸到 t=12，t=16 冷却已过进入 half_open，试探调用失败立即重新跳闸，请求由 deepseek 完成。

</details>

### 3. 先作答

# 最后打印的厂商调用次数是？

- A. {'deepseek': 5, 'openai': 5}
- B. {'deepseek': 6, 'openai': 3}
- C. {'deepseek': 4, 'openai': 6}

<details><summary>答案与解析</summary>

**正确答案：A**。openai 被调用了 t=0、1、2、16、61 共 5 次（t=3、5 被熔断跳过）；deepseek 在 t=1、2、3、5、16 共 5 次。

</details>

### 4. 先作答

流式请求已经给用户输出了一半，主模型断开了，网关应该？

- A. 自动切到备用模型接着输出
- B. 不能再 Fallback，返回错误并按已生成 token 计费，由客户端决定是否重试
- C. 假装成功结束

<details><summary>答案与解析</summary>

**正确答案：B**。换模型接着输出会前后不一致，Fallback 只能在第一个 chunk 之前做。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 模型网关一次请求的主链路？</summary>

鉴权识别租户 → 租户配额预检（按预估 token 预扣）→ 别名路由（成本、时延、合规）→ 熔断判断 → 调用厂商，失败 Fallback → 统一 OpenAI 格式 → 按实际 usage 计费、多退少补。

</details>

<details><summary>2. 熔断器的三个状态？</summary>

closed 正常放行；连续失败达到阈值变 open，冷却期内直接跳过；冷却后 half_open 放一个试探请求，成功回 closed，失败立即回 open。

</details>

<details><summary>3. 流式请求和 Fallback 的关系？</summary>

只能在第一个 chunk 发出前 Fallback；已经输出的不能换模型；usage 在最后一个 chunk，客户端中途断开也要按已生成的 token 计费。

</details>

## 动手任务

1. 给今天的代码加"预扣 + 多退少补"：请求按 max_tokens=4000 预扣配额，成功后按实际 tokens 退回差额；打印 globex 在 t=4 是否还会被拒。
2. 加一个合规标签：globex 只能用"国内厂商"，路由时过滤掉 openai，打印 globex 的请求都去了哪。
3. 在 `docs/system-design/model-gateway.md` 写下 YokeAgent M11 的网关和今天设计的差距（至少 3 条）以及补齐计划。

交付：修改后的代码输出、差距清单。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练系统设计题"设计统一模型网关"，下面是我的架构、主链路和熔断 / Fallback 设计（粘贴）。请你扮演 AI 平台组的面试官：先追问容量（长连接数、网关时延预算），再追问可靠性（重试和 Fallback 的边界、流式中途失败、Redis 挂了限流怎么办），最后追问计费和合规（预扣、对账、数据不出境）。每次只问一个问题，我答完你只指出遗漏点，不直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 260 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day259](../Day259/README.md) ｜ [总目录](../INDEX.md) ｜ [Day261 →](../Day261/README.md)
