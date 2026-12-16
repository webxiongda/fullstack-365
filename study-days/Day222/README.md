# Day 222 · Alembic 迁移与事务

> 第 32 周 · PostgreSQL 与 ORM ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-30（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解 Alembic 迁移的 upgrade / downgrade 机制，会用事务和保存点保证多步写入的原子性

**为什么值得学**：M32 验收要求"Alembic 迁移可以 upgrade / downgrade"；线上改表和事务回滚出错就是数据事故，面试必问 ACID 和大表加列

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
- `node study-days/day.js 222`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 222 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 222 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 222 天：Alembic 迁移与事务」，阶段目标：理解 Alembic 迁移的 upgrade / downgrade 机制，会用事务和保存点保证多步写入的原子性。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Alembic 怎么知道该执行哪些迁移？
2. 线上大表加一个 NOT NULL 列怎么做？
3. 保存点有什么用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 迁移 migration | 一份记录"表结构怎么变"的脚本，可以前进也可以后退 |
| revision | 每个迁移的版本号，Alembic 用它串成一条链 |
| alembic_version | 数据库里的一张小表，记录当前处在哪个版本 |
| autogenerate | 对比模型和数据库，自动生成迁移草稿 |
| 事务 | 一组操作要么全部成功，要么全部撤销 |
| 保存点 SAVEPOINT | 事务里的"存档点"，可以只撤销存档之后的部分 |

**先说结论**：Alembic 就是数据库的 Git：每个迁移文件有 upgrade 和 downgrade 两个函数，数据库里的 alembic_version 记住当前版本，`upgrade head` 按顺序执行没跑过的 upgrade，`downgrade -1` 倒着执行一个 downgrade。事务保证"创建 Run + 写第一个 Step"这种多步写入不会只成功一半。

#### Alembic 日常命令

```
uv add alembic
alembic init -t async migrations         # 生成异步模板，env.py 用 async engine
# env.py 里：target_metadata = Base.metadata；数据库 URL 从环境变量读
alembic revision --autogenerate -m "create runs and steps"
# 打开 migrations/versions/xxxx_create_runs_and_steps.py 人工检查！
alembic upgrade head                     # 升到最新
alembic downgrade -1                     # 回退一个版本
alembic current                          # 当前版本
alembic history                          # 版本链
```

今天的代码没有用命令行和 env.py，而是直接调用 Alembic 底层的 `Operations`（迁移文件里的 `op.create_table`、`op.add_column` 就是它），自己维护 alembic_version 表，演示的就是 `alembic upgrade` / `downgrade` 内部做的事：读当前版本 → 按顺序执行 → 更新版本号。

#### autogenerate 不是万能的

| 情况 | autogenerate 的结果 | 要做什么 |
| --- | --- | --- |
| 改列名 | 识别成"删旧列 + 加新列"，**数据会丢** | 手动改成 op.alter_column(new_column_name=...) |
| 改 server_default、Enum 值 | 经常检测不到 | 手写 |
| 数据迁移（回填字段） | 不会生成 | 手写 op.execute(...) |

规则：**生成后一定读一遍**，并且在本地跑一次 upgrade → downgrade → upgrade，确认能来回。

#### 线上大表改结构

- **加非空列**：先加可空列 → 分批回填数据 → 再加 NOT NULL，分成 2～3 个迁移，避免长时间锁表。
- **加索引**：`CREATE INDEX CONCURRENTLY`，它不能在事务里执行，Alembic 里要用 `with op.get_context().autocommit_block():`。
- **PG 支持事务性 DDL**：迁移中途失败，建表、加列会一起回滚；MySQL 的 DDL 会隐式提交，失败了只能手动收拾。
- SQLite 不支持大部分 ALTER，所以今天的 downgrade 用了 `batch_alter_table`（复制一张新表再改名）。

#### 事务和保存点

| ACID | 人话 |
| --- | --- |
| 原子性 A | 要么全做，要么全不做（今天的"回滚后行数: 0"） |
| 一致性 C | 事务前后约束都成立 |
| 隔离性 I | 并发事务互不干扰的程度，PG 默认 Read Committed |
| 持久性 D | 提交了就不会丢，靠 WAL 日志 |

```
async with session.begin():              # 块内全部成功才提交，异常自动回滚
    session.add(run)
    try:
        async with session.begin_nested():   # SAVEPOINT
            session.add(Step(...))           # 工具步骤失败只撤销这一步
            await call_tool()
    except ToolError:
        run.status = "failed"            # 外层事务继续，记录失败状态
```

