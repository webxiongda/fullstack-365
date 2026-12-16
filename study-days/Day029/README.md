# Day 029 · Maven 依赖与多模块

> 第 5 周 · Java 工程化与 Spring Boot 入门 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-18（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：看懂 pom.xml 的坐标、依赖和 scope，能用"最短路径优先、先声明优先"解释并解决依赖冲突

**为什么值得学**：Spring Boot 项目第一步就是写 pom.xml；线上 NoSuchMethodError 多半是依赖冲突，"Maven 依赖冲突怎么解决"是一面高频题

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
- `node study-days/day.js 29`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 29 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 29 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 29 天：Maven 依赖与多模块」，阶段目标：看懂 pom.xml 的坐标、依赖和 scope，能用"最短路径优先、先声明优先"解释并解决依赖冲突。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Maven 依赖冲突的仲裁规则？
2. dependencyManagement 和 dependencies 的区别？
3. provided 和 compile 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| classpath | JVM 找类和 jar 的路径列表，类似 Node 解析 node_modules 的查找路径 |
| jar | Java 的打包文件（zip 格式），装着编译好的 .class，类似一个 npm 包的 dist |
| 容器 | 运行你程序的外部环境，如 Tomcat 服务器，它自带一部分 jar |
| NoSuchMethodError | 运行时找不到某个方法：编译用的高版本有，运行时装的低版本没有 |
| spring-jcl | Spring 自带的日志门面适配包，示例里演示怎么把它排除掉 |
| BFS | 广度优先遍历：一层一层往下走，先处理离根近的节点 |

#### 核心讲解

先说结论：**Maven ≈ npm + package.json**，但有一个关键差别：npm 的 node_modules 可以嵌套装同一个包的多个版本，Java 的 classpath 上**同一个包只能有一个版本**，所以 Maven 必须"仲裁"选一个。

| Maven | 是什么 | 前端类比 |
| --- | --- | --- |
| pom.xml | 项目描述文件 | package.json |
| 坐标 GAV | groupId:artifactId:version | @scope/name@version |
| 本地仓库 ~/.m2/repository | 下载过的 jar 缓存 | pnpm store |
| 中央仓库 / 阿里云镜像 | 远程下载源 | npm registry / npmmirror |
| 私服 Nexus | 公司内部仓库 | 私有 npm registry |

**坐标**：groupId 是组织（倒写域名，如 `org.springframework`），artifactId 是项目名，version 是版本。版本带 `-SNAPSHOT` 表示开发中的快照，每次构建可能拉到新内容；正式版本发布后不可覆盖。

**scope 决定依赖在哪个阶段可见**：

| scope | 编译 | 测试 | 打包运行 | 典型例子 |
| --- | --- | --- | --- | --- |
| compile（默认） | ✔ | ✔ | ✔ | spring-web |
| provided | ✔ | ✔ | ✘ 不打进包 | servlet-api（运行时 Tomcat 容器自带）、lombok（只在编译期生成代码，运行时根本用不到） |
| runtime | ✘ | ✔ | ✔ | mysql 驱动 |
| test | ✘ | ✔ | ✘ | junit（≈ devDependencies） |

provided 的本意是"运行时别人会提供"，所以不用打包。lombok 用它的理由不同：lombok 是编译期的注解处理器，编译完 getter / setter 已经写进 .class，运行时不再需要 lombok，同样不该打进 jar。

**传递依赖与冲突仲裁**：你依赖 A，A 依赖 B，B 会被自动带进来。两条路径带来同一个包的不同版本时：

- **最短路径优先**：离项目越近（深度越小）的版本胜出。所以想用某个版本，最简单的办法是在自己的 pom 里直接声明它。
- **路径一样长，先声明优先**：pom 里写在前面的那条路径胜出。
- **dependencyManagement 锁版本**：只声明版本、不引入依赖，子模块和传递依赖都用这个版本。Spring Boot 的 parent 就是靠它统一了几百个库的版本（≈ pnpm overrides）。
- **exclusions**：把某条路径带来的包直接排除掉。

**冲突为什么可怕**：编译时你用的是 2.17 的新方法，运行时被仲裁成 2.15，方法不存在，直到调用那一刻才抛 `NoSuchMethodError`。排查用 `mvn dependency:tree -Dincludes=com.fasterxml.jackson.core`，或 IDEA 的 Maven Helper 插件。

