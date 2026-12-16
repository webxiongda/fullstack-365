# Day 249 · 文件系统与网络隔离

> 第 36 周 · 安全与沙箱 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-26（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出"先 resolve 再判断"的路径白名单，挡住 ../、绝对路径和软链逃逸；能写出出网白名单，并在解析出 IP 之后再挡一次内网、本机和云元数据地址

**为什么值得学**：Coding Agent 会读写仓库、会 pip install、会调 API，"文件和网络怎么隔离"是 M36 的两条验收标准，也是面试里最容易被追问细节（软链、SSRF、DNS rebinding）的地方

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
- `node study-days/day.js 249`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 249 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 249 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 249 天：文件系统与网络隔离」，阶段目标：能写出"先 resolve 再判断"的路径白名单，挡住 ../、绝对路径和软链逃逸；能写出出网白名单，并在解析出 IP 之后再挡一次内网、本机和云元数据地址。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 工具层怎么防路径逃逸？
2. 出网白名单要注意什么？
3. 为什么要拦 169.254.169.254？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 路径穿越 Path Traversal | 用 ../ 或绝对路径跳出允许的目录，比如 ../../etc/passwd |
| 规范化 resolve / realpath | 把 ..、.、软链全部展开成真实的绝对路径。判断"在不在工作区"必须用展开后的路径 |
| TOCTOU | Time Of Check To Time Of Use：检查时是普通文件，使用时被换成了软链。检查和使用之间有空档就会出问题 |
| 出网白名单 Egress Allowlist | 默认不能访问任何外部地址，只有列出来的域名能通，通常由一个出口代理统一执行 |
| SSRF | 服务端请求伪造：让服务器替你去访问内网地址。Agent 的 web_fetch 就是一个天然的 SSRF 入口 |
| 元数据地址 169.254.169.254 | 云服务器上的特殊地址，能查到实例的临时凭据。被 SSRF 访问到就等于泄露了云账号权限 |
| DNS rebinding | 域名第一次解析到正常 IP 通过检查，真正连接时又解析到 127.0.0.1 或内网 |

**结论**：文件和网络隔离都是同一个套路，**默认拒绝，只放白名单**，而且检查要做在**最终生效的那个值**上。文件看展开软链之后的真实路径，网络看解析出来、真正要连的 IP。只看字符串（路径以什么开头、URL 里写的是什么域名）一定会被绕过。

**1. 文件系统：容器层先兜底**

```
docker run --read-only \
  --tmpfs /tmp:size=64m \
  -v /data/runs/run-42/repo:/work/repo:ro \
  -v /data/runs/run-42/out:/work/out:rw \
  ...
```

根文件系统只读，代码目录只读挂载，只有输出目录和 /tmp 可写。这样就算 Agent 的工具代码有漏洞，也写不到宿主机。**绝对不要**挂载宿主机的家目录、`~/.ssh`、`/var/run/docker.sock`。

**2. 工具层再检查一次（今天代码的 safe_path）**

read_file、write_file 这类工具在 Runtime 进程里执行时，还要自己检查路径。关键是两步：`(workspace / user_path).resolve()` 展开 .. 和软链，再用 `is_relative_to` 判断。今天代码的 5 个路径里，`notes/../src/app.py` 展开后还在工作区，放行；`../../etc/passwd`、`/etc/passwd`（pathlib 拼接绝对路径时会直接丢掉前半段）、`etc_link/hosts`（仓库里提交了一个指向 /etc 的软链）全部拦住。

前端类比：Node 里很多人写 `path.resolve(root, p).startsWith(root)`，这有两个坑：不展开软链；`/work` 和 `/work2` 前缀相同会误判。Python 的 `is_relative_to` 按路径段比较，没有第二个问题；Node 里要先 `fs.realpathSync` 再用 `path.relative` 判断不以 .. 开头。

**TOCTOU 怎么办**：检查完到真正打开之间，文件可能被换成软链。工具层可以用 `os.open(path, os.O_NOFOLLOW)` 拒绝打开软链，Linux 5.6+ 还有 `openat2` 的 `RESOLVE_BENEATH`。最可靠的还是第 1 层：容器里本来就看不到宿主机文件，换成什么软链都没用。

**3. 网络：默认 none，需要时走出口代理**

| 场景 | 做法 |
| --- | --- |
| 执行模型写的代码 | `--network none`，完全不通 |
| 需要 pip install | 不在运行时装，提前打进镜像；实在要装，只放行内部镜像源 |
| web_fetch、调第三方 API | 容器只连一个内部网络，唯一出口是代理（Squid、Envoy 或自写），代理按域名白名单放行 |

**4. 出网检查的三个细节（今天代码的 check_egress）**

