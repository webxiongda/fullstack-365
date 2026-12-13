# Day 225 · Prompt 版本管理

> 第 33 周 · 版本与配置管理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-26（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把 Prompt 当成代码来管：版本只追加不修改、内容哈希去重、用标签（production / staging）指向版本，并用 sqlite3 跑通发布、上线和回滚

**为什么值得学**："你们改 Prompt 怎么管理、出问题怎么回滚"是 Agent 平台岗的常见追问；M33 的配置版本管理就是从今天的 Prompt 版本表长出来的

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Prompt 版本管理的核心设计？
2. 为什么每次 Run 要记 Prompt 版本和 sha？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Prompt 版本 | 某个 Prompt 在某一时刻的完整快照，有递增的版本号，发布后不再修改 |
| 不可变（immutable） | 版本一旦写入就不能 UPDATE / DELETE，想改只能发布新版本 |
| 内容哈希 sha | 对模板文本算 sha256，内容一样哈希就一样，用来去重和校验"线上跑的到底是哪份文本" |
| 标签 label | production、staging 这类名字，只是指向某个版本号的指针，上线和回滚都是移动指针 |
| 模板变量 | Prompt 里的 `{company}`、`{q}` 这种占位符，运行时再填 |
| 可追溯 | 每次 Run 都记下用了哪个 Prompt 的哪个版本和 sha，出问题能定位到具体改动 |

**结论**：Prompt 决定了 Agent 的行为，改一句话就可能让成功率掉 10 个点，所以它要按代码的标准管：**每次修改生成新版本，旧版本不可变；业务代码只引用"名字 + 标签"，不写死文本；上线 = 把 production 标签指向新版本，回滚 = 指回旧版本**。整个过程不需要重新部署代码。

**1. 为什么不能直接写在代码里**：Prompt 写死在 Python 字符串里，改一次就要发一次版，产品和运营想调措辞只能找开发；更麻烦的是线上出问题时，你很难回答"这次 Run 用的是哪版 Prompt"。把 Prompt 存进数据库、带版本号，就能做到：改 Prompt 不发版、每次 Run 可追溯、出事秒级回滚。代价是多了一张表和一套发布流程，Prompt 修改也要走评审，这正是我们想要的。

**2. 表怎么设计**（今天用 sqlite3 演示，生产用 PostgreSQL，写法几乎一样）

```
CREATE TABLE prompt_version (
  name TEXT, version INTEGER, template TEXT, sha TEXT, note TEXT,
  created_by TEXT, created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (name, version));
CREATE TABLE prompt_label (name TEXT, label TEXT, version INTEGER,
  PRIMARY KEY (name, label));
```

- **不可变靠数据库保证，不靠自觉**：今天的代码用 `BEFORE UPDATE` / `BEFORE DELETE` 触发器直接 `RAISE(ABORT)`。PostgreSQL 里可以写同样的触发器，再加上"应用账号只有 INSERT 和 SELECT 权限"。
- **内容哈希去重**：重复提交同样的文本不产生新版本，代码里第三次 `publish` 返回的还是 2。sha 还会写进 Run 记录，排查时对一下 sha 就知道线上文本有没有被人绕过流程改过。
- **标签表单独一张**：标签是"可变的指针"，版本是"不可变的数据"，两者分开，权限也可以分开（谁能发布、谁能改 production）。

**3. 前端类比**：这套设计和 **npm** 一模一样。`npm publish` 发布的版本不能覆盖（同一版本号不能再发）；`latest`、`next` 是 dist-tag，`npm dist-tag add pkg@1.2.0 latest` 只是移动指针。也像前端静态资源的**内容哈希文件名**：`app.3f9a1c.js` 内容不变哈希不变，回滚就是让 index.html 重新指向旧文件。

**4. 版本号用什么**：自增整数最简单，适合平台内部；也可以用语义化版本（1.2.0），但 Prompt 很难判断"是不是破坏性改动"，所以 YokeAgent 用**自增版本号 + 备注 + sha**，"有多大影响"交给评测结果说话（第 227 天）。

**5. 渲染和追溯**：`render("support", "production", q=...)` 返回版本号、sha 和渲染后的文本。Agent Runtime 把 `prompt_name / prompt_version / prompt_sha` 写进 Run 表和 Trace 的 Span 属性里（第 30 周）。这样在 Langfuse 里看到一条失败的 Trace，就能直接跳到对应的 Prompt 版本。注意：模板变量缺了会抛 `KeyError`，发布时应该用一组样例变量先渲染一遍做校验。

