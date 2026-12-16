# Day 354 · 算法短板补强

> 第 51 周 · 查漏补缺 ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-12-09（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能默写动态规划五步法和回溯模板，分清 0-1 背包和完全背包的遍历顺序、排列和组合的写法

**为什么值得学**：动态规划和回溯是 Hot 100 里挂得最多的两类题，题目千变万化但模板就那几个，模板熟了能覆盖一半以上的变形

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
- `node study-days/day.js 354`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 354 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 354 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 354 天：算法短板补强」，阶段目标：能默写动态规划五步法和回溯模板，分清 0-1 背包和完全背包的遍历顺序、排列和组合的写法。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 动态规划五步法？
2. 0-1 背包和完全背包的写法区别？
3. 排列和组合的回溯写法区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**动态规划五步法**（每道题都按这个顺序写在纸上）：

1. **定义**：dp[i] 表示什么，一句话写清楚。
2. **递推**：dp[i] 怎么从更小的状态推出来。
3. **初始化**：dp[0] 是多少，"不可能"用什么表示。
4. **遍历顺序**：先遍历物品还是容量，正序还是倒序。
5. **举例验证**：拿一个小例子手推几格。

| 类型 | 代表题 | 关键点 |
| --- | --- | --- |
| 0-1 背包 | 416 分割等和子集 | 每个数只能用一次，一维 dp 容量**倒序**，否则同一个数会被用多次 |
| 完全背包 | 322 零钱兑换 | 硬币可重复用，容量**正序**；初始化成 amount + 1 表示凑不出 |
| 子序列 | 300 最长递增子序列、1143 最长公共子序列 | dp[i] 是"以 i 结尾"，答案要取所有 dp[i] 的最大值 |
| 线性 / 网格 | 70 爬楼梯、198 打家劫舍、62 不同路径、64 最小路径和 | dp[i] 只依赖前一两个状态，可以压缩成两个变量 |

#### 核心讲解

**回溯模板**：

```
void backtrack(路径, 选择列表) {
    if (满足结束条件) { res.add(new ArrayList<>(路径)); return; }   // 一定要拷贝
    for (选择 : 选择列表) {
        做选择;
        backtrack(路径, 剩下的选择);
        撤销选择;
    }
}
```

| 类型 | 代表题 | 关键点 |
| --- | --- | --- |
| 排列 | 46 全排列 | 顺序有关，每层从 0 开始，用 used 数组跳过已选 |
| 组合 / 子集 | 78 子集、39 组合总和 | 顺序无关，用 start 下标防止 [2,3] 和 [3,2] 重复；能重复选传 i，不能传 i + 1 |
| 去重 | 40、47 | 先排序，同一层里 `i > start && nums[i] == nums[i-1]` 就跳过 |
| 剪枝 | 39、51 N 皇后 | 排序后剩余值不够就 break |

**最常挂的四个点**：0-1 背包写成正序；`res.add(path)` 没拷贝，最后全是空列表；零钱兑换初始化成 0 或者用 Integer.MAX_VALUE 再加 1 溢出；组合题该传 i 传成了 i + 1。

前端类比：DP 像 useMemo 把算过的结果存起来不再重算；回溯像 DFS 遍历组件树，进入子节点前压栈、出来时弹栈。

**面试这样答：**（问：讲讲你做动态规划的思路？）"我按五步：先定义 dp 数组的含义，再写递推公式，然后定初始值和遍历顺序，最后拿小例子手推验证。背包要分清 0-1 和完全背包：0-1 每个物品只能用一次，一维数组容量倒序遍历；完全背包可以重复用，正序遍历。回溯就是做选择、递归、撤销选择，排列用 used 数组，组合用 start 下标防重复，收集结果时一定要拷贝路径。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `DpBacktrack.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 354        # 打开这一天
node study-days/day.js 354 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java DpBacktrack.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～14 行

```java
// Hot 100 最常挂的两类：动态规划（背包 / 子序列）和回溯（排列 / 组合）
public class DpBacktrack {
    // 416 分割等和子集：0-1 背包，每个数只能用一次，所以容量要倒序遍历
    static boolean canPartition(int[] nums) {
        int sum = Arrays.stream(nums).sum();
        if (sum % 2 == 1) return false;
        boolean[] dp = new boolean[sum / 2 + 1];
        dp[0] = true;
        for (int x : nums)
            for (int j = sum / 2; j >= x; j--) dp[j] = dp[j] || dp[j - x];
        return dp[sum / 2];
    }
```

#### 第 3 段 · 原文件第 16～24 行

```java
    // 322 零钱兑换：完全背包，硬币可重复用，容量正序遍历
    static int coinChange(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);   // 用一个不可能的大数表示"凑不出"
        dp[0] = 0;
        for (int c : coins)
            for (int j = c; j <= amount; j++) dp[j] = Math.min(dp[j], dp[j - c] + 1);
        return dp[amount] > amount ? -1 : dp[amount];
    }
```

#### 第 4 段 · 原文件第 26～36 行

```java
    // 300 最长递增子序列：dp[i] = 以 nums[i] 结尾的最长长度
    static int lis(int[] nums) {
        int[] dp = new int[nums.length];
        int best = 0;
        for (int i = 0; i < nums.length; i++) {
            dp[i] = 1;
            for (int j = 0; j < i; j++) if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
            best = Math.max(best, dp[i]);
        }
        return best;
    }
```

