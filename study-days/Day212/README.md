# Day 212 · 路径参数、查询参数、请求体与响应模型

> 第 31 周 · FastAPI 入门 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-20（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：分清路径参数、查询参数、请求体三种入参，会用 response_model 控制返回字段

**为什么值得学**：入参校验和出参过滤是接口安全的第一道门；YokeAgent 的 Agent 配置里有 API Key 这类敏感字段，绝不能原样返回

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
- `node study-days/day.js 212`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 212 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 212 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 212 天：路径参数、查询参数、请求体与响应模型」，阶段目标：分清路径参数、查询参数、请求体三种入参，会用 response_model 控制返回字段。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. FastAPI 怎么判断参数从哪来？
2. 为什么要分 AgentIn 和 AgentOut？
3. 422 的 detail 里有什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 路径参数 | 写在 URL 路径里的变量，如 /agents/{agent_id}，相当于 Express 的 req.params |
| 查询参数 | 问号后面的 ?page=1&size=10，相当于 req.query |
| 请求体 body | POST / PUT 发来的 JSON，相当于 req.body |
| response_model | 声明"只按这个模型的字段返回"，多余的字段会被过滤掉 |
| Annotated | 给类型附加额外信息的写法：Annotated[int, Query(ge=1)] 表示"int，而且是 ≥1 的查询参数" |
| 422 | Unprocessable Entity，FastAPI 校验失败时的默认状态码 |

**先说结论**：FastAPI 看参数的**来源规则**只有三条：名字出现在路径里就是路径参数；类型是 Pydantic 模型就是请求体；其余简单类型（int、str、bool、list[str]）都是查询参数。你不用写 req.params / req.query，函数签名就是接口契约。

#### 三种入参对照

| 来源 | FastAPI 写法 | Express + zod 写法 |
| --- | --- | --- |
| 路径 | `agent_id: Annotated[int, Path(ge=1)]` | z.coerce.number().min(1).parse(req.params.id) |
| 查询 | `page: Annotated[int, Query(ge=1)] = 1` | z.coerce.number().default(1) |
| 可选查询 | `keyword: str \| None = None` | z.string().optional() |
| 请求体 | `body: AgentIn`（Pydantic 模型） | AgentSchema.parse(req.body) |

有默认值的参数是可选的，没有默认值的是必填的。路径参数和查询参数都是字符串，FastAPI 会按注解转成 int，转不了就 422，这一点比 Express 省心：Express 里 req.params.id 永远是字符串，忘了转就会出现 "1" + 1 = "11"。

#### 请求体的宽松转换

Pydantic 默认是 lax（宽松）模式：JSON 里发 `"20"` 给 int 字段，会被转成 20；发 `20.0` 也行；但 `20.5` 会报错，因为会丢精度。所以今天代码里 `"max_steps": "99"` 报的不是"类型不对"，而是先转成 99 再报 `less_than_equal`。想严格拒绝字符串，可以给模型加 `model_config = ConfigDict(strict=True)`。

#### response_model：只进不出

同一个实体通常要拆成两个模型：`AgentIn`（创建时收什么）和 `AgentOut`（返回给前端什么）。接口里 `return` 的 dict 带着 api_key，但声明了 `response_model=AgentOut`，FastAPI 会按 AgentOut 重新校验和过滤，api_key 不会出现在响应里。这相当于后端版的 DTO，防止"数据库里有什么就返回什么"导致泄露密码哈希、内部字段。

- 函数的返回类型注解（`-> AgentOut`）也会被当成 response_model；注解写 dict、内容又想过滤时，就在装饰器里显式写 response_model。
- 创建接口用 `status_code=201`，和 REST 约定一致。
- 422 的 `detail` 是一个数组，每项的 `loc` 指出出错位置（如 ["body", "name"]、["query", "page"]），前端可以据此把错误标到对应表单项上。
- 分页参数一定要有上限（`le=100`），否则有人传 size=1000000 就能把数据库拖垮。

#### 在 YokeAgent 里

第 29 周写的 Agent 配置 Pydantic 模型，今天直接变成请求体；列表接口的 page / size 参数下周会接到 SQL 的 LIMIT / OFFSET 上。

**面试这样答：**FastAPI 按参数名和类型判断来源：出现在路径里的是路径参数，Pydantic 模型是请求体，其余简单类型是查询参数，都会按类型注解自动转换和校验，失败返回 422，detail 里用 loc 标出具体字段。返回值用 response_model 控制，输入模型和输出模型分开定义，敏感字段只在输入模型里，返回时会被自动过滤。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day30_params_models.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 212        # 打开这一天
node study-days/day.js 212 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 python day30_params_models.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `class AgentIn` |
| 16 | `class AgentOut` |
| 28 | `def create_agent()` |
| 35 | `def list_agents()` |
| 45 | `def get_agent()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""路径参数、查询参数、请求体与响应模型"""
from typing import Annotated
```

#### 第 2 段 · 原文件第 4～6 行

```python
from fastapi import FastAPI, HTTPException, Path, Query
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field
```

#### 第 3 段 · 原文件第 9～13 行

```python
class AgentIn(BaseModel):
    name: str = Field(min_length=2, max_length=20)
    model: str = "deepseek-chat"
    max_steps: int = Field(default=10, ge=1, le=50)
    api_key: str  # 敏感字段：只进不出
```

#### 第 4 段 · 原文件第 16～20 行

```python
class AgentOut(BaseModel):
    id: int
    name: str
    model: str
    max_steps: int
```

#### 第 5 段 · 原文件第 23～24 行

```python
app = FastAPI()
DB: dict[int, dict] = {}
```

#### 第 6 段 · 原文件第 27～31 行

