# Day 048 · 项目 M7：用户、JWT 与 RBAC

> 第 7 周 · 鉴权与 Redis ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-30（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M7：给 YokeAgent 加上注册登录、JWT 鉴权、管理员 / 成员角色、多租户隔离，用 Redis 做缓存和登录限流

**为什么值得学**：从这周起 YokeAgent 不再是"谁都能调"的接口，鉴权 + 租户隔离 + 限流是企业级平台的门槛，也是简历上"企业级"三个字的底气

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M7 里多租户隔离放在哪一层，为什么？
2. 登录限流怎么实现？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M7：用户、JWT 与 RBAC**。技术栈：FastAPI + pyjwt + argon2 / bcrypt + Redis。下面 7 步按顺序做，每步都能单独提交一次。

**第 1 步：建表和迁移（25 分钟）**

```
tenants(id, name, created_at)
users(id, tenant_id FK, email UNIQUE, password_hash, role CHECK (role IN ('admin','member')), created_at)
-- agents / tasks / runs 表都已经有 tenant_id，没有就补一个迁移，并建 (tenant_id, id) 联合索引
```

用 Alembic 生成迁移并 upgrade / downgrade 各跑一遍。**坑**：给已有数据的表加 NOT NULL 的 tenant_id，要先加可空列、回填默认租户、再改成 NOT NULL。

**第 2 步：密码哈希（20 分钟）**

```
from pwdlib import PasswordHash          # uv add "pwdlib[argon2]"
password_hash = PasswordHash.recommended()  # 默认 argon2
hashed = password_hash.hash("明文密码")
ok = password_hash.verify("明文密码", hashed)
```

**验收点**：数据库里看不到明文。**坑**：登录失败统一返回"用户名或密码错误"，不要分别提示"用户不存在"和"密码错误"，否则可以被用来枚举账号。

**第 3 步：签发和校验 JWT（30 分钟）**

- `POST /auth/register`：创建租户和第一个 admin 用户；`POST /auth/login`：校验密码，返回 access token（15 分钟），payload 放 `sub / tid / role / exp`。
- `current_user` 依赖：`jwt.decode(token, SECRET, algorithms=["HS256"])`，捕获 `jwt.PyJWTError` 返回 401。
- secret 从环境变量 `JWT_SECRET` 读，启动时长度不足 32 字节就报错退出。

**第 4 步：RBAC（20 分钟）**：写 `require_perm("agent:delete")` 依赖工厂，admin 有全部权限，member 只能读写自己租户的 Agent、不能删除、不能管理用户。

**第 5 步：租户隔离放在 repository 层（30 分钟）**

```
class AgentRepo:
    def __init__(self, session: AsyncSession, tenant_id: str):
        self.s, self.tid = session, tenant_id
    async def get(self, agent_id: str) -> Agent | None:
        stmt = select(Agent).where(Agent.id == agent_id, Agent.tenant_id == self.tid)
        return await self.s.scalar(stmt)

def get_agent_repo(user = Depends(current_user), session = Depends(get_session)) -> AgentRepo:
    return AgentRepo(session, user["tid"])      # 路由拿到的 repo 已经绑定了租户
```

这就是 M7 面试讲法里说的"统一加 tenant_id 条件，避免某个接口漏写"。跨租户访问返回 404。

**第 6 步：Redis 缓存 Agent 详情（25 分钟）**：docker compose 加一个 `redis:7-alpine` 服务。详情接口走 Cache-Aside，key 为 `yoke:agent:{tenant_id}:{id}`（**key 里带租户**，防止缓存层串数据），TTL 300 秒加随机抖动；修改和删除接口**先提交事务再删缓存**。

**第 7 步：登录限流 + 测试（30 分钟）**

- 登录接口按 IP（加上用户名更好）每分钟 5 次：`INCR yoke:rl:login:{ip}`，返回值为 1 时 `EXPIRE 60`，大于 5 返回 429 和 `Retry-After`。
- 测试至少覆盖：无 token 401、伪造 token 401、member 删除 403、跨租户读 404、修改后缓存失效、第 6 次登录 429。测试里 Redis 用 fakeredis 或依赖覆盖（`app.dependency_overrides`）换成内存实现。

下面的代码是整个闭环的**最小可运行版本**（内存代替 PostgreSQL 和 Redis），先跑通它理解流程，再搬进你的分层结构里。