- **只允许 https**：http 请求可能被中间人改内容，也方便攻击者用明文协议探测内网服务。
- **直接写 IP 的 URL**：不走域名白名单，直接看 IP 类型。`169.254.169.254` 是 link-local 地址，必须拦。
- **白名单域名也要看解析结果**：今天的假 DNS 把 docs.yoke.dev 解析到 127.0.0.1，模拟域名被接管或 DNS rebinding。正确做法是**解析一次、检查 IP、然后就用这个 IP 去连**（把 IP 固定下来），不要检查完再让 HTTP 库自己重新解析一遍。

重定向也要注意：白名单域名返回 302 跳到内网地址，HTTP 库自动跟随就绕过了检查。要么关掉自动跟随，每一跳都重新过 check_egress，要么让代理统一处理。

**5. 在 YokeAgent 里的位置**：每个 Agent 配置里有一个 `egress` 字段（允许的域名列表），web_fetch 工具和沙箱代理都读它；租户管理员能改，模型不能改。调研 Agent 放开搜索引擎和招聘网站，Coding Agent 只放开内部镜像源和 GitHub API。

**6. 常见坑**

- 用字符串 startswith 判断路径，或者只拦 ".." 字符串，软链和绝对路径照样进来。
- 域名白名单用"包含"判断：`"yoke.dev" in host` 会放过 `yoke.dev.evil.example`。要精确匹配或判断后缀是 `.yoke.dev`。
- 忘了 IPv6 和各种 IP 写法（`0x7f000001`、`[::1]`）。用 `ipaddress` 解析，不要自己写正则。
- 只在工具层做检查，沙箱容器本身却能直连外网。两层都要有。

**面试这样答：**文件和网络隔离我都按默认拒绝、白名单放行来做，而且检查做在最终生效的值上。文件这边，容器根目录只读、代码只读挂载、只有输出目录和 tmpfs 可写；工具层再对路径先 resolve 展开 .. 和软链，再判断是否在工作区内，用 O_NOFOLLOW 防检查和使用之间被换成软链。网络这边，执行代码的容器默认 network none，需要出网的工具只能走出口代理，按域名白名单放行；解析出 IP 后再拦内网、本机和 169.254.169.254 元数据地址，并且用这个 IP 去连，防 DNS rebinding，重定向每一跳都重新检查。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day200_fs_net_isolation.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 249        # 打开这一天
node study-days/day.js 249 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day200_fs_net_isolation.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `def safe_path()` |
| 23 | `def check_egress()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# 文件系统隔离：所有路径先 resolve 再判断是否在工作区内；网络隔离：域名白名单 + 解析后的 IP 再检查一次
import ipaddress
import os
import tempfile
from pathlib import Path
from urllib.parse import urlsplit
```

#### 第 2 段 · 原文件第 9～14 行

```python
def safe_path(workspace: Path, user_path: str) -> Path:
    # resolve() 会展开 .. 和符号链接，必须在"展开之后"再判断，否则 ../ 和软链都能逃出去
    p = (workspace / user_path).resolve()
    if not p.is_relative_to(workspace.resolve()):
        raise PermissionError("路径逃出工作区")
    return p
```

#### 第 3 段 · 原文件第 17～20 行

```python
ALLOW_HOSTS = {"api.openai.com", "pypi.org", "docs.yoke.dev"}
FAKE_DNS = {  # 假 DNS，不联网；docs.yoke.dev 被攻击者改成解析到内网（DNS rebinding）
    "api.openai.com": "104.18.7.192", "pypi.org": "151.101.0.223", "docs.yoke.dev": "127.0.0.1",
}
```

#### 第 4 段 · 原文件第 23～36 行

```python
def check_egress(url: str) -> str:
    u = urlsplit(url)
    if u.scheme != "https":
        return "拒绝：只允许 https"
    host = u.hostname or ""
    try:
        ip = ipaddress.ip_address(host)           # 直接写 IP 的情况
    except ValueError:
        if host not in ALLOW_HOSTS:
            return f"拒绝：{host} 不在白名单"
        ip = ipaddress.ip_address(FAKE_DNS[host])  # 白名单域名也要看解析结果
    if ip.is_private or ip.is_loopback or ip.is_link_local:
        return f"拒绝：{ip} 是内网 / 本机 / 元数据地址"
    return f"放行：{host} -> {ip}"
```

#### 第 5 段 · 原文件第 39～49 行

```python
with tempfile.TemporaryDirectory() as tmp:
    ws = Path(tmp) / "workspace"
    (ws / "src").mkdir(parents=True)
    (ws / "src" / "app.py").write_text("print('hi')")
    os.symlink("/etc", ws / "etc_link")           # 恶意仓库里常见：提交一个指向系统目录的软链
    print("== 文件系统")
    for p in ["src/app.py", "notes/../src/app.py", "../../etc/passwd", "/etc/passwd", "etc_link/hosts"]:
        try:
            print(f"{p:<22} 允许 -> {safe_path(ws, p).relative_to(ws.resolve())}")
        except PermissionError as e:
            print(f"{p:<22} {e}")
```

