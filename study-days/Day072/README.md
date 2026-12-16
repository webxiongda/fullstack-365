# Day 072 · OpenFeign 超时、重试与负载均衡

> 第 11 周 · 微服务协作、MQ 与幂等 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-02（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 OpenFeign 用动态代理把接口变成 HTTP 调用的过程，会写轮询和平滑加权轮询，知道什么请求能重试

**为什么值得学**：服务间调用天天用 Feign；"Feign 原理""负载均衡策略""超时和重试怎么配"是 Spring Cloud 面试三连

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
- `node study-days/day.js 72`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 72 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 72 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 72 天：OpenFeign 超时、重试与负载均衡」，阶段目标：能讲清 OpenFeign 用动态代理把接口变成 HTTP 调用的过程，会写轮询和平滑加权轮询，知道什么请求能重试。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. OpenFeign 的原理？
2. 常见负载均衡策略？
3. 服务调用重试要注意什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 幂等 | 同一操作做一次和做多次结果一样；见第 214、223 天 |
| ErrorDecoder | Feign 的错误解码器，把下游 4xx / 5xx 响应转成你定义的异常 |
| 懒加载 | 用到时才创建，像前端路由懒加载组件 |
| fallbackFactory | Feign 降级工厂：调用失败时返回兜底结果，还能拿到异常原因 |
| Ribbon | Netflix 老的客户端负载均衡组件，已被 Spring Cloud LoadBalancer 取代 |

**结论**：OpenFeign 是声明式 HTTP 客户端。你只写接口和注解，启动时 Spring 用 **JDK 动态代理**生成实现类；调用时代理解析注解拼出请求，交给 **Spring Cloud LoadBalancer** 从注册中心的实例列表里选一台，再发 HTTP。

```
@FeignClient(name = "quota-service", fallbackFactory = QuotaFallback.class)
public interface QuotaClient {
    @GetMapping("/quota/{uid}")
    QuotaDTO remain(@PathVariable("uid") Long uid);
}
```

```
spring:
  cloud:
    openfeign:
      client:
        config:
          default:
            connect-timeout: 1000
            read-timeout: 3000
```

**示例代码**用 `Proxy.newProxyInstance` 自己实现了这个过程：读 `@Client` 拿到服务名、读 `@Get` 拼路径、负载均衡选实例；10.0.0.2 宕机后自动换下一台重试。最后一行证明 `rr` 是运行时生成的代理类，这就是 Feign 接口没有实现类也能调用的原因。

| 策略 | 做法 | 适用 |
| --- | --- | --- |
| 轮询 | 计数器对实例数取模 | 实例配置一样（Spring Cloud LoadBalancer 默认） |
| 随机 | 随机选一台 | 实例多时效果接近轮询 |
| **平滑加权轮询** | 每轮 current += weight，选最大的，再减去总权重 | 机器配置不同；Nginx 同款，不会连续压一台 |
| 最少活跃 | 选正在处理请求数最少的 | 响应时间差异大（Dubbo 有） |
| 一致性哈希 | 同一个参数总落到同一台 | 要用本地缓存、会话粘性 |

示例中权重 5:1:1 跑 7 次，结果是 `1 1 2 1 3 1 1`：1 号机拿到 5 次，而且被 2、3 号机穿插开，不是连续 5 次。Nacos 提供 `NacosLoadBalancer`，按控制台配置的权重选实例，并优先选同集群的实例。Ribbon 已经停更，Spring Cloud 2020 起被移除。

**客户端负载均衡 vs 服务端负载均衡**：Feign 是客户端从注册中心拿列表自己选，少走一跳；Nginx 是服务端集中转发，客户端不需要知道有哪些实例。

**重试的规矩**：

- **只重试幂等请求**。GET 查询可以重试；POST 扣配额重试可能扣两次，除非带了幂等 Token（第 76 天）。
- **超时预算**：本课程说"重试 N 次"都**不含第一次调用**，即最多调用 N+1 次。上游给你 3 秒，你的 read-timeout 2 秒、重试 2 次，最多调用 3 次，最坏要 2 × 3 = 6 秒，上游早就超时了。（首次 + 重试次数）× 单次超时要小于上游的超时。
- 连接失败（连不上）比读超时（对方可能已经处理了）更适合重试。

**Feign 常见坑**：token、traceId 这类请求头不会自动往下传，要写 `RequestInterceptor`；第一次调用慢，因为客户端是懒加载的，可以启动时预热；下游返回 4xx / 5xx 要用 `ErrorDecoder` 转成业务异常；默认超时偏长，一定要显式配置。

