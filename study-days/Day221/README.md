# Day 221 · SQLAlchemy 2.0 异步 ORM

> 第 32 周 · PostgreSQL 与 ORM ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-29（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 SQLAlchemy 2.0 异步 ORM 定义模型、增删改查、预加载关系，避开异步下的懒加载坑

**为什么值得学**：YokeAgent 的数据访问全部走 SQLAlchemy；async 版本的懒加载报错是最常见的线上 bug 之一，也是面试区分"用过"和"会用"的问题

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
- `node study-days/day.js 221`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 221 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 221 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 221 天：SQLAlchemy 2.0 异步 ORM」，阶段目标：用 SQLAlchemy 2.0 异步 ORM 定义模型、增删改查、预加载关系，避开异步下的懒加载坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 异步 SQLAlchemy 访问关系属性报 MissingGreenlet 怎么办？
2. Engine 和 Session 的生命周期？
3. 什么是 N+1，怎么解决？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ORM | 用类和对象操作数据库，不手写每条 SQL，相当于 Prisma / TypeORM |
| Engine | 连接池 + 数据库方言，整个进程一个 |
| Session | 一次工作单元：记录你改了哪些对象，commit 时统一写入 |
| Mapped / mapped_column | 2.0 的类型化字段声明，类型注解就是列类型 |
| relationship | 声明表之间的关系，比如 run.steps |
| N+1 查询 | 查 1 次列表，再为每一行各查 1 次关联数据，一共 N+1 次 |

**先说结论**：SQLAlchemy 2.0 的写法是"**select() 构造语句，session 执行**"，和 Drizzle 的风格很像。异步模式下**关系属性不能懒加载**，要用 `selectinload` 显式预加载，最好把关系设成 `lazy="raise_on_sql"`，忘了预加载就立刻报错，而不是在线上偶发。

#### 和 Node 的 ORM 对照

| 事情 | Prisma | SQLAlchemy 2.0 |
| --- | --- | --- |
| 定义模型 | schema.prisma | class Run(Base) + Mapped[...] |
| 查询 | prisma.run.findMany({ where }) | await session.scalars(select(Run).where(...)) |
| 带关联 | include: { steps: true } | .options(selectinload(Run.steps)) |
| 迁移 | prisma migrate | Alembic（明天） |

#### Session 在做什么

- **工作单元**：`session.add(run)` 只是登记；`run.status = "succeeded"` 只是标记"脏了"；`commit()` 时才统一生成 INSERT / UPDATE 并提交事务。
- **身份映射**：同一个 Session 里按主键查两次，拿到的是同一个 Python 对象。
- **expire_on_commit=False**：默认 commit 后所有对象过期，再读属性会重新查库；异步里这次"重新查库"会报错，所以异步项目一般关掉它。

#### 异步的坑：懒加载

同步 SQLAlchemy 里访问 `run.steps`，会偷偷发一条 SQL 把 steps 查出来（懒加载）。异步里不行：属性访问不是 await，没法在这里做异步 IO，于是抛 `MissingGreenlet`。这个报错信息很难懂，很多人在这里卡很久。三种解决办法：

| 办法 | 写法 | 适合 |
| --- | --- | --- |
| selectinload | .options(selectinload(Run.steps)) | 一对多，额外一条 WHERE run_id IN (...) 查询 |
| joinedload | .options(joinedload(Step.run)) | 多对一，用 JOIN 一次查出 |
| awaitable_attrs | await run.awaitable_attrs.steps | 偶尔临时取一下，模型要继承 AsyncAttrs |

今天的代码把关系设成 `lazy="raise_on_sql"`，忘记预加载时报的是清楚的 `'Run.steps' is not available due to lazy='raise_on_sql'`。这同时也防住了 N+1：列表页查 20 个 run 再逐个访问 steps，同步模式下会悄悄发 21 条 SQL。

#### 安装和接入 FastAPI

SQLAlchemy 2.1 的异步扩展依赖 greenlet，要装 `sqlalchemy[asyncio]`，只装 sqlalchemy 会在 import 时报 "requires that the Python 'greenlet' library is installed"。连 PG 用 asyncpg 驱动：

