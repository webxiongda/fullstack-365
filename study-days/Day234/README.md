# Day 234 · Dockerfile 与 docker compose

> 第 34 周 · 异步任务与部署 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-11（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出用 uv 的多阶段 Dockerfile 和包含 api、worker、postgres、redis 的 docker compose，说清镜像层缓存和服务之间怎么通信

**为什么值得学**：容器化是上线的前提，M34 要求用 docker compose 一键部署；"容器里的 localhost 是谁"、"镜像为什么这么大"是部署环节最常见的坑和面试题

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
- `node study-days/day.js 234`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 234 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 234 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 234 天：Dockerfile 与 docker compose」，阶段目标：能写出用 uv 的多阶段 Dockerfile 和包含 api、worker、postgres、redis 的 docker compose，说清镜像层缓存和服务之间怎么通信。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Dockerfile 怎么写才能用好层缓存？
2. compose 里 depends_on 能保证数据库可用吗？
3. 容器里的服务怎么互相访问？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 镜像 image | 打包好的只读模板：系统 + Python + 依赖 + 代码，类似一个 build 好的产物 |
| 容器 container | 镜像跑起来的实例，一个镜像可以起多个容器，类似"类和对象" |
| 层 layer | Dockerfile 每条指令生成一层，没变的层直接用缓存 |
| 多阶段构建 | 先在"构建镜像"里装依赖、编译，再只把产物复制到干净的"运行镜像"里 |
| docker compose | 用一个 YAML 文件定义多个服务、网络和数据卷，一条命令全部启动 |
| volume 数据卷 | 容器外持久化的存储，容器删了数据还在 |

**结论**：Dockerfile 的指令顺序决定缓存效率：**变得少的放前面**（基础镜像、依赖清单），**变得多的放后面**（源码）。compose 里的服务通过**服务名**互相访问（`postgres:5432`），不是 localhost。前端类比：`package.json` 和 lock 文件不变时 `pnpm install` 那层就走缓存，只有改了源码才重新 build。

**1. YokeAgent 的 Dockerfile（uv 官方推荐写法）**

```
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.0 /uv /uvx /bin/
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1
WORKDIR /app

# 第一步只复制依赖清单：pyproject / uv.lock 不变，这层就命中缓存
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev --no-install-project

# 第二步再复制源码，改代码只会让下面几层重建
COPY src ./src
COPY alembic.ini ./
COPY migrations ./migrations
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev

RUN useradd -m app
USER app
ENV PATH="/app/.venv/bin:$PATH"
EXPOSE 8000
CMD ["uvicorn", "yoke.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
```

- 用 `slim` 不用 `alpine`：alpine 用 musl，很多 Python 包没有现成的 wheel，要现场编译，反而更慢更大。
- uvicorn 必须监听 `0.0.0.0`，监听 127.0.0.1 时只有容器内部能访问。
- CMD 用 **exec 格式**（JSON 数组），进程是 PID 1，能收到 `docker stop` 发的 SIGTERM 并优雅退出；写成字符串会被 shell 包一层，信号传不进去，10 秒后被强杀。
- `.dockerignore` 一定要写：`.venv`、`.git`、`.env`、`__pycache__`、`tests`，否则镜像大且可能把密钥打进去。
- 依赖需要编译（如 psycopg 源码包）时用多阶段：第一阶段带 gcc 装好 `.venv`，第二阶段只 `COPY --from=builder /app/.venv /app/.venv`。

**2. docker-compose.yml**

```
services:
  api:
    build: .
    env_file: .env                       # DATABASE_URL、REDIS_URL、JWT_SECRET 都在这里，.env 不进 Git
    ports: ["127.0.0.1:8000:8000"]       # 只绑本机，外网统一走 Nginx
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"]
      interval: 10s
      retries: 5
    restart: unless-stopped
  worker:
    build: .
    command: ["arq", "yoke.worker.WorkerSettings"]   # 同一个镜像，换个启动命令
    env_file: .env
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }
    restart: unless-stopped
  postgres:
    image: postgres:16
    env_file: .env.postgres              # POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U yoke -d yoke"]
      interval: 5s
      retries: 10
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes"]
    volumes: ["redisdata:/data"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
volumes:
  pgdata:
  redisdata:
```