```python
@app.post("/agents", response_model=AgentOut, status_code=201)
def create_agent(body: AgentIn) -> dict:
    agent_id = len(DB) + 1
    DB[agent_id] = {"id": agent_id, **body.model_dump()}
    return DB[agent_id]  # 里面有 api_key，但 response_model 会把它过滤掉
```

#### 第 7 段 · 原文件第 34～41 行

```python
@app.get("/agents", response_model=list[AgentOut])
def list_agents(
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 10,
    keyword: str | None = None,
) -> list[dict]:
    rows = [a for a in DB.values() if keyword is None or keyword in a["name"]]
    return rows[(page - 1) * size : page * size]
```

#### 第 8 段 · 原文件第 44～48 行

```python
@app.get("/agents/{agent_id}", response_model=AgentOut)
def get_agent(agent_id: Annotated[int, Path(ge=1)]) -> dict:
    if agent_id not in DB:
        raise HTTPException(status_code=404, detail="agent 不存在")
    return DB[agent_id]
```

#### 第 9 段 · 原文件第 51～65 行

```python
client = TestClient(app)
for name in ["coder", "coach", "planner"]:
    r = client.post("/agents", json={"name": name, "api_key": "sk-test"})
print("创建", r.status_code, r.json())
r = client.post("/agents", json={"name": "x", "max_steps": "99"})
print("非法请求体", r.status_code, [(e["loc"], e["type"]) for e in r.json()["detail"]])
r = client.get("/agents", params={"keyword": "co", "size": 1, "page": 2})
print("查询参数", r.json())
r = client.get("/agents", params={"page": 0})
print("page=0", r.status_code, r.json()["detail"][0]["loc"])
print("路径参数", client.get("/agents/2").json()["name"])
r = client.get("/agents/0")
print("id=0", r.status_code, r.json()["detail"][0]["type"])
r = client.get("/agents/9")
print("id=9", r.status_code, r.json())
```

### 参考输出（你的程序最后应该打印出这些）

```text
创建 201 {'id': 3, 'name': 'planner', 'model': 'deepseek-chat', 'max_steps': 10}
非法请求体 422 [(['body', 'name'], 'string_too_short'), (['body', 'max_steps'], 'less_than_equal'), (['body', 'api_key'], 'missing')]
查询参数 [{'id': 2, 'name': 'coach', 'model': 'deepseek-chat', 'max_steps': 10}]
page=0 422 ['query', 'page']
路径参数 coach
id=0 422 greater_than_equal
id=9 404 {'detail': 'agent 不存在'}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
class A(BaseModel):
    max_steps: int

# POST 请求体 {"max_steps": "20"}，结果？
```

- A. 422，字符串不是 int
- B. 校验通过，max_steps == 20（int）
- C. 校验通过，max_steps == "20"

<details><summary>答案与解析</summary>

**正确答案：B**。Pydantic 默认宽松模式，数字字符串会被转成 int。我实际运行得到 {"v": 20, "t": "int"}。要拒绝字符串需开启 strict。

</details>

### 2. 看代码，猜输出

```python
@app.post("/agents", response_model=AgentOut)
def create(body: AgentIn) -> dict:
    return {"id": 1, **body.model_dump()}  # 含 api_key

响应里有 api_key 吗？
```

- A. 有，return 什么就返回什么
- B. 没有，按 AgentOut 过滤掉了

<details><summary>答案与解析</summary>

**正确答案：B**。response_model 会按输出模型重新校验并过滤字段，AgentOut 里没有 api_key 就不会返回。

</details>

### 3. 看代码，猜输出

```python
def list_agents(page: int = 1, keyword: str | None = None)

page 和 keyword 是什么参数？
```

- A. 路径参数
- B. 查询参数
- C. 请求体

<details><summary>答案与解析</summary>

**正确答案：B**。不在路径里、又是简单类型，就是查询参数；有默认值所以是可选的。

</details>

### 4. 看代码，猜输出

```python
agent_id: Annotated[int, Path(ge=1)]
请求 GET /agents/0 的状态码？
```

- A. 404
- B. 422
- C. 200

<details><summary>答案与解析</summary>

**正确答案：B**。0 不满足 ge=1，校验失败返回 422，错误类型是 greater_than_equal。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. FastAPI 怎么判断参数从哪来？</summary>

名字在路径里是路径参数，Pydantic 模型是请求体，其余简单类型是查询参数。

</details>

<details><summary>2. 为什么要分 AgentIn 和 AgentOut？</summary>

输入和输出字段不同，敏感字段只进不出；response_model 会按输出模型过滤返回值。

</details>

<details><summary>3. 422 的 detail 里有什么？</summary>

一个错误数组，每项有 loc（出错位置，如 body.name）、type（错误类型）和 msg。

</details>

## 动手任务

给昨天的 agents 路由补齐：① `POST /agents` 用 `AgentIn`（name 2～30 字、max_steps 1～50、api_key 必填），返回 201 + `AgentOut`；② `GET /agents` 支持 page / size（size 上限 100）/ keyword；③ 写 3 个 TestClient 测试：创建成功且响应里没有 api_key、size=101 返回 422、详情不存在返回 404。交付：代码 + 3 个通过的测试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 FastAPI 的路径参数、查询参数、请求体和 response_model。下面是我写的 Agent 创建和列表接口（粘贴代码）。请按 Code Review 的标准，只指出问题和原因：参数校验是否完整、有没有敏感字段泄露、分页有没有上限、状态码是否合理。不要直接给改好的代码，我改完再发给你复查。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 212 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day211](../Day211/README.md) ｜ [总目录](../INDEX.md) ｜ [Day213 →](../Day213/README.md)