```
engine = create_async_engine("postgresql+asyncpg://yoke:密码从环境变量读@localhost/yoke",
                             pool_size=10, max_overflow=5, pool_pre_ping=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:   # 一个请求一个 Session
        yield session

SessionDep = Annotated[AsyncSession, Depends(get_session)]
```

规则：Engine 在 lifespan 里建、整个进程一个；Session 用 yield 依赖、每个请求一个，**不要跨请求、跨协程共享 Session**，它不是并发安全的。

**面试这样答：**SQLAlchemy 2.0 用 select() 构造语句、Session 执行，Session 是工作单元，记录对象变更，commit 时统一写入。异步模式下关系属性不能懒加载，否则抛 MissingGreenlet，我会用 selectinload 或 joinedload 显式预加载，并把关系设成 lazy="raise_on_sql"，这样忘了预加载会立刻报错，也顺带防住了 N+1。工程上 Engine 进程级单例，在 lifespan 里创建；Session 每个请求一个，通过 yield 依赖注入，expire_on_commit 设为 False。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day39_async_orm.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 221        # 打开这一天
node study-days/day.js 221 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with sqlalchemy[asyncio]==2.1.10 --with aiosqlite==0.22.1 python day39_async_orm.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class Base` |
| 14 | `class Run` |
| 27 | `class Step` |
| 36 | `def main()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""SQLAlchemy 2.0 异步 ORM：模型、一对多、预加载、聚合"""
import asyncio
```

#### 第 2 段 · 原文件第 4～7 行

```python
from sqlalchemy import ForeignKey, String, func, select
from sqlalchemy.exc import InvalidRequestError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload
```

#### 第 3 段 · 原文件第 10～11 行

```python
class Base(DeclarativeBase):
    pass
```

#### 第 4 段 · 原文件第 14～24 行

```python
class Run(Base):
    __tablename__ = "runs"
    id: Mapped[int] = mapped_column(primary_key=True)
    task: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # 一个 Run 有多个 Step，按 seq 排序；删除 Run 时一起删除 Step
    # raise_on_sql：禁止偷偷懒加载，忘了预加载直接报错，避免 N+1 和异步下的 MissingGreenlet
    steps: Mapped[list["Step"]] = relationship(
        back_populates="run", order_by="Step.seq",
        cascade="all, delete-orphan", lazy="raise_on_sql",
    )
```

#### 第 5 段 · 原文件第 27～33 行

```python
class Step(Base):
    __tablename__ = "steps"
    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("runs.id"), index=True)
    seq: Mapped[int]
    action: Mapped[str] = mapped_column(String(50))
    run: Mapped[Run] = relationship(back_populates="steps")
```

#### 第 6 段 · 原文件第 36～41 行

```python
async def main() -> None:
    # 换成 PostgreSQL 只改这一行：postgresql+asyncpg://user:pwd@host/db
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)  # 生产环境交给 Alembic
    Session = async_sessionmaker(engine, expire_on_commit=False)
```

#### 第 7 段 · 原文件第 43～48 行

```python
    async with Session() as session:
        session.add_all([
            Run(task="写周报", steps=[Step(seq=2, action="write"), Step(seq=1, action="search")]),
            Run(task="查数据", steps=[Step(seq=1, action="sql")]),
        ])
        await session.commit()
```

#### 第 8 段 · 原文件第 50～55 行

```python
    async with Session() as session:
        run = await session.scalar(select(Run).where(Run.id == 1))
        try:
            print(run.steps)  # 没有预加载就访问关系属性
        except InvalidRequestError as e:
            print("懒加载被拦截:", str(e).split(" due")[0])
```

#### 第 9 段 · 原文件第 57～59 行

```python
        stmt = select(Run).options(selectinload(Run.steps)).where(Run.id == 1)
        run = await session.scalar(stmt)
        print("预加载:", run.task, [(s.seq, s.action) for s in run.steps])
```

#### 第 10 段 · 原文件第 61～67 行

```python
        stmt = (
            select(Run.task, func.count(Step.id))
            .join(Run.steps)
            .group_by(Run.id)
            .order_by(Run.id)
        )
        print("每个 run 的步数:", (await session.execute(stmt)).all())
```

#### 第 11 段 · 原文件第 69～72 行

```python
        run.status = "succeeded"  # 改对象属性，commit 时自动生成 UPDATE
        await session.commit()
        print("更新后:", await session.scalar(select(Run.status).where(Run.id == 1)))
    await engine.dispose()
```

#### 第 12 段 · 原文件第 75 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
懒加载被拦截: 'Run.steps' is not available
预加载: 写周报 [(1, 'search'), (2, 'write')]
每个 run 的步数: [('写周报', 2), ('查数据', 1)]
更新后: succeeded
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
异步 Session 里：
run = await session.scalar(select(Run))
print(run.steps)  # 默认 lazy="select"，没预加载
会怎样？
```

- A. 正常打印 steps
- B. 报错 MissingGreenlet
- C. 返回空列表

<details><summary>答案与解析</summary>

**正确答案：B**。属性访问不能 await，懒加载没法做异步 IO。我实际运行时报的是 MissingGreenlet（被包在 StatementError 里），所以今天的代码改成了 lazy="raise_on_sql"。

</details>

### 2. 看代码，猜输出

```python
只装了 sqlalchemy==2.1.10，没有 [asyncio]，
import sqlalchemy.ext.asyncio 会怎样？
```

- A. 正常
- B. ImportError：需要 greenlet

<details><summary>答案与解析</summary>

**正确答案：B**。我实际运行报 ImportError，提示安装 sqlalchemy[asyncio]。deps 里要写 sqlalchemy[asyncio]==2.1.10。

</details>

### 3. 先作答

查 20 个 run，再循环访问每个 run.steps（同步模式、默认懒加载），一共发几条 SQL？

- A. 1 条
- B. 2 条
- C. 21 条

<details><summary>答案与解析</summary>

**正确答案：C**。这就是 N+1：1 条查列表 + 20 条查关联。用 selectinload 后变成 2 条。

</details>

### 4. 先作答

一个 AsyncSession 能不能在 asyncio.gather 的多个协程里同时用？

- A. 可以，它是线程安全的
- B. 不可以，每个并发任务用自己的 Session

<details><summary>答案与解析</summary>

**正确答案：B**。Session 不是并发安全的，同时用会出现状态错乱，要每个任务各开一个。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 异步 SQLAlchemy 访问关系属性报 MissingGreenlet 怎么办？</summary>

用 selectinload / joinedload 预加载，或 await obj.awaitable_attrs.xxx；建议关系设 lazy="raise_on_sql"。

</details>

<details><summary>2. Engine 和 Session 的生命周期？</summary>

Engine 进程级单例，lifespan 里创建和 dispose；Session 每个请求一个，用 yield 依赖注入，不跨协程共享。

</details>

<details><summary>3. 什么是 N+1，怎么解决？</summary>

查 1 次列表后为每行再查 1 次关联，共 N+1 次；用 selectinload 或 joinedload 预加载。

</details>

## 动手任务

把 M31 的 Agent 模型改成 SQLAlchemy 2.0：① 定义 `Agent` 和 `Task`（一对多），关系设 `lazy="raise_on_sql"`；② 写 `SqlAgentRepository`，实现和内存版同一个 Protocol；③ 先用 `sqlite+aiosqlite` 跑通 M31 的全部测试。交付：代码 + 测试全绿截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 SQLAlchemy 2.0 异步 ORM，以前用过 Prisma。下面是我写的模型和 repository（粘贴）。请你逐条问我：Session 的生命周期放在哪、有没有 N+1、关系加载策略对不对、并发下 Session 有没有被共享。我回答后你再告诉我有没有风险，不要直接改代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 221 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day220](../Day220/README.md) ｜ [总目录](../INDEX.md) ｜ [Day222 →](../Day222/README.md)