坑：事务里不要调用大模型这种慢的外部请求，事务开着时会一直占着连接和行锁。先调完外部服务，再开短事务写库。

**面试这样答：**我用 Alembic 管理表结构，每个迁移有 upgrade 和 downgrade，数据库里的 alembic_version 记录当前版本。autogenerate 只是草稿，改列名会被识别成删列加列，所以生成后必须人工检查，并在本地验证 upgrade 和 downgrade 都能跑。线上大表加非空列分成加可空列、回填、加约束三步，建索引用 CONCURRENTLY。多步写入放在一个事务里保证原子性，局部可失败的步骤用 SAVEPOINT，事务里不放慢的外部调用。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day40_migrate_tx.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 222        # 打开这一天
node study-days/day.js 222 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with sqlalchemy==2.1.10 --with alembic==1.20.1 python day40_migrate_tx.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def v1_up()` |
| 15 | `def v1_down()` |
| 19 | `def v2_up()` |
| 23 | `def v2_down()` |
| 31 | `def migrate()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
"""Alembic 迁移原理（用 alembic.operations 手动跑 upgrade / downgrade）+ 事务与保存点"""
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
```

#### 第 2 段 · 原文件第 6 行

```python
engine = sa.create_engine("sqlite://")
```

#### 第 3 段 · 原文件第 9～12 行

```python
# 每个迁移 = 版本号 + upgrade + downgrade，和 alembic/versions/*.py 里的结构一样
def v1_up(op: Operations) -> None:
    op.create_table("agents", sa.Column("id", sa.Integer, primary_key=True),
                    sa.Column("name", sa.String(50), nullable=False))
```

#### 第 4 段 · 原文件第 15～16 行

```python
def v1_down(op: Operations) -> None:
    op.drop_table("agents")
```

#### 第 5 段 · 原文件第 19～20 行

```python
def v2_up(op: Operations) -> None:
    op.add_column("agents", sa.Column("model", sa.String(50), server_default="deepseek-chat"))
```

#### 第 6 段 · 原文件第 23～25 行

```python
def v2_down(op: Operations) -> None:
    with op.batch_alter_table("agents") as batch:  # SQLite 改表要用 batch 模式
        batch.drop_column("model")
```

#### 第 7 段 · 原文件第 28 行

```python
MIGRATIONS = [("a1_create_agents", v1_up, v1_down), ("b2_add_model", v2_up, v2_down)]
```

#### 第 8 段 · 原文件第 31～45 行

```python
def migrate(conn: sa.Connection, target: int) -> None:
    """target = 要升到 / 降到第几个版本（0 表示全部撤销）"""
    conn.execute(sa.text("CREATE TABLE IF NOT EXISTS alembic_version (version_num VARCHAR(32))"))
    row = conn.execute(sa.text("SELECT version_num FROM alembic_version")).scalar()
    current = [m[0] for m in MIGRATIONS].index(row) + 1 if row else 0
    op = Operations(MigrationContext.configure(conn))
    for i in range(current, target):  # 升级：按顺序执行 upgrade
        MIGRATIONS[i][1](op)
    for i in range(current - 1, target - 1, -1):  # 降级：倒序执行 downgrade
        MIGRATIONS[i][2](op)
    conn.execute(sa.text("DELETE FROM alembic_version"))
    if target:
        conn.execute(sa.text("INSERT INTO alembic_version VALUES (:v)"), {"v": MIGRATIONS[target - 1][0]})
    cols = [c["name"] for c in sa.inspect(conn).get_columns("agents")] if target else []
    print(f"迁移到 {target}: version={MIGRATIONS[target - 1][0] if target else None} 列={cols}")
```

#### 第 9 段 · 原文件第 48～51 行

```python
with engine.begin() as conn:  # begin()：块内全部成功才提交
    migrate(conn, 2)
    migrate(conn, 1)
    migrate(conn, 2)
```

#### 第 10 段 · 原文件第 53～62 行

```python
insert = sa.text("INSERT INTO agents (name) VALUES (:n)")
count = sa.text("SELECT count(*) FROM agents")
try:
    with engine.begin() as conn:
        conn.execute(insert, {"n": "planner"})
        conn.execute(insert, {"n": None})  # 违反 NOT NULL，整个事务回滚
