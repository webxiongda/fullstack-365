# Day 241 · 文件编辑：diff / patch 策略

> 第 35 周 · Coding Agent 原理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-11（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能比较整文件重写、search/replace、unified diff 三种编辑策略，用 difflib 生成补丁，并写出一个会找偏移、遇到冲突就报出行号的 apply 函数

**为什么值得学**："Agent 改文件"最容易出事：改错位置、覆盖别人的改动、补丁打不上。M35 的验收标准就有"patch 失败时能给出冲突位置"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 改文件的三种策略怎么选？
2. 补丁打不上时怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| unified diff | git diff 输出的那种格式：`---` / `+++` 文件头、`@@ -3,5 +3,5 @@` 块头、空格开头是上下文、`-` 删除、`+` 新增 |
| hunk | diff 里的一个改动块，从一个 `@@` 到下一个 `@@` |
| 上下文行 context | 改动前后没变的几行，用来确认"改的确实是这里" |
| 偏移 offset | 文件在别处多了或少了几行，导致 hunk 的位置和记录的行号对不上，但内容仍然能匹配 |
| 冲突 conflict | 上下文或要删除的行和文件当前内容对不上，补丁不能安全地打上 |

**结论**：Agent 改文件有三种方式，**越小越好、越可校验越好**。小改动优先 search/replace（旧片段唯一匹配才替换），跨多处的改动用 unified diff（带上下文校验），新文件或几乎全改才整文件写。无论哪种，**打不上就报清楚冲突在哪，绝不硬改**，然后让模型重新读文件再生成。

**1. 三种编辑策略对比**

| 策略 | 模型输出 | 优点 | 风险 |
| --- | --- | --- | --- |
| 整文件重写 | 文件完整新内容 | 格式最简单，不会"打不上" | 大文件 token 贵、慢；模型可能悄悄丢掉没看到的代码；会覆盖并发改动 |
| search/replace | 旧片段 + 新片段 | 小、准，匹配不唯一就拒绝 | 模型抄旧片段时空格、缩进不一致就匹配不上 |
| unified diff | 标准 diff | 一次改多处；能用 git apply 校验；人能直接审查 | 模型写的行号常常不准，需要按上下文找位置 |

开源工具的选择也是这几种（以各项目当前文档为准）：Aider 支持 search/replace 块、整文件、udiff 多种格式并按模型选择；Claude Code 的 Edit 工具是精确字符串替换，要求唯一；Codex CLI 用自定义的 apply_patch 补丁格式。

**2. 用 difflib 生成补丁**

```
difflib.unified_diff(old_lines, new_lines, "a/retry.py", "b/retry.py", n=2, lineterm="")
```

`n=2` 表示每个 hunk 前后各带 2 行上下文（git 默认 3 行）。今天的输出里块头是 `@@ -3,5 +3,5 @@`：旧文件从第 3 行开始共 5 行，新文件也是第 3 行开始 5 行。`lineterm=""` 是因为我们的行没有换行符。

**3. apply 的三步**

- **拆 hunk**：每个 hunk 得到起始行、旧块（上下文 + 删除行）、新块（上下文 + 新增行）。
- **找位置**：先在记录的行号找旧块；对不上就在前后 `fuzz=3` 行里找，离原位置近的优先。前面的 hunk 改变了行数，要用 `shift` 修正后面 hunk 的位置。今天"文件顶部多了 2 行"的情况就是靠偏移找到的。
- **找不到就报冲突**：指出第几行期望什么、实际是什么。今天的输出是 `冲突 @ 第 6 行：期望 ' pass'，实际 ' log()'`，模型看到这个就知道"有人改过这里，先重新读"。

**4. 真实项目用 git apply**：自己写 apply 是为了理解原理，生产直接用 git：

```
git apply --check patch.diff        # 只检查不修改，失败时输出 error: patch failed: calc.py:1
git apply patch.diff                # 真正应用
git apply --3way patch.diff         # 打不上时尝试三方合并，留下冲突标记
```

第 244 天 M35 的 `apply_patch` 就是先 `--check` 再应用，从 stderr 里解析出 `文件:行号` 回给模型。

**5. 让编辑更稳的细节**

