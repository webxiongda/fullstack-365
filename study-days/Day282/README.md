# Day 282 · 短链系统

> 第 41 周 · 系统设计（上） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-09-28（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能完整设计一个短链系统，讲清发号器 + Base62、301 和 302 的选择、缓存与布隆过滤器

**为什么值得学**：短链是系统设计的"入门必考题"，它把 ID 生成、读多写少的缓存设计、分库分表一次全考到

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
- `node study-days/day.js 282`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 282 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 282 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 282 天：短链系统」，阶段目标：能完整设计一个短链系统，讲清发号器 + Base62、301 和 302 的选择、缓存与布隆过滤器。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 短链的 ID 怎么生成？
2. 301 和 302 怎么选？
3. 跳转链路怎么扛高读？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 布隆过滤器 | 多个哈希把 key 标到位数组；查时有一位是 0 就肯定没存过，全 1 只是可能存在 |
| 雪花算法 | 64 位 ID = 时间戳 + 机器号 + 序号，各机器本地生成、大致递增 |
| MD5 | 把任意文本算成 32 位十六进制摘要，同样输入同样输出，可用来查重 |
| 号段双 buffer | 内存备两段号：当前段快用完就异步领下一段，切换时不卡 |

**结论**：短链 = **发号器生成唯一 ID + Base62 编码**成 7 位短码；跳转是读多写少的典型场景，靠 **Redis 缓存 + 布隆过滤器**扛住；用 **302** 才能统计点击。

**① 需求澄清**：功能：长链转短链、访问短链跳转、可选的自定义短码和过期时间、点击统计。非功能：跳转延迟低（P99 几十毫秒）、高可用、短码不能被轻易遍历。

**② 容量估算**（沿用第 281 天的数字）：写 QPS 平均 115、峰值约 345；读 QPS 平均 1.16 万、峰值约 3.5 万；5 年 182.5 亿条、约 8.3 TB。62^6 ≈ 568 亿，6 位够用，留余量选 7 位（62^7 ≈ 3.5 万亿）。

**③ 核心架构**：生成服务（校验 URL → 去重 → 发号 → 编码 → 落库）；跳转服务（无状态，前面放 Redis）；统计服务（跳转时发 MQ 消息，异步累计，不拖慢跳转）。

**④ 数据模型**：

```
short_url(
  id          BIGINT PRIMARY KEY,      -- 发号器生成
  code        VARCHAR(8) UNIQUE,       -- Base62 短码，也是分片键
  long_url    VARCHAR(2048),
  url_md5     CHAR(32) UNIQUE,         -- 长链去重
  expire_at   DATETIME, created_at DATETIME)
```

**ID 生成方案对比**：

| 方案 | 优点 | 问题 |
| --- | --- | --- |
| 长链哈希取前几位 | 无需发号器 | 会冲突，冲突要加盐重试；查重要多查一次库 |
| 数据库自增 + Base62 | 简单、不冲突 | 单库是瓶颈；短码连续可被遍历 |
| **号段模式** + Base62 | 每次从库里领 1000 个号，本地发完再领，库压力降 1000 倍 | 服务重启会浪费一段号（可接受） |
| 雪花算法 | 完全本地生成 | 64 位 ID 编码后 11 位，太长 |

示例代码用号段模式：发了 2502 个号只访问数据库 3 次。连续短码可被遍历的问题，可以先对 ID 做一次可逆的混淆（比如乘一个大质数再取模，或打乱字母表顺序）再编码。

**⑤ 关键流程**：

- **生成**：校验 URL 合法、是否在黑名单 → 按 url_md5 查重，已存在直接返回 → 发号 → Base62 → 写库 → 写缓存。
- **跳转**：查 Redis → 命中直接 302；未命中先查**布隆过滤器**，说"肯定不存在"就直接 404，防止恶意请求随机短码打穿到数据库 → 查库 → 回填缓存 → 302。
- **301 还是 302**：301 永久重定向，浏览器会缓存，下次不再请求你，省流量但**统计不到点击**；302 临时重定向，每次都经过你的服务，能统计、能随时改目标或下线。要统计就选 302。

