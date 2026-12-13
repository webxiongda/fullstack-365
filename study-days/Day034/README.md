# Day 034 · 项目 M5：FastAPI 服务：Agent 与 Task 接口

> 第 5 周 · FastAPI 入门 ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-16（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M5：完成 Agent / Task 的增删改查接口（内存存储），分层清楚、错误统一、TestClient 全覆盖

**为什么值得学**：这是 YokeAgent 第一个能被前端调用的服务；"router → service → repository + 依赖注入"的分层是面试讲项目时最先被问的架构问题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M5 的分层是怎样的？为什么这样分？
2. 测试里怎么让每个用例的数据互不影响？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，把第 29～33 天的内容组装成 M5：**Agent / Task 的增删改查接口**，先用内存存储。验收标准：

- 接口用 Pydantic 定义请求和响应模型；
- 404 / 422 / 500 返回统一结构 `{code, message}`；
- 依赖注入提供存储层，测试里可以替换；
- TestClient 测试覆盖所有接口。

#### 第 1 步：定目录（15 分钟）

```
src/yoke/api/
  app.py              # create_app()：lifespan、CORS、错误处理、include_router
  errors.py           # AppError + 4 个 exception_handler
  deps.py             # get_repo / get_service / Annotated 别名
  schemas.py          # AgentIn / AgentOut / AgentPatch / TaskIn / TaskOut / Page
  routers/agents.py
  routers/tasks.py
src/yoke/services/agent_service.py
src/yoke/repositories/memory.py
tests/api/test_agents.py, test_tasks.py
```

关键点：**router 只碰 HTTP，service 只碰业务规则，repository 只碰存储**。常见坑：在 router 里直接改 dict，下周换数据库时每个接口都要改。

#### 第 2 步：写 schemas（20 分钟）

每个实体至少三个模型：创建用 `AgentIn`，部分更新用 `AgentPatch`（所有字段可选），返回用 `AgentOut`。第 3 周的 Agent 配置模型直接复用。列表统一返回 `Page[T]`：`{items, total, page, size}`。坑：PATCH 时用 `body.model_dump(exclude_unset=True)`，否则没传的字段会被默认值覆盖。

#### 第 3 步：repository 定接口（20 分钟）

先用 Protocol 定义 `AgentRepository`：add / get / list / update / delete，再写 MemoryAgentRepository。下周的 PostgreSQL 版本实现同一个 Protocol，service 和 router 一行不改。坑：内存版的 list 要先排序再分页，否则下周换数据库后顺序对不上，测试会时好时坏。

#### 第 4 步：service 写业务规则（30 分钟）

"Agent 不存在"、"同名 Agent 已存在"、"Task 引用的 agent_id 必须存在"这类判断写在 service，抛 AppError。service 不 import fastapi，这样它也能被 Worker（第 8 周）直接调用。

#### 第 5 步：router + 依赖注入（30 分钟）

接口清单：`POST /agents` 201、`GET /agents` 分页、`GET /agents/{id}`、`PATCH /agents/{id}`、`DELETE /agents/{id}` 204；Task 同理，另加 `GET /agents/{id}/tasks`。坑：DELETE 返回 204 时不能有响应体，写 `status_code=204` 并 return None。

#### 第 6 步：统一错误（15 分钟）

直接用第 32 天的 errors.py。自查：访问不存在的路径、对 GET 路径发 DELETE、传错类型、故意 raise RuntimeError，四种情况的响应结构都是 `{code, message}`。

#### 第 7 步：测试（40 分钟）

conftest.py 里写 fixture：每个测试 new 一个 MemoryAgentRepository，通过 `dependency_overrides[get_repo] = lambda: repo` 注入，yield 之后 clear。坑：override 写成类名（`= MemoryRepo`）时每个请求都是新存储，"先创建再查询"会 404，下面代码的测试部分演示了正确写法。每个接口至少一条成功用例 + 一条失败用例。

#### 第 8 步：收尾（10 分钟）

跑 `uv run ruff check . && uv run pytest -q`，打开 /docs 截图放进 README，写清"分层说明"一段。下面的代码是只含 Agent 创建和详情的精简版，用来对照分层和测试写法。

