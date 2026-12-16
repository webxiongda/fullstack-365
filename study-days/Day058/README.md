# Day 058 · Spring Security 过滤器链

> 第 9 周 · 鉴权、安全与 Redis ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-16（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解 Spring Security 是一条过滤器链，知道一个请求从进来到 401 / 403 / 200 经过了哪些环节

**为什么值得学**：Spring Security 配置出问题时，不懂过滤器链就只能乱试；面试会问它的认证授权流程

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
- `node study-days/day.js 58`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 58 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 58 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 58 天：Spring Security 过滤器链」，阶段目标：理解 Spring Security 是一条过滤器链，知道一个请求从进来到 401 / 403 / 200 经过了哪些环节。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Spring Security 的核心原理？
2. 401 和 403 的区别？
3. JWT 接入 Spring Security 要做哪几件事？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ThreadLocal | 见第 38 天：每个线程各存一份的变量，请求之间互不干扰 |
| SecurityContext | 存"当前登录用户"的地方，类似全局 store 里的 user |
| STATELESS | 会话策略：不创建 Session，每个请求自带 Token |

**结论**：Spring Security 本质是一串 **Servlet 过滤器**，请求到达 Controller 之前要一关一关过。每一关只做一件事：解析身份、判断权限、把异常翻译成 401 / 403。

前端类比：和 Express / Koa 的中间件、React / Taro 的 middleware 是一回事，每个过滤器决定"调 `next()` 放行"还是"直接返回"。

| 顺序 | 过滤器 | 做什么 |
| --- | --- | --- |
| 1 | CorsFilter | 处理跨域预检 |
| 2 | CsrfFilter | 校验 CSRF Token（纯 JWT 接口一般关掉） |
| 3 | 你自定义的 JwtAuthenticationFilter | 从请求头取 Token：没带就不设置用户、放行；带了但验签失败直接返回 401；通过就把用户放进 SecurityContext |
| 4 | ExceptionTranslationFilter | 包住排在它后面的过滤器（主要是授权），捕获它们抛的异常：未登录 → 401，没权限 → 403。它不在最外层，管不到排在前面的 JWT 过滤器 |
| 5 | AuthorizationFilter | 按配置判断当前用户能不能访问这个路径 |

**几个核心概念**：

- **SecurityContextHolder**：存当前登录用户，默认用 ThreadLocal，所以同一个请求线程里任何地方都能取到。
- **认证（Authentication）**：你是谁。**授权（Authorization）**：你能做什么。401 是没认证，403 是认证了但没权限。
- **无状态**：JWT 方案要设置 `SessionCreationPolicy.STATELESS`，不创建 Session。

```
@Configuration
@EnableWebSecurity
public class SecurityConfig {
    @Bean
    SecurityFilterChain chain(HttpSecurity http, JwtAuthenticationFilter jwt) throws Exception {
        return http
            .csrf(c -> c.disable())                       // 纯 Header 传 Token 的 API
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/public/**", "/auth/login").permitAll()
                .requestMatchers("/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .addFilterBefore(jwt, UsernamePasswordAuthenticationFilter.class)
            .build();
    }
}
```

- **常见坑 1**：自定义 JWT 过滤器在 Token 无效时直接抛异常，结果返回 500，因为 JWT 过滤器排在 ExceptionTranslationFilter 前面，异常没人翻译。正确做法分两种情况：**请求没带 Token**，不设置用户、继续放行，白名单接口照常访问，受保护接口由授权环节返回 401；**带了 Token 但验签失败或过期**，在过滤器里直接写 401 响应、不再往后走，前端拦截器看到 401 就去续期。这和 Spring 官方的 BearerTokenAuthenticationFilter 行为一致。
- **常见坑 2**：`requestMatchers` 按顺序匹配，`anyRequest()` 必须放最后。
- **常见坑 3**：`hasRole("ADMIN")` 实际匹配的是权限字符串 `ROLE_ADMIN`。