**6. 常见坑**

- 给 production 标签做了缓存却没有失效机制：标签改了，Worker 还在用旧版本。做法是缓存时间短（例如 30 秒）或者改标签时发通知让 Worker 刷新。
- 只版本化了 Prompt，没版本化模型名、温度、工具列表：明天会讲，这些要合成一份**配置快照**一起版本化。
- 允许"临时改一下线上 Prompt"：没有版本记录的修改是事故复盘时最难查的。

**在 YokeAgent 里**：每个 Agent 的系统提示词、工具描述、Few-shot 示例都存在版本表里，后台的 Prompt 编辑页每次保存都是一次 publish，页面上显示版本历史和 diff；Run 详情页能看到这次用的版本号。

**面试这样答：**我把 Prompt 当代码管理。数据库里有一张版本表，每次修改都插入新版本，旧版本用触发器和数据库权限保证不可变，内容用 sha256 去重。另有一张标签表，production、staging 只是指向版本号的指针，业务代码只按名字加标签取 Prompt。上线就是把 production 指向新版本，回滚就是指回旧版本，不用重新部署。每次 Run 都记录 Prompt 的版本号和 sha，出问题能直接定位到是哪次改动。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day225_prompt_versions.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 225        # 打开这一天
node study-days/day.js 225 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day225_prompt_versions.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 18 | `def publish()` |
| 28 | `def set_label()` |
| 33 | `def render()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Prompt 版本管理：版本只追加不修改；"production" 这类标签像 npm 的 dist-tag，只是指向某个版本的指针
import hashlib
import sqlite3
```

#### 第 2 段 · 原文件第 5～15 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE prompt_version (
  name TEXT NOT NULL, version INTEGER NOT NULL, template TEXT NOT NULL,
  sha TEXT NOT NULL, note TEXT NOT NULL, PRIMARY KEY (name, version));
