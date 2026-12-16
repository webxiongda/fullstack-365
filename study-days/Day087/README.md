# Day 087 · 缓存与事务边界

> 第 13 周 · Java 业务全栈闭环 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-17（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：判断哪些数据能缓存、缓存多久、怎么失效；说清事务边界，避免 @Transactional 失效和跨服务假事务

**为什么值得学**：缓存和事务是 C 端后端的两大事故源；面试会追问缓存一致性、事务传播和幂等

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
- `node study-days/day.js 87`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 87 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 87 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 87 天：缓存与事务边界」，阶段目标：判断哪些数据能缓存、缓存多久、怎么失效；说清事务边界，避免 @Transactional 失效和跨服务假事务。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 缓存穿透、击穿、雪崩分别怎么防？
2. 为什么不能把 RPC 调用包进本地事务？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Cache-Aside | 读时先查缓存，没有再查库并回填；写时先更库再删缓存 |
| TTL | 缓存过期时间，兜底防止脏数据永久存在 |
| 延迟双删 | 更新后删一次缓存，延迟几百毫秒再删一次，降低并发脏读概率 |
| 事务边界 | 哪几段代码必须一起成功或一起失败；边界越小越好 |
| 事务传播 | 一个事务方法调用另一个事务方法时，后者加入还是新建事务 |

**结论**：缓存解决**读性能**，事务解决**写一致性**，两者不能互相替代。缓存要设计 key、TTL、失效和降级；事务要明确边界，不要把 RPC、MQ、HTTP 调用包进本地事务。

#### 1. 缓存怎么选

- 能缓存：读多写少、允许短暂不一致、能接受降级的数据（商品详情、配置、榜单）。
- 不能缓存：余额、库存扣减、强一致状态；这些要用数据库行锁 / 分布式锁。
- key 设计：业务前缀 + 租户 + 主键 + 版本，避免不同租户串数据。

#### 2. 一致性策略

常用 Cache-Aside：读时回填，写时**先更新数据库，再删除缓存**。并发下仍可能读到旧值，加 TTL 和延迟双删兜底；对强一致要求高的场景，读请求走主库或加版本号判断。

#### 3. 事务边界

`@Transactional` 靠代理生效，以下情况会失效：同类内部方法调用、private 方法、异常被 catch 吃掉、抛出受检异常但没配 rollbackFor、事务方法不是 Spring Bean、数据库引擎不支持事务。RPC / MQ 调用不要放在事务里，先落本地消息表，再用补偿任务投递。

#### 4. 幂等

重复请求用唯一键或状态机挡住；更新库存用 `UPDATE ... SET stock = stock - 1 WHERE stock >= 1`，不要先查再改。

**面试这样答：**缓存用 Cache-Aside，读时回填、写时先更库再删缓存，加 TTL 和延迟双删兜底；强一致数据不缓存。事务边界尽量小，不把 RPC/MQ 包进本地事务；@Transactional 要注意自调用、private、异常被吞等失效场景。重复请求用唯一键和状态机做幂等。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day87Cache.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 87        # 打开这一天
node study-days/day.js 87 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day87Cache.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.HashMap;
import java.util.Map;
```

#### 第 2 段 · 原文件第 4～7 行

```java
public class Day87Cache {
    static Map<String, String> db = new HashMap<>(Map.of("u1", "v1"));
    static Map<String, String> cache = new HashMap<>();
    static int hits = 0, misses = 0;
```

#### 第 3 段 · 原文件第 9～18 行

```java
    static String get(String key) {
        if (cache.containsKey(key)) {
            hits++;
            return cache.get(key);
        }
        misses++;
        String value = db.get(key);
        if (value != null) cache.put(key, value);
        return value;
    }
```

#### 第 4 段 · 原文件第 20～23 行

```java
    static void update(String key, String value) {
        db.put(key, value);
        cache.remove(key); // 先更新数据库，再删除缓存
    }
```

#### 第 5 段 · 原文件第 25～33 行

```java
    public static void main(String[] args) {
        System.out.println("get u1 -> " + get("u1"));
        System.out.println("get u1 -> " + get("u1"));
        update("u1", "v2");
        System.out.println("after update -> " + get("u1"));
        System.out.println("hits=" + hits + ", misses=" + misses);
        System.out.println("TX: 订单 + 流水同一事务，任一步失败整体回滚");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
get u1 -> v1
get u1 -> v1
after update -> v2
hits=1, misses=2
TX: 订单 + 流水同一事务，任一步失败整体回滚
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Cache-Aside 写操作最常见的顺序是？

- A. 先删缓存，再更库
- B. 先更库，再删缓存
- C. 只更缓存，不更库

<details><summary>答案与解析</summary>

**正确答案：B**。先更库再删缓存，降低并发下读到旧缓存的概率；仍要 TTL 兜底。

</details>

### 2. 先作答

下面哪种情况 @Transactional 会失效？

- A. public 方法被外部调用
- B. 同类内部方法直接调用
- C. 方法抛出 RuntimeException

<details><summary>答案与解析</summary>

**正确答案：B**。自调用不走代理，事务注解不生效；这是最常见的失效场景。

</details>

### 3. 先作答

扣减库存最稳的写法是？

- A. 先 SELECT 再 UPDATE
- B. UPDATE ... SET stock=stock-1 WHERE stock&gt;=1
- C. 在 Redis 里减完再异步写库

<details><summary>答案与解析</summary>

**正确答案：B**。数据库原子更新 + 条件判断，避免并发超卖；Redis 方案要考虑一致性和回滚。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 缓存穿透、击穿、雪崩分别怎么防？</summary>

穿透：布隆过滤器/空值缓存；击穿：热点 key 加互斥锁/逻辑过期；雪崩：TTL 加随机、限流降级、多级缓存。

</details>

<details><summary>2. 为什么不能把 RPC 调用包进本地事务？</summary>

本地事务只保证数据库连接内的一致性；RPC 成功但本地回滚会造成数据不一致，应该用本地消息表/补偿。

</details>

## 动手任务

1. 选一个你负责的读接口，写出缓存 key、TTL、失效策略和降级方案。
2. 选一个写接口，画出事务边界，标出哪些调用不能放进去。
3. 交付：两张图 + 一段 200 字说明。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Java 后端面试官。我给你一个缓存 + 事务的设计（粘贴），一次问一个问题：一致性怎么保证、缓存挂了怎么办、事务为什么这样切、重复请求怎么幂等。不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 87 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day086](../Day086/README.md) ｜ [总目录](../INDEX.md) ｜ [Day088 →](../Day088/README.md)
