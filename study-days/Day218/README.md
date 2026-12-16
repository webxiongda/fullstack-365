# Day 218 · PostgreSQL：建表、约束与 JSONB

> 第 32 周 · PostgreSQL 与 ORM ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-26（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 PostgreSQL 的类型和约束建出 Agent / Run 表，知道什么时候用 JSONB、怎么查

**为什么值得学**：约束是数据正确性的最后一道防线；M32 要求 Step 用 JSONB 存输入输出，面试常问"JSONB 和普通列怎么选"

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
- `node study-days/day.js 218`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 218 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 218 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 218 天：PostgreSQL：建表、约束与 JSONB」，阶段目标：能用 PostgreSQL 的类型和约束建出 Agent / Run 表，知道什么时候用 JSONB、怎么查。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 已经有 Pydantic 校验了，为什么还要数据库约束？
2. JSON 和 JSONB 的区别？
3. 什么数据适合放 JSONB？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| PostgreSQL | 开源关系型数据库，简称 PG，AI 应用的首选（自带 JSONB，装 pgvector 就能做向量检索） |
| 主键 PRIMARY KEY | 每行的唯一身份证，不能重复也不能为空 |
| 外键 FOREIGN KEY | "这一列的值必须在另一张表里存在"，比如 run.agent_id 必须是真实的 agent |
| 约束 constraint | 数据库替你把关的规则：NOT NULL、UNIQUE、CHECK、外键 |
| JSONB | PG 的二进制 JSON 类型，可以按字段查询、建索引 |
| GIN 索引 | 给 JSONB、数组、全文检索用的索引，能快速回答"包含某个键值吗" |

**先说结论**：校验要做两层。Pydantic 在接口边界拦住大部分错误，数据库约束兜住并发、脚本、后台任务这些绕过接口的写入。结构固定、要筛选和关联的字段建成普通列；结构不固定、主要是整块读写的数据放 JSONB。

#### PG 常用类型

| 场景 | PG 类型 | 说明 |
| --- | --- | --- |
| 自增主键 | bigint GENERATED ALWAYS AS IDENTITY | 新写法，替代 serial；表大了用 bigint 不怕溢出 |
| 对外暴露的 ID | uuid | 不可猜测，适合放在 URL 里 |
| 字符串 | text / varchar(n) | PG 里两者性能一样，需要长度限制才用 varchar(n) |
| 时间 | timestamptz | 带时区，统一存 UTC，**不要用 timestamp** |
| 金额 / token 费用 | numeric(12, 6) | 精确小数，不能用 float |
| 不固定结构 | jsonb | Step 的输入输出、模型原始返回 |

#### YokeAgent 的建表语句（PostgreSQL 写法）

```
CREATE TABLE agents (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       text NOT NULL UNIQUE,
    max_steps  int  NOT NULL DEFAULT 10 CHECK (max_steps BETWEEN 1 AND 50),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE runs (
    id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    agent_id bigint NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    status   text NOT NULL DEFAULT 'pending'
             CHECK (status IN ('pending', 'running', 'succeeded', 'failed')),
    meta     jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX idx_runs_meta ON runs USING gin (meta);   -- 支持 @> 包含查询

-- JSONB 查询
SELECT meta -> 'tools'      FROM runs;                     -- 取出 jsonb
SELECT meta ->> 'model'     FROM runs;                     -- 取出 text
SELECT * FROM runs WHERE meta @> '{"priority": "high"}';    -- 包含，能走 GIN 索引
SELECT * FROM runs WHERE meta ? 'tools';                   -- 有没有这个键
```

#### JSON 还是 JSONB

|  | json | jsonb |
| --- | --- | --- |
| 存储 | 原样存文本 | 解析成二进制 |
| 写入 | 快一点 | 要解析，慢一点 |
| 查询 | 每次重新解析，慢 | 快，能建 GIN 索引 |
| 键顺序和重复键 | 保留 | 不保留顺序，重复键只留最后一个 |

几乎所有场景都选 jsonb。前端类比：json 像存了一段 JSON.stringify 的字符串，jsonb 像存了 JSON.parse 之后的对象。

#### 今天的代码为什么用 SQLite

