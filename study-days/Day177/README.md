# Day 177 · 文件上传与异步解析任务

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-15（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：实现"上传 → 校验 → 去重 → 返回 202 → 后台解析 → 前端轮询状态"的知识库文件上传，并说清直传 OSS、分片上传和解析状态机

**为什么值得学**：知识库产品的第一步就是传文件，上传和解析是 RAG 应用最容易出线上问题的环节（大文件超时、重复解析、解析失败无提示），也是全栈面试常见实操题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 知识库上传接口做哪几件事？
2. 解析失败怎么处理？
3. 什么时候用前端直传 OSS？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| multipart/form-data | 浏览器上传文件用的请求格式，Spring 用 MultipartFile 接收 |
| 202 Accepted | "收到了，正在处理"，适合解析这种耗时任务，配合查询状态的接口 |
| 内容哈希去重 | 用 SHA-256 算文件指纹，同一知识库里内容相同的文件不重复解析，也是"秒传"的原理 |
| 预签名 URL | 后端签一个有时效的上传地址，前端直接把文件传到 OSS，不经过业务服务器 |
| 魔数 | 文件开头的几个固定字节，比如 PDF 以 %PDF 开头，比看后缀更可靠 |

#### 1. 上传接口只做四件事

校验（类型、大小、文件名）→ 按知识库 + SHA-256 去重 → 落库 pending → 投递解析任务，然后立刻返回 **202** 和 file_id。解析、切片、向量化放在 Worker 里，状态机是 `pending → parsing → ready / failed`，前端轮询或订阅状态。

#### 2. 两种上传架构

|  | 经后端中转（今天代码） | 前端直传 OSS |
| --- | --- | --- |
| 流程 | 浏览器 → Nginx → Java → 存储 | 后端签预签名 URL → 浏览器直传 OSS → 回调通知后端 |
| 优点 | 简单，校验都在后端 | 大文件不占业务服务器带宽和连接 |
| 缺点 | 大文件占连接，要调上传大小和超时 | 多一步签名，回调要验签，校验放到 Worker |
| 适合 | 20MB 以内文档 | 上百 MB 的大文件、视频 |

#### 3. 解析失败和重试

- 失败状态写 `failed` 并落库错误码和可操作的提示（如"扫描件需要 OCR"）。
- 支持重新解析；解析任务必须**幂等**：重试前先删旧切片和旧向量，避免重复数据。
- 校验看后缀不够，要读开头魔数；读取时最多读 `MAX_BYTES + 1` 字节，避免把超大文件整个读进内存。

今天代码模拟：首次上传返回 202 pending，解析后变 ready；重复上传同一内容返回 dedup:true 复用 f_1；exe 返回 415；超 4KB 返回 413；解析失败落 failed。

