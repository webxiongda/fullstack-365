# Day 204 · GIL、多线程与多进程

> 第 30 周 · 并发与 asyncio ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-12（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 GIL 是什么、限制了什么，能按"IO 密集 / CPU 密集"选线程、进程还是 asyncio

**为什么值得学**："Python 有 GIL 为什么还要多线程"几乎是 Python 面试必问；YokeAgent 大部分时间在等大模型和工具（IO），但文档解析、向量计算是 CPU 活，选错并发模型会直接卡死服务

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
- `node study-days/day.js 204`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 204 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 204 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 204 天：GIL、多线程与多进程」，阶段目标：说清 GIL 是什么、限制了什么，能按"IO 密集 / CPU 密集"选线程、进程还是 asyncio。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. GIL 是什么？影响了什么？
2. 线程、进程、asyncio 怎么选？
3. 为什么多进程代码要写 if __name__ == "__main__"？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| GIL 全局解释器锁 | CPython 里的一把大锁，同一时刻只允许一个线程执行 Python 字节码 |
| IO 密集 | 大部分时间在等：等网络、等数据库、等磁盘，例如调大模型 API |
| CPU 密集 | 大部分时间在算：解析 PDF、算哈希、跑循环 |
| 线程 thread | 同一进程里的执行流，共享内存，切换便宜 |
| 进程 process | 独立的程序实例，内存不共享，每个进程有自己的解释器和 GIL |
| 竞态 race condition | 多个线程同时改同一份数据，结果取决于谁先谁后 |
| spawn / fork | 创建子进程的方式；macOS / Windows 默认 spawn，会重新导入主模块 |

**结论**：GIL 让 CPython **同一时刻只有一个线程在跑 Python 代码**，所以多线程**加速不了 CPU 密集**的任务；但线程在等 IO（网络、`time.sleep`、读文件）时会释放 GIL，所以**多线程对 IO 密集依然有效**。CPU 密集用多进程，海量 IO 并发用 asyncio。

**1. 为什么会有 GIL**：CPython 用引用计数管理内存，每个对象都有计数器。如果多个线程同时改计数器又不加锁，对象可能被提前释放。最简单的办法就是一把全局锁。代价是多核 CPU 上 Python 线程不能并行执行字节码。

- 线程拿到 GIL 后，默认每 **5 毫秒**（`sys.getswitchinterval()` 返回 `0.005`）或遇到阻塞 IO 时让出。
- 很多 C 扩展在做重计算时会主动释放 GIL（numpy 的矩阵运算、hashlib 处理大块数据），所以"线程对 CPU 没用"不是绝对的。
- Python 3.13 起提供实验性的无 GIL 版本（free-threaded，解释器叫 `python3.13t`），3.14 转为官方支持，但仍是可选构建，默认版本还有 GIL，很多 C 扩展也还在适配。面试时提一句就够了。

**2. 三种并发怎么选**

|  | 多线程 threading | 多进程 multiprocessing | asyncio 协程 |
| --- | --- | --- | --- |
| 适合 | IO 密集、要用同步库（requests、旧 SDK） | CPU 密集 | 海量 IO 并发（上千个连接） |
| 能否用多核 | 不能（有 GIL） | 能 | 不能（单线程） |
| 内存 | 共享，要加锁 | 不共享，参数要 pickle 序列化 | 共享，单线程无需锁（但 await 之间仍可能交错） |
| 切换开销 | 中（操作系统调度） | 大（进程创建、序列化） | 小（用户态切换） |
| 前端类比 | -（JS 主线程没有共享内存的线程） | Node 的 worker_threads / child_process | Node 的事件循环 + async/await |

标准库的 `concurrent.futures` 把线程池和进程池统一成同一套接口：`ThreadPoolExecutor` / `ProcessPoolExecutor`，`pool.map(fn, items)` 返回的结果顺序和输入顺序一致（示例里 task0～task4 按顺序输出）。

**3. GIL 不等于线程安全**：`counter += 1` 在字节码层面是"读、加、写"三步，线程可能在中间被切走，另一个线程读到旧值，最后结果偏小。所以共享可变数据**照样要加锁**（示例里用 `threading.Lock`，4 个线程各加 10 万次，结果稳定是 400000）。GIL 保护的是解释器内部，不是你的业务数据。

**4. 多进程的三个坑**

- **必须写 `if __name__ == "__main__":`**：macOS / Windows 用 spawn 启动子进程，会重新导入主模块，没有保护就会无限创建进程（或直接报错）。
- **传参和返回值都要能 pickle**：lambda、打开的文件、数据库连接不能直接传给子进程。
- **数据量大时序列化很贵**：把 1GB 数据传给子进程，复制的时间可能比计算还长。

**5. 在 async 代码里遇到同步阻塞调用**：用 `await asyncio.to_thread(blocking_fn, arg)` 把它丢到线程池，事件循环不会被卡住（第 205 天细讲）；CPU 重活用 `loop.run_in_executor(process_pool, fn)`。

**在 YokeAgent 里**：API 服务和 Agent Runtime 用 asyncio，因为绝大部分时间在等模型和工具；PDF 解析、本地 embedding 这类 CPU 活放到独立的 Worker 进程（第 34 周的任务队列）；还在用同步 SDK 的工具用 `to_thread` 包一层。