**面试这样答：**Spring Security 是一条过滤器链，请求在到达 Controller 之前依次经过 CORS、CSRF、认证、异常翻译、授权等过滤器。JWT 方案里我自定义一个过滤器，从 Authorization 头取 Token 验签，成功就把用户放进 SecurityContextHolder；没带 Token 就不设置用户继续放行，带了但验签失败直接返回 401。后面的 AuthorizationFilter 按路径规则判断，排在它前面的 ExceptionTranslationFilter 把它抛的未登录转成 401、无权限转成 403。会话策略设成 STATELESS。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `FilterChainDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 58        # 打开这一天
node study-days/day.js 58 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java FilterChainDemo.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
public class FilterChainDemo {
    record Request(String path, String token) {}
    static class Response { int status = 200; String body = ""; }
    static class AuthException extends RuntimeException { AuthException(String m) { super(m); } }
```

#### 第 3 段 · 原文件第 8 行

```java
    interface Filter { void doFilter(Request req, Response res, Chain chain); }
```

#### 第 4 段 · 原文件第 10～19 行

```java
    // 责任链：每个过滤器决定"放行给下一个"还是"直接拦下"
    static class Chain {
        private final List<Filter> filters; private int pos = 0;
        private final Map<String, Object> context = new HashMap<>();   // 模拟 SecurityContextHolder
        Chain(List<Filter> filters) { this.filters = filters; }
        void next(Request req, Response res) {
            if (pos < filters.size()) filters.get(pos++).doFilter(req, res, this);
            else { res.body = "Controller 处理 " + req.path() + "，当前用户 " + context.get("user"); }
        }
    }
```

#### 第 5 段 · 原文件第 21～29 行

```java
    // ① 解析 Token（对应自定义 JwtAuthenticationFilter，排在最前）
    static final Map<String, String> TOKENS = Map.of("Bearer token-bear", "bear", "Bearer token-admin", "admin"); // 模拟验签结果
    static Filter jwtFilter = (req, res, chain) -> {
        if (req.token() == null) { chain.next(req, res); return; }   // 没带 Token：不设置用户，放行，由授权决定
        String user = TOKENS.get(req.token());
        if (user == null) { res.status = 401; res.body = "Token 无效或已过期"; return; } // 带了但验签失败：直接 401
        chain.context.put("user", user);                              // 验签通过：放进上下文
        chain.next(req, res);
    };
```

#### 第 6 段 · 原文件第 31～35 行

```java
    // ② 异常翻译（对应 ExceptionTranslationFilter）：只兜住排在它后面的授权过滤器抛出的异常
    static Filter exceptionFilter = (req, res, chain) -> {
        try { chain.next(req, res); }
        catch (AuthException e) { res.status = e.getMessage().equals("未登录") ? 401 : 403; res.body = e.getMessage(); }
    };
```

#### 第 7 段 · 原文件第 37～44 行

```java
    // ③ 授权：白名单直接放行；/admin/** 只允许 admin；其余要求已登录
    static Filter authorizationFilter = (req, res, chain) -> {
        Object user = chain.context.get("user");
        boolean isPublic = req.path().startsWith("/public");
        if (!isPublic && user == null) throw new AuthException("未登录");
        if (req.path().startsWith("/admin") && !"admin".equals(user)) throw new AuthException("无权限");
        chain.next(req, res);
    };
```

#### 第 8 段 · 原文件第 46～51 行

```java
    static void handle(Request req) {
        Response res = new Response();
        // 每个请求一条新链，顺序和 Spring Security 一致：认证 → 异常翻译 → 授权
        new Chain(List.of(jwtFilter, exceptionFilter, authorizationFilter)).next(req, res);
        System.out.println(req.path() + " token=" + req.token() + " → " + res.status + " " + res.body);
    }
```

#### 第 9 段 · 原文件第 53～61 行

