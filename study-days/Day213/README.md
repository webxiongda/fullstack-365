# Day 213 · 依赖注入 Depends

> 第 31 周 · FastAPI 入门 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-21（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 Depends 注入存储层、数据库会话和当前用户，并在测试里用 dependency_overrides 替换

**为什么值得学**：依赖注入决定了代码能不能测、存储能不能换；M31 验收要求"依赖注入提供存储层，测试里可以替换"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. yield 依赖的执行时机？
2. 测试里怎么替换依赖？
3. FastAPI 的 DI 和 NestJS 有什么区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 依赖注入 DI | 函数需要什么东西，不自己 new，而是声明出来让框架递给它 |
| Depends | FastAPI 的依赖声明：Depends(get_repo) 表示"调用 get_repo，把结果传进来" |
| yield 依赖 | 带 yield 的依赖函数，yield 前打开资源，yield 后清理资源 |
| 依赖缓存 | 同一个请求里，同一个依赖被多处用到时只执行一次 |
| dependency_overrides | 一个 dict，测试时把真依赖换成假依赖 |

**先说结论**：Depends 就是"在路由函数执行前，先帮你调用一串函数，把结果作为参数传进来"。它能嵌套成一棵树，能用 yield 管理资源的打开和关闭，测试时能整体替换。NestJS 用类和容器做 DI，FastAPI 只用函数，更像 Express 中间件往 req 上挂东西，但类型是明确的。

#### 三种常见依赖

| 用途 | 写法 | 前端 / Node 类比 |
| --- | --- | --- |
| 提供服务对象 | `def get_repo() -> AgentRepo` | NestJS 的 Provider |
| 管理资源生命周期 | `def get_session(): yield session` | Express 中间件里 try { next() } finally { release() } |
| 鉴权、取当前用户 | `def current_user(x_token: Header())` | Passport 往 req.user 挂用户 |

#### 执行顺序（对照今天的输出）

1. FastAPI 分析路由函数签名，发现要 repo、user、session。
2. user 依赖 current_user，current_user 又依赖 get_session：先执行 get_session 到 yield，打印"打开数据库会话"。
3. 路由函数自己也要 session，**同一请求内复用缓存**，不会再打开一次。所以输出里只有一次"打开"。
4. 依赖里 raise HTTPException(401)：路由函数不执行，但 yield 后面的 finally 照样执行，会话一定会关。
5. 请求结束后执行 yield 后面的代码，打印"关闭数据库会话"。

想让同一请求里拿到两个不同实例，可以写 `Depends(get_session, use_cache=False)`，实际很少用。

#### Annotated 别名：少写重复代码

```
RepoDep = Annotated[AgentRepo, Depends(get_repo)]
UserDep = Annotated[str, Depends(current_user)]

@app.get("/agents")
def list_agents(repo: RepoDep, user: UserDep): ...
```

别名定义一次，所有路由复用，改依赖时只改一处。这是 FastAPI 官方推荐的写法。

#### 测试替换

`app.dependency_overrides[get_repo] = FakeRepo` 之后，所有用到 get_repo 的地方都会调用 FakeRepo()。key 必须是**原依赖函数本身**，不是别名。测试结束记得 `clear()`，否则会影响别的测试；pytest 里一般写成 fixture，yield 之后清理。注意 value 是"每次请求都会调用的函数"：如果你想让多个请求共享同一个假存储，要写 `lambda: test_repo`，不能直接写类名，否则每个请求都是一个全新的空存储。

#### 在 YokeAgent 里

第 216 天的分层就靠它：router 只依赖 service，service 依赖 repository，repository 依赖数据库会话。下周把内存存储换成 PostgreSQL，只改 get_repo 一个函数；第 33 周的 JWT 鉴权就是一个 current_user 依赖。

**面试这样答：**FastAPI 的依赖注入通过 Depends 声明，框架在调用路由前按依赖树依次解析，同一请求内同一个依赖默认只执行一次。带 yield 的依赖用来管理数据库会话这类资源，yield 之后的代码在请求结束时执行，即使中途抛异常也会执行。测试时用 app.dependency_overrides 把真实依赖换成假实现，这样不用改业务代码就能隔离数据库。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day31_depends.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 213        # 打开这一天
node study-days/day.js 213 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 python day31_depends.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `class AgentRepo` |
| 9 | `def list()` |
| 13 | `def get_repo()` |
| 17 | `def get_session()` |
| 26 | `def current_user()` |
| 43 | `def list_agents()` |
| 58 | `class FakeRepo` |
| 59 | `def list()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""依赖注入 Depends：存储层、yield 资源、鉴权、测试替换"""
from typing import Annotated, Iterator
```

#### 第 2 段 · 原文件第 4～5 行

```python
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
```

#### 第 3 段 · 原文件第 8～10 行

```python
class AgentRepo:
    def list(self) -> list[str]:
        return ["planner", "coder"]
```

#### 第 4 段 · 原文件第 13～14 行

```python
def get_repo() -> AgentRepo:
    return AgentRepo()
```

#### 第 5 段 · 原文件第 17～23 行

```python
def get_session() -> Iterator[str]:
    # yield 之前是"打开资源"，之后是"清理资源"，相当于 try/finally
    print("  打开数据库会话")
    try:
        yield "session-1"
    finally:
        print("  关闭数据库会话")
```

