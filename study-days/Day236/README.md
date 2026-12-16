# Day 236 · GitHub Actions CI 与部署到 ECS

> 第 34 周 · 异步任务与部署 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-13（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出 GitHub Actions 工作流：push 到 main 自动跑 ruff + pytest，通过后构建镜像并部署到 ECS，最后做冒烟检查和失败回滚

**为什么值得学**：CI/CD 是 M34 的验收标准之一，也是"工程化能力"的直接证据；面试官常问"你们怎么上线、上线出问题怎么回滚"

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
- `node study-days/day.js 236`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 236 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 236 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 236 天：GitHub Actions CI 与部署到 ECS」，阶段目标：能写出 GitHub Actions 工作流：push 到 main 自动跑 ruff + pytest，通过后构建镜像并部署到 ECS，最后做冒烟检查和失败回滚。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 一条完整的 CI/CD 流水线有哪些步骤？
2. 怎么保证上线出问题能快速回滚？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| CI 持续集成 | 每次提交自动跑检查和测试，保证主干随时是好的 |
| CD 持续部署 | 检查通过后自动发布到服务器 |
| workflow / job / step | 工作流 / 任务 / 步骤，一个 workflow 有多个 job，job 之间用 needs 串起来 |
| runner | 执行 job 的机器，常用 GitHub 提供的 ubuntu-latest |
| secrets | 仓库设置里加密保存的密钥，在 workflow 里引用，日志里自动打码 |
| 冒烟检查 smoke check | 部署后马上调几个关键接口，确认服务真的起来了 |

**结论**：一条完整的流水线是 **检查（ruff）→ 测试（pytest + 真实 PostgreSQL / Redis）→ 构建镜像（用 commit sha 打 tag）→ 推镜像仓库 → SSH 到 ECS 拉镜像重启 → 冒烟检查 → 失败回滚到上一个 tag**。前端类比：和 Vercel 的"push 即部署 + Preview + 一键回滚"一样，只是这里每一步都要自己写。

**1. .github/workflows/ci.yml**

```
name: ci
on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    services:                                   # 测试用的真实数据库，job 结束自动销毁
      postgres:
        image: postgres:16
        env: { POSTGRES_USER: yoke, POSTGRES_PASSWORD: yoke, POSTGRES_DB: yoke_test }
        ports: ["5432:5432"]
        options: --health-cmd "pg_isready -U yoke" --health-interval 5s --health-retries 10
      redis:
        image: redis:7-alpine
        ports: ["6379:6379"]
    env:
      DATABASE_URL: postgresql+asyncpg://yoke:yoke@localhost:5432/yoke_test
      REDIS_URL: redis://localhost:6379/0
      JWT_SECRET: ci-only-not-a-real-secret-0123456789
    steps:
      - uses: actions/checkout@v5
      - uses: astral-sh/setup-uv@v6
        with: { enable-cache: true }
      - run: uv sync --frozen
      - run: uv run ruff check . && uv run ruff format --check .
      - run: uv run alembic upgrade head
      - run: uv run pytest -q

  deploy:
    needs: test                                 # test 通过才会执行
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: docker/login-action@v3
        with:
          registry: registry.cn-hangzhou.aliyuncs.com
          username: ${{ secrets.ACR_USERNAME }}
          password: ${{ secrets.ACR_PASSWORD }}
      - uses: docker/build-push-action@v6
        with:
          push: true
          tags: registry.cn-hangzhou.aliyuncs.com/yoke/api:${{ github.sha }}
      - uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.ECS_HOST }}
          username: deploy
          key: ${{ secrets.ECS_SSH_KEY }}          # 用 SSH 私钥，不用密码
          script: cd /opt/yoke && ./deploy.sh ${{ github.sha }}
```

Action 的版本号以各自仓库最新的 release 为准。

**2. 服务器上的 deploy.sh**

```
#!/usr/bin/env bash
set -euo pipefail                                   # 任何一步失败就退出
NEW=$1
OLD=$(cat .current_tag 2>/dev/null || echo "")
export IMAGE_TAG=$NEW                               # compose 里 image: .../api:${IMAGE_TAG}
docker compose pull api worker
docker compose run --rm api alembic upgrade head    # 迁移先跑，失败就不切换
docker compose up -d api worker
if python3 smoke_check.py "$NEW"; then              # 今天的代码就是这一步的原型
  echo "$NEW" > .current_tag
else
  echo "冒烟失败，回滚到 $OLD"
  export IMAGE_TAG=$OLD && docker compose up -d api worker
  exit 1                                            # 让 Actions 显示红色，通知你
fi
```