SQLite 是 Python 自带的，不用装服务就能演示约束和 JSON 查询。和 PG 的差异要记住：**SQLite 默认不检查外键**，要先执行 `PRAGMA foreign_keys = ON`；SQLite 的类型很宽松，往 INTEGER 列塞字符串也可能成功；SQLite 的 `->>` 要写 JSON 路径 `'$.model'`，PG 直接写键名 `'model'`。

#### 什么时候用 JSONB，什么时候拆列

- 要 WHERE 筛选、JOIN、排序、做唯一约束的（status、agent_id、created_at）：**普通列**。
- 结构跟着工具变的（search 工具返回 hits，sql 工具返回 rows）：**JSONB**。
- 反模式：把所有字段都塞进一个 data jsonb，等于放弃了约束和类型，查询也写不好。

**面试这样答：**我会把校验做两层，接口用 Pydantic，数据库用 NOT NULL、UNIQUE、CHECK 和外键兜底，因为后台任务和脚本会绕过接口写库。PG 里时间用 timestamptz，主键用 identity，金额用 numeric。结构固定、需要筛选关联的字段建普通列，结构不固定的数据用 JSONB，比如 Agent 每一步的工具输入输出；JSONB 是解析后的二进制格式，查询比 json 快，可以建 GIN 索引支持 @> 包含查询。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day36_schema_json.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 218        # 打开这一天
node study-days/day.js 218 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day36_schema_json.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 23 | `def try_sql()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
"""建表、约束与 JSON 字段（用 SQLite 演示，PostgreSQL 写法见讲解）"""
import json
import sqlite3
```

#### 第 2 段 · 原文件第 5～20 行

```python
conn = sqlite3.connect(":memory:")
conn.execute("PRAGMA foreign_keys = ON")  # SQLite 默认不检查外键，PostgreSQL 默认检查
conn.executescript("""
CREATE TABLE agents (
    id        INTEGER PRIMARY KEY,
    name      TEXT    NOT NULL UNIQUE,
    max_steps INTEGER NOT NULL DEFAULT 10 CHECK (max_steps BETWEEN 1 AND 50)
);
CREATE TABLE runs (
    id       INTEGER PRIMARY KEY,
    agent_id INTEGER NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    status   TEXT    NOT NULL DEFAULT 'pending'
             CHECK (status IN ('pending', 'running', 'succeeded', 'failed')),
    meta     TEXT    NOT NULL DEFAULT '{}' CHECK (json_valid(meta))
);
""")
```

#### 第 3 段 · 原文件第 23～28 行

```python
def try_sql(label: str, sql: str, params: tuple = ()) -> None:
    try:
        conn.execute(sql, params)
        print(f"{label}: OK")
    except sqlite3.IntegrityError as e:
        print(f"{label}: {e}")
```

#### 第 4 段 · 原文件第 31～37 行

```python
try_sql("新建 planner", "INSERT INTO agents (name) VALUES (?)", ("planner",))
try_sql("重名", "INSERT INTO agents (name) VALUES (?)", ("planner",))
try_sql("缺 name", "INSERT INTO agents (max_steps) VALUES (5)")
try_sql("步数 99", "INSERT INTO agents (name, max_steps) VALUES ('coder', 99)")
try_sql("不存在的 agent", "INSERT INTO runs (agent_id) VALUES (999)")
try_sql("非法状态", "INSERT INTO runs (agent_id, status) VALUES (1, 'done')")
try_sql("非法 JSON", "INSERT INTO runs (agent_id, meta) VALUES (1, '{bad')")
```

#### 第 5 段 · 原文件第 39～44 行

```python
metas = [
    {"model": "deepseek-chat", "priority": "high", "tools": ["search", "sql"]},
    {"model": "qwen-max", "priority": "low", "tools": []},
]
for m in metas:
    conn.execute("INSERT INTO runs (agent_id, meta) VALUES (1, ?)", (json.dumps(m),))
```

#### 第 6 段 · 原文件第 46～52 行

```python
# ->> 取出文本值，和 PostgreSQL JSONB 的 ->> 写法一样
rows = conn.execute(
    "SELECT id, meta ->> '$.model', json_array_length(meta, '$.tools') "
    "FROM runs WHERE meta ->> '$.priority' = 'high'"
).fetchall()
print("高优先级 run:", rows)
print("status 走默认值:", conn.execute("SELECT status, meta FROM runs WHERE id = 1").fetchone())
```

#### 第 7 段 · 原文件第 54～55 行

