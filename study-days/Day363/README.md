# Day 363 · 项目 M52：年度演示与开源

> 第 52 周 · 下一年路线 ｜ 阶段 P6 · 投递与面试
> 日期：2027-12-11（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M52：年度演示与开源。录完 YokeAgent + YokeDev 的完整演示视频，写一页纸年度总结，定下一年方向和目标，决定开源范围、选好 LICENSE，并用开源前检查脚本确认没有密钥、没有 .env、没有大文件

**为什么值得学**：这是全年最后一个里程碑：演示视频是面试和开源最好的入口，年度总结是下一年的起点。开源前不做检查，一个泄露的密钥就可能带来真金白银的损失

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M52 的验收标准？
2. 开源前必须检查什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，目标是 **M52：年度演示与开源**。交付物：完整演示两个项目，整理全年数据，决定是否开源运营。验收标准：① 录一个完整演示视频；② 一页纸年度总结；③ 下一年方向和目标；④ 决定开源范围并整理 LICENSE。下面 7 步按顺序做。

**第 1 步：补齐演示前的缺口（20 分钟）**：昨天的检查出了两项：YokeDev 段没有备用录屏、录屏还没准备好。先录 3 段备用录屏，再跑一遍 `make demo-reset` 和预检。

**第 2 步：录完整演示视频（50 分钟）**：按第 362 天的脚本录 10 分钟版，再剪一个 3 分钟版（只留架构、杀 Worker、审批、YokeDev 结果）。**坑**：录屏前关掉通知、换演示账号；画面里不能出现真实密钥、真实客户数据、公司内网地址。视频上传后 README 顶部放链接。

**第 3 步：一页纸年度总结（30 分钟）**：用第 365 天的模板，先跑今天的数据脚本（第 365 天的代码）拿到全年数字。一页纸只放：完成率、里程碑、两个项目各 3 个关键数字、3 个最有说服力的故事、3 个教训。

**第 4 步：决定开源范围（20 分钟）**

| 开源 | 不开源 | 原因 |
| --- | --- | --- |
| Runtime、工具系统、评测框架、前端 | 真实的 Prompt 配置、客户数据、评测集里的真实对话 | 前者是可复用的工程能力，后者涉及隐私和他人数据 |
| 演示用的种子数据、假模型回放 | 部署脚本里的服务器地址和账号 | 别人要能本地跑起来，但不能看到你的线上环境 |

**LICENSE 怎么选**：MIT 最宽松、最简单；Apache-2.0 同样宽松，但多了专利授权和"修改要标注"的条款，公司更愿意用。平台类项目推荐 Apache-2.0。**坑**：仓库里如果复制过别人的代码，要确认对方的许可证兼容并保留版权声明。

**第 5 步：开源前检查（30 分钟）**：先跑今天的检查脚本（扫描密钥、.env、大文件、LICENSE、README 章节），再跑真实工具：

```
gitleaks detect --source . --log-opts="--all"     # 扫描整个 Git 历史，不只是当前文件
git log --all --full-history -- .env              # 确认 .env 从来没被提交过
git rev-list --objects --all | git cat-file --batch-check | sort -k3 -n | tail   # 找历史里的大文件
```

**历史里发现过密钥**：先去平台把密钥**轮换掉**（这一步最重要），再用 `git filter-repo` 清理历史，最后强推。只删文件不够，历史里还能找到。强推和把仓库改成公开都是不可逆的动作，做之前再确认一遍范围。

**第 6 步：开源配套（20 分钟）**：README（一句话介绍、演示视频、快速开始、架构、License）、CONTRIBUTING.md（怎么本地跑、怎么提 PR）、issue 模板、`.env.example`（只有变量名和占位符）。

**第 7 步：下一年方向和目标（10 分钟）**：把第 361 天的季度排期写进年度总结的最后一节，定下"是否继续运营开源"：如果运营，每月至少处理一次 issue、每季度一个版本；不运营，就在 README 写明"作为作品集维护，不保证更新"。

