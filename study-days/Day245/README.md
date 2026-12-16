# Day 245 · 复盘日：LangGraph 生产化（闭卷 + 模拟面试）

> 第 35 周 · LangGraph 生产化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-22（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 35 周「LangGraph 生产化」，能讲清 5 个主题并说出本周项目证据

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
- `node study-days/day.js 245`：打开今天的 README 和任务
- `node study-days/day.js 245 done`：做完后标记完成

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
我是 8 年前端，正在学「第 245 天：复盘日：LangGraph 生产化（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 35 周「LangGraph 生产化」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. LangGraph 的 Checkpoint 什么时候存、存了什么？
2. 进程崩溃后怎么恢复？哪些节点会重跑？
3. thread_id 怎么设计？
4. interrupt 和 Command(resume) 是怎么配合的？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 35 周「LangGraph 生产化」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. Checkpoint 与持久化
2. Human-in-the-loop：interrupt 与恢复
3. 子图与模块化
4. 流式事件输出
5. 时间旅行与状态回放

#### 闭卷三问（先作答，再看回忆卡）

1. LangGraph 的 Checkpoint 什么时候存、存了什么？
2. 进程崩溃后怎么恢复？哪些节点会重跑？
3. thread_id 怎么设计？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「安全与沙箱」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「LangGraph 生产化」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("节点执行次数:", CALLS)
```

- A. {'search': 1, 'write': 1}
- B. {'search': 2, 'write': 2}
- C. {'search': 1, 'write': 2}

<details><summary>答案与解析</summary>

**正确答案：C**。search 在崩溃前已经完成并存了 Checkpoint，恢复时不重跑；write 第一次崩了，恢复后从头再跑一次，所以是 2 次。

</details>

### 2. 看代码，猜输出

```python
# t-yes 暂停后
app.get_state({"configurable": {"thread_id": "t-yes"}}).next
```

- A. ()
- B. ('run_tool',)
- C. ('approve',)

<details><summary>答案与解析</summary>

**正确答案：C**。图停在 approve 节点里面，这个节点还没完成，所以 next 仍然是 approve，恢复时从它开始。

</details>

### 3. 先作答

给有子图的应用加持久化，checkpointer 要传给谁？

- A. 只传给父图的 compile，子图自动沿用
- B. 父图和每个子图都要各传一个
- C. 只传给子图

<details><summary>答案与解析</summary>

**正确答案：A**。父图编译时传 checkpointer，子图执行时会沿用父图的，子图内部状态也会被记录。

</details>

### 4. 先作答

stream_mode=["updates", "values"]，不写 version（默认 v1），每个事件是什么形状？

- A. {"type": ..., "data": ...} 字典
- B. (模式名, 数据) 元组
- C. 只有数据，分不清来自哪种模式

<details><summary>答案与解析</summary>

**正确答案：B**。v1 下多模式返回 (mode, data) 元组；v2 统一返回带 type / ns / data 的字典。

</details>

### 5. 看代码，猜输出

```python
# 今天代码：回放 before_search 之后
print("回放后执行次数:", RUNS)
```

- A. {'plan': 2, 'search': 2}
- B. {'plan': 1, 'search': 2}
- C. {'plan': 1, 'search': 1}

<details><summary>答案与解析</summary>

**正确答案：B**。回放点在 plan 完成之后，所以 plan 不重跑，只有 search 再跑一次。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LangGraph 的 Checkpoint 什么时候存、存了什么？</summary>

每个 super-step 结束后存一次，内容是完整 State、下一步要跑的节点 next、metadata（step、source）和父快照引用，按 thread_id 串成历史。

</details>

<details><summary>2. 进程崩溃后怎么恢复？哪些节点会重跑？</summary>

重新编译图、连同一个存储，用同一个 thread_id 调 invoke(None)；已完成的节点不重跑，崩溃时正在跑的节点会重跑，所以副作用要幂等。

</details>

<details><summary>3. thread_id 怎么设计？</summary>

按任务粒度，一个 run 一个 thread_id，不要用 user_id；YokeAgent 里直接用 run_id。

</details>

<details><summary>4. interrupt 和 Command(resume) 是怎么配合的？</summary>

interrupt(value) 让图在节点里暂停并把 value 交给调用方，状态存进 Checkpoint；用同一个 thread_id 调 invoke(Command(resume=x))，节点从头重跑，interrupt 这次直接返回 x。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M35 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 35 周「LangGraph 生产化」，范围是：Checkpoint 与持久化；Human-in-the-loop：interrupt 与恢复；子图与模块化；流式事件输出；时间旅行与状态回放。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day244](../Day244/README.md) ｜ [总目录](../INDEX.md) ｜ [Day246 →](../Day246/README.md)