**3. 关键点和常见坑**

- **镜像 tag 用 commit sha**，不要只用 latest：回滚就是"把 tag 换回上一个"，而且线上跑的是哪个版本一目了然。`/health` 返回 version，冒烟检查要核对版本号，防止旧容器还在响应被误判成功（今天代码的第二个场景）。
- **secrets 不进仓库**：ECS 地址、SSH 私钥、镜像仓库密码都放 Settings → Secrets。部署用一个**专门的 deploy 用户**，只给它 docker 权限，不用 root。
- **迁移要向前兼容**：先加列、代码兼容新旧两种结构，下一个版本再删旧列。否则回滚代码时数据库已经变了，旧代码跑不起来。
- 测试用 `services` 起真实 PostgreSQL，SQLite 测不出 JSONB、并发锁这些差异。
- 国内 ECS 拉 Docker Hub 慢：用阿里云容器镜像服务（ACR）或配置镜像加速器。
- 单机部署 `up -d` 会有几秒中断；要零停机就起两个 api 实例轮流重启，或用蓝绿部署（第 33 周讲灰度发布）。

**4. 冒烟检查查什么**：`/health` 里检查数据库（`SELECT 1`）、Redis（`PING`）都通，返回版本号；外网再测一次 `curl https://域名/health`，确认 Nginx、证书、安全组都没问题。轮询要带超时和指数退避，有次数上限。

**面试这样答：**我们的流水线是 push 到 main 触发：先跑 ruff 和 pytest，测试用 GitHub Actions 的 services 起真实 PostgreSQL 和 Redis；通过后用 commit sha 打 tag 构建镜像推到阿里云 ACR，再用 SSH 私钥登录 ECS 执行部署脚本：拉镜像、先跑迁移、重启 api 和 worker、轮询 /health 并核对版本号。冒烟失败就把镜像 tag 切回上一个版本并让流水线失败。密钥全部放 GitHub Secrets，迁移保持向前兼容，保证随时能回滚。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day54_smoke_check.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 236        # 打开这一天
node study-days/day.js 236 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day54_smoke_check.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class Health` |
| 14 | `def do_GET()` |
| 24 | `def log_message()` |
| 31 | `def wait_healthy()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～7 行

```python
# CI 部署最后一步：冒烟检查。新版本起来后轮询 /health，连续失败就判定部署失败、触发回滚
import json
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
```

#### 第 2 段 · 原文件第 10～12 行

```python
class Health(BaseHTTPRequestHandler):
    calls = 0
    warmup = 2  # 前 2 次返回 503：模拟容器刚启动，数据库连接池还没就绪
```

#### 第 3 段 · 原文件第 14～22 行

```python
    def do_GET(self) -> None:
        Health.calls += 1
        ok = Health.calls > Health.warmup
        body = {"status": "ok" if ok else "starting", "db": ok, "redis": ok, "version": "v1.4.2"}
        data = json.dumps(body).encode()
        self.send_response(200 if ok else 503)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(data)
```

#### 第 4 段 · 原文件第 24～25 行

```python
    def log_message(self, *args) -> None:  # 关掉默认访问日志，保持输出干净
        pass
```

#### 第 5 段 · 原文件第 28 行

```python
NO_PROXY = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # 本机检查不走代理
```

#### 第 6 段 · 原文件第 31～46 行

```python
def wait_healthy(url: str, expect_version: str, attempts: int = 5, base: float = 0.05) -> bool:
    for i in range(1, attempts + 1):
        try:
            with NO_PROXY.open(url, timeout=2) as resp:
                body = json.loads(resp.read())
            if body["version"] != expect_version:  # 防止旧容器还在响应，误判成功
                print(f"第 {i} 次: 版本不对 {body['version']}")
            else:
                print(f"第 {i} 次: 200 {body}")
                return True
        except urllib.error.HTTPError as e:
            print(f"第 {i} 次: {e.code} {json.loads(e.read())['status']}")
        except urllib.error.URLError as e:
            print(f"第 {i} 次: 连不上 {e.reason}")
        time.sleep(base * 2 ** (i - 1))  # 指数退避，避免把刚起来的服务打爆
    return False
```

