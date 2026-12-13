# Day 271 · 网络：TCP、HTTP/2 与 HTTPS

> 第 39 周 · 后端深度补强 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-10（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能画出 TCP 三次握手、四次挥手的状态变化并解释 TIME_WAIT，说清 HTTP/1.1、HTTP/2、HTTP/3 解决了什么问题，讲出 TLS 1.3 握手的过程

**为什么值得学**：网络题是社招必过的基础关；YokeAgent 的 SSE 流式输出、调模型 API 的连接池、Nginx 反向代理超时，出问题时都要用这些知识定位

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么是三次握手、四次挥手？
2. TIME_WAIT 和 CLOSE_WAIT 堆积分别说明什么？
3. TLS 1.3 握手怎么走？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 三次握手 | 建连接时双方交换并确认各自的起始序号：SYN → SYN+ACK → ACK |
| 四次挥手 | TCP 是双向的，两个方向要各自关闭：FIN → ACK → FIN → ACK |
| TIME_WAIT | 主动关闭的一方最后要等 2MSL（Linux 固定 60 秒）才真正释放连接 |
| CLOSE_WAIT | 对方已经关了，自己这边还没调 close，大量出现一般是代码没关连接 |
| 队头阻塞 | 前面的请求 / 数据包没完成，后面的全部要等 |
| 多路复用 | HTTP/2 在一条 TCP 连接上同时跑多个请求，数据切成帧交错发送 |
| QUIC / HTTP/3 | 基于 UDP 自己实现可靠传输，丢包只影响一个流，握手更快 |
| ECDHE 前向安全 | 每次连接临时生成密钥，私钥以后泄露也解不开以前的流量 |

**结论**：TCP 用**序号 + 确认 + 重传**把不可靠的网络变成可靠的字节流，握手是为了同步双方的起始序号，挥手是两个方向各关一次。HTTP/2 用多路复用解决了**应用层**的队头阻塞，但 TCP 丢包时所有流一起等；HTTP/3 换成 QUIC 才彻底解决。HTTPS = HTTP + TLS，TLS 1.3 握手只要 1 个往返。

**1. 三次握手：为什么是三次**

今天代码里客户端起始序号 1000、服务端 5000：客户端发 SYN(seq=1000)，服务端回 SYN+ACK(seq=5000, ack=1001)，客户端回 ACK(ack=5001)。**SYN 和 FIN 都占一个序号**，所以 ack 是对方序号加 1。为什么不是两次：服务端必须确认"客户端收到了我的起始序号"；而且网络里滞留的旧 SYN 迟到时，两次握手会让服务端白白建一个连接，三次时客户端发现不对会回 RST。（真实报文里握手后的 FIN 一般也带 ACK 标志，代码做了简化。）

**2. 四次挥手和两个"堆积"问题**

| 状态 | 出现在哪一方 | 大量出现说明什么 | 怎么办 |
| --- | --- | --- | --- |
| TIME_WAIT | 主动关闭方 | 短连接太多，每次请求都新建连接 | 用连接池和 keep-alive；Linux 客户端可开 `tcp_tw_reuse` |
| CLOSE_WAIT | 被动关闭方 | 对方关了，你的代码没 close（连接泄漏） | 查代码：响应没读完、异常分支没释放连接 |

TIME_WAIT 等 2MSL 的两个原因：最后一个 ACK 丢了，对方会重发 FIN，自己还得在场回应；让这条连接的旧报文在网络里过期，不干扰之后同样四元组的新连接。代码最后在 CLOSED 状态收到 ACK 被判非法，就是这个状态机"拒绝不该出现的事件"。

**3. TCP 怎么保证可靠和不堵**：序号和确认号保证有序、不重；超时重传和快速重传（收到 3 个重复 ACK）补丢包；**滑动窗口**是流量控制（接收方处理不过来就让发送方慢一点）；**拥塞控制**（慢启动、拥塞避免）是怕把网络挤爆。前端类比：流量控制像消费者告诉生产者"我的缓冲区只剩这么多"，类似 Streams 的背压。

**4. HTTP 的三代**

