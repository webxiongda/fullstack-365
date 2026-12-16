# Day 085 · 需求拆解与接口契约

> 第 13 周 · Java 业务全栈闭环 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-15（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把一个模糊的 C 端需求拆成可评审的接口契约：字段、错误码、幂等、权限、兼容和灰度都写清楚

**为什么值得学**：全栈转型的第一道分水岭不是写代码，而是能不能在评审会上把边界讲清楚；大厂面试会追问“你怎么保证接口不改坏前端”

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
- `node study-days/day.js 85`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 85 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 85 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 85 天：需求拆解与接口契约」，阶段目标：把一个模糊的 C 端需求拆成可评审的接口契约：字段、错误码、幂等、权限、兼容和灰度都写清楚。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 接口契约要覆盖哪五种情况？
2. 幂等键和后端唯一约束分别解决什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 接口契约 | 前后端约定好的请求、响应、错误码和兼容规则，写下来就能并行开发 |
| DTO / VO / DO | DTO 接请求，VO 返前端，DO 对应数据库；三层不要混用 |
| 幂等 | 同一个请求重复发多次，业务结果只生效一次 |
| 错误码 | 机器可判断的失败原因，前端靠它决定提示、重试还是跳登录 |
| 兼容性 | 新增字段不破坏老前端；删改字段要走版本或灰度 |

**结论**：接口契约不是“把字段列出来”，而是把**成功、失败、重复、越权、旧版本**五种情况都写清楚。评审时前端、后端、测试都能照着它干活，才算合格。

#### 1. 需求澄清先问 6 个问题

- 谁用：C 端用户、B 端运营还是内部系统？并发量级多少？
- 什么时候用：一次点击、批量导入还是定时任务？能不能重试？
- 数据从哪来：主库、缓存、下游 RPC 还是搜索？允许脏读吗？
- 权限边界：登录、角色、租户、数据归属，哪一层校验？
- 失败怎么办：超时、下游 5xx、重复提交，前端看到什么？
- 怎么衡量：RT、成功率、转化率、工单量，上线后看哪个数字？

#### 2. 契约表怎么写

```
GET /api/orders?page=2&size=20
200 { id, status, amountFen, createdAt }
401 UNAUTHORIZED      未登录
403 FORBIDDEN         无权访问该订单
409 DUPLICATE_REQUEST 重复提交，返回已处理结果
422 VALIDATION_ERROR  参数不合法
500 INTERNAL_ERROR    兜底，不暴露堆栈
```

注意金额用**分**存整数，时间用 ISO 8601 或时间戳，枚举值写全量列表；不要把数据库字段名直接暴露给前端。

#### 3. 幂等和权限放在哪

幂等键由前端生成（例如一次提交一个 requestId），后端在**数据层**做唯一约束，重复请求返回第一次的结果。权限不要只在前端隐藏按钮，必须在 Controller / Service / Repository 至少一层校验；多租户条件统一收在 Repository，避免某个接口漏写。

#### 4. 兼容和灰度

新增字段默认给老前端兼容值；删字段先双写、再观察、最后删；改语义要加版本号或开关。灰度按用户 ID 哈希分流，监控错误率、RT99 和业务转化，超过阈值自动回滚。

**面试这样答：**我写接口契约会把成功、失败、重复、越权和旧版本五种情况都列出来，字段用 DTO/VO 隔离，金额用分、时间用标准格式。幂等键在数据层做唯一约束，权限和租户条件收在数据访问层。上线前用开关灰度，监控错误率和 RT99，异常自动回滚。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day85Contract.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 85        # 打开这一天
node study-days/day.js 85 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day85Contract.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.List;
```

#### 第 2 段 · 原文件第 3～6 行

```java
public class Day85Contract {
    static String mask(String phone) {
        return phone.substring(0, 3) + "****" + phone.substring(7);
    }
```

#### 第 3 段 · 原文件第 8～23 行

```java
    public static void main(String[] args) {
        var q = new PageQuery(2, 20);
        var o = new OrderView("A1024", "PAID", 12900);
        System.out.println("GET /api/orders?page=" + q.page() + "&size=" + q.size());
        System.out.println("200 {id:" + o.id() + ", status:" + o.status() + ", amountFen:" + o.amountFen() + "}");
        System.out.println("401 {code:UNAUTHORIZED, message:请先登录}");
        System.out.println("403 {code:FORBIDDEN, message:无权访问该订单}");
        System.out.println("409 {code:DUPLICATE_REQUEST, message:请求已处理}");
        System.out.println("phone: " + mask("13812345678"));
        try {
            new PageQuery(0, 20);
        } catch (IllegalArgumentException e) {
            System.out.println("422 " + e.getMessage());
        }
    }
}
```

#### 第 4 段 · 原文件第 25～29 行

```java
record PageQuery(int page, int size) {
    PageQuery {
        if (page < 1 || size < 1 || size > 100) throw new IllegalArgumentException("page >= 1, 1 <= size <= 100");
    }
}
```

#### 第 5 段 · 原文件第 31 行

```java
record OrderView(String id, String status, int amountFen) {}
```

### 参考输出（你的程序最后应该打印出这些）

```text
GET /api/orders?page=2&size=20
200 {id:A1024, status:PAID, amountFen:12900}
401 {code:UNAUTHORIZED, message:请先登录}
403 {code:FORBIDDEN, message:无权访问该订单}
409 {code:DUPLICATE_REQUEST, message:请求已处理}
phone: 138****5678
422 page >= 1, 1 <= size <= 100
```

## 自测题（先作答，再点开答案）

### 1. 先作答

接口契约里，金额字段最推荐怎么存？

- A. 用 double 存元
- B. 用整数存分
- C. 用字符串存元

<details><summary>答案与解析</summary>

**正确答案：B**。浮点数有精度问题；金额用整数分存储，展示时再转元。

</details>

### 2. 先作答

前端重复点击提交按钮，后端最稳的兜底是？

- A. 前端禁用按钮就够了
- B. 后端用幂等键 + 数据库唯一约束
- C. 把接口改成 GET

<details><summary>答案与解析</summary>

**正确答案：B**。前端禁用只能减少概率，后端幂等键和唯一约束才能保证重复请求只生效一次。

</details>

### 3. 先作答

新增一个响应字段，最安全的做法是？

- A. 直接删掉旧字段
- B. 新增字段并给默认值，老前端不受影响
- C. 改字段含义但不改名字

<details><summary>答案与解析</summary>

**正确答案：B**。新增字段向后兼容；删字段或改语义会破坏老版本，需要版本或灰度。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 接口契约要覆盖哪五种情况？</summary>

成功、失败、重复、越权、旧版本兼容。

</details>

<details><summary>2. 幂等键和后端唯一约束分别解决什么？</summary>

幂等键标识同一次业务请求；唯一约束保证重复请求不会产生第二条数据。

</details>

## 动手任务

1. 选一个你正在做或最近做过的需求，写一页接口契约：请求、响应、错误码、幂等、权限、兼容。
2. 找前端同事用 5 分钟对着契约提 3 个问题，把答案补进去。
3. 交付：契约文档 + 3 条评审意见。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深 Java 后端面试官。我给你一份接口契约（粘贴），请你只提问不直接改：一次问一个问题，追问我错误码、幂等、权限、旧版本兼容和灰度方案。每个问题等我回答后指出漏洞，再问下一个。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 85 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day084](../Day084/README.md) ｜ [总目录](../INDEX.md) ｜ [Day086 →](../Day086/README.md)
