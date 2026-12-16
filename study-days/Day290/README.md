# Day 290 · 开放平台与 API 网关

> 第 42 周 · 系统设计（下） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-06（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个开放平台和 API 网关，讲清 AppKey / Secret 签名、时间戳 + nonce 防重放、限流计量和 Webhook 回调

**为什么值得学**：把知识库问答开放给第三方调用，就是一个开放平台；"签名为什么要带时间戳和 nonce"是安全类高频追问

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
- `node study-days/day.js 290`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 290 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 290 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 290 天：开放平台与 API 网关」，阶段目标：能设计一个开放平台和 API 网关，讲清 AppKey / Secret 签名、时间戳 + nonce 防重放、限流计量和 Webhook 回调。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 开放平台 API 签名怎么做？
2. API 网关负责哪些事？
3. Webhook 回调怎么保证可靠？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 令牌桶 | 桶里按固定速度放令牌，请求拿到令牌才放行，允许短时突发 |
| KMS | 云上的密钥管理服务：Secret 加密保存，业务要用时再解密 |
| 熔断 | 下游连续出错就暂停调用一段时间、直接快速失败，像电路保险丝 |
| WebFlux | Spring 的非阻塞 Web 框架，少量线程扛大量连接，像 Node 事件循环 |
| ClickHouse | 列式分析数据库，擅长对海量日志做统计聚合 |
| OpenResty / APISIX | 基于 Nginx + Lua 的高性能网关，可以写插件做鉴权、限流 |

**结论**：开放平台的入口是 **API 网关**，它把所有接口都要做的事集中处理：**验签、防重放、限流、计量、路由**。签名用 **HMAC-SHA256**（Secret 不在网络上传输），**时间戳**限定有效期，**nonce** 保证同一个请求只能用一次。

**① 需求澄清**：功能：开发者注册应用拿到 AppKey / Secret；调用问答、文档上传等 API；按应用限流和计费；异步结果通过 Webhook 回调；文档和沙箱环境。非功能：网关额外延迟在几毫秒内；网关不能成为单点。

**② 容量估算**：接入 1000 个应用，峰值 5000 QPS。每个请求网关做一次 HMAC（微秒级）、一次 Redis nonce 写入、一次限流判断，单台网关几千～上万 QPS，部署 3～4 台并留余量。调用日志每天约 1 亿条（每条 300 字节 ≈ 30 GB），写入 ClickHouse 这类分析库做计量和报表。

**③ 核心架构**：调用方 → 负载均衡 → **API 网关集群**（过滤器链）→ 后端服务；管理后台写配置（路由、应用、限流规则），配置中心推送到网关，热更新不重启。网关选型：Spring Cloud Gateway（基于 WebFlux 非阻塞）、Nginx / OpenResty、APISIX。

**④ 数据模型**：

```
app(app_key, secret_cipher, tenant_id, status, qps_limit, scopes, callback_url)
api_route(id, path, method, upstream, timeout_ms, need_scope)
call_log(app_key, api, status, latency_ms, tokens, ts)   -- 异步写入，用于计量计费
```

Secret 加密存储（KMS），支持一个应用同时有新旧两个 Secret，方便开发者平滑轮换。

**⑤ 关键流程**（网关过滤器链，按顺序）：

| 过滤器 | 做什么 | 失败返回 |
| --- | --- | --- |
| AppKey 校验 | 应用存在且未禁用（本地缓存应用信息） | 401 |
| 时间戳 | 和服务器时间相差不超过 5 分钟 | 401 已过期 |
| 验签 | 参数按 key 排序拼成字符串，用 Secret 做 HMAC，**常量时间比较** | 401 签名错误 |
| 防重放 | Redis `SET nonce NX EX 300`，已存在就拒绝 | 401 重放 |
| 权限 | 应用的 scopes 包含这个接口 | 403 |
| 限流 | 每个应用一个令牌桶（Redis + Lua 做集群限流） | 429 |
| 路由 + 熔断 | 转发到后端，超时和熔断保护后端 | 502 / 503 |
| 计量日志 | 异步记录调用结果和用量 | - |

示例代码演示了五种情况：正常通过、原样重放被拒、篡改金额签名不对、10 分钟前的请求过期、伪造 AppKey。**为什么时间戳和 nonce 都要**：只有 nonce，服务端要永久保存所有 nonce；只有时间戳，5 分钟内可以无限重放。两者配合，nonce 只需保存 5 分钟。

**签名和 OAuth2 的区别**：签名证明"是哪个应用在调"，适合服务器对服务器；OAuth2 是用户授权第三方应用"代表我"访问我的数据，比如"用飞书账号登录"。开放平台两者常常同时存在。

