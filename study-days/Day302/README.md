# Day 302 · 二分查找：搜索旋转排序数组

> 第 44 周 · 算法专题（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-18（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握旋转数组二分：先判断哪一半有序，再决定收缩方向，20 分钟写出无 Bug 版本

**为什么值得学**：二分题看着简单，边界最容易错；大厂一面常考旋转数组、找边界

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
- `node study-days/day.js 302`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 302 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 302 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 302 天：二分查找：搜索旋转排序数组」，阶段目标：掌握旋转数组二分：先判断哪一半有序，再决定收缩方向，20 分钟写出无 Bug 版本。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 旋转数组二分的核心判断？
2. 二分 mid 为什么要防溢出？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 二分查找 | 每次排除一半区间，要求区间有序或局部有序 |
| 旋转数组 | 有序数组被切成两段后拼接，至少一半仍然有序 |
| 收缩方向 | 根据 target 落在有序半区还是无序半区决定 |
| 边界 | left <= right 还是 left < right，取决于区间定义 |

**结论**：旋转数组二分的核心是**先找有序的一半**：如果 nums[left] >>1` 防溢出。找不到返回 -1。

#### 3. 常见坑

- 只判断 target 和 mid，不判断哪半有序。
- 区间开闭混用，导致死循环或漏元素。
- 数组有重复元素时无法二分，需要线性收缩。

**面试这样答：**旋转数组二分先判断 nums[left] 和 nums[mid] 的关系，确定哪半有序；再看 target 是否落在有序半区，决定收缩方向。闭区间写法 left<=right，mid 用无符号右移防溢出，时间 O(log n)。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day302Binary.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 302        # 打开这一天
node study-days/day.js 302 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day302Binary.java
```

### 分段参考（共 2 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～16 行

```java
public class Day302Binary {
    static int search(int[] a, int target) {
        int left = 0, right = a.length - 1;
        while (left <= right) {
            int mid = (left + right) >>> 1;
            if (a[mid] == target) return mid;
            if (a[left] <= a[mid]) {
                if (a[left] <= target && target < a[mid]) right = mid - 1;
                else left = mid + 1;
            } else {
                if (a[mid] < target && target <= a[right]) left = mid + 1;
                else right = mid - 1;
            }
        }
        return -1;
    }
```

#### 第 2 段 · 原文件第 18～24 行

```java
    public static void main(String[] args) {
        int[] a = {4, 5, 6, 7, 0, 1, 2};
        System.out.println("target 0 -> index " + search(a, 0));
        System.out.println("target 3 -> index " + search(a, 3));
        System.out.println("target 7 -> index " + search(a, 7));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
target 0 -> index 4
target 3 -> index -1
target 7 -> index 3
```

## 自测题（先作答，再点开答案）

### 1. 先作答

旋转数组二分，先判断什么？

- A. target 和 mid
- B. 哪一半有序
- C. 数组长度奇偶

<details><summary>答案与解析</summary>

**正确答案：B**。先确定左半还是右半有序，再判断 target 是否在有序半区。

</details>

### 2. 先作答

闭区间二分的循环条件是？

- A. left &lt; right
- B. left &lt;= right
- C. left != right

<details><summary>答案与解析</summary>

**正确答案：B**。闭区间包含 right，条件用 &lt;=；退出时区间为空。

</details>

### 3. 先作答

数组有重复元素时，旋转数组二分还能直接用吗？

- A. 能，完全一样
- B. 不能，需要额外收缩重复边界
- C. 只能线性查找

<details><summary>答案与解析</summary>

**正确答案：B**。重复元素会破坏有序性判断，需要 left++/right-- 收缩；最坏 O(n)。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 旋转数组二分的核心判断？</summary>

nums[left] &lt;= nums[mid] 则左半有序，否则右半有序；再判断 target 是否在有序半区。

</details>

<details><summary>2. 二分 mid 为什么要防溢出？</summary>

left+right 可能超过 int 最大值；用 (left+right)&gt;&gt;&gt;1 或 left+(right-left)/2。

</details>

## 动手任务

1. 手写旋转数组二分，跑 target 在左半、右半、不存在三种情况。
2. 做 153 找旋转数组最小值，对比模板。
3. 写出有重复元素时的退化处理。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。让我先讲哪半有序再写二分；只追问区间开闭、mid 溢出、重复元素退化。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 302 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day301](../Day301/README.md) ｜ [总目录](../INDEX.md) ｜ [Day303 →](../Day303/README.md)
