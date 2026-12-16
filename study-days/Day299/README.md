# Day 299 · 回溯：全排列 / 子集

> 第 43 周 · 算法专题（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-15（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握回溯模板：做选择 → 递归 → 撤销选择，能写出全排列和子集并说清去重/剪枝

**为什么值得学**：回溯是组合/排列/棋盘类题的基础，大厂一面高频；模板清楚就不会临场乱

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
- `node study-days/day.js 299`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 299 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 299 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 299 天：回溯：全排列 / 子集」，阶段目标：掌握回溯模板：做选择 → 递归 → 撤销选择，能写出全排列和子集并说清去重/剪枝。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 回溯的四步模板？
2. 排列和子集的时间复杂度？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 回溯 | 在决策树上深度优先搜索，走不通就退回上一步 |
| 路径 | 当前已经做出的选择 |
| 选择列表 | 当前还能做的选择 |
| 撤销选择 | 递归返回后把路径恢复，尝试兄弟分支 |
| 剪枝 | 提前排除不可能的分支，减少搜索 |

**结论**：回溯模板是 **for 选择 → 做选择 → 递归 → 撤销选择**。先画决策树，再写代码；排列用 used 数组，子集用 index。

#### 1. 全排列

路径长度等于数组长度时收集；否则遍历每个数，没用过就标记 used、加入路径、递归、撤销。

#### 2. 子集

每个元素两种选择：选或不选。也可以按 index 循环，每次把当前路径加入结果。注意空集也是子集。

#### 3. 常见坑

- 忘记撤销，路径被污染。
- 排列没去重，重复元素会出重复结果。
- 子集漏掉空集或最后一个分支。

**面试这样答：**回溯先画决策树，模板是做选择、递归、撤销选择。排列用 used 数组避免重复选同一个数；子集用 index 控制只能往后选。时间复杂度排列 O(n×n!)，子集 O(n×2^n)。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day299Backtrack.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 299        # 打开这一天
node study-days/day.js 299 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day299Backtrack.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.ArrayList;
import java.util.List;
```

#### 第 2 段 · 原文件第 4～18 行

```java
public class Day299Backtrack {
    static void permute(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> out) {
        if (path.size() == nums.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            used[i] = true;
            path.add(nums[i]);
            permute(nums, used, path, out);
            path.remove(path.size() - 1);
            used[i] = false;
        }
    }
```

#### 第 3 段 · 原文件第 20～29 行

```java
    static void subsets(int[] nums, int index, List<Integer> path, List<List<Integer>> out) {
        if (index == nums.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        subsets(nums, index + 1, path, out);
        path.add(nums[index]);
        subsets(nums, index + 1, path, out);
        path.remove(path.size() - 1);
    }
```

#### 第 4 段 · 原文件第 31～39 行

```java
    public static void main(String[] args) {
        var permutations = new ArrayList<List<Integer>>();
        permute(new int[]{1, 2, 3}, new boolean[3], new ArrayList<>(), permutations);
        var subsets = new ArrayList<List<Integer>>();
        subsets(new int[]{1, 2, 3}, 0, new ArrayList<>(), subsets);
        System.out.println("perm=" + permutations);
        System.out.println("subsets=" + subsets);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
perm=[[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]
subsets=[[], [3], [2], [2, 3], [1], [1, 3], [1, 2], [1, 2, 3]]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

回溯模板的最后一步通常是？

- A. 返回结果
- B. 撤销选择
- C. 清空路径

<details><summary>答案与解析</summary>

**正确答案：B**。递归返回后要撤销当前选择，恢复路径，才能尝试兄弟分支。

</details>

### 2. 先作答

全排列用什么避免重复选同一个元素？

- A. used 数组
- B. 排序
- C. 哈希表去重

<details><summary>答案与解析</summary>

**正确答案：A**。used 标记当前元素是否已在路径里。

</details>

### 3. 先作答

子集问题为什么不会漏掉空集？

- A. 空集自动加入
- B. 递归到叶子时收集当前路径，空路径也会被收集
- C. 空集不算子集

<details><summary>答案与解析</summary>

**正确答案：B**。从空路径开始，每个元素选/不选，叶子节点包括空路径。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 回溯的四步模板？</summary>

for 选择 → 做选择 → 递归 → 撤销选择。

</details>

<details><summary>2. 排列和子集的时间复杂度？</summary>

排列 O(n×n!)，子集 O(n×2^n)。

</details>

## 动手任务

1. 画全排列的决策树，标出 used 和路径变化。
2. 手写子集，覆盖空数组、单元素、三元素。
3. 做 39 组合总和，写出剪枝条件。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。让我先画决策树再写回溯；只追问撤销、去重、剪枝和复杂度，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 299 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day298](../Day298/README.md) ｜ [总目录](../INDEX.md) ｜ [Day300 →](../Day300/README.md)
