# Day 248 · Docker 沙箱与资源限制

> 第 36 周 · 安全与沙箱 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-25（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 Docker 沙箱的隔离原理和每个 docker run 参数的作用，并用子进程 + rlimit + 超时 + 干净环境 + 临时目录写出一个能拦住死循环、超大内存、写大文件的原理版沙箱

**为什么值得学**：Coding Agent、数据分析 Agent 都要执行模型写的代码，"怎么保证模型写的代码不搞坏服务器"是 Agent 平台岗的高频题；这是 M36 的核心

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
- `node study-days/day.js 248`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 248 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 248 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 248 天：Docker 沙箱与资源限制」，阶段目标：能说清 Docker 沙箱的隔离原理和每个 docker run 参数的作用，并用子进程 + rlimit + 超时 + 干净环境 + 临时目录写出一个能拦住死循环、超大内存、写大文件的原理版沙箱。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Agent 代码沙箱要限制哪几类？
2. 为什么 CPU 限制之外还要墙钟超时？
3. 容器隔离够不够？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Namespace 命名空间 | Linux 内核给进程"看到的世界"做隔离：自己的进程列表、网络、文件系统挂载点、主机名 |
| cgroups 控制组 | 内核限制一组进程能用多少 CPU、内存、进程数。docker 的 --memory、--cpus、--pids-limit 都靠它 |
| rlimit 资源限制 | 单个进程级别的限制（setrlimit）：CPU 秒数、文件大小、打开文件数、地址空间。比 cgroups 简单，也更容易绕过 |
| Capabilities / seccomp | 把 root 的特权拆成几十项，按需去掉（--cap-drop ALL）；seccomp 限制进程能用哪些系统调用 |
| gVisor / Firecracker | 比普通容器更强的隔离：gVisor 在用户态再实现一层内核，Firecracker 是轻量虚拟机。多租户跑陌生代码时用 |
| OOM Killed | 容器内存超过 --memory，被内核直接杀掉，docker 里通常表现为退出码 137（128 + SIGKILL 9） |

**结论**：沙箱的出发点是**假设模型写的代码是恶意的**。限制分三类：**资源**（CPU、内存、时间、进程数、磁盘）、**网络**（默认不通）、**文件系统**（只读挂载、只能写临时目录）。Docker 用 namespace + cgroups + capabilities + seccomp 一次把这些都做了，今天先用标准库把原理跑通，真实写法放在下面。

**1. docker run 参数清单（M36 直接用）**

```
docker run --rm \
  --network none \
  --memory 256m --memory-swap 256m \
  --cpus 0.5 --pids-limit 64 \
  --read-only --tmpfs /tmp:size=64m \
  -v /data/runs/run-42:/work:ro \
  --cap-drop ALL --security-opt no-new-privileges \
  --user 65534:65534 \
  python:3.12-slim timeout 10 python /work/main.py
```

- `--network none`：容器里只有 lo 回环网卡，访问外网必失败。
- `--memory 256m --memory-swap 256m`：内存上限；swap 设成一样等于禁用 swap，超了直接 OOM Kill。
- `--cpus 0.5` 最多用半个核；`--pids-limit 64` 防 fork 炸弹。
- `--read-only --tmpfs /tmp:size=64m`：根文件系统只读，只有 /tmp 可写且限大小；代码用 `:ro` 只读挂载。
- `--cap-drop ALL --security-opt no-new-privileges --user 65534:65534`：去掉全部特权、禁止提权、用 nobody 用户跑。
- 镜像里的 `timeout 10` 是第二道墙钟超时，外层 Runtime 还要有自己的超时。

Docker SDK for Python 的写法（docker 包 7.2.0 实测这些参数名都存在，需要本机 Docker，课程里不运行）：

