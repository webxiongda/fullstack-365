# Day 304 · 动态规划：爬楼梯 / 零钱兑换

> 第 44 周 · 算法专题（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-20（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握动态规划五步：定义状态、写转移、初始化、遍历顺序、返回结果，能写出爬楼梯和零钱兑换

**为什么值得学**：DP 是大厂面试的分水岭；套路清楚就能从暴力递归推到表格

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. DP 五步是什么？
2. 零钱兑换的转移方程？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 状态 | dp[i] 表示什么，必须一句话说清 |
| 转移方程 | dp[i] 从哪些更小的状态推出来 |
| 初始化 | dp[0]、dp[1] 等边界值 |
| 遍历顺序 | 保证用到的状态已经算过 |
| 无后效性 | 当前状态只依赖之前，不依赖未来 |

**结论**：DP 先写**状态定义**，再写转移，最后才写代码。定义不清，转移一定错。

#### 1. 爬楼梯

dp[i] = 到第 i 阶的方法数；dp[i] = dp[i-1] + dp[i-2]；dp[0]=1、dp[1]=1。可以滚动变量优化到 O(1) 空间。

#### 2. 零钱兑换

dp[i] = 凑出金额 i 的最少硬币数；dp[0]=0，其余初始化为 amount+1；对每个硬币 c，dp[i] = min(dp[i], dp[i-c]+1)。最后判断是否大于 amount。

#### 3. 常见坑

- 状态定义含糊，转移写错。
- 初始化不对，导致结果偏大/偏小。
- 遍历顺序错，用到了还没算的状态。

**面试这样答：**DP 五步是状态、转移、初始化、遍历顺序、返回。爬楼梯 dp[i]=dp[i-1]+dp[i-2]；零钱兑换 dp[i]=min(dp[i-c]+1)，初始 amount+1 表示不可达。写之前先用人话讲清 dp[i] 是什么。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day304DP.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 304        # 打开这一天
node study-days/day.js 304 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day304DP.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.Arrays;
```

#### 第 2 段 · 原文件第 3～12 行

```java
public class Day304DP {
    static int climb(int n) {
        int a = 1, b = 1;
        for (int i = 2; i <= n; i++) {
            int next = a + b;
            a = b;
            b = next;
        }
        return b;
    }
```

#### 第 3 段 · 原文件第 14～22 行

```java
    static int coin(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);
        dp[0] = 0;
        for (int i = 1; i <= amount; i++)
            for (int c : coins)
                if (c <= i) dp[i] = Math.min(dp[i], dp[i - c] + 1);
        return dp[amount] > amount ? -1 : dp[amount];
    }
```

#### 第 4 段 · 原文件第 24～29 行

```java
    public static void main(String[] args) {
        System.out.println("climb 5 -> " + climb(5));
        System.out.println("coins [1,2,5] amount 11 -> " + coin(new int[]{1, 2, 5}, 11));
        System.out.println("coins [2] amount 3 -> " + coin(new int[]{2}, 3));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
climb 5 -> 8
coins [1,2,5] amount 11 -> 3
coins [2] amount 3 -> -1
```

## 自测题（先作答，再点开答案）

### 1. 先作答

DP 第一步应该做什么？

- A. 写转移方程
- B. 一句话定义 dp[i]
- C. 初始化数组

<details><summary>答案与解析</summary>

**正确答案：B**。状态定义不清，转移一定写错；先用一句话说清 dp[i]。

</details>

### 2. 先作答

零钱兑换里 dp 初始化为 amount+1 表示？

- A. 金额上限
- B. 不可达
- C. 硬币数量

<details><summary>答案与解析</summary>

**正确答案：B**。用大于最大可能硬币数的值表示不可达，最后判断。

</details>

### 3. 先作答

爬楼梯的空间可以优化到？

- A. O(n)
- B. O(1)
- C. O(n²)

<details><summary>答案与解析</summary>

**正确答案：B**。只依赖前两个状态，用两个变量滚动即可。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. DP 五步是什么？</summary>

定义状态、写转移、初始化、确定遍历顺序、返回结果。

</details>

<details><summary>2. 零钱兑换的转移方程？</summary>

dp[i] = min(dp[i], dp[i-c]+1)，对每个硬币 c；dp[0]=0，其余初始 amount+1。

</details>

## 动手任务

1. 用五步法写爬楼梯和零钱兑换，先写状态定义再写代码。
2. 做 198 打家劫舍，比较一维和滚动数组。
3. 画一张 dp 表格，标出初始化。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。让我先用五步讲 DP，再写代码；只追问状态定义、初始化、遍历顺序和空间优化。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 304 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day303](../Day303/README.md) ｜ [总目录](../INDEX.md) ｜ [Day305 →](../Day305/README.md)