```java
    public static void main(String[] args) {
        handle(new Request("/public/login", null));
        handle(new Request("/api/orders", null));
        handle(new Request("/api/orders", "Bearer forged"));
        handle(new Request("/api/orders", "Bearer token-bear"));
        handle(new Request("/admin/users", "Bearer token-bear"));
        handle(new Request("/admin/users", "Bearer token-admin"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
/public/login token=null → 200 Controller 处理 /public/login，当前用户 null
/api/orders token=null → 401 未登录
/api/orders token=Bearer forged → 401 Token 无效或已过期
/api/orders token=Bearer token-bear → 200 Controller 处理 /api/orders，当前用户 bear
/admin/users token=Bearer token-bear → 403 无权限
/admin/users token=Bearer token-admin → 200 Controller 处理 /admin/users，当前用户 admin
```

## 自测题（先作答，再点开答案）

### 1. 先作答

用户已登录，访问只有管理员能进的 /admin/users，应该返回？

- A. 401
- B. 403
- C. 404

<details><summary>答案与解析</summary>

**正确答案：B**。401 是没认证（不知道你是谁），403 是知道你是谁但没权限。

</details>

### 2. 先作答

JWT 过滤器发现 Token 过期，最合适的处理？

- A. 直接 throw RuntimeException
- B. 在过滤器里直接返回 401（写好响应后不再调用后续过滤器），不要抛异常
- C. 返回 200，在响应体里写"Token 过期"

<details><summary>答案与解析</summary>

**正确答案：B**。请求带了 Token 但已过期，属于"验签失败"：直接返回 401，前端拦截器按状态码统一续期。直接抛异常往往变成 500（JWT 过滤器在异常翻译过滤器前面）；返回 200 会让前端拦截器没法按状态码处理。只有完全没带 Token 时才不设置用户、继续放行。

</details>

### 3. 先作答

SecurityContextHolder 默认用什么保存当前用户？

- A. 全局静态变量
- B. ThreadLocal
- C. Session

<details><summary>答案与解析</summary>

**正确答案：B**。每个请求线程一份，所以异步线程里默认拿不到。

</details>

### 4. 看代码，猜输出

```python
.anyRequest().authenticated()
.requestMatchers("/public/**").permitAll()
// 这样写会怎样？
```

- A. 正常，/public 放行
- B. 启动报错：anyRequest 之后不能再配置 requestMatchers，必须放最后

<details><summary>答案与解析</summary>

**正确答案：B**。Spring Security 6 启动时直接抛 IllegalStateException（Can't configure requestMatchers after anyRequest）。原因是规则按顺序匹配，anyRequest 放前面会吞掉所有请求，后面的规则永远不生效。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Spring Security 的核心原理？</summary>

一条 Servlet 过滤器链，请求依次经过认证、异常翻译、授权等过滤器；当前用户存在 ThreadLocal 的 SecurityContextHolder。

</details>

<details><summary>2. 401 和 403 的区别？</summary>

401 未认证（没登录或 Token 无效）；403 已认证但没有权限。

</details>

<details><summary>3. JWT 接入 Spring Security 要做哪几件事？</summary>

自定义过滤器验签并设置 SecurityContext、addFilterBefore 加入链、会话策略 STATELESS、配置路径授权规则。

</details>

## 动手任务

在 `FilterChainDemo.java` 里加一个 `RateLimitFilter`：同一个 token 连续第 4 次请求返回 429。思考并验证：它放在 jwtFilter 前面和后面有什么区别？把两种顺序的输出都打印出来，并在注释里写结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 Spring Security 过滤器链，我会用自己的话描述"一个带 JWT 的请求从进入到返回的全过程"。请你：1) 指出我漏掉或说错的环节 2) 追问我两个细节问题 3) 帮我改成面试时 1 分钟的回答。我的描述是：（写在这里）
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 58 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day057](../Day057/README.md) ｜ [总目录](../INDEX.md) ｜ [Day059 →](../Day059/README.md)