```
<dependencyManagement>          <!-- 只锁版本，不引入 -->
  <dependencies>
    <dependency>
      <groupId>com.fasterxml.jackson.core</groupId>
      <artifactId>jackson-databind</artifactId>
      <version>2.17.0</version>
    </dependency>
  </dependencies>
</dependencyManagement>
<dependencies>
  <dependency>
    <groupId>org.springframework</groupId>
    <artifactId>spring-web</artifactId>
    <exclusions>                  <!-- 排除它带来的日志包 -->
      <exclusion>
        <groupId>org.springframework</groupId>
        <artifactId>spring-jcl</artifactId>
      </exclusion>
    </exclusions>
  </dependency>
  <dependency>
    <groupId>org.projectlombok</groupId>
    <artifactId>lombok</artifactId>
    <scope>provided</scope>
  </dependency>
</dependencies>
```

下面的代码用纯 JDK 模拟了 Maven 的仲裁过程：按层遍历依赖树，先到的版本占坑，后到的被忽略。

**面试这样答：**Maven 用 GAV 坐标定位依赖，scope 控制依赖在编译、测试、运行哪个阶段可见。因为 classpath 上同一个包只能有一个版本，传递依赖冲突时 Maven 按"最短路径优先、路径相同先声明优先"仲裁。项目里我会用 dependencyManagement 统一锁版本，用 exclusions 排除问题依赖，出了 NoSuchMethodError 就用 dependency:tree 查是哪条路径带进来的低版本。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniMaven.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 29        # 打开这一天
node study-days/day.js 29 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniMaven.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～8 行

```java
public class MiniMaven {
    // 一个依赖：坐标 groupId:artifactId:version + scope + 它自己的依赖（传递依赖）
    record Dep(String g, String a, String v, String scope, List<Dep> kids) {
        String key() { return g + ":" + a; } // 判断"是不是同一个包"只看 g:a，不看版本
        public String toString() { return a + ":" + v + " (" + scope + ")"; }
    }
```

#### 第 3 段 · 原文件第 10～13 行

```java
    static Dep dep(String coord, String scope, Dep... kids) {
        String[] p = coord.split(":");
        return new Dep(p[0], p[1], p[2], scope, List.of(kids));
    }
```

#### 第 4 段 · 原文件第 15 行

```java
    record Node(Dep dep, int depth, String scope) {}
```

#### 第 5 段 · 原文件第 17～32 行

```java
    // 按层（BFS）解析：离项目近的先占坑 = 最短路径优先；同一层按声明顺序 = 先声明优先
    static Map<String, Node> resolve(List<Dep> direct, Set<String> exclusions) {
        Map<String, Node> chosen = new LinkedHashMap<>();
        Deque<Node> queue = new ArrayDeque<>();
        direct.forEach(d -> queue.add(new Node(d, 1, d.scope())));
        while (!queue.isEmpty()) {
            Node n = queue.poll();
            Dep d = n.dep();
            if (exclusions.contains(d.key())) {
                System.out.println("排除 " + d.key() + "（exclusions）");
                continue;
            }
            Node old = chosen.get(d.key());
            if (old != null) {
                if (!old.dep().v().equals(d.v()))
                    System.out.println("冲突 " + d.a() + "：保留 " + old.dep().v() + "（深度 " + old.depth()
```

#### 第 6 段 · 原文件第 33～41 行

```java
                            + "），忽略 " + d.v() + "（深度 " + n.depth() + "）");
                continue;
            }
            chosen.put(d.key(), n);
            // test 依赖的传递依赖也只在测试时可见
            for (Dep k : d.kids()) queue.add(new Node(k, n.depth() + 1, n.scope().equals("test") ? "test" : k.scope()));
        }
        return chosen;
    }
```

#### 第 7 段 · 原文件第 43～52 行

```java
    public static void main(String[] args) {
        Dep jcl = dep("org.springframework:spring-jcl:6.1.0", "compile");
        Dep core = dep("org.springframework:spring-core:6.1.0", "compile", jcl);
        Dep jackson215 = dep("com.fasterxml.jackson.core:jackson-databind:2.15.0", "compile");
        Dep web = dep("org.springframework:spring-web:6.1.0", "compile", core, jackson215);
        Dep jackson217 = dep("com.fasterxml.jackson.core:jackson-databind:2.17.0", "compile");
        Dep guava = dep("com.google.guava:guava:33.0.0", "compile", dep("com.google.guava:failureaccess:1.0.2", "compile"));
        Dep caffeine = dep("com.github.ben-manes:caffeine:3.1.8", "compile", dep("com.google.guava:failureaccess:1.0.1", "compile"));
        Dep lombok = dep("org.projectlombok:lombok:1.18.30", "provided");
        Dep junit = dep("org.junit.jupiter:junit-jupiter:5.10.0", "test", dep("org.opentest4j:opentest4j:1.3.0", "compile"));
```

