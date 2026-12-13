# Day 041 · 项目 M6：接入 PostgreSQL

> 第 6 周 · PostgreSQL 与 ORM ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-23（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M6：YokeAgent 接入 PostgreSQL，表结构由 Alembic 管理，Run / Step 一对多，Step 用 JSONB，列表分页、常用查询有索引

**为什么值得学**：数据落库后 YokeAgent 才算一个真正的服务；"Step 为什么用 JSONB、索引怎么建"是讲这个项目时一定会被追问的点

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M6 里 Step 为什么用 JSONB？
2. 换成 PostgreSQL 时改了哪些层？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，把 M5 的内存存储换成 PostgreSQL。验收标准：

- `docker compose up` 起 PostgreSQL；
- Alembic 迁移可以 upgrade / downgrade；
- Run 和 Step 是一对多，Step 用 JSONB 存输入输出；
- 列表接口分页，常用查询有索引。

#### 第 1 步：docker compose 起数据库（15 分钟）

```
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: yoke
      POSTGRES_DB: yoke
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}   # 从 .env 读，.env 进 .gitignore
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U yoke"]
      interval: 5s
volumes:
  pgdata:
```

坑：密码不要写死在 compose 文件里；仓库里只放 `.env.example`，值留空。

#### 第 2 步：配置（15 分钟）

用 pydantic-settings 读 `DATABASE_URL=postgresql+asyncpg://yoke:...@localhost:5432/yoke`。Engine 在 lifespan 里创建、关闭时 dispose；Session 用 yield 依赖（第 39 天）。

#### 第 3 步：模型（30 分钟）

新增 Run 和 Step：Step 有 `run_id` 外键（ON DELETE CASCADE）、`seq` 序号、`input` / `output` 两个 JSONB 列。用 `JSON().with_variant(JSONB(), "postgresql")`，PG 上是 JSONB，SQLite 单元测试里退回 JSON。下面代码的第一段输出就是这个模型编译成 PG 的真实 DDL：`output JSONB NOT NULL`。

#### 第 4 步：Alembic（30 分钟）

`alembic init -t async migrations`，env.py 接 `Base.metadata`，autogenerate 后**逐行检查**：外键的 ondelete、JSONB 类型、索引是否都在。然后跑 upgrade head → downgrade base → upgrade head，三次都成功才算过。

#### 第 5 步：PostgreSQL 版 repository（40 分钟）

实现和内存版同一个 Protocol，router 和 service 不改。只改 `get_repo`，让它依赖 SessionDep。坑：重名检查不要只靠"先查再插"，并发时会两个都通过，要靠 UNIQUE 约束，捕获 IntegrityError 转成 AppError("AGENT_EXISTS")。

#### 第 6 步：分页和索引（30 分钟）

- 列表接口：`ORDER BY id DESC LIMIT size OFFSET (page-1)*size`，另查 total。下面代码 7 条数据每页 3 条，第 3 页只剩 [1]。
- 索引：`steps(run_id, seq)` 唯一联合索引，回放按顺序读，同时防止同一 run 出现重复序号；`runs(status)` 支持按状态筛选。
- 用 `EXPLAIN ANALYZE` 确认回放查询是 Index Scan，截图放 README。

#### 第 7 步：测试（20 分钟）

单元测试继续用内存版或 SQLite；再加一组集成测试连 docker 里的 PG（单独的 yoke_test 库），每个测试结束回滚事务，保证互不影响。

#### 第 8 步：README（10 分钟）

写清启动步骤（cp .env.example .env → docker compose up -d → alembic upgrade head → uvicorn），并画一张 ER 图：agents 1—N tasks，runs 1—N steps。

