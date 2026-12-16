# Day 305 · 图论：岛屿数量（DFS / BFS）

> 第 44 周 · 算法专题（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-21（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握网格 DFS/BFS：遍历四个方向、标记访问、统计连通块，能写出岛屿数量

**为什么值得学**：图论题是大厂高频，岛屿数量是网格 DFS 的母题；会了能迁移到腐烂橘子、迷宫

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 网格 DFS 的四方向怎么写？
2. 岛屿数量的时间/空间复杂度？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 网格图 | 二维数组，每个格子是节点，上下左右是边 |
| 连通块 | 相邻的同类格子组成一块 |
| DFS | 一条路走到底，再回溯 |
| BFS | 一层一层扩散，适合最短距离 |
| 标记访问 | 遍历过的格子改成 0 或 visited，避免重复 |

**结论**：网格题先写四方向，再写越界/访问判断；DFS 统计连通块，BFS 求最短步数。

#### 1. 岛屿数量

遍历每个格子，遇到 '1' 就岛屿数 +1，然后 DFS 把相连的 '1' 全改成 '0'。每个格子最多访问一次，时间 O(mn)，空间 O(mn)（递归栈最坏）。

#### 2. 四方向

```
int[] dx = {1,-1,0,0};
int[] dy = {0,0,1,-1};
```

#### 3. 常见坑

- 忘记标记访问，无限递归/重复计数。
- 越界判断顺序错，数组下标异常。
- 把斜对角也算相邻。

**面试这样答：**遍历网格，遇到 1 就计数并 DFS，把连通的 1 改成 0；四方向用 dx/dy 数组，先判越界和访问。时间 O(mn)，空间最坏 O(mn) 递归栈；求最短步数改用 BFS。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day305Island.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 305        # 打开这一天
node study-days/day.js 305 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day305Island.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.Arrays;
```

#### 第 2 段 · 原文件第 3～11 行

```java
public class Day305Island {
    static void dfs(char[][] grid, int i, int j) {
        if (i < 0 || j < 0 || i >= grid.length || j >= grid[0].length || grid[i][j] != '1') return;
        grid[i][j] = '0';
        dfs(grid, i + 1, j);
        dfs(grid, i - 1, j);
        dfs(grid, i, j + 1);
        dfs(grid, i, j - 1);
    }
```

#### 第 3 段 · 原文件第 13～22 行

```java
    static int count(char[][] grid) {
        int islands = 0;
        for (int i = 0; i < grid.length; i++)
            for (int j = 0; j < grid[0].length; j++)
                if (grid[i][j] == '1') {
                    islands++;
                    dfs(grid, i, j);
                }
        return islands;
    }
```

#### 第 4 段 · 原文件第 24～33 行

```java
    public static void main(String[] args) {
        char[][] grid = {
            {'1', '1', '0', '0', '0'},
            {'1', '1', '0', '0', '0'},
            {'0', '0', '1', '0', '0'},
            {'0', '0', '0', '1', '1'}};
        System.out.println("islands=" + count(grid));
        System.out.println("visited=" + Arrays.deepToString(grid));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
islands=3
visited=[[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

岛屿数量用 DFS 时，访问过的格子怎么处理？

- A. 保持不变
- B. 改成 0 或 visited
- C. 删除整行

<details><summary>答案与解析</summary>

**正确答案：B**。标记访问避免重复计数和无限递归。

</details>

### 2. 先作答

求网格中最短路径，更适合用？

- A. DFS
- B. BFS
- C. 排序

<details><summary>答案与解析</summary>

**正确答案：B**。BFS 一层层扩散，第一次到达就是最短步数。

</details>

### 3. 先作答

岛屿数量的时间复杂度？

- A. O(m+n)
- B. O(mn)
- C. O(mn log mn)

<details><summary>答案与解析</summary>

**正确答案：B**。每个格子最多访问一次。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 网格 DFS 的四方向怎么写？</summary>

dx={1,-1,0,0}、dy={0,0,1,-1}；先判越界和是否访问。

</details>

<details><summary>2. 岛屿数量的时间/空间复杂度？</summary>

时间 O(mn)；空间最坏 O(mn) 递归栈，BFS 队列最坏 O(mn)。

</details>

## 动手任务

1. 手写岛屿数量，覆盖全 1、全 0、单格三种情况。
2. 做 994 腐烂的橘子，比较 BFS 和 DFS。
3. 写出递归栈最坏情况。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。让我先讲四方向和访问标记，再写岛屿数量；只追问越界、复杂度和 BFS 取舍。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 305 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day304](../Day304/README.md) ｜ [总目录](../INDEX.md) ｜ [Day306 →](../Day306/README.md)
