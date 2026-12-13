# Day 055 · 项目 M8：异步任务 + 部署上线

> 第 8 周 · 异步任务与部署 ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-02-06（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M8：提交任务后由 Worker 执行并自动重试，整套服务用 docker compose 部署到 ECS，CI 自动跑测试，阶段一收官

**为什么值得学**：这是阶段一的收官里程碑：做完你就有了一个"带鉴权、数据库、缓存、异步任务、CI、公网可访问"的后端骨架，后面 LLM 和 Agent 的功能都往这个骨架上加

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M8 里怎么保证同一个任务不会被两个 Worker 同时执行？
2. M8 的部署架构？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时，可以拆成两次）**。目标是 **M8：异步任务 + 部署上线**。技术栈：arq + Docker + Nginx + GitHub Actions。按下面 8 步做，**每一步都在本地验证通过再进行下一步**。

**第 1 步：任务表和状态机（20 分钟）**

```
tasks(id, tenant_id, agent_id, status, attempts INT DEFAULT 0, next_run_at, error TEXT,
      idempotency_key TEXT, created_at, updated_at,
      UNIQUE (tenant_id, idempotency_key))
dead_letters(task_id PK, error, payload JSONB, created_at)
```

状态只允许 `pending → running → succeeded / retrying / failed`、`retrying → running`。每次改状态都用**条件更新**：`UPDATE tasks SET status='running' WHERE id=:id AND status='pending'`，影响行数为 0 说明别人抢走了。今天的代码用 SQLite 演示了这一步。

**第 2 步：提交接口（20 分钟）**：`POST /tasks` 读 `Idempotency-Key` 请求头，同一个 key 重复提交返回已有的 task；否则**先插入 pending 记录、提交事务，再投递** `enqueue_job("run_task", task_id, _job_id=f"task:{task_id}")`，返回 202。`GET /tasks/{id}` 查状态（带租户隔离）。

**第 3 步：Worker、重试和死信（35 分钟）**

```
async def run_task(ctx: dict, task_id: str) -> None:
    repo = ctx["repo"]
    if not await repo.move(task_id, ("pending", "retrying"), "running"):
        return                                         # 已被别的 Worker 处理，幂等退出
    try:
        await execute(task_id)                         # 现在先模拟，阶段二换成调大模型
        await repo.move(task_id, ("running",), "succeeded")
    except TemporaryError as e:
        attempts = await repo.incr_attempts(task_id)
        if attempts > 3:
            await repo.fail_to_dead_letter(task_id, str(e))
            return
        await repo.move(task_id, ("running",), "retrying", error=str(e))
        raise Retry(defer=2 ** attempts + random.uniform(0, 1))   # 2、4、8 秒 + 抖动
```

**坑**：arq 默认 `max_tries=5`，要和你自己的 attempts 计数保持一致；`job_timeout` 要大于任务最长耗时。

**第 4 步：健康检查接口（10 分钟）**：`GET /health` 执行 `SELECT 1` 和 Redis `PING`，返回 `{"status":"ok","db":true,"redis":true,"version":"git sha"}`，任何一个失败返回 503。版本号通过构建参数或环境变量 `APP_VERSION` 注入。

**第 5 步：Dockerfile + compose 五个服务（30 分钟）**：按第 52 天的写法，compose 里放 **api、worker、postgres、redis、nginx**。nginx 用 `nginx:1.27-alpine` 镜像，挂载 `./deploy/nginx.conf`，upstream 写 `api:8000`。本地 `docker compose up -d --build`，`curl localhost/health` 通了再上服务器。

**第 6 步：GitHub Actions（20 分钟）**：按第 54 天的 test job，push 到 main 时跑 ruff + pytest。测试里覆盖：提交任务 → Worker 执行成功；失败 3 次后进入死信；重复 Idempotency-Key 只创建一个任务。

**第 7 步：部署到 ECS（35 分钟）**

1. 服务器装 Docker 和 compose 插件，建 `deploy` 用户并加入 docker 组，用 SSH 密钥登录。
2. `/opt/yoke` 下放 `docker-compose.yml`、`.env`（`chmod 600`，内容在服务器上手动写，不经过 Git）。
3. 阿里云安全组只开 80 / 443（和 22，最好限制来源 IP），**5432 和 6379 绝不对公网开放**。
4. 如果服务器上已经有宝塔等面板的 Nginx 占了 80 / 443，compose 里的 nginx 改成 `127.0.0.1:8080:80`，在面板的站点里反代到 8080，避免端口冲突。
5. `docker compose run --rm api alembic upgrade head`，再 `docker compose up -d`。