CREATE TABLE prompt_label (name TEXT, label TEXT, version INTEGER, PRIMARY KEY (name, label));
CREATE TRIGGER pv_no_update BEFORE UPDATE ON prompt_version
BEGIN SELECT RAISE(ABORT, '版本不可变：请发布新版本'); END;
CREATE TRIGGER pv_no_delete BEFORE DELETE ON prompt_version
BEGIN SELECT RAISE(ABORT, '版本不可删除'); END;
""")
```

#### 第 3 段 · 原文件第 18～25 行

```python
def publish(name: str, template: str, note: str) -> int:
    sha = hashlib.sha256(template.encode()).hexdigest()[:8]
    same = db.execute("SELECT version FROM prompt_version WHERE name=? AND sha=?", (name, sha)).fetchone()
    if same:
        return same[0]                      # 内容完全一样：不产生新版本，返回已有版本号
    v = db.execute("SELECT COALESCE(MAX(version), 0) + 1 FROM prompt_version WHERE name=?", (name,)).fetchone()[0]
    db.execute("INSERT INTO prompt_version VALUES (?, ?, ?, ?, ?)", (name, v, template, sha, note))
    return v
```

#### 第 4 段 · 原文件第 28～30 行

```python
def set_label(name: str, label: str, version: int) -> None:
    db.execute("INSERT INTO prompt_label VALUES (?, ?, ?) ON CONFLICT(name, label) "
               "DO UPDATE SET version = excluded.version", (name, label, version))
```

#### 第 5 段 · 原文件第 33～38 行

```python
def render(name: str, label: str, **variables: str) -> tuple[int, str, str]:
    # 业务代码只认"名字 + 标签"，不写死版本号；返回版本号和 sha，写进 Run 记录方便追溯
    v, tpl, sha = db.execute(
        "SELECT p.version, p.template, p.sha FROM prompt_label l JOIN prompt_version p "
        "ON p.name = l.name AND p.version = l.version WHERE l.name=? AND l.label=?", (name, label)).fetchone()
    return v, sha, tpl.format(**variables)
```

#### 第 6 段 · 原文件第 41～44 行

```python
v1 = publish("support", "你是客服助手。用户问题：{q}", "初版")
v2 = publish("support", "你是{company}的客服助手，只回答售后问题。用户问题：{q}", "限定范围")
again = publish("support", "你是{company}的客服助手，只回答售后问题。用户问题：{q}", "重复提交")
print("发布:", v1, v2, "重复内容返回:", again)
```

#### 第 7 段 · 原文件第 46～49 行

```python
set_label("support", "production", v1)
set_label("support", "staging", v2)
print("production ->", render("support", "production", q="怎么退货"))
print("staging    ->", render("support", "staging", company="Yoke", q="怎么退货"))
```

#### 第 8 段 · 原文件第 51～56 行

```python
for sql in ["UPDATE prompt_version SET template='偷偷改' WHERE version=1",
            "DELETE FROM prompt_version WHERE version=1"]:
    try:
        db.execute(sql)
    except sqlite3.IntegrityError as e:
        print("被拦住:", e)
```

#### 第 9 段 · 原文件第 58～61 行

```python
set_label("support", "production", v2)      # 上线 = 移动指针，回滚 = 指回 v1
print("上线后 production ->", render("support", "production", company="Yoke", q="怎么退货")[:2])
for row in db.execute("SELECT version, sha, note FROM prompt_version ORDER BY version"):
    print("历史:", row)
```

### 参考输出（你的程序最后应该打印出这些）

```text
发布: 1 2 重复内容返回: 2
production -> (1, 'c532f621', '你是客服助手。用户问题：怎么退货')
staging    -> (2, 'eca2ea30', '你是Yoke的客服助手，只回答售后问题。用户问题：怎么退货')
被拦住: 版本不可变：请发布新版本
被拦住: 版本不可删除
上线后 production -> (2, 'eca2ea30')
历史: (1, 'c532f621', '初版')
历史: (2, 'eca2ea30', '限定范围')
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，第一行输出是？
print("发布:", v1, v2, "重复内容返回:", again)
```

- A. 发布: 1 2 重复内容返回: 3
- B. 发布: 1 2 重复内容返回: 2
- C. 发布: 1 2 重复内容返回: None

<details><summary>答案与解析</summary>

**正确答案：B**。第三次提交的文本和 v2 完全一样，sha 相同，publish 直接返回已有的版本号 2，不产生新版本。

</details>

### 2. 看代码，猜输出

```python
# 执行这句会怎样？
db.execute("UPDATE prompt_version SET template='偷偷改' WHERE version=1")
```

- A. 成功修改 v1
- B. 抛 sqlite3.IntegrityError：版本不可变：请发布新版本
- C. 静默忽略

<details><summary>答案与解析</summary>

**正确答案：B**。BEFORE UPDATE 触发器里 RAISE(ABORT, ...) 会让语句失败，Python 侧拿到的是 sqlite3.IntegrityError。

</details>

### 3. 先作答

线上发现新版 Prompt 让成功率下降，最快的回滚方式是？

- A. 改回代码里的字符串再发版
- B. 把 production 标签指回上一个版本号
- C. 删除新版本

<details><summary>答案与解析</summary>

**正确答案：B**。标签是指针，回滚就是改一行 prompt_label，秒级生效；版本本身不可删除。

</details>

### 4. 先作答

Run 表里为什么除了 prompt_version 还要记 prompt_sha？

- A. sha 更短，省空间
- B. 用来核对线上实际用的文本，发现绕过流程的修改
- C. sha 用来排序

<details><summary>答案与解析</summary>

**正确答案：B**。版本号说的是"应该是哪份"，sha 证明"实际是哪份"，两者对不上就说明有人绕过了发布流程。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Prompt 版本管理的核心设计？</summary>

版本表只追加、触发器和权限保证不可变、sha 去重；标签表是可变指针；业务按名字 + 标签取用；上线和回滚都是移动指针。

</details>

<details><summary>2. 为什么每次 Run 要记 Prompt 版本和 sha？</summary>

出问题时能定位是哪次改动造成的，也能核对线上文本是否被绕过流程修改。

</details>

## 动手任务

在今天代码基础上：① 加一个 `diff(name, a, b)`，用标准库 `difflib.unified_diff` 打印两个版本的文本差异；② 发布时用一组样例变量先渲染一遍，缺变量就拒绝发布并打印缺了哪个；③ 加一张 `run` 表，每次 render 插入一条 `(run_id, prompt_name, version, sha)`，最后打印"用 v1 的 Run 有几条、用 v2 的有几条"。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用 sqlite3 实现了 Prompt 版本管理：版本表不可变（触发器拦 UPDATE / DELETE）、sha 去重、标签表做 production / staging 指针（代码粘贴在下面）。请你扮演 Agent 平台的技术负责人评审这个设计，追问我：标签缓存怎么失效、多人同时发布怎么办、Prompt 和模型配置要不要一起版本化、怎么证明线上跑的就是这一版。一次一个问题，等我回答后指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 225 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day224](../Day224/README.md) ｜ [总目录](../INDEX.md) ｜ [Day226 →](../Day226/README.md)