except sa.exc.IntegrityError:
    print("事务失败已回滚")
with engine.connect() as conn:
    print("回滚后行数:", conn.execute(count).scalar())
```

#### 第 11 段 · 原文件第 64～75 行

```python
with engine.begin() as conn:
    conn.execute(insert, {"n": "planner"})
    try:
        with conn.begin_nested():  # SAVEPOINT：只撤销这一小段
            conn.execute(insert, {"n": "coder"})
            raise ValueError("工具调用失败")
    except ValueError:
        print("保存点回滚，外层事务继续")
    print("提交前行数:", conn.execute(count).scalar())
with engine.connect() as conn:
    rows = conn.execute(sa.text("SELECT name, model FROM agents")).all()
    print("最终数据:", rows)
```

### 参考输出（你的程序最后应该打印出这些）

```text
迁移到 2: version=b2_add_model 列=['id', 'name', 'model']
迁移到 1: version=a1_create_agents 列=['id', 'name']
迁移到 2: version=b2_add_model 列=['id', 'name', 'model']
事务失败已回滚
回滚后行数: 0
保存点回滚，外层事务继续
提交前行数: 1
最终数据: [('planner', 'deepseek-chat')]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
with engine.begin() as conn:
    插入 planner
    插入 name=None（违反 NOT NULL）
之后表里有几行？
```

- A. 1 行
- B. 0 行

<details><summary>答案与解析</summary>

**正确答案：B**。同一个事务里第二条失败，整个事务回滚，planner 也没了。今天的输出"回滚后行数: 0"。

</details>

### 2. 看代码，猜输出

```python
外层事务插入 planner；保存点里插入 coder 后抛异常并被捕获。
外层提交后表里有？
```

- A. planner 和 coder
- B. 只有 planner
- C. 都没有

<details><summary>答案与解析</summary>

**正确答案：B**。SAVEPOINT 只撤销存档点之后的 coder，外层事务继续提交。今天的输出"最终数据: [('planner', 'deepseek-chat')]"。

</details>

### 3. 看代码，猜输出

```python
模型里把 name 列改名为 title，跑 alembic revision --autogenerate，
生成的迁移通常是？
```

- A. alter_column 改名
- B. drop_column(name) + add_column(title)

<details><summary>答案与解析</summary>

**正确答案：B**。autogenerate 无法区分改名和删加，直接执行会丢数据，要手动改成 alter_column。

</details>

### 4. 先作答

当前版本是 b2_add_model，执行 alembic downgrade -1 会执行哪个函数？

- A. b2 的 downgrade
- B. a1 的 downgrade
- C. a1 的 upgrade

<details><summary>答案与解析</summary>

**正确答案：A**。回退一个版本就是执行当前版本的 downgrade，版本号变回 a1。今天的输出"迁移到 1: ... 列=['id', 'name']"。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Alembic 怎么知道该执行哪些迁移？</summary>

数据库里的 alembic_version 表记着当前版本，迁移文件靠 down_revision 串成链，upgrade 执行当前版本之后的所有 upgrade。

</details>

<details><summary>2. 线上大表加一个 NOT NULL 列怎么做？</summary>

先加可空列，分批回填数据，再加 NOT NULL 约束；索引用 CREATE INDEX CONCURRENTLY。

</details>

<details><summary>3. 保存点有什么用？</summary>

在事务里设存档点，失败时只回滚存档点之后的操作，外层事务可以继续，比如单个工具步骤失败但 Run 仍要记录状态。

</details>

## 动手任务

在 YokeAgent 里 `alembic init -t async migrations`：① env.py 接上 `Base.metadata`，URL 从环境变量 `DATABASE_URL` 读；② autogenerate 出 agents / tasks 表的第一个迁移，人工检查后提交；③ 再加一个迁移给 agents 加 `description` 列；④ 本地执行 upgrade head → downgrade -1 → upgrade head，三次都成功。交付：两个迁移文件 + 三条命令的输出截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 Alembic 迁移和数据库事务。请你给我 3 个线上场景，让我说出迁移和事务方案：比如"给 1000 万行的 steps 表加一个非空列"、"一次 Agent 运行要写 run 和多个 step，中间某个工具失败"、"autogenerate 生成了 drop_column"。一次一个，听完我的方案后指出风险并追问，不要直接给标准方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 222 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day221](../Day221/README.md) ｜ [总目录](../INDEX.md) ｜ [Day223 →](../Day223/README.md)