**面试这样答：**M6 把数据落到 PostgreSQL，用 SQLAlchemy 2.0 异步访问、Alembic 管理表结构，迁移都能 upgrade 和 downgrade。Run 和 Step 是一对多，Step 的输入输出因工具而异、结构不固定，所以用 JSONB 存；按 run_id + seq 建唯一联合索引，回放时按顺序走索引读取，同时防止重复序号。要筛选的 status 是普通列加索引，列表接口分页。因为 repository 遵守同一个 Protocol，从内存版换到 PG 版时上层代码没有改动。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day41_m6_models.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 41        # 打开这一天
node study-days/day.js 41 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with sqlalchemy[asyncio]==2.1.10 --with aiosqlite==0.22.1 python day41_m6_models.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `class Base` |
| 19 | `class Run` |
| 26 | `class Step` |
| 35 | `def list_runs()` |
| 44 | `def main()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""M6 精简版：Run / Step 一对多，Step 用 JSONB 存输入输出，联合索引 + 分页"""
import asyncio
```

#### 第 2 段 · 原文件第 4～9 行

```python
from sqlalchemy import JSON, ForeignKey, Index, String, func, select
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.schema import CreateIndex, CreateTable
```

#### 第 3 段 · 原文件第 11～12 行

```python
# PostgreSQL 上用 JSONB，SQLite 测试时退回普通 JSON
JsonB = JSON().with_variant(postgresql.JSONB(), "postgresql")
```

#### 第 4 段 · 原文件第 15～16 行

```python
class Base(DeclarativeBase):
    pass
```

#### 第 5 段 · 原文件第 19～23 行

```python
class Run(Base):
    __tablename__ = "runs"
    id: Mapped[int] = mapped_column(primary_key=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    steps: Mapped[list["Step"]] = relationship(order_by="Step.seq", lazy="raise_on_sql")
```

#### 第 6 段 · 原文件第 26～32 行

```python
class Step(Base):
    __tablename__ = "steps"
    __table_args__ = (Index("uq_steps_run_seq", "run_id", "seq", unique=True),)
    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("runs.id", ondelete="CASCADE"))
    seq: Mapped[int]
    output: Mapped[dict] = mapped_column(JsonB, default=dict)
```

#### 第 7 段 · 原文件第 35～41 行

```python
async def list_runs(session: AsyncSession, page: int, size: int) -> dict:
    """列表接口的分页：先查总数，再 ORDER BY + LIMIT / OFFSET"""
    total = await session.scalar(select(func.count()).select_from(Run))
    rows = await session.scalars(
        select(Run).order_by(Run.id.desc()).limit(size).offset((page - 1) * size)
    )
    return {"total": total, "page": page, "items": [r.id for r in rows]}
```

#### 第 8 段 · 原文件第 44～47 行

```python
async def main() -> None:
    pg = postgresql.dialect()
    print(str(CreateTable(Step.__table__).compile(dialect=pg)).strip())
    print(str(CreateIndex(next(iter(Step.__table__.indexes))).compile(dialect=pg)))
```

#### 第 9 段 · 原文件第 49～64 行

```python
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    Session = async_sessionmaker(engine, expire_on_commit=False)
    async with Session() as s:
        for i in range(1, 8):
            s.add(Run(id=i))
        s.add_all([Step(run_id=1, seq=n, output={"tool": "search", "hits": n}) for n in (2, 1)])
        await s.commit()
        print("第 1 页:", await list_runs(s, 1, 3))
        print("第 3 页:", await list_runs(s, 3, 3))
        steps = await s.scalars(select(Step).where(Step.run_id == 1).order_by(Step.seq))
        print("回放 run 1:", [(st.seq, st.output) for st in steps])
        s.add(Step(run_id=1, seq=1, output={}))
        try:
            await s.commit()
```

#### 第 10 段 · 原文件第 65～68 行

```python
        except IntegrityError:  # 同一 run 的序号重复，被唯一索引拦住
            await s.rollback()
            print("重复序号被拒绝，run 1 仍有", await s.scalar(select(func.count(Step.id))), "步")
    await engine.dispose()
```

