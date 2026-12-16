# Day 250 · 密钥管理与审计日志

> 第 36 周 · 安全与沙箱 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-27（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计 Agent 的密钥流转：模型和日志里只出现 secret:// 引用，执行时按工具授权注入短期凭据；能写出统一脱敏和哈希链审计日志，并证明篡改能被发现

**为什么值得学**："API Key 放哪、模型会不会把密钥说出去、出了事怎么追责"是平台岗面试的固定题；YokeAgent 要接 GitHub、邮箱、各家模型，密钥一旦进了上下文就可能被注入偷走

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 250`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 250 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 250 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 250 天：密钥管理与审计日志」，阶段目标：能设计 Agent 的密钥流转：模型和日志里只出现 secret:// 引用，执行时按工具授权注入短期凭据；能写出统一脱敏和哈希链审计日志，并证明篡改能被发现。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Agent 平台密钥管理的原则？
2. 审计日志怎么防篡改？
3. 发现密钥泄露怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Secret Broker 密钥代理 | Runtime 里唯一能接触明文密钥的组件。模型只看到 secret://github_token 这样的引用，执行工具时才由它换成真值 |
| Vault / KMS | 专门存密钥的服务（HashiCorp Vault、阿里云 KMS / 凭据管家、AWS Secrets Manager），带权限控制、轮换和访问日志 |
| 短期凭据 | 有效期以分钟、小时计的 token，比如 GitHub App 安装 token（1 小时）、云厂商 STS 临时凭证。泄露了也很快失效 |
| 脱敏 Redaction | 写日志、Trace、审计之前把密钥、手机号等敏感内容替换掉 |
| 审计日志 Audit Log | 记录"谁在什么时候用什么权限做了什么、结果如何"，只追加不修改，用来追责 |
| 哈希链 | 每条记录带上一条的哈希，改了任何一条，后面的哈希都对不上。和区块链、Git 提交的原理一样 |

**结论**：密钥管理的核心是一句话：**密钥永远不进模型上下文**。模型能看到的东西都可能被注入攻击要求它"复述出来"，所以模型只拿引用，执行层按"这个工具能用哪把钥匙"注入真值，日志里再统一脱敏。审计日志解决事后追责，要做到"能证明没被改过"。

**1. 密钥流转全景**

```
模型生成：git_push(repo="yoke/agent", token="secret://github_token")
   │  模型只知道引用名，不知道真值
   ▼
Secret Broker：查授权表 GRANTS[git_push] 包含 github_token？
   │  是 → 从 Vault 取（或现场签发 1 小时的 GitHub App token）
   │  否 → 拒绝，并写审计日志
   ▼
工具执行：真值只出现在这次 HTTP 请求头里，用完即丢
   ▼