- compose 会建一个默认网络，**服务名就是主机名**：`DATABASE_URL=postgresql+asyncpg://yoke:密码@postgres:5432/yoke`。写 localhost 会连到容器自己。
- `depends_on` 只写服务名时只保证**启动顺序**，不保证对方**已就绪**；加 `condition: service_healthy` 配合 healthcheck 才会等数据库真正能连。今天的代码按依赖关系算出了启动批次。
- slim 镜像里没有 curl，api 的 healthcheck 用 Python 自带的 urllib。
- 数据库和 Redis **不映射端口到公网**，只在 compose 网络里访问。
- 迁移单独跑：`docker compose run --rm api alembic upgrade head`，再 `docker compose up -d`。

**3. 常用命令**

```
docker compose up -d --build        # 构建并后台启动
docker compose ps                   # 看状态和健康检查
docker compose logs -f --tail 100 api
docker compose exec api sh          # 进容器排查
docker compose down                 # 停止并删除容器（数据卷保留；加 -v 会删数据，慎用）
docker image ls / docker system df  # 看镜像和磁盘占用
```

**面试这样答：**Dockerfile 我按变化频率排指令：先固定版本的 slim 基础镜像，再只复制 pyproject 和 uv.lock 装依赖，最后复制源码，这样改代码不会重装依赖；用非 root 用户，CMD 用 exec 格式保证能收到 SIGTERM 优雅退出，.dockerignore 排除 .env 和 .venv。compose 里 api 和 worker 用同一个镜像不同命令，postgres 和 redis 挂数据卷，服务之间用服务名通信，depends_on 配合 healthcheck 等依赖真正就绪，数据库端口不暴露到公网，密钥通过 env_file 注入不进镜像。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day52_docker_check.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 234        # 打开这一天
node study-days/day.js 234 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day52_docker_check.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 25 | `def lint()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 部署前自检：① 用规则检查 Dockerfile 常见坑 ② 按 depends_on 算出 compose 的启动顺序
from graphlib import TopologicalSorter
```

#### 第 2 段 · 原文件第 4～10 行

```python
BAD_DOCKERFILE = """\
FROM python:latest
ENV OPENAI_API_KEY=sk-xxxx
COPY . /app
RUN pip install -r /app/requirements.txt
CMD python main.py
"""
```

#### 第 3 段 · 原文件第 12～22 行

```python
GOOD_DOCKERFILE = """\
FROM python:3.12-slim AS base
COPY --from=ghcr.io/astral-sh/uv:0.13.0 /uv /bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY src ./src
RUN useradd -m app
USER app
CMD ["/app/.venv/bin/uvicorn", "yoke.main:app", "--host", "0.0.0.0", "--port", "8000"]
"""
```

#### 第 4 段 · 原文件第 25～40 行

```python
def lint(dockerfile: str) -> list[str]:
    lines = [l.strip() for l in dockerfile.splitlines() if l.strip()]
    issues: list[str] = []
    first_from = next(l for l in lines if l.startswith("FROM"))
    if ":latest" in first_from or ":" not in first_from.split()[1]:
        issues.append("基础镜像要固定版本，别用 latest")
    if any(l.startswith(("ENV", "ARG")) and ("KEY" in l or "SECRET" in l or "PASSWORD" in l) for l in lines):
        issues.append("密钥不能写进镜像，运行时用环境变量 / secrets 注入")
    copy_all = next((i for i, l in enumerate(lines) if l.startswith("COPY . ")), None)
    install = next((i for i, l in enumerate(lines) if "install" in l or "uv sync" in l), None)
    if copy_all is not None and install is not None and copy_all < install:
        issues.append("先 COPY 依赖清单再装依赖，最后 COPY 源码，才能命中层缓存")
    if not any(l.startswith("USER") for l in lines):
        issues.append("没有 USER，容器会以 root 运行")
    cmd = next((l for l in lines if l.startswith("CMD")), "")
    if cmd and not cmd.startswith('CMD ["'):
```

#### 第 5 段 · 原文件第 41～42 行

```python
        issues.append("CMD 用 exec 格式 [...]，否则进程收不到 SIGTERM，无法优雅退出")
    return issues
```

#### 第 6 段 · 原文件第 45～49 行

```python
for name, df in [("坏例子", BAD_DOCKERFILE), ("好例子", GOOD_DOCKERFILE)]:
    found = lint(df)
    print(f"{name}: {len(found)} 个问题")
    for i in found:
        print("  -", i)
```

#### 第 7 段 · 原文件第 51～66 行

```python
# compose 里的 depends_on：key 依赖 value 里的服务（condition: service_healthy）
compose = {
    "nginx": {"depends_on": ["api"]},
    "api": {"depends_on": ["postgres", "redis"], "healthcheck": "GET /health"},
    "worker": {"depends_on": ["postgres", "redis"]},
    "postgres": {"depends_on": [], "healthcheck": "pg_isready -U yoke"},
    "redis": {"depends_on": [], "healthcheck": "redis-cli ping"},
}
ts = TopologicalSorter({k: v["depends_on"] for k, v in compose.items()})
ts.prepare()
batch_no = 1
while ts.is_active():
    ready = sorted(ts.get_ready())  # 同一批可以并行启动
    print(f"第 {batch_no} 批启动:", ", ".join(ready))
    ts.done(*ready)
    batch_no += 1
```