**面试这样答：**M5 的分层是 router → service → repository：router 只处理参数、状态码和响应模型，service 写业务规则并抛业务异常，repository 只负责存取。三层用 FastAPI 的 Depends 串起来，依赖注入让存储层可以替换，测试里用 dependency_overrides 换成独立的内存存储，下周换成 PostgreSQL 时 router 和 service 不用改。错误统一成 code + message 结构，前端只要一套处理逻辑。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day34_m5_agent_api.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 34        # 打开这一天
node study-days/day.js 34 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 python day34_m5_agent_api.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class AgentIn` |
| 14 | `class AgentOut` |
| 17 | `class NotFound` |
| 19 | `class MemoryRepo` |
| 20 | `def __init__()` |
| 23 | `def add()` |
| 28 | `def get()` |
| 31 | `class AgentService` |
| 32 | `def __init__()` |
| 35 | `def create()` |
| 38 | `def get()` |
| 44 | `def get_repo()` |
| 47 | `def get_service()` |
| 54 | `def create()` |

### 分段参考（共 20 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""M5 精简版：router → service → repository，统一错误，依赖注入可替换存储"""
from typing import Annotated
```

#### 第 2 段 · 原文件第 4～8 行

```python
from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field
```

#### 第 3 段 · 原文件第 10～12 行

```python
class AgentIn(BaseModel):
    name: str = Field(min_length=2, max_length=30)
    max_steps: int = Field(default=10, ge=1, le=50)
```

#### 第 4 段 · 原文件第 14～15 行

```python
class AgentOut(AgentIn):
    id: int
```

#### 第 5 段 · 原文件第 17 行

```python
class NotFound(Exception): ...
```

#### 第 6 段 · 原文件第 19～21 行

```python
class MemoryRepo:  # repository：只管存取，下周换成 PostgreSQL 版本，接口不变
    def __init__(self) -> None:
        self.rows: dict[int, dict] = {}
```

#### 第 7 段 · 原文件第 23～26 行

```python
    def add(self, data: dict) -> dict:
        row = {"id": len(self.rows) + 1, **data}
        self.rows[row["id"]] = row
        return row
```

#### 第 8 段 · 原文件第 28～29 行

```python
    def get(self, agent_id: int) -> dict | None:
        return self.rows.get(agent_id)
```

#### 第 9 段 · 原文件第 31～33 行

```python
class AgentService:  # service：业务规则写在这里，不碰 Request / Response
    def __init__(self, repo: MemoryRepo) -> None:
        self.repo = repo
```

#### 第 10 段 · 原文件第 35～36 行

```python
    def create(self, body: AgentIn) -> dict:
        return self.repo.add(body.model_dump())
```

#### 第 11 段 · 原文件第 38～41 行

```python
    def get(self, agent_id: int) -> dict:
        if (row := self.repo.get(agent_id)) is None:
            raise NotFound(f"agent {agent_id} 不存在")
        return row
```

#### 第 12 段 · 原文件第 43～45 行

```python
_repo = MemoryRepo()
def get_repo() -> MemoryRepo:  # 依赖：提供存储层，测试里可替换
    return _repo
```

#### 第 13 段 · 原文件第 47～48 行

```python
def get_service(repo: Annotated[MemoryRepo, Depends(get_repo)]) -> AgentService:
    return AgentService(repo)
```

#### 第 14 段 · 原文件第 50～51 行

```python
Svc = Annotated[AgentService, Depends(get_service)]
router = APIRouter(prefix="/agents", tags=["agents"])
```

#### 第 15 段 · 原文件第 53～55 行

```python
@router.post("", response_model=AgentOut, status_code=201)
def create(body: AgentIn, svc: Svc) -> dict:
    return svc.create(body)
```

#### 第 16 段 · 原文件第 57～59 行

```python
@router.get("/{agent_id}", response_model=AgentOut)
def detail(agent_id: int, svc: Svc) -> dict:
    return svc.get(agent_id)
```

#### 第 17 段 · 原文件第 61～62 行

```python
app = FastAPI(title="YokeAgent")
app.include_router(router)
```

#### 第 18 段 · 原文件第 64～66 行

```python
@app.exception_handler(NotFound)
async def on_not_found(_: Request, e: NotFound) -> JSONResponse:
    return JSONResponse(status_code=404, content={"code": "NOT_FOUND", "message": str(e)})
```

#### 第 19 段 · 原文件第 68～71 行

