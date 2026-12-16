# Day 225 · JWT 签发与校验

> 第 33 周 · 鉴权与 Redis ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-02（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用标准库手写 HS256 JWT 的签发和校验，说清三段结构、过期和吊销怎么做

**为什么值得学**：登录鉴权是后端面试必考题；YokeAgent 的每个 API 请求都靠 JWT 识别"你是谁、属于哪个租户、什么角色"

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
- `node study-days/day.js 225`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 225 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 225 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 225 天：JWT 签发与校验」，阶段目标：能用标准库手写 HS256 JWT 的签发和校验，说清三段结构、过期和吊销怎么做。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. JWT 的结构和签名原理？
2. JWT 签出去之后怎么让它失效？
3. HS256 和 RS256 怎么选？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| JWT | JSON Web Token，一串用点分成三段的字符串，服务端签名后发给客户端，之后每次请求带上它证明身份 |
| Claim 声明 | payload 里的一个字段，比如 sub（用户 id）、exp（过期时间）、自定义的 tid（租户 id） |
| HMAC / HS256 | 用同一把密钥做"带钥匙的哈希"，签名和校验用同一个 secret |
| RS256 | 私钥签名、公钥校验的非对称算法，别的服务只拿公钥就能验 |
| base64url | 把 base64 里的 + / 换成 - _，并去掉末尾 =，适合放进 URL 和 Header |
| access / refresh token | 短命的通行证（15 分钟）+ 长命的续期凭证（7 天），类似前端的"静默刷新登录态" |

**结论**：JWT = `base64url(header).base64url(payload).base64url(签名)`。签名只保证**没被改过**，不保证**别人看不见**；服务端不存状态，所以天然好扩容，代价是**签出去就收不回**，要靠短过期 + 黑名单解决。

**1. 三段长什么样**

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9     ← header：{"alg":"HS256","typ":"JWT"}
.eyJzdWIiOiJ1XzEiLCJ0aWQiOiJ0X2FjbWUi...  ← payload：{"sub":"u_1","tid":"t_acme","exp":...}
.Xk3...                                    ← HMAC-SHA256(secret, "header.payload")
```

- payload 只是**编码**，任何人 base64 解一下就能看到内容，所以**不要放密码、手机号、API Key**。
- 签名 = 用 secret 对前两段做 HMAC。攻击者改了 payload（比如 member 改成 admin），没有 secret 就算不出新签名，校验必然失败。

**2. 校验顺序（今天代码里的 verify 就是这个顺序）**

1. 拆成三段，段数不对直接拒绝。
2. **算法白名单**：只认服务端约定的 HS256。历史上出过 `alg: none` 漏洞：攻击者把 header 改成 none、删掉签名，糊涂的库就跳过校验了。
3. 重新计算签名，用 `hmac.compare_digest` 做常量时间比较，防止按响应耗时逐字节猜签名（时序攻击）。
4. 检查 `exp`（过期）、`nbf`（生效时间），需要时再查 `iss`（签发方）、`aud`（给谁用）。
5. 业务检查：用户是否被禁用、token 是否在黑名单里。

**3. JWT 和 Session 怎么选**

|  | Session + Cookie | JWT |
| --- | --- | --- |
| 状态存哪 | 服务端（Redis）存会话，客户端只拿 session_id | 信息在 token 里，服务端不存 |
| 扩容 | 多台机器要共享 Session 存储 | 任何一台拿 secret 就能验 |
| 踢人下线 | 删掉 Session 立即生效 | 要等过期，或额外做黑名单 |
| 适合 | 传统 Web、强管控后台 | 前后端分离、多服务、移动端、给 Worker 回调用 |

**4. 过期和吊销的标准方案**

- **双 token**：access token 15 分钟，refresh token 7 天。access 过期后前端用 refresh 换新的（类似 axios 拦截器里 401 后静默刷新再重放请求）。
- **refresh 轮换**：每次刷新都发新 refresh、作废旧的；发现旧 refresh 被再次使用，说明被盗，直接作废这个用户的全部 token。
- **黑名单**：退出登录时把 token 的 `jti` 写进 Redis，TTL 设成 token 剩余有效期，到期自动清理。
- **token_version**：用户表存一个版本号并写进 token，改密码时版本号 +1，旧 token 全部失效。

**5. HS256 还是 RS256**：单体或少量服务共享一个 secret 用 HS256 最简单；签发方和校验方是不同团队、或者要给第三方验证时用 RS256，校验方只拿公钥，私钥不外泄。secret 至少 32 字节，放环境变量，不进 Git。

**6. 前端存哪**：放 localStorage 怕 XSS 偷走；放 httpOnly + Secure + SameSite 的 Cookie，JS 读不到，但要防 CSRF（SameSite=Lax 能挡掉大部分）。管理后台推荐 httpOnly Cookie，API 给脚本调用时用 `Authorization: Bearer`。

**7. 项目里用 pyjwt（今天的手写版只是为了看懂原理）**

```
import jwt  # pip 包名是 pyjwt
token = jwt.encode({"sub": "u_1", "tid": "t_acme", "exp": now + 900}, SECRET, algorithm="HS256")
claims = jwt.decode(token, SECRET, algorithms=["HS256"])   # algorithms 必须显式写，不写直接报 DecodeError
# 过期抛 jwt.ExpiredSignatureError，签名错抛 jwt.InvalidSignatureError，都是 jwt.PyJWTError 的子类