**面试这样答：**上传接口只做四件事：校验类型（后缀 + 魔数）、大小、文件名 → 按知识库 + SHA-256 去重 → 落库 pending → 投递解析任务 → 返回 202 和 file_id。解析、切片、向量化放 Worker，状态机 pending → parsing → ready / failed；失败落错误码支持重试，解析任务幂等，重试前删旧切片。大文件用预签名 URL 前端直传 OSS。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day177Upload.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 177        # 打开这一天
node study-days/day.js 177 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day177Upload.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
public class Day177Upload {
    static Map<String, String> hashToId = new LinkedHashMap<>();
    static Map<String, String> status = new LinkedHashMap<>();
    static int seq = 0;
```

#### 第 3 段 · 原文件第 8～20 行

```java
    static String upload(String name, String content) {
        if (name.endsWith(".exe")) return "415 UNSUPPORTED_MEDIA_TYPE";
        if (content.length() > 4096) return "413 PAYLOAD_TOO_LARGE";
        String hash = Integer.toHexString(content.hashCode());
        if (hashToId.containsKey(hash)) {
            String id = hashToId.get(hash);
            return "202 {file_id:" + id + ", status:" + status.get(id) + ", dedup:true}";
        }
        String id = "f_" + (++seq);
        hashToId.put(hash, id);
        status.put(id, "pending");
        return "202 {file_id:" + id + ", status:pending, dedup:false}";
    }
```

#### 第 4 段 · 原文件第 22～31 行

```java
    static void parse(String id, boolean ok) {
        status.put(id, "parsing");
        if (ok) {
            status.put(id, "ready");
            System.out.println("worker: " + id + " -> ready, chunks=2");
        } else {
            status.put(id, "failed");
            System.out.println("worker: " + id + " -> failed, error=OCR_TIMEOUT");
        }
    }
```

#### 第 5 段 · 原文件第 33～42 行

```java
    public static void main(String[] args) {
        System.out.println("upload 1: " + upload("报销.md", "发票需在 30 天内提交"));
        parse("f_1", true);
        System.out.println("upload 2: " + upload("报销-副本.md", "发票需在 30 天内提交"));
        System.out.println("upload 3: " + upload("setup.exe", "MZ"));
        System.out.println("upload 4: " + upload("big.txt", "x".repeat(5000)));
        System.out.println("upload 5: " + upload("合同.pdf", "%PDF-1.4 scanned"));
        parse("f_2", false);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
upload 1: 202 {file_id:f_1, status:pending, dedup:false}
worker: f_1 -> ready, chunks=2
upload 2: 202 {file_id:f_1, status:ready, dedup:true}
upload 3: 415 UNSUPPORTED_MEDIA_TYPE
upload 4: 413 PAYLOAD_TOO_LARGE
upload 5: 202 {file_id:f_2, status:pending, dedup:false}
worker: f_2 -> failed, error=OCR_TIMEOUT
```

## 自测题（先作答，再点开答案）

### 1. 先作答

上传"报销-副本.md"（内容和第一次相同）返回什么？

- A. 409 文件已存在
- B. 202 {file_id:f_2, status:pending}
- C. 202 {file_id:f_1, status:ready, dedup:true}

<details><summary>答案与解析</summary>

**正确答案：C**。按内容哈希去重，返回已有 file_id 和当前状态，不重复解析。

</details>

### 2. 先作答

上传 setup.exe 和 5KB 的 big.txt，状态码分别是？

- A. 415 和 413
- B. 400 和 400
- C. 413 和 415

<details><summary>答案与解析</summary>

**正确答案：A**。不支持的类型 415，超过大小上限 413。

</details>

### 3. 先作答

解析任务重试前为什么要先删旧切片和旧向量？

- A. 让日志更好看
- B. 保证幂等，避免重复解析产生重复切片和重复召回
- C. 数据库不支持更新

<details><summary>答案与解析</summary>

**正确答案：B**。重试时如果不清旧数据，同一文档会出现重复片段，检索结果变差。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 知识库上传接口做哪几件事？</summary>

校验类型（后缀 + 魔数）、大小、文件名 → 按知识库 + SHA-256 去重 → 落库 pending → 投递解析任务 → 返回 202 和 file_id。

</details>

<details><summary>2. 解析失败怎么处理？</summary>

状态改 failed 并落库错误码和可操作的提示；支持重新解析；解析任务幂等，重试前先删旧切片和向量。

</details>

<details><summary>3. 什么时候用前端直传 OSS？</summary>

大文件（上百 MB）时，后端签预签名 URL，浏览器直传并分片、断点续传，避免占用业务服务器带宽和连接。

</details>

## 动手任务

1. 运行代码，把 big.txt 的内容改成 4000 字符，观察状态码变化。
2. 把 parse("f_1", false) 改成失败，观察 dedup 返回的状态。
3. 画出上传解析状态机 pending → parsing → ready / failed。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是全栈面试官。一次问一个问题：上传接口做哪几件事、202 为什么适合解析、去重怎么做、解析失败和重试怎么保证幂等、直传 OSS 怎么设计。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 177 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day176](../Day176/README.md) ｜ [总目录](../INDEX.md) ｜ [Day178 →](../Day178/README.md)