**⑥ 扩展与瓶颈**：热门短链（比如春晚活动链接）用本地缓存再挡一层；数据按 code 哈希分库分表，跳转只靠 code 就能定位分片；生成接口要按用户限流，防止被刷号；跳转接口没有登录态，按 IP 限流，挡住脚本随机扫短码；钓鱼链接要接入安全检测。

**和前端的对比**：Base62 和 JS 的 `(255).toString(36)` 是同一个原理，只是字母表多了大写字母。

**⑦ 面试追问**：同一个长链多次提交返回同一个短码吗？（看业务，想省号就用 url_md5 唯一索引去重；需要按用户分别统计就每次生成新的。）发号器挂了怎么办？（号段双 buffer：用到 10% 时异步预取下一段，数据库短暂不可用也能撑一会。）

**面试这样答：**"短链核心是把一个唯一 ID 用 Base62 编码成 7 位短码。按日活 1 亿估算，写 QPS 只有几百，读峰值几万，5 年 8 TB。所以 ID 我用号段模式发号，每次从数据库领 1000 个号，库压力很小；跳转走 Redis 缓存，未命中先过布隆过滤器挡住不存在的短码，再查库回填。重定向用 302，这样每次访问都经过服务端，能异步发 MQ 做点击统计。数据按短码哈希分库分表，热门链接再加一层本地缓存。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ShortUrl.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 282        # 打开这一天
node study-days/day.js 282 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ShortUrl.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
```

#### 第 2 段 · 原文件第 4～6 行

```java
// 短链核心：号段发号器生成唯一 ID → Base62 编码成短码；同一长链重复提交返回同一短码
public class ShortUrl {
    static final String ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
```

#### 第 3 段 · 原文件第 8～12 行

```java
    // 模拟数据库里的号段表：UPDATE id_segment SET max_id = max_id + step，每次领一段
    static final AtomicLong DB_MAX_ID = new AtomicLong(56_800_235_584L); // 从 62^6 起步，保证短码至少 7 位
    static final int STEP = 1000;
    static long cur = 0, max = -1;
    static int dbCalls = 0;
```

#### 第 4 段 · 原文件第 14～20 行

```java
    static synchronized long nextId() {
        if (cur > max) {                       // 本地号段用完，才访问一次数据库
            long end = DB_MAX_ID.addAndGet(STEP);
            cur = end - STEP; max = end - 1; dbCalls++;
        }
        return cur++;
    }
```

#### 第 5 段 · 原文件第 22～26 行

```java
    static String encode(long id) {            // 十进制 → 62 进制，和 Number.toString(36) 同理
        StringBuilder sb = new StringBuilder();
        do { sb.append(ALPHABET.charAt((int) (id % 62))); id /= 62; } while (id > 0);
        return sb.reverse().toString();
    }
```

#### 第 6 段 · 原文件第 28～32 行

```java
    static long decode(String code) {
        long id = 0;
        for (char c : code.toCharArray()) id = id * 62 + ALPHABET.indexOf(c);
        return id;
    }
```

#### 第 7 段 · 原文件第 34～35 行

```java
    static final Map<String, String> codeToUrl = new HashMap<>(); // 生产上是 MySQL 表 + Redis 缓存
    static final Map<String, String> urlToCode = new HashMap<>(); // 长链去重：对长链 MD5 建唯一索引
```

#### 第 8 段 · 原文件第 37～43 行

```java
    static String shorten(String url) {
        String exist = urlToCode.get(url);
        if (exist != null) return exist;      // 重复提交返回同一个短码，避免浪费号
        String code = encode(nextId());
        codeToUrl.put(code, url); urlToCode.put(url, code);
        return code;
    }
```

#### 第 9 段 · 原文件第 45～58 行

```java
    public static void main(String[] args) {
        System.out.println("62^6 = " + (long) Math.pow(62, 6) + "，62^7 = " + (long) Math.pow(62, 7));
        System.out.println("encode(0)=" + encode(0) + "，encode(61)=" + encode(61) + "，encode(62)=" + encode(62));
        String a = shorten("https://example.com/article/2026/system-design?from=wechat");
        String b = shorten("https://example.com/item/9527");
        String c = shorten("https://example.com/article/2026/system-design?from=wechat");
        System.out.println("短码 a=" + a + "，b=" + b + "，c=" + c + "，a 和 c 相同：" + a.equals(c));
        System.out.println("decode(" + b + ") = " + decode(b));
        System.out.println("访问 /" + b + " → 302 " + codeToUrl.get(b));
        System.out.println("访问 /zzzzzzz → " + codeToUrl.getOrDefault("zzzzzzz", "404（布隆过滤器先挡掉不存在的码）"));
        for (int i = 0; i < 2500; i++) nextId();   // 再发 2500 个号
        System.out.println("共发号 " + (2500 + 2) + " 个，只访问数据库 " + dbCalls + " 次");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
62^6 = 56800235584，62^7 = 3521614606208
encode(0)=0，encode(61)=Z，encode(62)=10
短码 a=1000000，b=1000001，c=1000000，a 和 c 相同：true
decode(1000001) = 56800235585
访问 /1000001 → 302 https://example.com/item/9527
访问 /zzzzzzz → 404（布隆过滤器先挡掉不存在的码）
共发号 2502 个，只访问数据库 3 次
```

## 自测题（先作答，再点开答案）

### 1. 先作答

运营要求能统计每个短链的点击量，重定向状态码选？

- A. 404
- B. 301
- C. 302
- D. 200 + 前端 location.href

<details><summary>答案与解析</summary>

**正确答案：C**。301 会被浏览器缓存，后续访问不经过服务端，统计不到。

</details>

### 2. 先作答

62^7 大约是多少？

- A. 约 3.5 万亿
- B. 约 62 万亿
- C. 约 3.5 亿
- D. 约 568 亿

<details><summary>答案与解析</summary>

**正确答案：A**。62^6 ≈ 568 亿，62^7 ≈ 3.5 万亿。示例代码第一行打印了精确值。

</details>

### 3. 先作答

有人用脚本随机生成短码疯狂访问，大部分都不存在，数据库被打满。最合适的防护？

- A. 布隆过滤器判断"肯定不存在"直接返回 404，并对 IP 限流
- B. 改用 301
- C. 把短码改成 12 位
- D. 把所有短码都放进 Redis

<details><summary>答案与解析</summary>

**正确答案：A**。这是缓存穿透。布隆过滤器说不存在就一定不存在，可以挡掉绝大多数无效请求。

</details>

### 4. 先作答

号段模式下 STEP = 1000，发 2502 个号要访问几次数据库？

- A. 1 次
- B. 3 次
- C. 2502 次
- D. 25 次

<details><summary>答案与解析</summary>

**正确答案：B**。每段 1000 个号，2502 个号需要 3 段。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 短链的 ID 怎么生成？</summary>

号段模式发号（每次从数据库领一段，本地递增），再 Base62 编码成 7 位；可先做可逆混淆防止被遍历。

</details>

<details><summary>2. 301 和 302 怎么选？</summary>

301 永久重定向会被浏览器缓存，统计不到；302 每次经过服务端，能统计、能改目标。要统计选 302。

</details>

<details><summary>3. 跳转链路怎么扛高读？</summary>

Redis 缓存热点短码，未命中先查布隆过滤器挡掉不存在的码，再查库回填；热门链接再加本地缓存。

</details>

## 动手任务

在 `ShortUrl.java` 基础上加两个功能：① 给 `shorten` 增加过期时间参数，跳转时过期返回 "410 已失效" ② 在 encode 之前加一个可逆混淆（例如 `id * 一个大奇数 % 62^7`，并写出 decode 时的逆运算或改用打乱的字母表），让连续 ID 生成的短码看起来不连续。运行并贴出输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学完短链系统设计。请你扮演面试官，从"日活 1 亿的短链系统怎么设计"开始，每次只问一个问题，重点追问 ID 生成方案、缓存穿透、301/302 和分库分表的分片键。我答完你先指出漏洞再追问下一层，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 282 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day281](../Day281/README.md) ｜ [总目录](../INDEX.md) ｜ [Day283 →](../Day283/README.md)
