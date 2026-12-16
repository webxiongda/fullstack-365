# Day 226 · RBAC 权限与多租户数据隔离

> 第 33 周 · 鉴权与 Redis ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-03（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 RBAC 设计角色和权限，并在 repository 层统一做多租户隔离，杜绝越权

**为什么值得学**：企业级平台第一道红线就是"A 公司看不到 B 公司的数据"；越权漏洞（IDOR）是安全面试和 Code Review 的高频点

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
- `node study-days/day.js 226`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 226 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 226 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 226 天：RBAC 权限与多租户数据隔离」，阶段目标：能用 RBAC 设计角色和权限，并在 repository 层统一做多租户隔离，杜绝越权。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RBAC 是什么，代码里应该检查什么？
2. 多租户数据隔离怎么防止漏写条件？
3. 跨租户访问为什么返回 404 而不是 403？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| RBAC | 基于角色的访问控制：用户 → 角色 → 权限，给人分角色，不直接给人分权限 |
| ABAC | 基于属性的访问控制：按"资源属于谁、几点钟、什么部门"等属性动态判断，更灵活也更复杂 |
| 租户 tenant | 购买平台的一家公司或一个团队，所有数据都要挂一个 tenant_id |
| 越权 / IDOR | 把 URL 里的 id 改成别人的就能看到别人的数据，最常见的业务漏洞 |
| RLS | PostgreSQL 行级安全策略，数据库层面强制只返回当前租户的行 |
| contextvars | Python 的"请求级全局变量"，每个请求 / 协程各一份，类似 Node 的 AsyncLocalStorage |

**结论**：鉴权分两件事。**认证**（你是谁）昨天用 JWT 解决；**授权**（你能干什么、能碰哪些数据）今天解决。授权又分两层：**功能权限**用 RBAC 在接口入口挡；**数据权限**（只能看本租户）在 repository 层统一加 `tenant_id` 条件，不能指望每个接口自己记得写。

**1. RBAC 的表结构**

```
users(id, tenant_id, email, password_hash, role)        -- 简单场景：一个用户一个角色
roles(id, name)                                          -- 复杂场景：多对多
permissions(id, code)          -- 例如 agent:read、agent:delete、billing:view
role_permissions(role_id, permission_id)
user_roles(user_id, role_id, tenant_id)                  -- 同一个人在不同租户可以是不同角色
```

- 权限码用 `资源:动作` 命名，代码里检查**权限**而不是检查**角色名**：写 `require("agent:delete")`，别写 `if role == "admin"`。以后加一个"运营"角色，只改表不改代码。
- 前端类比：和路由守卫 + 按钮级权限指令（`v-permission="'agent:delete'"`）是一回事，但**前端隐藏按钮只是体验，后端校验才是安全**。

**2. 多租户的三种隔离方式**

| 方式 | 做法 | 优点 | 缺点 |
| --- | --- | --- | --- |
| 共享表 + tenant_id | 所有表加 tenant_id 列，查询都带条件 | 成本最低，运维简单 | 漏写条件就泄露，要靠框架兜底 |
| 每租户一个 schema | PostgreSQL 的 schema 隔离，连接时 SET search_path | 隔离更强 | 迁移要跑 N 遍，租户多了难管 |
| 每租户一个库 | 大客户单独部署 | 最强隔离，可单独备份 | 成本高，只给付费大客户 |

YokeAgent 选**共享表 + tenant_id**，并做三道保险：

1. **tenant_id 只从 token 里取**，绝不信任请求体或 URL 里传上来的 tenant_id。
2. **repository 的方法签名强制要求 tenant_id**（今天代码里的 `AgentRepo.get(tenant_id, agent_id)`），业务层拿不到"不带租户条件"的查询。SQLAlchemy 里可以用 `do_orm_execute` 事件给所有 SELECT 自动加条件。
3. 数据库兜底：PostgreSQL 开 **RLS**，就算代码漏了条件，数据库也只返回本租户的行。

```
-- PostgreSQL 行级安全：每个请求开始时 SET app.tenant_id = 'acme'
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON agents
  USING (tenant_id = current_setting('app.tenant_id'));
```

**3. 403 还是 404**：有这个资源但你没权限操作（同租户成员删 Agent）返回 **403**；资源属于别的租户，返回 **404**，假装它不存在，不让攻击者通过状态码探测别人的 id。

**4. FastAPI 里怎么写**