#### 第 11 段 · 原文件第 71 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
CREATE TABLE steps (
	id SERIAL NOT NULL,
	run_id INTEGER NOT NULL,
	seq INTEGER NOT NULL,
	output JSONB NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(run_id) REFERENCES runs (id) ON DELETE CASCADE
)
CREATE UNIQUE INDEX uq_steps_run_seq ON steps (run_id, seq)
第 1 页: {'total': 7, 'page': 1, 'items': [7, 6, 5]}
第 3 页: {'total': 7, 'page': 3, 'items': [1]}
回放 run 1: [(1, {'tool': 'search', 'hits': 1}), (2, {'tool': 'search', 'hits': 2})]
重复序号被拒绝，run 1 仍有 2 步
```

## 本周项目里程碑 M6

**接入 PostgreSQL** ｜ 技术栈：SQLAlchemy 2.0 async + Alembic

数据落到 PostgreSQL，表结构由 Alembic 管理，docker compose 一键起数据库

验收标准：

- [ ] docker compose up 起 PostgreSQL
- [ ] Alembic 迁移可以 upgrade / downgrade
- [ ] Run 和 Step 是一对多，Step 用 JSONB 存输入输出
- [ ] 列表接口分页，常用查询有索引

**面试讲法**：Step 的输入输出结构不固定，用 JSONB 存；按 run_id + 序号建联合索引，回放时按顺序读取。

## 自测题（先作答，再点开答案）

### 1. 先作答

7 条 run，按 id 倒序，每页 3 条。第 3 页是？

- A. [3, 2, 1]
- B. [1]
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。OFFSET 6 LIMIT 3，只剩 id=1。今天的输出"第 3 页: {total: 7, page: 3, items: [1]}"。

</details>

### 2. 看代码，猜输出

```python
"同名 Agent 不能重复"只在 service 里先查再插，
并发两个同名请求会怎样？
```

- A. 一定只成功一个
- B. 可能两个都成功

<details><summary>答案与解析</summary>

**正确答案：B**。两个请求同时查到"不存在"，然后都插入。要靠 UNIQUE 约束兜底，捕获 IntegrityError 转成业务错误。

</details>

### 3. 先作答

steps 上建 (run_id, seq) 唯一索引有什么用？

- A. 只为了查询快
- B. 回放时按序读走索引，同时防止同一 run 序号重复

<details><summary>答案与解析</summary>

**正确答案：B**。一个索引两个作用：今天的输出里重复写入 seq=1 被拒绝，run 1 仍然只有 2 步。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M6 里 Step 为什么用 JSONB？</summary>

不同工具的输入输出结构不同，用 JSONB 整块存，查询时按 run_id + seq 走联合索引读取，不按 JSON 内部字段筛选。

</details>

<details><summary>2. 换成 PostgreSQL 时改了哪些层？</summary>

只新增 PostgreSQL 版 repository 并改 get_repo，router 和 service 不变，因为两种实现遵守同一个 Protocol。

</details>

## 动手任务

① 按上面 8 步完成 M6，`docker compose up -d && alembic upgrade head` 一次跑通；② upgrade / downgrade 来回执行成功（贴命令输出）；③ `GET /runs?page=1&size=20` 分页接口和 `GET /runs/{id}/steps` 回放接口；④ README 加 ER 图和回放查询的 EXPLAIN ANALYZE 截图；⑤ commit：`feat: M6 接入 PostgreSQL 与 Alembic`。最后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M6：PostgreSQL + SQLAlchemy 2.0 async + Alembic，Run / Step 一对多，Step 输入输出用 JSONB，steps 有 (run_id, seq) 唯一索引。下面是模型、迁移文件和 repository（粘贴）。请你按面试官深挖项目的方式问我：为什么用 JSONB、索引怎么设计、分页有什么问题、迁移怎么保证可回退、并发写入怎么防重复。一次一个问题，追问到我答不上来为止，最后告诉我哪里需要改进。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 41 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day040](../Day040/README.md) ｜ [总目录](../INDEX.md) ｜ [Day042 →](../Day042/README.md)
