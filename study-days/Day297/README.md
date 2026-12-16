# Day 297 · 链表：反转链表 / 环形链表

> 第 43 周 · 算法专题（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-13（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握链表两件套：反转链表的三个指针、环形链表的快慢指针，能画图讲清指针变化

**为什么值得学**：链表题考指针操作和边界，是大厂一面必考；画图比背代码可靠

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 反转链表的三个指针怎么走？
2. 快慢指针怎么找环入口？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 虚拟头节点 | 在 head 前加一个 dummy，统一处理删除/插入边界 |
| 三指针 | prev / curr / next，反转时先存 next 再改指针 |
| 快慢指针 | slow 走一步、fast 走两步，用于环检测/找中点 |
| 环入口 | 相遇后一个指针回头，再同速走，相遇点就是入口 |

**结论**：链表题先画图，再写指针；改指针前一定先保存 next，否则链断了找不回来。

#### 1. 反转链表

prev=null，curr=head；循环里先存 next=curr.next，再 curr.next=prev，然后 prev=curr、curr=next。最后返回 prev。

#### 2. 环形链表

slow 和 fast 从头出发，slow 走一步、fast 走两步；如果相遇则有环。找入口：相遇后一个指针回 head，两个都走一步，再次相遇就是入口。

#### 3. 常见坑

- 不保存 next 就改指针，链断了。
- fast 的 next 为空时还取 next.next，空指针。
- 返回的是 prev 不是 head。

**面试这样答：**反转链表用 prev/curr/next 三个指针，先存 next 再改 curr.next，最后返回 prev。环形链表用快慢指针，相遇说明有环；找入口时一个指针回 head，再同速走，相遇点就是入口。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day297List.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 297        # 打开这一天
node study-days/day.js 297 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day297List.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```java
public class Day297List {
    static class Node {
        int value;
        Node next;
        Node(int value) { this.value = value; }
    }
```

#### 第 2 段 · 原文件第 8～17 行

```java
    static Node reverse(Node head) {
        Node prev = null;
        while (head != null) {
            Node next = head.next;
            head.next = prev;
            prev = head;
            head = next;
        }
        return prev;
    }
```

#### 第 3 段 · 原文件第 19～27 行

```java
    static boolean hasCycle(Node head) {
        Node slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) return true;
        }
        return false;
    }
```

#### 第 4 段 · 原文件第 29～37 行

```java
    static String show(Node head) {
        StringBuilder out = new StringBuilder();
        while (head != null) {
            out.append(head.value);
            if (head.next != null) out.append("->");
            head = head.next;
        }
        return out.toString();
    }
```

#### 第 5 段 · 原文件第 39～50 行

```java
    public static void main(String[] args) {
        Node head = new Node(1);
        head.next = new Node(2);
        head.next.next = new Node(3);
        System.out.println("reverse=" + show(reverse(head)));
        Node a = new Node(1), b = new Node(2);
        a.next = b;
        b.next = a;
        System.out.println("cycle=" + hasCycle(a));
        System.out.println("no cycle=" + hasCycle(new Node(1)));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
reverse=3->2->1
cycle=true
no cycle=false
```

## 自测题（先作答，再点开答案）

### 1. 先作答

反转链表时，改 curr.next 之前必须先做什么？

- A. 保存 curr.next
- B. 删除 curr
- C. 把 prev 置空

<details><summary>答案与解析</summary>

**正确答案：A**。先存 next，否则改指针后找不到后面的节点。

</details>

### 2. 先作答

快慢指针检测环，fast 每次走几步？

- A. 1 步
- B. 2 步
- C. 3 步

<details><summary>答案与解析</summary>

**正确答案：B**。slow 一步、fast 两步，有环必相遇。

</details>

### 3. 先作答

反转链表最后返回哪个指针？

- A. head
- B. prev
- C. next

<details><summary>答案与解析</summary>

**正确答案：B**。循环结束时 prev 指向新的头节点。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 反转链表的三个指针怎么走？</summary>

先存 next，curr.next=prev，prev=curr，curr=next；最后返回 prev。

</details>

<details><summary>2. 快慢指针怎么找环入口？</summary>

相遇后一个指针回 head，两个都走一步，再次相遇就是入口。

</details>

## 动手任务

1. 画图手写反转链表，标出每一步三个指针的位置。
2. 做 142 环形链表 II，写出入口推导。
3. 覆盖空链表、单节点、两节点三个边界。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法面试官。让我画图讲反转链表和快慢指针，只追问指针边界和空指针，不要直接给代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 297 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day296](../Day296/README.md) ｜ [总目录](../INDEX.md) ｜ [Day298 →](../Day298/README.md)