**常见坑汇总**：algorithms 参数没写；把 tenant_id 从请求体里取；缓存 key 不带租户；改库后删缓存写在事务提交之前（事务回滚了缓存却删了，问题不大；反过来先删缓存再提交，期间的读会回填旧值）；限流 key 忘了设过期，用户被永久锁死。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day48_m7_auth.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 48        # 打开这一天
node study-days/day.js 48 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 --with pyjwt==2.15.1 --with pydantic==2.14.4 python day48_m7_auth.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `def hash_pw()` |
| 22 | `class Login` |
| 27 | `def login()` |
| 38 | `def current_user()` |
| 45 | `def get_agent()` |
| 54 | `def rename()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～8 行

```python
# M7 最小闭环：登录签 JWT → 依赖注入取当前用户 → 租户隔离 → 登录限流 429 → 详情缓存与失效
import hashlib, os, time, warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
import jwt
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.security import OAuth2PasswordBearer
from fastapi.testclient import TestClient
from pydantic import BaseModel
```

#### 第 2 段 · 原文件第 10～20 行

```python
SECRET = "dev-only-secret-change-me-32-bytes!"  # 真实项目：os.environ["JWT_SECRET"]
def hash_pw(pw: str, salt: bytes) -> bytes:  # 演示用标准库 scrypt，项目里用 argon2 / bcrypt
    return hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1)
SALT = os.urandom(16)
USERS = {"alice": {"id": "u1", "tid": "acme", "role": "member", "pw": hash_pw("pw-alice", SALT)},
         "eve": {"id": "u9", "tid": "globex", "role": "admin", "pw": hash_pw("pw-eve", SALT)}}
AGENTS = {"a1": {"tid": "acme", "name": "客服助手"}}
CACHE: dict[str, dict] = {}       # 代替 Redis；key = agent:{id}
LOGIN_HITS: dict[str, int] = {}   # 代替 Redis INCR + EXPIRE 60 的固定窗口计数
app = FastAPI()
oauth2 = OAuth2PasswordBearer(tokenUrl="/login")
```

#### 第 3 段 · 原文件第 22～24 行

```python
class Login(BaseModel):
    username: str
    password: str
```

#### 第 4 段 · 原文件第 26～36 行

```python
@app.post("/login")
def login(body: Login, request: Request):
    ip = request.client.host
    LOGIN_HITS[ip] = LOGIN_HITS.get(ip, 0) + 1
    if LOGIN_HITS[ip] > 5:
        raise HTTPException(429, "登录太频繁，请 1 分钟后再试")
    u = USERS.get(body.username)
    if not u or u["pw"] != hash_pw(body.password, SALT):
        raise HTTPException(401, "用户名或密码错误")  # 不区分"用户不存在"和"密码错"
    claims = {"sub": u["id"], "tid": u["tid"], "role": u["role"], "exp": int(time.time()) + 900}
    return {"access_token": jwt.encode(claims, SECRET, algorithm="HS256")}
```

#### 第 5 段 · 原文件第 38～42 行

```python
def current_user(token: str = Depends(oauth2)) -> dict:
    try:
        return jwt.decode(token, SECRET, algorithms=["HS256"])  # algorithms 必须显式写
    except jwt.PyJWTError:
        raise HTTPException(401, "token 无效或已过期")
```

#### 第 6 段 · 原文件第 44～51 行

```python
@app.get("/agents/{aid}")
def get_agent(aid: str, user: dict = Depends(current_user)):
    hit = f"agent:{aid}" in CACHE
    row = CACHE.get(f"agent:{aid}") or AGENTS.get(aid)
    if not row or row["tid"] != user["tid"]:
        raise HTTPException(404, "Agent 不存在")  # 跨租户也返回 404
    CACHE[f"agent:{aid}"] = row
    return {"name": row["name"], "cache_hit": hit}
```

#### 第 7 段 · 原文件第 53～58 行

```python
@app.patch("/agents/{aid}")
def rename(aid: str, name: str, user: dict = Depends(current_user)):
    get_agent(aid, user)
    AGENTS[aid] = {**AGENTS[aid], "name": name}
    CACHE.pop(f"agent:{aid}", None)  # 先更新库，再删缓存
    return {"ok": True}