**Webhook 回调**：平台回调开发者时同样要签名（让对方能验证是平台发的）；对方没返回 2xx 就按指数退避重试（1 分钟、5 分钟、30 分钟……），并带上事件 id，要求对方**幂等处理**。

**⑥ 扩展与瓶颈**：网关无状态、横向扩展，配置走推送 + 本地缓存，配置中心挂了网关仍按最后一份配置运行；Redis 挂了时限流降级为单机令牌桶，nonce 校验按策略选择放行或拒绝；大客户单独的限流和路由实现隔离。

**和前端的对比**：网关的过滤器链就像 Koa / Express 的中间件洋葱模型，每层做一件事，不通过就提前返回。BFF 是为某个前端聚合接口，网关是所有流量的统一入口，两者不冲突。

**⑦ 面试追问**：HTTPS 已经加密了，为什么还要签名？（HTTPS 防的是传输中被窃听和篡改；签名证明调用方身份并防重放，HTTPS 不负责身份。）签名比较为什么要常量时间？（普通字符串比较遇到第一个不同字符就返回，耗时差异可能被用来逐位猜签名。）

**面试这样答：**"开放平台我用 API 网关做统一入口，过滤器链依次做 AppKey 校验、时间戳校验、验签、nonce 防重放、权限、限流、路由熔断和异步计量。签名是把参数按 key 排序拼接后用 Secret 做 HMAC-SHA256，Secret 不在网络上传输，服务端用常量时间比较。时间戳限定 5 分钟有效，nonce 用 Redis SET NX 保存 5 分钟，两者配合防重放。限流每个应用一个令牌桶，用 Redis Lua 做集群限流。回调开发者时也签名，失败指数退避重试，要求对方按事件 id 幂等。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ApiSign.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 290        # 打开这一天
node study-days/day.js 290 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ApiSign.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```java
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
```

#### 第 2 段 · 原文件第 7～11 行

```java
// 开放平台 API 签名：参数按 key 排序拼接 → HMAC-SHA256；网关校验 AppKey、时间窗口、nonce 防重放、签名
public class ApiSign {
    static final Map<String, String> SECRETS = Map.of("app_1001", "demo-secret-only-for-test"); // 生产存 KMS，不进代码
    static final Set<String> usedNonce = new HashSet<>();      // 生产上是 Redis SET nonce NX EX 300
    static final long WINDOW = 300;                            // 时间戳允许误差 5 分钟
```

#### 第 3 段 · 原文件第 13～19 行

```java
    static String sign(TreeMap<String, String> params, String secret) throws Exception {
        StringJoiner sj = new StringJoiner("&");
        params.forEach((k, v) -> { if (!k.equals("sign")) sj.add(k + "=" + v); }); // TreeMap 已按 key 排序
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(sj.toString().getBytes(StandardCharsets.UTF_8)));
    }
```

#### 第 4 段 · 原文件第 21～31 行

```java
    static String verify(TreeMap<String, String> p, long now) throws Exception {
        String secret = SECRETS.get(p.get("app_key"));
        if (secret == null) return "401 AppKey 不存在";
        long ts = Long.parseLong(p.get("timestamp"));
        if (Math.abs(now - ts) > WINDOW) return "401 请求已过期";
        String expect = sign(p, secret);
        // 用常量时间比较，防止按"第几个字符开始不同"的耗时差猜出签名
        if (!MessageDigest.isEqual(expect.getBytes(), p.get("sign").getBytes())) return "401 签名错误";
        if (!usedNonce.add(p.get("nonce"))) return "401 重放请求";   // 验签通过后再占用 nonce
        return "200 OK";
    }
```

#### 第 5 段 · 原文件第 33～40 行

```java
    public static void main(String[] args) throws Exception {
        long now = 1_767_225_600L;                               // 固定"当前时间"，保证输出确定
        TreeMap<String, String> req = new TreeMap<>(Map.of(
                "app_key", "app_1001", "timestamp", String.valueOf(now - 10),
                "nonce", "n-8f3a", "order_id", "A20260001", "amount", "9900"));
        req.put("sign", sign(req, SECRETS.get("app_1001")));
        System.out.println("待签名串：amount=9900&app_key=app_1001&nonce=n-8f3a&order_id=A20260001&timestamp=" + (now - 10));
        System.out.println("签名前 16 位：" + req.get("sign").substring(0, 16));
```

#### 第 6 段 · 原文件第 42～43 行