```
def require_perm(perm: str):
    def checker(user: User = Depends(current_user)) -> User:
        if perm not in ROLE_PERMS[user.role]:
            raise HTTPException(403, f"缺少权限 {perm}")
        return user
    return checker

@router.delete("/agents/{agent_id}")
async def delete_agent(agent_id: str, user: User = Depends(require_perm("agent:delete")),
                       repo: AgentRepo = Depends(get_repo)):
    await repo.delete(user.tenant_id, agent_id)   # tenant_id 来自 token
```

`require_perm` 是一个返回依赖的工厂函数，相当于前端的高阶函数。还可以用 `contextvars` 在中间件里存当前租户，repository 自动读取，效果类似 Node 的 AsyncLocalStorage。

**5. 测试要证明隔离**：至少写三个用例：同租户能读、跨租户读返回 404、跨租户改 / 删返回 404 且数据没变。这是 M33 的验收标准之一。

**面试这样答：**授权我分功能权限和数据权限两层。功能权限用 RBAC，用户关联角色、角色关联"资源:动作"格式的权限码，接口用依赖注入检查权限码而不是角色名。数据权限用共享表加 tenant_id，tenant_id 只从 JWT 取，repository 方法强制要求传 tenant_id，数据库再用 PostgreSQL RLS 兜底；跨租户访问统一返回 404，避免泄露资源是否存在，并且有测试证明 A 租户读不到 B 租户的数据。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day44_rbac_tenant.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 226        # 打开这一天
node study-days/day.js 226 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day44_rbac_tenant.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `class User` |
| 19 | `class Forbidden` |
| 20 | `class NotFound` |
| 23 | `def require()` |
| 28 | `class AgentRepo` |
| 31 | `def __init__()` |
| 37 | `def list()` |
| 40 | `def get()` |
| 46 | `def delete()` |
| 53 | `def api()` |

### 分段参考（共 14 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# RBAC + 多租户隔离：权限检查在入口，tenant_id 过滤在 repository 层统一加
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 4～9 行

```python
# 角色 → 权限（RBAC 的核心就是这张表，用户只关联角色）
ROLE_PERMS: dict[str, set[str]] = {
    "admin": {"agent:read", "agent:write", "agent:delete"},
    "member": {"agent:read", "agent:write"},
    "viewer": {"agent:read"},
}
```

#### 第 3 段 · 原文件第 12～16 行

```python
@dataclass(frozen=True)
class User:
    id: str
    tenant_id: str
    role: str
```

#### 第 4 段 · 原文件第 19～20 行

```python
class Forbidden(Exception): ...  # 有这个资源，但你没权限 → 403
class NotFound(Exception): ...   # 资源不存在或不属于你的租户 → 404
```

#### 第 5 段 · 原文件第 23～25 行

```python
def require(user: User, perm: str) -> None:
    if perm not in ROLE_PERMS.get(user.role, set()):
        raise Forbidden(f"{user.role} 没有 {perm}")
```

#### 第 6 段 · 原文件第 28～29 行

```python
class AgentRepo:
    """所有查询都必须带 tenant_id，业务代码拿不到不带租户条件的方法"""
```

#### 第 7 段 · 原文件第 31～35 行

```python
    def __init__(self) -> None:
        self._rows = [
            {"id": "a1", "tenant_id": "acme", "name": "客服助手"},
            {"id": "a2", "tenant_id": "acme", "name": "周报助手"},
            {"id": "b1", "tenant_id": "globex", "name": "合同审查"}]
```

#### 第 8 段 · 原文件第 37～38 行

```python
    def list(self, tenant_id: str) -> list[str]:
        return [r["name"] for r in self._rows if r["tenant_id"] == tenant_id]
```

#### 第 9 段 · 原文件第 40～44 行

```python
    def get(self, tenant_id: str, agent_id: str) -> dict:
        for r in self._rows:
            if r["id"] == agent_id and r["tenant_id"] == tenant_id:
                return r
        raise NotFound(agent_id)  # 别的租户的数据一律当"不存在"，不暴露它存在过
```

#### 第 10 段 · 原文件第 46～47 行

```python
    def delete(self, tenant_id: str, agent_id: str) -> None:
        self._rows.remove(self.get(tenant_id, agent_id))
```

#### 第 11 段 · 原文件第 50 行

```python
repo = AgentRepo()
```

#### 第 12 段 · 原文件第 53～67 行

