# Day 303 · 堆与 TopK：数组第 K 大

> 第 44 周 · 算法专题（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-19（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握堆求 TopK：维护大小为 K 的小顶堆，时间 O(n log K)，能说清和全排序的取舍

**为什么值得学**：TopK 是 C 端榜单/热搜高频题，也是堆的典型应用；面试常问数据量大时怎么选

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 求第 K 大为什么用小顶堆？
2. 堆 TopK 的时间/空间复杂度？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 小顶堆 | 堆顶是最小值，适合保留最大的 K 个 |
| TopK | 从 n 个数里找最大/最小的 K 个 |
| O(n log K) | 每个元素进堆一次，堆大小不超过 K |
| 快速选择 | 用 partition 平均 O(n) 找第 K 大，但最坏 O(n²) |

**结论**：数据量大、K 小，用大小为 K 的小顶堆；数据量小或需要完整排序，直接排序。堆的取舍是 O(n log K) 时间 + O(K) 空间。

#### 1. 小顶堆求第 K 大

遍历数组，元素入堆；堆大小超过 K 就弹出堆顶（当前最小的）。遍历完堆顶就是第 K 大，堆里就是最大的 K 个。

#### 2. 为什么不是大顶堆

大顶堆要存全部 n 个元素，空间 O(n)；小顶堆只存 K 个，空间 O(K)。求最小 K 个则反过来用大顶堆。

#### 3. 常见坑

- K 大于数组长度或 K<=0。
- 求第 K 大用了大顶堆，空间变大。
- 数据流场景要持续维护堆，不是一次性。

**面试这样答：**TopK 用大小为 K 的小顶堆，遍历元素入堆，超过 K 就弹堆顶；时间 O(n log K)，空间 O(K)。数据量小可以直接排序；数据流场景堆可以持续维护。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day303Heap.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 303        # 打开这一天
node study-days/day.js 303 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day303Heap.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.PriorityQueue;
```

#### 第 2 段 · 原文件第 3～11 行

```java
public class Day303Heap {
    static int kthLargest(int[] a, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : a) {
            heap.add(x);
            if (heap.size() > k) heap.poll();
        }
        return heap.peek();
    }
```

#### 第 3 段 · 原文件第 13～19 行

```java
    public static void main(String[] args) {
        int[] a = {3, 2, 1, 5, 6, 4};
        System.out.println("k=2 -> " + kthLargest(a, 2));
        System.out.println("k=3 -> " + kthLargest(a, 3));
        System.out.println("top3: 6,5,4");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
k=2 -> 5
k=3 -> 4
top3: 6,5,4
```

## 自测题（先作答，再点开答案）

### 1. 先作答

求第 K 大，应该维护什么堆？

- A. 大小为 K 的大顶堆
- B. 大小为 K 的小顶堆
- C. 大小为 n 的小顶堆

<details><summary>答案与解析</summary>

**正确答案：B**。小顶堆堆顶是 K 个最大元素里最小的，也就是第 K 大。

</details>

### 2. 先作答

堆求 TopK 的时间复杂度？

- A. O(n)
- B. O(n log K)
- C. O(n log n)

<details><summary>答案与解析</summary>

**正确答案：B**。每个元素入堆 O(log K)，共 n 个。

</details>

### 3. 先作答

数据流持续求 TopK，最适合？

- A. 每次全排序
- B. 持续维护大小为 K 的堆
- C. 存全部数据到数组

<details><summary>答案与解析</summary>

**正确答案：B**。堆可以增量维护，不用每次重算。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 求第 K 大为什么用小顶堆？</summary>

小顶堆只保留最大的 K 个，堆顶是其中最小的，即第 K 大；空间 O(K)。

</details>

<details><summary>2. 堆 TopK 的时间/空间复杂度？</summary>

时间 O(n log K)，空间 O(K)。

</details>

## 动手任务

1. 手写 TopK，跑 K=1、K=n、K 越界三种情况。
2. 做 347 前 K 个高频元素，结合哈希 + 堆。
3. 口述和快速选择的取舍。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。让我先讲堆大小和复杂度，再写 TopK；只追问 K 越界、数据流和与排序的取舍。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 303 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day302](../Day302/README.md) ｜ [总目录](../INDEX.md) ｜ [Day304 →](../Day304/README.md)