下面的代码是开源前检查的最小版本，仓库内容放在内存里，密钥都是运行时拼出来的假占位符。

**面试这样答：**（被问"你的项目开源了吗，开源前做了什么"）开源了核心的 Runtime、工具系统和评测框架，Prompt 配置和真实数据没有开源。开源前我做了三件事：用 gitleaks 扫了整个 Git 历史，确认没有密钥和 .env 被提交过；大文件改成 Release 附件；选了 Apache-2.0，因为有专利授权条款，公司用起来更放心。演示用的是种子数据和录制的模型回放，别人 clone 下来不配模型密钥也能跑通。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day363_oss_check.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 363        # 打开这一天
node study-days/day.js 363 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day363_oss_check.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 22 | `def ignored()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# M52 开源前检查：扫描仓库里的疑似密钥、未忽略的 .env、缺失的 LICENSE / README 章节和大文件（仓库内容为内存中的示例）
import re
```

#### 第 2 段 · 原文件第 4～13 行

```python
FAKE_SK = "sk-" + "FAKE" * 6  # 假的占位符，运行时拼出来，源码里不出现完整的"像密钥"的字面量
FAKE_GH = "ghp_" + "FAKE" * 9
REPO = {  # 路径 -> 内容
    "README.md": "# YokeAgent\n## 快速开始\n## 架构\n## 演示视频\n",
    ".gitignore": ".venv/\n__pycache__/\n",
    ".env": f"OPENAI_API_KEY={FAKE_SK}\n",
    "app/config.py": "API_KEY = os.environ['OPENAI_API_KEY']  # 从环境变量读，正确\n",
    "scripts/seed.py": f"TOKEN = '{FAKE_GH}'\n",
    "data/demo.sqlite": "x" * 6_000_000,
}
```

#### 第 3 段 · 原文件第 14～20 行

```python
SECRET_PATTERNS = {
    "OpenAI Key": re.compile(r"sk-[A-Za-z0-9]{20,}"),
    "GitHub Token": re.compile(r"ghp_[A-Za-z0-9]{30,}"),
    "私钥": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
}
README_NEED = ("快速开始", "架构", "演示视频", "License")
MAX_BYTES = 5_000_000
```

#### 第 4 段 · 原文件第 22～24 行

```python
def ignored(path: str) -> bool:
    rules = [r.strip() for r in REPO.get(".gitignore", "").splitlines() if r.strip()]
    return any(path == r or path.startswith(r.rstrip("/") + "/") for r in rules)
```

#### 第 5 段 · 原文件第 26～41 行

```python
problems: list[str] = []
for path in sorted(REPO):
    text = REPO[path]
    if ignored(path):
        continue
    for name, pat in SECRET_PATTERNS.items():
        for m in pat.finditer(text):
            problems.append(f"[阻断] {path} 疑似 {name}：{m.group()[:6]}***")
    if path == ".env" or path.endswith("/.env"):
        problems.append(f"[阻断] {path} 没有写进 .gitignore")
    if len(text) > MAX_BYTES:
        problems.append(f"[警告] {path} 有 {len(text) / 1e6:.1f} MB，改用 Release 附件或 Git LFS")
if "LICENSE" not in REPO:
    problems.append("[阻断] 缺少 LICENSE（个人项目常用 MIT 或 Apache-2.0）")
for sec in README_NEED:
    if f"## {sec}" not in REPO["README.md"]:
```

#### 第 6 段 · 原文件第 42 行

```python
        problems.append(f"[警告] README 缺少章节：{sec}")
```

#### 第 7 段 · 原文件第 44～48 行

```python
for p in problems:
    print(p)
blocked = sum(p.startswith("[阻断]") for p in problems)
print(f"共 {len(problems)} 个问题，其中阻断 {blocked} 个：{'不能公开' if blocked else '可以公开'}")
print("提醒：已经提交过的密钥要先轮换，再用 git filter-repo 清历史，只删文件不够")
```