```python
conn.execute("DELETE FROM agents WHERE id = 1")  # 级联删除它的 runs
print("删除 agent 后剩余 runs:", conn.execute("SELECT count(*) FROM runs").fetchone()[0])
```

### 参考输出（你的程序最后应该打印出这些）

```text
新建 planner: OK
重名: UNIQUE constraint failed: agents.name
缺 name: NOT NULL constraint failed: agents.name
步数 99: CHECK constraint failed: max_steps BETWEEN 1 AND 50
不存在的 agent: FOREIGN KEY constraint failed
非法状态: CHECK constraint failed: status IN ('pending', 'running', 'succeeded', 'failed')
非法 JSON: CHECK constraint failed: json_valid(meta)
高优先级 run: [(1, 'deepseek-chat', 2)]
status 走默认值: ('pending', '{"model": "deepseek-chat", "priority": "high", "tools": ["search", "sql"]}')
删除 agent 后剩余 runs: 0
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
SQLite 里建了 REFERENCES agents(id) 的外键，
没有执行 PRAGMA foreign_keys = ON，
插入 agent_id = 999（不存在）会怎样？
```

- A. 报 FOREIGN KEY constraint failed
- B. 插入成功

<details><summary>答案与解析</summary>

**正确答案：B**。SQLite 默认不检查外键，我实际运行插入成功、count 为 1。PostgreSQL 默认检查，会直接报错。

</details>

### 2. 看代码，猜输出

```python
PG 里 meta = '{"model": "x"}'
meta -> 'model' 和 meta ->> 'model' 的区别？
```

- A. 没区别
- B. -&gt; 返回 jsonb（"x" 带引号），-&gt;&gt; 返回 text（x）

<details><summary>答案与解析</summary>

**正确答案：B**。-&gt; 取出的还是 JSON 值，-&gt;&gt; 取出文本。比较字符串时要用 -&gt;&gt;。SQLite 里同样如此：-&gt; 得到 '"x"'，-&gt;&gt; 得到 'x'。

</details>

### 3. 先作答

Run 的 status 经常用来筛选，应该怎么存？

- A. 放进 meta jsonb 里
- B. 单独一列 + CHECK 约束 + 索引

<details><summary>答案与解析</summary>

**正确答案：B**。要筛选、要约束的字段建普通列；JSONB 放结构不固定、整块读写的数据。

</details>

### 4. 先作答

PG 里存"创建时间"推荐哪个类型？

- A. timestamp
- B. timestamptz
- C. text

<details><summary>答案与解析</summary>

**正确答案：B**。timestamptz 按 UTC 存储，读取时按会话时区转换，不会出现时区错乱。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 已经有 Pydantic 校验了，为什么还要数据库约束？</summary>

后台任务、脚本、并发写入会绕过接口；约束是最后一道防线，比如 UNIQUE 能防止并发下重复创建。

</details>

<details><summary>2. JSON 和 JSONB 的区别？</summary>

json 存原文本，jsonb 存解析后的二进制，查询更快、能建 GIN 索引，不保留键顺序。几乎都用 jsonb。

</details>

<details><summary>3. 什么数据适合放 JSONB？</summary>

结构不固定、主要整块读写的数据，如 Agent 每一步的工具输入输出；要筛选和关联的字段建普通列。

</details>

## 动手任务

用 Docker 起一个 PG 试一试（`docker run -d --name pg -e POSTGRES_PASSWORD=$PG_PW -p 5432:5432 postgres:16`，密码用环境变量，不写进文件）：① 用 psql 执行上面的建表语句；② 分别插入违反 NOT NULL、UNIQUE、CHECK、外键的数据，记下 4 条报错；③ 插 3 条带 meta 的 run，用 `@>` 查出高优先级的。交付：一个 `sql/day36.sql` 文件 + 报错截图。没有 Docker 就把今天的 SQLite 脚本改成 tasks 表再跑一遍。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学 PostgreSQL 建表、约束和 JSONB，下面是我给 Agent 平台设计的 agents、runs、steps 三张表（粘贴 DDL）。请你像数据库 Review 一样提问：类型选得对不对、约束有没有漏、哪些字段不该放进 JSONB、外键的删除策略是否合理。只提问题和理由，让我自己改。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 218 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day217](../Day217/README.md) ｜ [总目录](../INDEX.md) ｜ [Day219 →](../Day219/README.md)
