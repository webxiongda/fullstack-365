# Day 036 · 配置文件、Profile 与环境隔离

> 第 6 周 · Spring Boot 分层与接口规范 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-25（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 application.yml + Profile 切换 dev / prod，说清配置覆盖优先级，敏感配置走环境变量

**为什么值得学**："配置加载优先级"是 Spring Boot 高频面试题；线上连错库、密码进 Git 都是配置问题引起的真实事故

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
- `node study-days/day.js 36`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 36 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 36 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 36 天：配置文件、Profile 与环境隔离」，阶段目标：会用 application.yml + Profile 切换 dev / prod，说清配置覆盖优先级，敏感配置走环境变量。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Spring Boot 配置加载优先级？
2. @Value 和 @ConfigurationProperties 怎么选？
3. 数据库密码应该放在哪？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

先说结论：**Spring Boot 把所有配置源排成一摞，高优先级的同名配置覆盖低优先级的**。前端类比：Vite 的 `.env` 和 `.env.production`，后者覆盖前者。

- **application.yml**：所有环境共用的默认值。YAML 靠缩进表示层级，`server.port` 写成两层。
- **application-{profile}.yml**：环境专属配置，只写和默认值不同的项。用 `spring.profiles.active=prod` 激活。
- **占位符**：`${DB_HOST:localhost}` 表示读 DB_HOST，读不到用 localhost。没有默认值又读不到时，启动直接失败，这叫 fail fast。
- **宽松绑定**：环境变量 `SPRING_DATASOURCE_PASSWORD` 自动对应 `spring.datasource.password`（大写、下划线换成点）。Docker、K8s 部署都靠这个注入配置。

| 优先级（高 → 低） | 例子 | 典型用途 |
| --- | --- | --- |
| 1. 命令行参数 | --server.port=9000 | 临时改一个值 |
| 2. Java 系统属性 | -Dserver.port=9000 | 启动脚本 |
| 3. 环境变量 | DB_PASSWORD=*** | 密码、密钥 |
| 4. application-prod.yml | jar 包外的优先于 jar 包内的 | 环境差异 |
| 5. application.yml | server.port: 8080 | 默认值 |

#### 核心讲解

```
# application.yml
server:
  port: 8080
spring:
  profiles:
    active: dev
  datasource:
    url: jdbc:mysql://${DB_HOST:localhost}:3306/app
    password: ${DB_PASSWORD}      # 只写占位符，真实密码从环境变量来

# application-prod.yml（只写和默认值不同的）
server:
  port: 80
logging:
  level:
    root: warn

# 启动
java -jar app.jar --spring.profiles.active=prod
```

**读取配置的两种方式**：零散的一两个值用 `@Value("${app.name}")`；一组相关配置用 `@ConfigurationProperties` 绑定成对象，类型安全、可以加 `@Validated` 校验、IDE 有提示。

```
@Validated
@ConfigurationProperties(prefix = "app.upload")
public record UploadProps(@NotBlank String dir, @Max(50) int maxMb) {}
// 启动类上加 @ConfigurationPropertiesScan 才会被扫描
```

今天的代码用纯 JDK 模拟了这套加载顺序：默认值 → profile 覆盖 → 环境变量 → 命令行，最后解析占位符，缺配置就启动失败。