**第 8 步：外网验收（10 分钟）**：在**你自己的电脑**上执行 `curl -i https://你的域名/health`（没有域名先用 `http://公网IP/health`），返回 200 且版本号正确。再提交一个任务，`docker compose logs -f worker` 看到它被执行。

**常见坑汇总**：worker 容器忘了配 env_file；api 的 healthcheck 用了 slim 镜像里没有的 curl；没跑迁移就启动；.env 被 commit；服务器时区导致定时任务偏 8 小时（容器里设 `TZ=Asia/Shanghai`，数据库统一存 UTC）。

**做完之后面试怎么讲**：API 只负责落库和投递，执行交给 Worker，这样长任务不会阻塞请求，也为后面的 Agent 长任务打基础。状态流转用条件更新保证同一个任务只被一个 Worker 执行，失败按指数退避重试 3 次后进死信；整套服务 docker compose 部署在 ECS，push 到 main 自动跑 ruff 和 pytest。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day55_task_state.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 55        # 打开这一天
node study-days/day.js 55 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day55_task_state.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 21 | `def move()` |
| 30 | `def status()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# M8 任务状态机：用 SQLite 演示"条件更新抢任务 + 状态流转校验 + 重试计数 + 死信表"
# PostgreSQL 写法一样，只是把 ? 换成 $1 / :name
import sqlite3
```

#### 第 2 段 · 原文件第 5～10 行

```python
ALLOWED = {  # 合法流转；其他一律拒绝，防止 succeeded 被改回 running 这类脏写
    "pending": {"running"},
    "running": {"succeeded", "retrying", "failed"},
    "retrying": {"running"},
}
MAX_RETRIES = 3
```

#### 第 3 段 · 原文件第 12～18 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE tasks (id TEXT PRIMARY KEY, status TEXT NOT NULL, attempts INT NOT NULL DEFAULT 0,
                    next_run_at INT NOT NULL DEFAULT 0, error TEXT);