#### 第 6 段 · 原文件第 51～54 行

```python
print("== 网络出口")
for url in ["https://api.openai.com/v1/chat/completions", "http://pypi.org/simple/", "https://evil.example/upload",
            "https://169.254.169.254/latest/meta-data/", "https://docs.yoke.dev/guide", "https://pypi.org/simple/httpx/"]:
    print(f"{url[:44]:<44} {check_egress(url)}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 文件系统
src/app.py             允许 -> src/app.py
notes/../src/app.py    允许 -> src/app.py
../../etc/passwd       路径逃出工作区
/etc/passwd            路径逃出工作区
etc_link/hosts         路径逃出工作区
== 网络出口
https://api.openai.com/v1/chat/completions   放行：api.openai.com -> 104.18.7.192
http://pypi.org/simple/                      拒绝：只允许 https
https://evil.example/upload                  拒绝：evil.example 不在白名单
https://169.254.169.254/latest/meta-data/    拒绝：169.254.169.254 是内网 / 本机 / 元数据地址
https://docs.yoke.dev/guide                  拒绝：127.0.0.1 是内网 / 本机 / 元数据地址
https://pypi.org/simple/httpx/               放行：pypi.org -> 151.101.0.223
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，"notes/../src/app.py" 的结果是？

- A. 路径逃出工作区
- B. 允许 -&gt; src/app.py
- C. 报 FileNotFoundError

<details><summary>答案与解析</summary>

**正确答案：B**。resolve 之后是工作区里的 src/app.py，还在工作区内，放行。resolve 不要求中间的 notes 目录存在。

</details>

### 2. 先作答

# "https://docs.yoke.dev/guide" 在白名单里，为什么还是被拒绝？

- A. 因为不是 https
- B. 因为假 DNS 把它解析到 127.0.0.1，解析后的 IP 是本机地址
- C. 因为域名太长

<details><summary>答案与解析</summary>

**正确答案：B**。白名单只检查了域名，第二道检查看解析结果。这就是防 DNS rebinding 和域名被接管的意义。

</details>

### 3. 先作答

Path("/work") / "/etc/passwd" 的结果是？

- A. /work/etc/passwd
- B. /etc/passwd
- C. 抛出 ValueError

<details><summary>答案与解析</summary>

**正确答案：B**。pathlib 拼接时右边是绝对路径就直接丢掉左边，所以一定要拼接后再判断是否在工作区内。Node 的 path.resolve 也是一样的行为。

</details>

### 4. 先作答

出网白名单写成 if "yoke.dev" in host: 放行。哪个地址会被误放？

- A. api.yoke.dev
- B. yoke.dev.evil.example
- C. yoke.dev

<details><summary>答案与解析</summary>

**正确答案：B**。"包含"判断会放过攻击者注册的域名。要精确匹配，或者判断 host == "yoke.dev" 或 host 以 ".yoke.dev" 结尾。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 工具层怎么防路径逃逸？</summary>

拼接后先 resolve 展开 .. 和软链，再用 is_relative_to 判断是否在工作区内；打开时用 O_NOFOLLOW 防 TOCTOU；容器只读挂载兜底。

</details>

<details><summary>2. 出网白名单要注意什么？</summary>

默认拒绝，只放 https 和白名单域名；解析后再拦内网、本机、169.254.169.254，并用解析出的 IP 去连防 DNS rebinding；重定向每一跳都重新检查。

</details>

<details><summary>3. 为什么要拦 169.254.169.254？</summary>

它是云服务器的元数据地址，能拿到实例的临时凭据；Agent 的 web_fetch 被注入去访问它，就等于泄露了云账号权限。

</details>

## 动手任务

运行今天的代码，然后：① 加 3 个路径用例：`src/../../workspace2/x`、`./src/./app.py`、一个指向工作区内部的软链（应放行）；② 给 `check_egress` 加 IPv6 用例 `https://[::1]/` 和 `https://[fd00::1]/`，确认被拒；③ 把 ALLOW_HOSTS 改成支持 `*.yoke.dev` 通配，并用 `yoke.dev.evil.example` 证明不会误放；④ 写一个 `follow_redirects(urls)`，模拟"白名单域名 302 到 http://10.0.0.5"，每一跳都过 check_egress。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在给 YokeAgent 的 read_file / web_fetch 工具做隔离，写了路径检查和出网检查的代码（粘贴）。请你扮演渗透测试工程师，每次给我一个具体的绕过输入（路径写法、软链、IP 编码、IPv6、重定向、DNS 技巧），让我先判断我的代码能不能拦住、为什么，再告诉你我打算怎么补。一次只给一个输入，等我回答后再点评，不要直接给修复代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 249 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day248](../Day248/README.md) ｜ [总目录](../INDEX.md) ｜ [Day250 →](../Day250/README.md)