**面试这样答：**Spring Boot 的配置来源有优先级，从高到低大致是命令行参数、系统属性、环境变量、application-{profile}.yml、application.yml，同名配置高的覆盖低的。多环境用 Profile，公共配置写在 application.yml，差异写在 application-prod.yml。密码这类敏感配置不进 Git，yml 里只写占位符，由环境变量或配置中心注入。成组的配置我用 @ConfigurationProperties 绑定，加校验，缺配置启动就失败。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ProfileConfig.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 36        # 打开这一天
node study-days/day.js 36 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ProfileConfig.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.regex.*;
```

#### 第 2 段 · 原文件第 4～15 行

```java
public class ProfileConfig {
    // 第 1 层：application.yml（所有环境共用的默认值）
    static final Map<String, String> BASE = new LinkedHashMap<>(Map.of(
            "server.port", "8080",
            "db.host", "localhost",
            "db.url", "jdbc:mysql://${db.host}:3306/app",
            "db.password", "${db.pwd:未配置}",
            "log.level", "INFO"));
    // 第 2 层：application-{profile}.yml，只写和默认值不一样的
    static final Map<String, Map<String, String>> PROFILES = Map.of(
            "dev", Map.of("log.level", "DEBUG"),
            "prod", Map.of("db.host", "10.0.0.8", "server.port", "80"));
```

#### 第 3 段 · 原文件第 17～30 行

```java
    // 模拟 Spring Boot 加载顺序：后加载的覆盖先加载的
    static Map<String, String> load(String profile, Map<String, String> env, String... args) {
        Map<String, String> m = new TreeMap<>(BASE);
        m.putAll(PROFILES.getOrDefault(profile, Map.of()));
        // 第 3 层：环境变量，宽松绑定 DB_HOST → db.host
        env.forEach((k, v) -> m.put(k.toLowerCase().replace('_', '.'), v));
        // 第 4 层：命令行参数 --server.port=9000，优先级最高
        for (String a : args) {
            String[] kv = a.substring(2).split("=", 2);
            m.put(kv[0], kv[1]);
        }
        m.replaceAll((k, v) -> resolve(v, m)); // 最后统一解析占位符
        return m;
    }
```

#### 第 4 段 · 原文件第 32～43 行

```java
    // 解析 ${key} 和 ${key:默认值}
    static String resolve(String v, Map<String, String> m) {
        Matcher mt = Pattern.compile("\\$\\{([^}:]+)(?::([^}]*))?}").matcher(v);
        StringBuilder sb = new StringBuilder();
        while (mt.find()) {
            String val = m.getOrDefault(mt.group(1), mt.group(2));
            if (val == null) throw new IllegalStateException("缺少配置项 " + mt.group(1));
            mt.appendReplacement(sb, Matcher.quoteReplacement(val));
        }
        mt.appendTail(sb);
        return sb.toString();
    }
```

#### 第 5 段 · 原文件第 45～46 行

```java
    // 模拟 @ConfigurationProperties(prefix = "db")：按前缀绑定成一个对象
    record DbProps(String host, String url, String password) {}
```

#### 第 6 段 · 原文件第 48～50 行

```java
    static DbProps bindDb(Map<String, String> m) {
        return new DbProps(m.get("db.host"), m.get("db.url"), m.get("db.password"));
    }
```

#### 第 7 段 · 原文件第 52～55 行

```java
    public static void main(String[] args) {
        Map<String, String> dev = load("dev", Map.of());
        System.out.println("dev  : port=" + dev.get("server.port") + " log=" + dev.get("log.level"));
        System.out.println("       " + bindDb(dev));
```

#### 第 8 段 · 原文件第 57～59 行

```java
        Map<String, String> prod = load("prod", Map.of());
        System.out.println("prod : port=" + prod.get("server.port") + " log=" + prod.get("log.level"));
        System.out.println("       url=" + prod.get("db.url"));
```

#### 第 9 段 · 原文件第 61～64 行

```java
        // 线上真实做法：密码走环境变量，端口用命令行临时改
        Map<String, String> real = load("prod", Map.of("DB_HOST", "10.0.0.9", "DB_PWD", "***"), "--server.port=9000");
        System.out.println("prod+env+args : port=" + real.get("server.port"));
        System.out.println("       " + bindDb(real));
```

#### 第 10 段 · 原文件第 66～72 行

```java
        try {
            resolve("jdbc:mysql://${db.port}/app", dev);
        } catch (IllegalStateException e) {
            System.out.println("启动失败：" + e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
dev  : port=8080 log=DEBUG
       DbProps[host=localhost, url=jdbc:mysql://localhost:3306/app, password=未配置]
prod : port=80 log=INFO
       url=jdbc:mysql://10.0.0.8:3306/app
prod+env+args : port=9000
       DbProps[host=10.0.0.9, url=jdbc:mysql://10.0.0.9:3306/app, password=***]
启动失败：缺少配置项 db.port
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
application.yml:      server.port: 8080
application-prod.yml: server.port: 80
启动：java -jar app.jar --spring.profiles.active=prod --server.port=9000
最终端口是？
```

- A. 8080
- B. 80
- C. 9000

<details><summary>答案与解析</summary>

**正确答案：C**。命令行参数优先级最高，覆盖 profile 文件和默认文件。

</details>

### 2. 看代码，猜输出

```python
@Value("${db.pwd:未配置}")
private String pwd;
// 所有配置源里都没有 db.pwd
```

- A. pwd 是 null
- B. 启动报错
- C. pwd 是 "未配置"

<details><summary>答案与解析</summary>

**正确答案：C**。冒号后面是默认值。没有默认值又找不到配置时才会启动失败。

</details>

### 3. 先作答

环境变量 SPRING_DATASOURCE_PASSWORD 会被绑定到哪个配置项？

- A. 不会生效，名字对不上
- B. spring.datasource.password

<details><summary>答案与解析</summary>

**正确答案：B**。宽松绑定：大写转小写、下划线转点。容器部署就靠这个注入密码。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Spring Boot 配置加载优先级？</summary>

命令行参数 &gt; 系统属性 &gt; 环境变量 &gt; application-{profile}.yml &gt; application.yml，高的覆盖低的同名配置。

</details>

<details><summary>2. @Value 和 @ConfigurationProperties 怎么选？</summary>

零散值用 @Value；一组配置用 @ConfigurationProperties，类型安全、能加校验、有 IDE 提示。

</details>

<details><summary>3. 数据库密码应该放在哪？</summary>

不进 Git。yml 只写占位符，用环境变量、配置中心或 K8s Secret 注入。

</details>

## 动手任务

在示例基础上改出 `AppConfig.java`：① 加一个 `test` 环境，`db.host=test-db`、`log.level=WARN`；② 如果 profile 是 prod 且 `db.password` 等于"未配置"，直接抛异常提示"生产环境必须配置密码"（fail fast）；③ 依次打印 dev、test、prod 三个环境的加载结果。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 Spring Boot 配置文件和 Profile。请扮演面试官，围绕"配置优先级、多环境切换、敏感配置管理"连续追问我 3 个问题，一次只问一个，等我回答后再点评并指出遗漏，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 36 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day035](../Day035/README.md) ｜ [总目录](../INDEX.md) ｜ [Day037 →](../Day037/README.md)