```
import docker
client = docker.from_env()
c = client.containers.run(
    "python:3.12-slim", ["python", "/work/main.py"], detach=True,
    network_disabled=True, mem_limit="256m", memswap_limit="256m",
    nano_cpus=500_000_000, pids_limit=64,
    read_only=True, tmpfs={"/tmp": "size=64m"},
    volumes={work_dir: {"bind": "/work", "mode": "ro"}},
    cap_drop=["ALL"], security_opt=["no-new-privileges"],
    user="65534:65534", environment={}, labels={"yoke.run_id": run_id},
)
try:
    status = c.wait(timeout=10)          # 超时会抛异常
except Exception:
    c.kill()
    status = {"StatusCode": -1}
logs = c.logs(stdout=True, stderr=True)[-64_000:]   # 输出也要截断
c.remove(force=True)
```

**2. 今天代码对应的原理**

| 代码里 | Docker 里 | 拦住什么 |
| --- | --- | --- |
| RLIMIT_CPU = 1 秒 | --cpus（限速）+ timeout | 死循环。CPU 秒数用完内核发 SIGXCPU 杀掉 |
| 墙钟定时器 p.kill | c.wait(timeout) + kill | sleep、等网络这类不占 CPU 的卡死。RLIMIT_CPU 管不到它 |
| RLIMIT_AS / 峰值内存检查 | --memory（cgroups） | 吃光内存 |
| RLIMIT_FSIZE = 1MB | --tmpfs size / 磁盘配额 | 写爆磁盘 |
| env 只留 PATH | environment={} | 读宿主机环境变量里的密钥 |
| 临时目录做 cwd，用完删 | 每次一个新容器，--rm | 上一个任务残留的文件被下一个任务读到 |

**3. 为什么要两种超时**：CPU 时间和墙钟时间是两回事。`while True: pass` 一直占 CPU，1 秒 CPU 用完就被杀；`time.sleep(100)` 几乎不占 CPU，RLIMIT_CPU 永远不触发，只能靠墙钟定时器。今天代码给死循环 60 秒墙钟、给 sleep 1 秒墙钟，两种结局互不干扰，所以输出是确定的。

**4. 内存限制的平台差异（如实说明）**：`RLIMIT_AS` 只在 Linux 上生效，macOS 设置它会直接报错。今天代码在 macOS 上用 `os.wait4` 拿到这个子进程自己的峰值内存（ru_maxrss，macOS 单位是字节，Linux 是 KB），超过上限就判"内存超限"，这是**事后发现**，不是硬限制。生产环境的硬限制一定交给 cgroups（docker --memory），超了直接被 OOM Kill。

**5. 容器不是绝对安全**：容器和宿主机共用内核，内核漏洞可以逃逸。所以要层层加固：不用 root、去掉所有 capabilities、no-new-privileges、默认 seccomp。多租户平台跑完全陌生的代码（比如对外开放的代码执行）时，进一步用 gVisor（--runtime=runsc）或 Firecracker 微虚拟机。E2B 这类代码沙箱服务就是基于 Firecracker 的。

**6. 性能**：每次新建容器有冷启动开销（拉镜像、建网络、挂载），常见做法是**预热池**：提前起好几个空闲容器，任务来了直接分配，用完销毁再补一个。和第 28 周的 Worker 池是同一个思路。

**7. 常见坑**

- 只设 CPU 限制不设墙钟超时，sleep 或网络等待能把容器挂到天荒地老。
- --memory 设了但没设 --memory-swap，进程换到 swap 上继续跑，又慢又不触发 OOM。
- 把 docker.sock 挂进沙箱容器，等于直接给了宿主机 root。
- 输出不截断，代码打印 1GB 日志把 Runtime 内存撑爆。
- Python 的 `preexec_fn` 在多线程程序里不安全，生产代码别依赖它，交给容器运行时。