# FastAPI 里做成依赖，路由写 user = Depends(current_user) 就拿到当前用户
oauth2 = OAuth2PasswordBearer(tokenUrl="/login")
def current_user(token: str = Depends(oauth2)) -> dict:
    try:
        return jwt.decode(token, SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "token 无效或已过期")
```

**8. 顺带一句密码**：密码存 **argon2 / bcrypt** 哈希（库用 `pwdlib` 或 `bcrypt`），它们自带盐、故意算得慢，抗暴力破解。不要用 md5 / sha256 直接哈希。

**在 YokeAgent 里**：payload 放 `sub`、`tid`、`role`，后面的 RBAC 和租户隔离都从这里取值；Worker 回调 API 时也带一个短期 token。

**面试这样答：**JWT 由 header、payload、签名三段组成，签名是用密钥对前两段做 HMAC 或 RSA 签名，只防篡改不防查看，所以 payload 不放敏感信息。校验时先锁定算法白名单防 alg=none，再常量时间比对签名，最后检查 exp 等声明。它无状态、好扩容，缺点是无法主动失效，我用 15 分钟 access + 可轮换的 refresh token，退出登录把 jti 放进 Redis 黑名单，改密码靠 token_version 让旧 token 全部失效。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day43_jwt_hs256.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 225        # 打开这一天
node study-days/day.js 225 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day43_jwt_hs256.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def b64url()` |
| 15 | `def b64url_decode()` |
| 19 | `def sign()` |
| 28 | `def verify()` |
| 52 | `# 1.` |
| 56 | `# 2.` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 用标准库手写 HS256 JWT：签发 + 校验（pyjwt 帮你做的就是这些事）
import base64
import hashlib
import hmac
import json
```

#### 第 2 段 · 原文件第 7 行

```python
SECRET = b"dev-only-secret-change-me-32-bytes!"  # 真实项目从环境变量读
```

#### 第 3 段 · 原文件第 10～12 行

```python
def b64url(data: bytes) -> str:
    # JWT 用 base64url：+/ 换成 -_，去掉末尾的 =
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()
```

#### 第 4 段 · 原文件第 15～16 行

```python
def b64url_decode(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
```

#### 第 5 段 · 原文件第 19～25 行

```python
def sign(payload: dict, now: int, ttl: int = 900) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    body = {**payload, "iat": now, "exp": now + ttl}
    seg = lambda d: b64url(json.dumps(d, separators=(",", ":")).encode())
    signing_input = f"{seg(header)}.{seg(body)}"
    sig = hmac.new(SECRET, signing_input.encode(), hashlib.sha256).digest()
    return f"{signing_input}.{b64url(sig)}"
```

#### 第 6 段 · 原文件第 28～42 行

```python
def verify(token: str, now: int) -> dict:
    try:
        h, p, s = token.split(".")
    except ValueError:
        raise ValueError("格式错误：必须是三段")
    header = json.loads(b64url_decode(h))
    if header.get("alg") != "HS256":  # 只认服务端指定的算法，防 alg=none 攻击
        raise ValueError(f"不接受的算法 {header.get('alg')}")
    expected = hmac.new(SECRET, f"{h}.{p}".encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(expected, b64url_decode(s)):  # 常量时间比较，防时序攻击
        raise ValueError("签名不匹配")
    claims = json.loads(b64url_decode(p))
    if now >= claims["exp"]:
        raise ValueError("token 已过期")
    return claims
```

#### 第 7 段 · 原文件第 45～50 行

```python
NOW = 1_700_000_000  # 注入固定时钟，输出可复现
token = sign({"sub": "u_1", "tid": "t_acme", "role": "member"}, now=NOW)
print("段数:", len(token.split(".")))
print("header:", b64url_decode(token.split(".")[0]).decode())
print("payload:", b64url_decode(token.split(".")[1]).decode())
print("校验通过:", verify(token, now=NOW + 60)["sub"])
```

#### 第 8 段 · 原文件第 52～55 行

```python
# 1. 篡改 payload：把 member 改成 admin，签名对不上
h, p, s = token.split(".")
forged = json.loads(b64url_decode(p)) | {"role": "admin"}
fake = f"{h}.{b64url(json.dumps(forged, separators=(',', ':')).encode())}.{s}"
```

#### 第 9 段 · 原文件第 56～69 行

```python
# 2. alg=none：去掉签名，假装不需要校验
none_h = b64url(json.dumps({"alg": "none", "typ": "JWT"}).encode())
cases = {
    "篡改角色": (fake, NOW + 60),
    "alg=none": (f"{none_h}.{p}.", NOW + 60),
    "过期 16 分钟后": (token, NOW + 960),
    "乱传字符串": ("abc", NOW),
}
for name, (t, at) in cases.items():
    try:
        verify(t, now=at)
        print(name, "-> 竟然通过了")
    except ValueError as e:
        print(name, "->", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
段数: 3
header: {"alg":"HS256","typ":"JWT"}
payload: {"sub":"u_1","tid":"t_acme","role":"member","iat":1700000000,"exp":1700000900}
校验通过: u_1
篡改角色 -> 签名不匹配
alg=none -> 不接受的算法 none
过期 16 分钟后 -> token 已过期
乱传字符串 -> 格式错误：必须是三段
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
import base64
print(base64.urlsafe_b64encode(b"\xfb\xff").rstrip(b"="))
```

- A. b'+/8='
- B. b'-_8'
- C. b'-_8='

<details><summary>答案与解析</summary>

**正确答案：B**。urlsafe 版把 + / 换成 - _，JWT 还会去掉末尾的 =，所以得到 -_8。

</details>

### 2. 先作答

拿到一个 JWT，不知道 secret，能看到 payload 里的内容吗？

- A. 不能，内容是加密的
- B. 能，base64url 解码就能看到
- C. 只能看到 header

<details><summary>答案与解析</summary>

**正确答案：B**。JWT 默认只签名不加密，payload 谁都能解码，所以不能放敏感信息。

</details>

### 3. 看代码，猜输出

```python
token = jwt.encode({"sub": "u1"}, key, algorithm="HS256")
jwt.decode(token, key)   # pyjwt 2.x，没写 algorithms
```

- A. 正常返回 {'sub': 'u1'}
- B. 抛 DecodeError，要求必须传 algorithms
- C. 自动按 header 里的 alg 校验

<details><summary>答案与解析</summary>

**正确答案：B**。pyjwt 2 起强制显式指定 algorithms，就是为了防止按 token 自带的 alg 校验被绕过。

</details>

### 4. 先作答

用户改了密码，想让他之前签出的所有 JWT 立即失效，最省事的办法？

- A. 换掉全站的 secret
- B. 用户表存 token_version 写进 token，改密码时 +1，校验时比对
- C. 什么都不做，等它自然过期

<details><summary>答案与解析</summary>

**正确答案：B**。换 secret 会把所有用户踢下线；token_version 只影响这一个用户，校验时多查一次用户表或缓存。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. JWT 的结构和签名原理？</summary>

header.payload.signature 三段 base64url；签名是用密钥对前两段做 HMAC（或 RSA 私钥签名），只防篡改不加密。

</details>

<details><summary>2. JWT 签出去之后怎么让它失效？</summary>

短过期的 access + 可轮换的 refresh；退出时把 jti 写进 Redis 黑名单（TTL = 剩余有效期）；改密码用 token_version 让旧 token 全部失效。

</details>

<details><summary>3. HS256 和 RS256 怎么选？</summary>

HS256 签名校验共用一个 secret，适合单体或内部服务；RS256 私钥签公钥验，校验方不需要私钥，适合多团队或第三方校验。

</details>

## 动手任务

在 `yoke-agent/playground/day43/` 运行今天的代码，然后：① 给 `sign` 加一个 `jti`（用 `secrets.token_hex(8)`）；② 写一个 `revoke(jti, exp)` 把 jti 放进一个 dict 当黑名单，`verify` 里检查黑名单；③ 给 `verify` 加 `aud` 检查，aud 不等于 `"yoke-api"` 就拒绝。交付：代码 + 运行输出截图，输出里能看到"已吊销"和"aud 不匹配"两种失败。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用 Python 标准库手写了 JWT 的签发和校验，下面是代码（粘贴）。请你扮演安全方向的面试官：先让我解释每一步校验为什么要做、顺序能不能换；再问我 2 个攻击场景（比如 alg=none、密钥泄露）我该怎么应对。一次只问一个问题，等我回答后再点评，不要直接给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 225 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day224](../Day224/README.md) ｜ [总目录](../INDEX.md) ｜ [Day226 →](../Day226/README.md)