#### 第 5 段 · 原文件第 38～47 行

```java
    // 46 全排列：used 数组标记用过的数，做选择 → 递归 → 撤销选择
    static void permute(int[] nums, boolean[] used, Deque<Integer> path, List<List<Integer>> res) {
        if (path.size() == nums.length) { res.add(new ArrayList<>(path)); return; }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            used[i] = true; path.addLast(nums[i]);
            permute(nums, used, path, res);
            used[i] = false; path.removeLast();
        }
    }
```

#### 第 6 段 · 原文件第 49～58 行

```java
    // 39 组合总和：start 防止 [2,3] 和 [3,2] 重复；可重复选，所以递归传 i 而不是 i + 1
    static void combine(int[] cand, int start, int remain, Deque<Integer> path, List<List<Integer>> res) {
        if (remain == 0) { res.add(new ArrayList<>(path)); return; }
        for (int i = start; i < cand.length; i++) {
            if (cand[i] > remain) break;   // 剪枝：先排序，后面的只会更大
            path.addLast(cand[i]);
            combine(cand, i, remain - cand[i], path, res);
            path.removeLast();
        }
    }
```

#### 第 7 段 · 原文件第 60～73 行

```java
    public static void main(String[] args) {
        System.out.println("416 " + canPartition(new int[]{1, 5, 11, 5}) + " " + canPartition(new int[]{1, 2, 3, 5}));
        System.out.println("322 " + coinChange(new int[]{1, 2, 5}, 11) + " " + coinChange(new int[]{2}, 3));
        System.out.println("300 " + lis(new int[]{10, 9, 2, 5, 3, 7, 101, 18}));
        List<List<Integer>> perms = new ArrayList<>();
        permute(new int[]{1, 2, 3}, new boolean[3], new ArrayDeque<>(), perms);
        System.out.println("46  " + perms);
        int[] cand = {2, 3, 6, 7};
        Arrays.sort(cand);
        List<List<Integer>> combos = new ArrayList<>();
        combine(cand, 0, 7, new ArrayDeque<>(), combos);
        System.out.println("39  " + combos);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
416 true false
322 3 -1
300 4
46  [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]
39  [[2, 2, 3], [7]]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

416 分割等和子集，一维 dp 的容量 j 改成正序遍历会怎样？

- A. 结果不变
- B. 同一个数可能被用多次，本该是 false 的容量被误判成 true
- C. 数组越界

<details><summary>答案与解析</summary>

**正确答案：B**。正序时 dp[j - x] 可能已经在本轮被更新过，相当于 x 用了两次，变成了完全背包。

</details>

### 2. 先作答

把今天 46 全排列代码里的 path 改成 List&lt;Integer&gt;（用 add 选择、remove(path.size() - 1) 撤销），并把收集结果的 res.add(new ArrayList&lt;&gt;(path)) 改成 res.add(path)（不拷贝）。最后输出什么？

- A. 正确的 6 个排列
- B. 6 个空列表
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。能编译通过，但 res 里存的 6 个元素都是同一个 path 的引用，回溯结束时 path 被撤销成空，所以打印 6 个空列表。今天的代码里 path 是 Deque，必须写 new ArrayList&lt;&gt;(path) 拷贝一份：既防止共享引用，也把 Deque 转成 List 才能放进 List&lt;List&lt;Integer&gt;&gt;。

</details>

### 3. 先作答

39 组合总和，递归时传 i 而不是 i + 1，是因为？

- A. 同一个数可以重复选
- B. 防止数组越界
- C. 为了剪枝

<details><summary>答案与解析</summary>

**正确答案：A**。传 i 表示下一层还能选当前数；传 i + 1 就变成每个数最多用一次。

</details>

### 4. 先作答

coinChange([2], 3) 返回？

- A. 1
- B. -1
- C. 0

<details><summary>答案与解析</summary>

**正确答案：B**。只有面值 2，凑不出 3，dp[3] 仍是初始的 amount + 1，返回 -1。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 动态规划五步法？</summary>

定义 dp 含义、写递推、初始化、确定遍历顺序、举例手推验证。

</details>

<details><summary>2. 0-1 背包和完全背包的写法区别？</summary>

一维 dp 时 0-1 背包容量倒序（每个物品用一次），完全背包容量正序（可重复用）。

</details>

<details><summary>3. 排列和组合的回溯写法区别？</summary>

排列每层从 0 开始，用 used 数组跳过已选；组合用 start 下标，可重复选传 i，不可重复传 i + 1。

</details>

## 动手任务

合上代码默写 416 和 46，跑通后再做两道新题：78 子集（每个节点都收集结果，不只在叶子）和 1143 最长公共子序列（二维 dp），每道限时 10 分钟。做完在错题本记下卡住的那一步属于五步法里的哪一步。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练动态规划和回溯。请你给我一道 Hot 100 里的中等题（不要 416、322、300、46、39），只给题目。我会按五步法或回溯模板说思路，你只用提问的方式提示我卡住的地方，比如"dp[i] 依赖哪几个状态？"，不要给代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 354 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day353](../Day353/README.md) ｜ [总目录](../INDEX.md) ｜ [Day355 →](../Day355/README.md)
