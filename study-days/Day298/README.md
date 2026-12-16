# Day 298 · 二叉树：层序遍历 / 最大深度

> 第 43 周 · 算法专题（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-14（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握二叉树的递归与层序两套模板：最大深度、层序遍历，能说清递归出口和队列用法

**为什么值得学**：二叉树是递归思维的基础，大厂一面高频；层序遍历还能迁移到 BFS 图题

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
- `node study-days/day.js 298`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 298 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 298 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 298 天：二叉树：层序遍历 / 最大深度」，阶段目标：掌握二叉树的递归与层序两套模板：最大深度、层序遍历，能说清递归出口和队列用法。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 二叉树最大深度的递推式？
2. 层序遍历的队列模板？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 递归出口 | 节点为空时返回，避免无限递归 |
| 前/中/后序 | 根在什么时候访问；决定递归顺序 |
| 层序遍历 | 用队列一层一层访问，BFS |
| 树高 | 1 + max(左子树高, 右子树高) |

**结论**：二叉树题先想“这个节点要做什么”，再写递归出口；层序用队列，进队列前判空，出队列时把子节点加进去。

#### 1. 最大深度

空节点返回 0；否则返回 1 + max(左深度, 右深度)。这是最简单的后序递归。

#### 2. 层序遍历

队列初始放根；每轮先记录当前队列大小 size，循环 size 次出队，收集当前层，同时把左右子节点入队。这样能分清每一层。

#### 3. 常见坑

- 递归没写空节点出口。
- 层序不记录 size，导致分不清层。
- 把 null 子节点也入队，后面空指针。

**面试这样答：**最大深度用后序递归，空节点返回 0，否则 1+max(左,右)。层序遍历用队列，每轮先取 size，出队 size 次收集当前层，同时把非空子节点入队；时间 O(n)，空间 O(宽度)。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day298Tree.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 298        # 打开这一天
node study-days/day.js 298 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day298Tree.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```java
import java.util.ArrayList;
import java.util.LinkedList;
import java.util.List;
import java.util.Queue;
```

#### 第 2 段 · 原文件第 6～11 行

```java
public class Day298Tree {
    static class TreeNode {
        int value;
        TreeNode left, right;
        TreeNode(int value) { this.value = value; }
    }
```

#### 第 3 段 · 原文件第 13～15 行

```java
    static int depth(TreeNode root) {
        return root == null ? 0 : 1 + Math.max(depth(root.left), depth(root.right));
    }
```

#### 第 4 段 · 原文件第 17～32 行

```java
    static List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> out = new ArrayList<>();
        if (root == null) return out;
        Queue<TreeNode> queue = new LinkedList<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            int size = queue.size();
            List<Integer> row = new ArrayList<>();
            for (int i = 0; i < size; i++) {
                TreeNode node = queue.poll();
                row.add(node.value);
                if (node.left != null) queue.add(node.left);
                if (node.right != null) queue.add(node.right);
            }
            out.add(row);
        }
```

#### 第 5 段 · 原文件第 33～34 行

```java
        return out;
    }
```

#### 第 6 段 · 原文件第 36～45 行

```java
    public static void main(String[] args) {
        TreeNode root = new TreeNode(3);
        root.left = new TreeNode(9);
        root.right = new TreeNode(20);
        root.right.left = new TreeNode(15);
        root.right.right = new TreeNode(7);
        System.out.println("depth=" + depth(root));
        System.out.println("level=" + levelOrder(root));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
depth=3
level=[[3], [9, 20], [15, 7]]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

二叉树最大深度的递归出口是？

- A. 节点为空返回 0
- B. 节点为空返回 1
- C. 叶子节点返回 0

<details><summary>答案与解析</summary>

**正确答案：A**。空节点高度为 0；叶子节点高度为 1。

</details>

### 2. 先作答

层序遍历为什么要先记录 queue.size()？

- A. 提高速度
- B. 分清当前层有多少个节点
- C. 防止队列溢出

<details><summary>答案与解析</summary>

**正确答案：B**。每轮只处理当前层的 size 个节点，才能分层输出。

</details>

### 3. 先作答

层序遍历的空间复杂度主要取决于？

- A. 树高
- B. 队列最大宽度
- C. 节点总数

<details><summary>答案与解析</summary>

**正确答案：B**。队列最多存一层的节点，空间 O(宽度)。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 二叉树最大深度的递推式？</summary>

depth(root) = 0 if null else 1 + max(depth(left), depth(right))。

</details>

<details><summary>2. 层序遍历的队列模板？</summary>

根入队；每轮取 size，出队 size 次收集当前层，非空子节点入队。

</details>

## 动手任务

1. 手写最大深度和层序遍历，覆盖空树、单节点、偏斜树。
2. 做 226 翻转二叉树，比较递归和层序两种写法。
3. 口述时间/空间复杂度。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。让我先讲递归出口和层序队列，再写代码；只追问空树、偏斜树和空间复杂度。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 298 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day297](../Day297/README.md) ｜ [总目录](../INDEX.md) ｜ [Day299 →](../Day299/README.md)