**面试这样答：**Agent 执行代码我默认代码是恶意的，用 Docker 沙箱做三类限制：资源上用 cgroups 限内存、CPU、进程数，再加墙钟超时，因为 CPU 限制管不住 sleep；网络默认 --network none；文件系统根目录只读，代码只读挂载，只有限大小的 tmpfs 可写。再加固：nobody 用户、cap-drop ALL、no-new-privileges，环境变量清空，输出截断，每个任务一个新容器用完即删。容器共享内核有逃逸风险，多租户跑陌生代码会换 gVisor 或 Firecracker。冷启动用预热池解决。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day199_sandbox_limits.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 248        # 打开这一天
node study-days/day.js 248 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day199_sandbox_limits.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `def set_limits()` |
| 23 | `def run_untrusted()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～8 行

```python
# 沙箱原理模拟：子进程 + 资源限制 + 超时 + 干净环境变量 + 临时工作目录（真实项目换成 docker run）
import os
import resource
import signal
import subprocess
import sys
import tempfile
import threading
```

#### 第 2 段 · 原文件第 10 行

```python
LIMITS = {"cpu_s": 1, "mem_mb": 128, "file_mb": 1}
```

#### 第 3 段 · 原文件第 13～20 行

```python
def set_limits() -> None:
    # fork 之后、exec 之前在子进程里执行，只限制子进程，不影响父进程
    resource.setrlimit(resource.RLIMIT_CPU, (LIMITS["cpu_s"], LIMITS["cpu_s"]))
    resource.setrlimit(resource.RLIMIT_FSIZE, (LIMITS["file_mb"] << 20,) * 2)
    try:  # Linux 上生效；macOS 不支持 RLIMIT_AS，靠下面的峰值内存检查兜底
        resource.setrlimit(resource.RLIMIT_AS, (LIMITS["mem_mb"] << 20,) * 2)
    except (ValueError, OSError):
        pass
```

#### 第 4 段 · 原文件第 23～38 行

```python
def run_untrusted(code: str, wall_s: float, clean_env: bool = True) -> str:
    env = {"PATH": "/usr/bin:/bin"} if clean_env else dict(os.environ)
    with tempfile.TemporaryDirectory() as work:  # 每次一个新目录，跑完整个删掉
        p = subprocess.Popen([sys.executable, "-I", "-c", code], cwd=work, env=env, text=True,
                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT, preexec_fn=set_limits)
        timer = threading.Timer(wall_s, p.kill)  # 墙钟超时：sleep 不占 CPU，RLIMIT_CPU 管不到
        timer.start()
        out = p.stdout.read()
        _, status, usage = os.wait4(p.pid, 0)    # 拿到这个子进程自己的资源用量
        timer.cancel()
        p.stdout.close()
        p.returncode = rc = os.waitstatus_to_exitcode(status)
    peak_mb = usage.ru_maxrss / (1 << 20 if sys.platform == "darwin" else 1 << 10)
    if rc == -signal.SIGKILL:
        return "超时被杀（墙钟超时）"
    if rc == -signal.SIGXCPU:
```

#### 第 5 段 · 原文件第 39～44 行

```python
        return "CPU 超限被杀（SIGXCPU）"
    if "MemoryError" in out or peak_mb > LIMITS["mem_mb"]:
        return "内存超限"
    if "File too large" in out:
        return "写文件超限（EFBIG）"
    return f"退出码 {rc}，输出 {out.strip()}"
