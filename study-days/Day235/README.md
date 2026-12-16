# Day 235 · Linux 常用命令与 Nginx 反向代理

> 第 34 周 · 异步任务与部署 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-12（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用常用 Linux 命令在服务器上排查问题，写出支持 HTTPS 和 SSE 的 Nginx 反向代理配置，分清 502 和 504

**为什么值得学**：上线后出问题第一反应是上服务器看进程、端口、日志；Nginx 是所有流量的入口，SSE 流式输出被 Nginx 缓冲住是 AI 应用最常见的部署坑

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
- `node study-days/day.js 235`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 235 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 235 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 235 天：Linux 常用命令与 Nginx 反向代理」，阶段目标：能用常用 Linux 命令在服务器上排查问题，写出支持 HTTPS 和 SSE 的 Nginx 反向代理配置，分清 502 和 504。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 线上接口不通，排查顺序？
2. Nginx 代理 SSE 要注意什么？
3. 502 和 504 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 反向代理 | 用户只访问 Nginx，Nginx 再把请求转给后面的应用，用户不知道后面有谁 |
| upstream | Nginx 里定义的一组后端地址，可以做负载均衡 |
| location | 按 URL 路径匹配规则，决定这个请求怎么处理 |
| proxy_buffering | Nginx 是否先把后端响应攒起来再发给客户端，流式输出必须关掉 |
| 502 / 504 | 502 是后端连不上或挂了；504 是后端太慢、超过了等待时间 |
| systemd / journalctl | Linux 管理常驻服务的工具和看它日志的命令，类似 pm2 和 pm2 logs |

**结论**：线上排查按"**进程在不在 → 端口通不通 → 日志说了什么 → 资源够不够**"的顺序。Nginx 负责 HTTPS、静态文件、反向代理和限流；配置 AI 接口时记住三件事：**传真实 IP、关缓冲、调大超时**。

**1. 排查必备命令**

| 想知道什么 | 命令 |
| --- | --- |
| 进程在不在 | `ps aux \| grep uvicorn`、`docker compose ps`、`systemctl status nginx` |
| 端口谁在监听 | `ss -lntp \| grep 8000`、`lsof -i :8000` |
| 接口通不通 | `curl -i http://127.0.0.1:8000/health`（先在服务器本机测，再从外网测） |
| 看日志 | `tail -f /var/log/nginx/error.log`、`docker compose logs -f --tail 100 api`、`journalctl -u nginx -f` |
| 资源够不够 | `top` / `htop`（CPU）、`free -h`（内存）、`df -h`（磁盘）、`du -sh /var/lib/docker` |
| 日志统计 | `awk '{print $9}' access.log \| sort \| uniq -c \| sort -rn`（按状态码计数，今天的 Python 代码做的就是这件事） |
| 搜关键字 | `grep -n "Traceback" app.log \| tail`、`grep -c " 502 " access.log` |
| 权限 | `chmod 600 .env`（只有自己能读写）、`chown -R app:app /opt/yoke` |

磁盘满是最隐蔽的故障：日志写不进去、数据库起不来。Docker 日志默认不轮转，要在 compose 里给服务配 `logging: { options: { max-size: "10m", max-file: "3" } }`。

**2. YokeAgent 的 Nginx 配置**

```
upstream yoke_api {
    server 127.0.0.1:8000;          # compose 里 Nginx 也是容器时写 api:8000
    keepalive 32;
}
server {
    listen 80;
    server_name yoke.example.com;
    return 301 https://$host$request_uri;          # HTTP 全部跳 HTTPS
}
server {
    listen 443 ssl;
    http2 on;
    server_name yoke.example.com;
    ssl_certificate     /etc/nginx/certs/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/privkey.pem;
    client_max_body_size 20m;                      # 允许上传 20MB 的文档

    location = /health { proxy_pass http://yoke_api; access_log off; }

    location /api/ {
        proxy_pass http://yoke_api;                # 不带结尾斜杠：/api/agents 原样转发
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;   # 不传的话，应用里看到的 IP 全是 Nginx 的
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
    location /api/runs/ {                          # SSE 流式事件
        proxy_pass http://yoke_api;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_buffering off;                       # 关缓冲，否则前端要等全部生成完才一次性收到
        proxy_cache off;
        proxy_read_timeout 3600s;                  # 长连接，默认 60 秒会被断开 → 504
    }
    location / { root /var/www/yoke; try_files $uri /index.html; }   # 前端 SPA
}
```

改完先 `nginx -t` 检查语法，再 `nginx -s reload` 平滑重载。后端也可以在响应头里加 `X-Accel-Buffering: no`，单独关掉某个响应的缓冲。证书用 certbot / acme.sh 申请 Let's Encrypt，或者阿里云免费证书。