#### 第 8 段 · 原文件第 54～56 行

```java
        // 相当于 pom.xml 里 <dependencies> 的声明顺序
        List<Dep> pom = List.of(web, jackson217, guava, caffeine, lombok, junit);
        Map<String, Node> result = resolve(pom, Set.of("org.springframework:spring-jcl"));
```

#### 第 9 段 · 原文件第 58～65 行

```java
        System.out.println("--- 最终依赖 ---");
        result.values().forEach(n -> System.out.println("深度 " + n.depth() + "  " + n.dep().a() + ":" + n.dep().v() + " (" + n.scope() + ")"));
        System.out.println("--- 打进 jar 的 ---");
        result.values().stream().filter(n -> n.scope().equals("compile"))
                .forEach(n -> System.out.print(n.dep().a() + " "));
        System.out.println();
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
冲突 jackson-databind：保留 2.17.0（深度 1），忽略 2.15.0（深度 2）
冲突 failureaccess：保留 1.0.2（深度 2），忽略 1.0.1（深度 2）
排除 org.springframework:spring-jcl（exclusions）
--- 最终依赖 ---
深度 1  spring-web:6.1.0 (compile)
深度 1  jackson-databind:2.17.0 (compile)
深度 1  guava:33.0.0 (compile)
深度 1  caffeine:3.1.8 (compile)
深度 1  lombok:1.18.30 (provided)
深度 1  junit-jupiter:5.10.0 (test)
深度 2  spring-core:6.1.0 (compile)
深度 2  failureaccess:1.0.2 (compile)
深度 2  opentest4j:1.3.0 (test)
--- 打进 jar 的 ---
spring-web jackson-databind guava caffeine spring-core failureaccess
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
项目 → A → C:1.0
项目 → B → D → C:2.0
最终用哪个 C？
```

- A. C:1.0
- B. C:2.0
- C. 两个都打进 jar

<details><summary>答案与解析</summary>

**正确答案：A**。最短路径优先：C:1.0 深度 2，C:2.0 深度 3。classpath 上同一个包只能有一个版本。

</details>

### 2. 先作答

pom 里先声明 guava（带 failureaccess:1.0.2），后声明 caffeine（带 failureaccess:1.0.1），两者深度相同。用哪个？

- A. 1.0.2
- B. 1.0.1
- C. 取更高的版本

<details><summary>答案与解析</summary>

**正确答案：A**。路径一样长时先声明优先。Maven 不会自动选高版本，这一点和直觉不同。

</details>

### 3. 先作答

lombok 应该用哪个 scope？

- A. compile
- B. provided
- C. test

<details><summary>答案与解析</summary>

**正确答案：B**。lombok 只在编译期生成代码，运行时不需要。provided 表示"参与编译、不打进包"，正好符合；它不是容器提供的，只是运行时用不到。

</details>

### 4. 先作答

父 pom 的 dependencyManagement 里声明了 jackson 2.17.0，子模块的 dependencies 里没写 jackson。子模块会引入 jackson 吗？

- A. 会
- B. 不会

<details><summary>答案与解析</summary>

**正确答案：B**。dependencyManagement 只管版本，不引入依赖。子模块要用还得在 dependencies 里写（可以不写版本）。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Maven 依赖冲突的仲裁规则？</summary>

最短路径优先；路径长度相同时先声明优先。可以用 dependencyManagement 锁版本或 exclusions 排除。

</details>

<details><summary>2. dependencyManagement 和 dependencies 的区别？</summary>

dependencyManagement 只声明版本不引入；dependencies 真正引入依赖，没写版本时用 dependencyManagement 里的版本。

</details>

<details><summary>3. provided 和 compile 的区别？</summary>

都参与编译；provided 运行时由容器或环境提供，不打进包，compile 会打进包。

</details>

## 动手任务

① 本机执行 `mvn -v`，没有就 `brew install maven`。② 到 `start.spring.io` 生成一个只勾 Spring Web 的项目，执行 `mvn dependency:tree > tree.txt`，找出 jackson-databind 是从哪条路径进来的。③ 在 pom 里直接声明一个不同版本的 jackson-databind，再看 tree.txt 有什么变化。交付：tree.txt 和一句话结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 Maven 依赖管理。请出 3 道依赖冲突的情景题（给出依赖树，问最终用哪个版本、为什么），一次一道。我回答后你点评，答错时只给提示让我再想一次，不要直接说答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 29 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day028](../Day028/README.md) ｜ [总目录](../INDEX.md) ｜ [Day030 →](../Day030/README.md)