### 参考输出（你的程序最后应该打印出这些）

```text
[阻断] .env 疑似 OpenAI Key：sk-FAK***
[阻断] .env 没有写进 .gitignore
[警告] data/demo.sqlite 有 6.0 MB，改用 Release 附件或 Git LFS
[阻断] scripts/seed.py 疑似 GitHub Token：ghp_FA***
[阻断] 缺少 LICENSE（个人项目常用 MIT 或 Apache-2.0）
[警告] README 缺少章节：License
共 6 个问题，其中阻断 4 个：不能公开
提醒：已经提交过的密钥要先轮换，再用 git filter-repo 清历史，只删文件不够
```

## 本周项目里程碑 M52

**年度演示与开源** ｜ 技术栈：复盘

完整演示两个项目，整理全年数据，决定是否开源运营

验收标准：

- [ ] 录一个完整演示视频
- [ ] 一页纸年度总结
- [ ] 下一年方向和目标
- [ ] 决定开源范围并整理 LICENSE

**面试讲法**：-

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码检查出几个阻断问题？

- A. 2 个
- B. 4 个
- C. 6 个

<details><summary>答案与解析</summary>

**正确答案：B**。.env 里的疑似 Key、.env 没被忽略、seed.py 里的疑似 Token、缺 LICENSE，共 4 个阻断；另有 2 个警告。

</details>

### 2. 先作答

发现 Git 历史里提交过真实 API Key，第一步做什么？

- A. 删掉那个文件再提交
- B. 去平台轮换（作废）这个密钥
- C. 把仓库设为私有

<details><summary>答案与解析</summary>

**正确答案：B**。密钥可能已经被看到或被抓取，先作废；然后再清历史。

</details>

### 3. 先作答

Apache-2.0 比 MIT 多了什么？

- A. 禁止商用
- B. 明确的专利授权和"修改要标注"条款
- C. 要求开源衍生作品

<details><summary>答案与解析</summary>

**正确答案：B**。两者都允许商用；"要求衍生作品开源"是 GPL 类许可证。

</details>

### 4. 先作答

下面哪个不应该开源？

- A. Runtime 和工具系统
- B. 演示用的种子数据
- C. 评测集里的真实用户对话

<details><summary>答案与解析</summary>

**正确答案：C**。涉及他人隐私，不能公开。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M52 的验收标准？</summary>

录一个完整演示视频、一页纸年度总结、下一年方向和目标、决定开源范围并整理 LICENSE。

</details>

<details><summary>2. 开源前必须检查什么？</summary>

整个 Git 历史里的密钥（gitleaks）、.env 是否被提交过、大文件、LICENSE、README；发现泄露先轮换密钥再清历史。

</details>

## 动手任务

按上面 7 步完成 M52：① 10 分钟和 3 分钟两版演示视频，链接放进 README；② `yoke-agent/docs/review/annual.md` 一页纸年度总结（第 365 天细化）；③ 下一年方向和目标（季度排期）；④ `docs/open-source.md` 写清开源范围和不开源的部分、LICENSE 选择理由；⑤ gitleaks 扫描结果截图。把仓库改成公开前，再确认一遍开源范围。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位开源项目的维护者，帮我检查 YokeAgent 能不能开源。我会告诉你仓库的目录结构、README 和我打算开源的范围。规则：不要替我改；先问我"有没有扫过整个 Git 历史""有没有复制过别人的代码""演示数据从哪来"；指出可能泄露隐私或密钥的地方；问我 LICENSE 为什么选这个；最后列出开源前必须完成的清单，按"阻断 / 建议"分级。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 363 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day362](../Day362/README.md) ｜ [总目录](../INDEX.md) ｜ [Day364 →](../Day364/README.md)