|  | HTTP/1.1 | HTTP/2 | HTTP/3 |
| --- | --- | --- | --- |
| 传输 | TCP，文本协议 | TCP，二进制帧 | QUIC（UDP 上） |
| 并发 | 一个连接同时一个请求，浏览器每个域名约 6 个连接 | 一个连接多路复用多个 stream | 多路复用，每个流独立 |
| 队头阻塞 | 应用层 + TCP 层都有 | 只剩 TCP 层（丢一个包所有流等） | 基本没有 |
| 头部 | 每次重复发 | HPACK 压缩 | QPACK 压缩 |
| 握手 | TCP + TLS | TCP + TLS | QUIC 内置 TLS 1.3，1-RTT，恢复连接可 0-RTT |

今天代码的第 2 部分：3 个响应各要 3 个时间片，HTTP/1.1 排队发，C 的第一个字节在第 7 片才出现；HTTP/2 帧交错，第 3 片就出现。**和前端直接相关**：HTTP/1.1 下浏览器对同一域名最多约 6 个连接，开 6 个 SSE（EventSource）标签页后第 7 个就连不上；换 HTTP/2 后它们共用一个连接。

**5. TLS 1.3 握手（1-RTT）**

1. ClientHello：支持的加密套件 + 客户端的 ECDHE 公钥（key share）+ SNI（要访问的域名）。
2. ServerHello：选定套件 + 服务端的 ECDHE 公钥；双方此时都能算出共享密钥，后面的内容全加密。服务端接着发证书、用私钥签名的 CertificateVerify、Finished。
3. 客户端验证证书链（到受信任的根 CA、域名匹配、没过期），发 Finished，开始用对称密钥传数据。

证书里的公钥只用来**证明身份（签名）**，真正加密数据的是 ECDHE 临时协商出来的对称密钥，所以有前向安全。0-RTT 恢复能省一次往返，但可能被重放，只能用在幂等请求上。

**在 YokeAgent 里**：Nginx 对浏览器开 HTTP/2 和 TLS；SSE 接口要 `proxy_buffering off`，`proxy_read_timeout` 调大，否则流被缓冲或 60 秒被掐断（第 8 周）；后端调模型 API 复用同一个 `httpx.AsyncClient`，避免每次新建连接产生 TLS 握手开销和大量 TIME_WAIT。

**面试这样答：**TCP 三次握手是为了让双方确认彼此的起始序号，同时防止滞留的旧 SYN 建出无效连接；四次挥手是因为全双工，两个方向各自发 FIN 和 ACK。主动关闭方进入 TIME_WAIT 等 2MSL，保证最后的 ACK 丢了能重发、旧报文过期；大量 TIME_WAIT 用连接池解决，大量 CLOSE_WAIT 是代码没关连接。HTTP/2 用二进制帧多路复用和头部压缩解决应用层队头阻塞，但 TCP 丢包仍会阻塞所有流，HTTP/3 基于 QUIC 解决。TLS 1.3 一个往返完成握手，用 ECDHE 协商对称密钥，证书只做身份认证，所以有前向安全。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day271_tcp_state.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 271        # 打开这一天
node study-days/day.js 271 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day271_tcp_state.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 17 | `class Peer` |
| 18 | `def __init__()` |
| 21 | `def on()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～15 行

```python
# TCP 状态机模拟：三次握手、数据传输、四次挥手、TIME_WAIT；再对比 HTTP/1.1 和 HTTP/2 的请求排队
# (当前状态, 事件) -> (新状态, 要发出的报文)
FSM = {
    ("CLOSED", "connect"): ("SYN_SENT", "SYN"),
    ("LISTEN", "SYN"): ("SYN_RCVD", "SYN+ACK"),
    ("SYN_SENT", "SYN+ACK"): ("ESTABLISHED", "ACK"),
    ("SYN_RCVD", "ACK"): ("ESTABLISHED", None),
    ("ESTABLISHED", "close"): ("FIN_WAIT_1", "FIN"),
    ("ESTABLISHED", "FIN"): ("CLOSE_WAIT", "ACK"),
    ("FIN_WAIT_1", "ACK"): ("FIN_WAIT_2", None),
    ("CLOSE_WAIT", "close"): ("LAST_ACK", "FIN"),
    ("FIN_WAIT_2", "FIN"): ("TIME_WAIT", "ACK"),
    ("LAST_ACK", "ACK"): ("CLOSED", None),
    ("TIME_WAIT", "2MSL"): ("CLOSED", None),
}
```

#### 第 2 段 · 原文件第 17～19 行

```python
class Peer:
    def __init__(self, name: str, state: str, isn: int) -> None:
        self.name, self.state, self.seq, self.ack = name, state, isn, 0