```python
@app.exception_handler(RequestValidationError)
async def on_invalid(_: Request, e: RequestValidationError) -> JSONResponse:
    loc = ".".join(map(str, e.errors()[0]["loc"]))  # 只返回第一个出错字段
    return JSONResponse(status_code=422, content={"code": "VALIDATION_ERROR", "message": loc})
```

#### 第 20 段 · 原文件第 73～80 行

```python
test_repo = MemoryRepo()  # 测试专用存储，不污染真实数据
app.dependency_overrides[get_repo] = lambda: test_repo
c = TestClient(app)
print("创建", c.post("/agents", json={"name": "planner"}).json())
print("详情", c.get("/agents/1").json())
print("不存在", c.get("/agents/9").json())
print("非法", c.post("/agents", json={"name": "p"}).json())
print("测试存储", len(test_repo.rows), "条；真实存储", len(_repo.rows), "条")
```

### 参考输出（你的程序最后应该打印出这些）

```text
创建 {'name': 'planner', 'max_steps': 10, 'id': 1}
详情 {'name': 'planner', 'max_steps': 10, 'id': 1}
不存在 {'code': 'NOT_FOUND', 'message': 'agent 9 不存在'}
非法 {'code': 'VALIDATION_ERROR', 'message': 'body.name'}
测试存储 1 条；真实存储 0 条
```

## 本周项目里程碑 M5

**FastAPI 服务：Agent 与 Task 接口** ｜ 技术栈：FastAPI

Agent / Task 的增删改查接口（先用内存存储），统一错误返回，OpenAPI 文档可用

验收标准：

- [ ] 接口用 Pydantic 定义请求和响应模型
- [ ] 404 / 422 / 500 返回统一结构 {code, message}
- [ ] 依赖注入提供存储层，测试里可以替换
- [ ] TestClient 测试覆盖所有接口

**面试讲法**：分层是 router → service → repository，依赖注入让存储层可替换，下周换成 PostgreSQL 时 router 不用改。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
app.dependency_overrides[get_repo] = MemoryRepo
# 先 POST /agents 创建，再 GET /agents/1
GET 的结果是？
```

- A. 200，查到刚创建的
- B. 404，每个请求都拿到一个新的空存储

<details><summary>答案与解析</summary>

**正确答案：B**。override 的值是"每个请求都会调用的函数"，写类名就是每次 new 一个。我第一版代码就踩了这个坑，详情返回 404。要写 lambda: test_repo。

</details>

### 2. 先作答

"Agent 名字不能重复"这条规则应该写在哪一层？

- A. router
- B. service
- C. repository

<details><summary>答案与解析</summary>

**正确答案：B**。业务规则放 service；数据库层再加 UNIQUE 约束兜底（下周）。router 只处理 HTTP。

</details>

### 3. 看代码，猜输出

```python
PATCH /agents/1 只传 {"name": "new"}，
用 body.model_dump() 更新会怎样？
```

- A. 只改 name
- B. max_steps 等没传的字段被默认值覆盖

<details><summary>答案与解析</summary>

**正确答案：B**。model_dump() 会带上所有字段的默认值，部分更新要用 model_dump(exclude_unset=True)。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M5 的分层是怎样的？为什么这样分？</summary>

router 处理 HTTP，service 写业务规则，repository 负责存储；依赖注入串起来，换数据库只改 repository。

</details>

<details><summary>2. 测试里怎么让每个用例的数据互不影响？</summary>

fixture 里每个用例 new 一个内存存储，用 dependency_overrides 注入，结束后 clear。

</details>

## 动手任务

① 按上面 8 步完成 Agent 和 Task 的全部接口；② `uv run pytest -q` 全部通过，接口覆盖率 100%（每个接口至少一个成功、一个失败用例）；③ README 加一段"API 分层说明"和 /docs 截图；④ 提交并 push，commit 信息用 `feat: M5 Agent 与 Task 接口`。最后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M5：FastAPI 的 Agent / Task 增删改查，分 router、service、repository 三层，内存存储，依赖注入，统一错误结构。下面是目录结构和核心代码（粘贴）。请你按大厂 Code Review 标准提问：分层是否干净、错误处理是否覆盖、测试是否隔离、下周换 PostgreSQL 时哪里会改不动。只提问题和风险，不要直接改代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 34 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day033](../Day033/README.md) ｜ [总目录](../INDEX.md) ｜ [Day035 →](../Day035/README.md)