```python
def api(user: User, action: str, agent_id: str = "") -> str:
    # 相当于 FastAPI 里的 Depends(require_perm(...)) + 路由函数
    perm = {"list": "agent:read", "get": "agent:read", "delete": "agent:delete"}[action]
    try:
        require(user, perm)
        if action == "list":
            return f"200 {repo.list(user.tenant_id)}"
        if action == "get":
            return f"200 {repo.get(user.tenant_id, agent_id)['name']}"
        repo.delete(user.tenant_id, agent_id)
        return "204 已删除"
    except Forbidden as e:
        return f"403 {e}"
    except NotFound as e:
        return f"404 找不到 {e}"
```

#### 第 13 段 · 原文件第 70～71 行

```python
alice, boss = User("u1", "acme", "member"), User("u0", "acme", "admin")
eve = User("u9", "globex", "admin")
```

#### 第 14 段 · 原文件第 73～80 行

```python
print("alice 列表:", api(alice, "list"))
print("eve 列表:", api(eve, "list"))
print("alice 看 a2:", api(alice, "get", "a2"))
print("alice 删 a2:", api(alice, "delete", "a2"))
print("eve 看 a1（跨租户）:", api(eve, "get", "a1"))
print("eve 删 a1（跨租户）:", api(eve, "delete", "a1"))
print("boss 删 a2:", api(boss, "delete", "a2"))
print("alice 再列表:", api(alice, "list"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
alice 列表: 200 ['客服助手', '周报助手']
eve 列表: 200 ['合同审查']
alice 看 a2: 200 周报助手
alice 删 a2: 403 member 没有 agent:delete
eve 看 a1（跨租户）: 404 找不到 a1
eve 删 a1（跨租户）: 404 找不到 a1
boss 删 a2: 204 已删除
alice 再列表: 200 ['客服助手']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# alice 是 acme 租户的 member
api(alice, "delete", "a2")   # a2 属于 acme
```

- A. 204 已删除
- B. 403 member 没有 agent:delete
- C. 404 找不到 a2

<details><summary>答案与解析</summary>

**正确答案：B**。资源是本租户的，但 member 角色没有 agent:delete 权限，返回 403。

</details>

### 2. 看代码，猜输出

```python
# eve 是 globex 租户的 admin
api(eve, "get", "a1")   # a1 属于 acme
```

- A. 200 客服助手
- B. 403 没有权限
- C. 404 找不到 a1

<details><summary>答案与解析</summary>

**正确答案：C**。repository 按 eve 的 tenant_id 查不到 a1，跨租户一律当不存在处理，返回 404。

</details>

### 3. 先作答

前端请求体里带了 tenant_id 字段，后端应该怎么用？

- A. 直接用它过滤数据
- B. 忽略它，只用 JWT 里的 tid
- C. 和 JWT 里的比对，不一致时以请求体为准

<details><summary>答案与解析</summary>

**正确答案：B**。请求体可以被随便改，租户身份只能来自服务端签名过的 token。

</details>

### 4. 先作答

代码里检查权限，哪种写法更好？

- A. if user.role == "admin"
- B. require(user, "agent:delete")

<details><summary>答案与解析</summary>

**正确答案：B**。检查权限码，新增角色时只需要改角色和权限的映射，不用改业务代码。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RBAC 是什么，代码里应该检查什么？</summary>

用户 → 角色 → 权限三层，用户只关联角色；代码检查"资源:动作"格式的权限码，不检查角色名。

</details>

<details><summary>2. 多租户数据隔离怎么防止漏写条件？</summary>

tenant_id 只从 token 取；repository 方法签名强制带 tenant_id 或 ORM 事件自动加条件；PostgreSQL RLS 兜底；写跨租户测试。

</details>

<details><summary>3. 跨租户访问为什么返回 404 而不是 403？</summary>

403 等于告诉攻击者"这个 id 存在"，404 不泄露资源是否存在，防止枚举探测。

</details>

## 动手任务

在今天代码基础上：① 加一个 `viewer` 用户，验证他能 list 不能 delete；② 给 `AgentRepo` 加 `update(tenant_id, agent_id, name)`，并写一个跨租户改名返回 404、数据没变的检查；③ 用 3 行 `assert` 代替 print，做成最小测试。交付：代码 + 运行无报错的截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在设计一个多租户 Agent 平台的权限系统：RBAC 管功能权限，repository 层加 tenant_id 管数据权限。请你当架构评审，连续追问我：tenant_id 从哪来、漏写条件怎么兜底、一个用户属于多个租户怎么办、超级管理员跨租户运维怎么做。一次只问一个，听完我的回答再指出漏洞，不要直接给方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 226 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day225](../Day225/README.md) ｜ [总目录](../INDEX.md) ｜ [Day227 →](../Day227/README.md)