#### 第 7 段 · 原文件第 49～51 行

```python
server = ThreadingHTTPServer(("127.0.0.1", 0), Health)  # 端口 0：让系统分配空闲端口
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_address[1]}/health"
```

#### 第 8 段 · 原文件第 53～54 行

```python
print("== 部署 v1.4.2 ==")
print("结果:", "部署成功" if wait_healthy(url, "v1.4.2") else "部署失败，回滚到上一个镜像")
```

#### 第 9 段 · 原文件第 56～58 行

```python
print("== 部署 v1.5.0（新容器没起来，旧版本还在跑）==")
print("结果:", "部署成功" if wait_healthy(url, "v1.5.0", attempts=3) else "部署失败，回滚到上一个镜像")
server.shutdown()
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 部署 v1.4.2 ==
第 1 次: 503 starting
第 2 次: 503 starting
第 3 次: 200 {'status': 'ok', 'db': True, 'redis': True, 'version': 'v1.4.2'}
结果: 部署成功
== 部署 v1.5.0（新容器没起来，旧版本还在跑）==
第 1 次: 版本不对 v1.4.2
第 2 次: 版本不对 v1.4.2
第 3 次: 版本不对 v1.4.2
结果: 部署失败，回滚到上一个镜像
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码：服务前 2 次返回 503
wait_healthy(url, "v1.4.2")   # 最多 5 次
```

- A. 第 1 次就成功
- B. 第 3 次成功，部署成功
- C. 5 次都失败，回滚

<details><summary>答案与解析</summary>

**正确答案：B**。前两次 503 被捕获并退避等待，第三次返回 200 且版本号匹配。

</details>

### 2. 先作答

/health 返回 200，但 version 还是旧的 v1.4.2，冒烟检查应该判定？

- A. 成功，200 就行
- B. 失败：新版本没起来，旧容器还在响应
- C. 忽略版本

<details><summary>答案与解析</summary>

**正确答案：B**。只看状态码会把"新容器启动失败、旧容器还活着"误判为成功，所以要核对版本号。

</details>

### 3. 看代码，猜输出

```python
jobs:
  test: ...
  deploy:
    needs: test
如果 test 里 pytest 失败了，deploy 会？
```

- A. 照常执行
- B. 不执行
- C. 执行但跳过 SSH

<details><summary>答案与解析</summary>

**正确答案：B**。needs 表示依赖，前置 job 失败时后面的 job 默认不会运行。

</details>

### 4. 先作答

ECS 的 SSH 私钥应该放在哪？

- A. 写在 ci.yml 里
- B. 仓库的 Settings → Secrets，用 secrets.ECS_SSH_KEY 引用
- C. 放进 Docker 镜像

<details><summary>答案与解析</summary>

**正确答案：B**。Secrets 加密存储、日志自动打码；写进仓库或镜像等于公开。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 一条完整的 CI/CD 流水线有哪些步骤？</summary>

ruff 检查 → pytest（真实 PG / Redis）→ 用 commit sha 构建并推镜像 → SSH 到服务器拉镜像、跑迁移、重启 → 冒烟检查 → 失败回滚。

</details>

<details><summary>2. 怎么保证上线出问题能快速回滚？</summary>

镜像用 commit sha 打 tag 并记录当前版本；冒烟检查核对版本号；失败时切回上一个 tag；数据库迁移保持向前兼容。

</details>

## 动手任务

给 YokeAgent 仓库加 `.github/workflows/ci.yml`，先只做 test job：ruff check + ruff format --check + pytest。① 故意提交一个 ruff 报错的改动，确认 Actions 变红；② 修好后变绿，截图；③ 把今天的 `wait_healthy` 改成命令行脚本 `scripts/smoke_check.py`：参数是 URL 和期望版本，成功退出码 0，失败退出码 1。交付：workflow 链接 + 红绿两张截图 + 脚本。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我写了一个 GitHub Actions 工作流和部署脚本，把 FastAPI 服务部署到阿里云 ECS（粘贴 ci.yml 和 deploy.sh）。请你按 SRE 的视角 Review：密钥安全、失败时会发生什么、能不能回滚、数据库迁移的风险、部署期间是否中断。只指出问题和可能的后果，让我自己想怎么改，不要直接给改好的文件。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 236 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day235](../Day235/README.md) ｜ [总目录](../INDEX.md) ｜ [Day237 →](../Day237/README.md)
