# Day 038 · 拦截器、过滤器与 CORS

> 第 6 周 · Spring Boot 分层与接口规范 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-27（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：分清过滤器和拦截器的执行顺序和用途，看懂 CORS 预检，能解释"为什么接口报跨域错误"

**为什么值得学**："过滤器和拦截器的区别"是 Spring 必考题；前后端联调时 80% 的跨域问题出在预检请求被拦了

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
- `node study-days/day.js 38`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 38 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 38 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 38 天：拦截器、过滤器与 CORS」，阶段目标：分清过滤器和拦截器的执行顺序和用途，看懂 CORS 预检，能解释"为什么接口报跨域错误"。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 过滤器和拦截器的区别？
2. 什么时候触发 CORS 预检？
3. 接口报 CORS error 但后端配了跨域，常见原因？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Servlet | Java 处理 HTTP 请求的标准接口，Tomcat 按它调用你的代码 |
| Tomcat | 见第 31 天：Spring Boot 内嵌的 Web 服务器 |
| DispatcherServlet | Spring MVC 的总入口 Servlet，把请求分发给 Controller |
| handler | 这次请求要执行的那个 Controller 方法 |
| AOP | 面向切面：不改原方法，在它前后插入通用逻辑，类似包一层高阶函数 |

#### 核心讲解

先说结论：**请求先过 Filter，再进 DispatcherServlet，再过 Interceptor，最后才到 Controller**。前端类比：Koa 的洋葱模型中间件，进来时依次执行，出去时倒序执行。

```
请求 → Filter1 → Filter2 → DispatcherServlet → Interceptor.preHandle → Controller
响应 ← Filter1 ← Filter2 ← afterCompletion（倒序）     ← postHandle      ←
```

|  | Filter 过滤器 | Interceptor 拦截器 |
| --- | --- | --- |
| 属于谁 | Servlet 规范，Tomcat 调用 | Spring MVC，DispatcherServlet 调用 |
| 拦截范围 | 所有请求，包括静态资源 | 只拦进入 Spring MVC 的请求 |
| 能拿到什么 | request / response | 还能拿到要执行的 Controller 方法（handler） |
| 典型用途 | CORS、字符编码、请求日志、XSS 过滤 | 登录校验、权限判断、接口限流 |

拦截器有三个钩子：`preHandle` 进 Controller 前，返回 false 就中断；`postHandle` 在 Controller 正常返回后、写响应前；`afterCompletion` 整个请求结束时收尾，出异常也会执行。多个拦截器时 preHandle 按注册顺序，postHandle 和 afterCompletion 倒序。**某个拦截器的 preHandle 返回 false**：它自己和后面的拦截器都不再执行，Controller 和所有 postHandle 都跳过，只有**前面已经返回 true 的拦截器**会倒序执行 afterCompletion。

如果要拿到方法参数的值、对方法做增强，用 AOP 切面，那是更靠里的一层。

**CORS 跨域**：浏览器的同源策略要求协议、域名、端口都一样。前端 `localhost:5173` 调后端 `localhost:8080` 就是跨域。

- **简单请求**（GET / POST + 普通 Content-Type + 没有自定义头）：直接发，浏览器看响应头里有没有 `Access-Control-Allow-Origin`。
- **预检请求**：带了 `Authorization` 头、`Content-Type: application/json`、用 PUT / DELETE 时，浏览器先发一个 **OPTIONS** 问服务器"允许吗"，服务器回 204 和允许的源、方法、头，才发正式请求。`Max-Age` 让浏览器缓存预检结果。
- **带 Cookie** 时 `Allow-Credentials: true`，而且 Allow-Origin 不能写 `*`，必须写具体域名。浏览器规范禁止这种组合；Spring 也会提前拦住：`allowCredentials(true)` 配 `allowedOrigins("*")` 时，处理跨域请求的那一刻抛 `IllegalArgumentException`（请求返回 500），需要多个域名时改用 `allowedOriginPatterns`。
- **最常见的坑**：登录拦截器把 OPTIONS 请求当成未登录返回 401，预检失败，前端控制台只显示"CORS error"。解决：CORS 放在最前面的 Filter 处理，或拦截器里放行 OPTIONS。

```
@Configuration
public class WebConfig implements WebMvcConfigurer {
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new AuthInterceptor())
                .addPathPatterns("/api/**").excludePathPatterns("/api/login");
    }
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("https://app.bear.com")
                .allowedMethods("GET", "POST", "PUT", "DELETE")
                .allowCredentials(true).maxAge(3600);
    }
}

public class AuthInterceptor implements HandlerInterceptor {
    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        if ("OPTIONS".equals(req.getMethod())) return true;   // 预检请求放行
        if (req.getHeader("Authorization") == null) { resp.setStatus(401); return false; }
        return true;
    }
}
```