**和前端的对比**：Feign 接口就像用 OpenAPI 生成的 axios 客户端或 tRPC，调用方只看到函数，不用关心 URL 拼接。

**面试这样答：**"OpenFeign 在启动时扫描 @FeignClient 接口，用 JDK 动态代理生成实现。调用方法时，代理根据 Spring MVC 注解拼出请求，通过 Spring Cloud LoadBalancer 按服务名从 Nacos 取实例列表，默认轮询选一台，再用 HTTP 客户端发出去。负载均衡还可以按权重、最少活跃或一致性哈希。我会显式配置连接超时和读超时，只对幂等请求重试，并保证重试次数乘超时不超过上游的超时预算；token 和 traceId 用 RequestInterceptor 往下传。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniFeign.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 72        # 打开这一天
node study-days/day.js 72 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniFeign.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;
```

#### 第 2 段 · 原文件第 5～8 行

```java
// 迷你 OpenFeign：接口 + 注解 → 动态代理生成实现 → 负载均衡选实例 → 失败换下一台重试
public class MiniFeign {
    @Retention(RetentionPolicy.RUNTIME) @interface Client { String value(); }
    @Retention(RetentionPolicy.RUNTIME) @interface Get { String value(); }
```

#### 第 3 段 · 原文件第 10～11 行

```java
    @Client("quota-service")
    interface QuotaClient { @Get("/quota/{uid}") String remain(String uid); }
```

#### 第 4 段 · 原文件第 13 行

```java
    interface LoadBalancer { String choose(List<String> ins); }
```

#### 第 5 段 · 原文件第 15～30 行

```java
    // 轮询：一个计数器对实例数取模
    static class RoundRobin implements LoadBalancer {
        int pos = 0;
        public String choose(List<String> ins) { return ins.get(pos++ % ins.size()); }
    }
    // 平滑加权轮询（Nginx 同款）：每轮 current += weight，选最大的，再减去总权重；不会连续扎堆打一台
    static class SmoothWeighted implements LoadBalancer {
        final Map<String, Integer> weight, current = new HashMap<>();
        SmoothWeighted(Map<String, Integer> w) { weight = w; }
        public String choose(List<String> ins) {
            int total = 0; String best = null;
            for (String i : ins) {
                int w = weight.get(i); total += w;
                current.merge(i, w, Integer::sum);
                if (best == null || current.get(i) > current.get(best)) best = i;
            }
```

#### 第 6 段 · 原文件第 31～34 行

```java
            current.merge(best, -total, Integer::sum);
            return best;
        }
    }
```

#### 第 7 段 · 原文件第 36 行

```java
    static final Set<String> DOWN = new HashSet<>(); // 模拟宕机实例
```

#### 第 8 段 · 原文件第 38～51 行

```java
    // 动态代理：调用接口方法时，拼 URL、选实例、发请求（这里用字符串模拟 HTTP）
    @SuppressWarnings("unchecked")
    static <T> T create(Class<T> api, List<String> instances, LoadBalancer lb, int retries) {
        String svc = api.getAnnotation(Client.class).value();
        return (T) Proxy.newProxyInstance(api.getClassLoader(), new Class<?>[]{api}, (proxy, m, args) -> {
            String path = m.getAnnotation(Get.class).value().replace("{uid}", (String) args[0]);
            for (int attempt = 0; attempt <= retries; attempt++) {
                String ins = lb.choose(instances);
                if (DOWN.contains(ins)) { System.out.println("    " + ins + " 连接失败，换一台重试"); continue; }
                return "GET http://" + ins + path + " (" + svc + ")";
            }
            throw new IllegalStateException(svc + " 重试 " + retries + " 次后仍失败");
        });
    }
```

#### 第 9 段 · 原文件第 53～57 行

```java
    public static void main(String[] args) {
        List<String> ins = List.of("10.0.0.1", "10.0.0.2", "10.0.0.3");
        QuotaClient rr = create(QuotaClient.class, ins, new RoundRobin(), 1);
        System.out.println("轮询：");
        for (int i = 0; i < 4; i++) System.out.println("  " + rr.remain("1001"));
```

#### 第 10 段 · 原文件第 59～62 行

```java
        SmoothWeighted sw = new SmoothWeighted(Map.of("10.0.0.1", 5, "10.0.0.2", 1, "10.0.0.3", 1));
        StringBuilder seq = new StringBuilder();
        for (int i = 0; i < 7; i++) seq.append(sw.choose(ins).substring(7)).append(' ');
        System.out.println("加权 5:1:1，7 次选择（只看末位）：" + seq.toString().trim());
```

#### 第 11 段 · 原文件第 64～69 行

```java
        DOWN.add("10.0.0.2");
        System.out.println("10.0.0.2 宕机后轮询：");
        for (int i = 0; i < 2; i++) System.out.println("  " + rr.remain("1002"));
        System.out.println("代理类是 JDK 动态生成的：" + Proxy.isProxyClass(rr.getClass()));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
轮询：
  GET http://10.0.0.1/quota/1001 (quota-service)
  GET http://10.0.0.2/quota/1001 (quota-service)
  GET http://10.0.0.3/quota/1001 (quota-service)
  GET http://10.0.0.1/quota/1001 (quota-service)
加权 5:1:1，7 次选择（只看末位）：1 1 2 1 3 1 1
10.0.0.2 宕机后轮询：
    10.0.0.2 连接失败，换一台重试
  GET http://10.0.0.3/quota/1002 (quota-service)
  GET http://10.0.0.1/quota/1002 (quota-service)
代理类是 JDK 动态生成的：true
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Feign 接口没有写实现类，为什么能被注入和调用？

- A. Spring 在编译期生成了实现类
- B. 启动时用 JDK 动态代理在运行期生成了实现
- C. 接口本身就能执行

<details><summary>答案与解析</summary>

**正确答案：B**。Proxy.newProxyInstance 生成代理类，方法调用都进入 InvocationHandler。

</details>

### 2. 先作答

权重 5:1:1 的平滑加权轮询，前 7 次的选择序列是？

- A. 1 1 1 1 1 2 3
- B. 1 1 2 1 3 1 1
- C. 1 2 3 1 2 3 1

<details><summary>答案与解析</summary>

**正确答案：B**。平滑加权会把高权重实例打散，避免连续压在同一台上。

</details>

### 3. 先作答

"扣减配额"的 POST 请求读超时了，能不能直接让 Feign 重试？

- A. 可以，超时就该重试
- B. 不行，对方可能已经扣了，重试会重复扣；除非接口幂等
- C. 只能重试一次就没问题

<details><summary>答案与解析</summary>

**正确答案：B**。读超时不代表对方没处理。非幂等请求重试要配合幂等 Token。

</details>

### 4. 先作答

上游超时 3 秒，你的 Feign read-timeout 设 2 秒、重试 2 次，问题是？

- A. 没问题
- B. 最坏要 6 秒，超过上游预算，重试白做还占资源
- C. 重试次数太少

<details><summary>答案与解析</summary>

**正确答案：B**。重试 2 次不含首次，最多调用 3 次，2 秒 × 3 = 6 秒。超时预算：（首次 + 重试次数）× 单次超时要小于上游给的总时间。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. OpenFeign 的原理？</summary>

扫描 @FeignClient 接口，JDK 动态代理生成实现；调用时解析注解拼请求，LoadBalancer 按服务名选实例，再发 HTTP。

</details>

<details><summary>2. 常见负载均衡策略？</summary>

轮询（默认）、随机、平滑加权轮询、最少活跃、一致性哈希；Nacos 提供按权重和同集群优先的策略。

</details>

<details><summary>3. 服务调用重试要注意什么？</summary>

只重试幂等请求；重试次数 × 超时不能超过上游超时预算；连接失败比读超时更适合重试。

</details>

## 动手任务

在 `MiniFeign` 里实现"最少活跃数"策略 `LeastActive`：用 `Map` 记录每台实例正在处理的请求数，选数量最少的（相同就按列表顺序）。手动设置 10.0.0.1 活跃 3、10.0.0.2 活跃 0、10.0.0.3 活跃 1，连续选 3 次并在每次选中后把该实例的活跃数 +1，打印结果。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 OpenFeign 和负载均衡。请你扮演面试官，让我先用 1 分钟讲 Feign 的调用链路，然后追问：动态代理是 JDK 还是 CGLIB、为什么；平滑加权轮询怎么算；超时和重试怎么配才不会放大故障。一次一个问题，答完再点评，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 72 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day071](../Day071/README.md) ｜ [总目录](../INDEX.md) ｜ [Day073 →](../Day073/README.md)