**3. location 匹配规则（面试常考）**：`=` 精确匹配优先级最高；然后找最长的前缀，如果它带 `^~` 就直接用；否则按书写顺序试正则 `~` / `~*`，第一个命中的胜出；都不命中才用最长前缀。今天代码第二部分模拟了这套规则。

**4. proxy_pass 结尾斜杠**：`location /api/ { proxy_pass http://up; }` 转发 `/api/agents`；写成 `proxy_pass http://up/;` 会把 `/api/` 替换成 `/`，后端收到 `/agents`。很多 404 都是这个斜杠造成的。

**5. 502 和 504 怎么查**

| 状态码 | 意思 | 先查什么 |
| --- | --- | --- |
| 502 Bad Gateway | Nginx 连不上后端，或后端连接被重置 | 后端进程挂了没有、端口对不对、容器是不是在重启（`docker compose ps`） |
| 504 Gateway Timeout | 后端连上了但超过 proxy_read_timeout 还没响应 | 慢查询、调大模型太久、SSE 没调大超时 |
| 499 | 客户端自己先断开了（Nginx 特有） | 前端超时太短、用户点了停止 |

FastAPI 在 Nginx 后面时，用 `uvicorn --proxy-headers --forwarded-allow-ips="*"`（或只填 Nginx 的 IP），`request.client.host` 才是用户真实 IP，否则 M33 的登录限流会把所有人当成同一个 IP。

**面试这样答：**线上排查我按进程、端口、日志、资源的顺序：ps 或 docker compose ps 看进程，ss -lntp 看端口，curl 在本机测接口，tail 和 docker logs 看日志，top、free、df 看资源。Nginx 做 HTTPS 终止和反向代理，要传 X-Real-IP 和 X-Forwarded-For，SSE 接口关掉 proxy_buffering 并调大 proxy_read_timeout。502 是后端连不上，先看进程和端口；504 是后端超时，先看慢请求和超时配置。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day53_nginx_log.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 235        # 打开这一天
node study-days/day.js 235 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day53_nginx_log.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 39 | `def match()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# ① 分析 Nginx access.log（等价于 awk / sort / uniq 那套命令）② 模拟 location 匹配规则
import re
from collections import Counter
```

#### 第 2 段 · 原文件第 5～17 行

```python
# log_format 里加了 $request_time（秒），排查慢请求必备
LOG = """\
1.2.3.4 - - [12/Dec/2026:10:00:01 +0800] "GET /api/agents HTTP/1.1" 200 512 0.031
1.2.3.4 - - [12/Dec/2026:10:00:02 +0800] "POST /api/login HTTP/1.1" 401 64 0.120
5.6.7.8 - - [12/Dec/2026:10:00:02 +0800] "GET /api/agents/a1 HTTP/1.1" 200 256 0.012
1.2.3.4 - - [12/Dec/2026:10:00:03 +0800] "POST /api/login HTTP/1.1" 429 48 0.002
9.9.9.9 - - [12/Dec/2026:10:00:04 +0800] "POST /api/runs HTTP/1.1" 502 157 0.001
5.6.7.8 - - [12/Dec/2026:10:00:05 +0800] "GET /api/runs/r1/events HTTP/1.1" 504 157 60.002
1.2.3.4 - - [12/Dec/2026:10:00:06 +0800] "GET /health HTTP/1.1" 200 15 0.001
5.6.7.8 - - [12/Dec/2026:10:00:07 +0800] "GET /api/agents HTTP/1.1" 200 512 0.045
"""
PAT = re.compile(r'(\S+) .*?"(\w+) (\S+) [^"]+" (\d{3}) \d+ ([\d.]+)')
rows = [PAT.match(line).groups() for line in LOG.splitlines()]
```

#### 第 3 段 · 原文件第 19～25 行

```python
status = Counter(r[3] for r in rows)
print("状态码:", dict(sorted(status.items())))
print("请求最多的 IP:", Counter(r[0] for r in rows).most_common(1))
print("5xx:", [(r[2], r[3]) for r in rows if r[3].startswith("5")])
times = sorted(float(r[4]) for r in rows)
p95 = times[min(len(times) - 1, int(len(times) * 0.95))]
print("最慢请求:", max(rows, key=lambda r: float(r[4]))[2], "p95 耗时:", p95)
```

#### 第 4 段 · 原文件第 28～36 行

```python
# Nginx location 选择规则：= 精确 > ^~ 最长前缀 > 正则（按书写顺序）> 普通最长前缀
LOCATIONS = [
    ("=", "/health"),
    ("^~", "/static/"),
    ("~", r"\.(png|jpg)$"),
    ("", "/api/"),
    ("", "/api/runs/"),
    ("", "/"),
]
```