日志 / Trace / 审计：统一过 redact()，只留 ghp_*** 这样的前缀
```

今天代码的结果：git_push 拿到 github_token，日志里显示 `Bearer ghp_***`；web_fetch 也想用 github_token，没有授权，被拒绝并记进审计日志。web_fetch 会访问外部网页，如果它能带上 GitHub token，一次注入就能把 token 发给攻击者。

**2. 存在哪里**

| 做法 | 评价 |
| --- | --- |
| 写在代码或 .env 提交到 Git | 绝对禁止，Git 历史删不干净 |
| 环境变量注入到 Runtime | 可以用于平台自己的密钥，但**不能透传给沙箱**（第 248 天清空环境变量的原因） |
| 数据库里加密存用户的第三方 token | 用 KMS 的数据密钥做信封加密，数据库里只有密文 |
| Vault 动态密钥 / 短期凭据 | 最好：每次现场签发，自动过期，有访问日志 |

前端类比：这和"前端代码里不能放 API Key、要走 BFF 代理"是同一个道理。浏览器是不可信环境，模型上下文也是。

**3. 统一脱敏**：所有出口（日志 handler、Trace 导出、审计、返回给前端的错误信息）都经过同一个 `redact()`，不要指望每个开发者记得手动处理。规则至少覆盖：已知格式的 key（`sk-`、`ghp_`、`AKIA`）、Authorization 头、JWT、手机号、身份证号。还有一个更可靠的办法：Broker 知道自己发出去了哪些真值，可以在输出里**精确查找这些值**并替换，不依赖正则。

**4. 审计日志要防篡改**

- **记什么**：时间、actor（user:xxx 或 agent:xxx，代表谁）、tenant、run_id、动作、使用的权限 / 密钥名、结果（ok / denied / error）、审批人。不记密钥真值。
- **只追加**：数据库账号只给 INSERT 权限，不给 UPDATE / DELETE。
- **哈希链**：每条记录的 hash = sha256(本条内容 + 上一条 hash)。今天代码把第 2 条的 denied 改成 ok，校验立刻报"第 2 条被篡改"。
- **锚定**：有数据库写权限的人可以把整条链重新算一遍。所以要定期把最新 hash 写到别处（对象存储的 Object Lock / WORM、另一个账号的库、甚至发到群里），或者用 KMS 里的密钥做 HMAC，改的人拿不到密钥就算不出合法的 hash。

**5. 轮换和泄露处理**：密钥要能随时轮换而不停服（同时支持新旧两把，切换完再废旧的）。一旦发现泄露：立即吊销、轮换、查审计日志看被用了几次、做了什么。这也是为什么审计日志里要记"用了哪把钥匙"。

**6. 常见坑**

- 把 API Key 放进系统提示，让模型"调用时带上"。
- 工具报错把完整请求（含 Authorization 头）原样回传给模型，模型又写进了最终回答。
- Trace 里记录了 HTTP 请求头，Langfuse 里人人可见。下周的 Trace 也要走同一个脱敏函数。
- 审计日志和业务日志混在一起，按天清理时把审计也删了。审计要单独存，保留期按合规要求定。

**面试这样答：**我的原则是密钥永远不进模型上下文。模型只生成 secret:// 引用，执行时由 Secret Broker 按工具授权表判断这个工具能不能用这把钥匙，能用才从 Vault 取或现场签发短期 token，真值只出现在那次请求里。所有出口统一脱敏，Broker 还会按发出去的真值做精确替换。审计日志记录谁、代表哪个用户、用了什么权限、结果如何，只追加，用哈希链防篡改，并定期把最新哈希锚定到 WORM 存储或用 KMS 密钥做 HMAC，防止有库权限的人整条重算。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day201_secrets_audit.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 250        # 打开这一天
node study-days/day.js 250 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day201_secrets_audit.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def resolve_secret()` |
| 20 | `def redact()` |
| 24 | `class AuditLog` |
| 25 | `def __init__()` |
| 28 | `def append()` |
| 34 | `def verify()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 密钥管理：模型只看到 secret:// 引用，执行时由 Broker 按工具授权注入；日志统一脱敏；审计日志用哈希链防篡改
import hashlib
import json
import re
```

#### 第 2 段 · 原文件第 6～7 行

```python
VAULT = {"github_token": "ghp_demo1234567890abcdef", "openai_key": "sk-demo-abcdefghijklmnop"}  # 假值，模拟 Vault
GRANTS = {"git_push": {"github_token"}, "llm_call": {"openai_key"}}  # 哪个工具能用哪把钥匙
```

#### 第 3 段 · 原文件第 10～14 行

```python
def resolve_secret(tool: str, ref: str) -> str:
    name = ref.removeprefix("secret://")
    if name not in GRANTS.get(tool, set()):
        raise PermissionError(f"{tool} 无权使用 {name}")
    return VAULT[name]
```

#### 第 4 段 · 原文件第 17 行

```python
SECRET_RE = re.compile(r"(ghp_[A-Za-z0-9]{8,}|sk-[A-Za-z0-9-]{8,})")
```

#### 第 5 段 · 原文件第 20～21 行

```python
def redact(text: str) -> str:
    return SECRET_RE.sub(lambda m: m.group(0)[:4] + "***", text)
```

#### 第 6 段 · 原文件第 24～26 行

```python
class AuditLog:
    def __init__(self) -> None:
        self.rows: list[dict] = []
```

#### 第 7 段 · 原文件第 28～32 行

```python
    def append(self, actor: str, action: str, result: str) -> None:
        prev = self.rows[-1]["hash"] if self.rows else "0" * 64
        row = {"seq": len(self.rows) + 1, "actor": actor, "action": redact(action), "result": result, "prev": prev}
        row["hash"] = hashlib.sha256(json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        self.rows.append(row)
```

#### 第 8 段 · 原文件第 34～42 行

```python
    def verify(self) -> str:
        prev = "0" * 64
        for r in self.rows:
            body = {k: v for k, v in r.items() if k != "hash"}
            digest = hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
            if r["prev"] != prev or r["hash"] != digest:
                return f"第 {r['seq']} 条被篡改"
            prev = r["hash"]
        return f"完整，共 {len(self.rows)} 条"
```

#### 第 9 段 · 原文件第 45～52 行

```python
log = AuditLog()
for tool, ref in [("git_push", "secret://github_token"), ("web_fetch", "secret://github_token")]:
    try:
        token = resolve_secret(tool, ref)
        log.append("agent:yoke-dev", f"{tool} 使用 {ref}，Authorization: Bearer {token}", "ok")
    except PermissionError as e:
        log.append("agent:yoke-dev", f"{tool} 申请 {ref}", f"denied: {e}")
log.append("user:polarbear", "审批通过 run-42 的 send_email", "ok")
```

