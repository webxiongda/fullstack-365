// 第 225～238 天（第 33～34 周：版本与配置管理、性能与成本）。所有 verified: true 的代码都用 Python 3.12 实际运行过，output 为真实输出；大模型一律用假模型，时间一律用假时钟，不联网。
Object.assign(window.DAYS, {
  225: {
    goal: "能把 Prompt 当成代码来管：版本只追加不修改、内容哈希去重、用标签（production / staging）指向版本，并用 sqlite3 跑通发布、上线和回滚",
    why: "\"你们改 Prompt 怎么管理、出问题怎么回滚\"是 Agent 平台岗的常见追问；M33 的配置版本管理就是从今天的 Prompt 版本表长出来的",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Prompt 版本</td><td>某个 Prompt 在某一时刻的完整快照，有递增的版本号，发布后不再修改</td></tr>
<tr><td>不可变（immutable）</td><td>版本一旦写入就不能 UPDATE / DELETE，想改只能发布新版本</td></tr>
<tr><td>内容哈希 sha</td><td>对模板文本算 sha256，内容一样哈希就一样，用来去重和校验"线上跑的到底是哪份文本"</td></tr>
<tr><td>标签 label</td><td>production、staging 这类名字，只是指向某个版本号的指针，上线和回滚都是移动指针</td></tr>
<tr><td>模板变量</td><td>Prompt 里的 <code>{company}</code>、<code>{q}</code> 这种占位符，运行时再填</td></tr>
<tr><td>可追溯</td><td>每次 Run 都记下用了哪个 Prompt 的哪个版本和 sha，出问题能定位到具体改动</td></tr>
</table>
<p><b>结论</b>：Prompt 决定了 Agent 的行为，改一句话就可能让成功率掉 10 个点，所以它要按代码的标准管：<b>每次修改生成新版本，旧版本不可变；业务代码只引用"名字 + 标签"，不写死文本；上线 = 把 production 标签指向新版本，回滚 = 指回旧版本</b>。整个过程不需要重新部署代码。</p>
<p><b>1. 为什么不能直接写在代码里</b>：Prompt 写死在 Python 字符串里，改一次就要发一次版，产品和运营想调措辞只能找开发；更麻烦的是线上出问题时，你很难回答"这次 Run 用的是哪版 Prompt"。把 Prompt 存进数据库、带版本号，就能做到：改 Prompt 不发版、每次 Run 可追溯、出事秒级回滚。代价是多了一张表和一套发布流程，Prompt 修改也要走评审，这正是我们想要的。</p>
<p><b>2. 表怎么设计</b>（今天用 sqlite3 演示，生产用 PostgreSQL，写法几乎一样）</p>
<pre>CREATE TABLE prompt_version (
  name TEXT, version INTEGER, template TEXT, sha TEXT, note TEXT,
  created_by TEXT, created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (name, version));
CREATE TABLE prompt_label (name TEXT, label TEXT, version INTEGER,
  PRIMARY KEY (name, label));</pre>
<ul>
<li><b>不可变靠数据库保证，不靠自觉</b>：今天的代码用 <code>BEFORE UPDATE</code> / <code>BEFORE DELETE</code> 触发器直接 <code>RAISE(ABORT)</code>。PostgreSQL 里可以写同样的触发器，再加上"应用账号只有 INSERT 和 SELECT 权限"。</li>
<li><b>内容哈希去重</b>：重复提交同样的文本不产生新版本，代码里第三次 <code>publish</code> 返回的还是 2。sha 还会写进 Run 记录，排查时对一下 sha 就知道线上文本有没有被人绕过流程改过。</li>
<li><b>标签表单独一张</b>：标签是"可变的指针"，版本是"不可变的数据"，两者分开，权限也可以分开（谁能发布、谁能改 production）。</li>
</ul>
<p><b>3. 前端类比</b>：这套设计和 <b>npm</b> 一模一样。<code>npm publish</code> 发布的版本不能覆盖（同一版本号不能再发）；<code>latest</code>、<code>next</code> 是 dist-tag，<code>npm dist-tag add pkg@1.2.0 latest</code> 只是移动指针。也像前端静态资源的<b>内容哈希文件名</b>：<code>app.3f9a1c.js</code> 内容不变哈希不变，回滚就是让 index.html 重新指向旧文件。</p>
<p><b>4. 版本号用什么</b>：自增整数最简单，适合平台内部；也可以用语义化版本（1.2.0），但 Prompt 很难判断"是不是破坏性改动"，所以 YokeAgent 用<b>自增版本号 + 备注 + sha</b>，"有多大影响"交给评测结果说话（第 227 天）。</p>
<p><b>5. 渲染和追溯</b>：<code>render("support", "production", q=...)</code> 返回版本号、sha 和渲染后的文本。Agent Runtime 把 <code>prompt_name / prompt_version / prompt_sha</code> 写进 Run 表和 Trace 的 Span 属性里（第 30 周）。这样在 Langfuse 里看到一条失败的 Trace，就能直接跳到对应的 Prompt 版本。注意：模板变量缺了会抛 <code>KeyError</code>，发布时应该用一组样例变量先渲染一遍做校验。</p>
<p><b>6. 常见坑</b></p>
<ul>
<li>给 production 标签做了缓存却没有失效机制：标签改了，Worker 还在用旧版本。做法是缓存时间短（例如 30 秒）或者改标签时发通知让 Worker 刷新。</li>
<li>只版本化了 Prompt，没版本化模型名、温度、工具列表：明天会讲，这些要合成一份<b>配置快照</b>一起版本化。</li>
<li>允许"临时改一下线上 Prompt"：没有版本记录的修改是事故复盘时最难查的。</li>
</ul>
<p><b>在 YokeAgent 里</b>：每个 Agent 的系统提示词、工具描述、Few-shot 示例都存在版本表里，后台的 Prompt 编辑页每次保存都是一次 publish，页面上显示版本历史和 diff；Run 详情页能看到这次用的版本号。</p>
<p><b>面试这样答：</b>我把 Prompt 当代码管理。数据库里有一张版本表，每次修改都插入新版本，旧版本用触发器和数据库权限保证不可变，内容用 sha256 去重。另有一张标签表，production、staging 只是指向版本号的指针，业务代码只按名字加标签取 Prompt。上线就是把 production 指向新版本，回滚就是指回旧版本，不用重新部署。每次 Run 都记录 Prompt 的版本号和 sha，出问题能直接定位到是哪次改动。</p>`,
    code: {"file":"day225_prompt_versions.py","verified":true,"src":"# Prompt 版本管理：版本只追加不修改；\"production\" 这类标签像 npm 的 dist-tag，只是指向某个版本的指针\nimport hashlib\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.executescript(\"\"\"\nCREATE TABLE prompt_version (\n  name TEXT NOT NULL, version INTEGER NOT NULL, template TEXT NOT NULL,\n  sha TEXT NOT NULL, note TEXT NOT NULL, PRIMARY KEY (name, version));\nCREATE TABLE prompt_label (name TEXT, label TEXT, version INTEGER, PRIMARY KEY (name, label));\nCREATE TRIGGER pv_no_update BEFORE UPDATE ON prompt_version\nBEGIN SELECT RAISE(ABORT, '版本不可变：请发布新版本'); END;\nCREATE TRIGGER pv_no_delete BEFORE DELETE ON prompt_version\nBEGIN SELECT RAISE(ABORT, '版本不可删除'); END;\n\"\"\")\n\n\ndef publish(name: str, template: str, note: str) -> int:\n    sha = hashlib.sha256(template.encode()).hexdigest()[:8]\n    same = db.execute(\"SELECT version FROM prompt_version WHERE name=? AND sha=?\", (name, sha)).fetchone()\n    if same:\n        return same[0]                      # 内容完全一样：不产生新版本，返回已有版本号\n    v = db.execute(\"SELECT COALESCE(MAX(version), 0) + 1 FROM prompt_version WHERE name=?\", (name,)).fetchone()[0]\n    db.execute(\"INSERT INTO prompt_version VALUES (?, ?, ?, ?, ?)\", (name, v, template, sha, note))\n    return v\n\n\ndef set_label(name: str, label: str, version: int) -> None:\n    db.execute(\"INSERT INTO prompt_label VALUES (?, ?, ?) ON CONFLICT(name, label) \"\n               \"DO UPDATE SET version = excluded.version\", (name, label, version))\n\n\ndef render(name: str, label: str, **variables: str) -> tuple[int, str, str]:\n    # 业务代码只认\"名字 + 标签\"，不写死版本号；返回版本号和 sha，写进 Run 记录方便追溯\n    v, tpl, sha = db.execute(\n        \"SELECT p.version, p.template, p.sha FROM prompt_label l JOIN prompt_version p \"\n        \"ON p.name = l.name AND p.version = l.version WHERE l.name=? AND l.label=?\", (name, label)).fetchone()\n    return v, sha, tpl.format(**variables)\n\n\nv1 = publish(\"support\", \"你是客服助手。用户问题：{q}\", \"初版\")\nv2 = publish(\"support\", \"你是{company}的客服助手，只回答售后问题。用户问题：{q}\", \"限定范围\")\nagain = publish(\"support\", \"你是{company}的客服助手，只回答售后问题。用户问题：{q}\", \"重复提交\")\nprint(\"发布:\", v1, v2, \"重复内容返回:\", again)\n\nset_label(\"support\", \"production\", v1)\nset_label(\"support\", \"staging\", v2)\nprint(\"production ->\", render(\"support\", \"production\", q=\"怎么退货\"))\nprint(\"staging    ->\", render(\"support\", \"staging\", company=\"Yoke\", q=\"怎么退货\"))\n\nfor sql in [\"UPDATE prompt_version SET template='偷偷改' WHERE version=1\",\n            \"DELETE FROM prompt_version WHERE version=1\"]:\n    try:\n        db.execute(sql)\n    except sqlite3.IntegrityError as e:\n        print(\"被拦住:\", e)\n\nset_label(\"support\", \"production\", v2)      # 上线 = 移动指针，回滚 = 指回 v1\nprint(\"上线后 production ->\", render(\"support\", \"production\", company=\"Yoke\", q=\"怎么退货\")[:2])\nfor row in db.execute(\"SELECT version, sha, note FROM prompt_version ORDER BY version\"):\n    print(\"历史:\", row)","run":"python day225_prompt_versions.py","output":"发布: 1 2 重复内容返回: 2\nproduction -> (1, 'c532f621', '你是客服助手。用户问题：怎么退货')\nstaging    -> (2, 'eca2ea30', '你是Yoke的客服助手，只回答售后问题。用户问题：怎么退货')\n被拦住: 版本不可变：请发布新版本\n被拦住: 版本不可删除\n上线后 production -> (2, 'eca2ea30')\n历史: (1, 'c532f621', '初版')\n历史: (2, 'eca2ea30', '限定范围')"},
    quiz: [
      {"code":"# 运行今天的代码，第一行输出是？\nprint(\"发布:\", v1, v2, \"重复内容返回:\", again)","opts":["发布: 1 2 重复内容返回: 3","发布: 1 2 重复内容返回: 2","发布: 1 2 重复内容返回: None"],"ans":1,"explain":"第三次提交的文本和 v2 完全一样，sha 相同，publish 直接返回已有的版本号 2，不产生新版本。"},
      {"code":"# 执行这句会怎样？\ndb.execute(\"UPDATE prompt_version SET template='偷偷改' WHERE version=1\")","opts":["成功修改 v1","抛 sqlite3.IntegrityError：版本不可变：请发布新版本","静默忽略"],"ans":1,"explain":"BEFORE UPDATE 触发器里 RAISE(ABORT, ...) 会让语句失败，Python 侧拿到的是 sqlite3.IntegrityError。"},
      {"code":"线上发现新版 Prompt 让成功率下降，最快的回滚方式是？","opts":["改回代码里的字符串再发版","把 production 标签指回上一个版本号","删除新版本"],"ans":1,"explain":"标签是指针，回滚就是改一行 prompt_label，秒级生效；版本本身不可删除。"},
      {"code":"Run 表里为什么除了 prompt_version 还要记 prompt_sha？","opts":["sha 更短，省空间","用来核对线上实际用的文本，发现绕过流程的修改","sha 用来排序"],"ans":1,"explain":"版本号说的是\"应该是哪份\"，sha 证明\"实际是哪份\"，两者对不上就说明有人绕过了发布流程。"},
    ],
    recall: [
      ["Prompt 版本管理的核心设计？","版本表只追加、触发器和权限保证不可变、sha 去重；标签表是可变指针；业务按名字 + 标签取用；上线和回滚都是移动指针。"],
      ["为什么每次 Run 要记 Prompt 版本和 sha？","出问题时能定位是哪次改动造成的，也能核对线上文本是否被绕过流程修改。"],
    ],
    task: `在今天代码基础上：① 加一个 <code>diff(name, a, b)</code>，用标准库 <code>difflib.unified_diff</code> 打印两个版本的文本差异；② 发布时用一组样例变量先渲染一遍，缺变量就拒绝发布并打印缺了哪个；③ 加一张 <code>run</code> 表，每次 render 插入一条 <code>(run_id, prompt_name, version, sha)</code>，最后打印"用 v1 的 Run 有几条、用 v2 的有几条"。交付：代码 + 运行输出。`,
    ai: "我今天用 sqlite3 实现了 Prompt 版本管理：版本表不可变（触发器拦 UPDATE / DELETE）、sha 去重、标签表做 production / staging 指针（代码粘贴在下面）。请你扮演 Agent 平台的技术负责人评审这个设计，追问我：标签缓存怎么失效、多人同时发布怎么办、Prompt 和模型配置要不要一起版本化、怎么证明线上跑的就是这一版。一次一个问题，等我回答后指出漏洞，不要直接给答案。",
  },

  226: {
    goal: "能把 Prompt、模型、工具、参数合成一份\"Agent 配置快照\"整体版本化，并用确定的哈希分桶做灰度：同一用户永远同一桶、放量时老用户不掉出、每次灰度换 salt",
    why: "\"新版 Agent 怎么上线、怎么控制影响面\"是 Agent 平台研发岗的高频题；灰度分桶写错（用了内置 hash、每次随机）是线上真实踩过的坑，M33 的按比例灰度就靠今天这套",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Agent 配置快照</td><td>把 Prompt 版本、模型名、工具列表、温度、步数上限等合成一份 JSON，整体有一个版本号</td></tr>
<tr><td>灰度发布 / 金丝雀 canary</td><td>新版本先只给一小部分用户用，观察指标没问题再逐步放量</td></tr>
<tr><td>分桶 bucket</td><td>把用户 ID 哈希后对 100 取余，得到 0～99 的桶号，桶号小于放量比例就用新版本</td></tr>
<tr><td>粘性 sticky</td><td>同一个用户每次请求都落在同一个桶，不会这次新版下次旧版</td></tr>
<tr><td>salt 盐</td><td>拼进哈希的一个字符串，每次灰度换一个，让"先吃螃蟹的人"每次不一样</td></tr>
<tr><td>白名单 allowlist</td><td>不管比例多少都先用新版本的用户，通常是内部员工</td></tr>
</table>
<p><b>结论</b>：Agent 的行为由<b>一整份配置</b>决定，所以版本化的单位是"配置快照"，不是单独的 Prompt。灰度时用 <b>sha256(agent:salt:user_id) % 100</b> 算桶号，桶号小于放量比例就走新版本。这个算法有三个性质：<b>确定</b>（重启、换机器结果都一样）、<b>粘性</b>（同一用户不来回跳）、<b>单调</b>（5% 放到 20% 时，原来那 5% 的人一定还在）。</p>
<p><b>1. 为什么要整份配置一起版本化</b>：Prompt v8 是配合 <code>create_ticket</code> 工具写的，如果只回滚 Prompt 不回滚工具，或者只换模型不换 Prompt，就会出现"每一项单独看都对，组合起来没测过"的情况。所以配置快照至少包括：</p>
<pre>{"version": 4, "prompt_version": 8, "model": "model-a-2026-06",
 "tools": ["search_kb", "create_ticket"], "temperature": 0.2,
 "max_steps": 12, "budget_cny": 2.0}</pre>
<p>今天代码用 <code>@dataclass(frozen=True)</code> 表示快照：创建后字段不能再改，和数据库里的不可变版本是同一个意思。模型名要写到<b>具体快照</b>（带日期的那种），不能写 <code>latest</code> 这类会自己变的别名，原因见明天。</p>
<p><b>2. 分桶的写法和坑</b></p>
<ul>
<li><b>不能用 Python 内置 <code>hash()</code></b>：字符串的 hash 每个进程用不同的随机种子（<code>PYTHONHASHSEED</code>），重启后同一个用户会换桶。也不能用 <code>random.random()</code>，那样每次请求都会变。要用 <code>hashlib.sha256</code> 或 murmurhash 这种跨进程、跨语言都稳定的哈希。</li>
<li><b>哈希里要带上 agent 名和 salt</b>：不带 agent 名，所有 Agent 的灰度都落在同一批用户身上；不带 salt，每次灰度都是同一批人当小白鼠。代码最后一行显示：换了 salt 之后两次 20% 灰度只重合 38 人（约等于随机期望 214 × 20% ≈ 43）。</li>
<li><b>按什么分桶</b>：按用户 ID 能保证同一个人体验一致；To B 场景常按<b>租户 ID</b> 分桶，整个公司一起切，客服解释起来简单。按请求随机分是最差的选择，同一个对话前后两轮可能用不同的 Prompt。</li>
<li><b>单调放量</b>：判断条件是 <code>bucket &lt; percent</code>，所以比例从 5 调到 20，原来桶号 0～4 的人还在 0～19 里，代码打印的 <code>上一档的人全部还在：True</code> 就是在验证这一点。</li>
</ul>
<p><b>3. 放量节奏</b>：常见是 白名单（内部员工）→ 1% → 5% → 20% → 50% → 100%，每一档停留足够的时间和样本量（例如至少 500 次 Run），看成功率、人工接管率、平均 token、P95 时延这几个指标，和稳定版对比没有明显变差才进下一档。在线对比的统计方法第 31 周学过（A/B 实验）。</p>
<p><b>4. 前端类比</b>：这和前端的<b>灰度发布 / AB 实验 SDK</b> 完全一样。LaunchDarkly、GrowthBook 这类工具的百分比放量，内部也是对 <code>flagKey + userId</code> 做稳定哈希分桶；前端做"新版首页给 10% 用户看"时，如果用 <code>Math.random()</code>，用户刷新一次页面就变一次，这就是不粘性的后果。</p>
<p><b>5. 真实项目里的流程</b>：发布新配置版本 → 离线评测通过（第 31 周的回归评测，结果绑定在版本上）→ 开白名单 → 按比例放量 → 观察指标 → 全量（把 stable 指向新版本、清空 canary）或回滚（percent 置 0）。路由逻辑放在 Agent Runtime 的入口：收到请求先按租户和用户算出配置版本，写进 Run 记录，之后这个 Run 的每一步都用这一版，<b>中途不切换</b>，即使中途调了放量比例。</p>
<p><b>在 YokeAgent 里</b>：<code>release</code> 表存每个 Agent 的 <code>stable / canary / percent / salt</code>，后台发布页有一个放量滑块；Run 详情和 Trace 上都标着 <code>config_version</code>，看板可以按版本分组对比成功率。</p>
<p><b>面试这样答：</b>我把 Prompt 版本、模型快照、工具列表和参数合成一份配置快照整体版本化，灰度的单位是这份快照。分桶用 sha256 对 agent 名、salt 和用户 ID 做哈希再对 100 取余，桶号小于放量比例就走新版本。这样是确定的、同一用户不会来回跳、放量时原来的用户不会掉出去；每次灰度换 salt，避免总是同一批人试新版。不能用 Python 内置 hash，它每个进程的种子不同。Run 开始时确定版本并记下来，中途不切换。</p>`,
    code: {"file":"day226_canary.py","verified":true,"src":"# Agent 配置灰度：按用户 ID 做确定的哈希分桶，同一个用户永远落在同一个桶里\nimport hashlib\nfrom dataclasses import dataclass, field\n\n\n@dataclass(frozen=True)\nclass AgentConfig:                       # 一份完整的 Agent 配置快照：Prompt 版本 + 模型 + 工具 + 参数\n    version: int\n    prompt_version: int\n    model: str\n    tools: tuple[str, ...]\n    temperature: float\n\n\n@dataclass\nclass Rollout:\n    agent: str\n    stable: AgentConfig\n    canary: AgentConfig\n    percent: int                         # 0～100：新版本拿到多少比例的用户\n    salt: str                            # 每次灰度换一个 salt，避免总是同一批用户当小白鼠\n    allowlist: set[str] = field(default_factory=set)   # 内部员工先体验\n\n\ndef bucket(agent: str, salt: str, user_id: str) -> int:\n    # 不能用内置 hash()：它每个进程的随机种子不同，重启后用户会换桶\n    digest = hashlib.sha256(f\"{agent}:{salt}:{user_id}\".encode()).hexdigest()\n    return int(digest[:8], 16) % 100\n\n\ndef pick(r: Rollout, user_id: str) -> AgentConfig:\n    if user_id in r.allowlist:\n        return r.canary\n    return r.canary if bucket(r.agent, r.salt, user_id) < r.percent else r.stable\n\n\nv3 = AgentConfig(3, 7, \"model-a-2026-06\", (\"search_kb\",), 0.2)\nv4 = AgentConfig(4, 8, \"model-a-2026-06\", (\"search_kb\", \"create_ticket\"), 0.2)\nr = Rollout(\"support-agent\", stable=v3, canary=v4, percent=0, salt=\"r-0412\", allowlist={\"staff-01\"})\nusers = [f\"u{i:04d}\" for i in range(1000)]\n\nprint(\"u0001 的桶号:\", bucket(r.agent, r.salt, \"u0001\"), \"再算一次:\", bucket(r.agent, r.salt, \"u0001\"))\nprint(\"percent=0 时 staff-01 拿到 v\", pick(r, \"staff-01\").version, sep=\"\")\n\nprevious: set[str] = set()\nfor p in [5, 20, 50, 100]:\n    r.percent = p\n    hit = {u for u in users if pick(r, u).version == 4}\n    print(f\"灰度 {p:>3}%：命中 {len(hit):>4} 人，上一档的人全部还在：{previous <= hit}\")\n    previous = hit\n\nr.percent = 20\nr2 = Rollout(r.agent, v3, v4, 20, salt=\"r-0520\")       # 下一次灰度换 salt\nfirst = {u for u in users if pick(r, u).version == 4}\nsecond = {u for u in users if pick(r2, u).version == 4}\nprint(\"换 salt 后两次灰度的重合人数:\", len(first & second), \"/\", len(first))","run":"python day226_canary.py","output":"u0001 的桶号: 11 再算一次: 11\npercent=0 时 staff-01 拿到 v4\n灰度   5%：命中   49 人，上一档的人全部还在：True\n灰度  20%：命中  214 人，上一档的人全部还在：True\n灰度  50%：命中  505 人，上一档的人全部还在：True\n灰度 100%：命中 1000 人，上一档的人全部还在：True\n换 salt 后两次灰度的重合人数: 38 / 214"},
    quiz: [
      {"code":"# 灰度从 5% 放到 20%，代码打印的是？\nprint(f\"...上一档的人全部还在：{previous <= hit}\")","opts":["True","False","有时 True 有时 False"],"ans":0,"explain":"判断条件是 bucket < percent，桶号是确定的，0～4 号桶一定包含在 0～19 号桶里，所以放量是单调的。"},
      {"code":"用 int(hash(user_id)) % 100 分桶，会出什么问题？","opts":["分布不均匀","每次进程重启，同一用户可能换桶","速度太慢"],"ans":1,"explain":"Python 的字符串 hash 默认每个进程用随机种子（PYTHONHASHSEED），跨进程、跨机器不一致，要用 hashlib。"},
      {"code":"# 换 salt 后两次 20% 灰度的重合人数，今天代码的输出？","opts":["214 / 214","38 / 214","0 / 214"],"ans":1,"explain":"换了 salt 等于重新洗牌，重合人数接近随机期望 214 × 20% ≈ 43，实际是 38。"},
      {"code":"一个 Run 进行到第 5 步时，运营把灰度从 10% 调到 0%，这个 Run 应该？","opts":["从第 6 步开始切回旧配置","继续用开始时确定的版本跑完","立刻失败"],"ans":1,"explain":"Run 开始时确定配置版本并记录，中途不切换，否则一个 Run 里混用两套 Prompt 和工具，结果不可解释。"},
    ],
    recall: [
      ["灰度分桶怎么写，为什么？","sha256(agent:salt:user_id) % 100 < percent。确定、粘性、放量单调；换 salt 换一批试点用户；不能用内置 hash 或随机数。"],
      ["为什么版本化的单位是整份 Agent 配置？","Prompt、模型、工具、参数是配套测试过的，单独换其中一项会出现没测过的组合；整份快照才能整体评测、整体灰度、整体回滚。"],
    ],
    task: `在今天代码基础上：① 把分桶从按用户改成可选"按租户"（<code>Rollout</code> 加 <code>unit: "user" | "tenant"</code>），构造 10 个租户、每个租户 100 个用户，打印 20% 灰度时命中了哪些租户；② 写一个检查函数，验证同一个租户的所有用户拿到的版本一致；③ 统计 1000 个用户在 100 个桶里的分布，打印最多和最少的桶各有多少人。交付：代码 + 运行输出 + 一句话说明 To B 场景为什么常按租户灰度。`,
    ai: "我今天写了 Agent 配置的灰度发布：配置快照用 frozen dataclass，分桶用 sha256(agent:salt:user_id) % 100（代码粘贴在下面）。请你扮演做过大规模灰度的后端架构师，追问我：为什么不能用内置 hash、按用户还是按租户分桶、放量时怎么保证老用户不掉出、正在跑的 Run 遇到调比例怎么办、每一档放量看哪些指标。一次一个问题，先让我回答，再指出不足，不要直接给答案。",
  },

  227: {
    goal: "能说清换模型（或升级模型快照）会带来哪几类回归，并写出\"逐条对比 + P0 用例零退化 + 成本涨幅\"的上线门禁，而不是只看平均成功率",
    why: "厂商每隔几个月就发新快照、旧快照会下线，\"换模型后 Agent 变差了怎么发现\"是 Agent 岗必问题；今天的门禁就是 M33 里\"评测结果绑定版本、不达标不能灰度\"的规则",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>模型快照 snapshot</td><td>带日期的固定模型版本，例如 model-a-2026-06；不带日期的别名会被厂商悄悄指向新版本</td></tr>
<tr><td>回归 regression</td><td>原来能做对的事，改动之后做不对了</td></tr>
<tr><td>翻转 flip</td><td>同一条评测用例，新旧版本结果不同：通过变失败叫退化，失败变通过叫变好</td></tr>
<tr><td>P0 用例</td><td>出错就是线上事故的关键用例，比如退款工具、给下游的 JSON 格式</td></tr>
<tr><td>上线门禁 gate</td><td>几条必须同时满足的规则，不满足就不允许进入灰度</td></tr>
<tr><td>弃用 deprecation</td><td>厂商宣布旧快照在某天下线，到期前必须迁移</td></tr>
</table>
<p><b>结论</b>：换模型是 Agent 平台风险最大的改动之一，因为模型的变化是<b>全方位的</b>：输出格式、工具调用习惯、啰嗦程度、拒答倾向、时延都会变。防守方法是<b>固定快照 + 同一评测集跑新旧两版 + 逐条对比</b>，门禁至少看三件事：总成功率不明显下降、P0 用例零退化、成本和时延涨幅在范围内。今天的代码里新模型平均成功率和旧模型一样（都是 75%），但还是被拦住了。</p>
<p><b>1. 换模型会坏在哪</b></p>
<table>
<tr><th>回归类型</th><th>典型表现</th><th>怎么测</th></tr>
<tr><td>输出格式</td><td>JSON 外面多包一层 markdown 代码块，下游 <code>json.loads</code> 直接报错</td><td>结构化输出用 Schema 校验（第 10 周）</td></tr>
<tr><td>工具调用</td><td>该调工具时直接回答；工具名或参数写法变了；一次调多个工具</td><td>轨迹评测：工具选择和参数（第 31 周）</td></tr>
<tr><td>啰嗦程度</td><td>输出 token 变多，成本和时延一起涨</td><td>统计平均输出 token</td></tr>
<tr><td>拒答 / 安全</td><td>更爱拒绝，或者更容易被提示注入带跑</td><td>"应拒绝"和注入用例集（第 29、31 周）</td></tr>
<tr><td>对 Prompt 的敏感度</td><td>旧 Prompt 里的技巧在新模型上没用，甚至起反作用</td><td>同一评测集对比</td></tr>
</table>
<p><b>2. 为什么不能只看平均分</b>：平均成功率是"变好的"和"变坏的"相互抵消后的结果。今天的例子里，<code>multi_step</code> 变好了，<code>json_format</code> 退化了，平均分不变；但 <code>json_format</code> 是 P0，下游服务一解析就崩，这是线上事故。所以对比报告必须<b>逐条列出翻转</b>，退化的用例要人看一眼。</p>
<p><b>3. 门禁规则怎么定</b>（今天代码的三条，YokeAgent 实际用的也是这个结构）</p>
<pre>成功率下降不超过 2 个点     # 评测集小的时候噪声大，阈值要结合样本量
P0 用例零退化               # 一条都不能坏
输出 token 涨幅不超过 20%   # 成本和时延的代理指标</pre>
<p>评测集越小，结果的随机波动越大：30 条用例里 1 条翻转就是 3.3 个点。所以要么扩大评测集，要么<b>每条用例跑 3 次取多数</b>（模型有随机性），要么把阈值设得宽一点但配合人工复核翻转用例。</p>
<p><b>4. 工程上的做法</b></p>
<ul>
<li><b>固定快照</b>：配置里写 <code>model-a-2026-06</code>，不写 <code>model-a</code>。别名会被厂商指向新版本，等于有人在你不知道的时候换了模型。</li>
<li><b>换模型 = 发布新配置版本</b>：模型名是配置快照的一部分（昨天），换模型走同样的"评测 → 灰度 → 全量"流程，回滚就是指回旧版本。</li>
<li><b>Prompt 跟着调</b>：新模型往往要配合改 Prompt，改完的 Prompt 和新模型一起作为一个新配置版本评测。</li>
<li><b>提前迁移</b>：看到弃用公告就开始跑对比，不要等到下线前一周。</li>
<li><b>线上影子流量</b>：可以把一部分真实请求复制一份发给新模型（不返回给用户），对比两边的结果，这叫 shadow 测试；注意影子请求不能执行有副作用的工具。</li>
</ul>
<p><b>前端类比</b>：换模型就像<b>升级 React 大版本</b>：API 看起来没变，但渲染时机、Strict Mode 行为都可能变。前端的做法是跑完整的 E2E 回归 + 截图对比（视觉回归），看的是"哪些用例变了"，而不是"通过率是多少"。今天的逐条翻转报告就是 Agent 版的视觉回归 diff。</p>
<p><b>在 YokeAgent 里</b>：第 31 周的评测流水线在 CI 里跑，结果写进 <code>eval_result</code> 表并绑定 <code>config_version</code>；发布页点"开始灰度"时先查这张表，不满足门禁就按钮置灰并列出原因。</p>
<p><b>面试这样答：</b>换模型的回归是全方位的，格式、工具调用、输出长度、拒答都会变。我的做法是配置里固定带日期的模型快照，换模型等于发布一个新的配置版本；用同一个评测集跑新旧两版，逐条列出翻转的用例，门禁要求成功率不明显下降、P0 用例零退化、输出 token 涨幅不超过 20%。只看平均分会被"有的变好有的变坏"抵消掉，我遇到过平均分不变但 JSON 格式变了的情况。评测集小的时候每条跑多次，翻转用例人工复核。</p>`,
    code: {"file":"day227_model_regression.py","verified":true,"src":"# 模型升级回归：同一个评测集跑新旧两个模型，逐条对比，平均分涨了也可能不能上线\nimport json\n\n# 评测集：每条有 id、是否关键（P0）、验收函数\nCASES = [\n    (\"refund_tool\", True), (\"order_query\", True), (\"json_format\", True), (\"faq_return\", False),\n    (\"faq_invoice\", False), (\"chitchat\", False), (\"multi_step\", False), (\"ambiguous\", False),\n]\n\n\ndef old_model(case: str) -> dict:\n    # 假模型：旧快照 model-a-2026-01，两个难题做不好\n    bad = {\"multi_step\", \"ambiguous\"}\n    return {\"ok_text\": case not in bad, \"json\": '{\"intent\": \"x\"}', \"tool\": \"refund\" if case == \"refund_tool\" else None,\n            \"out_tokens\": 120}\n\n\ndef new_model(case: str) -> dict:\n    # 假模型：新快照 model-a-2026-06，难题变好了，但 JSON 外面多包了一层 markdown，回答也更啰嗦\n    json_text = '```json\\n{\"intent\": \"x\"}\\n```' if case == \"json_format\" else '{\"intent\": \"x\"}'\n    return {\"ok_text\": case != \"ambiguous\", \"json\": json_text, \"tool\": \"refund\" if case == \"refund_tool\" else None,\n            \"out_tokens\": 165}\n\n\ndef judge(case: str, out: dict) -> bool:\n    if case == \"json_format\":\n        try:\n            json.loads(out[\"json\"])                 # 下游直接 json.loads，格式变了就是线上事故\n        except json.JSONDecodeError:\n            return False\n    if case == \"refund_tool\" and out[\"tool\"] != \"refund\":\n        return False\n    return out[\"ok_text\"]\n\n\ndef run(model) -> dict[str, tuple[bool, int]]:\n    return {c: (judge(c, o := model(c)), o[\"out_tokens\"]) for c, _ in CASES}\n\n\nold, new = run(old_model), run(new_model)\nrate = lambda r: sum(ok for ok, _ in r.values()) / len(r)\ntokens = lambda r: sum(t for _, t in r.values()) / len(r)\nprint(f\"旧模型 成功率 {rate(old):.1%}  平均输出 {tokens(old):.0f} token\")\nprint(f\"新模型 成功率 {rate(new):.1%}  平均输出 {tokens(new):.0f} token\")\n\nfor c, p0 in CASES:\n    if old[c][0] != new[c][0]:\n        flip = \"变好\" if new[c][0] else \"退化\"\n        print(f\"  {c:<12} {flip}{'（P0 关键用例）' if p0 else ''}\")\n\n# 上线门禁：三条都满足才能放量\np0_regress = [c for c, p0 in CASES if p0 and old[c][0] and not new[c][0]]\ncost_up = tokens(new) / tokens(old) - 1\nchecks = {\"成功率不下降超过 2 个点\": rate(new) >= rate(old) - 0.02,\n          \"P0 用例零退化\": not p0_regress,\n          \"输出 token 涨幅不超过 20%\": cost_up <= 0.20}\nfor name, ok in checks.items():\n    print((\"✅ \" if ok else \"❌ \") + name)\nprint(\"结论:\", \"允许灰度\" if all(checks.values()) else f\"阻止上线，P0 退化 {p0_regress}，token 涨幅 {cost_up:.1%}\")","run":"python day227_model_regression.py","output":"旧模型 成功率 75.0%  平均输出 120 token\n新模型 成功率 75.0%  平均输出 165 token\n  json_format  退化（P0 关键用例）\n  multi_step   变好\n✅ 成功率不下降超过 2 个点\n❌ P0 用例零退化\n❌ 输出 token 涨幅不超过 20%\n结论: 阻止上线，P0 退化 ['json_format']，token 涨幅 37.5%"},
    quiz: [
      {"code":"# 运行今天的代码，新旧模型的成功率分别是？","opts":["旧 75.0%，新 87.5%","旧 75.0%，新 75.0%","旧 62.5%，新 75.0%"],"ans":1,"explain":"旧模型错 multi_step 和 ambiguous；新模型修好了 multi_step，但 json_format 退化，ambiguous 仍错，也是 6/8。"},
      {"code":"# 新模型 json_format 用例的输出是 ```json\\n{\"intent\": \"x\"}\\n```，judge 为什么判失败？","opts":["intent 的值不对","json.loads 解析外面包了 markdown 的文本会抛 JSONDecodeError","输出太长"],"ans":1,"explain":"多包的那层代码块标记不是合法 JSON，下游直接解析就会出错，所以它是 P0 退化。"},
      {"code":"配置里写 model: \"model-a\"（不带日期的别名）有什么风险？","opts":["没有风险，总能用到最新最好的","厂商把别名指向新快照时，等于没经过评测就换了模型","别名调用更贵"],"ans":1,"explain":"要写带日期的快照，换模型必须作为新配置版本走评测和灰度。"},
      {"code":"评测集只有 30 条，新版本成功率从 80% 变成 76.7%，最合理的处理？","opts":["直接判定新版本更差","看翻转的是哪条、每条多跑几次，结合 P0 和成本一起判断","忽略，差别太小"],"ans":1,"explain":"30 条里 1 条翻转就是 3.3 个点，噪声很大；要看具体翻转用例并重复运行。"},
    ],
    recall: [
      ["换模型会带来哪些回归？","输出格式、工具调用习惯、输出长度（成本和时延）、拒答和安全、对原 Prompt 的敏感度。"],
      ["模型升级的上线门禁怎么定？","固定快照；同一评测集跑新旧两版逐条对比；成功率不明显下降、P0 用例零退化、token 涨幅在阈值内；翻转用例人工复核。"],
    ],
    task: `在今天代码基础上：① 给 <code>new_model</code> 加随机性模拟（用 <code>random.Random(42)</code> 固定种子），让 <code>ambiguous</code> 用例 50% 概率通过；② 每条用例跑 5 次，按"3 次以上通过才算通过"计算结果；③ 生成一份 Markdown 对比报告（成功率、平均 token、翻转用例表、门禁结论），打印出来。交付：代码 + 报告输出 + 一句话说明为什么要多次运行。`,
    ai: "我今天写了模型升级的回归对比：同一评测集跑新旧两个假模型，逐条列翻转，门禁是成功率不降超 2 点、P0 零退化、token 涨幅不超过 20%（代码粘贴在下面）。请你扮演负责模型迁移的 Agent 平台负责人，追问我：评测集多大才够、模型随机性怎么处理、影子流量怎么做才安全、新模型需要改 Prompt 时怎么评测、厂商下线旧快照前的迁移计划。一次一个问题，等我回答再追问，不要直接给答案。",
  },

  228: {
    goal: "能设计\"平台默认 < 租户覆盖 < Agent 配置\"的分层配置：每层只能改允许的字段、合并后按套餐封顶，查询和缓存的 key 都带 tenant_id",
    why: "YokeAgent 是企业级多租户平台，配置串租户（A 公司的模型、密钥、预算被 B 公司用到）是最严重的事故之一；面试官问多租户几乎一定会追问\"配置和缓存怎么隔离\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>租户 tenant</td><td>平台上的一个客户（一家公司），它的数据、配置、额度和别人完全分开</td></tr>
<tr><td>分层配置</td><td>平台默认值 → 租户覆盖 → Agent 自己的配置，后一层覆盖前一层</td></tr>
<tr><td>可覆盖白名单</td><td>每一层允许改哪些 key，例如租户能改模型和语言，不能改安全策略</td></tr>
<tr><td>套餐上限</td><td>免费版、专业版的预算和步数上限，合并完之后统一封顶</td></tr>
<tr><td>行级隔离</td><td>每张表都有 tenant_id，所有查询都带 <code>WHERE tenant_id = ?</code></td></tr>
<tr><td>缓存 key 串租户</td><td>缓存 key 里漏了 tenant_id，导致 A 租户的结果被 B 租户读到</td></tr>
</table>
<p><b>结论</b>：多租户配置要解决两件事。第一是<b>合并规则</b>：按"平台 → 租户 → Agent"逐层覆盖，但每层只能改白名单里的字段，合并完再按租户的套餐封顶，平台默认值也要过这一关。第二是<b>隔离</b>：数据库每次查询带 tenant_id，缓存 key、日志、Trace 也都带 tenant_id，任何一处漏了都会串。</p>
<p><b>1. 为什么要分层</b>：几百个租户，每个租户几十个 Agent，不可能每个 Agent 都写一份完整配置。平台定默认值（默认模型、默认步数、安全策略），租户改自己关心的（用哪家模型、预算多少），Agent 再细调（这个 Agent 最多 12 步）。这和前端的 <b>CSS 层叠</b>、或者 <b>ESLint 配置的 extends</b> 是一个思路：后面的覆盖前面的。</p>
<p><b>2. 白名单和封顶缺一不可</b>（今天代码里 tiny 租户的两个越权行为）</p>
<ul>
<li>tiny 想把 <code>safety_policy</code> 改成 <code>off</code>：这个 key 不在 <code>TENANT_CAN_SET</code> 里，直接忽略并记下来。安全策略、审计开关、数据保留期这类字段只有平台能改。</li>
<li>tiny 是免费套餐，却想把预算设成 50 元：合并完之后按 <code>PLAN_LIMIT</code> 封顶成 1.0。</li>
<li>还有一个容易漏的：平台默认 <code>max_steps=10</code>，但免费套餐上限是 8。所以<b>封顶要放在合并之后</b>，对最终结果统一检查，而不是只检查租户写入的值。代码里第三条提示就是这个。</li>
<li>越权字段不要静默丢掉了事，要记录下来（审计 + 后台提示），否则租户会觉得"我明明配置了怎么不生效"。</li>
</ul>
<p><b>3. 隔离要贯穿每一层</b></p>
<table>
<tr><th>位置</th><th>怎么带 tenant_id</th><th>漏了会怎样</th></tr>
<tr><td>数据库</td><td>联合主键 (tenant_id, agent_id)；所有查询带 tenant_id；PostgreSQL 可以再开 RLS 兜底（第 7 周）</td><td>agent_id 撞名时读到别家配置</td></tr>
<tr><td>缓存</td><td>key = (tenant_id, agent_id, config_version)</td><td>今天代码的 bad_cache：tiny 拿到了 acme 的 model-b</td></tr>
<tr><td>密钥</td><td>每个租户自己的模型 API Key 存在密钥服务里，按 tenant_id 取（第 29 周）</td><td>用 A 的 Key 给 B 跑，费用记错、数据出境</td></tr>
<tr><td>日志和 Trace</td><td>Span 属性带 tenant_id，看板按租户过滤</td><td>运维看到别家的对话内容</td></tr>
<tr><td>工具结果缓存</td><td>key 带 tenant_id（第 234 天）</td><td>A 的知识库检索结果给了 B</td></tr>
</table>
<p>tenant_id 必须<b>从鉴权上下文里拿</b>（JWT 解出来的，第 7 周），不能信请求体里传的 tenant_id。FastAPI 里通常做成一个依赖 <code>Depends(current_tenant)</code>，所有 repository 方法第一个参数就是 tenant_id，从函数签名上就不给"忘了带"的机会。</p>
<p><b>4. 配置和版本的关系</b>：分层合并出来的是"生效配置"，它依赖三个东西：平台默认的版本、租户覆盖的版本、Agent 配置的版本。简单做法是任何一层变化都让缓存失效；更严谨的做法是 Run 开始时把<b>合并后的完整配置</b>存进 Run 记录（或者存它的 sha），事后能还原"这个 Run 到底用的是什么配置"。</p>
<p><b>在 YokeAgent 里</b>：<code>resolve_config(tenant_id, agent_id)</code> 是 Runtime 入口的第一步，返回生效配置和一组 notes，后台"生效配置"页面展示每个字段来自哪一层、有没有被封顶。</p>
<p><b>面试这样答：</b>我做的是三层配置：平台默认、租户覆盖、Agent 配置，逐层覆盖。每层有可覆盖白名单，安全策略这类字段只有平台能改，越权写入会被忽略并记审计；合并完再按套餐统一封顶，连平台默认值也要检查。隔离方面，tenant_id 从鉴权上下文取，数据库联合主键加所有查询带 tenant_id，缓存 key、密钥、Trace 也都带 tenant_id。我写过反例测试，缓存 key 漏了 tenant_id 时 B 租户会拿到 A 的模型配置。</p>`,
    code: {"file":"day228_tenant_config.py","verified":true,"src":"# 多租户配置隔离：平台默认 < 租户覆盖 < Agent 版本，每层只能改允许改的 key，查询和缓存都带 tenant_id\nimport json\nimport sqlite3\n\nPLATFORM = {\"model\": \"model-a\", \"max_steps\": 10, \"budget_cny\": 2.0, \"safety_policy\": \"strict\", \"language\": \"zh\"}\nTENANT_CAN_SET = {\"model\", \"max_steps\", \"budget_cny\", \"language\"}     # safety_policy 只有平台能改\nPLAN_LIMIT = {\"free\": {\"budget_cny\": 1.0, \"max_steps\": 8}, \"pro\": {\"budget_cny\": 10.0, \"max_steps\": 30}}\n\ndb = sqlite3.connect(\":memory:\")\ndb.executescript(\"\"\"\nCREATE TABLE tenant (id TEXT PRIMARY KEY, plan TEXT NOT NULL);\nCREATE TABLE tenant_config (tenant_id TEXT, key TEXT, value TEXT, PRIMARY KEY (tenant_id, key));\nCREATE TABLE agent (tenant_id TEXT, agent_id TEXT, overrides TEXT, PRIMARY KEY (tenant_id, agent_id));\n\"\"\")\ndb.executemany(\"INSERT INTO tenant VALUES (?, ?)\", [(\"acme\", \"pro\"), (\"tiny\", \"free\")])\ndb.executemany(\"INSERT INTO tenant_config VALUES (?, ?, ?)\", [\n    (\"acme\", \"model\", '\"model-b\"'), (\"acme\", \"budget_cny\", \"5.0\"),\n    (\"tiny\", \"budget_cny\", \"50.0\"), (\"tiny\", \"safety_policy\", '\"off\"')])          # tiny 想越权\ndb.executemany(\"INSERT INTO agent VALUES (?, ?, ?)\", [\n    (\"acme\", \"helpdesk\", '{\"max_steps\": 12}'), (\"tiny\", \"helpdesk\", '{\"language\": \"en\"}')])\n\n\ndef resolve(tenant_id: str, agent_id: str) -> tuple[dict, list[str]]:\n    plan = db.execute(\"SELECT plan FROM tenant WHERE id=?\", (tenant_id,)).fetchone()[0]\n    cfg, notes = dict(PLATFORM), []\n    rows = db.execute(\"SELECT key, value FROM tenant_config WHERE tenant_id=? ORDER BY key\", (tenant_id,))\n    row = db.execute(\"SELECT overrides FROM agent WHERE tenant_id=? AND agent_id=?\", (tenant_id, agent_id)).fetchone()\n    layers = [(k, json.loads(v)) for k, v in rows] + sorted(json.loads(row[0]).items() if row else [])\n    for key, value in layers:\n        if key not in TENANT_CAN_SET:\n            notes.append(f\"忽略越权字段 {key}\")\n            continue\n        cfg[key] = value\n    for key, limit in PLAN_LIMIT[plan].items():          # 合并完再按套餐封顶，平台默认值也要过这一关\n        if cfg[key] > limit:\n            notes.append(f\"{key}={cfg[key]} 超过 {plan} 套餐上限，截断为 {limit}\")\n            cfg[key] = limit\n    return cfg, notes\n\n\nfor t in [\"acme\", \"tiny\"]:\n    cfg, notes = resolve(t, \"helpdesk\")\n    print(t, cfg)\n    for n in notes:\n        print(\"   \", n)\n\n# 越租户访问：所有查询都带 tenant_id，agent_id 撞名也不会串\nrow = db.execute(\"SELECT overrides FROM agent WHERE tenant_id=? AND agent_id=?\", (\"tiny\", \"helpdesk\")).fetchone()\nprint(\"tiny 查 agent_id=helpdesk:\", row, \"（两家都有 helpdesk，只会拿到自己租户的那条）\")\n\nbad_cache: dict[str, dict] = {}\ngood_cache: dict[tuple[str, str], dict] = {}\nfor t in [\"acme\", \"tiny\"]:\n    bad_cache.setdefault(\"helpdesk\", resolve(t, \"helpdesk\")[0])            # 缓存 key 漏了租户\n    good_cache.setdefault((t, \"helpdesk\"), resolve(t, \"helpdesk\")[0])\nprint(\"错误缓存给 tiny 的模型:\", bad_cache[\"helpdesk\"][\"model\"], \"| 正确缓存:\", good_cache[(\"tiny\", \"helpdesk\")][\"model\"])","run":"python day228_tenant_config.py","output":"acme {'model': 'model-b', 'max_steps': 12, 'budget_cny': 5.0, 'safety_policy': 'strict', 'language': 'zh'}\ntiny {'model': 'model-a', 'max_steps': 8, 'budget_cny': 1.0, 'safety_policy': 'strict', 'language': 'en'}\n    忽略越权字段 safety_policy\n    budget_cny=50.0 超过 free 套餐上限，截断为 1.0\n    max_steps=10 超过 free 套餐上限，截断为 8\ntiny 查 agent_id=helpdesk: ('{\"language\": \"en\"}',) （两家都有 helpdesk，只会拿到自己租户的那条）\n错误缓存给 tiny 的模型: model-b | 正确缓存: model-a"},
    quiz: [
      {"code":"# 运行今天的代码，tiny 租户最终的 max_steps 是？","opts":["10","8","12"],"ans":1,"explain":"tiny 没覆盖 max_steps，用的是平台默认 10，但免费套餐上限 8，合并后统一封顶成 8。"},
      {"code":"# tiny 在 tenant_config 里写了 safety_policy=\"off\"，结果是？","opts":["生效，变成 off","被忽略，保持 strict，并记一条\"忽略越权字段\"","整个配置解析失败"],"ans":1,"explain":"safety_policy 不在 TENANT_CAN_SET 白名单里，只有平台能改。"},
      {"code":"# bad_cache 的 key 只有 agent_id，tiny 读到的 model 是？","opts":["model-a","model-b","KeyError"],"ans":1,"explain":"acme 先写入缓存，tiny 用同一个 key 读到了 acme 的 model-b，这就是缓存串租户。"},
      {"code":"接口要知道当前请求属于哪个租户，tenant_id 应该从哪里拿？","opts":["请求体里的 tenant_id 字段","鉴权上下文（JWT 解出来的身份）","URL 查询参数"],"ans":1,"explain":"请求体和查询参数都可以被伪造，tenant_id 只能信服务端校验过的身份。"},
    ],
    recall: [
      ["多租户分层配置怎么合并？","平台默认 → 租户覆盖 → Agent 配置逐层覆盖；每层只能改白名单字段，越权的忽略并审计；合并后按套餐统一封顶。"],
      ["配置隔离要在哪些地方带 tenant_id？","数据库主键和查询、缓存 key、密钥、日志和 Trace、工具结果缓存；tenant_id 从鉴权上下文取。"],
    ],
    task: `在今天代码基础上：① 让 <code>resolve</code> 额外返回每个字段的来源（platform / tenant / agent / clamped），打印成一张表；② 加一个 <code>ConfigRepo</code> 类，所有方法第一个参数是 <code>tenant_id</code>，没有任何不带 tenant_id 的查询方法；③ 写两条断言测试：缓存 key 漏租户时会串（反例），带租户时不串（正例）。交付：代码 + 运行输出。`,
    ai: "我今天实现了多租户分层配置：平台默认 < 租户覆盖 < Agent 配置，带可覆盖白名单和套餐封顶，查询和缓存都带 tenant_id（代码粘贴在下面）。请你扮演做过 SaaS 平台的安全架构师，追问我：tenant_id 从哪来、缓存和 Trace 怎么隔离、租户自带模型 API Key 怎么存、配置变化后正在跑的 Run 怎么办、怎么测试有没有串租户。一次一个问题，我答完再指出问题，不要直接给答案。",
  },

  229: {
    goal: "能区分 Feature Flag 的几种用途，写出\"kill switch → 租户定向 → 百分比\"的判断顺序，并实现指标护栏触发的自动回滚和审计日志",
    why: "Agent 的新能力（并行工具、新记忆策略、新工具）都应该先藏在开关后面上线；\"出问题多久能止血\"是面试官判断你有没有线上经验的关键，答案应该是秒级、不发版",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Feature Flag 功能开关</td><td>代码里的 <code>if flag_on(...)</code>，新功能已经部署了，但打不打开由配置决定</td></tr>
<tr><td>kill switch 总闸</td><td>优先级最高的开关，一拉下来所有人都关，用来紧急止血</td></tr>
<tr><td>定向开启 targeting</td><td>指定某些租户 / 用户先开，例如只给愿意尝鲜的客户</td></tr>
<tr><td>护栏指标 guardrail</td><td>放量期间一直盯着的指标（错误率、成功率、成本），超过阈值就自动回滚</td></tr>
<tr><td>回滚 rollback</td><td>回到上一个好的状态：开关关掉，或者配置指针指回旧版本</td></tr>
<tr><td>开关债</td><td>功能全量很久了还留着开关和两套代码，越积越难维护</td></tr>
</table>
<p><b>结论</b>：Feature Flag 把"部署"和"发布"分开：代码可以早早部署上线，功能什么时候给谁打开由配置决定。判断顺序固定为 <b>kill switch → 定向开启 → 百分比分桶</b>。放量时用护栏指标盯着，超过阈值<b>自动拉闸</b>；配置类问题就把版本指针指回上一版。两种回滚都是秒级、不需要重新部署，并且每次变更都写审计日志。</p>
<p><b>1. 开关的四种用途</b></p>
<table>
<tr><th>类型</th><th>例子</th><th>寿命</th></tr>
<tr><td>发布开关</td><td>parallel_tools：新的并行工具调用</td><td>全量后几周内删掉</td></tr>
<tr><td>运维开关</td><td>关闭 Prompt 缓存、关闭某个外部工具</td><td>长期保留，紧急时用</td></tr>
<tr><td>实验开关</td><td>两种记忆策略做 A/B</td><td>实验结束就删</td></tr>
<tr><td>权限开关</td><td>专业版才有 Code Interpreter</td><td>长期，本质是套餐配置</td></tr>
</table>
<p><b>2. 判断顺序为什么这样排</b>：kill switch 放第一，是因为出事时你要的是"无论如何都关"，不能被某条定向规则绕过。今天代码里 acme 是定向开启的租户，拉闸之后 <code>is_on</code> 返回 <code>(False, 'kill switch')</code>。定向放第二，是为了让内部员工和尝鲜客户不受百分比影响。返回值里带上<b>命中原因</b>，排查"为什么这个用户看到了新功能"时很有用。</p>
<p><b>3. 护栏自动回滚</b>：今天代码把 10% 放量的用户分成开启组和对照组，比较错误率：开启组 10.5%，对照组 1.7%，差值 8.9% 超过阈值 5%，自动拉下 kill switch 并写审计。真实项目里要注意：</p>
<ul>
<li><b>和对照组比，不和绝对值比</b>：如果是上游模型整体故障，两边错误率都会涨，这时不该回滚新功能。</li>
<li><b>样本量够了再判断</b>：19 个人里 2 个失败，波动很大；生产上要设最小样本数（例如 200 次 Run）和观察窗口（例如 15 分钟）。</li>
<li><b>自动回滚只做"关"这个安全动作</b>，重新打开必须人工确认。</li>
</ul>
<p><b>4. 两种回滚</b></p>
<pre>功能问题  →  拉 kill switch          （代码不动，新逻辑不再执行）
配置问题  →  labels[agent] = 上一版本  （第 225、226 天的指针回滚）
代码 bug  →  回滚部署                  （最慢，几分钟到几十分钟）</pre>
<p>前两种是秒级的，这就是为什么新能力要藏在开关后面、Prompt 和配置要版本化：<b>能用配置解决的就不要靠发版解决</b>。注意 Agent 有长任务：拉闸之后，<b>正在跑的 Run 怎么办</b>？一般规则是新 Run 立即生效；正在跑的 Run 在下一个 Step 开始时重新读开关（开关读取要便宜，用本地缓存 + 短 TTL 或推送）。如果这个功能会产生副作用（比如自动提交工单），拉闸后还要检查已经执行的副作用要不要补偿。</p>
<p><b>5. 审计日志</b>：谁、什么时候、把什么从什么改成什么、为什么（工单号）。表只追加不修改，和 Prompt 版本表一样。事故复盘时第一件事就是拉这张表看"出事前 30 分钟有没有人改过开关或配置"。</p>
<p><b>前端类比</b>：前端用过 LaunchDarkly、GrowthBook 或者自己写的 <code>useFeature("newCheckout")</code> 就很熟悉了：同一个 bundle 里两套 UI，靠配置切换；"白屏了先把开关关掉再查原因"也是前端的标准止血动作。</p>
<p><b>在 YokeAgent 里</b>：<code>flags</code> 表存开关和规则，Runtime 在每个 Step 开始时读开关；第 34 周要做的并行工具调用、工具缓存、小模型路由都会先挂在开关后面上线。</p>
<p><b>面试这样答：</b>新能力我都放在 Feature Flag 后面上线，判断顺序是 kill switch、租户定向、百分比分桶，返回值带命中原因方便排查。放量时用护栏指标和对照组比较错误率和成功率，样本量够了且超过阈值就自动拉闸，重新打开要人工确认。配置问题就把版本指针指回上一版。这两种回滚都是秒级、不发版的，每次变更写只追加的审计日志。长任务在每个 Step 开始时重新读开关。</p>`,
    code: {"file":"day229_flags_rollback.py","verified":true,"src":"# Feature Flag 与回滚：开关的判断顺序 + 指标护栏触发自动回滚 + 审计日志\nimport hashlib\nfrom dataclasses import dataclass, field\n\n\n@dataclass\nclass Flag:\n    name: str\n    kill: bool = False                                 # 总闸：一拉全关，优先级最高\n    tenants_on: set[str] = field(default_factory=set)  # 定向开启的租户\n    percent: int = 0                                   # 其余用户按哈希分桶放量\n\n\ndef bucket(flag: str, user: str) -> int:\n    return int(hashlib.sha256(f\"{flag}:{user}\".encode()).hexdigest()[:8], 16) % 100\n\n\ndef is_on(f: Flag, tenant: str, user: str) -> tuple[bool, str]:\n    if f.kill:\n        return False, \"kill switch\"\n    if tenant in f.tenants_on:\n        return True, \"租户定向\"\n    return bucket(f.name, user) < f.percent, f\"百分比 {f.percent}%\"\n\n\naudit: list[str] = []\nlabels = {\"support-agent\": 4}                          # 配置版本指针：当前生产是 v4\nhistory = [3, 4]                                       # 上线过的版本，回滚就是把指针指回去\n\n\ndef change(who: str, what: str) -> None:\n    audit.append(f\"[{len(audit) + 1}] {who}: {what}\")  # 真实项目写进 append-only 表，带时间和工单号\n\n\nflag = Flag(\"parallel_tools\", tenants_on={\"acme\"})\nchange(\"bear\", \"parallel_tools 开给 acme\")\nprint(\"acme/u1:\", is_on(flag, \"acme\", \"u1\"), \" tiny/u1:\", is_on(flag, \"tiny\", \"u1\"))\n\nflag.percent = 10\nchange(\"bear\", \"parallel_tools 放量到 10%\")\nusers = [f\"u{i}\" for i in range(200)]\non_users = [u for u in users if is_on(flag, \"tiny\", u)[0]]\nprint(\"10% 放量命中:\", len(on_users), \"人\")\n\n# 护栏：开启组的错误率和对照组比，超过阈值自动回滚（假数据：开启组 19 人里 2 人失败，对照组 181 人里 3 人失败）\nerr_on, err_off = 2 / len(on_users), 3 / (len(users) - len(on_users))\nprint(f\"错误率 开启组 {err_on:.1%} 对照组 {err_off:.1%}\")\nif err_on - err_off > 0.05:\n    flag.kill = True\n    change(\"guardrail\", f\"错误率高出 {err_on - err_off:.1%}，自动拉下 kill switch\")\nprint(\"拉闸后 acme/u1:\", is_on(flag, \"acme\", \"u1\"))\n\n# 配置回滚：不重新部署代码，只把指针从 v4 指回上一个版本\nprev = history[history.index(labels[\"support-agent\"]) - 1]\nchange(\"bear\", f\"support-agent 配置 v{labels['support-agent']} -> v{prev}\")\nlabels[\"support-agent\"] = prev\nprint(\"当前生产配置版本:\", labels)\nprint(\"\\n\".join(audit))","run":"python day229_flags_rollback.py","output":"acme/u1: (True, '租户定向')  tiny/u1: (False, '百分比 0%')\n10% 放量命中: 19 人\n错误率 开启组 10.5% 对照组 1.7%\n拉闸后 acme/u1: (False, 'kill switch')\n当前生产配置版本: {'support-agent': 3}\n[1] bear: parallel_tools 开给 acme\n[2] bear: parallel_tools 放量到 10%\n[3] guardrail: 错误率高出 8.9%，自动拉下 kill switch\n[4] bear: support-agent 配置 v4 -> v3"},
    quiz: [
      {"code":"# 拉下 kill switch 之后，定向开启的 acme 租户\nprint(is_on(flag, \"acme\", \"u1\"))","opts":["(True, '租户定向')","(False, 'kill switch')","(False, '百分比 10%')"],"ans":1,"explain":"kill switch 优先级最高，放在判断的第一位，任何定向规则都不能绕过它。"},
      {"code":"# 今天代码里护栏判断用的是？\nif err_on - err_off > 0.05: ...","opts":["开启组错误率的绝对值","开启组和对照组错误率的差值","总错误率"],"ans":1,"explain":"和对照组比才能排除\"上游模型整体故障\"这类两边都涨的情况。"},
      {"code":"下面哪种回滚最慢？","opts":["拉 kill switch","配置指针指回上一版本","回滚代码部署"],"ans":2,"explain":"前两种只改配置，秒级生效；回滚部署要重新构建和发布，最慢。"},
      {"code":"拉闸后，一个已经跑到第 5 步的长任务 Run 应该怎么处理开关？","opts":["永远用开始时读到的开关值","下一个 Step 开始时重新读开关","立即杀掉 Run"],"ans":1,"explain":"开关是止血用的，要尽快生效；Step 边界重新读，不会在一个 Step 中间切换逻辑。配置版本则是 Run 开始时确定不变。"},
    ],
    recall: [
      ["Feature Flag 的判断顺序和原因？","kill switch → 定向开启 → 百分比分桶。总闸第一保证紧急时一定能关，定向第二让内部和尝鲜用户不受比例影响。"],
      ["线上出问题怎么快速止血？","功能问题拉 kill switch，配置问题把版本指针指回上一版，都是秒级不发版；护栏指标和对照组比较可自动拉闸；全程写审计日志。"],
    ],
    task: `在今天代码基础上：① 给护栏加"最小样本数 200"和"开启组样本不足时不判断"，构造一个样本不足的场景打印"样本不足，继续观察"；② 加 <code>expires</code> 字段，写一个函数列出已经过期但还没删的开关（开关债）；③ 把审计日志改成 sqlite3 的 append-only 表（触发器禁止 UPDATE）。交付：代码 + 运行输出。`,
    ai: "我今天实现了 Feature Flag：kill switch → 租户定向 → 百分比的判断顺序，护栏指标和对照组比较后自动拉闸，配置指针回滚和审计日志（代码粘贴在下面）。请你扮演 SRE 负责人做事故演练，给我一个\"新上线的并行工具调用导致 Agent 重复提交工单\"的场景，一步步追问我怎么发现、怎么止血、正在跑的任务怎么处理、已经产生的副作用怎么补偿、复盘时查什么。一次一个问题，不要直接给答案。",
  },

  230: {
    goal: "项目日 M33：给 YokeAgent 做 Prompt 与 Agent 配置的版本管理：每次修改生成不可变的新版本，评测结果绑定版本，按比例灰度，一键回滚到任意历史版本",
    why: "这是\"从 Demo 到平台\"的标志性能力，面试讲法就是\"Prompt 就是代码，要有版本、灰度和回滚；评测结果绑在版本上，出问题能快速定位是哪次改动\"",
    theory: `
<p>今天是<b>项目日（3 小时）</b>。目标是 <b>M33：Prompt 与配置版本管理</b>，技术栈 <b>PostgreSQL</b>。验收标准（和"项目"页一致）：① 每次修改生成新版本，旧版本不可变；② 可以按比例灰度新版本；③ 一键回滚到任意历史版本；④ 每个版本能看到对应的评测结果。下面 7 步按顺序做，最后的代码是用 sqlite3 写的最小可运行版本，PostgreSQL 的写法放在每一步里。</p>
<p><b>第 1 步：建表（25 分钟）</b></p>
<pre>CREATE TABLE agent_config_version (
  tenant_id TEXT, agent TEXT, version INT, body JSONB NOT NULL, sha TEXT NOT NULL,
  created_by TEXT, created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (tenant_id, agent, version));
CREATE TABLE eval_result (tenant_id TEXT, agent TEXT, version INT, suite TEXT,
  success NUMERIC, p0_pass BOOLEAN, report_url TEXT, PRIMARY KEY (tenant_id, agent, version, suite));
CREATE TABLE release (tenant_id TEXT, agent TEXT, stable INT, canary INT, percent INT, salt TEXT,
  PRIMARY KEY (tenant_id, agent));
CREATE TABLE release_audit (seq BIGSERIAL PRIMARY KEY, tenant_id TEXT, agent TEXT,
  actor TEXT, action TEXT, at TIMESTAMPTZ DEFAULT now());</pre>
<p><b>关键点</b>：版本表加 <code>BEFORE UPDATE OR DELETE</code> 触发器拒绝修改，应用账号只给 INSERT / SELECT 权限（第 225 天）。<code>body</code> 是完整的配置快照：Prompt 版本、带日期的模型快照、工具列表、参数（第 226 天）。用 Alembic 写迁移（第 6 周）。<b>坑</b>：多人同时发布时 <code>MAX(version)+1</code> 会撞主键，用事务 + 主键冲突重试，或者 <code>SELECT ... FOR UPDATE</code> 锁住 release 那一行。</p>
<p><b>第 2 步：发布接口（25 分钟）</b>：<code>POST /agents/{agent}/versions</code>，请求体是配置 JSON。先用 Pydantic 校验（第 3 周），再用 <code>json.dumps(body, sort_keys=True)</code> 规范化后算 sha，插入新版本。返回新版本号。<b>坑</b>：不规范化的话，key 顺序不同的同一份配置会算出不同的 sha。</p>
<p><b>第 3 步：评测结果绑定版本（30 分钟）</b>：发布后触发 M31 的评测流水线（30 个任务），跑完把成功率、P0 是否全过、报告链接写进 <code>eval_result</code>，主键里带 version。这一步做完，"每个版本能看到对应的评测结果"就满足了。<b>坑</b>：评测时必须用这个版本的完整配置，不能只换 Prompt 用默认模型。</p>
<p><b>第 4 步：灰度接口（30 分钟）</b>：<code>POST /agents/{agent}/canary {version, percent}</code>。先查门禁（第 227 天）：有评测结果、P0 全过、成功率不低于 stable 版本 2 个点以上，不满足返回 409 并说明原因。满足就写 release 表，salt 用版本号生成（每次灰度换 salt）。路由函数用 <code>sha256(agent:salt:user) % 100 &lt; percent</code>。今天代码里 v3 换了模型、成功率更高，但 P0 没全过，被拒绝。</p>
<p><b>第 5 步：Runtime 接入（25 分钟）</b>：Run 创建时调用 <code>route(tenant, agent, user)</code> 得到版本号，写进 <code>run.config_version</code>，整个 Run 都用这一版；Trace 的根 Span 加属性 <code>config.version</code>（第 30 周）。<b>坑</b>：release 表每次请求都查数据库会成为热点，用进程内缓存 + 10～30 秒 TTL，或者发布时通过 Redis Pub/Sub 通知刷新。</p>
<p><b>第 6 步：一键回滚和全量（20 分钟）</b>：<code>POST /agents/{agent}/rollback {to_version}</code> 只改 release 表：<code>stable = to_version, canary = NULL, percent = 0</code>，写审计。可以回滚到任意历史版本，因为旧版本都还在而且没被改过。全量同理：<code>stable = canary</code>。</p>
<p><b>第 7 步：前端页面（25 分钟）</b>：版本历史列表（版本号、sha、作者、评测成功率、P0 状态）、两个版本的配置 diff、灰度滑块、回滚按钮（二次确认）、审计日志。这是前端经验的发挥点：diff 视图可以直接用 <code>react-diff-viewer</code> 一类的组件。</p>
<p>下面的代码把发布、评测绑定、门禁、灰度、回滚、不可变、审计串成一个最小闭环，输出就是今天要截图放进 README 的内容。</p>
<p><b>常见坑汇总</b>：版本可以被 UPDATE；没有规范化就算 sha；评测时没用完整配置；灰度用了内置 hash 或随机数；Run 中途切换版本；回滚时把旧版本"复制一份成新版本"却没记录来源（可以这么做，但要在 note 里写 rollback from vN）；release 缓存不失效。</p>
<p><b>面试这样答：</b>Prompt 就是代码，要有版本、灰度和回滚。我把 Agent 的 Prompt、模型快照、工具列表和参数合成一份配置快照，每次修改插入新版本，触发器和权限保证旧版本不可变。发布后自动跑评测，结果绑定在版本上，P0 全过、成功率不低于稳定版才能按比例灰度，分桶用 sha256 加 salt。回滚只改 release 表的指针，秒级生效，能回到任意历史版本。每个 Run 和 Trace 都记录配置版本，出问题能快速定位是哪次改动。</p>`,
    code: {"file":"day230_m33_config_registry.py","verified":true,"src":"# M33 最小闭环：Agent 配置不可变版本 + 评测结果绑定版本 + 按比例灰度 + 一键回滚 + 审计\nimport hashlib\nimport json\nimport sqlite3\n\ndb = sqlite3.connect(\":memory:\")\ndb.executescript(\"\"\"\nCREATE TABLE config_version (agent TEXT, version INTEGER, body TEXT NOT NULL, sha TEXT NOT NULL,\n  PRIMARY KEY (agent, version));\nCREATE TRIGGER cv_immutable BEFORE UPDATE ON config_version BEGIN SELECT RAISE(ABORT, 'immutable'); END;\nCREATE TABLE eval_result (agent TEXT, version INTEGER, suite TEXT, success REAL, p0_pass INTEGER,\n  PRIMARY KEY (agent, version, suite));\nCREATE TABLE release (agent TEXT PRIMARY KEY, stable INTEGER, canary INTEGER, percent INTEGER, salt TEXT);\nCREATE TABLE audit (seq INTEGER PRIMARY KEY AUTOINCREMENT, agent TEXT, action TEXT);\n\"\"\")\n\n\ndef publish(agent: str, body: dict) -> int:\n    text = json.dumps(body, sort_keys=True, ensure_ascii=False)       # 规范化后再算 sha，key 顺序不影响\n    v = db.execute(\"SELECT COALESCE(MAX(version), 0) + 1 FROM config_version WHERE agent=?\", (agent,)).fetchone()[0]\n    db.execute(\"INSERT INTO config_version VALUES (?, ?, ?, ?)\", (agent, v, text, hashlib.sha256(text.encode()).hexdigest()[:8]))\n    return v\n\n\ndef record_eval(agent: str, version: int, success: float, p0_pass: bool) -> None:\n    db.execute(\"INSERT INTO eval_result VALUES (?, ?, 'regression-30', ?, ?)\", (agent, version, success, p0_pass))\n\n\ndef log(agent: str, action: str) -> None:\n    db.execute(\"INSERT INTO audit (agent, action) VALUES (?, ?)\", (agent, action))\n\n\ndef start_canary(agent: str, version: int, percent: int) -> str:\n    ev = db.execute(\"SELECT success, p0_pass FROM eval_result WHERE agent=? AND version=?\", (agent, version)).fetchone()\n    base = db.execute(\"SELECT e.success FROM release r JOIN eval_result e ON e.agent=r.agent AND e.version=r.stable \"\n                      \"WHERE r.agent=?\", (agent,)).fetchone()\n    if ev is None or not ev[1] or ev[0] < base[0] - 0.02:             # 门禁：必须有评测、P0 全过、成功率不降超 2 点\n        log(agent, f\"拒绝灰度 v{version}，评测 {ev}\")\n        return f\"拒绝灰度 v{version}\"\n    db.execute(\"UPDATE release SET canary=?, percent=?, salt=? WHERE agent=?\", (version, percent, f\"v{version}\", agent))\n    log(agent, f\"灰度 v{version} {percent}%\")\n    return f\"开始灰度 v{version} {percent}%\"\n\n\ndef route(agent: str, user: str) -> int:\n    stable, canary, percent, salt = db.execute(\"SELECT stable, canary, percent, salt FROM release WHERE agent=?\", (agent,)).fetchone()\n    b = int(hashlib.sha256(f\"{agent}:{salt}:{user}\".encode()).hexdigest()[:8], 16) % 100\n    return canary if canary and b < percent else stable\n\n\ndef rollback(agent: str, to_version: int) -> None:                    # 一键回滚：只改指针，版本本身不动\n    db.execute(\"UPDATE release SET stable=?, canary=NULL, percent=0 WHERE agent=?\", (to_version, agent))\n    log(agent, f\"回滚到 v{to_version}\")\n\n\nA = \"support-agent\"\nfor body, ev in [({\"prompt\": 7, \"model\": \"model-a\", \"tools\": [\"kb\"]}, (0.80, True)),\n                 ({\"prompt\": 8, \"model\": \"model-a\", \"tools\": [\"kb\", \"ticket\"]}, (0.86, True)),\n                 ({\"prompt\": 8, \"model\": \"model-b\", \"tools\": [\"kb\", \"ticket\"]}, (0.90, False))]:\n    record_eval(A, publish(A, body), *ev)\ndb.execute(\"INSERT INTO release VALUES (?, 1, NULL, 0, '')\", (A,))\nprint(start_canary(A, 3, 10))\nprint(start_canary(A, 2, 10))\nusers = [f\"u{i:03d}\" for i in range(500)]\nprint(\"v2 灰度命中:\", sum(route(A, u) == 2 for u in users), \"/ 500\")\nprint(start_canary(A, 2, 50), \"| 命中:\", sum(route(A, u) == 2 for u in users), \"/ 500\")\ndb.execute(\"UPDATE release SET stable=2, canary=NULL, percent=0 WHERE agent=?\", (A,))\nlog(A, \"v2 全量\")\nrollback(A, 1)\nprint(\"回滚后 u001 用的版本:\", route(A, \"u001\"))\ntry:\n    db.execute(\"UPDATE config_version SET body='{}' WHERE version=1\")\nexcept sqlite3.IntegrityError as e:\n    print(\"改历史版本:\", e)\nfor row in db.execute(\"SELECT c.version, c.sha, e.success, e.p0_pass FROM config_version c \"\n                      \"LEFT JOIN eval_result e USING (agent, version) ORDER BY c.version\"):\n    print(\"版本 v%d sha=%s 成功率=%.2f P0全过=%d\" % row)\nprint([a for (a,) in db.execute(\"SELECT action FROM audit ORDER BY seq\")])","run":"python day230_m33_config_registry.py","output":"拒绝灰度 v3\n开始灰度 v2 10%\nv2 灰度命中: 50 / 500\n开始灰度 v2 50% | 命中: 257 / 500\n回滚后 u001 用的版本: 1\n改历史版本: immutable\n版本 v1 sha=0cb58b7e 成功率=0.80 P0全过=1\n版本 v2 sha=a7c21d62 成功率=0.86 P0全过=1\n版本 v3 sha=4582f420 成功率=0.90 P0全过=0\n['拒绝灰度 v3，评测 (0.9, 0)', '灰度 v2 10%', '灰度 v2 50%', 'v2 全量', '回滚到 v1']"},
    quiz: [
      {"code":"# 运行今天的代码，v3 为什么被拒绝灰度？","opts":["成功率比 v1 低","P0 用例没有全部通过","没有评测结果"],"ans":1,"explain":"v3 成功率 0.90 最高，但 p0_pass 是 0，门禁要求 P0 全过。"},
      {"code":"# v2 灰度 10% 和 50% 时命中的用户数（共 500 人）","opts":["50 和 250","50 和 257","10 和 50"],"ans":1,"explain":"哈希分桶的结果接近比例但不会刚好整除，实际输出是 50 / 500 和 257 / 500。"},
      {"code":"回滚到 v1 时，代码对数据库做了什么？","opts":["把 v1 复制成 v4","只改 release 表：stable=1、canary=NULL、percent=0，并写审计","删除 v2、v3"],"ans":1,"explain":"版本不可变也不删除，回滚就是挪指针，所以能回到任意历史版本。"},
    ],
    recall: [
      ["M33 的四张表和各自作用？","config_version 存不可变的配置快照；eval_result 按版本存评测结果；release 存 stable / canary / percent / salt 指针；audit 只追加记录每次变更。"],
      ["M33 怎么讲给面试官？","Prompt 就是代码：配置快照不可变、评测结果绑定版本、门禁通过才能按比例灰度、回滚是挪指针秒级生效，Run 和 Trace 都记录版本号，出问题能定位到哪次改动。"],
    ],
    task: `按上面 7 步完成 M33，提交到 YokeAgent 仓库，README 加一节"配置版本管理与灰度"，放上版本历史页面截图和今天代码的输出。<b>验收标准</b>（和"项目"页一致）：① 每次修改生成新版本，旧版本不可变；② 可以按比例灰度新版本；③ 一键回滚到任意历史版本；④ 每个版本能看到对应的评测结果。写 3 个 pytest：UPDATE 版本表会失败、门禁不过返回 409、回滚后新 Run 用的是旧版本。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M33：Agent 配置不可变版本、评测结果绑定版本、门禁通过才能按比例灰度、一键回滚和审计（表结构和接口粘贴在下面）。请你像资深面试官做项目深挖：问我并发发布怎么避免版本号冲突、release 缓存怎么失效、Run 中途配置变了怎么办、多租户下版本表怎么隔离、怎么证明某次事故是某个版本引起的。一次一个问题，只指出问题，不要替我给答案。",
  },

  231: {
    goal: "闭卷复盘第 33 周：Prompt 版本管理、配置快照与灰度、模型升级回归、多租户配置隔离、Feature Flag 与回滚，以及 M33 的配置版本系统",
    why: "\"改了 Prompt 或换了模型，你怎么保证不出事、出事怎么快速恢复\"是 Agent 平台岗区分 Demo 选手和平台选手的问题；这周的内容能串成一条完整的发布链路",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出 M33 的四张表（config_version / eval_result / release / audit）和一次"发布 → 评测 → 门禁 → 灰度 → 全量 / 回滚"的完整流程。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 225～230 天内容，找出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>系统设计</b> 模拟面试，题目用"设计一个 Agent 配置与 Prompt 的发布平台"；时间够再做一轮 <b>项目深挖</b>，让面试官追问 M33。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M33 没做完的验收项，特别是"评测结果绑定版本"。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>225 Prompt 版本管理</td><td>只追加、触发器保证不可变、sha 去重；标签是指针；Run 记录版本和 sha</td><td>直接改线上 Prompt；标签缓存不失效</td></tr>
<tr><td>226 配置与灰度</td><td>整份配置快照版本化；sha256(agent:salt:user) % 100；确定、粘性、单调；换 salt</td><td>用内置 hash 或随机数；Run 中途切版本</td></tr>
<tr><td>227 模型升级回归</td><td>固定带日期的快照；逐条翻转；P0 零退化；token 涨幅；多次运行</td><td>只看平均分；配置里写别名</td></tr>
<tr><td>228 多租户配置</td><td>三层覆盖；白名单；合并后封顶；tenant_id 从鉴权取；缓存 key 带租户</td><td>只检查租户写入的值；缓存串租户</td></tr>
<tr><td>229 Flag 与回滚</td><td>kill switch → 定向 → 百分比；护栏和对照组比；拉闸 / 指针回滚秒级；审计</td><td>和绝对值比；自动重新打开；开关债</td></tr>
<tr><td>230 M33</td><td>四张表；门禁不过返回 409；回滚只改 release；评测绑定版本</td><td>并发发布撞版本号；sha 没规范化</td></tr>
</table>
<h4>一条主线：一次配置变更的完整生命周期</h4>
<pre>改 Prompt / 换模型 → 发布新配置版本（不可变，sha）
  → CI 评测，结果写进 eval_result（绑定版本）
  → 门禁：成功率、P0、成本
  → 白名单 → 5% → 20% → 50%（哈希分桶 + 护栏指标）
  → 全量：stable = 新版本      或      回滚：stable = 旧版本 / 拉 kill switch
  → 每一步写审计；每个 Run 和 Trace 都记录 config_version</pre>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>能不看资料写出分桶函数，并解释为什么不能用 <code>hash()</code>。</li>
<li>能举出模型升级"平均分不变但必须拦住"的例子。</li>
<li>能说出至少 4 个需要带 tenant_id 的地方。</li>
<li>能讲清三种回滚（拉闸、挪指针、回滚部署）的速度和适用场景。</li>
<li>周测 6 题对 5 题以上。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>系统设计</b>，常见追问链："Prompt 存哪 → 怎么版本化 → 怎么灰度 → 灰度看什么指标 → 出问题怎么回滚 → 多租户下怎么隔离 → 换模型怎么评估"。回答时先画出四张表和发布流程，再讲门禁和护栏的具体阈值，最后主动说局限，比如"评测集只有 30 条，阈值要结合样本量，翻转用例要人工复核"。下周是性能与成本，可以先想想：灰度时除了成功率，为什么还要看 P95 时延和单任务成本。</p>`,
    quiz: [
      {"code":"Prompt 版本表为什么要用触发器禁止 UPDATE，而不是靠代码约定？","opts":["触发器更快","数据库层面保证，任何绕过应用代码的修改也会被拦住","代码里做不到"],"ans":1,"explain":"不可变靠数据库和权限保证才可靠，配合应用账号只给 INSERT / SELECT 权限。"},
      {"code":"灰度比例从 5% 调到 20%，要保证原来那 5% 用户还在新版本里，分桶条件应该是？","opts":["bucket == percent","bucket < percent，bucket 由稳定哈希算出","random() < percent / 100"],"ans":1,"explain":"桶号确定且条件是小于，放量就是单调的；random 每次都变。"},
      {"code":"新模型平均成功率和旧模型一样，但 P0 的 JSON 格式用例退化了，应该？","opts":["平均分没变，可以上线","阻止上线，先修 Prompt 或换策略再评测","只给 50% 用户上线"],"ans":1,"explain":"P0 用例零退化是硬门槛，退化就是线上事故。"},
      {"code":"免费租户没有覆盖 max_steps，平台默认值 10 超过免费套餐上限 8，最终值应该是？","opts":["10，因为租户没改","8，合并后统一按套餐封顶","报错"],"ans":1,"explain":"封顶要放在合并之后，对最终结果检查，平台默认值也要过这一关。"},
      {"code":"Feature Flag 的判断顺序哪个正确？","opts":["百分比 → 定向 → kill switch","kill switch → 定向 → 百分比","定向 → kill switch → 百分比"],"ans":1,"explain":"总闸必须第一，保证紧急时任何规则都不能绕过。"},
      {"code":"M33 里一键回滚到 v1，release 表应该怎么改？","opts":["stable=1, canary=NULL, percent=0","删除 v2 之后的版本","把 v1 的 body 复制到最新版本里覆盖"],"ans":0,"explain":"回滚就是挪指针，版本表不动，所以能回到任意历史版本，并写一条审计。"},
    ],
    recall: [
      ["本周的一条主线怎么讲？","配置变更 = 发布不可变版本 → 评测绑定版本 → 门禁 → 哈希分桶灰度 + 护栏 → 全量或挪指针回滚 → 全程审计，Run 和 Trace 记录版本号。"],
      ["本周最容易错的 3 个点？","灰度用内置 hash 或随机数；换模型只看平均分；缓存 key 漏了 tenant_id。（写出你自己的版本）"],
    ],
    task: `在 <code>yoke-agent/docs/review/week33.md</code> 写周复盘：① 画出（或文字描述）M33 的四张表和发布流程；② 用一张表对比三种回滚方式（拉闸 / 挪指针 / 回滚部署）的速度和适用场景；③ 周测和模拟面试答错的题，每题写"错在哪 + 正确说法"；④ 你的门禁和护栏阈值，以及为什么这么定；⑤ 下周目标（性能与成本）。push 到 GitHub。`,
    ai: "你是一位 AI Agent 平台研发岗的面试官，现在对我做\"Agent 配置发布与版本管理\"方向的模拟面试，时长 20 分钟。范围：Prompt 版本管理（不可变、sha、标签指针）、Agent 配置快照与哈希分桶灰度、模型升级的回归评测与门禁、多租户分层配置与隔离、Feature Flag 与回滚，以及我做的 M33（config_version / eval_result / release / audit 四张表）。规则：一次只问一个问题，根据我的回答连环追问 2～3 层；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

  232: {
    goal: "能把一次 Agent 任务的耗时拆到排队、检索、每次大模型调用（首 token / 生成）和每次工具调用，用 P50 / P95 而不是平均值说话，并找出该先优化哪一段",
    why: "\"你的 Agent 为什么慢、你怎么定位、优化了多少\"是 Agent 平台岗必问的性能题；M34 要求给出优化前后的 P95，第一步就是今天的时延拆解",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>时延拆解</td><td>把一次任务的总耗时按环节分开记账，看时间到底花在哪</td></tr>
<tr><td>TTFT</td><td>Time To First Token，发出请求到收到第一个 token 的时间，主要花在读输入（prefill）</td></tr>
<tr><td>decode / TPOT</td><td>生成阶段，每个输出 token 都要算一遍，输出越长越慢；TPOT 是平均每个输出 token 的耗时</td></tr>
<tr><td>P50 / P95</td><td>把所有任务耗时排序，第 50% / 第 95% 位置的值；P95 代表"最慢那 5% 用户"的体验</td></tr>
<tr><td>长尾</td><td>大部分任务都快，少数任务特别慢（重试、排队、超时），平均值看不出来</td></tr>
<tr><td>Span</td><td>Trace 里的一段计时，有开始、结束和属性（第 30 周学过）</td></tr>
</table>
<p><b>结论</b>：Agent 慢，十有八九慢在<b>大模型生成（decode）</b>，其次是<b>串行的工具调用</b>，长尾通常来自<b>工具超时重试和排队</b>。优化前一定先拆解、看 P95，再按"占比最大的先改"排顺序，不要凭感觉去优化检索这种只占 1% 的环节。</p>
<p><b>1. 一次任务的时间由哪些部分组成</b></p>
<pre>总耗时 = 排队 + 检索 + Σ(每次 LLM 调用：TTFT + 输出 token 数 ÷ 生成速度) + Σ(每次工具调用) + 框架开销</pre>
<p>大模型调用分两段：<b>TTFT</b> 随输入变长而变长（几千 token 的上下文要先全部读一遍），<b>decode</b> 和输出 token 数成正比。今天的假模型按"50 token/s"生成，400 个 token 的回答就要 8 秒，所以 <code>llm_answer.decode</code> 平均 8000ms，占了 69.7%。真实模型的速度差别很大，但"输出 token 是最贵的时间"这个规律基本成立。</p>
<p><b>2. 为什么必须看 P95</b>：今天 20 个任务里，第 7、13 号任务的第二个工具超时重试多花了 2 秒。平均值会把这 2 秒摊薄，P95 才能把它暴露出来。代码用 nearest-rank 法求分位数：排序后取第 <code>ceil(p × n)</code> 个，20 个样本的 P95 就是第 19 个，结果一定是真实出现过的值。注意<b>样本太少时 P95 很不稳</b>，20 个样本的 P95 只由最慢的两三个决定，线上要按天、按 Agent 聚合足够多的样本。</p>
<p><b>3. 长尾怎么查</b>：把最慢的任务和中位数任务按环节相减，差值最大的环节就是长尾来源。今天的结果是"run13 比 run1 多 1982ms，几乎全在 tool"，对应的优化是给工具设合理超时、只对幂等工具重试、慢工具单独限流，而不是去换模型。</p>
<p><b>4. 用户感知的时延不等于总时延</b>：流式输出时，用户看到第一个字就觉得"有反应了"。今天"看到第一个字"的 P50 是 3240ms，总耗时 P50 是 11240ms。所以产品上的第一优先级往往是<b>尽早流式输出</b>（规划阶段就推送"正在查询订单…"这类步骤事件，M32 做过），其次才是缩短总时长。</p>
<p><b>5. 数据从哪来</b>：线上不用假时钟，而是用 OpenTelemetry 的 Span（第 30 周）。每次 LLM 调用的 Span 记录 <code>gen_ai.usage.input_tokens</code>、<code>output_tokens</code>、模型名和 TTFT；工具 Span 记录工具名、是否重试。按 Span 名聚合就能得到今天代码里的那张占比表。今天用假时钟，是为了让每次运行的数字完全一样，方便对比优化前后。</p>
<p><b>6. 优化方向和对应的课</b>：</p>
<table>
<tr><th>占比大的环节</th><th>优化手段</th><th>哪天讲</th></tr>
<tr><td>decode（输出太长）</td><td>限制 max_tokens、提示词要求简洁、中间步骤用结构化短输出</td><td>第 237 天</td></tr>
<tr><td>多次串行 LLM 调用</td><td>合并步骤、减少轮数、简单步骤用更快的小模型</td><td>第 235 天</td></tr>
<tr><td>串行工具</td><td>并行调用、推测执行</td><td>第 233 天</td></tr>
<tr><td>TTFT（输入太长）</td><td>上下文压缩、前缀缓存</td><td>第 234 天</td></tr>
<tr><td>长尾</td><td>超时 + 幂等重试、限流、对冲请求</td><td>第 236 天</td></tr>
</table>
<p><b>7. 前端类比</b>：这就是 Chrome DevTools 的 Network 瀑布图和 Web Vitals。TTFT 对应 TTFB，"用户看到第一个字"对应 FCP，Web Vitals 也是看 P75 而不是平均值。前端优化"先看瀑布图找最长的那根条"的习惯，在这里完全通用。</p>
<p><b>在 YokeAgent 里</b>：Run 详情页画一张瀑布图（每个 Span 一根条），后台仪表盘按 Agent 展示总耗时 P50 / P95 和各环节占比；M34 的"优化前数据"就是用这套统计在固定的 20 个评测任务上跑出来的。</p>
<p><b>面试这样答：</b>我先用 Trace 把一次任务拆成排队、检索、每次模型调用的首 token 和生成、每次工具调用，按环节聚合，看 P50 和 P95，不看平均值。我们的数据里生成阶段占了将近 70%，长尾主要来自工具超时重试。所以优化顺序是：先流式输出改善体感，再限制输出长度、减少模型调用轮数，工具改并行并加超时，最后才是缓存和小模型。每一步都在同一批评测任务上对比前后的 P95。</p>`,
    code: {"file":"day232_latency_breakdown.py","verified":true,"src":"# Agent 时延拆解：假时钟 + 假模型跑 20 次任务，按环节汇总耗时，算 P50 / P95，找出最该优化的地方\nimport math\nfrom collections import defaultdict\n\n\nclass FakeClock:\n    def __init__(self) -> None:\n        self.now = 0                                   # 毫秒，只有调用 advance 才会走\n\n    def advance(self, ms: int) -> None:\n        self.now += ms\n\n\nclock = FakeClock()\nspans: list[tuple[int, str, int]] = []               # (run_id, 环节, 耗时 ms)\n\n\ndef span(run: int, kind: str, ms: int) -> None:\n    start = clock.now\n    clock.advance(ms)\n    spans.append((run, kind, clock.now - start))\n\n\ndef fake_llm(run: int, kind: str, in_tokens: int, out_tokens: int) -> None:\n    ttft = 300 + in_tokens // 20                       # 首 token：随输入变长而变慢（prefill）\n    decode = out_tokens * 1000 // 50                   # 生成：50 token/s，输出越长越慢\n    span(run, kind + \".ttft\", ttft)\n    span(run, kind + \".decode\", decode)\n\n\nfor run in range(20):\n    span(run, \"queue\", 50 if run % 5 else 400)         # 每 5 个任务有 1 个排队久\n    span(run, \"retrieval\", 120)\n    fake_llm(run, \"llm_plan\", in_tokens=3000, out_tokens=60)\n    for i in range(3):                                 # 三个工具串行调用\n        ms = 200 + (run * 37 + i * 53) % 150\n        if run in (7, 13) and i == 1:\n            ms += 2000                                 # 两次工具超时后重试，制造长尾\n        span(run, \"tool\", ms)\n    fake_llm(run, \"llm_answer\", in_tokens=5000, out_tokens=400)\n\nper_run: dict[int, int] = defaultdict(int)\nper_kind: dict[str, int] = defaultdict(int)\nfor run, kind, ms in spans:\n    per_run[run] += ms\n    per_kind[kind] += ms\n\n\ndef pct(values: list[int], p: float) -> int:\n    s = sorted(values)\n    return s[math.ceil(p * len(s)) - 1]                # nearest-rank 法，结果一定是真实出现过的值\n\n\ntotals = list(per_run.values())\nprint(f\"总耗时 P50={pct(totals, 0.5)}ms  P95={pct(totals, 0.95)}ms  最大={max(totals)}ms\")\nall_ms = sum(per_kind.values())\nfor kind, ms in sorted(per_kind.items(), key=lambda kv: -kv[1]):\n    print(f\"  {kind:<18} 平均 {ms // 20:>5}ms  占比 {ms / all_ms:5.1%}\")\n# 长尾分析：最慢的任务比中位数任务多出来的时间花在哪\norder = sorted(per_run, key=lambda r: (per_run[r], r))\nslow, mid = order[-1], order[len(order) // 2 - 1]        # mid 就是 P50 那个任务\ndiff: dict[str, int] = defaultdict(int)\nfor run, kind, ms in spans:\n    diff[kind] += ms if run == slow else -ms if run == mid else 0\nprint(f\"最慢 run{slow} 比中位 run{mid} 多 {per_run[slow] - per_run[mid]}ms，主要来自:\", max(diff.items(), key=lambda kv: kv[1]))\n# 用户感知：流式输出时，用户等到 llm_answer 的首 token 就能看到字\nfirst = [sum(ms for r, k, ms in spans if r == run and not k.startswith(\"llm_answer.decode\")) for run in range(20)]\nprint(f\"用户看到第一个字 P50={pct(first, 0.5)}ms  P95={pct(first, 0.95)}ms\")\nprint(\"假时钟总共走了\", clock.now, \"ms\")","run":"python day232_latency_breakdown.py","output":"总耗时 P50=11240ms  P95=13156ms  最大=13222ms\n  llm_answer.decode  平均  8000ms  占比 69.7%\n  llm_plan.decode    平均  1200ms  占比 10.5%\n  tool               平均  1031ms  占比  9.0%\n  llm_answer.ttft    平均   550ms  占比  4.8%\n  llm_plan.ttft      平均   450ms  占比  3.9%\n  queue              平均   120ms  占比  1.0%\n  retrieval          平均   120ms  占比  1.0%\n最慢 run13 比中位 run1 多 1982ms，主要来自: ('tool', 1982)\n用户看到第一个字 P50=3240ms  P95=5156ms\n假时钟总共走了 229420 ms"},
    quiz: [
      {"code":"# 运行今天的代码，占比最大的环节是？","opts":["tool（9.0%）","llm_answer.decode（69.7%）","llm_plan.ttft（3.9%）"],"ans":1,"explain":"回答阶段要生成 400 个 token，按 50 token/s 要 8000ms，占了 69.7%。"},
      {"code":"# 20 个任务的总耗时排序后，nearest-rank 法的 P95 取的是第几个？\ns[math.ceil(0.95 * 20) - 1]","opts":["第 19 个","第 20 个","第 18 个"],"ans":0,"explain":"ceil(19.0) = 19，下标 18，也就是排序后的第 19 个值。"},
      {"code":"# 输出里\"最慢 run13 比中位 run1 多 1982ms，主要来自\"哪个环节？","opts":["llm_answer.decode","queue","tool"],"ans":2,"explain":"run13 的第二个工具超时重试多了 2000ms，长尾来自工具，不是模型。"},
      {"code":"流式输出时，今天代码里\"用户看到第一个字\"的 P50 是多少？","opts":["11240ms","3240ms","550ms"],"ans":1,"explain":"去掉回答阶段的 decode 时间后，P50 是 3240ms，远小于总耗时 P50 11240ms。"},
    ],
    recall: [
      ["Agent 时延怎么拆解？","按 Trace Span 拆成排队、检索、每次 LLM 的 TTFT 和 decode、每次工具调用，按环节聚合，看 P50 / P95 和占比，最慢任务和中位任务按环节相减找长尾来源。"],
      ["为什么看 P95 不看平均值？","平均值会把少数超时重试的长尾摊薄，P95 才反映最慢那批用户的体验；但样本要足够多，否则 P95 不稳。"],
    ],
    task: `在今天代码上做两处改动并对比输出：① 把 <code>llm_answer</code> 的 <code>out_tokens</code> 从 400 降到 200，记下总耗时 P50 / P95 的变化；② 把三个工具改成"按最慢的那个算"（模拟并行），再记一次。交付：一张三行的表（原始 / 缩短输出 / 再加并行）列出 P50、P95、用户看到第一个字的 P50，并写一句结论：哪项优化对 P95 帮助最大、为什么。`,
    ai: "我今天学了 Agent 时延拆解：用 Span 把一次任务拆成排队、检索、LLM 的 TTFT 和 decode、工具调用，看 P50 / P95 和各环节占比（代码和输出粘贴在下面）。请你扮演性能优化方向的面试官，问我：TTFT 和 decode 分别受什么影响、为什么 P95 样本少时不可信、用户感知时延和总时延有什么区别、长尾怎么定位。一次一个问题，我答完后指出我说错或说漏的地方，给提示但不要直接给完整答案。",
  },

  233: {
    goal: "能把模型一次返回的多个互不依赖的工具调用并行执行（带并发上限、结果按顺序回填），并在模型规划时对只读工具做推测执行，猜错就取消",
    why: "工具串行是 Agent 时延的第二大来源，\"并行工具调用怎么做、哪些工具能并行、推测执行有什么风险\"是 Agent Runtime 面试的高频题；M34 的\"优化后数据\"里有一块来自这里",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>并行工具调用</td><td>模型在一条回复里给出多个 tool_calls，Runtime 同时执行，而不是一个等一个</td></tr>
<tr><td>并发上限</td><td>同时最多跑几个，用 <code>asyncio.Semaphore</code> 控制，防止把下游服务或限流额度打爆</td></tr>
<tr><td>推测执行</td><td>模型还在想的时候，先把"大概率会用到"的只读工具跑起来；猜对省时间，猜错取消</td></tr>
<tr><td>只读 / 幂等</td><td>调用多少次都不会改变外部状态，只有这类工具能并行重试和推测执行</td></tr>
<tr><td>虚拟时钟</td><td>今天代码里的假时间：sleep 不真的等，而是把时间直接跳到下一个定时器，所以耗时是算出来的</td></tr>
</table>
<p><b>结论</b>：同一轮里<b>互不依赖</b>的工具调用一律并行，总耗时从"加起来"变成"取最慢的那个"；并发数要设上限。推测执行只对<b>只读工具</b>做，猜对能把工具时间藏进模型思考时间里，猜错不会更慢，但会多花一次调用的钱和下游资源。</p>
<p><b>1. 模型怎么告诉你"可以并行"</b>：OpenAI 兼容接口里，模型的一条 assistant 消息可以带多个 <code>tool_calls</code>，每个有自己的 <code>id</code>。这说明模型认为它们可以同时做（第 10 周学过基础用法，今天讲 Runtime 层的时延和取舍）。Runtime 的做法：</p>
<pre>results = await asyncio.gather(*(run_tool(c) for c in msg.tool_calls))
for call, result in zip(msg.tool_calls, results):
    messages.append({"role": "tool", "tool_call_id": call.id, "content": result})</pre>
<p><code>gather</code> 返回的结果顺序和传入顺序一致（今天输出三行结果都是 weather、calendar、search_kb 的顺序），用 <code>tool_call_id</code> 回填，模型就能对上号。部分 SDK 有 <code>parallel_tool_calls</code> 参数控制模型是否允许一次给多个调用，参数名以你用的 SDK 版本文档为准。</p>
<p><b>2. 今天的三组数字</b>：三个工具分别要 400 / 300 / 600ms。串行 1300ms；并行不限并发 600ms（等于最慢的那个）；并发上限 2 时 900ms，因为 search_kb 要等 calendar 在 300ms 让出名额后才开始，300 + 600 = 900。上限越小越接近串行，上限要按下游的承受能力和模型 API 的限流额度来定。</p>
<p><b>3. 哪些工具不能并行</b>：</p>
<ul>
<li><b>有依赖</b>：先查订单号再按订单号退款，后一个的参数来自前一个的结果，只能串行。模型一般会分两轮给出。</li>
<li><b>有副作用且互相影响</b>：两个写同一行数据的工具并行，可能产生竞争。保守做法：写操作串行执行，或者整轮里只要有写工具就整轮串行。</li>
<li><b>失败处理</b>：一个工具失败不应该让其他已成功的结果丢掉。用 <code>gather(..., return_exceptions=True)</code>，把异常转成 <code>{"error": ...}</code> 回填给模型，让它决定重试还是换路；每个工具都要有自己的超时（第 4 周的 <code>asyncio.timeout</code>）。</li>
</ul>
<p><b>4. 推测执行</b>：Agent 每轮都要先等模型规划（今天设为 800ms），再去调工具。如果从历史数据看，"问售后问题"的任务 90% 第一步都会调 <code>search_kb</code>，那就在发出模型请求的同时先把 search_kb 跑起来：</p>
<ul>
<li>猜对：模型 800ms 后说要 search_kb，结果已经在路上，总耗时 800ms（不推测是 800 + 600 = 1400ms）。</li>
<li>猜错：取消预跑的任务，再调模型真正要的工具，耗时和不推测一样是 1400ms，但多发了一次 get_weather。</li>
<li>前提：只读、便宜、参数能提前确定（比如直接用用户原话做检索词）；要统计命中率，命中率太低就关掉。</li>
</ul>
<p>注意别和<b>推测解码（speculative decoding）</b>搞混，那是模型推理层的技术（小模型先草拟 token、大模型批量校验），由推理服务实现，和 Agent 层的推测执行不是一回事。</p>
<p><b>5. 为什么用虚拟时钟</b>：并发示例如果用真的 <code>asyncio.sleep</code>，机器负载高时耗时会抖动，输出就不确定。今天的 <code>VirtualClock</code> 把所有 sleep 记成定时器，没有可运行的协程时直接把时间跳到最早的定时器。这和前端测试里 Jest / Vitest 的 <code>useFakeTimers</code> 是一个思路。</p>
<p><b>6. 前端类比</b>：串行 vs 并行就是 <code>for</code> 循环里逐个 <code>await</code> 和 <code>Promise.all</code> 的区别；并发上限像 <code>p-limit</code>；推测执行像鼠标悬停时预取路由数据（React Query 的 <code>prefetchQuery</code>、Next.js 的 Link 预取），用户没点就丢掉，取消用 <code>AbortController</code>。</p>
<p><b>在 YokeAgent 里</b>：工具注册时声明 <code>read_only</code> 和 <code>max_concurrency</code>；Runtime 收到多个 tool_calls 时，只读工具并行、写工具串行；推测执行做成按 Agent 配置的开关，默认关，只对命中率超过阈值的检索类工具打开，浪费的调用单独记账。</p>
<p><b>面试这样答：</b>模型一次返回多个 tool_calls 时，我用 asyncio.gather 并行执行，加 Semaphore 控制并发上限，结果按顺序用 tool_call_id 回填；单个工具失败转成错误结果回填，不影响其他结果。有依赖的调用和写操作串行。另外对命中率高的只读检索工具做推测执行，在模型规划的同时预跑，猜对省掉一整段工具时间，猜错就取消，代价是多一次调用，所以要统计命中率和浪费的成本。</p>`,
    code: {"file":"day233_parallel_speculative.py","verified":true,"src":"# 并行工具调用与推测执行：用\"虚拟时钟\"跑 asyncio，耗时是算出来的，不受机器快慢影响\nimport asyncio\nimport heapq\nimport itertools\n\n\nclass VirtualClock:\n    def __init__(self) -> None:\n        self.now = 0\n        self._timers: list[tuple[int, int, asyncio.Future]] = []\n        self._seq = itertools.count()\n\n    async def sleep(self, ms: int) -> None:\n        fut = asyncio.get_running_loop().create_future()\n        heapq.heappush(self._timers, (self.now + ms, next(self._seq), fut))\n        await fut\n\n    async def run(self, coro) -> object:\n        self.now, self._timers = 0, []\n        task = asyncio.ensure_future(coro)\n        while not task.done():\n            for _ in range(20):\n                await asyncio.sleep(0)               # 让所有就绪的协程跑到下一个 sleep\n            if self._timers and not task.done():\n                self.now, _, fut = heapq.heappop(self._timers)   # 时间直接跳到最早的定时器\n                if not fut.done():                       # 被取消的协程，它的定时器直接丢掉\n                    fut.set_result(None)\n        return task.result()\n\n\nclock = VirtualClock()\nLATENCY = {\"get_weather\": 400, \"get_calendar\": 300, \"search_kb\": 600}\ncalls: list[str] = []\n\n\nasync def tool(name: str) -> str:\n    calls.append(name)\n    await clock.sleep(LATENCY[name])\n    return f\"{name}:ok\"\n\n\nasync def serial(names: list[str]) -> list[str]:\n    return [await tool(n) for n in names]\n\n\nasync def parallel(names: list[str], limit: int) -> list[str]:\n    sem = asyncio.Semaphore(limit)                   # 并发上限：别把下游打爆，也受模型 API 限流约束\n\n    async def one(n: str) -> str:\n        async with sem:\n            return await tool(n)\n    return list(await asyncio.gather(*(one(n) for n in names)))   # 结果顺序和传入顺序一致\n\n\nasync def agent_turn(speculate: str | None, model_wants: str) -> str:\n    # 模型规划要 800ms；推测执行：规划的同时先跑\"大概率会用到\"的只读工具\n    pre = asyncio.ensure_future(tool(speculate)) if speculate else None\n    await clock.sleep(800)                          # 假模型思考中，最后决定调用 model_wants\n    if pre and speculate == model_wants:\n        return await pre                              # 猜对了：结果可能已经好了\n    if pre:\n        pre.cancel()                                  # 猜错了：取消，浪费的调用要记账\n    return await tool(model_wants)\n\n\nasync def main() -> None:\n    names = list(LATENCY)\n    for label, make in [(\"串行\", lambda: serial(names)), (\"并行 limit=3\", lambda: parallel(names, 3)),\n                        (\"并行 limit=2\", lambda: parallel(names, 2))]:\n        result = await clock.run(make())\n        print(f\"{label:<12} 耗时 {clock.now:>4}ms  结果 {result}\")\n    for label, guess in [(\"不推测\", None), (\"推测对了\", \"search_kb\"), (\"推测错了\", \"get_weather\")]:\n        calls.clear()\n        await clock.run(agent_turn(guess, \"search_kb\"))\n        print(f\"{label:<8} 耗时 {clock.now:>4}ms  实际发起的调用 {calls}\")\n\n\nasyncio.run(main())","run":"python day233_parallel_speculative.py","output":"串行           耗时 1300ms  结果 ['get_weather:ok', 'get_calendar:ok', 'search_kb:ok']\n并行 limit=3   耗时  600ms  结果 ['get_weather:ok', 'get_calendar:ok', 'search_kb:ok']\n并行 limit=2   耗时  900ms  结果 ['get_weather:ok', 'get_calendar:ok', 'search_kb:ok']\n不推测      耗时 1400ms  实际发起的调用 ['search_kb']\n推测对了     耗时  800ms  实际发起的调用 ['search_kb']\n推测错了     耗时 1400ms  实际发起的调用 ['get_weather', 'search_kb']"},
    quiz: [
      {"code":"# 三个工具 400 / 300 / 600ms，并发上限 limit=2，今天代码输出的耗时是？","opts":["600ms","900ms","1300ms"],"ans":1,"explain":"先跑 400 和 300；300ms 时 calendar 让出名额，search_kb 才开始，300 + 600 = 900ms。"},
      {"code":"results = await asyncio.gather(tool(\"a\"), tool(\"b\"), tool(\"c\"))\n# results 的顺序由什么决定？","opts":["谁先完成谁在前","和传入参数的顺序一致","随机"],"ans":1,"explain":"gather 按传入顺序返回结果，和完成先后无关，所以可以直接和 tool_calls zip 回填。"},
      {"code":"下面哪个工具适合做推测执行？","opts":["create_refund（发起退款）","send_email（发邮件）","search_kb（检索知识库）"],"ans":2,"explain":"推测执行只能用于只读、便宜的工具，猜错了取消也没有副作用。"},
      {"code":"# 今天代码里\"推测错了\"和\"不推测\"比较，结果是？","opts":["更慢，耗时 2000ms","一样 1400ms，但多发了一次 get_weather","更快，耗时 800ms"],"ans":1,"explain":"猜错时取消预跑任务再调正确工具，耗时不变，代价是多一次调用。"},
    ],
    recall: [
      ["并行工具调用怎么实现？","模型一次返回多个 tool_calls，用 asyncio.gather 并行、Semaphore 限并发、按顺序用 tool_call_id 回填；失败转成错误结果；有依赖和写操作串行。"],
      ["推测执行的前提和代价？","只对只读、便宜、参数可提前确定的工具做，在模型规划时预跑；猜对省时间，猜错取消，代价是多一次调用，要监控命中率。"],
    ],
    task: `在今天代码上加两个功能：① 让 <code>get_calendar</code> 抛出异常，改用 <code>gather(..., return_exceptions=True)</code>，把异常转成 <code>"get_calendar:error"</code> 回填，确认另外两个结果仍然正常；② 给 <code>agent_turn</code> 加一个计数器，跑 10 轮（其中 7 轮模型要 search_kb、3 轮要 get_weather，推测固定猜 search_kb），打印总耗时和浪费的调用次数，和"不推测"对比。交付：代码 + 输出 + 一句话结论。`,
    ai: "我今天实现了并行工具调用（gather + Semaphore + 按 tool_call_id 回填）和只读工具的推测执行（代码粘贴在下面）。请你扮演 Agent Runtime 方向的面试官，问我：哪些工具不能并行、一个工具失败其他结果怎么处理、并发上限怎么定、推测执行在什么情况下应该关掉、它和推测解码有什么区别。一次一个问题，我答完后点评，只给提示，不要直接给答案。",
  },

  234: {
    goal: "能按\"稳定的在前、变化的在后\"排 Prompt，让厂商的前缀缓存命中；会判断什么时候该压缩上下文，并给只读工具结果加带租户和版本的缓存",
    why: "Agent 每一步都会把越来越长的上下文重新发一遍，输入 token 是成本大头；\"怎么提高缓存命中、压缩上下文有什么代价\"是成本优化的必问题，也是 M34 的验收项\"重复的工具调用结果走缓存\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>前缀缓存</td><td>Prefix Caching：厂商把你之前请求过的 Prompt 开头部分算好存起来，下次开头完全一样就直接复用，便宜又快</td></tr>
<tr><td>缓存命中 token</td><td>这次请求里被缓存复用的输入 token 数，OpenAI 的 usage 里叫 <code>cached_tokens</code></td></tr>
<tr><td>稳定前缀</td><td>每次请求都一样的部分：系统提示词、工具定义、Few-shot 示例</td></tr>
<tr><td>上下文压缩</td><td>把较早的对话和工具结果压成摘要或删掉无用字段，让上下文变短</td></tr>
<tr><td>工具结果缓存</td><td>同一个只读工具、同样的参数，在有效期内直接复用上一次的结果</td></tr>
</table>
<p><b>结论</b>：缓存只认<b>从第一个 token 开始完全一样</b>的部分。所以把系统提示词、工具定义这些稳定内容放最前面，把时间、请求 ID 这类每次都变的内容放最后；历史只追加不改写。上下文压缩会让缓存断一次，但输入总量下降，通常仍然更省钱，要用数据算一下再决定。</p>
<p><b>1. 前缀缓存怎么计费</b>（以 OpenAI 文档为准，其他厂商规则不同）：Prompt 至少 1024 token 才会被缓存，之后按 128 token 一块命中，命中的部分按折扣价计费，同时 TTFT 也会下降。Anthropic 需要在消息里显式标 <code>cache_control</code> 断点。缓存几分钟没被用到就会过期，具体时长和折扣以厂商定价页为准。今天的假厂商就按"1024 起、128 一块、命中价是原价的 1/4"模拟。</p>
<p><b>2. 今天的三组对比</b>（8 步的 Agent，每步追加 600 token 历史）：</p>
<table>
<tr><th>排法</th><th>输入 token</th><th>命中率</th><th>每千次任务</th></tr>
<tr><td>动态信息放最前</td><td>32960</td><td>0.0%</td><td>78.72 元</td></tr>
<tr><td>稳定前缀在前</td><td>32960</td><td>79.6%</td><td>39.36 元</td></tr>
<tr><td>稳定前缀在前 + 第 5 步压缩</td><td>24860</td><td>73.6%</td><td>35.06 元</td></tr>
</table>
<p>同样的内容，只是把 20 个 token 的"当前时间"从开头挪到结尾，成本就降了一半。这是最便宜的优化，改的只是拼 Prompt 的顺序。</p>
<p><b>3. 常见的"缓存杀手"</b></p>
<ul>
<li>系统提示词第一行写"当前时间：2026-12-12 10:31:05"，每秒都不一样。改成放到最后一条 user 消息里，或者只精确到日期。</li>
<li>工具列表每次顺序不同（比如从 dict / set 生成），或者按用户权限动态增减工具。工具定义要按名字排序、序列化时 <code>sort_keys=True</code>。</li>
<li>改写历史：每一步都重新总结前面所有内容，等于每次前缀都变。历史要只追加，压缩要分批做、少做。</li>
<li>多租户把租户名写在系统提示词开头：每个租户一份缓存，这本身没问题，但租户特有内容尽量放在通用内容后面。</li>
</ul>
<p><b>4. 上下文压缩</b>：常用手段有三种：① 工具结果瘦身，只保留模型需要的字段（例如订单接口返回 50 个字段，只留 5 个）；② 早期轮次做摘要，保留最近几轮原文；③ 删掉已经完成的子任务细节。代价是摘要可能丢信息，而且压缩那一步缓存会断。今天的例子在第 5 步压缩，命中率从 79.6% 降到 73.6%，但输入从 32960 降到 24860，总成本从 39.36 降到 35.06。规则是：<b>按 token 阈值触发压缩，而不是每步都压</b>，压缩后的摘要固定下来，后面继续只追加。</p>
<p><b>5. 工具结果缓存</b>：只读工具（查知识库、查商品信息）可以缓存，写操作不行。key 必须包含：<b>租户 ID + 工具名和版本 + 规范化后的参数</b>，少了租户会串数据（第 228 天的坑），少了版本会在工具升级后返回旧格式。要设 TTL，数据变化快的工具（库存、订单状态）TTL 要很短甚至不缓存。今天 5 次调用命中 2 次。</p>
<p><b>6. 前端类比</b>：前缀缓存很像 webpack 的长效缓存。把很少变的依赖拆成 vendor chunk，文件名哈希就长期不变，浏览器一直命中缓存；如果把每次构建都变的东西（比如构建时间）塞进 vendor，整个 chunk 每次都失效。"稳定的在前"就是 Prompt 版的拆 vendor。工具结果缓存则像 React Query 的 <code>queryKey</code>：key 设计错了，要么拿不到缓存，要么拿到别人的数据。</p>
<p><b>在 YokeAgent 里</b>：Prompt 组装器固定顺序为"系统提示词 → 排好序的工具定义 → Few-shot → 历史 → 本轮动态信息"，单测里断言两次请求的前 1024 个 token 相同；每次 LLM 调用把 <code>cached_tokens</code> 记进 Span，仪表盘展示缓存命中率；只读工具在注册时声明 <code>cache_ttl</code>。</p>
<p><b>面试这样答：</b>厂商的前缀缓存只认从开头完全一样的部分，所以我把系统提示词和排好序的工具定义放在最前面，时间、请求 ID 这类动态内容放最后，历史只追加不改写，并监控 usage 里的 cached_tokens。在我们的模拟里，只调整顺序就把成本降了一半。上下文超过阈值时才做压缩，工具结果瘦身加早期轮次摘要，压缩那一步缓存会断，但总输入下降，算下来仍然更省。只读工具结果按租户、工具版本和参数做 key 缓存，带 TTL。</p>`,
    code: {"file":"day234_prompt_cache.py","verified":true,"src":"# 上下文压缩与缓存命中：模拟厂商的前缀缓存（Prefix Caching），比较三种 Prompt 排法的命中率和费用\nPRICE_IN, PRICE_CACHED, PRICE_OUT = 2.0, 0.5, 8.0       # 元 / 百万 token（假价格，只看相对大小）\nMIN_PREFIX, BLOCK = 1024, 128                         # 前缀至少 1024 token 才缓存，按 128 token 一块命中\n\n\nclass FakeProvider:\n    def __init__(self) -> None:\n        self.cache: list[list[str]] = []                # 之前请求过的 prompt（真实厂商几分钟后过期）\n\n    def call(self, tokens: list[str]) -> tuple[int, int]:\n        best = 0\n        for old in self.cache:\n            n = 0\n            while n < min(len(old), len(tokens)) and old[n] == tokens[n]:\n                n += 1                                # 只认\"从头开始完全一样\"的部分\n            best = max(best, n)\n        hit = best // BLOCK * BLOCK if best >= MIN_PREFIX else 0\n        self.cache.append(tokens)\n        return hit, len(tokens)\n\n\ndef seg(name: str, n: int) -> list[str]:\n    return [f\"{name}{i}\" for i in range(n)]           # 用\"名字+序号\"代表一段 token\n\n\ndef build(layout: str, step: int, history: list[str]) -> list[str]:\n    system, tools = seg(\"sys\", 1200), seg(\"tool\", 800)\n    now = seg(f\"time{step}-\", 20)                     # 每次都不一样的动态内容，比如当前时间、请求 ID\n    if layout == \"动态信息放最前\":\n        return now + system + tools + history\n    return system + tools + history + now             # 稳定的放前面，变化的放最后\n\n\ndef run(layout: str, compress_at: int | None = None) -> None:\n    p, history, hit_sum, in_sum = FakeProvider(), [], 0, 0\n    for step in range(8):\n        if compress_at is not None and step == compress_at:\n            history = seg(\"summary\", 300)             # 把前面的历史压成 300 token 摘要（会让缓存断一次）\n        hit, total = p.call(build(layout, step, history))\n        hit_sum, in_sum = hit_sum + hit, in_sum + total\n        history = history + seg(f\"turn{step}-\", 600)  # 每步追加 600 token：工具结果 + 模型回复\n    cost = ((in_sum - hit_sum) * PRICE_IN + hit_sum * PRICE_CACHED + 8 * 200 * PRICE_OUT) / 1e6\n    print(f\"{layout + ('+第5步压缩' if compress_at else ''):<16} 输入 {in_sum:>6} token  \"\n          f\"命中 {hit_sum / in_sum:5.1%}  每千次任务 {cost * 1000:.2f} 元\")\n\n\nrun(\"动态信息放最前\")\nrun(\"稳定前缀在前\")\nrun(\"稳定前缀在前\", compress_at=5)\n\n# 工具结果缓存：同样的只读工具 + 同样的参数，直接复用（key 要带租户和工具版本）\ntool_cache: dict[tuple, str] = {}\nhits = 0\nfor args in [\"退货政策\", \"发票\", \"退货政策\", \"退货政策\", \"运费\"]:\n    key = (\"acme\", \"search_kb@v2\", args)\n    if key in tool_cache:\n        hits += 1\n    tool_cache.setdefault(key, f\"结果:{args}\")\nprint(f\"工具缓存 5 次调用命中 {hits} 次\")","run":"python day234_prompt_cache.py","output":"动态信息放最前          输入  32960 token  命中  0.0%  每千次任务 78.72 元\n稳定前缀在前           输入  32960 token  命中 79.6%  每千次任务 39.36 元\n稳定前缀在前+第5步压缩     输入  24860 token  命中 73.6%  每千次任务 35.06 元\n工具缓存 5 次调用命中 2 次"},
    quiz: [
      {"code":"# \"动态信息放最前\"为什么命中率是 0.0%？","opts":["总长度没超过 1024 token","每次请求的第一个 token 就不一样，前缀匹配长度为 0","假厂商没有开启缓存"],"ans":1,"explain":"缓存只认从头开始完全一样的部分，开头是每次都变的时间，后面再长也命中不了。"},
      {"code":"# 第 5 步压缩后命中率从 79.6% 降到 73.6%，成本却从 39.36 降到 35.06，原因是？","opts":["压缩后输出 token 变少","输入总量从 32960 降到 24860，少付的钱超过了缓存断一次的损失","压缩后命中价更便宜"],"ans":1,"explain":"压缩那一步前缀变了，缓存断一次，但之后每步的输入都短了很多。"},
      {"code":"只读工具结果缓存的 key 至少要包含哪些？","opts":["工具名 + 参数","租户 ID + 工具名和版本 + 规范化参数","只要参数"],"ans":1,"explain":"少了租户会串数据，少了版本会在工具升级后返回旧格式，参数要规范化才能命中。"},
      {"code":"下面哪个改动最可能让前缀缓存失效？","opts":["在最后一条 user 消息里加上当前时间","在系统提示词第一行加上精确到秒的当前时间","把工具定义按名字排序"],"ans":1,"explain":"开头每秒都变，前缀就永远不一样；放到最后则只影响最后一小段。"},
    ],
    recall: [
      ["怎么提高前缀缓存命中率？","稳定内容（系统提示词、排好序的工具定义、Few-shot）放最前，动态内容放最后，历史只追加不改写，监控 usage 里的 cached_tokens。"],
      ["上下文压缩的代价和做法？","压缩那一步缓存会断、摘要可能丢信息；按 token 阈值触发，工具结果瘦身 + 早期轮次摘要，摘要固定后继续只追加。"],
    ],
    task: `在今天代码上做实验：① 把压缩时机分别改成第 3 步、第 5 步、第 7 步，记下三种情况的命中率和每千次任务成本，找出最省的那个；② 把工具结果缓存的 key 去掉租户，再加一个租户 "tiny" 查询 "退货政策"，打印它拿到的是不是 acme 的结果，说明为什么危险。交付：一张对比表 + 两句结论。`,
    ai: "我今天学了前缀缓存（稳定的在前、动态的在后）、上下文压缩和工具结果缓存，用假厂商模拟了命中率和成本（代码和输出粘贴在下面）。请你扮演负责 Agent 成本优化的面试官，问我：前缀缓存的匹配规则、哪些写法会让缓存失效、压缩时机怎么选、工具缓存 key 怎么设计、怎么证明优化真的生效了。一次一个问题，我答完后指出问题，给提示，不要直接给答案。",
  },

  235: {
    goal: "能在评测集上比较\"全用大模型 / 全用小模型 / 规则路由 / 级联\"四种策略的成功率、成本和时延，并说清级联靠什么校验决定要不要升级到大模型",
    why: "成本优化里收益最大的一招就是\"简单步骤交给小模型\"，面试官会追问\"怎么判断简单、路由错了怎么办\"；M34 的验收项\"简单步骤路由到小模型\"就是今天的内容",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>模型路由</td><td>每个任务或每一步，先决定交给哪个模型做</td></tr>
<tr><td>规则路由</td><td>按任务类型写死：FAQ、抽取、闲聊走小模型，其他走大模型</td></tr>
<tr><td>分类器路由</td><td>用一个便宜的分类模型（或 Embedding + 小分类器）预测任务难度，再选模型</td></tr>
<tr><td>级联 cascade</td><td>先让小模型做，结果过校验就用，不过就升级给大模型重做</td></tr>
<tr><td>确定性校验</td><td>不靠模型自己说"我有把握"，而是用 JSON Schema、参数校验、规则检查这类结果确定的方法判断</td></tr>
</table>
<p><b>结论</b>：小模型通常便宜一个数量级、也更快，但只能稳定处理简单任务。<b>规则路由</b>最省，但"类型简单不等于题目简单"，会翻车；<b>级联</b>加上确定性校验最稳，代价是被升级的任务要付两次钱、等两次时间。生产里常见的组合是：规则先分流明显的简单任务，再用级联兜底，最后在评测集上用数字证明成功率没掉。</p>
<p><b>1. 今天的四组数字</b>（10 个评测任务，假价格：小模型 0.3 分 / 次、大模型 4.0 分 / 次）：</p>
<table>
<tr><th>策略</th><th>成功</th><th>总成本</th><th>平均时延</th><th>说明</th></tr>
<tr><td>all_large</td><td>10/10</td><td>40.0 分</td><td>1800ms</td><td>基线，最贵</td></tr>
<tr><td>all_small</td><td>5/10</td><td>3.0 分</td><td>400ms</td><td>便宜但一半做错</td></tr>
<tr><td>rule</td><td>9/10</td><td>21.5 分</td><td>1100ms</td><td>"提取地址"被当成简单任务，翻车</td></tr>
<tr><td>cascade</td><td>10/10</td><td>23.0 分</td><td>1300ms</td><td>成功率不掉，成本降 42.5%</td></tr>
</table>
<p>级联比规则路由多花 1.5 分：有 5 个任务小模型校验没过，升级时先付了一次小模型的钱（5 × 0.3 = 1.5）。这笔"试错费"换来了零翻车。</p>
<p><b>2. 级联的关键是校验</b>：校验必须<b>便宜而且可靠</b>，否则就失去意义。常见做法：</p>
<ul>
<li><b>结构校验</b>：输出必须符合 JSON Schema（第 3 周的 Pydantic），工具参数必须通过类型和枚举检查。今天的假模型用 <code>valid_json</code> 模拟这一步。</li>
<li><b>规则校验</b>：抽取出来的订单号要匹配正则、金额不能超过订单总额、引用的文档 ID 必须在检索结果里。</li>
<li><b>评分校验</b>：用小的打分模型或 logprobs 判断置信度，成本高一些，也不够确定，只在没有结构校验时用。</li>
</ul>
<p>最危险的情况是"小模型做错了但校验通过"。今天的例子里这种情况不存在，所以 cascade 是 10/10；真实项目要在评测集上统计<b>校验漏判率</b>，漏判多就收紧校验或者把那类任务直接路由到大模型。</p>
<p><b>3. 在 Agent 里按"步骤"路由，而不只是按"任务"</b>：一个复杂任务里也有大量简单步骤。比如规划和最终回答用大模型，"从工具结果里抽出字段""把检索结果压缩成摘要""判断用户意图类别"交给小模型。M34 的验收标准写的就是"简单步骤路由到小模型"。</p>
<p><b>4. 路由不能只看省钱</b>：</p>
<ul>
<li>门禁：路由策略本身也是一份配置，要走第 33 周的版本 + 评测 + 灰度流程，成功率下降超过阈值就不能上线。</li>
<li>时延：级联升级的任务时延是"小 + 大"（今天是 400 + 1800ms），对实时对话场景可能不可接受，可以给这类入口直接走大模型。</li>
<li>降级链：路由和模型网关（第 11 周）的 fallback 是两件事。路由是"按难度选"，fallback 是"模型挂了换一个"，代码里分开写，日志里分开记。</li>
<li>线上看不到"难度"：今天评测集里的难度是人工标注的，线上只能看到类型和校验结果，所以线上路由的依据只能是类型、分类器和校验。</li>
</ul>
<p><b>5. 前端类比</b>：级联很像 CDN 的边缘节点和回源：边缘能处理就直接返回，处理不了再回源站，回源的请求多走一段路。规则路由像按文件后缀决定缓存策略，大部分时候对，遇到特殊文件就会出问题。</p>
<p><b>在 YokeAgent 里</b>：每个步骤类型（plan / extract / summarize / answer）在 Agent 配置里写默认模型和是否启用级联；级联的校验函数和工具 Schema 复用同一套 Pydantic 模型；每次调用在 Span 上记录 <code>route.strategy</code>、<code>route.escalated</code>，仪表盘能看到小模型占比和升级率。</p>
<p><b>面试这样答：</b>我按步骤做模型路由。明显简单的步骤，比如意图分类、字段抽取、结果摘要，用规则直接给小模型；拿不准的走级联，小模型先做，输出过 JSON Schema 和业务规则校验就采用，不过就升级大模型重做。在我们 10 条评测集上，全用大模型成本 40 分，级联 23 分，成功率都是 10/10；纯规则路由 21.5 分，但有一条"提取地址"翻车。路由策略本身也走版本、评测和灰度，同时监控升级率和校验漏判率。</p>`,
    code: {"file":"day235_model_routing.py","verified":true,"src":"# 小模型路由：全用大模型 / 全用小模型 / 规则路由 / 级联（小模型先做，校验不过再升级），比较成功率和成本\nPRICE = {\"small\": 0.3, \"large\": 4.0}                   # 每次调用的假价格（分）\nLATENCY = {\"small\": 400, \"large\": 1800}                # 每次调用的假耗时（ms）\n\n# 评测任务：(名字, 类型, 难度 1～3)。真实项目里类型由意图分类给出，难度是评测集标注，线上看不到\nTASKS = [(\"问营业时间\", \"faq\", 1), (\"问退货政策\", \"faq\", 1), (\"提取订单号\", \"extract\", 1), (\"提取地址\", \"extract\", 2),\n         (\"闲聊问候\", \"chitchat\", 1), (\"总结工单\", \"summary\", 2), (\"多步退款\", \"agent\", 3), (\"对比套餐\", \"reason\", 3),\n         (\"改写邮件\", \"summary\", 1), (\"排查报错\", \"agent\", 3)]\n\n\ndef fake_model(model: str, difficulty: int) -> dict:\n    # 假模型：小模型只能稳定做难度 1；大模型都能做。输出带 JSON 是否合法，用来做确定性校验\n    ok = difficulty <= (3 if model == \"large\" else 1)\n    return {\"ok\": ok, \"valid_json\": ok or model == \"large\"}\n\n\ndef by_rule(kind: str) -> str:\n    return \"small\" if kind in {\"faq\", \"extract\", \"chitchat\"} else \"large\"   # 简单类型走小模型\n\n\ndef solve(strategy: str, kind: str, difficulty: int) -> tuple[bool, float, int, list[str]]:\n    if strategy == \"cascade\":\n        first = fake_model(\"small\", difficulty)\n        if first[\"valid_json\"]:                    # 校验通过（Schema / 规则 / 打分）就直接用\n            return first[\"ok\"], PRICE[\"small\"], LATENCY[\"small\"], [\"small\"]\n        second = fake_model(\"large\", difficulty)   # 校验失败：升级到大模型重做\n        return second[\"ok\"], PRICE[\"small\"] + PRICE[\"large\"], LATENCY[\"small\"] + LATENCY[\"large\"], [\"small\", \"large\"]\n    model = {\"all_large\": \"large\", \"all_small\": \"small\"}.get(strategy) or by_rule(kind)\n    return fake_model(model, difficulty)[\"ok\"], PRICE[model], LATENCY[model], [model]\n\n\nprint(f\"{'策略':<10}{'成功':>6}{'总成本(分)':>12}{'平均时延':>10}{'小模型占比':>10}\")\nfor strategy in [\"all_large\", \"all_small\", \"rule\", \"cascade\"]:\n    rows = [solve(strategy, kind, d) for _, kind, d in TASKS]\n    ok = sum(r[0] for r in rows)\n    cost = sum(r[1] for r in rows)\n    lat = sum(r[2] for r in rows) // len(rows)\n    small_only = sum(r[3] == [\"small\"] for r in rows)\n    print(f\"{strategy:<12}{ok:>4}/10{cost:>12.1f}{lat:>10}ms{small_only:>10}/10\")\n\nwrong = [name for name, kind, d in TASKS if by_rule(kind) == \"small\" and not fake_model(\"small\", d)[\"ok\"]]\nprint(\"规则路由翻车的任务:\", wrong, \"→ 类型简单不等于题目简单，需要校验兜底\")","run":"python day235_model_routing.py","output":"策略            成功      总成本(分)      平均时延     小模型占比\nall_large     10/10        40.0      1800ms         0/10\nall_small      5/10         3.0       400ms        10/10\nrule           9/10        21.5      1100ms         5/10\ncascade       10/10        23.0      1300ms         5/10\n规则路由翻车的任务: ['提取地址'] → 类型简单不等于题目简单，需要校验兜底"},
    quiz: [
      {"code":"# 今天代码里 cascade 的总成本（23.0）为什么比 rule（21.5）高？","opts":["cascade 用了更多大模型","被升级的 5 个任务先付了一次小模型的钱，5 × 0.3 = 1.5","cascade 的大模型更贵"],"ans":1,"explain":"两种策略都有 5 个任务最终用大模型，但级联的升级任务多付了一次小模型调用。"},
      {"code":"# 规则路由翻车的是哪个任务？为什么？","opts":["多步退款，因为类型是 agent","提取地址，类型是 extract（简单）但难度是 2","闲聊问候，因为小模型不会闲聊"],"ans":1,"explain":"规则只看类型，类型简单不等于题目简单，所以需要校验兜底。"},
      {"code":"级联里决定\"要不要升级到大模型\"，最好用哪种校验？","opts":["让小模型自己说有没有把握","JSON Schema、参数校验、业务规则这类确定性检查","随机抽一半升级"],"ans":1,"explain":"校验要便宜且结果确定，模型自评不可靠。"},
      {"code":"# all_small 的成功数是？","opts":["5/10","9/10","10/10"],"ans":0,"explain":"小模型只能稳定做难度 1 的任务，10 个里有 5 个是难度 1。"},
    ],
    recall: [
      ["四种路由策略怎么取舍？","全大最稳最贵，全小最省但掉成功率；规则路由省但会把难的简单类型任务做错；级联 + 确定性校验成功率不掉，代价是升级任务付两次钱和两段时延。"],
      ["级联的校验要满足什么？","便宜、结果确定，比如 JSON Schema、参数和业务规则检查；要在评测集上统计校验漏判率。"],
    ],
    task: `在今天代码上加一个"规则 + 级联"的混合策略 <code>hybrid</code>：faq / chitchat 直接用小模型，agent / reason 直接用大模型，其他类型走级联。打印它的成功数、总成本、平均时延，和四种策略放在同一张表里。再写两句话：hybrid 比 cascade 省在哪、在什么情况下会比 cascade 差。交付：代码 + 输出 + 结论。`,
    ai: "我今天比较了全大模型、全小模型、规则路由和级联四种模型路由策略的成功率、成本和时延（代码和输出粘贴在下面）。请你扮演 Agent 平台的面试官追问我：怎么判断一个步骤\"简单\"、级联的校验怎么设计、校验通过但结果是错的怎么发现、路由和模型 fallback 有什么区别、路由策略上线前怎么证明不掉成功率。一次一个问题，我答完后点评，给提示，不要直接给答案。",
  },

  236: {
    goal: "能给单个 Agent 任务加成本预算（调用前按 max_tokens 预估、调用后按 usage 记账、80% 降级、100% 停止并通知），并实现模型接口的熔断器（closed → open → half_open）",
    why: "Agent 会自己循环调用模型，一个停不下来的任务能在几分钟里烧掉几百块；\"怎么防止 Agent 把钱烧光、上游模型挂了怎么办\"是平台岗必问，也是 M34 的验收项\"单任务费用超过预算时停止并通知\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>成本预算</td><td>给一个任务（或一个租户一天）设花费上限，超了就不再调用模型</td></tr>
<tr><td>预估 / 记账</td><td>调用前按输入 token 和 max_tokens 估最多花多少；调用后按返回的 usage 记真实花费</td></tr>
<tr><td>降级</td><td>快到上限时换便宜的做法：换小模型、调小 max_tokens、关掉昂贵工具</td></tr>
<tr><td>熔断器</td><td>上游连续失败时先"跳闸"，一段时间内不再请求它，直接走备用方案，过一会儿再放一个请求试探</td></tr>
<tr><td>half_open</td><td>熔断器的"试探"状态：放一个请求过去，成功就恢复，失败就继续断开</td></tr>
</table>
<p><b>结论</b>：成本控制分两道闸。<b>预算闸</b>管钱：每次调用前先预估，预估会超就不调；花到 80% 降级到小模型，到 100% 停止任务、保存进度、通知负责人。<b>熔断闸</b>管故障：模型接口连续失败 N 次就断开，冷却期内直接走 fallback 模型，冷却结束放一个探测请求，成功才恢复。两者都是"自动停下来"，但触发原因不同，代码和告警要分开。</p>
<p><b>1. 预算要"先估后记"</b>：只在调用后记账是不够的，最后一次调用可能直接把预算打穿。所以每次调用前用 <code>输入 token × 输入价 + max_tokens × 输出价</code> 估一个<b>上限</b>（宁可估高），加上已花的超过预算就不调；调用后再按 usage 里的真实 token 记账。今天的例子：预算 60 分，第 3 步后累计 56.40 分，超过 80%（48 分），第 4 步只能用小模型；第 5 步小模型的预估是 3.00 分，58.71 + 3.00 &gt; 60，于是停止并通知。</p>
<p><b>2. 停下来之后做什么</b>：直接报错退出会丢掉已经花钱做完的部分。正确做法是把 Run 状态置为 <code>budget_exceeded</code>，Checkpoint 保存当前进度（第 27 周的持久化执行），通过飞书 / 邮件 / 站内信通知负责人，页面上给出"追加预算并继续"的按钮，走第 32 周的人工审批交互。这样钱没白花，任务也能接着跑。</p>
<p><b>3. 预算分几层</b>：</p>
<table>
<tr><th>层级</th><th>例子</th><th>实现要点</th></tr>
<tr><td>单步</td><td>max_tokens = 500</td><td>直接作为请求参数</td></tr>
<tr><td>单任务</td><td>一个 Run 最多 3 元</td><td>Run 记录里累计花费，今天的代码</td></tr>
<tr><td>租户每日 / 每月</td><td>免费租户每天 10 元</td><td>Redis 原子累加，多个 Worker 共享</td></tr>
</table>
<p>租户级预算有并发问题：10 个 Worker 同时检查"还剩 1 元"，都觉得够，结果一起超。做法是<b>预扣</b>：调用前用 Redis Lua 脚本原子地"检查余额并扣掉预估值"，调用后按真实花费退回差额（和第 28 周的令牌桶是一个思路）。另外，钱不要用浮点数存，生产里用整数（例如"微分"）或 <code>Decimal</code>，今天的代码用 float 只是为了演示简洁。</p>
<p><b>4. 防止停不下来的 Agent</b>：预算是最后一道防线，前面还要有 max_steps（第 17 周）、重复动作检测（连续 3 次调用同一工具同样参数就中止）、单次工具结果长度限制。今天的"停不下来的 Agent"每步上下文涨 1500 token，成本是加速上涨的，这正是长任务最常见的烧钱方式。</p>
<p><b>5. 熔断器</b>：今天的配置是"连续失败 3 次断开，冷却 10 秒"。时间线：0、4、8 秒三次 503，第三次后状态变成 open；12、16 秒的请求不发给上游，直接走 fallback 模型；20 秒时距离断开已经 12 秒，超过冷却期，进入 half_open 放一个请求，成功后回到 closed。为什么不一直重试：上游已经挂了，继续打只会让它更难恢复，自己的请求也都卡在超时上，拖垮整个 Worker 池。熔断器要<b>按"厂商 + 模型"分别维护</b>，一个模型挂了不影响其他模型。</p>
<p><b>6. 前端类比</b>：预算闸像前端的性能预算（<code>size-limit</code>、Lighthouse budget），包体积超标 CI 直接失败；80% 降级像图片在弱网下自动换低清版本。熔断器像前端请求层的降级：接口连续报错时先展示缓存数据或兜底文案，过一会儿再重新请求，而不是让每个组件都去狂刷那个接口。</p>
<p><b>在 YokeAgent 里</b>：Agent 配置里写 <code>budget_cny</code> 和降级策略（第 228 天的多租户配置会按套餐封顶）；模型网关在每次调用前后调用 <code>Budget.choose / charge</code>，把预估和实际花费写进 Span；超预算时 Run 进入 <code>budget_exceeded</code> 状态并通知；熔断器在网关层按模型维护，状态变化发告警。</p>
<p><b>面试这样答：</b>我做了两道闸。预算闸：每次调用前按输入 token 和 max_tokens 估上限，会超就不调，调用后按 usage 记真实花费；花到 80% 自动降级到小模型，到上限就把 Run 置为 budget_exceeded、保存 Checkpoint、通知负责人，可以追加预算后继续。租户级预算用 Redis 原子预扣，防止并发超支。熔断闸：模型接口连续失败 3 次就断开，冷却期内走 fallback 模型，冷却后半开放一个探测请求，成功才恢复，按厂商和模型分别维护。</p>`,
    code: {"file":"day236_budget_breaker.py","verified":true,"src":"# 成本预算与熔断：调用前预估、调用后记账；80% 降级到小模型，100% 停止并通知；模型接口连续失败就熔断\nfrom dataclasses import dataclass, field\n\nPRICE = {\"large\": (4.0, 16.0), \"small\": (0.3, 1.2)}     # (输入, 输出) 分 / 千 token，假价格\n\n\nclass FakeClock:\n    now = 0\n\n\n@dataclass\nclass Budget:\n    limit: float                                       # 单任务预算（分）\n    spent: float = 0.0\n    events: list[str] = field(default_factory=list)\n\n    def estimate(self, model: str, in_tok: int, max_out: int) -> float:\n        p_in, p_out = PRICE[model]\n        return (in_tok * p_in + max_out * p_out) / 1000   # 按 max_tokens 估上限，宁可估高\n\n    def choose(self, in_tok: int, max_out: int) -> str | None:\n        for model in [\"large\", \"small\"]:\n            if self.spent >= 0.8 * self.limit and model == \"large\":\n                continue                               # 花到 80%：不再用大模型，降级\n            if self.spent + self.estimate(model, in_tok, max_out) <= self.limit:\n                return model\n        self.events.append(f\"预算不足：已花 {self.spent:.2f} 分 / 上限 {self.limit} 分，停止并通知负责人\")\n        return None\n\n    def charge(self, model: str, in_tok: int, out_tok: int) -> None:\n        p_in, p_out = PRICE[model]\n        self.spent += (in_tok * p_in + out_tok * p_out) / 1000   # 按 usage 里的真实 token 记账\n\n\nclass Breaker:                                         # 熔断器：closed → open → half_open → closed\n    def __init__(self, fails: int, cooldown_ms: int) -> None:\n        self.state, self.fail, self.max_fail, self.cooldown, self.opened_at = \"closed\", 0, fails, cooldown_ms, 0\n\n    def allow(self) -> bool:\n        if self.state == \"open\" and FakeClock.now - self.opened_at >= self.cooldown:\n            self.state = \"half_open\"                   # 冷却结束：放一个探测请求过去\n        return self.state != \"open\"\n\n    def record(self, ok: bool) -> None:\n        if ok:\n            self.state, self.fail = \"closed\", 0\n            return\n        self.fail += 1\n        if self.state == \"half_open\" or self.fail >= self.max_fail:\n            self.state, self.opened_at = \"open\", FakeClock.now\n\n\nb = Budget(limit=60.0)\nin_tok = 2000\nfor step in range(1, 9):                               # 一个\"停不下来\"的 Agent，每步上下文变长\n    model = b.choose(in_tok, max_out=500)\n    if model is None:\n        break\n    b.charge(model, in_tok, out_tok=300)\n    print(f\"第 {step} 步 用 {model:<5} 输入 {in_tok} token  累计 {b.spent:5.2f} 分\")\n    in_tok += 1500\nprint(b.events[-1])\n\nbr = Breaker(fails=3, cooldown_ms=10_000)\nscript = [False, False, False, None, None, True, True]  # 假模型接口：连续 3 次 503；None 表示那时请求被熔断挡住，不会发出\nfor i, ok in enumerate(script):\n    FakeClock.now = i * 4000\n    if not br.allow():\n        print(f\"t={FakeClock.now:>5}ms 熔断中，直接走 fallback 模型，不打上游\")\n        continue\n    before = br.state\n    br.record(ok is not False)\n    print(f\"t={FakeClock.now:>5}ms 调用{'成功' if ok is not False else '失败'}  状态 {before} -> {br.state}\")","run":"python day236_budget_breaker.py","output":"第 1 步 用 large 输入 2000 token  累计 12.80 分\n第 2 步 用 large 输入 3500 token  累计 31.60 分\n第 3 步 用 large 输入 5000 token  累计 56.40 分\n第 4 步 用 small 输入 6500 token  累计 58.71 分\n预算不足：已花 58.71 分 / 上限 60.0 分，停止并通知负责人\nt=    0ms 调用失败  状态 closed -> closed\nt= 4000ms 调用失败  状态 closed -> closed\nt= 8000ms 调用失败  状态 closed -> open\nt=12000ms 熔断中，直接走 fallback 模型，不打上游\nt=16000ms 熔断中，直接走 fallback 模型，不打上游\nt=20000ms 调用成功  状态 half_open -> closed\nt=24000ms 调用成功  状态 closed -> closed"},
    quiz: [
      {"code":"# 预算 60 分，第 3 步后累计 56.40 分。第 4 步为什么用了 small？","opts":["large 的预估会超过 60 分","已花超过 80%（48 分），不再允许用大模型","小模型更快"],"ans":1,"explain":"choose 里先判断 spent >= 0.8 * limit，满足就跳过 large，这是降级规则。"},
      {"code":"# 第 4 步后累计 58.71 分，第 5 步小模型预估 3.00 分，结果是？","opts":["继续用小模型，超一点没关系","58.71 + 3.00 > 60，停止并通知负责人","换回大模型"],"ans":1,"explain":"调用前预估会超就不调，这就是\"先估后记\"，避免最后一次调用把预算打穿。"},
      {"code":"为什么调用前的预估要按 max_tokens 而不是平均输出长度来算？","opts":["max_tokens 更容易拿到","预估要给出上限，宁可估高，保证调用后一定不超预算","厂商按 max_tokens 收费"],"ans":1,"explain":"厂商按真实输出收费，但调用前不知道真实长度，只能用上限保证不超。"},
      {"code":"# 熔断器在 t=8000ms 断开，冷却 10000ms。t=20000ms 时状态如何变化？","opts":["open -> open","half_open -> closed","closed -> open"],"ans":1,"explain":"20000 - 8000 = 12000 超过冷却期，先进入 half_open 放一个请求，成功后回到 closed。"},
      {"code":"10 个 Worker 共享一个租户的每日预算，怎么防止并发超支？","opts":["每个 Worker 自己记账","用 Redis Lua 原子地检查余额并预扣预估值，调用后按真实花费退差额","调用后再统一检查"],"ans":1,"explain":"检查和扣减必须是一个原子操作，否则多个 Worker 会同时认为余额够用。"},
    ],
    recall: [
      ["单任务成本预算怎么做？","调用前按输入 token 和 max_tokens 估上限，会超就不调；调用后按 usage 记账；80% 降级小模型，100% 停止、保存 Checkpoint、通知负责人。"],
      ["熔断器三个状态怎么切换？","closed 连续失败 N 次 → open；open 期间直接走 fallback；冷却期过后 → half_open 放一个探测请求，成功回 closed，失败回 open。"],
    ],
    task: `在今天代码上加两个功能：① 加一个"重复动作检测"：如果连续 3 步调用同一个工具且参数相同，就停止并在 <code>events</code> 里记一条"疑似死循环"；构造一个会触发它的脚本并打印结果；② 把 <code>spent</code> 改成用整数"微分"（1 分 = 10000 微分）存储，确认打印出来的金额和原来一致。交付：代码 + 输出。`,
    ai: "我今天实现了单任务成本预算（先估后记、80% 降级、100% 停止并通知）和模型接口熔断器（closed / open / half_open），代码和输出粘贴在下面。请你扮演 Agent 平台的面试官追问我：为什么要先估后记、停止后怎么不浪费已经做的工作、租户级预算的并发问题、熔断器的阈值怎么定、熔断和重试的关系。一次一个问题，我答完后指出漏洞，给提示，不要直接给答案。",
  },

  237: {
    goal: "项目日 M34：给 YokeAgent 做性能与成本优化：在固定评测集上拆解时延和成本，做模型路由、Prompt 与工具缓存、并行工具和预算熔断，交付优化前后的 P95 时延和单任务成本对比",
    why: "面试讲项目时\"优化了多少\"必须有数字；M34 的面试讲法就是\"我把一次任务的时间和钱拆到每一步，找到最贵的环节再优化，结果有前后对比数据\"",
    theory: `
<p>今天是<b>项目日（3 小时）</b>。目标是 <b>M34：性能与成本优化</b>，技术栈 <b>缓存 + 模型路由</b>。验收标准（和"项目"页一致）：① 给出优化前后的 P95 时延和单任务成本；② 简单步骤路由到小模型；③ 重复的工具调用结果走缓存；④ 单任务费用超过预算时停止并通知。下面 8 步按顺序做，最后的代码用假时钟 + 假模型把整个前后对比跑成一个确定的最小闭环。</p>
<p><b>第 1 步：固定评测集和基线（20 分钟）</b>：从 M31 的评测集里挑 20 个任务，覆盖简单、复杂和一个"停不下来"的任务（今天代码里的 <code>runaway</code>）。基线就是当前线上配置，记成一个配置版本（M33），后面每次优化都是一个新版本，结果绑定在版本上。<b>坑</b>：优化前后用的任务不一样，数字就没有可比性。</p>
<p><b>第 2 步：拆解时延和成本（25 分钟）</b>：用第 30 周接好的 Trace，按第 232 天的方法汇总每个环节的耗时占比，再按 usage 算每次 LLM 调用的钱（区分普通输入、缓存命中输入、输出）。输出一张表：环节、平均耗时、P95、成本占比。<b>坑</b>：只看平均值；成本只算了输出 token。</p>
<p><b>第 3 步：工具并行（20 分钟）</b>：同一轮的只读工具用 <code>asyncio.gather</code> + Semaphore 并行（第 233 天），耗时从"三个相加"变成"取最慢"。今天代码里每步工具时间从 1100ms 降到最多 600ms。</p>
<p><b>第 4 步：Prompt 前缀缓存 + 工具结果缓存（30 分钟）</b>：Prompt 组装改成"系统提示词 → 排好序的工具定义 → 历史 → 动态信息"，2000 token 的稳定前缀按缓存价计费（第 234 天）；只读工具结果按 <code>(tenant, tool@version, args)</code> 缓存，命中时耗时按 5ms 算。今天 147 次工具调用命中 104 次（<code>get_user</code> 的参数每步都一样，命中最多）。<b>坑</b>：缓存 key 漏了租户；给写操作也加了缓存。</p>
<p><b>第 5 步：模型路由（25 分钟）</b>：简单任务（FAQ、抽取类）的每一步都走小模型，复杂任务保留大模型（第 235 天）。今天 20 个任务里有 12 个走了小模型。上线前要在评测集上确认成功率没掉，掉了就加级联校验。</p>
<p><b>第 6 步：控制输出长度（15 分钟）</b>：第 232 天的结论是生成阶段占时间大头。提示词要求中间步骤输出结构化短结果，设置 <code>max_tokens</code>，今天把每步输出从 300 降到 150 token。<b>坑</b>：max_tokens 太小会把 JSON 截断，要配合 Schema 校验和重试。</p>
<p><b>第 7 步：预算熔断和通知（25 分钟）</b>：每次调用前预估，单任务预算 3 分，会超就停止（第 236 天）。Run 状态置为 <code>budget_exceeded</code>、保存 Checkpoint，用飞书机器人或邮件发通知：任务 ID、已花费、预算、最后一步在做什么。今天 runaway 任务在第 5 步前预估超预算被停下，最贵任务从 19.44 分降到 2.24 分。</p>
<p><b>第 8 步：出报告（20 分钟）</b>：README 加一节"性能与成本优化"，放一张对比表：</p>
<table>
<tr><th>指标</th><th>优化前</th><th>优化后</th><th>变化</th></tr>
<tr><td>P50 时延</td><td>15090ms</td><td>3644ms</td><td>-76%</td></tr>
<tr><td>P95 时延</td><td>22695ms</td><td>12195ms</td><td>-46%</td></tr>
<tr><td>单任务平均成本</td><td>2.90 分</td><td>0.69 分</td><td>-76%</td></tr>
<tr><td>最贵任务</td><td>19.44 分</td><td>2.24 分</td><td>预算熔断</td></tr>
</table>
<p>再写清楚每项优化各贡献了多少（可以每次只打开一项，逐项跑一遍），以及成功率有没有变化。表里的数字来自今天的模拟，你的项目要换成真实 Trace 统计的数字，并注明样本量。</p>
<p><b>读数据时要注意</b>：P95 只降了 46%，比 P50 少很多。原因是 P95 落在复杂任务上，它们仍然用大模型、要走 3 步，主要时间还是大模型生成。这正好是面试时可以主动讲的"下一步"：复杂任务做步骤级路由（规划用大模型，抽取和摘要用小模型），或者合并步骤减少调用轮数。</p>
<p>下面的代码把六项优化写成一个开关 <code>optimized</code>，同一批任务各跑一遍，输出就是 README 里那张表的来源。</p>
<p><b>常见坑汇总</b>：前后任务集不同；只报平均值不报 P95；优化后没复测成功率；缓存 key 漏租户；max_tokens 截断 JSON；预算停止后直接丢掉进度；成本只算输出 token；把模拟数字当成线上数字写进简历。</p>
<p><b>面试这样答：</b>我把一次任务的时间和钱拆到每一步，找到最贵的环节再优化。在固定的 20 个评测任务上先跑基线，发现时间主要花在大模型生成和串行工具上，钱主要花在重复发送的长上下文上。于是做了工具并行、稳定前缀缓存、只读工具结果缓存、简单任务走小模型、限制输出长度，并加了单任务预算，超了就停止并通知。结果 P95 降了 46%，单任务成本降了 76%，同时复测成功率，确认没有下降。P95 降得少是因为复杂任务还在用大模型，下一步做步骤级路由。</p>`,
    code: {"file":"day237_m34_perf_cost.py","verified":true,"src":"# M34 最小闭环：同一批 20 个任务，跑\"优化前 / 优化后\"，用假时钟 + 假模型给出 P95 时延和单任务成本的对比\nimport math\n\nPRICE = {\"large\": (2.0, 0.5, 8.0), \"small\": (0.3, 0.075, 1.2)}   # 元 / 百万 token：输入、缓存命中输入、输出\nSPEED = {\"large\": (300, 20, 50), \"small\": (150, 40, 150)}       # 首 token 基础 ms、每多少输入 token 加 1ms、输出 token/s\nTOOL_MS = {\"search_kb\": 600, \"get_order\": 300, \"get_user\": 200}\nSTABLE = 2000                                                   # system + 工具定义，稳定前缀\nTASKS = [(\"simple\" if i % 5 < 3 else \"complex\", f\"q{i % 6}\") for i in range(19)] + [(\"runaway\", \"q9\")]\n\n\ndef llm(model: str, in_tok: int, out_tok: int, cached: int) -> tuple[int, float]:\n    base, per, tps = SPEED[model]\n    p_in, p_cached, p_out = PRICE[model]\n    ms = base + in_tok // per + out_tok * 1000 // tps\n    fen = ((in_tok - cached) * p_in + cached * p_cached + out_tok * p_out) / 1e6 * 100\n    return ms, fen\n\n\ndef run_task(kind: str, query: str, optimized: bool, cache: dict, notes: list) -> tuple[int, float]:\n    ms, fen, ctx = 0, 0.0, STABLE + 500\n    steps = {\"simple\": 2, \"complex\": 3, \"runaway\": 12}[kind]   # runaway：模型一直不肯结束\n    for step in range(steps):\n        model = \"small\" if optimized and kind == \"simple\" else \"large\"     # 优化 1：简单任务走小模型\n        cached = STABLE if optimized else 0                     # 优化 2：稳定前缀在前，命中 Prompt 缓存\n        out = 150 if optimized else 300                         # 优化 3：提示词要求简洁 + max_tokens\n        t, c = llm(model, ctx, out, cached)\n        if optimized and fen + c > 3.0:                         # 优化 5：单任务预算 3 分，调用前预估，超了就停\n            notes.append(f\"{kind}/{query} 第 {step + 1} 步预估超预算（已花 {fen:.2f} 分），停止并通知\")\n            break\n        ms, fen = ms + t, fen + c\n        tools = [(\"search_kb\", f\"{query}/s{step}\"), (\"get_order\", f\"{query}/s{step}\"), (\"get_user\", \"me\")]\n        lat = []\n        for name, arg in tools:\n            hit = optimized and (name, arg) in cache            # 优化 4：只读工具结果缓存\n            cache[(name, arg)] = cache.get((name, arg), 0) + 1\n            lat.append(5 if hit else TOOL_MS[name])\n        ms += max(lat) if optimized else sum(lat)               # 优化 6：互不依赖的工具并行\n        ctx += 800\n    return ms, fen\n\n\ndef pct(values: list[int], p: float) -> int:\n    s = sorted(values)\n    return s[math.ceil(p * len(s)) - 1]\n\n\nreport = {}\nfor optimized in [False, True]:\n    cache: dict = {}\n    notes: list[str] = []\n    rows = [run_task(k, q, optimized, cache, notes) for k, q in TASKS]\n    lat = [r[0] for r in rows]\n    report[optimized] = (pct(lat, 0.5), pct(lat, 0.95), sum(r[1] for r in rows) / len(rows), max(r[1] for r in rows))\n    label = \"优化后\" if optimized else \"优化前\"\n    print(f\"{label}: P50 {report[optimized][0]}ms  P95 {report[optimized][1]}ms  \"\n          f\"单任务平均 {report[optimized][2]:.2f} 分  最贵任务 {report[optimized][3]:.2f} 分\")\n    for n in notes:\n        print(\"   \", n)\n    if optimized:\n        calls = sum(cache.values())\n        print(f\"    工具调用 {calls} 次，缓存命中 {calls - len(cache)} 次；小模型任务 {sum(k == 'simple' for k, _ in TASKS)}/20\")\n\nbefore, after = report[False], report[True]\nprint(f\"P50 降低 {1 - after[0] / before[0]:.0%}，P95 降低 {1 - after[1] / before[1]:.0%}，\"\n      f\"单任务平均成本降低 {1 - after[2] / before[2]:.0%}\")","run":"python day237_m34_perf_cost.py","output":"优化前: P50 15090ms  P95 22695ms  单任务平均 2.90 分  最贵任务 19.44 分\n优化后: P50 3644ms  P95 12195ms  单任务平均 0.69 分  最贵任务 2.24 分\n    runaway/q9 第 5 步预估超预算（已花 2.24 分），停止并通知\n    工具调用 147 次，缓存命中 104 次；小模型任务 12/20\nP50 降低 76%，P95 降低 46%，单任务平均成本降低 76%"},
    quiz: [
      {"code":"# 运行今天的代码，P95 时延降低了多少？","opts":["76%","46%","22%"],"ans":1,"explain":"P95 从 22695ms 降到 12195ms，降低 46%；P50 和平均成本才是 76%。"},
      {"code":"# 哪个任务触发了预算熔断？在第几步？","opts":["complex/q3 第 3 步","runaway/q9 第 5 步，已花 2.24 分","simple/q0 第 2 步"],"ans":1,"explain":"runaway 任务会跑 12 步，第 5 步调用前预估超过 3 分预算，停止并通知。"},
      {"code":"为什么 P95 的降幅比 P50 小很多？","opts":["缓存没生效","P95 落在复杂任务上，它们仍用大模型、要走 3 步，生成时间是大头","P95 的计算方法错了"],"ans":1,"explain":"简单任务换小模型后大幅变快，拉低了 P50；复杂任务只享受到缓存、并行和缩短输出。"},
      {"code":"# 优化后工具调用 147 次，缓存命中多少次？","opts":["104 次","43 次","147 次"],"ans":0,"explain":"输出里写的是\"缓存命中 104 次\"，get_user 的参数每步都相同，命中最多。"},
    ],
    recall: [
      ["M34 做了哪些优化？","固定 20 个评测任务做基线；工具并行、Prompt 前缀缓存和工具结果缓存、简单任务走小模型、限制输出长度、单任务预算熔断并通知；报告给出前后 P50 / P95 和单任务成本。"],
      ["M34 怎么讲给面试官？","我把一次任务的时间和钱拆到每一步，发现生成和串行工具最贵，逐项优化后在同一批任务上对比：P95 降 46%、单任务成本降 76%，超预算任务自动停止并通知；下一步是复杂任务的步骤级路由。"],
    ],
    task: `按上面 8 步完成 M34，提交到 YokeAgent 仓库，README 加一节"性能与成本优化"，放上前后对比表、各环节耗时占比图和预算熔断的通知截图。<b>验收标准</b>（和"项目"页一致）：① 给出优化前后的 P95 时延和单任务成本；② 简单步骤路由到小模型；③ 重复的工具调用结果走缓存；④ 单任务费用超过预算时停止并通知。另外在今天的代码里把六项优化拆成六个开关，逐项打开各跑一次，列出每项对 P95 和成本的单独贡献。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M34：在固定的 20 个评测任务上拆解时延和成本，做了工具并行、Prompt 前缀缓存、工具结果缓存、小模型路由、限制输出长度和单任务预算熔断，P95 降了 46%、单任务成本降了 76%（报告粘贴在下面）。请你像资深面试官做项目深挖：问我数据是怎么采集的、样本量够不够、哪项优化贡献最大、成功率有没有掉、为什么 P95 降得比 P50 少、预算停止后用户体验怎么处理、下一步还能怎么优化。一次一个问题，只指出问题，不要替我给答案。",
  },

  238: {
    goal: "闭卷复盘第 34 周：Agent 时延拆解、并行工具与推测执行、前缀缓存与上下文压缩、小模型路由、成本预算与熔断，以及 M34 的优化前后对比",
    why: "\"你的 Agent 为什么慢、为什么贵、你优化了多少\"是 Agent 平台岗区分\"做过 Demo\"和\"做过线上系统\"的问题；这周的内容能串成一套有数字支撑的优化方法",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸写出一次 Agent 任务的时延公式（排队 + 检索 + 每次 LLM 的 TTFT 和生成 + 每次工具），在每一项旁边写上对应的优化手段。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 232～237 天内容，找出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>Agent 架构</b> 模拟面试，题目用"一个客服 Agent 平均 15 秒、每单 3 分钱，老板要求时延和成本都降一半，你怎么做"；时间够再做一轮 <b>项目深挖</b>，让面试官追问 M34 的数据。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M34 没做完的验收项，特别是"超预算停止并通知"。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>232 时延拆解</td><td>按 Span 拆环节；TTFT 随输入、decode 随输出；看 P50 / P95；最慢减中位找长尾；流式首字</td><td>只看平均值；先优化占比 1% 的环节</td></tr>
<tr><td>233 并行与推测</td><td>gather + Semaphore；按顺序用 tool_call_id 回填；失败转错误结果；推测只对只读工具，猜错取消</td><td>写操作也并行；推测执行不统计命中率</td></tr>
<tr><td>234 缓存与压缩</td><td>前缀从头完全一样才命中；稳定在前、动态在后；按阈值压缩；工具缓存 key 带租户和版本</td><td>系统提示词开头放时间；每步都改写历史</td></tr>
<tr><td>235 小模型路由</td><td>规则 / 分类器 / 级联；级联靠确定性校验；按步骤路由；路由策略也要评测和灰度</td><td>类型简单就当题目简单；用模型自评做校验</td></tr>
<tr><td>236 预算与熔断</td><td>先估后记；80% 降级、100% 停止并通知；Redis 原子预扣；closed / open / half_open</td><td>只在调用后记账；停止后丢掉进度</td></tr>
<tr><td>237 M34</td><td>固定评测集；六项优化；P50 -76%、P95 -46%、成本 -76%；P95 降得少的原因</td><td>前后任务集不同；模拟数字当线上数字</td></tr>
</table>
<h4>一条主线：怎么讲一次性能与成本优化</h4>
<pre>固定评测集 + 基线配置版本（M33）
  → Trace 拆解：时间花在哪、钱花在哪（P50 / P95、成本占比）
  → 时间：流式首字 → 缩短输出 → 工具并行 / 推测 → 减少调用轮数
  → 成本：前缀缓存 → 工具结果缓存 → 小模型路由（级联兜底）→ 上下文压缩
  → 兜底：单任务 / 租户预算，80% 降级、100% 停止并通知；模型接口熔断
  → 同一批任务复测：时延、成本、成功率三个数一起报</pre>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>能说出 TTFT 和 decode 分别受什么影响，以及为什么"输出 token 是最贵的时间"。</li>
<li>能写出并发上限为 2 时三个工具的耗时，并解释为什么。</li>
<li>能举出 3 个会让前缀缓存失效的写法。</li>
<li>能讲清级联比规则路由多花的钱花在哪、换来了什么。</li>
<li>能画出熔断器的三个状态和切换条件。</li>
<li>周测 6 题对 5 题以上。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>Agent 架构</b>，常见追问链："先怎么定位慢 → 时间主要花在哪 → 工具能不能并行 → 缓存怎么命中 → 换小模型成功率掉了怎么办 → Agent 停不下来怎么防 → 你的数据可信吗"。回答时<b>先给数字再讲做法</b>，每一项优化都说清代价：并行要限并发、推测会浪费调用、压缩会断缓存、级联会让升级任务更慢、预算停止要保存进度。最后主动说局限，比如"评测集只有 20 条，P95 由最慢的一两条决定，线上要按天聚合足够样本"。下周进入 Coding Agent 原理，可以先想想：读代码、改代码、跑测试这个循环里，时间和钱分别会花在哪。</p>`,
    quiz: [
      {"code":"Agent 任务里，输出 400 token、生成速度 50 token/s 的一次回答，生成阶段大约要多久？","opts":["0.8 秒","8 秒","80 毫秒"],"ans":1,"explain":"400 ÷ 50 = 8 秒，这就是第 232 天里 llm_answer.decode 占 69.7% 的原因。"},
      {"code":"三个只读工具 400 / 300 / 600ms，用 Semaphore(3) 并行，总耗时约为？","opts":["1300ms","600ms","900ms"],"ans":1,"explain":"并发上限不小于工具数时，总耗时等于最慢的那个；上限为 2 时才是 900ms。"},
      {"code":"哪种 Prompt 排法前缀缓存命中率最高？","opts":["当前时间 → 系统提示词 → 工具定义 → 历史","系统提示词 → 排好序的工具定义 → 历史 → 当前时间","每步把历史重新总结后放最前"],"ans":1,"explain":"缓存只认从头完全一样的部分，稳定内容放前面、动态内容放最后、历史只追加。"},
      {"code":"级联路由里，小模型输出\"校验通过但结果是错的\"，应该怎么发现和处理？","opts":["不用管，校验通过就是对的","在评测集上统计校验漏判率，漏判多就收紧校验或把这类任务直接给大模型","把所有任务都升级到大模型"],"ans":1,"explain":"级联的可靠性取决于校验，漏判率要靠评测集量化。"},
      {"code":"单任务预算 60 分，已花 58.71 分，下一步小模型预估 3.00 分，应该？","opts":["继续调用，调用后再看","不调用，Run 置为 budget_exceeded、保存 Checkpoint、通知负责人","换大模型一步做完"],"ans":1,"explain":"先估后记：预估会超就不调；停止时保留进度，方便追加预算后继续。"},
      {"code":"M34 里 P95 只降了 46%，P50 降了 76%，最合理的下一步是？","opts":["再加一层缓存","对复杂任务做步骤级路由或合并步骤，减少大模型生成时间","把评测集里慢的任务删掉"],"ans":1,"explain":"P95 落在仍用大模型、要走 3 步的复杂任务上，瓶颈是大模型生成。删任务是作弊。"},
    ],
    recall: [
      ["本周的一条主线怎么讲？","固定评测集和基线 → Trace 拆解时间和钱 → 时间靠流式、短输出、并行、少轮数，成本靠缓存、小模型路由、压缩 → 预算和熔断兜底 → 同一批任务复测时延、成本、成功率。"],
      ["本周最容易错的 3 个点？","只看平均时延不看 P95；把时间这类动态内容放在 Prompt 开头导致缓存不命中；预算只在调用后记账。（写出你自己的版本）"],
    ],
    task: `在 <code>yoke-agent/docs/review/week34.md</code> 写周复盘：① 写出时延公式，并在每一项旁边标注对应的优化手段和代价；② 贴 M34 的前后对比表（P50、P95、单任务成本、成功率），注明样本量；③ 用一张表对比四种路由策略的成功率和成本；④ 周测和模拟面试答错的题，每题写"错在哪 + 正确说法"；⑤ 下周目标（Coding Agent 原理）。push 到 GitHub。`,
    ai: "你是一位 AI Agent 平台研发岗的面试官，现在对我做\"Agent 性能与成本优化\"方向的模拟面试，时长 20 分钟。范围：时延拆解（TTFT、decode、P50 / P95、长尾）、并行工具调用与推测执行、前缀缓存与上下文压缩、工具结果缓存、小模型路由与级联校验、成本预算与熔断器，以及我做的 M34（P95 降 46%、单任务成本降 76%）。规则：一次只问一个问题，根据我的回答连环追问 2～3 层，重点追问数据怎么来的、每项优化的代价；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

});

Object.assign(window.VISUALS, {
  225: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Prompt 版本<b>只加不改</b>，production 只是一个<b>指针</b>，上线、回滚都是挪指针</div></div>
<div class="meta"><div class="emo">📦</div><div class="txt">像 <b>npm 发包</b>：1.0.0 发出去就不能覆盖，latest 标签指向谁，大家装的就是谁；出问题把 latest 指回旧版本就行。</div></div>
<h4 class="vt">版本表只追加，标签表是指针</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">production</span></div><div class="ma">指向</div>
    <div class="mo pool"><span class="zl">v1 · sha c532f621 · 初版</span><span class="obj">你是客服助手…</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">staging</span></div><div class="ma">指向</div>
    <div class="mo heap"><span class="zl">v2 · sha eca2ea30 · 限定范围</span><span class="obj">你是{company}的客服助手…</span></div></div>
</div>
<div class="rec">
  <code>publish(name, template, note) → version</code>
  <div class="chips"><span>自增版本号</span><span>sha256 去重</span><span>备注 + 作者</span><span>写进 Run 记录</span><span class="lock">🔒 触发器禁止 UPDATE / DELETE</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 直接改线上 Prompt</b>没有记录，出事查不到是哪次改的<br>回滚只能靠记忆</div>
  <div class="box right"><b>✅ 发布新版本 + 挪标签</b>v1、v2 都在<br>回滚 = production 指回 v1</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>某一刻的完整快照</td><td>Prompt 版本</td><td>npm 包的某个版本</td></tr>
  <tr><td>发了就不能改</td><td>不可变 immutable</td><td>npm 不能覆盖已发布版本</td></tr>
  <tr><td>指向版本的名字</td><td>标签 label</td><td>dist-tag latest / next</td></tr>
  <tr><td>内容指纹</td><td>sha256</td><td>app.3f9a1c.js 文件名哈希</td></tr>
  <tr><td>查得到用的是哪版</td><td>可追溯</td><td>sourcemap 对应构建版本</td></tr></table>`,

  226: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">用户 ID <b>稳定哈希</b>成 0～99 的桶号，桶号 &lt; 比例就用新版，<b>同一个人永远同一个桶</b></div></div>
<div class="meta"><div class="emo">🎫</div><div class="txt">像<b>按身份证尾号</b>分批打疫苗：尾号是固定的，今天叫 0～4 号，明天扩到 0～19 号，第一批的人一定还在里面。</div></div>
<h4 class="vt">一份配置快照包含这些</h4>
<div class="sock">
  <div class="sk-c">🧩 AgentConfig v4<i>frozen，整体一个版本号</i></div>
  <div class="sk-p">
    <div class="sk">📝 prompt_version 8</div>
    <div class="sk">🧠 model-a-2026-06</div>
    <div class="sk">🔧 search_kb + create_ticket</div>
    <div class="sk future">⚙ temperature / max_steps / budget<i>都在同一份快照里</i></div>
  </div>
</div>
<h4 class="vt">今天代码的放量结果（1000 个用户）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">5%</span><i style="width:5%;--c:#3ecf8e"></i><em>命中 49 人</em></div>
  <div class="cup"><span class="cup-n">20%</span><i style="width:21%;--c:#6c8cff"></i><em>命中 214 人，前 49 人都在</em></div>
  <div class="cup"><span class="cup-n">50%</span><i style="width:50%;--c:#b18cff"></i><em>命中 505 人</em></div>
  <div class="cup"><span class="cup-n">100%</span><i style="width:100%;--c:#f5b94a"></i><em>全量 1000 人</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ hash(user_id) / random()</b>重启或刷新就换桶<br>同一个人一会新版一会旧版</div>
  <div class="box right"><b>✅ sha256(agent:salt:user)</b>跨进程稳定、放量单调<br>换 salt 换一批试点用户</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一整套配置</td><td>Agent 配置快照</td><td>package-lock 锁住的整棵依赖</td></tr>
  <tr><td>先给一小撮人用</td><td>灰度 / canary</td><td>新版首页先给 10% 用户</td></tr>
  <tr><td>按尾号分组</td><td>哈希分桶</td><td>AB 实验 SDK 的 bucketing</td></tr>
  <tr><td>同一个人不来回跳</td><td>粘性 sticky</td><td>用 userId 而不是 Math.random</td></tr>
  <tr><td>换一批试点</td><td>salt</td><td>-</td></tr></table>`,

  227: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">换模型要<b>逐条对比</b>：平均分不变，也可能有一条 <b>P0 用例</b>坏了</div></div>
<div class="meta"><div class="emo">🧑‍🍳</div><div class="txt">像餐厅<b>换主厨</b>：新厨师招牌菜做得更好了，但把给外卖平台的打包规格改了，订单系统直接对不上，光看好评率发现不了。</div></div>
<h4 class="vt">今天代码的逐条对比</h4>
<div class="traps">
  <div class="trap ok"><code>multi_step</code><b>变好</b><span>旧模型做不到，新模型做到了</span></div>
  <div class="trap"><code>json_format（P0）</code><b>退化</b><span>JSON 外多包一层代码块，json.loads 报错</span></div>
  <div class="trap"><code>成功率</code><b>75.0% → 75.0%</b><span>一好一坏，平均分抵消了</span></div>
  <div class="trap"><code>平均输出</code><b>120 → 165 token</b><span>涨 37.5%，成本和时延一起涨</span></div>
</div>
<h4 class="vt">上线门禁：三关都过才能灰度</h4>
<div class="gates">
  <div class="gt g-in"><b>成功率</b>不下降超过 2 个点<span>✅ 通过</span></div>
  <div class="gt g-chk"><b>P0 用例</b>零退化<span>❌ json_format 退化</span></div>
  <div class="gt g-safe"><b>成本</b>输出 token 涨幅 ≤ 20%<span>❌ 涨了 37.5%，阻止上线</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>带日期的固定版本</td><td>模型快照 snapshot</td><td>锁死依赖版本号</td></tr>
  <tr><td>原来对的变错了</td><td>回归 regression</td><td>升级 React 后组件坏了</td></tr>
  <tr><td>结果前后不同的用例</td><td>翻转 flip</td><td>视觉回归的截图 diff</td></tr>
  <tr><td>坏了就是事故的用例</td><td>P0 用例</td><td>下单、支付的 E2E</td></tr>
  <tr><td>不达标不许上线</td><td>门禁 gate</td><td>CI 不绿不能合并</td></tr></table>`,

  228: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">配置<b>一层层覆盖</b>，每层只能改允许的字段，最后<b>按套餐封顶</b>；所有查询和缓存都带 <b>tenant_id</b></div></div>
<div class="meta"><div class="emo">🏢</div><div class="txt">像写字楼装修：物业定统一标准，公司可以换地毯和灯，但不能拆承重墙和消防喷头，用电量还不能超过租约。</div></div>
<h4 class="vt">三层配置，后面覆盖前面</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>平台默认</b>model-a、max_steps 10、safety strict<i>只有平台能改安全策略</i></div>
  <div class="nb n2"><div class="nl"><b>租户覆盖</b>acme：model-b、预算 5 元<i>白名单外的字段被忽略</i></div>
    <div class="nb n3"><div class="nl"><b>Agent 配置</b>helpdesk：max_steps 12<i>合并后再按套餐封顶</i></div></div></div></div></div>
<h4 class="vt">tiny（免费版）的越权尝试</h4>
<div class="traps">
  <div class="trap"><code>safety_policy="off"</code><b>忽略</b><span>不在租户白名单里</span></div>
  <div class="trap"><code>budget_cny=50.0</code><b>1.0</b><span>超过免费套餐上限，截断</span></div>
  <div class="trap"><code>max_steps=10（平台默认）</code><b>8</b><span>默认值也要过封顶这一关</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ cache["helpdesk"]</b>两家都有 helpdesk<br>tiny 读到 acme 的 model-b</div>
  <div class="box right"><b>✅ cache[(tenant, agent, version)]</b>key 带租户和版本<br>tiny 读到自己的 model-a</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一家客户公司</td><td>租户 tenant</td><td>-</td></tr>
  <tr><td>一层层覆盖</td><td>分层配置</td><td>CSS 层叠 / ESLint extends</td></tr>
  <tr><td>允许改的字段</td><td>可覆盖白名单</td><td>组件只暴露部分 props</td></tr>
  <tr><td>按套餐封顶</td><td>套餐上限 clamp</td><td>Math.min(value, max)</td></tr>
  <tr><td>查询都带租户</td><td>行级隔离</td><td>-</td></tr></table>`,

  229: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">新功能藏在<b>开关</b>后面上线，出事<b>拉闸</b>或<b>指针指回旧版本</b>，秒级止血，不用发版</div></div>
<div class="meta"><div class="emo">🔌</div><div class="txt">像家里的<b>电闸箱</b>：每个房间有分开关，最上面有一个总闸；哪里冒烟先拉总闸，再慢慢查是哪根线的问题。</div></div>
<h4 class="vt">开关的判断顺序</h4>
<div class="steps">
  <div class="st"><b>1</b><span>kill switch 拉下了？→ 一律关闭（优先级最高）</span></div>
  <div class="st"><b>2</b><span>在定向开启的租户里？→ 开启（acme）</span></div>
  <div class="st"><b>3</b><span>sha256(flag:user) % 100 &lt; percent？→ 开启（10% 命中 19 人）</span></div>
  <div class="st ok"><b>✓</b><span>返回 (是否开启, 命中原因)，方便排查</span></div>
</div>
<h4 class="vt">今天代码的自动回滚过程</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10%</div><b>放量</b><span>命中 19 人</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">📈</div><b>护栏</b><span>10.5% 对比 1.7%</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">⛔</div><b>拉闸</b><span>差 8.9% &gt; 5%</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">↩</div><b>配置回滚</b><span>v4 → v3</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>功能开关</td><td>Feature Flag</td><td>useFeature("newCheckout")</td></tr>
  <tr><td>总闸</td><td>kill switch</td><td>白屏先关开关</td></tr>
  <tr><td>指定谁先开</td><td>定向 targeting</td><td>内部员工白名单</td></tr>
  <tr><td>盯着的指标</td><td>护栏 guardrail</td><td>前端错误率监控告警</td></tr>
  <tr><td>谁改了什么</td><td>审计日志</td><td>git log</td></tr></table>`,

  230: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M33：配置<b>只加不改</b>，评测<b>绑在版本上</b>，门禁过了才能<b>灰度</b>，回滚就是<b>挪指针</b></div></div>
<div class="meta"><div class="emo">🚦</div><div class="txt">像新药上市：每个配方都留档不能改，先过临床试验（评测），再小范围试用（灰度），出问题马上换回老配方。</div></div>
<h4 class="vt">四张表</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>config_version</b>不可变</div><div class="fl-r">完整配置快照 + sha<em>触发器拒绝 UPDATE</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>eval_result</b>按版本</div><div class="fl-r">成功率、P0 是否全过、报告链接<em>v3：0.90 但 P0 未全过</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>release</b>指针</div><div class="fl-r">stable / canary / percent / salt<em>回滚只改这一行</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>audit</b>只追加</div><div class="fl-r">谁、做了什么<em>拒绝灰度也要记</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">今天代码跑出来的过程</h4>
<div class="arr"><span class="al">版本</span><i>v1</i><i>v2</i><i class="z">v3</i></div>
<div class="arr"><span class="al">成功率</span><i>0.80</i><i>0.86</i><i class="z">0.90</i></div>
<div class="arr"><span class="al">结果</span><i>回滚</i><i>全量</i><i class="z">拒绝</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>配置留档</td><td>不可变版本</td><td>npm 已发布版本</td></tr>
  <tr><td>体检报告贴在版本上</td><td>评测绑定版本</td><td>PR 上的 CI 结果</td></tr>
  <tr><td>不达标不放行</td><td>门禁 gate</td><td>CI 红了不能合并</td></tr>
  <tr><td>小范围试用</td><td>灰度 canary</td><td>新版给 10% 用户</td></tr>
  <tr><td>换回老配方</td><td>回滚 = 挪指针</td><td>dist-tag 指回旧版</td></tr></table>`,

  231: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 33 周：一次配置变更要能<b>留档、评测、灰度、回滚、追溯</b>，五件事讲得清才算会</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">先<b>不看笔记</b>把发布流程画一遍：画得出来的是真记住了，卡住的地方就是今天要补的。</div></div>
<h4 class="vt">本周的一条主线（白纸先画这张）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📝</div><b>不可变版本</b><span>第 225～226 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🧪</div><b>评测门禁</b><span>第 227 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🎫</div><b>哈希灰度</b><span>第 226、229 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">↩</div><b>回滚审计</b><span>第 229～230 天</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>📦 发布这半边</h4><div class="sr">配置快照只加不改</div><div class="sr">评测结果绑定版本</div><div class="sr">sha256 分桶，换 salt</div><div class="sr bad">只看平均分会漏掉 P0 退化</div></div>
  <div class="side b"><h4>🛡 防守这半边</h4><div class="sr">tenant_id 贯穿每一层</div><div class="sr">kill switch 优先级最高</div><div class="sr">回滚 = 挪指针，秒级</div><div class="sr bad">缓存 key 漏租户会串</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>留档不能改</td><td>不可变版本</td><td>npm 已发布版本</td></tr>
  <tr><td>按尾号分批</td><td>哈希分桶灰度</td><td>新版给 10% 用户</td></tr>
  <tr><td>不达标不放行</td><td>门禁 gate</td><td>CI 红了不能合并</td></tr>
  <tr><td>总闸</td><td>kill switch</td><td>功能开关一键关闭</td></tr>
  <tr><td>谁改了什么</td><td>审计日志</td><td>git log</td></tr></table>`,

  232: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Agent 慢，先<b>拆账</b>：大头通常是<b>模型生成</b>，长尾通常是<b>工具重试</b>，用 <b>P95</b> 说话</div></div>
<div class="meta"><div class="emo">🧾</div><div class="txt">像查家里电费：先看电表分项，空调占七成就先管空调，别先去关小夜灯。</div></div>
<h4 class="vt">今天代码的平均耗时占比（20 个任务）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">回答 decode</span><i style="width:70%;--c:#ff6b6b"></i><em>8000ms · 69.7% · 400 token ÷ 50 token/s</em></div>
  <div class="cup"><span class="cup-n">规划 decode</span><i style="width:11%;--c:#f5b94a"></i><em>1200ms · 10.5%</em></div>
  <div class="cup"><span class="cup-n">工具</span><i style="width:9%;--c:#b18cff"></i><em>1031ms · 9.0% · 三个串行</em></div>
  <div class="cup"><span class="cup-n">两次 TTFT</span><i style="width:9%;--c:#6c8cff"></i><em>550 + 450ms · 输入越长越慢</em></div>
  <div class="cup"><span class="cup-n">排队 + 检索</span><i style="width:2%;--c:#8b91a5"></i><em>各 120ms · 2.0%</em></div>
</div>
<h4 class="vt">三个看数据时容易忽略的事实</h4>
<div class="traps">
  <div class="trap"><code>P50 vs P95</code><b>11240 → 13156ms</b><span>长尾只有两个任务，平均值几乎看不出</span></div>
  <div class="trap"><code>run13 - run1</code><b>+1982ms 全在 tool</b><span>长尾来自工具重试，不是模型</span></div>
  <div class="trap"><code>流式首字</code><b>P50 3240ms</b><span>用户体感远好于总耗时 11240ms</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按环节记账</td><td>时延拆解</td><td>Network 瀑布图</td></tr>
  <tr><td>等第一个字</td><td>TTFT</td><td>TTFB</td></tr>
  <tr><td>一个字一个字往外吐</td><td>decode</td><td>流式渲染</td></tr>
  <tr><td>最慢那 5% 的体验</td><td>P95</td><td>Web Vitals 看 P75</td></tr>
  <tr><td>少数特别慢</td><td>长尾</td><td>弱网用户</td></tr></table>`,

  233: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">互不依赖的工具<b>一起跑</b>，耗时从"加起来"变成"取最慢"；只读工具可以<b>边想边跑</b></div></div>
<div class="meta"><div class="emo">🍳</div><div class="txt">做早饭：烧水、煎蛋、烤面包同时开火，等最慢的那个就行；灶台只有两个时，第三样得排队。</div></div>
<div class="duo">
  <div class="side a"><h4>🐢 串行 1300ms</h4><div class="sr">weather 400ms</div><div class="sr">然后 calendar 300ms</div><div class="sr">然后 search_kb 600ms</div><div class="sr bad">一个等一个，时间相加</div></div>
  <div class="side b"><h4>🚀 并行 600ms</h4><div class="sr">三个同时开始</div><div class="sr">gather 等最慢的 600ms</div><div class="sr">limit=2 时是 900ms</div><div class="sr ok">结果顺序和传入顺序一致</div></div>
</div>
<h4 class="vt">推测执行：模型思考的 800ms 里先把检索跑起来</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧠</div><b>模型规划</b><span>800ms</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔮</div><b>同时预跑</b><span>search_kb 600ms</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✅</div><b>猜对</b><span>共 800ms</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">✖</div><b>猜错</b><span>取消，共 1400ms + 多一次调用</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一起跑</td><td>并行工具调用</td><td>Promise.all</td></tr>
  <tr><td>最多同时几个</td><td>Semaphore 并发上限</td><td>p-limit</td></tr>
  <tr><td>边想边跑</td><td>推测执行</td><td>悬停预取 prefetch</td></tr>
  <tr><td>猜错就作废</td><td>取消 cancel</td><td>AbortController</td></tr>
  <tr><td>假的时间</td><td>虚拟时钟</td><td>vi.useFakeTimers</td></tr></table>`,

  234: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">缓存只认<b>开头一模一样</b>的部分：<b>稳定的放前面，变化的放最后</b>，成本直接砍半</div></div>
<div class="meta"><div class="emo">📚</div><div class="txt">像背课文：每次都从第一句开始背，前面背熟的就不用再花力气；要是每次把第一句改掉，后面全得重来。</div></div>
<h4 class="vt">同样的内容，两种排法</h4>
<div class="arr"><span class="al">❌</span><i class="z">时间</i><i>系统</i><i>工具</i><i>历史</i></div>
<div class="arr"><span class="al">✅</span><i>系统</i><i>工具</i><i>历史</i><i class="z">时间</i></div>
<div class="pair"><div class="box wrong"><b>❌ 动态信息放最前</b>第一个 token 就不同<br>命中 0.0%，每千次 78.72 元</div>
  <div class="box right"><b>✅ 稳定前缀在前</b>前 2000 多 token 每次一样<br>命中 79.6%，每千次 39.36 元</div></div>
<div class="rec">
  <code>tool_cache key = (tenant, tool@version, args)</code>
  <div class="chips"><span>只缓存只读工具</span><span>参数规范化</span><span>设 TTL</span><span>5 次命中 2 次</span><span class="lock">🔒 少了租户会串数据</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>开头一样就复用</td><td>前缀缓存</td><td>vendor chunk 长效缓存</td></tr>
  <tr><td>被复用的输入</td><td>cached_tokens</td><td>304 Not Modified</td></tr>
  <tr><td>每次都一样的部分</td><td>稳定前缀</td><td>不常变的依赖</td></tr>
  <tr><td>把旧内容缩成摘要</td><td>上下文压缩</td><td>虚拟列表只渲染可见部分</td></tr>
  <tr><td>同样的查询直接给结果</td><td>工具结果缓存</td><td>React Query 的 queryKey</td></tr></table>`,

  235: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">简单的交给<b>小模型</b>，<b>校验不过</b>再升级大模型：成功率不掉，成本少四成多</div></div>
<div class="meta"><div class="emo">🏥</div><div class="txt">像医院分诊：感冒发烧先看社区医生，检查结果不对劲再转大医院专家，专家只看真正难的病。</div></div>
<h4 class="vt">级联：小模型先做，过关才放行</h4>
<div class="gates">
  <div class="gt g-in"><b>小模型先做</b>0.3 分 · 400ms<span>10 个任务都先过这里</span></div>
  <div class="gt g-chk"><b>确定性校验</b>JSON Schema / 规则<span>5 个通过，5 个不通过</span></div>
  <div class="gt g-safe"><b>升级大模型</b>再付 4.0 分 · 1800ms<span>最终 10/10，总成本 23.0 分</span></div>
</div>
<h4 class="vt">四种策略的结果</h4>
<div class="tree">
  <div class="tn top">🧭 同样 10 个评测任务</div>
  <div class="tk">
    <div class="tn">all_large<i>10/10 · 40.0 分</i></div>
    <div class="tn">all_small<i>5/10 · 3.0 分</i></div>
    <div class="tn">rule<i>9/10 · 21.5 分 · 提取地址翻车</i></div>
    <div class="tn shared">cascade<i>10/10 · 23.0 分</i></div>
  </div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>先决定给谁做</td><td>模型路由</td><td>按路径分流的网关</td></tr>
  <tr><td>按类型写死</td><td>规则路由</td><td>按后缀定缓存策略</td></tr>
  <tr><td>先便宜的，不行再贵的</td><td>级联 cascade</td><td>CDN 边缘不行再回源</td></tr>
  <tr><td>结果确定的检查</td><td>确定性校验</td><td>zod.parse</td></tr>
  <tr><td>转给大模型的比例</td><td>升级率</td><td>回源率</td></tr></table>`,

  236: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>预算闸</b>管钱：先估后记，80% 降级、100% 停；<b>熔断闸</b>管故障：连续失败就跳闸，过会儿再试探</div></div>
<div class="meta"><div class="emo">💳</div><div class="txt">像给孩子一张有额度的卡：刷之前先看余额，快用完只能买便宜的，刷爆了自动冻结并给家长发短信。</div></div>
<h4 class="vt">今天代码的预算过程（上限 60 分）</h4>
<div class="steps">
  <div class="st"><b>1</b><span>large · 累计 12.80 分</span></div>
  <div class="st"><b>2</b><span>large · 累计 31.60 分</span></div>
  <div class="st"><b>3</b><span>large · 累计 56.40 分 → 超过 80%（48 分），之后只能用小模型</span></div>
  <div class="st"><b>4</b><span>small · 累计 58.71 分</span></div>
  <div class="st ok"><b>✓</b><span>第 5 步预估 3.00 分会超 60 分 → 停止并通知负责人</span></div>
</div>
<h4 class="vt">熔断器的三个状态</h4>
<div class="wk">
  <div class="wd" style="--c:#3ecf8e"><b>closed · 正常</b>请求照常发<i>连续失败 3 次 → open</i></div>
  <div class="wd" style="--c:#ff6b6b"><b>open · 跳闸</b>不打上游，走 fallback<i>冷却 10 秒</i></div>
  <div class="wd" style="--c:#f5b94a"><b>half_open · 试探</b>放一个请求过去<i>成功 → closed，失败 → open</i></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>花钱上限</td><td>成本预算</td><td>性能预算 size-limit</td></tr>
  <tr><td>刷卡前先看余额</td><td>预估 / 预扣</td><td>提交前先做表单校验</td></tr>
  <tr><td>快没钱了买便宜的</td><td>降级</td><td>弱网换低清图</td></tr>
  <tr><td>跳闸</td><td>熔断器 open</td><td>接口挂了展示兜底</td></tr>
  <tr><td>试一下好了没</td><td>half_open</td><td>-</td></tr></table>`,

  237: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M34：先<b>拆账</b>找最贵的环节，再逐项优化，最后用<b>同一批任务的前后数字</b>说话</div></div>
<div class="meta"><div class="emo">🏎</div><div class="txt">像给赛车调校：先在同一条赛道上跑出基准圈速，每改一个零件就再跑一圈，记下每项改动快了多少。</div></div>
<h4 class="vt">六项优化，从下往上叠</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#ff6b6b"><b>预算熔断</b>3 分</div><div class="fl-r">调用前预估，超了停止并通知<em>最贵任务 19.44 → 2.24 分</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>小模型路由</b>简单任务</div><div class="fl-r">FAQ、抽取类每步都走小模型<em>12 / 20 个任务</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>缓存</b>两种</div><div class="fl-r">2000 token 稳定前缀 + 只读工具结果<em>147 次工具调用命中 104 次</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>并行 + 短输出</b>每步</div><div class="fl-r">工具取最慢；输出 300 → 150 token<em>生成是时间大头</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">同一批 20 个任务的前后对比</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">P50 前</span><i style="width:66%;--c:#8b91a5"></i><em>15090ms</em></div>
  <div class="cup"><span class="cup-n">P50 后</span><i style="width:16%;--c:#3ecf8e"></i><em>3644ms · -76%</em></div>
  <div class="cup"><span class="cup-n">P95 前</span><i style="width:100%;--c:#8b91a5"></i><em>22695ms</em></div>
  <div class="cup"><span class="cup-n">P95 后</span><i style="width:54%;--c:#3ecf8e"></i><em>12195ms · -46%</em></div>
  <div class="cup"><span class="cup-n">成本 前 / 后</span><i style="width:24%;--c:#f5b94a"></i><em>2.90 → 0.69 分 · -76%</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>同一条赛道</td><td>固定评测集</td><td>固定的 Lighthouse 测试页</td></tr>
  <tr><td>优化前的成绩</td><td>基线 baseline</td><td>优化前的性能报告</td></tr>
  <tr><td>最慢那 5%</td><td>P95</td><td>Web Vitals P75</td></tr>
  <tr><td>花钱到顶就停</td><td>预算熔断</td><td>size-limit 超标 CI 失败</td></tr>
  <tr><td>改一项测一次</td><td>逐项归因</td><td>每个 PR 跑性能对比</td></tr></table>`,

  238: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 34 周：<b>先拆账、再优化、最后用同一批任务的数字说话</b>，每项优化都要说出代价</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">先<b>不看笔记</b>写出时延公式，再在每一项旁边写优化手段；写不出来的那一项就是今天要补的。</div></div>
<h4 class="vt">本周知识树</h4>
<div class="tree">
  <div class="tn top">⚡ Agent 性能与成本（M34）</div>
  <div class="tk">
    <div class="tn">⏱ 拆解<i>第 232 天 · TTFT / decode / P95</i></div>
    <div class="tn">🚀 省时间<i>第 233 天 · 并行 + 推测执行</i></div>
    <div class="tn">💾 省输入<i>第 234 天 · 前缀缓存 + 压缩</i></div>
    <div class="tn">🧭 省模型<i>第 235 天 · 规则 + 级联路由</i></div>
    <div class="tn shared">🛑 兜底<i>第 236 天 · 预算 + 熔断</i></div>
  </div>
</div>
<h4 class="vt">每项优化的代价（面试一定要主动说）</h4>
<div class="traps">
  <div class="trap"><code>并行 / 推测</code><b>要限并发</b><span>推测猜错会多一次调用</span></div>
  <div class="trap"><code>上下文压缩</code><b>缓存断一次</b><span>摘要还可能丢信息</span></div>
  <div class="trap"><code>级联路由</code><b>升级更慢</b><span>小 + 大两段时延、两次花费</span></div>
  <div class="trap"><code>预算停止</code><b>要保存进度</b><span>否则已花的钱白花</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按环节记账</td><td>时延拆解</td><td>Network 瀑布图</td></tr>
  <tr><td>开头一样就复用</td><td>前缀缓存</td><td>vendor chunk 长效缓存</td></tr>
  <tr><td>便宜的先做</td><td>级联路由</td><td>CDN 回源</td></tr>
  <tr><td>花钱到顶就停</td><td>预算熔断</td><td>size-limit</td></tr>
  <tr><td>上游挂了先跳闸</td><td>熔断器</td><td>接口挂了展示兜底</td></tr></table>`,

});