#### 第 5 段 · 原文件第 39～50 行

```python
def match(uri: str) -> str:
    for mod, p in LOCATIONS:
        if mod == "=" and uri == p:
            return f"= {p}"
    prefixes = [(mod, p) for mod, p in LOCATIONS if mod in ("", "^~") and uri.startswith(p)]
    longest = max(prefixes, key=lambda x: len(x[1]))
    if longest[0] == "^~":
        return f"^~ {longest[1]}"  # 命中 ^~ 就不再看正则
    for mod, p in LOCATIONS:
        if mod == "~" and re.search(p, uri):
            return f"~ {p}"
    return longest[1]
```

#### 第 6 段 · 原文件第 53～54 行

```python
for uri in ["/health", "/static/logo.png", "/api/avatar.png", "/api/runs/r1/events", "/api/agents", "/about"]:
    print(f"{uri:<22} -> location {match(uri)}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
状态码: {'200': 4, '401': 1, '429': 1, '502': 1, '504': 1}
请求最多的 IP: [('1.2.3.4', 4)]
5xx: [('/api/runs', '502'), ('/api/runs/r1/events', '504')]
最慢请求: /api/runs/r1/events p95 耗时: 60.002
/health                -> location = /health
/static/logo.png       -> location ^~ /static/
/api/avatar.png        -> location ~ \.(png|jpg)$
/api/runs/r1/events    -> location /api/runs/
/api/agents            -> location /api/
/about                 -> location /
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 按今天代码里的 location 配置
match("/api/avatar.png")
```

- A. location /api/
- B. location ~ \.(png|jpg)$
- C. location /

<details><summary>答案与解析</summary>

**正确答案：B**。最长前缀 /api/ 不带 ^~，所以还要试正则，正则命中就用正则。

</details>

### 2. 先作答

前端 SSE 流式输出，本地正常，部署到 Nginx 后变成等很久一次性全部出现，最可能的原因？

- A. 后端代码有 bug
- B. Nginx 默认开着 proxy_buffering，把响应攒起来了
- C. 浏览器不支持 SSE

<details><summary>答案与解析</summary>

**正确答案：B**。要在 SSE 的 location 里关掉 proxy_buffering，或后端返回 X-Accel-Buffering: no。

</details>

### 3. 先作答

访问日志里一条 SSE 请求耗时 60.002 秒、状态码 504，原因是？

- A. 后端进程挂了
- B. 超过了默认 60 秒的 proxy_read_timeout
- C. 客户端主动断开

<details><summary>答案与解析</summary>

**正确答案：B**。504 是后端在超时时间内没有响应；SSE 长连接要把 proxy_read_timeout 调大。后端挂了是 502。

</details>

### 4. 看代码，猜输出

```python
location /api/ { proxy_pass http://up/; }
请求 /api/agents，后端收到的路径是？
```

- A. /api/agents
- B. /agents
- C. /api/

<details><summary>答案与解析</summary>

**正确答案：B**。proxy_pass 带了 URI（结尾斜杠），匹配到的 /api/ 会被替换成 /。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 线上接口不通，排查顺序？</summary>

进程在不在（ps / docker compose ps）→ 端口有没有监听（ss -lntp）→ 本机 curl → 看日志 → 看 CPU、内存、磁盘。

</details>

<details><summary>2. Nginx 代理 SSE 要注意什么？</summary>

关 proxy_buffering 和 proxy_cache，HTTP/1.1 + 清空 Connection 头，proxy_read_timeout 调大，传真实 IP。

</details>

<details><summary>3. 502 和 504 的区别？</summary>

502 是 Nginx 连不上后端或连接被重置，先查进程和端口；504 是后端超过超时时间没响应，先查慢请求和超时配置。

</details>

## 动手任务

① 在本机或 ECS 上用 `ss -lntp`、`lsof -i` 找出你的 FastAPI 和 Redis 监听在哪个端口，截图；② 给今天的日志分析脚本加两个统计：每个路径的平均耗时、耗时超过 1 秒的请求列表；③ 在 `LOCATIONS` 里加一条 `("~*", r"\.(css|js)$")`（不区分大小写），让 `/static/APP.JS` 和 `/assets/APP.JS` 分别匹配到正确的 location，写出你的判断依据。交付：截图 + 代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 Linux 排查命令和 Nginx 反向代理。请你模拟一次线上故障演练：你描述现象（比如"用户反馈页面打开报 502"），我说我会执行什么命令，你告诉我命令的输出，我再决定下一步，直到我找到根因。一次只给一步信息，不要提前透露根因。演练结束后点评我的排查顺序。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 235 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day234](../Day234/README.md) ｜ [总目录](../INDEX.md) ｜ [Day236 →](../Day236/README.md)
