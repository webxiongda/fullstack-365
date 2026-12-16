# Day 057 · Session、Token 与 JWT

> 第 9 周 · 鉴权、安全与 Redis ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-15（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：分清 Session 和 Token 两种登录态方案，能手写 JWT 的签发和校验

**为什么值得学**：登录鉴权是每个系统的地基；"Session 和 JWT 的区别""JWT 怎么做退出登录"是全栈面试高频题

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
- `node study-days/day.js 57`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 57 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 57 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 57 天：Session、Token 与 JWT」，阶段目标：分清 Session 和 Token 两种登录态方案，能手写 JWT 的签发和校验。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Session 和 JWT 的区别？
2. JWT 由哪三部分组成？
3. JWT 怎么实现退出登录？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Redis | 内存键值数据库，速度快，常用来存 Session、缓存、黑名单 |
| HMAC | 带密钥的哈希签名：同样内容 + 同一密钥才算得出同样签名 |
| Base64URL | 把字节转成可见字符的编码，任何人都能解码，不是加密 |
| CSRF | 跨站请求伪造：钓鱼网站借你浏览器自动带的 Cookie 发请求 |
| XSS | 用户输入被当成脚本执行，可以偷 Token |
| 密钥轮换 | 定期换新密钥，旧密钥过渡一段时间后作废 |
| refresh token | 有效期长、只用来换新 access token 的令牌 |

**结论**：登录态要么存在**服务端**（Session，浏览器只拿一个 sessionId），要么存在**客户端**（Token，服务端只负责验签）。JWT 是一种自带签名的 Token：内容谁都能看，但没有密钥就**改不了**。

|  | Session + Cookie | JWT |
| --- | --- | --- |
| 状态存哪 | 服务端（内存 / Redis） | Token 自己携带 |
| 多台服务器 | 要共享 Session（一般放 Redis） | 任何一台有密钥就能验 |
| 主动踢人下线 | 删掉 Session 即可 | 难，Token 在过期前一直有效 |
| 跨域 / App | Cookie 受同源策略限制 | 放 Authorization 头，App、小程序都方便 |
| 主要风险 | CSRF | 泄露后无法撤销、XSS 偷 Token |

**JWT 长什么样**：三段 Base64URL 用点连接，`header.payload.signature`。

- **header**：`{"alg":"HS256","typ":"JWT"}`，说明签名算法。
- **payload**：业务声明，常用 `sub`（用户 id）、`exp`（过期时间，单位秒）、`iat`（签发时间）。**只是编码不是加密**，前端 `atob` 就能看到，不能放密码、手机号。
- **signature**：`HMAC-SHA256(header + "." + payload, 密钥)`。改了 payload 一个字，签名就对不上。

**校验顺序**：拆成三段 → 用自己的密钥重算签名并**常量时间比较** → 签名通过后才解析 payload → 检查 exp。还要固定只接受 HS256，拒绝 `alg: none`，这是历史上真实出现过的绕过漏洞。下面的代码第一步就检查 header 里的算法，⑤ 演示了 alg:none 的 Token 被拒。

**JWT 的硬伤和对策**：

- 无法主动失效 → access token 设短（15 分钟），配 refresh token；需要踢人时在 Redis 存黑名单或用户的 token 版本号（第 73 天会实现）。
- 密钥泄露等于所有人都能伪造 → 密钥放环境变量或密钥管理服务，至少 32 字节，定期轮换。

```
// 真实项目用库，不要自己写加密（参考，需要 jjwt 依赖）
String token = Jwts.builder().subject("1001")
        .expiration(new Date(System.currentTimeMillis() + 15 * 60_000))
        .signWith(Keys.hmacShaKeyFor(secretFromEnv)).compact();
Claims c = Jwts.parser().verifyWith(Keys.hmacShaKeyFor(secretFromEnv)).build()
        .parseSignedClaims(token).getPayload();
```

**面试这样答：**Session 把状态放在服务端，浏览器只存 sessionId，好处是能随时踢人，集群时要用 Redis 共享；JWT 把用户信息和过期时间放进 Token，用 HMAC 签名防篡改，服务端无状态、天然适合集群和 App。JWT 的 payload 只是 Base64 编码，不能放敏感信息；它的问题是无法主动失效，所以我用短期 access token 加 refresh token，再配合 Redis 里的 token 版本号实现退出登录。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `JwtDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 57        # 打开这一天
node study-days/day.js 57 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java JwtDemo.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```java
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
```

#### 第 2 段 · 原文件第 7～11 行

```java
public class JwtDemo {
    // 示例密钥：真实项目从环境变量读取，至少 32 字节，绝不写进代码
    static final byte[] SECRET = "demo-secret-only-for-learning-32b!".getBytes(StandardCharsets.UTF_8);
    static final Base64.Encoder ENC = Base64.getUrlEncoder().withoutPadding();  // JWT 用 Base64URL、去掉 =
    static final Base64.Decoder DEC = Base64.getUrlDecoder();
```

#### 第 3 段 · 原文件第 13 行

```java
    static String b64(String s) { return ENC.encodeToString(s.getBytes(StandardCharsets.UTF_8)); }
```

#### 第 4 段 · 原文件第 15～19 行

```java
    static String hmac(String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET, "HmacSHA256"));
        return ENC.encodeToString(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
    }
```

#### 第 5 段 · 原文件第 21～26 行

```java
    // 签发：header.payload.signature
    static String sign(String userId, long expSeconds) throws Exception {
        String header = b64("{\"alg\":\"HS256\",\"typ\":\"JWT\"}");
        String payload = b64("{\"sub\":\"" + userId + "\",\"exp\":" + expSeconds + "}");
        return header + "." + payload + "." + hmac(header + "." + payload);
    }