#### 第 8 段 · 原文件第 67～68 行

```python
need_hc = {d for v in compose.values() for d in v["depends_on"]}
print("被依赖但没写 healthcheck:", sorted(s for s in need_hc if "healthcheck" not in compose[s]) or "无")
```

### 参考输出（你的程序最后应该打印出这些）

```text
坏例子: 5 个问题
  - 基础镜像要固定版本，别用 latest
  - 密钥不能写进镜像，运行时用环境变量 / secrets 注入
  - 先 COPY 依赖清单再装依赖，最后 COPY 源码，才能命中层缓存
  - 没有 USER，容器会以 root 运行
  - CMD 用 exec 格式 [...]，否则进程收不到 SIGTERM，无法优雅退出
好例子: 0 个问题
第 1 批启动: postgres, redis
第 2 批启动: api, worker
第 3 批启动: nginx
被依赖但没写 healthcheck: 无
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# compose 里 api 容器连数据库，DATABASE_URL 写成
postgresql+asyncpg://yoke:pw@localhost:5432/yoke
会怎样？
```

- A. 正常连上
- B. 连不上，localhost 指的是 api 容器自己
- C. 自动转发到 postgres 服务

<details><summary>答案与解析</summary>

**正确答案：B**。每个容器有自己的网络命名空间，要用服务名 postgres 作为主机名。

</details>

### 2. 看代码，猜输出

```python
COPY . /app
RUN uv sync --frozen
只改了一行业务代码，重新 build 会？
```

- A. 只重建最后一层，很快
- B. 依赖层缓存失效，重新安装全部依赖
- C. 完全不重建

<details><summary>答案与解析</summary>

**正确答案：B**。COPY . 这层因为源码变了而失效，它后面的所有层都要重建。应该先 COPY 依赖清单装依赖，再 COPY 源码。

</details>

### 3. 先作答

# 运行今天的代码，compose 的启动批次是？

- A. postgres, redis → api, worker → nginx
- B. nginx → api → postgres
- C. 全部同时启动

<details><summary>答案与解析</summary>

**正确答案：A**。拓扑排序：没有依赖的 postgres、redis 先起；依赖它们的 api、worker 第二批；依赖 api 的 nginx 最后。

</details>

### 4. 先作答

CMD python main.py（字符串格式）的问题是？

- A. 语法错误
- B. 进程不是 PID 1，收不到 SIGTERM，docker stop 时无法优雅退出
- C. 镜像变大

<details><summary>答案与解析</summary>

**正确答案：B**。字符串格式会用 /bin/sh -c 启动，信号发给 shell 而不是 Python 进程。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Dockerfile 怎么写才能用好层缓存？</summary>

变化少的在前：固定版本基础镜像 → 复制依赖清单 → 安装依赖 → 最后复制源码；配合 .dockerignore。

</details>

<details><summary>2. compose 里 depends_on 能保证数据库可用吗？</summary>

只写服务名只保证启动顺序；要加 condition: service_healthy 并给数据库配 healthcheck，才会等它真正就绪。

</details>

<details><summary>3. 容器里的服务怎么互相访问？</summary>

同一个 compose 网络里用服务名当主机名，比如 postgres:5432；容器里的 localhost 是容器自己。

</details>

## 动手任务

给你的 YokeAgent 仓库加上 `Dockerfile`、`.dockerignore`、`docker-compose.yml`（先只有 api、postgres、redis 三个服务）。① `docker compose up -d --build` 后 `docker compose ps` 三个服务都是 healthy；② 改一行业务代码再 build，确认依赖那层显示 CACHED；③ 用今天的 `lint()` 检查你的 Dockerfile，问题数为 0。交付：三份文件 + `docker compose ps` 截图 + `docker image ls` 里镜像大小。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我给 FastAPI 项目写了 Dockerfile 和 docker-compose.yml（粘贴）。请你按生产环境标准 Review：镜像大小、层缓存、安全（root、密钥）、信号处理、健康检查、数据持久化、端口暴露。只列出问题和原因，按严重程度排序，不要直接给改好的文件。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 234 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day233](../Day233/README.md) ｜ [总目录](../INDEX.md) ｜ [Day235 →](../Day235/README.md)