- **改前先读**：工具层记录"这个文件最后一次被 Agent 读取时的内容哈希"，edit 时如果文件已变（别的步骤或人改过），直接拒绝并要求重读。这能防止"基于过期内容改文件"。
- **改后立刻校验**：Python 文件改完跑一次 `py_compile` 或 ruff，语法错了马上回滚这次 edit，而不是等到跑测试。
- **空白字符**：模型最常见的匹配失败是缩进和行尾空格。可以先精确匹配，失败后再尝试"忽略行尾空白"的宽松匹配，但宽松匹配命中多处时仍然拒绝。
- **每次编辑都留 diff**：所有改动都能列出来审查，也能整体撤回（第 243 天的 worktree）。

**前端类比**：search/replace 就像你在 VS Code 里"查找替换"时要求只有 1 个匹配；unified diff 就是 GitHub PR 里看到的那个视图；fuzz 找偏移有点像 `git rebase` 时 git 自动把你的改动挪到新位置。

**在 YokeAgent 里**：YokeDev 默认给模型 `edit`（search/replace）和 `apply_patch` 两个编辑工具，新文件用 `write_file`。每次编辑记一个 Step，带改动前后的 diff，前端 Run 详情页直接渲染成 diff 视图（第 32 周的时间线组件）。

**面试这样答：**Agent 改文件我用三种策略：小改动用 search/replace，旧片段必须唯一匹配；跨多处的改动用 unified diff，先 git apply --check 校验；新文件才整文件写，因为整文件重写贵，还可能丢掉模型没看到的代码。补丁先在原行号找，找不到就在附近按上下文找偏移，还对不上就报冲突的文件和行号，绝不硬改，让模型重新读文件再生成。另外我会记录文件最后被读取时的哈希，内容变了就拒绝编辑，改完立刻做语法检查。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day241_patch.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 241        # 打开这一天
node study-days/day.js 241 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day241_patch.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def apply_patch()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 用 difflib 生成 unified diff，再手写一个 apply：上下文对不上就报冲突位置，行号偏移时自动找附近位置
import difflib
import re
```

#### 第 2 段 · 原文件第 5～9 行

```python
OLD = ["def retry(fn, times=3):", "    for i in range(times):", "        try:",
       "            return fn()", "        except Exception:", "            pass", "    return None"]
NEW = ["def retry(fn, times=3):", "    for i in range(times):", "        try:",
       "            return fn()", "        except TimeoutError as e:", "            last = e",
       "    raise last"]
```

#### 第 3 段 · 原文件第 11～12 行

```python
patch = list(difflib.unified_diff(OLD, NEW, "a/retry.py", "b/retry.py", n=2, lineterm=""))
print("\n".join(patch))
```

#### 第 4 段 · 原文件第 15～30 行

```python
def apply_patch(lines: list[str], patch: list[str], fuzz: int = 3) -> list[str]:
    out, i, hunks = list(lines), 0, []
    while i < len(patch):                           # 1. 把补丁拆成 hunk：(起始行, 旧块, 新块)
        m = re.match(r"@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@", patch[i])
        i += 1
        if not m:
            continue
        old, new = [], []
        while i < len(patch) and not patch[i].startswith("@@"):
            tag, text = patch[i][0], patch[i][1:]
            if tag in " -":
                old.append(text)
            if tag in " +":
                new.append(text)
            i += 1
        hunks.append((int(m.group(1)) - 1, old, new))
```

#### 第 5 段 · 原文件第 31～43 行

```python
    shift = 0
    for start, old, new in hunks:                   # 2. 逐个 hunk 找位置：先原位，再前后 fuzz 行
        want = start + shift
        for pos in sorted(range(want - fuzz, want + fuzz + 1), key=lambda p: (abs(p - want), p)):
            if 0 <= pos and out[pos:pos + len(old)] == old:
                out[pos:pos + len(old)] = new
                shift += len(new) - len(old)
                break
        else:                                       # 3. 找不到：报冲突，给出期望和实际，不要硬改
            got = out[want:want + len(old)]
            bad = next(k for k in range(len(old)) if k >= len(got) or got[k] != old[k])
            raise ValueError(f"冲突 @ 第 {want + bad + 1} 行：期望 {old[bad]!r}，实际 {got[bad] if bad < len(got) else 'EOF'!r}")
    return out