```

#### 第 3 段 · 原文件第 21～34 行

```python
    def on(self, event: str, peer_seq: int | None = None) -> str | None:
        if (self.state, event) not in FSM:
            raise ValueError(f"{self.name} 在 {self.state} 收到 {event}：非法")
        old = self.state
        self.state, out = FSM[(old, event)]
        if peer_seq is not None:
            self.ack = peer_seq + 1  # SYN 和 FIN 都要占一个序号
        detail = ""
        if out:
            detail = f" 发 {out}(seq={self.seq}" + (f", ack={self.ack})" if "ACK" in out else ")")
            if "SYN" in out or "FIN" in out:
                self.seq += 1
        print(f"{self.name:<6} {old:<12} --{event:^9}--> {self.state:<12}{detail}")
        return out
```

#### 第 4 段 · 原文件第 36～51 行

```python
client, server = Peer("client", "CLOSED", 1000), Peer("server", "LISTEN", 5000)
print("== 三次握手 ==")
client.on("connect")
server.on("SYN", peer_seq=1000)
client.on("SYN+ACK", peer_seq=5000)
server.on("ACK")
print("== 四次挥手（客户端先关）==")
client.on("close")
server.on("FIN", peer_seq=client.seq - 1)
client.on("ACK")
server.on("close")
client.on("FIN", peer_seq=server.seq - 1)
server.on("ACK")
client.on("2MSL")
try:
    client.on("ACK")
```

#### 第 5 段 · 原文件第 52～53 行

```python
except ValueError as e:
    print("异常:", e)
