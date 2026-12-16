# Day 276 · 接口幂等设计

> 第 40 周 · 高并发实战（140 万用户） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-09-22（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清接口重复请求的 6 种来源，并按场景选择 Token、唯一索引、状态机三种幂等方案

**为什么值得学**：支付、下单、MQ 消费都会遇到重复请求，"接口幂等怎么做"是后端面试必问题，答错一个点就可能被追问出资损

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
- `node study-days/day.js 276`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 276 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 276 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 276 天：接口幂等设计」，阶段目标：能说清接口重复请求的 6 种来源，并按场景选择 Token、唯一索引、状态机三种幂等方案。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 接口幂等有哪几种方案？
2. 重复请求从哪里来？
3. 重复请求应该返回什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Redisson | Java 的 Redis 客户端，封装好了分布式锁；见第 221 天 |
| DuplicateKey | 插入违反唯一索引时数据库报的错，Spring 里叫 DuplicateKeyException |
| 拦截器 | 请求进 Controller 前统一执行的一段逻辑，像 axios 拦截器 |

**结论**：幂等就是**同一个请求执行一次和执行 N 次，结果一样**。分布式系统里重复请求是常态，不是意外，所以写接口要假设"它一定会被调用多次"。

**重复从哪来**：用户连点、前端超时自动重试、网关 / Feign 重试、Nginx upstream 重试、MQ 至少一次投递、支付平台回调重复推送。

| 方案 | 做法 | 适用场景 |
| --- | --- | --- |
| **Token 机制** | 进页面先领 token 存 Redis，提交时带上；服务端**原子删除**，删成功才处理 | 表单提交、下单按钮 |
| **唯一索引** | 请求带业务唯一号（requestId、订单号），表上建唯一索引，重复插入报 DuplicateKey 就返回原结果 | 创建类接口、MQ 消费去重表 |
| **状态机** | `UPDATE ... SET status='PAID' WHERE id=? AND status='UNPAID'`，影响行数 0 说明处理过了 | 支付回调、订单流转 |
| 乐观锁 | `WHERE version = ?`，更新时 version+1 | 更新类接口 |
| 分布式锁 | 同一业务号加锁，防止**同时**处理 | 只解决并发，锁释放后再来一次仍会执行，要配合上面的方案 |

**三个最容易答错的点**：

- **Token 的校验和删除必须原子**。先 GET 判断存在再 DEL，两个并发请求都会 GET 到。直接用 `DEL` 的返回值（1 才处理），或者用 Lua 脚本。
- **重复请求应该返回第一次的结果**，而不是报错。用户网络超时重试，看到"重复提交"错误会以为下单失败。
- **HTTP 方法的幂等是语义上的**：GET、PUT、DELETE 按规范应该幂等，POST 不是。但 `PUT /balance` 写成"余额 +100"就不幂等了，要看实现。

```
// 常见落地：自定义注解 + 拦截器，读请求头 Idempotency-Key（Stripe 的做法）
@PostMapping("/orders")
@Idempotent(expire = 600)   // 拦截器里：SET key "PROCESSING" NX EX 600，失败说明处理中或已处理
public OrderVO create(@RequestHeader("Idempotency-Key") String key, @RequestBody OrderReq req) {
    return orderService.create(req);   // 处理完把结果写回 key，重复请求直接返回这个结果
}

-- 订单表兜底
ALTER TABLE orders ADD UNIQUE KEY uk_request_id (request_id);
```

**两种 Token 写法的关系**：大图里是"服务端先发 token，提交时 DEL token，返回 1 才处理"，适合表单页；上面片段是"客户端自己生成 Idempotency-Key，服务端 SET NX 占位"，不用先取 token。两者本质相同：都靠 Redis 一条原子命令保证只有第一个请求通过。

**示例代码**：10 个线程拿同一个 token 同时提交，只有 1 个处理成功；同一个 requestId 插入 3 次，后两次命中唯一索引；支付回调推送 3 次，只有第一次影响行数为 1。

**和前端的对比**：按钮 loading 禁用、防抖是体验层的防重，挡不住接口重放和网关重试。前端能做的贡献是：生成 `Idempotency-Key`（比如 `crypto.randomUUID()`）并在重试时**复用同一个**，这样后端才能识别出是同一个请求。

