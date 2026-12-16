# Day 289 · 文件存储与 CDN

> 第 42 周 · 系统设计（下） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-05（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计文件上传下载系统，讲清客户端直传对象存储、分片上传、断点续传、秒传和 CDN 加速

**为什么值得学**：知识库要上传几百 MB 的 PDF，"大文件上传怎么做"前后端都会问；CDN 缓存和防盗链是高级前端也必须懂的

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
- `node study-days/day.js 289`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 289 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 289 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 289 天：文件存储与 CDN」，阶段目标：能设计文件上传下载系统，讲清客户端直传对象存储、分片上传、断点续传、秒传和 CDN 加速。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 大文件上传的完整方案？
2. 秒传的原理？
3. CDN 缓存怎么设计？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| STS 临时凭证 | 云厂商发的短期上传密钥，几分钟后自动失效，可以放心给前端直传 |
| 魔数 | 文件开头几个固定字节，标明真实类型，比如 PNG 开头是 89 50 4E 47 |
| MQ | 消息队列：生产者丢消息，消费者异步处理，像一个持久化的任务队列 |
| Referer 防盗链 | 看请求头 Referer 是哪个网站发起的，不是自家页面就拒绝 |
| 冷热分层 | 常访问的文件放标准存储，久不访问的自动转低频或归档，省钱 |

**结论**：文件**不经过业务服务器**，客户端拿临时凭证**直传对象存储**（OSS / S3）；大文件**切片**上传，服务端记住哪些片传过了实现**断点续传**；整文件哈希相同就**秒传**；下载走 **CDN**。

**① 需求澄清**：功能：上传文档（最大 1 GB）、图片；断点续传；同一文件不重复存；下载和在线预览；私有文件只有有权限的人能下载。非功能：上传不占业务服务器带宽；下载就近、快。

**② 容量估算**：日活 100 万，5% 的人每天上传 2 个文件、平均 10 MB → 10 万个文件 / 天、约 1 TB / 天，一年约 365 TB，必须用对象存储。读写比 10:1 → 下载约 10 TB / 天，平均约 0.9 Gbps，晚高峰再乘 3，靠 CDN 承接，回源流量只占一小部分。

**③ 核心架构**：

1. 客户端算文件哈希 → 调业务服务 `prepare`：秒传判断、返回 uploadId 和每个分片的**预签名 URL**（或 STS 临时凭证）。
2. 客户端用预签名 URL **并发直传分片**到 OSS（分片上传 multipart upload）。
3. 全部传完调 `complete`，OSS 合并，业务服务记录文件元数据，发 MQ 触发后续解析、切片、向量化。
4. 下载：私有文件由业务服务鉴权后生成**带过期时间的签名 URL**，经 CDN 访问；公开静态资源直接走 CDN。

**④ 数据模型**：

```
file(id, sha256 UNIQUE, size, oss_key, ref_count, status)   -- 物理文件，按哈希只存一份
user_file(id, user_id, tenant_id, file_id, name, folder_id)  -- 用户看到的文件，指向物理文件
upload_task(upload_id, sha256, chunk_size, total, done_parts, expire_at)
```

秒传的本质是**引用计数**：第二个人上传同样的文件，只新增一条 user_file，ref_count + 1；删除时减一，归零才真正删物理文件。

**⑤ 关键流程**：

| 环节 | 做法 | 坑 |
| --- | --- | --- |
| 算哈希 | 前端 Web Worker 里分块增量计算，不卡主线程 | 1 GB 全量算要几十秒，可先用"抽样哈希"（头、尾、中间各取一段）快速判断，再补全量 |
| 分片 | `file.slice` 切成 5～10 MB，并发 3～6 个 | 并发太高会被浏览器同域名连接数限制，还会挤占其他请求 |
| 断点续传 | 重新 prepare，服务端返回缺失分片列表，只传缺的 | uploadId 要设过期时间，定期清理未完成的分片，否则一直占存储 |
| 合并校验 | 合并后重算哈希，和客户端上报的一致才算成功 | 示例中断在第 3 片，续传只补 [3, 4]，合并后校验通过 |

**CDN 要点**：文件名带内容哈希（比如 `app.3f9a.js`），就可以设置很长的 `Cache-Control: max-age`，更新时换文件名，不用刷新 CDN；不带哈希的文件更新后要主动刷新，大促前可以预热。防盗链用 Referer 白名单或 URL 签名 + 过期时间。

**⑥ 扩展与瓶颈**：