```

#### 第 8 段 · 原文件第 60～71 行

```python
c = TestClient(app)
tok = lambda u, p: c.post("/login", json={"username": u, "password": p}).json()["access_token"]
alice, eve = {"Authorization": f"Bearer {tok('alice', 'pw-alice')}"}, {"Authorization": f"Bearer {tok('eve', 'pw-eve')}"}
print("无 token:", c.get("/agents/a1").status_code)
print("伪造 token:", c.get("/agents/a1", headers={"Authorization": "Bearer x.y.z"}).status_code)
print("alice 读 a1:", c.get("/agents/a1", headers=alice).json())
print("alice 再读 a1:", c.get("/agents/a1", headers=alice).json())
print("eve 跨租户读 a1:", c.get("/agents/a1", headers=eve).status_code)
c.patch("/agents/a1", params={"name": "售后助手"}, headers=alice)
print("改名后缓存还在吗:", "agent:a1" in CACHE, "再读:", c.get("/agents/a1", headers=alice).json()["name"])
codes = [c.post("/login", json={"username": "alice", "password": "wrong"}).status_code for _ in range(4)]
print("又登录 4 次（前面已登录 2 次）:", codes)
```

### 参考输出（你的程序最后应该打印出这些）

```text
无 token: 401
伪造 token: 401
alice 读 a1: {'name': '客服助手', 'cache_hit': False}
alice 再读 a1: {'name': '客服助手', 'cache_hit': True}
eve 跨租户读 a1: 404
改名后缓存还在吗: False 再读: 售后助手
又登录 4 次（前面已登录 2 次）: [401, 401, 401, 429]
```

## 本周项目里程碑 M7

**用户、JWT 与 RBAC** ｜ 技术栈：JWT + Redis

注册登录、JWT 鉴权、管理员 / 成员两种角色，Redis 做缓存和接口限流

验收标准：

- [ ] 密码用 bcrypt / argon2 哈希存储
- [ ] 成员只能看到自己租户的数据（有测试证明）
- [ ] 登录接口每分钟限 5 次，超过返回 429
- [ ] Agent 详情走 Redis 缓存，修改后缓存失效

**面试讲法**：多租户隔离放在 repository 层统一加 tenant_id 条件，避免某个接口漏写导致越权。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，eve 属于 globex，a1 属于 acme
c.get("/agents/a1", headers=eve).status_code
```

- A. 200
- B. 403
- C. 404

<details><summary>答案与解析</summary>

**正确答案：C**。租户不匹配时按"不存在"处理，返回 404，不暴露 a1 存在。

</details>

### 2. 先作答

同一个 IP 已经登录过 2 次，又连续登录 4 次（密码错误），返回码依次是？

- A. [401, 401, 401, 401]
- B. [401, 401, 401, 429]
- C. [429, 429, 429, 429]

<details><summary>答案与解析</summary>

**正确答案：B**。每分钟限 5 次，前面 2 次 + 这 3 次 = 5 次都放行（密码错返回 401），第 6 次触发 429。

</details>

### 3. 先作答

Agent 详情的缓存 key 应该怎么设计？

- A. yoke:agent:{id}
- B. yoke:agent:{tenant_id}:{id}
- C. agent

<details><summary>答案与解析</summary>

**正确答案：B**。key 带上租户，缓存层也做隔离；即使 id 撞了或者校验漏了，也不会把别家的数据返回出去。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M7 里多租户隔离放在哪一层，为什么？</summary>

repository 层：依赖注入时把 token 里的 tenant_id 绑定进 repo，所有查询自动带条件，避免某个接口漏写导致越权。

</details>

<details><summary>2. 登录限流怎么实现？</summary>

Redis INCR 计数，第一次时 EXPIRE 60，超过 5 次返回 429 和 Retry-After；key 按 IP + 用户名。

</details>

## 动手任务

按上面 7 步完成 M7，提交到 YokeAgent 仓库，并在 README 加一节"鉴权与租户隔离"说明设计。**验收标准**（和"项目"页一致）：① 密码用 bcrypt / argon2 哈希存储；② 成员只能看到自己租户的数据（有测试证明）；③ 登录接口每分钟限 5 次，超过返回 429；④ Agent 详情走 Redis 缓存，修改后缓存失效。跑一遍 `uv run pytest -q` 截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M7：JWT 鉴权、RBAC、多租户隔离、Redis 缓存和登录限流。下面是我的关键代码（粘贴 current_user、require_perm、AgentRepo 和限流部分）。请按大厂安全 Code Review 的标准，列出你发现的问题和风险等级，只说问题和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 48 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day047](../Day047/README.md) ｜ [总目录](../INDEX.md) ｜ [Day049 →](../Day049/README.md)
