# Day 296 · 滑动窗口：无重复字符最长子串

> 第 43 周 · 算法专题（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-12（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握滑动窗口模板：右扩左缩、用哈希记录窗口内状态，20 分钟写出无重复字符最长子串

**为什么值得学**：滑动窗口是字符串/数组高频套路，大厂一面常考；模板能复用到最小覆盖子串、字母异位词

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 滑动窗口的三步骨架？
2. 无重复字符题 left 为什么要取 max？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 滑动窗口 | 维护一个区间 [left, right]，右边扩张、左边收缩 |
| 窗口状态 | 窗口内元素的计数/位置，用来判断是否满足条件 |
| 收缩条件 | 出现重复/超过限制时，左指针右移 |
| 答案更新 | 每次窗口合法时更新最大/最小值 |

**结论**：滑动窗口的骨架是 **for right 扩张 → while 不合法 left++ → 更新答案**。难点是“不合法”的定义和窗口状态怎么维护。

#### 1. 无重复字符最长子串

用 map 记录字符最后出现的位置。右指针遇到已出现字符时，left 跳到 `last[c] + 1`，注意不能往回跳（取 max）。每次更新 `right - left + 1`。

#### 2. 模板

```
for (right = 0; right < n; right++) {
  add(s[right]);
  while (invalid()) remove(s[left++]);
  best = max(best, right - left + 1);
}
```

#### 3. 常见坑

- left 只能右移，不能因为旧位置往回跳。
- 窗口收缩后要正确更新计数/位置。
- 空串、单字符、全部重复要覆盖。

**面试这样答：**滑动窗口用右指针扩张、左指针收缩，map 记录字符最后位置；遇到重复就把 left 跳到 last+1，并取 max 防止回跳。每次窗口合法时更新最大长度，时间 O(n)、空间 O(字符集)。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day296Window.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 296        # 打开这一天
node study-days/day.js 296 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day296Window.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.HashMap;
import java.util.Map;
```

#### 第 2 段 · 原文件第 4～15 行

```java
public class Day296Window {
    static int longest(String s) {
        Map<Character, Integer> last = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (last.containsKey(c)) left = Math.max(left, last.get(c) + 1);
            last.put(c, right);
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
```

#### 第 3 段 · 原文件第 17～22 行

```java
    public static void main(String[] args) {
        System.out.println("abcabcbb -> " + longest("abcabcbb"));
        System.out.println("pwwkew -> " + longest("pwwkew"));
        System.out.println("bbbbb -> " + longest("bbbbb"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
abcabcbb -> 3
pwwkew -> 3
bbbbb -> 1
```

## 自测题（先作答，再点开答案）

### 1. 先作答

左指针为什么要取 max(left, last+1)？

- A. 防止 left 往回跳
- B. 让代码更短
- C. 没有原因

<details><summary>答案与解析</summary>

**正确答案：A**。旧字符的位置可能小于当前 left，直接赋值会把窗口扩大。

</details>

### 2. 先作答

滑动窗口的更新答案通常放在？

- A. 扩张后、收缩前
- B. 窗口合法时
- C. 循环结束后只算一次

<details><summary>答案与解析</summary>

**正确答案：B**。窗口合法时更新，才能覆盖所有合法区间。

</details>

### 3. 先作答

无重复字符最长子串的空间复杂度？

- A. O(1)
- B. O(字符集大小)
- C. O(n^2)

<details><summary>答案与解析</summary>

**正确答案：B**。哈希表最多存字符集大小的键。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 滑动窗口的三步骨架？</summary>

右指针扩张 → 不合法时左指针收缩 → 窗口合法时更新答案。

</details>

<details><summary>2. 无重复字符题 left 为什么要取 max？</summary>

防止 left 跳到旧字符位置时往回移动，导致窗口错误扩大。

</details>

## 动手任务

1. 默写滑动窗口模板，跑 3 个用例：abcabcbb、pwwkew、空串。
2. 做 438 找到字符串中所有字母异位词，对比同模板。
3. 录音讲清时间复杂度。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。给我一道滑动窗口题，我先说窗口和收缩条件，再写代码；你只追问边界和复杂度，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 296 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day295](../Day295/README.md) ｜ [总目录](../INDEX.md) ｜ [Day297 →](../Day297/README.md)