- **秒传安全**：只凭哈希就能"秒传"，攻击者拿到别人文件的哈希就能把文件挂到自己名下。防护：秒传时服务端随机要求客户端上传几段指定位置的字节，证明他真的有这个文件。
- **文件安全**：校验文件头的魔数而不只看扩展名；限制大小；异步病毒扫描；用户上传的 HTML / SVG 放独立域名，防 XSS。
- **成本**：按访问频率做冷热分层（标准 → 低频 → 归档），生命周期规则自动迁移。

**⑦ 面试追问**：为什么不让文件经过 Java 服务？（1 GB 文件会长时间占用服务器带宽和线程，扩容也贵；直传让 OSS 承担流量，服务端只发凭证。）预签名 URL 泄露了怎么办？（有效期设短，比如 15 分钟，只允许指定 key 和方法。）

**面试这样答：**"文件上传我用客户端直传对象存储：前端在 Web Worker 里算文件哈希，先调 prepare 接口，哈希已存在就秒传，只加一条用户文件记录和引用计数；不存在就返回 uploadId 和各分片的预签名 URL，前端切 5～10 MB 一片并发直传 OSS。断网后重新 prepare，服务端返回缺失的分片，只补传缺的。全部完成后合并并校验哈希，再发 MQ 做解析。下载时鉴权生成带过期时间的签名 URL，走 CDN，静态资源用内容哈希命名、长缓存。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ChunkUpload.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 289        # 打开这一天
node study-days/day.js 289 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ChunkUpload.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
```

#### 第 2 段 · 原文件第 5～9 行

```java
// 大文件上传：整文件哈希做秒传 → 切片上传 → 服务端记录已传分片实现断点续传 → 合并后校验哈希
public class ChunkUpload {
    static final int CHUNK = 8;                                    // 演示用 8 字节一片，生产上 5～10 MB
    static final Map<String, String> fileStore = new HashMap<>();  // 哈希 → 对象存储路径（已存在的文件）
    static final Map<String, TreeMap<Integer, byte[]>> parts = new HashMap<>(); // 上传中的分片
```

#### 第 3 段 · 原文件第 11～16 行

```java
    static String sha256(byte[] data) throws Exception {
        byte[] d = MessageDigest.getInstance("SHA-256").digest(data);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 6; i++) sb.append(String.format("%02x", d[i])); // 演示只取前 12 位，生产用完整 64 位
        return sb.toString();
    }
```

#### 第 4 段 · 原文件第 18～25 行

```java
    // 第一步：客户端先报哈希，服务端回答"秒传"或"还缺哪些分片"
    static List<Integer> prepare(String hash, int total) {
        if (fileStore.containsKey(hash)) return List.of();         // 秒传：别人传过同样的文件
        Set<Integer> done = parts.computeIfAbsent(hash, k -> new TreeMap<>()).keySet();
        List<Integer> missing = new ArrayList<>();
        for (int i = 0; i < total; i++) if (!done.contains(i)) missing.add(i);
        return missing;
    }
```

#### 第 5 段 · 原文件第 27 行

```java
    static void uploadPart(String hash, int idx, byte[] data) { parts.get(hash).put(idx, data); }
```

#### 第 6 段 · 原文件第 29～35 行

```java
    static boolean merge(String hash) throws Exception {
        var buf = new java.io.ByteArrayOutputStream();
        for (byte[] p : parts.get(hash).values()) buf.write(p);       // TreeMap 保证按分片序号拼接
        boolean ok = sha256(buf.toByteArray()).equals(hash);         // 合并后重新算哈希，防止分片损坏
        if (ok) { fileStore.put(hash, "oss://kb/" + hash); parts.remove(hash); }
        return ok;
    }
