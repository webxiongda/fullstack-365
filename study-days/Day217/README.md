# Day 217 · 复盘日：FastAPI 入门（闭卷 + 模拟面试）

> 第 31 周 · FastAPI 入门 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-25（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 31 周「FastAPI 入门」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：none，预计 2 小时。

### 开始前 1 分钟
- 准备一张纸/笔记，今天以闭卷、写作或项目任务为主
- 在仓库根目录运行命令
- 遇到不会的先写 3 行自己的理解，再问 AI

### 手把手步骤
1. 15 分钟：合上资料，在白纸写出本周 5 个主题和它们的关系。
2. 20 分钟：做 5 道闭卷题，不查资料；不确定的标记出来。
3. 20 分钟：翻本周课程对照，找出白纸漏掉的知识点。
4. 45 分钟：去“面试”页做一轮模拟面试，一次只答一题。
5. 20 分钟：错题写进 mistakes.md，300 字周复盘。

### 复制即用命令
- `node study-days/day.js 217`：打开今天的 README 和任务
- `node study-days/day.js 217 done`：做完后标记完成

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `不知道从哪开始` | 先做完成标准里的第一条，再回来做第二条 |
| `写不出来` | 先写 3 行伪代码或画一张图，再补细节 |
| `学完记不住` | 合上资料，用自己的话讲 1 分钟；讲不出的地方就是没学会 |

### 完成标准（今天算学会的证据）
- [ ] 白纸能画出本周知识地图
- [ ] 5 道闭卷题完成，错题已记录
- [ ] 模拟面试完成 1 轮
- [ ] 300 字复盘写完
- [ ] 下周先补的 2 件事已写

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 217 天：复盘日：FastAPI 入门（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 31 周「FastAPI 入门」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. FastAPI 由哪两个库撑起来？
2. async def 和 def 的接口有什么区别？
3. APIRouter 是干什么的？
4. FastAPI 怎么判断参数从哪来？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 31 周「FastAPI 入门」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. FastAPI 第一个接口与路由
2. 路径参数、查询参数、请求体与响应模型
3. 依赖注入 Depends
4. 统一异常处理与中间件
5. lifespan、CORS 与 OpenAPI 文档

#### 闭卷三问（先作答，再看回忆卡）

1. FastAPI 由哪两个库撑起来？
2. async def 和 def 的接口有什么区别？
3. APIRouter 是干什么的？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「PostgreSQL 与 ORM」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「FastAPI 入门」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
@app.get("/agents/{agent_id}")
def get(agent_id: int): ...

@app.get("/agents/me")
def me(): ...

# 请求 GET /agents/me 的状态码？
```

- A. 200，命中 me()
- B. 422，被 /agents/{agent_id} 抢先匹配
- C. 404

<details><summary>答案与解析</summary>

**正确答案：B**。路由按注册顺序匹配，me 先被当成 agent_id，转 int 失败返回 422。固定路径要写在参数路径前面。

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
app.dependency_overrides[RepoDep] = FakeRepo
这样写能替换成功吗？（RepoDep = Annotated[AgentRepo, Depends(get_repo)]）
```

- A. 能
- B. 不能，key 要写原依赖函数 get_repo

<details><summary>答案与解析</summary>

**正确答案：B**。overrides 的 key 是 Depends 里的那个可调用对象，也就是 get_repo 本身。

</details>

### 4. 先作答

500 错误应该返回什么 message？

- A. str(exc)，方便前端排查
- B. 固定文案，异常详情只写服务端日志

<details><summary>答案与解析</summary>

**正确答案：B**。异常原文可能包含 SQL、路径、密钥，返回给前端是安全隐患。前端拿 Request ID 找后端查日志。

</details>

### 5. 看代码，猜输出

```python
lifespan 里设置了 app.state.pool。
client = TestClient(app, raise_server_exceptions=False)
# 不用 with
client.get("/pool").status_code 是？
```

- A. 200
- B. 500

<details><summary>答案与解析</summary>

**正确答案：B**。不用 with 不会触发 lifespan，app.state.pool 不存在，接口报错。我实际运行得到 500；改成 with TestClient(app) 后返回 {"pool": 1}。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. FastAPI 由哪两个库撑起来？</summary>

Starlette 负责 HTTP、路由和中间件，Pydantic 负责校验和序列化，类型注解把两者串起来。

</details>

<details><summary>2. async def 和 def 的接口有什么区别？</summary>

async def 跑在事件循环上，不能有阻塞调用；def 会被放进线程池执行，适合调用同步库。

</details>

<details><summary>3. APIRouter 是干什么的？</summary>

把一组路由拆到单独文件，带 prefix 和 tags，最后用 include_router 挂到 app 上，相当于 express.Router()。

</details>

<details><summary>4. FastAPI 怎么判断参数从哪来？</summary>

名字在路径里是路径参数，Pydantic 模型是请求体，其余简单类型是查询参数。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M31 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 31 周「FastAPI 入门」，范围是：FastAPI 第一个接口与路由；路径参数、查询参数、请求体与响应模型；依赖注入 Depends；统一异常处理与中间件；lifespan、CORS 与 OpenAPI 文档。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day216](../Day216/README.md) ｜ [总目录](../INDEX.md) ｜ [Day218 →](../Day218/README.md)