```

#### 第 6 段 · 原文件第 46～56 行

```python
print("--- 原样应用 ---")
print(apply_patch(OLD, patch) == NEW)
print("--- 文件顶部多了 2 行（行号偏移）---")
shifted = ["import time", ""] + OLD
print(apply_patch(shifted, patch)[2:] == NEW)
print("--- 别人先改了同一段（冲突）---")
edited = OLD[:4] + ["        except Exception:", "            log()"] + OLD[6:]
try:
    apply_patch(edited, patch)
except ValueError as e:
    print(e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
--- a/retry.py
+++ b/retry.py
@@ -3,5 +3,5 @@
         try:
             return fn()
-        except Exception:
-            pass
-    return None
+        except TimeoutError as e:
+            last = e
+    raise last
--- 原样应用 ---
True
--- 文件顶部多了 2 行（行号偏移）---
True
--- 别人先改了同一段（冲突）---
冲突 @ 第 6 行：期望 '            pass'，实际 '            log()'
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，补丁的块头是？

- A. @@ -1,7 +1,7 @@
- B. @@ -3,5 +3,5 @@
- C. @@ -5,3 +5,3 @@

<details><summary>答案与解析</summary>

**正确答案：B**。改动在第 5～7 行，n=2 再往前带 2 行上下文，所以从第 3 行开始共 5 行。

</details>

### 2. 先作答

# 文件顶部多了 2 行，apply_patch 为什么还能成功？

- A. difflib 自动更新了行号
- B. 原位置对不上后，在前后 fuzz=3 行内按上下文找到了偏移 2 行的位置
- C. 它直接把整个文件替换了

<details><summary>答案与解析</summary>

**正确答案：B**。旧块内容没变，只是位置往下挪了 2 行，在 fuzz 范围内能找到。

</details>

### 3. 先作答

# 别人先把 pass 改成 log()，再打同一个补丁会怎样？

- A. 覆盖成补丁里的新内容
- B. 报冲突：第 6 行期望 pass 实际 log()
- C. 静默跳过这个 hunk

<details><summary>答案与解析</summary>

**正确答案：B**。要删除的行和当前文件不一致，补丁不能安全应用，报出行号让模型重新读。

</details>

### 4. 先作答

一个 3000 行的文件只改 2 处，最不推荐哪种编辑方式？

- A. search/replace
- B. unified diff
- C. 整文件重写

<details><summary>答案与解析</summary>

**正确答案：C**。整文件重写要输出 3000 行，又贵又慢，还可能丢掉模型没注意到的代码。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 改文件的三种策略怎么选？</summary>

小改动用 search/replace（唯一匹配才改）；跨多处用 unified diff（git apply --check 校验）；新文件或几乎全改才整文件写。

</details>

<details><summary>2. 补丁打不上时怎么处理？</summary>

先按上下文在附近找偏移；仍对不上就报冲突文件和行号、期望和实际内容，不硬改，让模型重新读文件再生成。

</details>

## 动手任务

给今天的 `apply_patch` 加两个能力：① 支持一个补丁里有多个 hunk（构造一个同时改第 1 行和第 7 行的 NEW，用 n=1 生成补丁验证 shift 生效）；② 写一个 `edit(text, old, new)` 的 search/replace 版本：先精确匹配，0 次时再试"忽略每行行尾空格"的宽松匹配，宽松匹配命中多处仍然拒绝。交付：代码 + 3 组输出（成功、宽松匹配成功、多处匹配被拒）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Coding Agent 的文件编辑策略：整文件重写、search/replace、unified diff，并手写了带偏移查找和冲突报告的 apply（粘贴代码）。请你扮演面试官追问：三种策略各适合什么情况、模型生成的 diff 行号不准怎么办、Agent 改文件时人也在改同一个文件怎么办、怎么保证改动可以撤回。一次一个问题，等我回答后再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 241 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day240](../Day240/README.md) ｜ [总目录](../INDEX.md) ｜ [Day242 →](../Day242/README.md)