```

#### 第 7 段 · 原文件第 37～41 行

```java
    public static void main(String[] args) throws Exception {
        byte[] file = "Fullstack365-system-design-notes-v1".getBytes(StandardCharsets.UTF_8);
        int total = (file.length + CHUNK - 1) / CHUNK;               // 向上取整
        String hash = sha256(file);
        System.out.println("文件 " + file.length + " 字节，切成 " + total + " 片，哈希 " + hash);
```

#### 第 8 段 · 原文件第 43～52 行

```java
        List<Integer> todo = prepare(hash, total);
        System.out.println("第一次 prepare，需要上传：" + todo);
        for (int i : todo) {
            if (i == 3) { System.out.println("上传第 3 片时断网了"); break; }
            uploadPart(hash, i, Arrays.copyOfRange(file, i * CHUNK, Math.min(file.length, (i + 1) * CHUNK)));
        }
        todo = prepare(hash, total);                                   // 恢复网络后重新问一次
        System.out.println("断点续传，只需补传：" + todo);
        for (int i : todo) uploadPart(hash, i, Arrays.copyOfRange(file, i * CHUNK, Math.min(file.length, (i + 1) * CHUNK)));
        System.out.println("合并校验：" + (merge(hash) ? "通过，存到 " + fileStore.get(hash) : "失败"));
```

#### 第 9 段 · 原文件第 54～59 行

```java
        // 另一个用户上传同一份文件：哈希相同，直接秒传
        System.out.println("同文件再传：" + (prepare(hash, total).isEmpty() ? "秒传，0 字节上传" : "需要上传"));
        byte[] other = "Fullstack365-system-design-notes-v2".getBytes(StandardCharsets.UTF_8);
        System.out.println("改了 1 个字的文件：哈希 " + sha256(other) + "，需要上传 " + prepare(sha256(other), total));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
文件 35 字节，切成 5 片，哈希 930e6bae5c93
第一次 prepare，需要上传：[0, 1, 2, 3, 4]
上传第 3 片时断网了
断点续传，只需补传：[3, 4]
合并校验：通过，存到 oss://kb/930e6bae5c93
同文件再传：秒传，0 字节上传
改了 1 个字的文件：哈希 1484abcb6574，需要上传 [0, 1, 2, 3, 4]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

用户上传 1 GB 文件，为什么推荐直传 OSS 而不是先传到 Java 服务？

- A. OSS 会自动压缩
- B. 直传不需要鉴权
- C. Java 不能处理二进制
- D. 避免长时间占用业务服务器带宽和线程，OSS 承担流量更便宜、更好扩展

<details><summary>答案与解析</summary>

**正确答案：D**。服务端只负责签发短期凭证和记录元数据。

</details>

### 2. 先作答

示例代码中，上传到第 3 片时断网，恢复后需要补传哪些分片？

- A. [3, 4]
- B. [3]
- C. []
- D. [0, 1, 2, 3, 4]

<details><summary>答案与解析</summary>

**正确答案：A**。服务端记录已完成 0、1、2，续传只需要 3 和 4。

</details>

### 3. 先作答

静态资源用 app.3f9a.js 这种带哈希的文件名，主要好处是？

- A. 文件更小
- B. 可以设很长的缓存时间，更新时换文件名，不用刷新 CDN
- C. 防止被下载
- D. 提高压缩率

<details><summary>答案与解析</summary>

**正确答案：B**。内容变了哈希就变，URL 变了缓存自然失效。

</details>

### 4. 先作答

只要知道文件哈希就能秒传，存在什么风险？

- A. CDN 会失效
- B. 没有风险
- C. 攻击者拿到别人文件的哈希就能把文件据为己有
- D. 哈希会冲突导致文件损坏

<details><summary>答案与解析</summary>

**正确答案：C**。要让客户端证明真的持有文件，比如上传随机指定位置的几段字节。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 大文件上传的完整方案？</summary>

前端算哈希 → prepare 判断秒传 / 返回缺失分片和预签名 URL → 并发直传分片到 OSS → complete 合并并校验哈希 → MQ 异步处理。

</details>

<details><summary>2. 秒传的原理？</summary>

按整文件哈希判断物理文件已存在，只新增用户文件记录并引用计数 + 1，不传任何字节。

</details>

<details><summary>3. CDN 缓存怎么设计？</summary>

静态资源文件名带内容哈希、长 max-age；私有文件用带过期时间的签名 URL；更新不带哈希的文件要刷新，大促前预热。

</details>

## 动手任务

扩展 `ChunkUpload.java`：① 加一个 `ref_count`，第二个用户秒传时 +1，实现 `delete(hash)`，计数归零才从 fileStore 删除 ② 实现"秒传证明"：服务端随机（用固定种子）指定 2 个偏移量，客户端返回这些位置的字节，服务端核对后才允许秒传。运行并贴出输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备文件上传与 CDN 的设计题。请你扮演面试官，题目是"给知识库设计一个支持 1 GB 文件上传和下载的系统"。依次追问：为什么直传、分片大小和并发数怎么定、断点续传服务端存什么、秒传的安全问题、CDN 缓存和防盗链。每次一个问题，答完先点评再追问，不要给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 289 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day288](../Day288/README.md) ｜ [总目录](../INDEX.md) ｜ [Day290 →](../Day290/README.md)
