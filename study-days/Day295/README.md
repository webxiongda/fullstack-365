# Day 295 · 数组与哈希：两数之和 / 移动零

> 第 43 周 · 算法专题（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-11（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握数组与哈希的两个高频套路：双指针原地移动、哈希表一次遍历，能在 20 分钟内写出并讲清复杂度

**为什么值得学**：Hot 100 的数组题是大厂一面常客；关键不是背题，而是看到题能识别套路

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
- `node study-days/day.js 295`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 295 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 295 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 295 天：数组与哈希：两数之和 / 移动零」，阶段目标：掌握数组与哈希的两个高频套路：双指针原地移动、哈希表一次遍历，能在 20 分钟内写出并讲清复杂度。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 移动零的时间/空间复杂度？
2. 两数之和的哈希套路？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 双指针 | 用两个下标配合移动，减少一层循环 |
| 原地修改 | 不新建数组，直接在输入上改，空间 O(1) |
| 哈希表 | 用空间换时间，把查找从 O(n) 降到 O(1) |
| 补数 | 两数之和里 target - 当前值，查它是否出现过 |

**结论**：数组题先问“能不能排序/原地/一次遍历”；两数之和用哈希，移动零用写指针。写完说复杂度，再补边界：空数组、全零、没有答案。

#### 1. 移动零：写指针

用一个 write 指针记录下一个非零元素的位置，遍历数组，遇到非零就写到 write 并后移；最后把 write 之后全部补零。时间 O(n)，空间 O(1)。

#### 2. 两数之和：哈希

遍历时先查 `target - nums[i]` 是否在 map 里，在就返回两个下标；不在就把当前值和下标存进去。注意先查后存，避免同一个元素用两次。

#### 3. 常见坑

- 两数之和返回下标，不能先排序（会丢原下标）。
- 移动零要保持非零元素相对顺序，不能用交换打乱。
- 数组为空或长度 1 要提前返回。

**面试这样答：**移动零用写指针，把非零元素依次写到前面，最后补零，时间 O(n)、空间 O(1)。两数之和用哈希表存已遍历的值和下标，先查补数再存当前值，时间 O(n)、空间 O(n)。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day295Array.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 295        # 打开这一天
node study-days/day.js 295 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day295Array.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
```

#### 第 2 段 · 原文件第 5～10 行

```java
public class Day295Array {
    static void moveZeroes(int[] a) {
        int write = 0;
        for (int x : a) if (x != 0) a[write++] = x;
        while (write < a.length) a[write++] = 0;
    }
```

#### 第 3 段 · 原文件第 12～20 行

```java
    static int[] twoSum(int[] a, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < a.length; i++) {
            int need = target - a[i];
            if (seen.containsKey(need)) return new int[]{seen.get(need), i};
            seen.put(a[i], i);
        }
        return new int[]{-1, -1};
    }
```

#### 第 4 段 · 原文件第 22～29 行

```java
    public static void main(String[] args) {
        int[] a = {0, 1, 0, 3, 12};
        moveZeroes(a);
        System.out.println("moveZeroes=" + Arrays.toString(a));
        System.out.println("twoSum=" + Arrays.toString(twoSum(new int[]{2, 7, 11, 15}, 9)));
        System.out.println("complexity: O(n) time, O(1)/O(n) space");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
moveZeroes=[1, 3, 12, 0, 0]
twoSum=[0, 1]
complexity: O(n) time, O(1)/O(n) space
```

## 自测题（先作答，再点开答案）

### 1. 先作答

移动零要求保持非零元素相对顺序，应该用？

- A. 首尾交换
- B. 写指针依次覆盖
- C. 排序

<details><summary>答案与解析</summary>

**正确答案：B**。写指针把非零元素按原顺序写到前面，最后补零。

</details>

### 2. 先作答

两数之和为什么不能先排序？

- A. 排序太慢
- B. 会丢失原下标
- C. 数组不能排序

<details><summary>答案与解析</summary>

**正确答案：B**。题目要返回原下标，排序后下标变了。

</details>

### 3. 先作答

两数之和的哈希写法，先查还是先存？

- A. 先存再查
- B. 先查补数再存当前值
- C. 无所谓

<details><summary>答案与解析</summary>

**正确答案：B**。先查后存避免同一个元素被用两次。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 移动零的时间/空间复杂度？</summary>

时间 O(n)，空间 O(1)，用写指针原地覆盖。

</details>

<details><summary>2. 两数之和的哈希套路？</summary>

遍历时查 target - nums[i] 是否出现过，再存当前值和下标；时间 O(n)、空间 O(n)。

</details>

## 动手任务

1. 不看答案手写移动零和两数之和，各跑 3 个边界：空数组、全零、无解。
2. 口述复杂度，录音 1 分钟。
3. 把错题写进 mistakes.md。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。请出一道 Hot 100 数组题，让我先讲思路再写代码；我写完你只指出边界和复杂度问题，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 295 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day294](../Day294/README.md) ｜ [总目录](../INDEX.md) ｜ [Day296 →](../Day296/README.md)