```java
        System.out.println("① 正常请求：" + verify(new TreeMap<>(req), now));
        System.out.println("② 原样重放：" + verify(new TreeMap<>(req), now));
```

#### 第 7 段 · 原文件第 45～47 行

```java
        TreeMap<String, String> tampered = new TreeMap<>(req);
        tampered.put("amount", "1"); tampered.put("nonce", "n-9b2c"); // 中间人把金额改成 1 分
        System.out.println("③ 篡改金额：" + verify(tampered, now));
```

#### 第 8 段 · 原文件第 49～52 行

```java
        TreeMap<String, String> old = new TreeMap<>(req);
        old.put("timestamp", String.valueOf(now - 600)); old.put("nonce", "n-0001");
        old.put("sign", sign(old, SECRETS.get("app_1001")));
        System.out.println("④ 10 分钟前的请求：" + verify(old, now));
```

#### 第 9 段 · 原文件第 54～58 行

```java
        TreeMap<String, String> fake = new TreeMap<>(req);
        fake.put("app_key", "app_9999");
        System.out.println("⑤ 伪造 AppKey：" + verify(fake, now));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
待签名串：amount=9900&app_key=app_1001&nonce=n-8f3a&order_id=A20260001&timestamp=1767225590
签名前 16 位：641d93edfd58cf18
① 正常请求：200 OK
② 原样重放：401 重放请求
③ 篡改金额：401 签名错误
④ 10 分钟前的请求：401 请求已过期
⑤ 伪造 AppKey：401 AppKey 不存在
```

## 自测题（先作答，再点开答案）

### 1. 先作答

签名请求里只有 nonce、没有时间戳，会有什么问题？

- A. 没有任何问题
- B. 签名无法计算
- C. 服务端要永久保存所有 nonce，存储无限增长
- D. 无法防篡改

<details><summary>答案与解析</summary>

**正确答案：C**。有了时间戳，超过有效期的请求直接拒绝，nonce 只需保存一个窗口期。

</details>

### 2. 先作答

示例代码中，中间人把 amount 从 9900 改成 1，网关返回什么？

- A. 401 重放请求
- B. 429
- C. 200 OK
- D. 401 签名错误

<details><summary>答案与解析</summary>

**正确答案：D**。参数变了，服务端重算的签名和请求里带的不一致。

</details>

### 3. 先作答

已经用了 HTTPS，开放平台 API 还需要签名吗？

- A. 需要：HTTPS 保护传输，签名证明调用方身份并防重放
- B. 只有 HTTP 才需要
- C. 签名能代替 HTTPS
- D. 不需要，HTTPS 已经够了

<details><summary>答案与解析</summary>

**正确答案：A**。两者解决的问题不同，通常同时使用。

</details>

### 4. 先作答

平台给开发者发 Webhook 回调，对方返回 500，平台应该？

- A. 放弃，记录失败
- B. 按指数退避重试，带事件 id 让对方幂等处理
- C. 每秒重试一次直到成功
- D. 改成同步调用

<details><summary>答案与解析</summary>

**正确答案：B**。重试一定会带来重复，所以接收方要按事件 id 去重。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 开放平台 API 签名怎么做？</summary>

参数按 key 排序拼接，用 Secret 做 HMAC-SHA256；带时间戳（5 分钟有效）和 nonce（Redis SET NX 防重放），服务端常量时间比较。

</details>

<details><summary>2. API 网关负责哪些事？</summary>

鉴权验签、防重放、权限、限流、路由、熔断、计量日志、灰度；配置热更新，网关无状态横向扩展。

</details>

<details><summary>3. Webhook 回调怎么保证可靠？</summary>

回调带签名，失败按指数退避重试，带唯一事件 id，接收方幂等处理。

</details>

## 动手任务

在 `ApiSign.java` 里加一个按应用的令牌桶限流：每个 AppKey 容量 3、每秒补充 1 个（用传入的 now 计算，不读系统时间）。在同一秒连续发 5 个合法请求（nonce 各不相同），打印前 3 个 200、后 2 个 429；再把 now 加 2 秒，验证又能通过 2 个。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备开放平台和 API 网关的设计题。请你扮演面试官，题目是"把公司的 AI 问答能力开放给第三方开发者"。依次追问：签名算法细节、为什么要时间戳和 nonce、Secret 怎么存和轮换、按应用限流怎么做、网关挂了怎么办、Webhook 可靠性。每次一个问题，答完先点评再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 290 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day289](../Day289/README.md) ｜ [总目录](../INDEX.md) ｜ [Day291 →](../Day291/README.md)
