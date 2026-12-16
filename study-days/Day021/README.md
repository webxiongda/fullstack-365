# Day 021 · 复盘日：集合框架与源码（闭卷 + 模拟面试）

> 第 3 周 · 集合框架与源码 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-10（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 3 周「集合框架与源码」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：none，预计 2 小时。

### 开始前 1 分钟
- 准备一张纸/笔记，今天以闭卷、写作或项目任务为主
- 在仓库根目录运行命令
- 遇到不会的先写 3 行自己的理解，再问 AI

### 手把手步骤
1. 15 分钟：合上资料，在白纸写出本周 5 个主题和它们的关系。
2. 20 分钟：做 5 道闭卷题，不查资料；不确定的标记出来。
3. 20 分钟：翻本周课程对照，找出白纸漏掉的知识点。
4. 45 分钟：去“面试”页做一轮模拟面试，一次只答一题。
5. 20 分钟：错题写进 mistakes.md，300 字周复盘。

### 复制即用命令
- `node study-days/day.js 21`：打开今天的 README 和任务
- `node study-days/day.js 21 done`：做完后标记完成

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `不知道从哪开始` | 先做完成标准里的第一条，再回来做第二条 |
| `写不出来` | 先写 3 行伪代码或画一张图，再补细节 |
| `学完记不住` | 合上资料，用自己的话讲 1 分钟；讲不出的地方就是没学会 |

### 完成标准（今天算学会的证据）
- [ ] 白纸能画出本周知识地图
- [ ] 5 道闭卷题完成，错题已记录
- [ ] 模拟面试完成 1 轮
- [ ] 300 字复盘写完
- [ ] 下周先补的 2 件事已写

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 21 天：复盘日：集合框架与源码（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 3 周「集合框架与源码」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. ArrayList 和 LinkedList 的区别？
2. ArrayList 怎么扩容？
3. Arrays.asList 和 List.of 有什么坑？
4. HashMap 计数和分组的标准写法？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 3 周「集合框架与源码」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. ArrayList 与 LinkedList 怎么选
2. HashMap 用法与哈希冲突
3. HashMap 扩容与红黑树
4. HashSet / TreeMap / LinkedHashMap
5. Iterator、fail-fast 与不可变集合

#### 闭卷三问（先作答，再看回忆卡）

1. ArrayList 和 LinkedList 的区别？
2. ArrayList 怎么扩容？
3. Arrays.asList 和 List.of 有什么坑？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「异常、Lambda 与 Stream」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「集合框架与源码」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
List<Integer> list = new ArrayList<>(List.of(1, 2, 3));
list.remove(1);
System.out.println(list);
```

- A. [2, 3]
- B. [1, 3]
- C. [1, 2]

<details><summary>答案与解析</summary>

**正确答案：B**。参数是 int，调用的是 remove(int index)，删掉下标 1 的元素 2。按值删要写 remove(Integer.valueOf(1))。

</details>

### 2. 看代码，猜输出

```python
Map<String, Integer> m = new HashMap<>();
int n = m.get("x");
```

- A. n = 0
- B. NullPointerException
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。get 返回 null，赋给 int 时自动拆箱抛 NPE。用 getOrDefault("x", 0)。

</details>

### 3. 先作答

某个桶的链表长度达到 8，但数组长度只有 16，会怎样？

- A. 立刻转红黑树
- B. 先扩容，暂不树化
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。树化要同时满足链表长度 ≥ 8 和数组长度 ≥ 64，数组小的时候扩容更划算。

</details>

### 4. 先作答

HashSet 的 add(e) 底层做了什么？

- A. map.put(e, PRESENT)，根据返回值是否为 null 决定 true / false
- B. 遍历所有元素逐个 equals
- C. 先排序再二分查找

<details><summary>答案与解析</summary>

**正确答案：A**。HashSet 就是包了一层的 HashMap，元素是 key，value 是固定的占位对象。

</details>

### 5. 看代码，猜输出

```python
List<Integer> l = new ArrayList<>(List.of(1, 2, 3));
for (Integer x : l) if (x == 1) l.remove(x);
```

- A. 正常结束，l = [2, 3]
- B. ConcurrentModificationException

<details><summary>答案与解析</summary>

**正确答案：B**。删除后 modCount 变了，下一次 next() 检查不一致，抛 CME。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. ArrayList 和 LinkedList 的区别？</summary>

ArrayList 是动态数组，随机访问 O(1)，中间插删 O(n)；LinkedList 是双向链表，头尾增删 O(1)，随机访问 O(n)，内存开销大。实际几乎都用 ArrayList。

</details>

<details><summary>2. ArrayList 怎么扩容？</summary>

默认容量 10（第一次 add 时分配），不够时扩到 1.5 倍，用 Arrays.copyOf 复制到新数组。已知数量时指定初始容量。

</details>

<details><summary>3. Arrays.asList 和 List.of 有什么坑？</summary>

Arrays.asList 定长，能 set 不能 add/remove；List.of 完全不可变，也不允许 null。

</details>

<details><summary>4. HashMap 计数和分组的标准写法？</summary>

计数用 merge(k, 1, Integer::sum)；分组用 computeIfAbsent(k, x -&gt; new ArrayList&lt;&gt;()).add(v)。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M3 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 3 周「集合框架与源码」，范围是：ArrayList 与 LinkedList 怎么选；HashMap 用法与哈希冲突；HashMap 扩容与红黑树；HashSet / TreeMap / LinkedHashMap；Iterator、fail-fast 与不可变集合。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day020](../Day020/README.md) ｜ [总目录](../INDEX.md) ｜ [Day022 →](../Day022/README.md)