**面试这样答：**GIL 是 CPython 的全局解释器锁，主要为了保护引用计数等解释器内部状态，导致同一时刻只有一个线程执行 Python 字节码。所以 CPU 密集任务用多线程没有加速，要用多进程利用多核；而线程在等待 IO 时会释放 GIL，IO 密集任务用多线程仍然有效，海量 IO 并发更适合 asyncio。另外 GIL 不保证业务代码线程安全，counter += 1 这类读改写照样要加锁。3.13 开始有可选的无 GIL 构建，但默认版本仍有 GIL。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day22_gil.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 204        # 打开这一天
node study-days/day.js 204 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day22_gil.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def fake_io()` |
| 13 | `def cpu_heavy()` |
| 17 | `def timed()` |
| 35 | `def add_many()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
"""GIL：IO 密集用线程，CPU 密集用进程。只打印结果和"快没快"，不打印具体耗时。"""
import threading
import time
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
```

#### 第 2 段 · 原文件第 8～10 行

```python
def fake_io(task_id: int) -> str:
    time.sleep(0.2)  # 模拟等 HTTP / 数据库：sleep 时会释放 GIL
    return f"task{task_id}"
```

#### 第 3 段 · 原文件第 13～14 行

```python
def cpu_heavy(n: int) -> int:
    return sum(i * i for i in range(n))  # 纯计算，一直占着 GIL
```

#### 第 4 段 · 原文件第 17～20 行

```python
def timed(fn: Callable[[], object]) -> tuple[object, float]:
    start = time.perf_counter()
    result = fn()
    return result, time.perf_counter() - start
```

#### 第 5 段 · 原文件第 23～29 行

```python
if __name__ == "__main__":  # 多进程在 macOS / Windows 用 spawn 启动，必须有这个保护
    # 1. IO 密集：5 个任务串行约 1 秒，线程池并发约 0.2 秒
    serial, t_serial = timed(lambda: [fake_io(i) for i in range(5)])
    with ThreadPoolExecutor(max_workers=5) as pool:
        threaded, t_thread = timed(lambda: list(pool.map(fake_io, range(5))))
    print("线程结果:", threaded)
    print("线程池比串行快 3 倍以上:", t_serial / t_thread > 3)
```

#### 第 6 段 · 原文件第 31～33 行

```python
    # 2. 线程共享内存：多个线程改同一个变量要加锁
    counter = 0
    lock = threading.Lock()
```

#### 第 7 段 · 原文件第 35～39 行

```python
    def add_many() -> None:
        global counter
        for _ in range(100_000):
            with lock:  # 不加锁时 counter += 1 不是原子操作，结果可能偏小
                counter += 1
```

#### 第 8 段 · 原文件第 41～46 行

```python
    threads = [threading.Thread(target=add_many) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    print("加锁计数:", counter)
```

#### 第 9 段 · 原文件第 48～52 行

```python
    # 3. CPU 密集：进程池让多个核同时算，每个进程有自己的解释器和 GIL
    with ProcessPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(cpu_heavy, [10, 100, 1000, 10_000]))
    print("进程结果:", results)
    print("当前线程:", threading.current_thread().name)
```

### 参考输出（你的程序最后应该打印出这些）

```text
线程结果: ['task0', 'task1', 'task2', 'task3', 'task4']
线程池比串行快 3 倍以上: True
加锁计数: 400000
进程结果: [285, 328350, 332833500, 333283335000]
当前线程: MainThread
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
4 个线程同时跑纯 Python 的 CPU 计算（没有 IO），
在默认的 CPython 3.12 上大约比单线程快多少？
```

- A. 约 4 倍
- B. 基本没有加速，甚至更慢
- C. 约 2 倍

<details><summary>答案与解析</summary>

**正确答案：B**。GIL 让同一时刻只有一个线程执行字节码，CPU 密集要用多进程。

</details>

### 2. 先作答

线程里调用 time.sleep(1) 或等待网络响应时，GIL 会怎样？

- A. 一直持有
- B. 释放，其他线程可以执行
- C. 整个进程暂停

<details><summary>答案与解析</summary>

**正确答案：B**。阻塞 IO 会释放 GIL，所以多线程对 IO 密集任务有效，示例里 5 个任务的线程池比串行快 3 倍以上。

</details>

### 3. 先作答

有了 GIL，多个线程执行 counter += 1 还需要加锁吗？

- A. 不需要，GIL 已经保证了
- B. 需要，+= 是读、加、写多步操作，中间可能切换线程
- C. 只有多进程才需要

<details><summary>答案与解析</summary>

**正确答案：B**。GIL 保护解释器内部状态，不保护你的业务数据。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. GIL 是什么？影响了什么？</summary>

CPython 的全局解释器锁，同一时刻只有一个线程执行字节码；CPU 密集用多线程没加速，IO 时会释放 GIL 所以 IO 密集仍有效。

</details>

<details><summary>2. 线程、进程、asyncio 怎么选？</summary>

CPU 密集用多进程；IO 密集且依赖同步库用线程池；海量 IO 并发用 asyncio。

</details>

<details><summary>3. 为什么多进程代码要写 if __name__ == "__main__"？</summary>

macOS / Windows 用 spawn 启动子进程会重新导入主模块，不加保护会重复创建进程。

</details>

## 动手任务

写 `day22.py`：① 用 `ThreadPoolExecutor` 并发"下载"10 个页面（用 `time.sleep(0.1)` 模拟），打印结果列表；② 用 `ProcessPoolExecutor` 并行计算 4 个数的质数个数（比如 2 万以内）；③ 故意去掉 `if __name__ == "__main__"` 运行一次，记录报错。交付：代码 + 你自己测的两种写法耗时对比（耗时只记在笔记里，不要求稳定）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的 GIL、多线程和多进程。请你出 3 个真实场景（例如"批量调用 200 次大模型 API""解析 50 个 PDF""调用一个只有同步版本的 SDK"），让我选择线程、进程还是 asyncio 并说明理由。我回答后你追问可能的坑（序列化、锁、阻塞事件循环），不要直接给出标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 204 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day203](../Day203/README.md) ｜ [总目录](../INDEX.md) ｜ [Day205 →](../Day205/README.md)