CREATE TABLE dead_letters (task_id TEXT PRIMARY KEY, error TEXT);
INSERT INTO tasks (id, status) VALUES ('t_ok', 'pending'), ('t_bad', 'pending');
""")
```

#### 第 4 段 · 原文件第 21～27 行

```python
def move(task_id: str, src: str, dst: str, **cols) -> bool:
    if dst not in ALLOWED.get(src, set()):
        raise ValueError(f"非法流转 {src} -> {dst}")
    sets = ", ".join(["status = ?"] + [f"{k} = ?" for k in cols])
    # WHERE 带上旧状态：两个 Worker 同时抢，只有一个 rowcount == 1
    cur = db.execute(f"UPDATE tasks SET {sets} WHERE id = ? AND status = ?", (dst, *cols.values(), task_id, src))
    return cur.rowcount == 1
```

#### 第 5 段 · 原文件第 30～31 行

```python
def status(task_id: str) -> tuple:
    return db.execute("SELECT status, attempts, next_run_at FROM tasks WHERE id = ?", (task_id,)).fetchone()
```

#### 第 6 段 · 原文件第 34～41 行

```python
print("worker-1 抢 t_ok:", move("t_ok", "pending", "running"))
print("worker-2 抢 t_ok:", move("t_ok", "pending", "running"))
move("t_ok", "running", "succeeded")
print("t_ok:", status("t_ok"))
try:
    move("t_ok", "succeeded", "running")
except ValueError as e:
    print("重放已完成任务:", e)
```

#### 第 7 段 · 原文件第 43～58 行

```python
now, src = 0, "pending"
while True:
    move("t_bad", src, "running")
    attempts = status("t_bad")[1] + 1
    error = "LLM 超时"
    if attempts > MAX_RETRIES:
        move("t_bad", "running", "failed", attempts=attempts, error=error)
        db.execute("INSERT INTO dead_letters VALUES (?, ?)", ("t_bad", error))
        break
    delay = 2 ** attempts  # 2、4、8 秒
    move("t_bad", "running", "retrying", attempts=attempts, next_run_at=now + delay, error=error)
    print(f"t={now:>2} 第 {attempts} 次失败，{delay}s 后重试 ->", status("t_bad"))
    now, src = now + delay, "retrying"
db.commit()
print(f"t={now:>2} 超过重试次数 ->", status("t_bad"))
print("死信表:", db.execute("SELECT * FROM dead_letters").fetchall())
```

### 参考输出（你的程序最后应该打印出这些）

```text
worker-1 抢 t_ok: True
worker-2 抢 t_ok: False
t_ok: ('succeeded', 0, 0)
重放已完成任务: 非法流转 succeeded -> running
t= 0 第 1 次失败，2s 后重试 -> ('retrying', 1, 2)
t= 2 第 2 次失败，4s 后重试 -> ('retrying', 2, 6)
t= 6 第 3 次失败，8s 后重试 -> ('retrying', 3, 14)
t=14 超过重试次数 -> ('failed', 4, 14)
死信表: [('t_bad', 'LLM 超时')]
```

## 本周项目里程碑 M8

**异步任务 + 部署上线** ｜ 技术栈：arq / Celery + Docker + Nginx + GitHub Actions

提交任务后由 Worker 执行，失败自动重试；整套服务部署到 ECS，CI 自动跑测试

验收标准：

- [ ] 任务状态 pending → running → succeeded / failed
- [ ] 失败按指数退避重试 3 次，超过进入死信
- [ ] docker compose 部署 api、worker、postgres、redis、nginx
- [ ] push 到 main 时 GitHub Actions 跑 ruff + pytest
- [ ] 外网能访问健康检查接口

**面试讲法**：API 只负责落库和投递，执行交给 Worker，这样长任务不会阻塞请求，也为后面的 Agent 长任务打基础。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("worker-1 抢 t_ok:", move("t_ok", "pending", "running"))
print("worker-2 抢 t_ok:", move("t_ok", "pending", "running"))
```

- A. True / True
- B. True / False
- C. False / True

<details><summary>答案与解析</summary>

**正确答案：B**。UPDATE 的 WHERE 里带了 status = pending，第一个更新后状态变成 running，第二个影响 0 行，返回 False。

</details>

### 2. 看代码，猜输出

```python
# t_bad 一直失败，MAX_RETRIES = 3
最终 status 和 attempts 是？
```

- A. ('retrying', 3)
- B. ('failed', 4)
- C. ('failed', 3)

<details><summary>答案与解析</summary>

**正确答案：B**。第 1～3 次失败后分别重试（retrying），第 4 次执行仍失败，超过重试次数，标记 failed 并写入死信表。

</details>

### 3. 先作答

M8 部署时，阿里云安全组应该对公网开放哪些端口？

- A. 80、443、5432、6379
- B. 80、443（22 限制来源 IP）
- C. 全部端口

<details><summary>答案与解析</summary>

**正确答案：B**。数据库和 Redis 只在 compose 内网访问；对公网开放等于把数据交给扫描器。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M8 里怎么保证同一个任务不会被两个 Worker 同时执行？</summary>

状态流转用条件更新：UPDATE ... WHERE id = ? AND status = 旧状态，影响行数为 1 才算抢到；arq 的 job_id 去重是第一道防线。

</details>

<details><summary>2. M8 的部署架构？</summary>

docker compose 跑 api、worker、postgres、redis、nginx；Nginx 对外提供 80/443，数据库和 Redis 不暴露公网；push 到 main 由 GitHub Actions 跑 ruff + pytest。

</details>

## 动手任务

按上面 8 步完成 M8，README 里加"架构图 + 本地启动 + 部署步骤"。**验收标准**（和"项目"页一致）：① 任务状态 pending → running → succeeded / failed；② 失败按指数退避重试 3 次，超过进入死信；③ docker compose 部署 api、worker、postgres、redis、nginx；④ push 到 main 时 GitHub Actions 跑 ruff + pytest；⑤ 外网能访问健康检查接口。交付：仓库链接、Actions 绿色截图、外网 `curl /health` 截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 阶段一的收官里程碑 M8：arq 异步任务（重试、死信、幂等）+ docker compose 部署到阿里云 ECS + GitHub Actions CI。请你扮演面试官做 15 分钟项目深挖：先让我用 1 分钟介绍整体架构，然后针对任务可靠性、部署安全、回滚方案连环追问。一次只问一个问题，不要替我回答，最后指出我讲得最含糊的 3 个地方。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 55 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day054](../Day054/README.md) ｜ [总目录](../INDEX.md) ｜ [Day056 →](../Day056/README.md)