```

#### 第 6 段 · 原文件第 28～41 行

```java
    // 校验：先看算法，再验签名，最后验过期；now 由调用方传入，方便测试
    static String verify(String token, long now) throws Exception {
        String[] p = token.split("\\.", -1);                   // -1：保留末尾空段，alg:none 的 token 签名是空的
        if (p.length != 3) return "格式错误";
        String header = new String(DEC.decode(p[0]), StandardCharsets.UTF_8);
        if (!header.contains("\"alg\":\"HS256\"")) return "算法不被接受（只认 HS256）：" + header; // 拒绝 alg:none
        byte[] expect = hmac(p[0] + "." + p[1]).getBytes(StandardCharsets.UTF_8);
        // 常量时间比较，防止按耗时猜签名
        if (!MessageDigest.isEqual(expect, p[2].getBytes(StandardCharsets.UTF_8))) return "签名无效，可能被篡改";
        String json = new String(DEC.decode(p[1]), StandardCharsets.UTF_8);
        long exp = Long.parseLong(json.replaceAll(".*\"exp\":(\\d+).*", "$1"));
        if (now >= exp) return "已过期";
        return "通过 " + json;
    }
```

#### 第 7 段 · 原文件第 43～50 行

```java
    public static void main(String[] args) throws Exception {
        long now = 1_700_000_000L;                               // 固定"当前时间"，输出才稳定
        String token = sign("1001", now + 900);                  // 15 分钟有效
        String[] parts = token.split("\\.");
        System.out.println("header  = " + parts[0]);
        System.out.println("payload = " + parts[1]);
        System.out.println("payload 解码 = " + new String(DEC.decode(parts[1]), StandardCharsets.UTF_8));
        System.out.println("① 正常校验：" + verify(token, now));
```

#### 第 8 段 · 原文件第 52～61 行

```java
        // 攻击者把 sub 改成 1（管理员），但没有密钥，签不出新签名
        String forged = parts[0] + "." + b64("{\"sub\":\"1\",\"exp\":" + (now + 900) + "}") + "." + parts[2];
        System.out.println("② 篡改 payload：" + verify(forged, now));
        System.out.println("③ 16 分钟后：" + verify(token, now + 960));
        System.out.println("④ 乱传：" + verify("abc", now));
        // alg:none 攻击：把算法改成 none、签名留空，指望服务端跳过验签
        String none = b64("{\"alg\":\"none\",\"typ\":\"JWT\"}") + "." + b64("{\"sub\":\"1\",\"exp\":" + (now + 900) + "}") + ".";
        System.out.println("⑤ alg:none：" + verify(none, now));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
header  = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9
payload = eyJzdWIiOiIxMDAxIiwiZXhwIjoxNzAwMDAwOTAwfQ
payload 解码 = {"sub":"1001","exp":1700000900}
① 正常校验：通过 {"sub":"1001","exp":1700000900}
② 篡改 payload：签名无效，可能被篡改
③ 16 分钟后：已过期
④ 乱传：格式错误
⑤ alg:none：算法不被接受（只认 HS256）：{"alg":"none","typ":"JWT"}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

JWT 的 payload 能被前端直接看到吗？

- A. 不能，它是加密的
- B. 能，只是 Base64URL 编码

<details><summary>答案与解析</summary>

**正确答案：B**。签名只防篡改，不防查看，所以不能放敏感信息。

</details>

### 2. 先作答

攻击者把 payload 里的 sub 从 1001 改成 1，签名原样保留，服务端校验结果？

- A. 通过，sub 变成 1
- B. 签名不匹配，校验失败

<details><summary>答案与解析</summary>

**正确答案：B**。签名是对 header.payload 算的 HMAC，没有密钥签不出新签名。

</details>

### 3. 先作答

服务端没有做黑名单，也没有 token 版本号（第 73 天才加）。用户点"退出登录"，前端删掉了 localStorage 里的 JWT。被人提前复制走的那份 Token 还能用吗？

- A. 不能了
- B. 能，直到 exp 过期

<details><summary>答案与解析</summary>

**正确答案：B**。JWT 无状态，服务端不知道你退出了。需要黑名单或 token 版本号。

</details>

### 4. 先作答

校验签名时为什么用 MessageDigest.isEqual 而不是 String.equals？

- A. 更快
- B. 常量时间比较，防止通过响应耗时一位位猜出签名
- C. 能忽略大小写

<details><summary>答案与解析</summary>

**正确答案：B**。equals 遇到第一个不同字符就返回，耗时会泄露信息。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Session 和 JWT 的区别？</summary>

Session 状态在服务端，可随时踢人，集群需共享；JWT 状态在 Token 里，无状态易扩展，但无法主动失效。

</details>

<details><summary>2. JWT 由哪三部分组成？</summary>

header（算法）.payload（声明，如 sub、exp）.signature（HMAC(header.payload, 密钥)），都用 Base64URL 编码。

</details>

<details><summary>3. JWT 怎么实现退出登录？</summary>

短期 access + refresh token；服务端在 Redis 存黑名单或用户 token 版本号，校验时比对。

</details>

## 动手任务

在 `JwtDemo.java` 里补两个校验：① 解析 header，`alg` 不是 `HS256` 一律拒绝（构造一个 `alg: none` 的 Token 测试）；② payload 增加 `iat`，签发时间晚于当前时间的 Token 拒绝。打印 4 种情况的校验结果。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端，刚学了 Session 和 JWT。请你扮演面试官，从"你们项目登录态是怎么做的"开始追问，重点追问 JWT 的安全问题（存储位置、泄露、退出登录、续期），一次一个问题，我答完你点评，最后告诉我回答里哪里不够专业。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 57 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day056](../Day056/README.md) ｜ [总目录](../INDEX.md) ｜ [Day058 →](../Day058/README.md)