#### 第 6 段 · 原文件第 26～32 行

```python
def current_user(
    session: Annotated[str, Depends(get_session)],
    x_token: Annotated[str | None, Header()] = None,
) -> str:
    if x_token != "demo-token":
        raise HTTPException(status_code=401, detail="未登录")
    return "bear"
```

#### 第 7 段 · 原文件第 35～37 行

```python
RepoDep = Annotated[AgentRepo, Depends(get_repo)]
UserDep = Annotated[str, Depends(current_user)]
SessionDep = Annotated[str, Depends(get_session)]
```

#### 第 8 段 · 原文件第 39 行

```python
app = FastAPI()
```

#### 第 9 段 · 原文件第 42～46 行

```python
@app.get("/agents")
def list_agents(repo: RepoDep, user: UserDep, session: SessionDep) -> dict:
    # get_session 被 current_user 和这里各依赖一次，同一请求内只执行一次
    print(f"  处理请求 user={user} session={session}")
    return {"user": user, "agents": repo.list()}
```

#### 第 10 段 · 原文件第 49～55 行

```python
client = TestClient(app)
print("1) 带 token：")
r = client.get("/agents", headers={"X-Token": "demo-token"})
print(" ", r.status_code, r.json())
print("2) 不带 token：")
r = client.get("/agents")
print(" ", r.status_code, r.json())
```

#### 第 11 段 · 原文件第 58～60 行

```python
class FakeRepo(AgentRepo):
    def list(self) -> list[str]:
        return ["fake-agent"]
```

#### 第 12 段 · 原文件第 63～68 行

```python
print("3) 测试里替换依赖：")
app.dependency_overrides[get_repo] = FakeRepo
app.dependency_overrides[current_user] = lambda: "test-user"
r = client.get("/agents")
print(" ", r.status_code, r.json())
app.dependency_overrides.clear()
```

### 参考输出（你的程序最后应该打印出这些）

```text
1) 带 token：
  打开数据库会话
  处理请求 user=bear session=session-1
  关闭数据库会话
  200 {'user': 'bear', 'agents': ['planner', 'coder']}
2) 不带 token：
  打开数据库会话
  关闭数据库会话
  401 {'detail': '未登录'}
3) 测试里替换依赖：
  打开数据库会话
  处理请求 user=test-user session=session-1
  关闭数据库会话
  200 {'user': 'test-user', 'agents': ['fake-agent']}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
current_user 依赖 get_session，路由函数也依赖 get_session。
一次请求里 get_session 执行几次？
```

- A. 1 次
- B. 2 次
- C. 取决于调用顺序

<details><summary>答案与解析</summary>

**正确答案：A**。同一请求内依赖结果会缓存复用，输出里"打开数据库会话"只出现一次。需要不同实例时用 use_cache=False。

</details>

### 2. 看代码，猜输出

```python
current_user 里 raise HTTPException(401)，
get_session 里 yield 之后的清理代码会执行吗？
```

- A. 不会，请求已经失败了
- B. 会，就像 finally 一样

<details><summary>答案与解析</summary>

**正确答案：B**。今天第 2 个请求的输出：先"打开"，再"关闭"，然后返回 401。资源一定会被清理。

</details>

### 3. 看代码，猜输出

```python
app.dependency_overrides[RepoDep] = FakeRepo
这样写能替换成功吗？（RepoDep = Annotated[AgentRepo, Depends(get_repo)]）
```

- A. 能
- B. 不能，key 要写原依赖函数 get_repo

<details><summary>答案与解析</summary>

**正确答案：B**。overrides 的 key 是 Depends 里的那个可调用对象，也就是 get_repo 本身。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. yield 依赖的执行时机？</summary>

yield 之前在路由执行前运行，yield 之后在请求结束时运行，异常时也会执行，适合管理数据库会话。

</details>

<details><summary>2. 测试里怎么替换依赖？</summary>

app.dependency_overrides[原依赖函数] = 假函数，测试结束 clear()。

</details>

<details><summary>3. FastAPI 的 DI 和 NestJS 有什么区别？</summary>

NestJS 用类 + IoC 容器 + 模块注册；FastAPI 只用函数和 Depends 声明，按请求解析依赖树，更轻。

</details>

## 动手任务

把你的 agents 路由改成依赖注入：① 写 `AgentRepo` 内存实现和 `get_repo`；② 写 `current_user`，请求头 `X-Token` 不对就 401；③ 用 `Annotated` 定义 `RepoDep`、`UserDep`；④ 写一个 pytest fixture，用 `dependency_overrides` 注入测试存储和固定用户，测试结束后清理。交付：代码 + 至少 2 个用到 fixture 的测试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 FastAPI 的依赖注入 Depends。请你出 3 道题考我：一道问 yield 依赖的执行顺序，一道问依赖缓存，一道给我一段 dependency_overrides 写错的测试让我找问题。一次只出一道，等我回答后告诉我对不对、哪里理解偏了，用提示引导我，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 213 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day212](../Day212/README.md) ｜ [总目录](../INDEX.md) ｜ [Day214 →](../Day214/README.md)