**面试这样答：**"幂等是指同一请求执行多次结果一致。重复来源包括用户连点、网关和 RPC 重试、MQ 至少一次投递和支付回调重推。我按场景选方案：提交类接口用 Token 机制，服务端用 DEL 返回值原子校验并删除；创建类用业务唯一号加唯一索引兜底；支付回调和订单流转用状态机条件更新，看影响行数。分布式锁只能防并发，不能替代幂等。重复请求要返回第一次的处理结果，而不是报错。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Idempotent.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 276        # 打开这一天
node study-days/day.js 276 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Idempotent.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
```

#### 第 2 段 · 原文件第 5～11 行

```java
// 接口幂等三板斧：Token 机制 / 唯一索引 / 状态机条件更新
public class Idempotent {
    // ① Token：下单页先领 token，提交时原子删除，删成功的那一次才处理（模拟 Redis DEL 返回 1）
    static final Map<String, Boolean> tokens = new ConcurrentHashMap<>();
    static int seq = 0;
    static String issueToken() { String t = "tk-" + (++seq); tokens.put(t, true); return t; }
    static boolean consume(String token) { return tokens.remove(token) != null; }
```

#### 第 3 段 · 原文件第 13～17 行

```java
    // ② 唯一索引：订单表 request_id 唯一，重复插入报 DuplicateKey（模拟）
    static final Map<String, String> orderTable = new ConcurrentHashMap<>();
    static String insertOrder(String requestId) {
        return orderTable.putIfAbsent(requestId, "PAID") == null ? "插入成功" : "唯一索引冲突，返回原订单";
    }
```

#### 第 4 段 · 原文件第 19～23 行

```java
    // ③ 状态机：UPDATE orders SET status='PAID' WHERE id=? AND status='UNPAID'
    static final Map<Long, String> status = new ConcurrentHashMap<>(Map.of(1L, "UNPAID"));
    static int payCallback(long orderId) {
        return status.replace(orderId, "UNPAID", "PAID") ? 1 : 0;  // 返回影响行数
    }
```

#### 第 5 段 · 原文件第 25～40 行

```java
    public static void main(String[] args) throws Exception {
        String token = issueToken();
        // 用户手抖连点 10 次"提交订单"，10 个请求同时到达
        AtomicInteger handled = new AtomicInteger(), rejected = new AtomicInteger();
        ExecutorService pool = Executors.newFixedThreadPool(10);
        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(10);
        for (int i = 0; i < 10; i++) {
            pool.submit(() -> {
                try { start.await(); } catch (InterruptedException e) { return; }
                if (consume(token)) handled.incrementAndGet(); else rejected.incrementAndGet();
                done.countDown();
            });
        }
        start.countDown();   // 发令枪，10 个线程一起冲
        done.await();
        pool.shutdown();
```

#### 第 6 段 · 原文件第 41 行

```java
        System.out.println("Token 方案：处理 " + handled.get() + " 次，拒绝 " + rejected.get() + " 次");
```

#### 第 7 段 · 原文件第 43～44 行

```java
        // 网关超时重试，同一个 requestId 发了 3 次
        for (int i = 1; i <= 3; i++) System.out.println("第 " + i + " 次插入 req-42：" + insertOrder("req-42"));
```

#### 第 8 段 · 原文件第 46～50 行

```java
        // 支付平台回调通知会重复推送（至少一次投递），只有第一次能改状态
        for (int i = 1; i <= 3; i++) System.out.println("第 " + i + " 次支付回调，影响行数 " + payCallback(1L));
        System.out.println("订单最终状态：" + status.get(1L) + "，订单表行数：" + orderTable.size());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
Token 方案：处理 1 次，拒绝 9 次
第 1 次插入 req-42：插入成功
第 2 次插入 req-42：唯一索引冲突，返回原订单
第 3 次插入 req-42：唯一索引冲突，返回原订单
第 1 次支付回调，影响行数 1
第 2 次支付回调，影响行数 0
第 3 次支付回调，影响行数 0
订单最终状态：PAID，订单表行数：1
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Token 校验这样写有什么问题？
if (redis.exists(token)) {
    redis.del(token);
    createOrder();
}
```

- A. 没问题
- B. 判断和删除不是原子的，两个并发请求都能通过 exists
- C. del 会抛异常

<details><summary>答案与解析</summary>

**正确答案：B**。两个请求同时执行 exists 都返回 true，都会下单。要直接用 DEL 的返回值判断（1 才处理），或用 Lua 脚本。

</details>

### 2. 看代码，猜输出

```python
支付回调第二次到达时执行：
UPDATE orders SET status = 'PAID' WHERE id = 1 AND status = 'UNPAID'
影响行数是？
```

- A. 1
- B. 0
- C. 报错

<details><summary>答案与解析</summary>

**正确答案：B**。第一次已经把状态改成 PAID，条件 status = UNPAID 不再满足，影响行数 0，代码据此直接返回成功。

</details>

### 3. 先作答

用 Redisson 分布式锁包住"创建订单"，能保证幂等吗？

- A. 能
- B. 不能，锁只防同一时刻并发，第一个请求释放锁后重复请求还会再执行一次

<details><summary>答案与解析</summary>

**正确答案：B**。锁解决的是"同时"，幂等要解决的是"先后多次"。需要唯一索引或状态判断兜底。

</details>

### 4. 先作答

前端请求超时后自动重试下单，Idempotency-Key 应该怎么处理？

- A. 每次重试重新生成
- B. 重试时复用第一次生成的 key
- C. 不需要 key

<details><summary>答案与解析</summary>

**正确答案：B**。重新生成的 key 在后端看来是一个新请求，就会重复下单。同一次用户操作的所有重试必须用同一个 key。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 接口幂等有哪几种方案？</summary>

Token（原子删除）、唯一索引（业务唯一号）、状态机条件更新、乐观锁 version；分布式锁只防并发，要配合前面的方案。

</details>

<details><summary>2. 重复请求从哪里来？</summary>

用户连点、前端 / 网关 / RPC 超时重试、MQ 至少一次投递、支付平台回调重推。

</details>

<details><summary>3. 重复请求应该返回什么？</summary>

返回第一次的处理结果，而不是报"重复提交"错误，否则用户会误以为失败。

</details>

## 动手任务

写 `MqDedup.java`：模拟 MQ 把同一批 5 条消息（messageId 有 2 条重复）投递两轮，用一个 `ConcurrentHashMap` 当"去重表"（putIfAbsent 模拟唯一索引），保证账户余额只加了 3 条不重复消息的金额。打印每条消息是"处理"还是"跳过"，以及最终余额。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学接口幂等。请你给我 4 个业务场景（例如：创建订单、支付回调、MQ 消费积分、修改收货地址），让我分别选择幂等方案并说理由。一次一个场景，我答完你点评有没有遗漏的并发或资损风险，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 276 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day275](../Day275/README.md) ｜ [总目录](../INDEX.md) ｜ [Day277 →](../Day277/README.md)