```

#### 第 6 段 · 原文件第 55～60 行

```python
print("== 同一个连接上发 3 个请求，每个响应要 3 个时间片 ==")
reqs = {"A": 3, "B": 3, "C": 3}
http1 = [name for name, n in reqs.items() for _ in range(n)]  # HTTP/1.1：一个接一个，排在后面的要等
http2 = [name for i in range(3) for name in reqs]  # HTTP/2：帧按 stream 交错发送
print("HTTP/1.1:", "".join(http1), "C 首字节在第", http1.index("C") + 1, "片")
print("HTTP/2  :", "".join(http2), "C 首字节在第", http2.index("C") + 1, "片")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 三次握手 ==
client CLOSED       -- connect --> SYN_SENT     发 SYN(seq=1000)
server LISTEN       --   SYN   --> SYN_RCVD     发 SYN+ACK(seq=5000, ack=1001)
client SYN_SENT     -- SYN+ACK --> ESTABLISHED  发 ACK(seq=1001, ack=5001)
server SYN_RCVD     --   ACK   --> ESTABLISHED
== 四次挥手（客户端先关）==
client ESTABLISHED  --  close  --> FIN_WAIT_1   发 FIN(seq=1001)
server ESTABLISHED  --   FIN   --> CLOSE_WAIT   发 ACK(seq=5001, ack=1002)
client FIN_WAIT_1   --   ACK   --> FIN_WAIT_2
server CLOSE_WAIT   --  close  --> LAST_ACK     发 FIN(seq=5001)
client FIN_WAIT_2   --   FIN   --> TIME_WAIT    发 ACK(seq=1002, ack=5002)
server LAST_ACK     --   ACK   --> CLOSED
client TIME_WAIT    --  2MSL   --> CLOSED
异常: client 在 CLOSED 收到 ACK：非法
== 同一个连接上发 3 个请求，每个响应要 3 个时间片 ==
HTTP/1.1: AAABBBCCC C 首字节在第 7 片
HTTP/2  : ABCABCABC C 首字节在第 3 片
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 服务端回复 SYN+ACK 时，ack 的值是？
```

- A. 1000
- B. 1001
- C. 5001

<details><summary>答案与解析</summary>

**正确答案：B**。客户端 SYN 的 seq=1000，SYN 占一个序号，所以确认号是 1001。

</details>

### 2. 先作答

# 挥手结束后，哪一方经过 TIME_WAIT 状态？

- A. 客户端（主动关闭方）
- B. 服务端（被动关闭方）
- C. 双方都要

<details><summary>答案与解析</summary>

**正确答案：A**。主动发起 close 的一方在收到对方 FIN 并回 ACK 后进入 TIME_WAIT，等 2MSL 才 CLOSED。

</details>

### 3. 先作答

# HTTP/2 模拟里，C 的第一个字节在第几片？

- A. 第 3 片
- B. 第 7 片
- C. 第 9 片

<details><summary>答案与解析</summary>

**正确答案：A**。HTTP/2 帧交错发送 ABCABCABC，C 第 3 片就出现；HTTP/1.1 要排在 A、B 之后到第 7 片。

</details>

### 4. 先作答

线上服务器有几千个 CLOSE_WAIT，最可能的原因是？

- A. 客户端短连接太多
- B. 服务端代码没有关闭连接（连接泄漏）
- C. TLS 证书过期

<details><summary>答案与解析</summary>

**正确答案：B**。CLOSE_WAIT 是被动关闭方收到 FIN 后还没调用 close 的状态，堆积说明应用没释放连接。

</details>

### 5. 先作答

HTTP/2 已经多路复用了，为什么还要 HTTP/3？

- A. HTTP/2 不支持加密
- B. HTTP/2 跑在 TCP 上，丢一个包所有 stream 都要等
- C. HTTP/2 不能压缩头部

<details><summary>答案与解析</summary>

**正确答案：B**。TCP 层的队头阻塞还在，QUIC 在 UDP 上每个流独立重传。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么是三次握手、四次挥手？</summary>

握手要让双方都确认对方的起始序号，并防止旧 SYN 建出无效连接；挥手是因为全双工，两个方向各自 FIN + ACK。

</details>

<details><summary>2. TIME_WAIT 和 CLOSE_WAIT 堆积分别说明什么？</summary>

TIME_WAIT 在主动关闭方，说明短连接太多，用连接池；CLOSE_WAIT 在被动关闭方，说明代码没关连接。

</details>

<details><summary>3. TLS 1.3 握手怎么走？</summary>

ClientHello 带 key share → ServerHello 带 key share + 证书 + 签名 + Finished → 客户端验证证书后 Finished，1-RTT；ECDHE 协商对称密钥，证书只认证身份。

</details>

## 动手任务

运行今天的代码，然后：① 给状态机加上"服务端先关闭"的四次挥手，打印双方状态，确认 TIME_WAIT 出现在服务端；② 加一个"同时关闭"的场景（双方都在 ESTABLISHED 时发 FIN），查资料补上 CLOSING 状态的转换；③ 在本机执行 `curl -sv --http2 -o /dev/null https://你的 YokeAgent 域名/health`（没有就换成任意 HTTPS 站点），从输出里找出 ALPN 协商的协议和 TLS 版本，截图。交付：代码、输出和截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天复习了 TCP 握手挥手、HTTP/1.1 / 2 / 3 和 TLS 1.3（粘贴我的状态机代码和笔记）。请你扮演面试官，从"浏览器输入一个 HTTPS 网址到看到页面，网络层面发生了什么"开始，逐层追问：DNS、TCP 握手、TLS 握手、HTTP/2 多路复用、TIME_WAIT 和 CLOSE_WAIT、SSE 流式接口经过 Nginx 时的坑。一次只问一个问题，我答完先指出错误再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 271 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day270](../Day270/README.md) ｜ [总目录](../INDEX.md) ｜ [Day272 →](../Day272/README.md)