#### 第 10 段 · 原文件第 54～58 行

```python
for r in log.rows:
    print(r["seq"], r["actor"], r["action"], "|", r["result"], "|", r["hash"][:12])
print("校验:", log.verify())
log.rows[1]["result"] = "ok"   # 有人想把"被拒绝"改成"成功"，掩盖越权
print("篡改后校验:", log.verify())
```

### 参考输出（你的程序最后应该打印出这些）

```text
1 agent:yoke-dev git_push 使用 secret://github_token，Authorization: Bearer ghp_*** | ok | 7d0c1b534720
2 agent:yoke-dev web_fetch 申请 secret://github_token | denied: web_fetch 无权使用 github_token | 9a8d3db733f2
3 user:polarbear 审批通过 run-42 的 send_email | ok | 9b25dd1785eb
校验: 完整，共 3 条
篡改后校验: 第 2 条被篡改
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，第 2 条审计记录的结果是？

- A. ok
- B. denied: web_fetch 无权使用 github_token
- C. 没有第 2 条

<details><summary>答案与解析</summary>

**正确答案：B**。GRANTS 里 web_fetch 没有任何密钥授权，resolve_secret 抛 PermissionError，被拒绝的申请也要记审计。

</details>

### 2. 先作答

# 把第 2 条的 result 改成 "ok" 之后，verify() 输出？

- A. 完整，共 3 条
- B. 第 2 条被篡改
- C. 第 3 条被篡改

<details><summary>答案与解析</summary>

**正确答案：B**。第 2 条内容变了，重新计算的 hash 和存的 hash 对不上，在第 2 条就发现了。

</details>

### 3. 先作答

有数据库写权限的内部人员把第 2 条改了，并把第 2、3 条的 hash 全部重新算好写回。哈希链还能发现吗？

- A. 能，哈希链不可能被伪造
- B. 不能，除非最新 hash 定期锚定到别处，或者 hash 用只有 KMS 能用的密钥做 HMAC
- C. 能，因为 sha256 很安全

<details><summary>答案与解析</summary>

**正确答案：B**。普通 sha256 谁都能算。要么把链头锚定到改不了的地方，要么用 HMAC 让伪造者算不出合法值。

</details>

### 4. 先作答

以下哪种做法会让密钥进入模型上下文？

- A. 工具参数里写 secret://openai_key
- B. 工具报错时把完整的请求头原样作为 tool 结果回传
- C. Broker 在执行时注入 Authorization 头

<details><summary>答案与解析</summary>

**正确答案：B**。错误信息也是工具结果，会进上下文和 Trace。返回给模型之前必须脱敏。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 平台密钥管理的原则？</summary>

密钥不进模型上下文：模型只用 secret:// 引用，执行层按工具授权注入真值，优先短期凭据；所有出口统一脱敏。

</details>

<details><summary>2. 审计日志怎么防篡改？</summary>

只追加（库账号只给 INSERT），哈希链串起每条记录，并定期把链头锚定到 WORM 存储或用 KMS 密钥做 HMAC。

</details>

<details><summary>3. 发现密钥泄露怎么处理？</summary>

立即吊销和轮换，查审计日志确认被用了几次、做了什么，修复泄露路径（通常是日志、Trace 或错误回传）。

</details>

## 动手任务

运行今天的代码，然后：① 给 `SECRET_RE` 补上手机号和 `Authorization: Bearer xxx` 的规则，加一条包含手机号的审计记录验证；② 把 hash 改成 `hmac.new(KEY, ...)`，KEY 从环境变量读（不要写死在代码里），再演示"整条重算"攻击在没有 KEY 时失败；③ 写一个 `redact_exact(text, issued)`：按 Broker 发出过的真值精确替换，处理正则漏掉的格式。交付：代码 + 运行输出，以及一段话说明 YokeAgent 的审计日志表结构。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我设计了 YokeAgent 的密钥流转（secret:// 引用 + Secret Broker + 工具授权表）和哈希链审计日志（粘贴代码和设计）。请你扮演公司的安全负责人做评审，从"密钥会通过哪些路径泄露（上下文、错误回传、日志、Trace、沙箱环境变量）"和"审计日志能不能被内部人员篡改"两个方向逐个追问。每次只问一个问题，等我回答后指出漏洞，不要直接给完整方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 250 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day249](../Day249/README.md) ｜ [总目录](../INDEX.md) ｜ [Day251 →](../Day251/README.md)