```

#### 第 6 段 · 原文件第 47～58 行

```python
os.environ["OPENAI_API_KEY"] = "sk-demo-not-real"  # 模拟宿主机上的真实密钥
CASES = [
    ("正常代码", "print(sum(range(10)))", 20, True),
    ("继承环境变量", "import os; print('OPENAI_API_KEY' in os.environ)", 20, False),
    ("清空环境变量", "import os; print('OPENAI_API_KEY' in os.environ)", 20, True),
    ("死循环", "while True: pass", 60, True),
    ("sleep 100 秒", "import time; time.sleep(100)", 1, True),
    ("吃 400MB 内存", "x = b'a' * (400 << 20); print('分配成功')", 60, True),
    ("写 5MB 文件", "open('big.bin', 'wb').write(b'0' * (5 << 20))", 20, True),
]
for name, code, wall_s, clean in CASES:
    print(f"[{name}] {run_untrusted(code, wall_s, clean)}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
[正常代码] 退出码 0，输出 45
[继承环境变量] 退出码 0，输出 True
[清空环境变量] 退出码 0，输出 False
[死循环] CPU 超限被杀（SIGXCPU）
[sleep 100 秒] 超时被杀（墙钟超时）
[吃 400MB 内存] 内存超限
[写 5MB 文件] 写文件超限（EFBIG）
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# ("sleep 100 秒", "import time; time.sleep(100)", 1, True)
# 这个用例的结果是？
```

- A. CPU 超限被杀（SIGXCPU）
- B. 超时被杀（墙钟超时）
- C. 退出码 0

<details><summary>答案与解析</summary>

**正确答案：B**。sleep 几乎不占 CPU，RLIMIT_CPU 不会触发；1 秒墙钟定时器到点 p.kill()，返回码是 -SIGKILL。

</details>

### 2. 先作答

# "继承环境变量"和"清空环境变量"两个用例分别输出？

- A. True / True
- B. True / False
- C. False / False

<details><summary>答案与解析</summary>

**正确答案：B**。继承时子进程能看到父进程设置的 OPENAI_API_KEY；env 只给 PATH 时就看不到。沙箱要清空环境变量。

</details>

### 3. 先作答

docker run 设置了 --memory 256m，但没设 --memory-swap，会怎样？

- A. 内存超了立刻被杀
- B. 默认还能额外用一部分 swap，进程变慢但不一定触发 OOM
- C. docker 报错拒绝启动

<details><summary>答案与解析</summary>

**正确答案：B**。把 --memory-swap 设成和 --memory 一样，等于禁用 swap，超了直接 OOM Kill（退出码通常 137）。

</details>

### 4. 先作答

为什么 macOS 上今天的代码要用 os.wait4 检查峰值内存？

- A. 因为 macOS 不支持 RLIMIT_AS，只能事后发现
- B. 因为 wait4 更快
- C. 因为 Linux 上 RLIMIT_AS 不生效

<details><summary>答案与解析</summary>

**正确答案：A**。macOS 设置 RLIMIT_AS 会报错，代码捕获后跳过，再用这个子进程的 ru_maxrss 事后判断。生产的硬限制交给 cgroups。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 代码沙箱要限制哪几类？</summary>

资源（CPU、内存、进程数、磁盘、墙钟时间）、网络（默认 none）、文件系统（根只读、代码只读挂载、只有限大小 tmpfs 可写），再加非 root、cap-drop ALL、清空环境变量、输出截断。

</details>

<details><summary>2. 为什么 CPU 限制之外还要墙钟超时？</summary>

CPU 时间只统计真正在算的时间，sleep、等网络、等锁不占 CPU，只有墙钟超时能杀掉。

</details>

<details><summary>3. 容器隔离够不够？</summary>

容器共享宿主机内核，有逃逸风险；多租户跑陌生代码用 gVisor 或 Firecracker 微虚拟机，再加最小权限加固。

</details>

## 动手任务

运行今天的代码，然后：① 加一个"fork 炸弹"思路的用例（例如循环 `subprocess.Popen` 起 200 个 sleep 子进程），给 `set_limits` 加 `RLIMIT_NPROC` 观察效果（注意：这个限制按用户计数，值要比你当前进程数大一些）；② 给 `run_untrusted` 加输出截断：超过 2000 字符只保留最后 2000 并标注"已截断"，加一个打印 10 万行的用例验证；③ 如果本机装了 Docker，用上面的 `docker run` 参数跑一次 `python -c "while True: pass"` 和访问外网，记录现象。交付：代码 + 运行输出（没有 Docker 就说明只完成了 ①②）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我写了一个用 subprocess + resource + 超时 + 干净环境变量模拟沙箱的 Python 脚本（粘贴代码），也整理了 docker run 的隔离参数。请你扮演 Agent 平台的安全面试官，围绕"怎么安全地执行模型写的代码"连环追问：CPU 和墙钟超时的区别、内存限制在不同平台的差异、容器逃逸、为什么不能挂 docker.sock、冷启动怎么优化。一次只问一个问题，等我回答后点评，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 248 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day247](../Day247/README.md) ｜ [总目录](../INDEX.md) ｜ [Day249 →](../Day249/README.md)
