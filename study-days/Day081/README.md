# Day 081 · DNS、CDN 与负载均衡

> 第 12 周 · Linux、网络与线上排障 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-11（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：讲清一次 DNS 解析经过哪几级、CDN 怎么把用户引到最近节点、四层和七层负载均衡的区别，并手写轮询、平滑加权轮询、一致性哈希

**为什么值得学**：系统设计题几乎都从"用户请求怎么进到机器"讲起；一致性哈希还会在分布式缓存、分库分表、网关路由里反复出现

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：java，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `java -version`，确认是 21.x（不是 8/11/17）
- 在仓库根目录运行命令，路径才对
- 这段代码只用 JDK 标准库，不用装依赖

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 81`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 81 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 81 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `错误: 找不到或无法加载主类` | 运行时写类名，不写 .class；public class 名必须和文件名一致 |
| `错误: 需要 class, interface 或 enum` | 检查大括号是否配对、行尾是否少了分号、引号是不是中文引号 |
| `NullPointerException` | 看堆栈第一行自己的文件，检查对象有没有 new / 是否为 null |
| `UnsupportedClassVersionError` | 编译和运行用的 JDK 版本不一致，统一用 JDK 21 |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 81 天：DNS、CDN 与负载均衡」，阶段目标：讲清一次 DNS 解析经过哪几级、CDN 怎么把用户引到最近节点、四层和七层负载均衡的区别，并手写轮询、平滑加权轮询、一致性哈希。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. DNS 递归查询和迭代查询的区别？
2. 四层和七层负载均衡的区别？
3. 一致性哈希解决什么问题？虚拟节点干什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| GSLB | 全局负载均衡：按用户位置把域名解析到最近的机房 |
| HTTPS 卸载 | Nginx 负责 TLS 解密，后面的服务只走普通 HTTP |
| 灰度 | 新版本先只放一小部分流量，没问题再全量 |
| 限流 | 超过阈值的请求直接拒绝或排队，保护后端 |
| keepalive | 连接用完不关，留着给下一个请求复用 |
| TreeMap.ceilingEntry | 有序 Map 里找第一个 ≥ 给定 key 的项，即“顺时针找节点” |
| CRC32 | 一种校验和算法，这里当作每次结果都一样的哈希函数 |

**结论**：一个请求进入机房要过三关：**DNS 把域名变成 IP**，**CDN 让静态资源就近返回**，**负载均衡把动态请求分给多台机器**。

**DNS 解析顺序**

1. 浏览器缓存 → 操作系统缓存和 `/etc/hosts`。
2. 问**本地 DNS**（运营商或公司的 DNS、8.8.8.8）。浏览器到本地 DNS 是**递归查询**：你只问一次，它负责给你最终结果。
3. 本地 DNS 没缓存时做**迭代查询**：问根服务器 → 被告知去问 `.com` → 再被告知去问 `example.com` 的权威服务器 → 拿到记录。

| 记录 | 含义 |
| --- | --- |
| A / AAAA | 域名 → IPv4 / IPv6 |
| CNAME | 别名，指向另一个域名（接 CDN 就是把域名 CNAME 到 CDN 厂商） |
| NS | 这个域由哪台 DNS 服务器负责 |
| TXT | 验证域名所有权、SPF 等 |

- **TTL**：记录能缓存多久。切换 IP 前要提前把 TTL 调小，否则一部分用户会一直访问旧 IP。
- **DNS 劫持**：运营商返回错误 IP。App 端常用 **HTTPDNS**，直接用 HTTP 问云厂商要 IP，绕过本地 DNS。

**CDN**：静态域名 CNAME 到 CDN，CDN 的调度 DNS（GSLB）根据用户 IP 返回**最近且负载低**的边缘节点。边缘节点有缓存就直接返回，没有就**回源**到你的服务器拿，再按 Cache-Control 缓存。前端发版时，带 hash 的文件不用刷新，`index.html` 设置 no-cache 或发版后主动刷新 CDN。

**四层 vs 七层负载均衡**

|  | 四层（LVS、云 NLB） | 七层（Nginx、云 ALB、网关） |
| --- | --- | --- |
| 看什么 | 只看 IP + 端口，转发 TCP 包 | 看 URL、Header、Cookie |
| 能力 | 性能极高，功能少 | 按路径路由、HTTPS 卸载、限流、灰度 |

大厂常见链路：**DNS → LVS（四层）→ Nginx 集群（七层）→ 应用实例**。

**负载均衡算法**

- **轮询**：依次分配，最简单。
- **平滑加权轮询**（Nginx 默认）：每轮每个节点 `current += weight`，选 current 最大的，被选中的再减去总权重。权重 5:1:1 时得到 AABACAA，而不是 AAAAABC，避免把请求一股脑压到一台机器。
- **最少连接**：适合请求耗时差别大的场景，比如大模型长连接。
- **IP Hash / 一致性哈希**：同一个用户或同一个 key 固定落到同一台，用于会话保持、本地缓存命中。

**一致性哈希**：把节点和 key 都哈希到一个 0～2^32 的环上，key 顺时针找到的第一个节点就是它的归属。加一台机器只影响它逆时针方向的一小段，约 1/N 的 key 迁移（N 是加机器**之后**的总台数：3 台加到 4 台，新机器平均接管 1/4，今天代码 1 万个 key 迁了 2504 个）；普通取模 `hash % N` 从 3 台变 4 台，约 3/4 的 key 都要换位置，缓存会瞬间大面积失效。节点少时分布不均，用**虚拟节点**（每台机器放 100～200 个点）解决。注意：**Redis Cluster 用的是 16384 个哈希槽**，不是一致性哈希：每个 key 的槽号是 `CRC16(key) % 16384`（CRC16 也是一种校验和算法），每个节点负责一段槽，扩容时按槽整体迁移。

```
upstream java_backend {
    server 10.0.0.1:8080 weight=5;
    server 10.0.0.2:8080 weight=1;
    # hash $arg_userId consistent;   # 改成一致性哈希
    keepalive 32;                     # 和上游保持长连接，避免 TIME_WAIT 堆积
}
```

**面试这样答：**DNS 先查浏览器和系统缓存，再递归问本地 DNS，本地 DNS 从根、顶级域到权威服务器迭代查询，结果按 TTL 缓存。静态资源通过 CNAME 接入 CDN，由调度 DNS 返回离用户最近的节点，未命中再回源。动态请求经过四层 LVS 和七层 Nginx 分发，常用平滑加权轮询、最少连接和一致性哈希。一致性哈希把节点和 key 放到环上，增减节点只迁移约 1/N 的数据，并用虚拟节点解决倾斜。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `LoadBalance.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 81        # 打开这一天
node study-days/day.js 81 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java LoadBalance.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.CRC32;
```

#### 第 2 段 · 原文件第 5～9 行

```java
// 三种负载均衡算法：轮询、平滑加权轮询（Nginx 的做法）、带虚拟节点的一致性哈希
public class LoadBalance {
    // 1. 轮询：下标 % 节点数
    static int rr = 0;
    static String roundRobin(List<String> nodes) { return nodes.get(rr++ % nodes.size()); }
```

#### 第 3 段 · 原文件第 11～23 行

```java
    // 2. 平滑加权轮询：每轮 current += weight，选最大的，被选中的再减去总权重
    static String[] names = {"A", "B", "C"};
    static int[] weight = {5, 1, 1}, current = new int[3];
    static String smoothWeighted() {
        int total = 0, best = 0;
        for (int i = 0; i < names.length; i++) {
            current[i] += weight[i];
            total += weight[i];
            if (current[i] > current[best]) best = i;
        }
        current[best] -= total;
        return names[best];
    }
```

#### 第 4 段 · 原文件第 25～39 行

```java
    // 3. 一致性哈希：节点和 key 都映射到 0～2^32 的环上，key 顺时针找第一个节点
    static long hash(String s) {
        CRC32 crc = new CRC32(); // 用 CRC32 保证每次运行结果一样（不用 hashCode）
        crc.update(s.getBytes(StandardCharsets.UTF_8));
        return crc.getValue();
    }
    static TreeMap<Long, String> ring(List<String> nodes, int vnodes) {
        TreeMap<Long, String> r = new TreeMap<>();
        for (String n : nodes) for (int i = 0; i < vnodes; i++) r.put(hash(n + "#" + i), n);
        return r;
    }
    static String locate(TreeMap<Long, String> r, String key) {
        Map.Entry<Long, String> e = r.ceilingEntry(hash(key));
        return (e != null ? e : r.firstEntry()).getValue(); // 走到环尾就绕回开头
    }
```

#### 第 5 段 · 原文件第 41～45 行

```java
    public static void main(String[] args) {
        List<String> nodes = List.of("A", "B", "C");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 6; i++) sb.append(roundRobin(nodes));
        System.out.println("轮询     " + sb);
```

#### 第 6 段 · 原文件第 47～49 行

```java
        sb.setLength(0);
        for (int i = 0; i < 7; i++) sb.append(smoothWeighted());
        System.out.println("平滑加权 " + sb + "（权重 5:1:1，A 不会连着 5 次）");
```

#### 第 7 段 · 原文件第 51～64 行

```java
        // 一致性哈希：10000 个 key，先 3 个节点，再加 1 个节点
        List<String> keys = new ArrayList<>();
        for (int i = 0; i < 10000; i++) keys.add("user:" + i);
        TreeMap<Long, String> r3 = ring(nodes, 150);
        TreeMap<Long, String> r4 = ring(List.of("A", "B", "C", "D"), 150);
        Map<String, Integer> dist = new TreeMap<>();
        int moved = 0, movedToD = 0;
        for (String k : keys) {
            String before = locate(r3, k), after = locate(r4, k);
            dist.merge(after, 1, Integer::sum);
            if (!before.equals(after)) { moved++; if (after.equals("D")) movedToD++; }
        }
        System.out.println("加节点后分布 " + dist);
        System.out.println("迁移 key " + moved + " 个，其中迁到 D 的 " + movedToD + " 个");
```

#### 第 8 段 · 原文件第 66～71 行

```java
        // 对比：普通取模 hash % N，节点数从 3 变 4
        int modMoved = 0;
        for (String k : keys) if (hash(k) % 3 != hash(k) % 4) modMoved++;
        System.out.println("取模迁移 key " + modMoved + " 个");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
轮询     ABCABC
平滑加权 AABACAA（权重 5:1:1，A 不会连着 5 次）
加节点后分布 {A=2769, B=2663, C=2064, D=2504}
迁移 key 2504 个，其中迁到 D 的 2504 个
取模迁移 key 7489 个
```

## 自测题（先作答，再点开答案）

### 1. 先作答

平滑加权轮询，A:B:C 权重 5:1:1，前 7 次的选择顺序是？

- A. AAAAABC
- B. AABACAA
- C. ABCAAAA

<details><summary>答案与解析</summary>

**正确答案：B**。每轮 current 加上权重选最大，被选中的减去总权重 7，A 的请求被均匀打散。

</details>

### 2. 先作答

一致性哈希（带虚拟节点、数据均匀）从 3 台机器加到 4 台，大约多少比例的 key 需要迁移？

- A. 约 1/4
- B. 约 3/4
- C. 全部

<details><summary>答案与解析</summary>

**正确答案：A**。加完共 4 台，新机器平均接管环上 1/4 的区间，只有落在这些区间的 key 迁移，今天代码 1 万个 key 迁了 2504 个。取模方式才是约 3/4。

</details>

### 3. 先作答

Redis Cluster 的数据分片用的是一致性哈希吗？

- A. 是
- B. 不是，用的是 CRC16(key) % 16384 的哈希槽
- C. 是随机分配

<details><summary>答案与解析</summary>

**正确答案：B**。槽位分配给节点，扩容时迁移槽位，这是面试常见陷阱。

</details>

### 4. 先作答

DNS 记录已经改成新 IP，但一部分用户半天还在访问旧 IP，最可能的原因？

- A. DNS 改错了
- B. 旧记录还在各级缓存里，没到 TTL
- C. CDN 坏了

<details><summary>答案与解析</summary>

**正确答案：B**。迁移前先把 TTL 调小，等旧 TTL 过期后再切换。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. DNS 递归查询和迭代查询的区别？</summary>

递归：客户端问本地 DNS，本地 DNS 负责给出最终结果；迭代：本地 DNS 依次问根、顶级域、权威服务器，每一级只告诉它下一步去问谁。

</details>

<details><summary>2. 四层和七层负载均衡的区别？</summary>

四层只看 IP 和端口转发 TCP，性能高；七层能解析 HTTP，按 URL / Header 路由，做 HTTPS 卸载和灰度。

</details>

<details><summary>3. 一致性哈希解决什么问题？虚拟节点干什么？</summary>

解决增减节点时大量 key 迁移的问题，只迁移约 1/N；虚拟节点让每台机器在环上分布更均匀，避免倾斜。

</details>

## 动手任务

在 `LoadBalance.java` 基础上加一个"**最少连接**"策略：每个节点记录当前连接数，请求进来选连接数最少的（相同时选下标小的），请求结束时连接数减 1。模拟 6 个请求，其中第 1、2 个请求一直不结束，打印每次选中的节点。再用 `dig +trace www.baidu.com` 看一次真实的迭代查询，把输出贴进 `java-365/day151/dns.md`。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚写完轮询、平滑加权轮询和一致性哈希。请出一道系统设计小题：一个有 8 台机器的缓存集群要扩容到 10 台，问我怎么设计路由让缓存命中率不雪崩。只通过提问引导我（例如"取模会怎样？""虚拟节点设多少？"），不要直接给方案，最后点评我的答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 81 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day080](../Day080/README.md) ｜ [总目录](../INDEX.md) ｜ [Day082 →](../Day082/README.md)