下面的代码模拟了这条链路：拦截器 preHandle 放行后依次执行 Controller、postHandle、afterCompletion；preHandle 返回 false 时这三步都不执行。

开发期也可以用 Vite 的 `server.proxy` 把请求转发到后端，浏览器看到的是同源，就没有跨域问题；生产环境常在 Nginx 或网关统一处理。

**面试这样答：**过滤器是 Servlet 规范的，在 DispatcherServlet 之前执行，拦所有请求，适合做 CORS、编码、日志；拦截器是 Spring MVC 的，在 DispatcherServlet 之后、Controller 之前执行，能拿到要执行的方法，适合做登录和权限校验。执行顺序是 Filter、preHandle、Controller、postHandle、afterCompletion，多个拦截器的 afterCompletion 倒序。跨域时浏览器会对带 Authorization 或 JSON 的请求先发 OPTIONS 预检，我会把 CORS 放在最前面处理，拦截器放行 OPTIONS，避免预检被拦成 401。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `WebChain.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 38        # 打开这一天
node study-days/day.js 38 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java WebChain.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class WebChain {
    record Req(String method, String path, Map<String, String> headers) {}
```

#### 第 3 段 · 原文件第 6～8 行

```java
    interface Chain { void next(Req r, List<String> log); }
    interface Filter { void doFilter(Req r, List<String> log, Chain chain); }
    interface Interceptor { boolean preHandle(Req r, List<String> log); void postHandle(List<String> log); void afterCompletion(List<String> log); }
```

#### 第 4 段 · 原文件第 10 行

```java
    static final Set<String> ALLOWED = Set.of("http://localhost:5173", "https://app.bear.com");
```

#### 第 5 段 · 原文件第 12～27 行

```java
    // CORS 过滤器：必须排在最前面，预检请求在这里直接返回，不往后走
    static Filter cors = (r, log, chain) -> {
        String origin = r.headers().get("Origin");
        if (origin != null && !ALLOWED.contains(origin)) { log.add("CorsFilter: 403 不在白名单 " + origin); return; }
        boolean preflight = r.method().equals("OPTIONS") && r.headers().containsKey("Access-Control-Request-Method");
        if (preflight) { log.add("CorsFilter: 预检 204，Allow-Origin=" + origin + "，Max-Age=3600"); return; }
        if (origin != null) log.add("CorsFilter: 加响应头 Allow-Origin=" + origin);
        chain.next(r, log);
    };
    // 日志过滤器：前后包住后面的所有逻辑，像洋葱
    static Filter logging = (r, log, chain) -> {
        log.add("LogFilter: 进入 " + r.method() + " " + r.path());
        chain.next(r, log);
        log.add("LogFilter: 离开");
    };
    // 登录拦截器：在 Spring MVC 里，能拿到要调用的 Controller 方法
```

#### 第 6 段 · 原文件第 28～36 行

```java
    static Interceptor auth = new Interceptor() {
        public boolean preHandle(Req r, List<String> log) {
            boolean ok = r.headers().containsKey("Authorization");
            log.add("AuthInterceptor.preHandle: " + (ok ? "放行" : "401 未登录"));
            return ok;
        }
        public void postHandle(List<String> log) { log.add("AuthInterceptor.postHandle: Controller 正常返回后"); }
        public void afterCompletion(List<String> log) { log.add("AuthInterceptor.afterCompletion: 收尾，出异常也会执行"); }
    };
```

#### 第 7 段 · 原文件第 38～44 行

```java
    // 模拟 DispatcherServlet：preHandle → Controller → postHandle → afterCompletion
    static void dispatch(Req r, List<String> log) {
        if (!auth.preHandle(r, log)) return; // preHandle 返回 false：Controller、postHandle 都不执行
        log.add("OrderController.list() 执行业务");
        auth.postHandle(log);
        auth.afterCompletion(log);
    }
```

#### 第 8 段 · 原文件第 46～57 行

```java
    // 过滤器链：用下标递归，最后一个过滤器之后进入 DispatcherServlet
    static void run(List<Filter> filters, Req r) {
        List<String> log = new ArrayList<>();
        Chain[] chain = new Chain[1];
        int[] i = {0};
        chain[0] = (req, l) -> {
            if (i[0] < filters.size()) filters.get(i[0]++).doFilter(req, l, chain[0]);
            else dispatch(req, l);
        };
        chain[0].next(r, log);
        log.forEach(s -> System.out.println("  " + s));
    }
```

#### 第 9 段 · 原文件第 59～71 行

```java
    public static void main(String[] args) {
        List<Filter> filters = List.of(cors, logging);
        String web = "http://localhost:5173";
        System.out.println("① 浏览器预检 OPTIONS");
        run(filters, new Req("OPTIONS", "/api/orders", Map.of("Origin", web, "Access-Control-Request-Method", "POST")));
        System.out.println("② 带 token 的正式请求");
        run(filters, new Req("GET", "/api/orders", Map.of("Origin", web, "Authorization", "Bearer t1")));
        System.out.println("③ 没带 token");
        run(filters, new Req("GET", "/api/orders", Map.of("Origin", web)));
        System.out.println("④ 陌生域名");
        run(filters, new Req("GET", "/api/orders", Map.of("Origin", "https://evil.com")));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
① 浏览器预检 OPTIONS
  CorsFilter: 预检 204，Allow-Origin=http://localhost:5173，Max-Age=3600
② 带 token 的正式请求
  CorsFilter: 加响应头 Allow-Origin=http://localhost:5173
  LogFilter: 进入 GET /api/orders
  AuthInterceptor.preHandle: 放行
  OrderController.list() 执行业务
  AuthInterceptor.postHandle: Controller 正常返回后
  AuthInterceptor.afterCompletion: 收尾，出异常也会执行
  LogFilter: 离开
③ 没带 token
  CorsFilter: 加响应头 Allow-Origin=http://localhost:5173
  LogFilter: 进入 GET /api/orders
  AuthInterceptor.preHandle: 401 未登录
  LogFilter: 离开
④ 陌生域名
  CorsFilter: 403 不在白名单 https://evil.com
```

## 自测题（先作答，再点开答案）

### 1. 先作答

前端 fetch 带了 Authorization 头请求跨域接口，浏览器会先发什么？

- A. 直接发 GET
- B. 先发 OPTIONS 预检
- C. 先发 HEAD

<details><summary>答案与解析</summary>

**正确答案：B**。自定义请求头会触发预检，服务器同意后浏览器才发正式请求。

</details>

### 2. 先作答

拦截器 A、B 依次注册，afterCompletion 的执行顺序是？

- A. A → B
- B. B → A
- C. 不确定

<details><summary>答案与解析</summary>

**正确答案：B**。preHandle 按注册顺序，afterCompletion 倒序，和洋葱模型一样。

</details>

### 3. 先作答

allowCredentials(true) 同时 allowedOrigins("*")，会怎样？

- A. 所有域名都能带 Cookie 访问
- B. Spring 处理跨域请求时抛 IllegalArgumentException，必须写具体域名或改用 allowedOriginPatterns

<details><summary>答案与解析</summary>

**正确答案：B**。规范禁止带凭证时用通配符。Spring 在处理跨域请求、校验 CORS 配置时直接抛 IllegalArgumentException，请求返回 500，轮不到浏览器拒绝。需要多个域名时用 allowedOriginPatterns。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 过滤器和拦截器的区别？</summary>

过滤器属于 Servlet，在 DispatcherServlet 之前，拦所有请求；拦截器属于 Spring MVC，在 Controller 之前，能拿到 handler 方法。

</details>

<details><summary>2. 什么时候触发 CORS 预检？</summary>

非简单请求：PUT / DELETE、自定义头（如 Authorization）、Content-Type 为 application/json。

</details>

<details><summary>3. 接口报 CORS error 但后端配了跨域，常见原因？</summary>

预检 OPTIONS 被登录拦截器拦成 401；或带 Cookie 时 Allow-Origin 用了 *。

</details>

## 动手任务

在示例基础上加一个 `RateLimitInterceptor`：同一个 token 在一次运行内最多访问 3 次，第 4 次返回"429 请求太频繁"。把它注册在 `AuthInterceptor` 之后，连续发 4 次带 token 的请求，打印日志，确认 afterCompletion 是倒序执行的。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端，联调时经常遇到 CORS 报错。请你出 3 个跨域报错的场景（给出请求头和响应头），让我判断原因和修复方法。一次给一个场景，我回答后你再点评，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 38 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day037](../Day037/README.md) ｜ [总目录](../INDEX.md) ｜ [Day039 →](../Day039/README.md)
