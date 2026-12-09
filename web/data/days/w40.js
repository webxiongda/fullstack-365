// 第 274～287 天（第 40～41 周：简历与项目包装、前端深度复盘（上））
// 所有 verified: true 的代码都已在 Node 24 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  274: {
    goal: "按大厂\"高级全栈 / AI 应用岗\"的筛选逻辑写出一页简历骨架，并用脚本算出简历对目标 JD 的关键词覆盖率",
    why: "简历要先过 HR 和系统的关键词筛选，再过面试官 30 秒扫读；7 年前端转全栈，定位写不清会被直接分到纯前端岗位池",
    theory: `
<p><b>结论</b>：简历是一份让面试官决定"要不要约你聊"的广告，不是工作日志。它要过两关：第一关是 HR 和招聘系统按 JD 的<b>硬技能关键词</b>筛选；第二关是面试官 30 秒扫读，只看<b>求职意向、最近一段经历、主线项目的第一行</b>。</p>
<table>
<tr><th>模块</th><th>写什么</th><th>常见坑</th></tr>
<tr><td>① 头部</td><td>姓名、电话、邮箱、GitHub、在线 Demo；求职意向写"高级全栈工程师（AI 应用方向）"</td><td>写"前端开发"，被分到前端池</td></tr>
<tr><td>② 个人优势</td><td>3～4 行：年限 + 方向、技术栈分层（前端 / 后端 / AI）、一个最强亮点带数据</td><td>"热爱学习、抗压能力强"</td></tr>
<tr><td>③ 专业技能</td><td>按"精通 / 熟悉 / 了解"三档分组，用词和 JD 保持一致</td><td>平铺 30 个技术名词，看不出深浅</td></tr>
<tr><td>④ 工作经历</td><td>倒序，每段 2～4 条成果，动作 + 技术 + 结果</td><td>写成岗位职责说明书</td></tr>
<tr><td>⑤ 项目经历</td><td>主线项目放第一，约占 1/3 篇幅：一句背景、一句职责、3～5 条亮点</td><td>按时间罗列 8 个项目，每个一行</td></tr>
<tr><td>⑥ 教育背景</td><td>学校、专业、时间，一行</td><td>放在最前面占地方</td></tr>
</table>
<p>7 年经验写 <b>1～2 页</b>。超过 2 页，面试官只会看第一页。</p>
<p><b>关键词策略</b>：</p>
<ul>
<li>收集 5～10 份目标岗位 JD，统计反复出现的硬技能词，比如 Java、Spring Boot、Redis、RAG、向量数据库、高并发。</li>
<li><b>用 JD 的原词</b>。JD 写"Spring Boot"，就别写"Spring 全家桶"。很多筛选系统不会把 Spring Boot 推断成 Java，所以要写成"Java（Spring Boot）"。示例代码里简历明明用了 Spring Boot，Java 还是被判缺失，就是这个原因。</li>
<li>关键词要出现在<b>项目描述</b>里，不能只堆在技能列表。面试官看到"熟悉 Redis"会去项目里找你用 Redis 解决了什么。</li>
<li><b>没做过的不写</b>。面试官会按简历逐行追问，一个答不上的词会拉低整份简历的可信度。</li>
</ul>
<p><b>改写前后对比</b>：</p>
<table>
<tr><th>改写前</th><th>改写后</th></tr>
<tr><td>求职意向：前端开发工程师</td><td>求职意向：高级全栈工程师（AI 应用方向）</td></tr>
<tr><td>熟悉 React、Vue、Java、Spring、MySQL、Redis、Kafka、Docker……</td><td>前端（精通）：React / TypeScript / Next.js；后端（熟悉）：Java（Spring Boot）、MySQL、Redis；AI（熟悉）：RAG、向量检索、Prompt 工程</td></tr>
<tr><td>负责公司 AI 项目开发</td><td>独立设计并上线 AI 知识库问答平台（Next.js + Spring Boot + pgvector），混合检索让命中率从 X% 提升到 Y%</td></tr>
</table>
<p><b>简历模板</b>（X / Y 是占位，投递前必须换成你压测、埋点、评估集里的真实数字；测不出来的就先去测，不要编）：</p>
<pre>polarBear | 电话 | 邮箱 | GitHub | 在线 Demo
求职意向：高级全栈工程师（AI 应用方向）

个人优势
- 7 年前端（React / TypeScript），近一年转全栈：Java / Spring Boot、MySQL、Redis、MQ
- 独立完成 AI 知识库问答平台从 0 到上线：RAG 混合检索、流式对话、多租户配额
- 一句最强亮点 + 数据：例如 P99 从 X 毫秒降到 Y 毫秒

专业技能（精通 / 熟悉 / 了解 三档）
工作经历（倒序，每段 2～4 条成果）
项目经历（主线项目第一）
教育背景</pre>
<p><b>前端类比</b>：关键词筛选很像 SEO，搜索引擎先按关键词召回，再按内容质量排序。关键词决定能不能被看到，内容决定能不能被约面。</p>
<p><b>面试这样答：</b>被问"你到底是前端还是后端？"："我是 7 年前端出身、现在做全栈的工程师。前端是我的深度，React 和性能优化做过很多线上项目；过去一年我系统学了 Java 后端，用 Spring Boot、MySQL、Redis、MQ 把自己的 AI 知识库平台从 Node 迁到 Java 并做了高并发改造。我的优势是能一个人把 AI 应用从页面、接口到模型调用完整做出来，并且知道每一层的性能和成本在哪。"</p>`,
    code: { file: "jd-keywords.mjs", verified: true, src: "// 简历关键词覆盖率检查：JD 里的硬关键词，简历里出现了几个？缺哪些？\n// 用法：把 JD 和简历文本贴进来，node jd-keywords.mjs\nconst jd = `岗位：高级全栈工程师（AI 应用方向）\n要求：精通 React / TypeScript，熟悉 Node.js；掌握 Java、Spring Boot、MySQL、Redis；\n有 RAG、向量数据库、Prompt 工程经验；了解 Kafka 或 RocketMQ；有性能优化和高并发经验优先。`\n\nconst resume = `7 年前端，主导 AI 知识库问答平台：React + TypeScript 前端，Spring Boot + MySQL + Redis 后端；\n实现 RAG 检索与引用溯源，向量库用 pgvector；首屏 LCP 从 X 秒降到 Y 秒。`\n\n// 关键词表：一个概念可能有多种写法（同义词），命中任意一个就算覆盖\nconst KEYWORDS = {\n  React: ['react'], TypeScript: ['typescript', 'ts'], 'Node.js': ['node.js', 'node'],\n  Java: ['java'], 'Spring Boot': ['spring boot', 'springboot'], MySQL: ['mysql'], Redis: ['redis'],\n  RAG: ['rag', '检索增强'], 向量数据库: ['向量数据库', '向量库', 'pgvector', 'milvus'],\n  Prompt: ['prompt', '提示词'], 消息队列: ['kafka', 'rocketmq', '消息队列', 'mq'],\n  性能优化: ['性能优化', 'lcp', 'inp', '首屏'], 高并发: ['高并发', 'qps', '压测'],\n}\n\n// 英文词按单词边界匹配，避免 \"ts\" 命中 \"requests\"；中文直接包含即可\nconst hit = (text, word) => /^[a-z.\\s]+$/.test(word)\n  ? new RegExp(`(^|[^a-z])${word.replace('.', '\\\\.')}([^a-z]|$)`).test(text)\n  : text.includes(word)\n\nconst lower = s => s.toLowerCase()\nconst inJd = Object.keys(KEYWORDS).filter(k => KEYWORDS[k].some(w => hit(lower(jd), w)))\nconst covered = inJd.filter(k => KEYWORDS[k].some(w => hit(lower(resume), w)))\nconst missing = inJd.filter(k => !covered.includes(k))\n\nconsole.log(`JD 关键词 ${inJd.length} 个，简历覆盖 ${covered.length} 个，覆盖率 ${Math.round((covered.length / inJd.length) * 100)}%`)\nconsole.log('已覆盖：' + covered.join('、'))\nconsole.log('缺失：' + missing.join('、'))\n// 缺失项只有两种处理：真做过就补进项目描述；没做过就别写，面试会被追问\nfor (const k of missing) console.log(`- ${k}：做过就写进项目经历，没做过不要硬塞`)", run: "node jd-keywords.mjs", output: "JD 关键词 13 个，简历覆盖 8 个，覆盖率 62%\n已覆盖：React、TypeScript、Spring Boot、MySQL、Redis、RAG、向量数据库、性能优化\n缺失：Node.js、Java、Prompt、消息队列、高并发\n- Node.js：做过就写进项目经历，没做过不要硬塞\n- Java：做过就写进项目经历，没做过不要硬塞\n- Prompt：做过就写进项目经历，没做过不要硬塞\n- 消息队列：做过就写进项目经历，没做过不要硬塞\n- 高并发：做过就写进项目经历，没做过不要硬塞" },
    quiz: [
      { code: "JD 写\"熟悉 Spring Boot\"，你的技能栏应该怎么写？", opts: ["Spring 全家桶","SSM 框架","Java（Spring Boot）","后端开发"], ans: 2, explain: "用 JD 原词，同时把语言名写出来，筛选系统不会自动推断。" },
      { code: "技能栏写了只看过教程、没在项目里用过的 Kafka，最可能的后果是？", opts: ["加分，显得技术面广","面试被追问细节答不上，整份简历的可信度下降","没有任何影响"], ans: 1, explain: "面试官会按简历逐行追问，没做过的不要写。" },
      { code: "示例脚本里简历写了 Spring Boot，为什么还输出\"缺失：Java\"？", opts: ["脚本有 bug","关键词按原词匹配，Spring Boot 不会被推断成 Java","Java 不重要"], ans: 1, explain: "这正是要演示的点：系统只认字面关键词，要写成\"Java（Spring Boot）\"。" },
      { code: "7 年经验投高级全栈，主线项目在简历里应该？", opts: ["放在项目经历第一位，约占 1/3 篇幅","放在最后，按时间顺序","只在技能栏提一句"], ans: 0, explain: "主线项目是你转全栈的核心证据，要放在面试官 30 秒内会看到的位置。" },
    ],
    recall: [
      ["简历要过哪两关？","第一关 HR / 系统按 JD 关键词筛选；第二关面试官 30 秒扫读求职意向、最近经历和主线项目第一行。"],
      ["关键词怎么写？","用 JD 原词，写进项目描述而不只是技能栏；Spring Boot 要写成\"Java（Spring Boot）\"；没做过的不写。"],
    ],
    task: "① 找 3 份目标岗位（腾讯 / 阿里 / 字节 / 百度的高级全栈或 AI 应用岗）JD，把示例代码里的 <code>jd</code> 换成它们、<code>KEYWORDS</code> 换成你统计出的高频词。② 把你现在的简历贴进 <code>resume</code>，跑出覆盖率。③ 按模板重写头部、个人优势、专业技能三块，存成 <code>resume/v3.md</code>。交付：改写后的三块内容 + 改写前后两次覆盖率。",
    ai: "我是 7 年前端转全栈，目标是大厂高级全栈 / AI 应用岗。下面是一份目标 JD 和我简历的头部、个人优势、技能栏（粘贴）。请你分别扮演 HR 和技术面试官，各用 30 秒扫读后告诉我：你会把我归到哪个岗位池、哪个词最加分、哪个词最减分、你最想追问哪一行。不要替我改写，只提问和点评。",
  },

  275: {
    goal: "用 STAR 结构把 AI 知识库平台讲成 2 分钟版本，个人贡献清楚、行动占一半以上、结果有数据",
    why: "项目深挖是大厂一面、二面的主菜，开场 2 分钟决定面试官后面追问哪里；讲成功能清单，会被认为只是\"参与\"",
    theory: `
<p><b>结论</b>：STAR = <b>S</b>ituation 背景、<b>T</b>ask 你的任务、<b>A</b>ction 你的行动、<b>R</b>esult 结果。时间比例约 <b>1 : 1 : 5 : 2</b>，行动段要占一半以上。面试官最想听的是"你"在难点上做了什么决定。</p>
<table>
<tr><th>段</th><th>要回答的问题</th><th>主线项目示例</th><th>常见坑</th></tr>
<tr><td>S 背景</td><td>为什么要做？痛点有多痛？</td><td>内部文档散在飞书和 Git，新人找一个答案平均要问几个人</td><td>讲公司历史讲 1 分钟</td></tr>
<tr><td>T 任务</td><td>你负责什么？目标是什么？</td><td>我从 0 到 1 负责整个平台，目标：回答带引用、首字延迟 Y 毫秒内</td><td>说"我们团队负责"</td></tr>
<tr><td>A 行动</td><td>你做了哪 2～3 个关键决定？为什么？</td><td>混合检索 + 重排；SSE 缓冲区解析；Token 配额预扣结算</td><td>罗列功能：做了登录、上传、问答</td></tr>
<tr><td>R 结果</td><td>怎么证明做好了？</td><td>命中率从 X% 到 Y%，P99 从 A 毫秒到 B 毫秒</td><td>"效果不错，大家都说好用"</td></tr>
</table>
<p><b>准备两个版本</b>：</p>
<ul>
<li><b>2 分钟版</b>：面试官说"介绍一个你最有成就感的项目"时用。一句话全貌开头，行动段只点出 2～3 个难点的名字和结论。</li>
<li><b>5 分钟版</b>：面试官说"展开讲讲"时用。每个难点按"问题 → 根因 → 方案对比 → 实现 → 数据"展开（明天细讲）。</li>
</ul>
<p><b>2 分钟讲稿模板</b>：</p>
<pre>【全貌】这是一个面向企业内部文档的 RAG 问答平台，前端 Next.js，
后端 Spring Boot，向量库 pgvector，我一个人从 0 做到上线。
【S】……的痛点（一句话 + 一个数字）
【T】我负责……，目标是……（可衡量）
【A】我主要解决了三个问题：
  第一，检索不准：……，我做了向量 + 关键词的混合检索再重排；
  第二，流式输出卡顿 / 乱码：……；
  第三，Token 成本失控：……，做了预扣 + 结算的配额。
【R】命中率从 X% 到 Y%，P99 从 A 毫秒到 B 毫秒；这套检索模块后来……
【钩子】其中流式渲染那块踩过一个坑，您感兴趣我可以展开。</pre>
<p><b>五个技巧</b>：</p>
<ul>
<li><b>先给全貌</b>：一句话说清是什么、什么技术栈、你的角色，面试官脑子里先有一张图。</li>
<li><b>主语用"我"</b>：团队项目也要说清你负责哪块、哪个决定是你做的。"我们"太多，面试官会怀疑你只是执行者。</li>
<li><b>行动讲决定，不讲功能</b>：登录、上传谁都能做，要讲"在什么约束下选了什么、放弃了什么"。</li>
<li><b>留钩子</b>：结尾主动说"这里踩过一个坑"，把追问引到你准备最充分的地方。</li>
<li><b>结果分三层</b>：技术指标（P99、命中率）、业务结果（使用人数、节省时间）、沉淀（模块被复用、写成文档）。</li>
</ul>
<p><b>个人项目怎么讲才真实</b>：学习项目可以讲，但要如实说"这是我的个人项目 / 开源项目"，数据来自压测和评估集。不要包装成公司项目，背调和连续追问都会露馅。</p>
<p><b>前端类比</b>：STAR 很像写一个好的 PR 描述：背景、要解决什么问题、改了什么、怎么验证的。评审的人看完就知道值不值得细看。</p>
<p><b>示例代码</b>是一个 STAR 讲稿检查器：按中文口语每秒约 4 个字估算每段时长，对照建议区间（S、T 各 5～15 秒，A 40～70 秒，R 10～25 秒）；统计行动段"我"和"我们"各出现几次；检查结果段有没有数字。示例里结果段"上线后效果不错，大家都说好用。"只有 13 个字，约 3 秒，低于 10 秒判为偏短，而且没有任何可验证的数字。</p>
<p><b>面试这样答：</b>被问"讲一个你最有成就感的项目"，30 秒版本："我讲我独立做的 AI 知识库问答平台。背景是团队文档分散、找答案很慢，我负责从 0 到上线，目标是回答带引用、首字延迟可控。我主要解决了三个问题：用向量加关键词的混合检索和重排提升命中率，用 SSE 缓冲区解析和按帧合并渲染解决流式卡顿，用预扣加结算的配额控制 Token 成本。最终命中率从 X% 提升到 Y%，P99 从 A 毫秒降到 B 毫秒。其中流式渲染那块踩过一个坑，可以展开讲。"</p>`,
    code: { file: "star-check.mjs", verified: true, src: "// STAR 讲稿检查器：每段说多久、\"我\"和\"我们\"的比例、结果里有没有数字\n// 中文口语约每秒 4 个字，2 分钟版本 ≈ 480 字，行动段占一半以上\nconst story = {\n  S: '公司内部文档散在飞书和 Git 里，新人找答案平均要问 3 个人，客服重复问题占一半。',\n  T: '我负责从 0 到 1 做 AI 知识库问答平台，目标是回答带引用来源，首字延迟控制在 Y 毫秒内。',\n  A: '我们先做了切片和向量检索。我设计了混合检索：向量召回加关键词召回，再用重排模型排序；' +\n     '我把流式输出改成 SSE 加缓冲区按行解析，解决分包导致的乱码；我们还加了评估集。',\n  R: '上线后效果不错，大家都说好用。',\n}\nconst SPEED = 4                                  // 字 / 秒\nconst BUDGET = { S: [5, 15], T: [5, 15], A: [40, 70], R: [10, 25] } // 每段建议秒数区间\n\nconst count = s => (s.match(/[\\u4e00-\\u9fff]|[a-zA-Z]+|\\d+/g) || []).length\nlet total = 0\nfor (const [k, text] of Object.entries(story)) {\n  const sec = Math.round(count(text) / SPEED)\n  total += sec\n  const [lo, hi] = BUDGET[k]\n  const tip = sec < lo ? '偏短，补细节' : sec > hi ? '偏长，删背景' : '合适'\n  console.log(`${k}：约 ${sec} 秒（建议 ${lo}～${hi}）→ ${tip}`)\n}\nconsole.log(`合计约 ${total} 秒`)\n\n// 面试官要听\"你\"做了什么：行动段里\"我们\"多于\"我\"，说明个人贡献不清楚\nconst a = story.A\nconst we = (a.match(/我们/g) || []).length\nconst me = (a.match(/我/g) || []).length - we\nconsole.log(`行动段：我 ${me} 次，我们 ${we} 次 → ${me > we ? '个人贡献清楚' : '把\"我们\"改成你具体做的事'}`)\n\n// 结果段必须有可验证的数字（X%、Y 毫秒是占位，换成你的真实数据）\nconst hasNum = /\\d|[XYZ]\\s*(%|毫秒|秒|倍|个)/.test(story.R)\nconsole.log(`结果段有数字：${hasNum ? '是' : '否 → 改成\"命中率从 X% 到 Y%\"这种可验证的说法'}`)", run: "node star-check.mjs", output: "S：约 9 秒（建议 5～15）→ 合适\nT：约 9 秒（建议 5～15）→ 合适\nA：约 18 秒（建议 40～70）→ 偏短，补细节\nR：约 3 秒（建议 10～25）→ 偏短，补细节\n合计约 39 秒\n行动段：我 2 次，我们 2 次 → 把\"我们\"改成你具体做的事\n结果段有数字：否 → 改成\"命中率从 X% 到 Y%\"这种可验证的说法" },
    quiz: [
      { code: "STAR 四段里，篇幅最大的应该是哪一段？", opts: ["S 背景","T 任务","A 行动","R 结果"], ans: 2, explain: "行动段占一半以上，面试官要听你做了什么决定。" },
      { code: "行动段里\"我们\"出现的次数比\"我\"多，面试官最可能怎么想？", opts: ["团队协作能力强","个人贡献不清楚，可能只是参与者","表达很谦虚，加分"], ans: 1, explain: "团队项目也要讲清你负责的部分和你做的决定。" },
      { code: "示例脚本把结果段\"上线后效果不错，大家都说好用\"判为什么？", opts: ["偏短且没有数字","合适","偏长"], ans: 0, explain: "约 3 秒、没有可验证数据，要改成\"X 从 A 到 B\"的说法。" },
      { code: "项目介绍结尾说\"其中流式渲染那块踩过一个坑，可以展开\"，目的是？", opts: ["凑时间","显得谦虚","把追问引到自己准备最充分的地方"], ans: 2, explain: "主动留钩子，掌握面试节奏。" },
    ],
    recall: [
      ["STAR 各段比例和重点？","约 1:1:5:2，行动段过半；讲在约束下做的决定和取舍，结果要有可验证的数据。"],
      ["项目介绍为什么要准备两个版本？","2 分钟版用于开场给全貌并留钩子；5 分钟版用于深挖，每个难点按问题、根因、方案对比、数据展开。"],
    ],
    task: "① 按模板写出主线项目的 2 分钟讲稿，把四段分别填进示例代码的 <code>story</code>。② 反复运行，直到四段都显示\"合适\"、行动段\"我\"多于\"我们\"、结果段有数字（暂时用 X / Y 占位也行，但要标出数据来源）。③ 用手机录一遍，听回放计时，控制在 1 分 50 秒到 2 分 10 秒。交付：讲稿 <code>resume/star-2min.md</code> + 录音时长。",
    ai: "你是大厂技术面试官。我会用 2 分钟介绍我的 AI 知识库问答平台（下面是讲稿）。听完后请：1) 指出哪句话最让你怀疑我只是参与者 2) 指出哪个结果数据你最想质疑 3) 然后开始追问，一次只问一个问题，等我回答后再问下一个，连续 3 轮。不要替我改写讲稿。讲稿：（粘贴）",
  },

  276: {
    goal: "从主线项目里挑出 2～3 个能讲 5 分钟、经得起追问 3 层的技术难点，每个都有问题量化、根因、方案对比、结果",
    why: "\"项目里最大的难点是什么\"是区分高级和中级的问题；只会说\"用了 Redis 缓存\"等于没有难点",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>INP</td><td>交互到下一帧画出来的延迟，衡量点击、打字后多久有反应，越小越跟手</td></tr><tr><td>rAF</td><td>requestAnimationFrame：下次屏幕刷新前执行回调，每帧一次</td></tr><tr><td>reconcile</td><td>React 对比新旧虚拟 DOM、算出要改什么的过程（render 阶段）</td></tr><tr><td>commit</td><td>React 把算好的改动一次性写进真实 DOM 的阶段，不能中断</td></tr><tr><td>BM25</td><td>见第 253 天：按关键词给文档打相关度分</td></tr><tr><td>重排</td><td>见第 257 天的 Rerank：用更精细的模型给候选结果重新排序</td></tr><tr><td>Redis Lua</td><td>见第 250 天：把几条 Redis 命令合成一步原子执行</td></tr></table>
<p><b>结论</b>：难点不是"用了什么技术"，而是<b>在某个约束下，遇到一个不显然的问题，你对比了方案并有数据证明解决了</b>。一个合格的难点要有四件套：</p>
<table>
<tr><th>要素</th><th>回答什么</th><th>反例</th></tr>
<tr><td>问题量化</td><td>多严重？在什么规模下出现？</td><td>"有点卡"</td></tr>
<tr><td>根因</td><td>为什么会这样？怎么定位的？</td><td>直接跳到方案</td></tr>
<tr><td>方案对比</td><td>考虑过哪些方案？为什么选这个？</td><td>"上网查了一下就用了 X"</td></tr>
<tr><td>结果数据</td><td>前后对比，测量条件</td><td>"性能得到很大提升"</td></tr>
</table>
<p><b>从主线项目里挖候选</b>：</p>
<table>
<tr><th>层</th><th>候选难点</th><th>为什么够分量</th></tr>
<tr><td>前端</td><td>长会话流式渲染卡顿（虚拟滚动 + 按帧合并）</td><td>你的强项，能讲到 React 调度原理</td></tr>
<tr><td>前端</td><td>SSE 分包与中文乱码</td><td>AI 应用必问，细节多</td></tr>
<tr><td>后端</td><td>Token 配额并发扣减（预扣 + 结算）</td><td>并发安全、钱相关</td></tr>
<tr><td>后端</td><td>文档异步入库的幂等与重试</td><td>MQ、幂等、状态机</td></tr>
<tr><td>AI</td><td>混合检索 + 重排提升命中率</td><td>有评估集数据，AI 岗核心</td></tr>
<tr><td>全栈</td><td>后端从 Node 迁到 Spring Boot 不停服</td><td>体现架构能力和转型故事</td></tr>
</table>
<p><b>挑选标准</b>：① 深度，能被追问 3 层不倒；② 和 JD 相关，投 AI 岗优先讲检索和流式，投全栈岗优先讲配额和迁移；③ 有区分度，"Redis 缓存商品详情"面试官听过一百遍；④ 真实，你亲手做过，有代码和数据。</p>
<p><b>追问 3 层要提前准备</b>，以流式卡顿为例：</p>
<ul>
<li>第 1 层"为什么卡？"：每个 token 都 setState，消息列表整体重新 reconcile，1000 条消息时每次更新的 render 加 commit 超过一帧 16ms。</li>
<li>第 2 层"为什么用 rAF 而不是节流？"：rAF 和屏幕刷新对齐，一帧最多更新一次，后台标签页自动暂停；固定间隔的节流和帧不对齐，可能一帧更新两次，也可能空一帧。</li>
<li>第 3 层"React 18 自动批处理不是已经合并了吗？"：自动批处理只合并<b>同一轮</b>里的多次 setState；token 分散在很多个网络回调里陆续到达，每轮都可能触发一次渲染，更新频率由网络决定，而不是由屏幕刷新决定。</li>
</ul>
<p><b>难点表述模板</b>：</p>
<pre>在【约束：1000 条消息 / 低端机 / 内存 1.8G】下，
遇到【量化的问题：输入延迟明显，INP 约 X 毫秒】，
定位到【根因：每个 token 触发整列表重渲染】，
对比了【方案 A：节流】和【方案 B：rAF 合并 + 虚拟滚动】，
因为【取舍理由】选了 B，
结果【INP 从 X 毫秒降到 Y 毫秒，测量条件……】。</pre>
<p><b>改写前后</b>：</p>
<table>
<tr><th>改写前</th><th>改写后</th></tr>
<tr><td>接入 Redis 缓存，系统性能得到很大提升</td><td>配额扣减先查后改在并发下会超扣，改为 Redis Lua 原子预扣 + 结束后按实际用量结算，压测 N 并发下零超扣</td></tr>
<tr><td>实现了 RAG 检索问答</td><td>纯向量检索对产品型号等专有名词不敏感，加 BM25 关键词召回做混合检索再重排，评估集命中率从 X% 到 Y%</td></tr>
</table>
<p>示例代码用正则给候选难点打分，四件套齐全的才能当主亮点。数字请换成你自己的测量结果。</p>
<p><b>面试这样答：</b>被问"项目最大的难点"："我讲长会话流式渲染卡顿。会话超过 1000 条消息后，流式输出时输入明显卡，我用 Profiler 定位到每个 token 都会触发整个消息列表重渲染。我对比了节流和 requestAnimationFrame 合并两种方案，选了 rAF，因为它和屏幕刷新对齐、后台自动暂停；同时给列表加了不定高虚拟滚动，DOM 从上千个降到几十个。最终 INP 从 X 毫秒降到 Y 毫秒，测量条件是同一台中端机、同一份 1000 条数据。"</p>`,
    code: { file: "highlight-score.mjs", verified: true, src: "// 难点亮点打分：一个能讲 5 分钟的难点，要有\"问题量化、根因、方案对比、结果\"四件套\n// 每条候选用正则检查，缺什么就补什么；分数最高的 2～3 条写进简历\nconst candidates = [\n  '用 React + TypeScript 开发了对话页面，支持 Markdown 渲染。',\n  '流式输出时每个 token 都 setState，1000 条消息时输入卡顿；定位原因是每次更新整列表重渲染，' +\n    '对比了节流和 requestAnimationFrame 合并两种方案，选了 rAF 合并 + 虚拟滚动，INP 从 X 毫秒降到 Y 毫秒。',\n  '检索命中率不高，因为纯向量检索对专有名词不敏感，加了 BM25 关键词召回做混合检索，命中率从 X% 提升到 Y%。',\n  '接入了 Redis 缓存，系统性能得到很大提升。',\n]\n\n// 四个要素：每个要素一个正则，命中就得分\nconst RULES = [\n  ['问题量化', /\\d+\\s*(条|个|次|毫秒|秒|%)|卡顿|超时|不高|慢/],\n  ['根因', /因为|原因|定位|根因/],\n  ['方案对比', /对比|而不是|备选|两种方案|放弃/],\n  ['结果数据', /从\\s*\\S+\\s*(降|提升|升)到|[XYZ]\\s*(%|毫秒)|\\d+\\s*%/],\n]\n\nconst scored = candidates.map((text, i) => {\n  const got = RULES.filter(([, re]) => re.test(text)).map(([name]) => name)\n  const miss = RULES.map(([name]) => name).filter(n => !got.includes(n))\n  return { id: i + 1, score: got.length, miss }\n})\n\n// 分数高的排前面，同分按原顺序\nscored.sort((a, b) => b.score - a.score || a.id - b.id)\nfor (const s of scored) {\n  const level = s.score === 4 ? '能当主亮点' : s.score >= 2 ? '补齐后可用' : '只是功能描述'\n  console.log(`候选 ${s.id}：${s.score}/4 ${level}${s.miss.length ? '，缺 ' + s.miss.join('、') : ''}`)\n}", run: "node highlight-score.mjs", output: "候选 2：4/4 能当主亮点\n候选 3：3/4 补齐后可用，缺 方案对比\n候选 1：0/4 只是功能描述，缺 问题量化、根因、方案对比、结果数据\n候选 4：0/4 只是功能描述，缺 问题量化、根因、方案对比、结果数据" },
    quiz: [
      { code: "下面哪条最接近合格的\"难点\"（四件套最全）？", opts: ["使用 React + TypeScript 开发前端","接入 Redis 缓存，性能大幅提升","纯向量检索对专有名词不敏感，加关键词召回做混合检索，命中率从 X% 到 Y%"], ans: 2, explain: "有问题、根因、方案和数据，只差方案对比（第 3 题），讲的时候要补上；前两个只是技术描述，连问题都没有。" },
      { code: "面试官追问\"React 18 自动批处理不是已经合并 setState 了吗\"，正确的回应是？", opts: ["自动批处理只合并同一轮里的更新，token 分散在多个网络回调里到达，仍会多次渲染","自动批处理在 React 18 里默认关闭","自动批处理只对类组件生效"], ans: 0, explain: "更新频率由网络决定，rAF 把它封顶到屏幕刷新率。" },
      { code: "示例代码里候选 3 只得了 3/4 分，缺的是哪一项？", opts: ["问题量化","根因","方案对比","结果数据"], ans: 2, explain: "它没有说考虑过哪些方案、为什么选混合检索。" },
    ],
    recall: [
      ["合格难点的四件套？","问题量化、根因定位、方案对比与取舍、前后对比数据（写清测量条件）。"],
      ["怎么挑简历上的难点？","能追问 3 层、和 JD 相关、有区分度、亲手做过有数据；每个难点提前准备 3 层追问。"],
    ],
    task: "① 从主线项目里写出 5 条候选难点，替换示例代码的 <code>candidates</code>，跑出得分。② 选得分最高的 2 条，按模板补齐四件套。③ 每条写出 3 层追问和你的回答。交付：<code>resume/highlights.md</code>，包含 2 个难点的完整表述 + 6 个追问问答。",
    ai: "下面是我简历上的两个技术难点（粘贴）。请你扮演大厂二面面试官，针对每个难点连续追问 3 层，问题要越来越深（从现象到原理到替代方案），一次只问一个，等我回答后再继续。全部问完后，指出我哪一层答得最虚，但不要给标准答案。",
  },

  277: {
    goal: "把简历上每条成果改成\"动作 + 方法 + 可验证数据\"，并说得清每个数字怎么测、基线是多少",
    why: "数据是简历里最有说服力的部分，也是面试官最爱追问的部分；编出来的数字一问\"怎么测的\"就露馅",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>LCP</td><td>最大内容绘制：首屏最大的图片或文字块画出来的时间</td></tr><tr><td>INP</td><td>见第 276 天：交互后多久有反应</td></tr><tr><td>CLS</td><td>累计布局偏移：页面元素加载时乱跳的程度，越小越稳</td></tr><tr><td>QPS</td><td>每秒处理的请求数，衡量后端吞吐量</td></tr><tr><td>P99 / P75</td><td>把耗时从小到大排，第 99% / 75% 位置的值，代表"最慢那批用户"</td></tr><tr><td>k6 / JMeter</td><td>压测工具：模拟大量并发请求，统计 QPS、延迟分布和错误率</td></tr><tr><td>web-vitals</td><td>Google 的小库，在真实用户浏览器里采集 LCP、INP、CLS 并上报</td></tr></table>
<p><b>结论</b>：成果数据化不是"加个百分比"，而是让每条成果都<b>可验证</b>：测的是什么、怎么测的、前后对比、测量条件。手上没有数据，就先去测，<b>不要编</b>。面试官最常问三句："基线是多少？""怎么测的？""你怎么确定是你的改动带来的？"</p>
<p><b>公式</b>：动词 + 做了什么（技术手段）+ 指标从 A 到 B（测量条件）。</p>
<table>
<tr><th>成果类型</th><th>用什么指标</th><th>怎么测</th><th>主线项目哪里有</th></tr>
<tr><td>前端性能</td><td>LCP、INP、CLS、首字延迟</td><td>Lighthouse 跑 5 次取中位数；web-vitals 埋点看 P75</td><td>第 41 周 M41</td></tr>
<tr><td>后端性能</td><td>QPS、P99、错误率</td><td>k6 / JMeter 压测，固定机器和数据量</td><td>第 38 周压测报告</td></tr>
<tr><td>AI 效果</td><td>检索命中率、回答准确率、引用正确率</td><td>固定评估集 N 题，人工或模型打分</td><td>RAG 评估集</td></tr>
<tr><td>成本</td><td>每次问答 Token 成本、缓存命中率</td><td>模型网关按请求统计</td><td>模型网关</td></tr>
<tr><td>效率</td><td>接入项目数、使用人数、节省人天</td><td>统计仓库引用、问卷</td><td>工作经历里的组件库、工具</td></tr>
<tr><td>质量</td><td>JS 错误率、告警到定位时长</td><td>监控平台</td><td>第 42 周 M42</td></tr>
</table>
<p><b>改写前后</b>（X / Y / Z 是占位符，投递前全部换成你的真实测量结果）：</p>
<table>
<tr><th>改写前</th><th>改写后</th></tr>
<tr><td>优化了页面性能</td><td>路由级代码分割 + Markdown 渲染库按需加载，首屏 LCP 从 X 秒降到 Y 秒（Lighthouse 移动端，5 次中位数）</td></tr>
<tr><td>搭建组件库，提升开发效率</td><td>搭建业务组件库并接入 N 个项目，新页面开发从 X 人天降到 Y 人天</td></tr>
<tr><td>问答准确率显著提高</td><td>混合检索 + 重排，200 题评估集命中率从 X% 到 Y%</td></tr>
<tr><td>做了高并发优化</td><td>配额扣减改 Redis Lua + 异步落库，压测 P99 从 X 毫秒降到 Y 毫秒，QPS 从 A 到 B</td></tr>
</table>
<p><b>数据的三个坑</b>：</p>
<ul>
<li><b>只有比例没有基数</b>："提升 300%"可能是从 1 到 4。要同时给出前后的绝对值。</li>
<li><b>测量条件缺失</b>：实验室数据（Lighthouse）和真实用户数据（P75）差别很大，要写清是哪一种、在什么设备和数据量下。</li>
<li><b>归因不清</b>：同时做了三件事，P99 降了一半，面试官会问各自贡献多少。做优化时一次只改一个变量，分别记录。</li>
</ul>
<p><b>没有公司数据怎么办</b>：个人项目的数据可以自己造环境测出来，压测、Lighthouse、评估集都可以。工作经历里拿不到精确数字时可以写量级（"日活十万级"），但要讲得出数据来源。</p>
<p>示例代码扫描简历成果：没有数字的按动词提示该补哪类指标，X / Y / Z 占位符单独标出来提醒替换。代码里第 2 行的数字只是演示格式。</p>
<p><b>前端类比</b>：像性能优化 PR 必须附上优化前后的 Performance 截图。没有对比图，评审不会相信"变快了"。</p>
<p><b>面试这样答：</b>被问"你说 P99 从 X 降到 Y，怎么测的？"："用 k6 在同一台 2 核 4G 的机器上压测，数据量固定为 N 万条文档，并发从 50 逐步加到 500，每档跑 5 分钟，取稳定后的 P99。优化前后只改了配额扣减这一处，其他配置不变，所以这个差值可以归因到这次改动。原始报告和脚本都在仓库 docs 目录里。"</p>`,
    code: { file: "metrics-lint.mjs", verified: true, src: "// 成果数据化检查：找出简历里\"没有数字\"的成果描述，并按动词提示该补哪类指标\n// 同时把 X% / Y 毫秒这类占位符挑出来，提醒投递前换成真实数据\n// 注意：第 2 行的 3.2 秒 / 1.1 秒只是演示格式的示例数字，不是你的数据\nconst lines = [\n  '负责 AI 知识库前端开发，优化了页面性能',\n  '首屏 LCP 从 3.2 秒降到 1.1 秒（Lighthouse 移动端，5 次中位数）',\n  '搭建组件库，提升团队开发效率',\n  '流式渲染改为 rAF 合并更新，长会话 INP 从 X 毫秒降到 Y 毫秒',\n  '设计混合检索方案，问答准确率显著提高',\n  '接入前端监控，线上 JS 错误率下降 Z%',\n]\n\n// 动词 → 应该补的指标类型（性能看耗时，效率看人天，质量看错误率，效果看准确率 / 转化率）\nconst HINTS = [\n  [/优化|性能|加载|渲染/, '耗时类：LCP / INP / P99，写清测量条件'],\n  [/效率|组件库|工具|脚手架/, '效率类：接入项目数、使用人数、节省人天'],\n  [/准确|检索|推荐|命中/, '效果类：准确率 / 命中率，写清评估集规模'],\n  [/监控|错误|稳定|故障/, '质量类：错误率、告警到定位时长'],\n]\nconst PLACEHOLDER = /[XYZ]\\s*(%|毫秒|秒|倍|人天)/\nconst HAS_NUMBER = /\\d/\n\nlines.forEach((line, i) => {\n  const no = i + 1\n  if (PLACEHOLDER.test(line)) return console.log(`${no}. 占位符未替换 → 换成你压测 / 埋点得到的真实数字`)\n  if (HAS_NUMBER.test(line)) return console.log(`${no}. 有数据 ✓`)\n  const hint = HINTS.find(([re]) => re.test(line))\n  console.log(`${no}. 没有数字 → 补${hint ? hint[1] : '规模或结果：多少用户 / 多少数据 / 前后对比'}`)\n})\n\n// 汇总：有真实数字的成果占比，大厂简历建议 70% 以上\nconst real = lines.filter(l => HAS_NUMBER.test(l) && !PLACEHOLDER.test(l)).length\nconsole.log(`真实数据覆盖：${real}/${lines.length}`)", run: "node metrics-lint.mjs", output: "1. 没有数字 → 补耗时类：LCP / INP / P99，写清测量条件\n2. 有数据 ✓\n3. 没有数字 → 补效率类：接入项目数、使用人数、节省人天\n4. 占位符未替换 → 换成你压测 / 埋点得到的真实数字\n5. 没有数字 → 补效果类：准确率 / 命中率，写清评估集规模\n6. 占位符未替换 → 换成你压测 / 埋点得到的真实数字\n真实数据覆盖：1/6" },
    quiz: [
      { code: "\"转化率提升 300%\"最大的问题是？", opts: ["数字太大","没有基数，可能只是从 1% 到 4%","应该用小数表示"], ans: 1, explain: "要同时给出前后的绝对值。" },
      { code: "面试官问\"P99 降了一半，你同时做了三项优化，各自贡献多少？\"，说明你在做优化时应该？", opts: ["一次只改一个变量，分别记录数据","三项一起上，效率高","只报总结果就行"], ans: 0, explain: "控制变量才能归因。" },
      { code: "示例代码对\"流式渲染改为 rAF 合并更新，长会话 INP 从 X 毫秒降到 Y 毫秒\"输出了什么？", opts: ["有数据 ✓","没有数字","占位符未替换"], ans: 2, explain: "占位符要换成真实测量结果再投递。" },
      { code: "Lighthouse 跑出的 LCP 和 web-vitals 埋点的 P75 LCP，区别是？", opts: ["完全一样","前者是实验室数据，后者是真实用户数据","前者更准确"], ans: 1, explain: "写进简历时要注明是哪种数据。" },
    ],
    recall: [
      ["成果数据化的公式？","动词 + 技术手段 + 指标从 A 到 B（写清测量条件）；数据要能回答\"基线、怎么测、怎么归因\"。"],
      ["数据的三个坑？","只有比例没有基数、测量条件缺失、多项改动归因不清。"],
    ],
    task: "① 把你简历里所有成果描述贴进示例代码的 <code>lines</code>，跑一遍。② 每条\"没有数字\"的，按提示写出要补的指标和测量方法。③ 每条\"占位符未替换\"的，写出你打算用什么工具、在什么条件下测（例如\"k6，2 核 4G，500 并发\"）。交付：<code>resume/metrics.md</code>，一张表：成果 / 指标 / 测量方法 / 当前数据或待测。",
    ai: "下面是我简历上的 6 条成果描述（粘贴）。请你扮演一位很较真的面试官，挑出最可疑的 3 个数据，针对每个问我\"基线是多少、怎么测的、怎么归因\"，一次只问一个问题，等我回答后再判断我的回答能不能让你信服。不要帮我编数据。",
  },

  278: {
    goal: "把主线项目仓库整理成面试官 30 秒能看懂的作品集：README、在线 Demo、架构图、规范的提交记录，且没有任何密钥泄露",
    why: "大厂面试官会点开简历上的 GitHub 链接；仓库是你真的写过代码的直接证据，一个乱的仓库比没有更减分",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>BFF</td><td>专给前端用的一层接口聚合，Next.js 的接口路由就能做</td></tr><tr><td>pgvector</td><td>PostgreSQL 的向量扩展，在普通数据库里存向量、做相似度检索</td></tr><tr><td>MQ</td><td>见第 254 天：消息队列</td></tr><tr><td>git filter-repo</td><td>改写 Git 历史的工具，能把某个文件从所有历史提交里抹掉</td></tr><tr><td>强推</td><td>git push --force：用本地改写后的历史覆盖远端，别人要重新拉</td></tr><tr><td>CI 徽章</td><td>README 上显示"构建通过 / 失败"的小图标，由 CI 自动更新</td></tr></table>
<p><b>结论</b>：面试官打开仓库只看 30 秒到 2 分钟，看的是 <b>README 首屏、在线 Demo、目录结构、最近的提交</b>。作品集的目标是让他在这段时间里确认三件事：项目真能跑、架构清楚、代码像工程师写的。</p>
<p><b>README 结构</b>（从上到下，越重要越靠前）：</p>
<table>
<tr><th>位置</th><th>内容</th><th>为什么</th></tr>
<tr><td>首屏</td><td>项目名 + 一句话介绍 + 在线 Demo 链接 + 测试账号 + 一张动图</td><td>不往下滚也知道这是什么</td></tr>
<tr><td>功能</td><td>5～8 条核心功能，每条一行</td><td>快速判断复杂度</td></tr>
<tr><td>架构</td><td>一张架构图：Next.js BFF → Spring Boot → MySQL / Redis / pgvector / MQ → 模型网关</td><td>和简历、面试讲法对上</td></tr>
<tr><td>快速开始</td><td>一条命令：<code>docker compose up -d</code></td><td>工程化是否合格</td></tr>
<tr><td>技术难点</td><td>3 条，每条链接到 docs 里的详细文章</td><td>面试会照着问，提前把答案放好</td></tr>
<tr><td>性能与评估</td><td>压测报告、Web Vitals 对比、评估集命中率</td><td>有数据才可信</td></tr>
<tr><td>其他</td><td>Roadmap、License</td><td>开源仓库的基本规范</td></tr>
</table>
<p><b>GitHub 主页</b>：</p>
<ul>
<li>个人简介写定位："Full-stack Engineer · React / Java / AI Apps"，和简历求职意向一致。</li>
<li>置顶（Pinned）6 个仓库，主线项目放第一。学习仓库、Fork 的仓库不要置顶。</li>
<li>可以加一个 profile README，三四行介绍自己 + 主线项目链接。</li>
<li>提交信息规范（<code>feat:</code> <code>fix:</code> <code>refactor:</code>），有分支和 PR 记录更好。不用刻意刷绿格子。</li>
</ul>
<p><b>仓库卫生清单</b>：</p>
<ul>
<li><code>.env</code> 在 <code>.gitignore</code> 里，<code>.env.example</code> 只放占位值。</li>
<li>没有 <code>node_modules</code>、<code>target</code>、<code>.DS_Store</code> 之类的生成文件。</li>
<li>有 CI（lint + test）并在 README 放状态徽章。</li>
<li>有 LICENSE 文件。</li>
</ul>
<p><b>密钥泄露怎么处理</b>：一旦把 API Key push 上去，按顺序做：① 立刻到厂商后台作废这个 Key；② 生成新 Key，只放环境变量；③ 用 <code>git filter-repo</code> 清理历史，再强推；④ 检查账单有没有异常调用。<b>只删文件不够</b>，历史提交里还在，公开仓库被扫到通常只需要几分钟。</p>
<p><b>在线 Demo 的安全</b>：公开 Demo 会被人刷你的模型额度。要加测试账号、按 IP 限流、每日 Token 上限，超了直接返回友好提示。</p>
<p><b>作品集的其他形式</b>：2～3 篇技术文章（把难点展开写）、一个 3 分钟演示视频、一份系统设计文档（明天的项目日就做它）。</p>
<p>示例代码给 README 做体检：检查 7 个必备区块，扫描常见密钥格式，发现后只提示有几处疑似密钥和怎么处理，<b>不打印密钥本身</b>。原因：终端输出和 CI 日志都会被保存、截图、分享，把密钥打印出来等于再泄露一次。</p>
<p><b>面试这样答：</b>被问"介绍一下你 GitHub 上的这个项目"："这是我的 AI 知识库问答平台，README 首屏有在线 Demo 和测试账号。架构是 Next.js 做 BFF，Spring Boot 做业务服务，MySQL 存业务数据，pgvector 存向量，Redis 做缓存和配额，MQ 做文档异步入库。一条 docker compose 命令就能本地跑起来。技术难点和压测报告都写在 docs 目录，您可以直接看混合检索那篇，里面有评估集的前后对比。"</p>`,
    code: { file: "readme-check.mjs", verified: true, src: "// 作品集 README 体检：面试官打开仓库 30 秒内要看到什么？顺便扫一遍有没有泄露密钥\n// 演示用的假密钥在运行时拼出来，源码里不出现完整的密钥格式\nconst readme = `# AI 知识库问答平台\n在线 Demo：https://demo.example.com （测试账号见下方）\n![对话页截图](docs/chat.png)\n## 架构\n![架构图](docs/arch.png)\n## 快速开始\ndocker compose up -d\n## 技术难点\n1. 流式输出分包解析 2. 混合检索 + 重排 3. 多租户 Token 配额\n## 配置\nLLM_API_KEY=${'sk-' + 'demo'.repeat(5)}\n`\n\n// 必备区块：[名称, 检查规则, 为什么需要]\nconst SECTIONS = [\n  ['在线 Demo', /demo|在线体验/i, '面试官不会本地跑你的项目'],\n  ['截图 / 动图', /!\\[.*\\]\\(.*\\.(png|gif|jpg)\\)/, '没有 Demo 时，截图是第一印象'],\n  ['架构图', /架构/, '一张图说明前端、BFF、Java 服务、数据库的关系'],\n  ['快速开始', /快速开始|quick start/i, '一条命令能跑起来，说明工程化合格'],\n  ['技术难点', /难点|亮点/, '和简历上的亮点对应，面试会照着问'],\n  ['性能 / 评估数据', /压测|评估|QPS|P99|LCP|命中率/i, '有数据才可信'],\n  ['License', /license|许可/i, '开源仓库的基本规范'],\n]\n// 常见密钥格式：OpenAI 风格 sk-、AWS AK、私钥头、明文 password\nconst SECRETS = [/sk-[A-Za-z0-9]{16,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /password\\s*[:=]\\s*\\S+/i]\n\nlet ok = 0\nfor (const [name, re, why] of SECTIONS) {\n  const has = re.test(readme)\n  if (has) ok++\n  console.log(`${has ? '✓' : '✗'} ${name}${has ? '' : '：' + why}`)\n}\nconsole.log(`完整度 ${ok}/${SECTIONS.length}`)\n\nconst leaks = SECRETS.filter(re => re.test(readme))\nif (leaks.length) {\n  // 只提示数量和处理办法，不打印密钥本身，避免在终端 / CI 日志里二次泄露\n  console.log(`⚠ 发现 ${leaks.length} 处疑似密钥：立刻作废重发，并用 git filter-repo 清理历史`)\n  console.log('README 里改成占位：LLM_API_KEY=<在 .env 里配置>')\n}", run: "node readme-check.mjs", output: "✓ 在线 Demo\n✓ 截图 / 动图\n✓ 架构图\n✓ 快速开始\n✓ 技术难点\n✗ 性能 / 评估数据：有数据才可信\n✗ License：开源仓库的基本规范\n完整度 5/7\n⚠ 发现 1 处疑似密钥：立刻作废重发，并用 git filter-repo 清理历史\nREADME 里改成占位：LLM_API_KEY=<在 .env 里配置>" },
    quiz: [
      { code: "你不小心把 API Key push 到了公开仓库，第一步应该？", opts: ["删掉文件再提交一次","立刻到厂商后台作废这个 Key","把仓库设成私有就行","等有异常调用再说"], ans: 1, explain: "先止损。删文件不会清掉历史，设私有前可能已经被扫到。" },
      { code: "README 首屏最应该放什么？", opts: ["完整的目录结构","一句话介绍 + 在线 Demo + 测试账号 + 动图","开发日志"], ans: 1, explain: "面试官不往下滚也要知道这是什么、能不能用。" },
      { code: "公开的在线 Demo 最大的风险是？", opts: ["被人刷模型额度","页面太好看","GitHub 不允许"], ans: 0, explain: "要加测试账号、限流和每日 Token 上限。" },
      { code: "示例代码发现疑似密钥时，为什么不把密钥打印出来？", opts: ["打印太长","避免在终端日志、CI 日志里二次泄露","无法打印"], ans: 1, explain: "终端日志、CI 日志都会被保存和分享，只提示数量和处理办法更安全。" },
    ],
    recall: [
      ["面试官 30 秒看仓库看什么？","README 首屏（介绍、Demo、截图）、架构图、能否一条命令跑起来、提交记录是否规范。"],
      ["密钥泄露后的处理顺序？","先作废旧 Key，再生成新 Key 放环境变量，用 git filter-repo 清理历史并强推，最后查账单。"],
    ],
    task: "① 把主线项目的 README 贴进示例代码的 <code>readme</code>，跑一遍，补齐缺失的区块。② 检查 <code>.gitignore</code>、<code>.env.example</code>，确认没有真实密钥。③ GitHub 主页置顶主线项目，简介改成和简历一致的定位。交付：更新后的 README 首屏截图 + 体检结果 7/7。",
    ai: "这是我主线项目的 GitHub 仓库 README（粘贴）。请你扮演一位只有 1 分钟时间的大厂面试官：告诉我看完首屏你对这个项目的第一印象、你会点开哪个链接、哪里让你想关掉页面。然后问我 2 个你看完 README 后最想问的问题，一次一个。不要替我改 README。",
  },

  279: {
    goal: "项目日 M40：把 AI 知识库平台写成一份完整的系统设计文档，每个关键决策都有备选方案和取舍，并画出部署图",
    why: "系统设计面试时，可以直接拿自己项目的设计过程当答题框架；这份文档也是作品集里最能体现高级工程师能力的材料",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>float32</td><td>32 位浮点数，每个占 4 字节；1024 维向量就是 4 KB</td></tr><tr><td>Milvus</td><td>开源的专用向量数据库，适合亿级向量检索</td></tr><tr><td>死信队列</td><td>重试多次仍失败的消息被转进的"问题件"队列，等人工处理</td></tr><tr><td>幂等</td><td>同一操作执行多次和执行一次结果一样，像重复点提交只下一单</td></tr><tr><td>ECS</td><td>阿里云的云服务器（一台虚拟机）</td></tr><tr><td>Embedding</td><td>见第 257 天：把文字变成向量</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，完成 M40：<b>系统设计文档</b>。验收标准三条：需求、容量估算、架构、数据模型、核心流程齐全；每个关键决策写清备选方案和取舍；画出部署图。文档放在仓库 <code>docs/design.md</code>，README 里加链接。</p>
<p><b>第 1 步：需求（20 分钟）</b>。功能需求只写核心 5 条：文档入库、问答（带引用）、多会话、多租户与配额、管理后台。非功能需求写成数字：首字延迟目标、可用性、数据隔离要求、单租户文档上限。坑：把所有做过的功能都列上，主次不分。</p>
<p><b>第 2 步：容量估算（25 分钟）</b>。用第 38 周的压测数据，不要凭空写。要算：日活和峰值对话 QPS；向量存储 = 切片数 × 维度 × 4 字节（例如 100 万片 × 1024 维约 4 GB，加索引更多）；每日 Token 成本 = 对话数 × 平均 Token × 单价。坑：容量估算里留着 X / Y 占位符，示例代码会把它查出来。</p>
<p><b>第 3 步：架构图（30 分钟）</b>。一张总图，标出同步链路和异步链路：</p>
<pre>浏览器 → Nginx(HTTPS) → Next.js BFF(SSR、鉴权透传)
       → Spring Boot：对话服务 / 知识库服务 / 配额服务
           → 模型网关 → 大模型厂商（多家，失败切换）
           → MySQL（业务）  Redis（缓存、配额、限流）
           → pgvector（向量）  对象存储（原始文件）
文档入库：上传 → MQ → 解析切片 → Embedding → 写向量库 → 更新状态</pre>
<p><b>第 4 步：数据模型（25 分钟）</b>。核心表：tenant、user、knowledge_base、document、chunk、conversation、message、tenant_quota。每张表写主键、关键索引（tenant_id 放联合索引最左边）、状态字段的状态机（document：上传中 → 解析中 → 已入库 / 失败）。</p>
<p><b>第 5 步：核心流程（30 分钟）</b>。写两条时序：① 问答：鉴权 → 配额预扣 → 检索（带租户和权限过滤）→ 重排 → 拼 Prompt → 流式输出 → 结算 → 落库；② 入库：上传 → 发 MQ → 消费者幂等处理（按 document_id + 版本号）→ 失败重试 3 次进死信队列。每条流程都要写<b>失败时怎么办</b>。</p>
<p><b>第 6 步：关键决策 ADR（40 分钟）</b>。至少 5 个，每个用固定格式：</p>
<pre>### ADR-1 向量库选型
背景：切片量预计千万级以内，团队只有一个人运维
决策：pgvector
备选：Milvus、Elasticsearch 向量检索
取舍：和业务库同一个 PostgreSQL，少一个组件；代价是亿级后性能不如 Milvus
后果：超过阈值时按租户迁出到 Milvus，检索接口已抽象</pre>
<p>建议的 5 个决策：pgvector vs Milvus；SSE vs WebSocket；配额用 Redis Lua vs 数据库条件更新；文档入库异步 MQ vs 同步处理；保留 Next.js 做 BFF vs 前端直连 Java。</p>
<p><b>第 7 步：部署图（15 分钟）</b>。画出 ECS 上的容器、端口、内存限制（1.8G 内存要给每个容器设上限）、Nginx 证书、数据卷备份。坑：只画逻辑架构不画部署，面试官问"Redis 挂了怎么办"答不上。</p>
<p><b>第 8 步：自检（15 分钟）</b>。把文档的章节和 ADR 贴进示例代码跑一遍，章节全部 ✓、每个 ADR 都有"备选"和"取舍"才算完成。</p>`,
    code: { file: "design-doc-lint.mjs", verified: true, src: "// M40 系统设计文档自检：章节齐不齐？每个关键决策有没有写备选方案和取舍？\nconst doc = `\n# AI 知识库问答平台 系统设计\n## 1. 需求\n## 2. 容量估算\n日活 X，峰值对话 QPS 约 Y\n## 3. 架构\n## 4. 数据模型\n## 5. 核心流程\n## 6. 关键决策\n### ADR-1 向量库选型\n决策：pgvector。备选：Milvus。取舍：数据量千万级以内，和业务库同一个 PostgreSQL，运维成本低。\n### ADR-2 流式协议\n决策：SSE。取舍：单向推送足够。\n### ADR-3 配额扣减\n决策：Redis Lua 预扣 + 结算落库。\n## 7. 部署\n`\n// 验收标准要求的章节\nconst REQUIRED = ['需求', '容量估算', '架构', '数据模型', '核心流程', '关键决策', '部署']\nconst titles = [...doc.matchAll(/^## \\d+\\. (.+)$/gm)].map(m => m[1].trim())\nfor (const r of REQUIRED) console.log(`${titles.includes(r) ? '✓' : '✗'} ${r}`)\n\n// 容量估算里出现 X / Y 占位，说明还没换成压测数据\nif (/估算[\\s\\S]*?[XYZ](，|\\s|$)/.test(doc)) console.log('⚠ 容量估算还是占位符，用第 38 周压测数据替换')\n\n// 把\"### ADR\"切成块，每块必须同时有\"备选\"和\"取舍\"\nconst adrs = doc.split(/^### /m).slice(1).filter(b => b.startsWith('ADR'))\nfor (const block of adrs) {\n  const name = block.split('\\n')[0]\n  const miss = ['备选', '取舍'].filter(k => !block.includes(k))\n  console.log(`${miss.length ? '✗' : '✓'} ${name}${miss.length ? '：缺' + miss.join('、') : ''}`)\n}", run: "node design-doc-lint.mjs", output: "✓ 需求\n✓ 容量估算\n✓ 架构\n✓ 数据模型\n✓ 核心流程\n✓ 关键决策\n✓ 部署\n⚠ 容量估算还是占位符，用第 38 周压测数据替换\n✓ ADR-1 向量库选型\n✗ ADR-2 流式协议：缺备选\n✗ ADR-3 配额扣减：缺备选、取舍" },
    quiz: [
      { code: "ADR（架构决策记录）里最不能少的是？", opts: ["作者签名","备选方案和取舍理由","代码片段"], ans: 1, explain: "只写决策不写备选和取舍，面试官会认为你没有比较过。" },
      { code: "100 万个切片、每个 1024 维 float32 向量，原始向量大约占多少空间？", opts: ["约 4 MB","约 4 GB","约 400 GB"], ans: 1, explain: "100 万 × 1024 × 4 字节 ≈ 4 GB，索引另算。" },
      { code: "只画了逻辑架构图、没画部署图，面试中最容易答不上哪类问题？", opts: ["某个组件挂了怎么办、内存怎么分配","用了什么前端框架","数据库表名是什么"], ans: 0, explain: "部署图回答的是物理上怎么跑、单点在哪。" },
    ],
    recall: [
      ["系统设计文档包含哪些部分？","需求（功能 + 非功能数字）、容量估算、架构图、数据模型、核心流程（含失败处理）、关键决策 ADR、部署图。"],
      ["ADR 的固定格式？","背景、决策、备选、取舍、后果；每个关键选型都要写，面试时可以直接讲。"],
    ],
    task: "① 按第 1～8 步写出 <code>docs/design.md</code>，至少 5 个 ADR。② 画架构图和部署图（draw.io 或 Excalidraw，导出 PNG 放进 docs）。③ 用示例代码自检，全部 ✓。④ README 加\"系统设计文档\"链接。⑤ 到\"项目\"页填写仓库链接，勾选 M40 的验收标准。",
    ai: "这是我 AI 知识库平台的系统设计文档（粘贴）。请你扮演大厂系统设计面试官，按\"需求是否清晰、估算是否有依据、ADR 取舍是否站得住、单点和失败处理是否考虑\"四个方面逐项提问，每次只问一个问题，等我回答后再问下一个。最后指出文档里最薄弱的两处，但不要替我改写。",
  },

  280: {
    goal: "闭卷复盘第 40 周：能脱稿讲出主线项目的 2 分钟版和一个难点的 5 分钟版，简历 v3 完成并经过关键词和数据检查",
    why: "简历和项目讲法要\"讲出来\"才算准备好；复盘日用模拟面试检验能不能扛住连续追问",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>不要先翻笔记</b>：</p>
<ol>
<li><b>15 分钟</b>：白纸闭卷写出简历的六个模块和主线项目的 STAR 提纲，再写出两个难点的四件套。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 274～279 天，找出白纸上漏掉的和说不清的。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>项目深挖</b> 类型做一轮模拟面试。先讲 2 分钟版本，让面试官挑一个难点追问到底。时间够的话再做一轮 <b>行为面</b>，练"为什么从前端转全栈"。</li>
<li><b>10 分钟</b>：把答不顺的追问记进错题本，更新简历 v3。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>主题</th><th>核心要点</th><th>产出物</th><th>来自</th></tr>
<tr><td>简历结构与关键词</td><td>两关筛选；六个模块；用 JD 原词写进项目描述</td><td>resume/v3.md 前半部分</td><td>第 274 天</td></tr>
<tr><td>STAR 讲项目</td><td>1:1:5:2，主语用"我"，留钩子；2 分钟和 5 分钟两个版本</td><td>star-2min.md + 录音</td><td>第 275 天</td></tr>
<tr><td>难点与亮点</td><td>四件套；追问 3 层；按 JD 方向挑难点</td><td>highlights.md</td><td>第 276 天</td></tr>
<tr><td>成果数据化</td><td>动作 + 方法 + A 到 B；基数、测量条件、归因</td><td>metrics.md</td><td>第 277 天</td></tr>
<tr><td>作品集与 GitHub</td><td>README 首屏、仓库卫生、密钥泄露处理、Demo 防刷</td><td>README 7/7</td><td>第 278 天</td></tr>
<tr><td>M40 设计文档</td><td>七个章节；ADR 写备选和取舍；部署图</td><td>docs/design.md</td><td>第 279 天</td></tr>
</table>
<p><b>串讲练习</b>：用 3 分钟把这几件事串起来讲一遍：简历上的主线项目第一行 → 2 分钟 STAR → 面试官追问的难点 → 难点里的数据怎么测的 → 仓库里哪份文档能证明。能讲顺，说明简历、讲法、证据三者是对得上的。</p>
<p><b>提醒</b>：本周所有材料里的 X / Y / Z 占位符，要在投递前逐个换成真实数据。还没测的，列进下周的待办。</p>`,
    quiz: [
      { code: "简历第一关筛选主要看什么？", opts: ["排版是否美观","JD 硬技能关键词是否匹配","照片","期望薪资"], ans: 1, explain: "HR 和系统先按关键词筛，面试官再扫读。" },
      { code: "STAR 的时间比例大约是？", opts: ["S:T:A:R = 1:1:5:2","4:4:1:1","1:1:1:1","0:0:5:5"], ans: 0, explain: "行动段过半，结果要有数据。" },
      { code: "下面哪一项不属于合格难点的四件套？", opts: ["问题量化","根因","方案对比","用了多少种技术"], ans: 3, explain: "四件套是问题量化、根因、方案对比、结果数据。" },
      { code: "\"QPS 提升 5 倍\"最需要补充什么？", opts: ["换成百分比","前后绝对值和测量条件","加粗显示"], ans: 1, explain: "基数和测量条件让数据可验证。" },
      { code: "误把 API Key 提交到公开仓库，正确顺序是？", opts: ["删文件 → 提交","设私有 → 等待","作废旧 Key → 新 Key 放环境变量 → filter-repo 清历史 → 查账单","改个名字继续用"], ans: 2, explain: "先止损，再清理，最后核查。" },
      { code: "ADR 里\"后果\"一栏写什么？", opts: ["这个决策以后会带来什么情况、到时怎么应对","作者姓名","代码行数"], ans: 0, explain: "例如第 279 天示例：超过阈值时按租户迁出到 Milvus，检索接口已抽象。代价本身写在\"取舍\"一栏。" },
    ],
    recall: [
      ["用一句话说出你的简历定位","（写出你自己的版本）例：7 年前端出身的全栈工程师，独立完成 AI 知识库平台从页面到 Java 后端到模型调用的全链路。"],
      ["本周最容易答虚的 3 个点？","数据怎么测和怎么归因、难点第 3 层追问、个人贡献和团队贡献的边界。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week40-review.md</code> 写周复盘：① 简历 v3 全文（数据可以暂用占位，但要标注测量计划）② 2 分钟项目介绍录音时长和自评 ③ 模拟面试中被问住的追问及原因 ④ 所有待替换占位符的清单和测量计划 ⑤ 下周目标。push 到 GitHub。",
    ai: "你是大厂高级全栈岗的二面面试官，面试一位 7 年前端转全栈的候选人。请先让我用 2 分钟介绍我的 AI 知识库问答平台，然后挑一个你最感兴趣的难点连续追问 4 层（现象 → 根因 → 为什么不用别的方案 → 数据怎么测的），最后问一个\"为什么转全栈\"的问题。每次只问一个问题，不要给答案。结束后按\"结构清晰、个人贡献、技术深度、数据可信度\"四项打分，并指出最需要补的 3 个点。",
  },

  281: {
    goal: "讲清 Fiber 为什么能中断：链表结构、双缓存、render / commit 两阶段，以及 Scheduler 的小顶堆、5ms 时间切片和 Lane 优先级插队",
    why: "\"说说 React Fiber\"是高级前端面试的必考题；能讲到 Scheduler 和 Lane 源码层，才能和\"背过八股\"的候选人拉开差距",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>宏任务 / 微任务</td><td>宏任务每轮跑一个，如 setTimeout；微任务紧跟着清空，如 Promise</td></tr><tr><td>小顶堆</td><td>一种二叉树，堆顶永远是最小值：取最小 O(1)，插入 O(log n)</td></tr><tr><td>位掩码</td><td>用二进制的每一位当一个开关，按位与 / 或就能合并和判断</td></tr><tr><td>bailout</td><td>组件输入没变时跳过这次渲染，直接复用上次的结果</td></tr><tr><td>饿死</td><td>低优先级任务总被插队，一直轮不到执行</td></tr></table>
<p><b>结论</b>：React 15 的 Stack Reconciler 用递归遍历组件树，一旦开始就停不下来，大树更新会长时间占住主线程，输入卡顿。React 16 起用 <b>Fiber</b> 把渲染拆成一个个工作单元：每个组件对应一个 Fiber 节点，用 <code>child / sibling / return</code> 三个指针连成链表，遍历由循环完成，<b>随时可以停下、之后接着走</b>。再配合 <b>Scheduler</b> 按优先级和 5ms 时间切片调度，就有了并发渲染。</p>
<p><b>Fiber 节点的关键字段</b>：</p>
<table>
<tr><th>字段</th><th>作用</th></tr>
<tr><td>tag / type / stateNode</td><td>节点类型（函数组件、原生 DOM 等）、组件函数或标签名、对应的真实 DOM 或类实例</td></tr>
<tr><td>child / sibling / return</td><td>第一个子节点、下一个兄弟、父节点。用循环代替递归调用栈</td></tr>
<tr><td>pendingProps / memoizedProps</td><td>新 props / 上次渲染用的 props，相等时可以跳过（bailout）</td></tr>
<tr><td>memoizedState</td><td>函数组件的 Hooks 链表头（明天讲）</td></tr>
<tr><td>flags / subtreeFlags</td><td>副作用标记：插入、更新、删除，commit 阶段照着执行</td></tr>
<tr><td>lanes / childLanes</td><td>本节点和子树上待处理更新的优先级</td></tr>
<tr><td>alternate</td><td>指向另一棵树上的对应节点，实现双缓存</td></tr>
</table>
<p><b>双缓存</b>：屏幕上显示的是 current 树，更新时在内存里构建 workInProgress 树，两棵树的节点用 <code>alternate</code> 互指、尽量复用。commit 完成后把 <code>root.current</code> 指向新树，一次切换，用户不会看到半成品。</p>
<p><b>两个阶段</b>：</p>
<ul>
<li><b>render 阶段（可中断）</b>：<code>workLoopConcurrent</code> 里 <code>while (workInProgress !== null &amp;&amp; !shouldYield()) performUnitOfWork(workInProgress)</code>。<code>beginWork</code> 往下走：调用组件、diff 子节点、打 flags；<code>completeWork</code> 往上回：创建 DOM、冒泡 subtreeFlags。这个阶段只做计算，不碰真实 DOM，所以可以中断甚至丢弃。</li>
<li><b>commit 阶段（同步不可中断）</b>：按 flags 改 DOM，执行 useLayoutEffect，切换 current 树，再调度 useEffect。必须一口气做完，否则用户会看到改了一半的界面。</li>
</ul>
<p><b>Scheduler 怎么调度</b>：</p>
<ul>
<li>任务放在<b>小顶堆</b> taskQueue 里，按 <code>expirationTime = 开始时间 + 优先级超时</code> 排序。超时：Immediate 为 -1（立刻过期），UserBlocking 250ms，Normal 5000ms，Low 10000ms，Idle 永不过期。延时任务先放 timerQueue，到点再移过来。</li>
<li>每个宏任务里最多连续执行 <b>5ms</b>，<code>shouldYield()</code> 返回 true 就让出主线程，浏览器可以处理输入和绘制。任务<b>已过期</b>时不再让出，防止低优先级任务饿死。</li>
<li>任务回调如果返回一个函数，表示"没做完"，Scheduler 把它留在堆顶，下个宏任务接着执行。</li>
<li>用 <b>MessageChannel</b> 派发宏任务：<code>setTimeout(0)</code> 嵌套后有 4ms 最小延迟；<code>requestAnimationFrame</code> 和帧绑定、后台标签页不执行；<code>requestIdleCallback</code> 触发时机不稳定，Safari 长期不支持。</li>
</ul>
<p><b>Lane 优先级与插队</b>：React 用 31 位二进制位表示更新优先级（SyncLane、InputContinuousLane、DefaultLane、TransitionLanes、IdleLane），位运算可以快速合并和判断一批更新。关键点：<b>时间片用完是"暂停后接着做"；被更高优先级插队则是"丢掉半成品重来"</b>。高优先级更新到来时，React 取消当前任务，按新 lane 从根重新构建 workInProgress（源码里的 <code>prepareFreshStack</code>），高优先级 commit 之后，低优先级的更新再从头渲染。<code>startTransition</code> 和 <code>useDeferredValue</code> 就是把更新标成 Transition lane，让它可以被打断。</p>
<p>示例代码用模拟时钟复现了这两种情况：列表渲染每 5ms 让出一次；用户在第 5ms 敲键盘，但那一刻列表正在处理 fiber 3（4～6ms），JS 是单线程的，输入事件要等这个宏任务让出主线程才能处理，所以日志里是 <b>[6ms]</b> 才插队。之后列表的半成品被丢弃，输入框先 commit，列表再从 fiber 1 重新开始。这也说明每个工作单元不能太大：单元越大，输入等待越久。</p>
<p><b>和后端类比</b>：Scheduler 像操作系统的时间片轮转，但它是<b>协作式</b>的，靠任务主动检查 shouldYield 让出，而不是 CPU 强行抢占。所以一个组件自己算了 200ms，React 也切不开，还得靠你拆分计算或放进 Web Worker。</p>
<p><b>面试这样答：</b>"Fiber 解决的是递归渲染不可中断导致的卡顿。它把每个组件变成一个 Fiber 节点，用 child、sibling、return 连成链表，遍历改成循环，可以随时暂停。渲染分两个阶段：render 阶段在内存里构建 workInProgress 树、打副作用标记，可以中断；commit 阶段同步改 DOM，不能中断。调度由 Scheduler 负责：任务按过期时间放进小顶堆，每 5ms 用 MessageChannel 让出一次主线程，过期任务不再让出。优先级用 Lane 位掩码表示，高优先级更新插队时，低优先级的半成品会被丢弃，等高优先级 commit 后再重新渲染。"</p>`,
    code: { file: "scheduler.mjs", verified: true, src: "// 迷你 React Scheduler：按过期时间排序 + 5ms 时间切片 + 可中断的 Fiber 渲染\n// 用模拟时钟代替 performance.now()，保证每次输出一样\nlet now = 0\nconst FRAME = 5                                    // React 默认每片 5ms，到点就让出主线程\nconst TIMEOUT = { Immediate: -1, UserBlocking: 250, Normal: 5000 } // 优先级 → 超时时间\nconst queue = []                                   // 真实源码是小顶堆，这里用排序数组演示\nlet seq = 0, frameStart = 0\n\nfunction scheduleCallback(priority, name, callback) {\n  const task = { id: seq++, name, callback, expirationTime: now + TIMEOUT[priority] }\n  queue.push(task)\n  queue.sort((a, b) => a.expirationTime - b.expirationTime || a.id - b.id) // 过期越早越先执行\n  console.log(`[${now}ms] 调度 ${name}（${priority}，过期于 ${task.expirationTime}ms）`)\n  return task\n}\nconst cancelCallback = task => { task.callback = null } // 源码同款：不从堆里删，只把回调置空\nconst shouldYield = () => now - frameStart >= FRAME\n\nfunction workLoop() {                              // 一个宏任务里尽量多干活，到 5ms 就停\n  frameStart = now\n  while (queue.length) {\n    const task = queue[0]\n    if (!task.callback) { queue.shift(); continue } // 被取消的任务直接丢掉\n    if (task.expirationTime > now && shouldYield()) return true // 没过期且时间片用完：让出\n    const next = task.callback(task.expirationTime <= now)\n    if (typeof next === 'function') task.callback = next        // 返回函数 = 没干完，下次接着干\n    else queue.shift()\n  }\n  return false\n}\n\n// 渲染任务：一个 Fiber 一个工作单元，每个耗时 2ms，单元之间检查 shouldYield\nfunction renderTask(label, count, onDone) {\n  let i = 0                                        // 进度，相当于源码里的 workInProgress 指针\n  const work = () => {\n    while (i < count && !shouldYield()) {\n      console.log(`  [${now}ms] ${label} 处理 fiber ${++i}`)\n      now += 2\n    }\n    if (i < count) return work                     // 时间片用完：保存进度，返回自己\n    console.log(`  [${now}ms] ${label} 完成，commit 到屏幕`)\n    onDone?.()\n  }\n  return work\n}\n\nconst listRender = () => scheduleCallback('Normal', '长列表渲染', renderTask('列表', 6))\nlet listTask = listRender()\n// 用户在第 5ms 敲键盘：高优先级插队，正在进行的低优先级渲染整棵丢弃，输入 commit 后从头重来\nconst events = [{ at: 5, run: () => {\n  cancelCallback(listTask)\n  console.log(`[${now}ms] 高优先级插队，丢弃列表的半成品 Fiber 树`)\n  scheduleCallback('UserBlocking', '输入框更新', renderTask('输入框', 1, () => { listTask = listRender() }))\n} }]\n\nwhile (queue.length) {                             // 宿主循环：模拟 MessageChannel 派发宏任务\n  const more = workLoop()\n  if (more) console.log(`[${now}ms] 时间片用完，让出主线程`)\n  while (events.length && events[0].at <= now) events.shift().run()\n  now += 1                                         // 两个宏任务之间，浏览器处理输入、绘制一帧\n}\nconsole.log(`[${now}ms] 全部完成`)", run: "node scheduler.mjs", output: "[0ms] 调度 长列表渲染（Normal，过期于 5000ms）\n  [0ms] 列表 处理 fiber 1\n  [2ms] 列表 处理 fiber 2\n  [4ms] 列表 处理 fiber 3\n[6ms] 时间片用完，让出主线程\n[6ms] 高优先级插队，丢弃列表的半成品 Fiber 树\n[6ms] 调度 输入框更新（UserBlocking，过期于 256ms）\n  [7ms] 输入框 处理 fiber 1\n  [9ms] 输入框 完成，commit 到屏幕\n[9ms] 调度 长列表渲染（Normal，过期于 5009ms）\n  [9ms] 列表 处理 fiber 1\n  [11ms] 列表 处理 fiber 2\n[13ms] 时间片用完，让出主线程\n  [14ms] 列表 处理 fiber 3\n  [16ms] 列表 处理 fiber 4\n  [18ms] 列表 处理 fiber 5\n[20ms] 时间片用完，让出主线程\n  [21ms] 列表 处理 fiber 6\n  [23ms] 列表 完成，commit 到屏幕\n[24ms] 全部完成" },
    quiz: [
      { code: "Fiber 能\"中断\"渲染，关键是把什么改掉了？", opts: ["把 JSX 换成了模板","把递归调用栈改成了 child / sibling / return 链表 + 循环","把 DOM 操作放进了 Web Worker","把 diff 算法改成了 O(n³)"], ans: 1, explain: "循环遍历链表，暂停时只要记住当前 workInProgress 指针。" },
      { code: "下面哪个阶段不能被中断？", opts: ["beginWork","completeWork","commit 阶段","整个 render 阶段"], ans: 2, explain: "commit 要一次性改完 DOM，否则用户会看到半成品界面。" },
      { code: "示例代码第 5ms 用户输入后，列表渲染是怎么继续的？", opts: ["从 fiber 4 接着渲染","直接跳过不渲染","从 fiber 1 重新开始","和输入框同时渲染"], ans: 2, explain: "高优先级插队时，低优先级的半成品被丢弃，之后从头重建。" },
      { code: "Scheduler 为什么用 MessageChannel 而不是 setTimeout(fn, 0)？", opts: ["setTimeout 嵌套后有约 4ms 的最小延迟","MessageChannel 是微任务","setTimeout 在 Node 里不能用"], ans: 0, explain: "MessageChannel 是宏任务，没有最小延迟，能及时让出又及时回来。" },
    ],
    recall: [
      ["React Fiber 是什么，解决什么问题？","把渲染拆成以 Fiber 节点为单位、用链表连接的工作单元，render 阶段可中断，配合 Scheduler 时间切片和优先级，解决大树更新阻塞主线程。"],
      ["时间片让出和优先级插队有什么区别？","时间片用完是暂停后从断点继续；被高优先级插队时，低优先级的 workInProgress 被丢弃，之后从根重新渲染。"],
      ["Scheduler 的核心机制？","小顶堆按过期时间排序，每 5ms 用 MessageChannel 让出主线程，过期任务不让出，回调返回函数表示未完成。"],
    ],
    task: "① 运行示例代码，把输入事件改到第 12ms 再运行一次，观察列表丢弃时已经处理到第几个 fiber。② 把输入框任务的优先级改成 <code>Immediate</code>，解释为什么它不再检查 shouldYield。③ 用 3 句话写出\"时间片让出\"和\"优先级插队\"的区别。交付：两次运行输出 + 3 句话。",
    ai: "我是 7 年前端，正在复习 React Fiber 和 Scheduler。请你扮演字节跳动前端二面面试官，从\"Fiber 节点结构\"问起，逐步追问到双缓存、render 和 commit 两阶段、Scheduler 小顶堆和时间切片、Lane 插队后低优先级怎么处理。每次只问一个问题，我回答后你指出不准确的地方再追问，不要直接给答案。",
  },

  282: {
    goal: "从源码层讲清 Hooks 存在哪、为什么不能写在条件里、闭包陷阱怎么产生，并能用 4 种方法修复",
    why: "\"Hooks 为什么不能写在 if 里\"\"useEffect 里拿到旧值\"是 React 面试最高频的原理题，也是线上 bug 的常见来源",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>环形链表</td><td>最后一个节点的 next 指回第一个，拿着尾巴就能 O(1) 找到头和追加</td></tr><tr><td>eager state</td><td>setState 时队列为空就提前算出新值，和旧值相同就不渲染</td></tr><tr><td>dispatcher</td><td>一组 Hook 实现的集合，React 按首次渲染 / 更新切换用哪一组</td></tr></table>
<p><b>结论</b>：函数组件每次渲染都是一次普通的函数调用，状态不在函数里，而是存在 <b>Fiber 节点的 memoizedState 上的一条单向链表</b>里。每调用一个 Hook，就沿链表往后取一个节点，<b>完全靠调用顺序对应</b>。所以 Hook 不能写在条件、循环里。每次渲染都会创建新的闭包，闭包捕获的是<b>那一次渲染的 props 和 state 快照</b>，旧闭包被长期持有就会读到旧值，这就是闭包陷阱。</p>
<p><b>源码里的结构</b>：</p>
<ul>
<li>Hook 对象：<code>{ memoizedState, baseState, baseQueue, queue, next }</code>。</li>
<li>首次渲染走 <code>HooksDispatcherOnMount</code>，<code>mountWorkInProgressHook</code> 新建节点挂到链表尾；更新时走 <code>HooksDispatcherOnUpdate</code>，<code>updateWorkInProgressHook</code> 沿 current 树的链表逐个复制。React 通过切换 dispatcher，让同一个 <code>useState</code> 在两种场景下走不同实现。</li>
<li><code>useState</code> 就是 reducer 固定为 <code>basicStateReducer</code> 的 <code>useReducer</code>。</li>
<li><code>setState</code>（源码 <code>dispatchSetState</code>）创建一个 update 放进 <code>queue.pending</code> 环形链表，再 <code>scheduleUpdateOnFiber</code> 调度渲染。队列为空时会提前算出新值（eager state），和旧值 <code>Object.is</code> 相等就直接跳过渲染。</li>
</ul>
<table>
<tr><th>Hook</th><th>memoizedState 里存什么</th></tr>
<tr><td>useState / useReducer</td><td>当前 state</td></tr>
<tr><td>useEffect / useLayoutEffect</td><td>effect 对象 <code>{ tag, create, deps, next }</code>，同时串进 fiber.updateQueue 的 effect 环形链表</td></tr>
<tr><td>useRef</td><td><code>{ current }</code>，整个生命周期是同一个对象</td></tr>
<tr><td>useMemo / useCallback</td><td><code>[值或函数, deps]</code></td></tr>
</table>
<p><b>为什么不能写在 if 里</b>：第一次渲染调用了 useState(A)、useState(B)、useEffect(C)，链表是 A → B → C。第二次如果 B 被 if 跳过，第二个 Hook 调用会取到节点 B 的状态当成 C 用，全部错位。开发模式下 React 会报 "Rendered fewer hooks than expected"。</p>
<p><b>闭包陷阱的三个典型场景</b>：</p>
<ul>
<li><code>useEffect(() =&gt; { setInterval(() =&gt; setCount(count + 1), 1000) }, [])</code>：定时器回调永远是第一次渲染的闭包，count 永远是 0，页面卡在 1。</li>
<li><code>useCallback</code> 的 deps 漏写，事件回调里读到旧的 props。</li>
<li>异步请求回来时用发起请求那次渲染的 state 做判断。</li>
</ul>
<p><b>四种修复</b>：</p>
<ul>
<li><b>函数式更新</b>：<code>setCount(c =&gt; c + 1)</code>，不依赖闭包里的值，update 在队列里拿上一个结果计算。同一个事件里连写三次 <code>setCount(count + 1)</code>，三次读到的都是这次渲染闭包里的同一个 count（比如 0），批处理后结果只是 1；写成三次 <code>setCount(c =&gt; c + 1)</code> 才是 3。</li>
<li><b>把依赖写全</b>：开启 <code>eslint-plugin-react-hooks</code> 的 exhaustive-deps 规则，依赖变了就重新创建 effect。</li>
<li><b>useRef 存最新值</b>：每次渲染 <code>ref.current = value</code>，旧闭包读 ref 拿到的是最新值。</li>
<li><b>useEffectEvent</b>（React 19.2 起稳定）：把"要读最新值但不应该触发重新订阅"的逻辑包起来。</li>
</ul>
<p><b>换 setTimeout 没用</b>：只把 setInterval 换成 setTimeout、依赖数组还是 <code>[]</code>，回调捕获的仍是首次渲染的闭包，问题没变，只是从"每秒都设成 1"变成"只设一次 1"。修复必须用上面四种办法之一。</p>
<p><b>useEffect 和 useLayoutEffect</b>：layout effect 在 commit 阶段 DOM 改完、浏览器绘制之前同步执行，适合测量布局；普通 effect 在绘制之后异步执行，不阻塞绘制。</p>
<p>示例代码手写了 Hook 链表和更新队列，复现了 setInterval 闭包陷阱：count 停在 1，函数式更新的 fixed 正常累加，ref 读到的是最新值。最后打印出链表 <code>1 → 3 → {"current":1}</code>。</p>
<p><b>和 Vue 对比</b>：Vue 的 setup 只执行一次，状态是响应式对象，不存在"每次渲染一个新闭包"，所以没有这类闭包陷阱，也不要求调用顺序。代价是要注意解构会丢失响应性。</p>
<p><b>面试这样答：</b>"函数组件的 Hooks 存在 Fiber 的 memoizedState 上，是一条按调用顺序串起来的单向链表。首次渲染建节点，更新时沿旧链表逐个复制，所以 Hook 必须每次以相同顺序调用，不能放在条件里，否则会错位。setState 会把 update 放进 Hook 的环形队列再调度渲染，渲染时依次计算新 state。闭包陷阱是因为每次渲染都是一次新的函数调用，被定时器或缓存回调长期持有的旧闭包只能看到旧的 state。修复办法有函数式更新、补全依赖、用 ref 保存最新值，以及 React 19.2 的 useEffectEvent。"</p>`,
    code: { file: "mini-hooks.mjs", verified: true, src: "// 迷你 Hooks：每个组件 Fiber 上挂一条 Hook 链表，渲染时按调用顺序逐个取\nconst fiber = { memoizedState: null }              // 链表头，真实源码同名\nlet workInProgressHook = null, isMount = true\n\nfunction nextHook(initial) {                       // 首次渲染建节点，更新时沿链表往后走\n  if (isMount) {\n    const hook = { memoizedState: initial, queue: [], next: null }\n    if (!fiber.memoizedState) fiber.memoizedState = hook\n    else workInProgressHook.next = hook\n    return (workInProgressHook = hook)\n  }\n  workInProgressHook = workInProgressHook ? workInProgressHook.next : fiber.memoizedState\n  return workInProgressHook\n}\n\nfunction useState(initial) {\n  const hook = nextHook(initial)\n  for (const action of hook.queue)                 // 依次消费更新队列，函数式更新拿上一个结果\n    hook.memoizedState = typeof action === 'function' ? action(hook.memoizedState) : action\n  hook.queue = []\n  return [hook.memoizedState, action => hook.queue.push(action)]\n}\nfunction useRef(initial) { return nextHook({ current: initial }).memoizedState }\n\nfunction render(Component) {                       // 每次渲染都从链表头开始\n  workInProgressHook = null\n  const ui = Component()\n  isMount = false\n  return ui\n}\n\n// 组件：模拟 useEffect(() => setInterval(tick), []) —— 定时器只在首次渲染时创建一次\nlet tick = null\nfunction Counter() {\n  const [count, setCount] = useState(0)\n  const [fixed, setFixed] = useState(0)\n  const latest = useRef(0)\n  latest.current = count                           // 每次渲染把最新值写进 ref\n  if (!tick) tick = () => {                        // 这个闭包永远记住第一次渲染的 count = 0\n    setCount(count + 1)                            // ❌ 闭包陷阱：每次都是 0 + 1\n    setFixed(c => c + 1)                           // ✅ 函数式更新：基于队列里的最新值\n    console.log(`  定时器里读到 count=${count}，ref=${latest.current}`)\n  }\n  return `count=${count} fixed=${fixed}`\n}\n\nconsole.log('首次渲染：' + render(Counter))\nfor (let i = 1; i <= 3; i++) {\n  tick()\n  console.log(`第 ${i} 秒后渲染：` + render(Counter))\n}\n\n// 链表结构：三个 Hook 按调用顺序串起来，所以 Hook 不能写在 if 里\nlet h = fiber.memoizedState, chain = []\nwhile (h) { chain.push(JSON.stringify(h.memoizedState)); h = h.next }\nconsole.log('Hook 链表：' + chain.join(' → '))", run: "node mini-hooks.mjs", output: "首次渲染：count=0 fixed=0\n  定时器里读到 count=0，ref=0\n第 1 秒后渲染：count=1 fixed=1\n  定时器里读到 count=0，ref=1\n第 2 秒后渲染：count=1 fixed=2\n  定时器里读到 count=0，ref=1\n第 3 秒后渲染：count=1 fixed=3\nHook 链表：1 → 3 → {\"current\":1}" },
    quiz: [
      { code: "function C() {\n  const [n, setN] = useState(0)\n  useEffect(() => {\n    const t = setInterval(() => setN(n + 1), 1000)\n    return () => clearInterval(t)\n  }, [])\n  return n\n}\n// 5 秒后页面显示？", opts: ["5","1","0","一直增长"], ans: 1, explain: "回调一直是首次渲染的闭包，n 永远是 0，每次都设成 1。" },
      { code: "函数组件的 Hooks 状态存在哪里？", opts: ["组件函数的局部变量里","全局的 Map 里，key 是组件名","Fiber 节点 memoizedState 上的单向链表","DOM 节点的 dataset 里"], ans: 2, explain: "按调用顺序串成链表，挂在对应的 Fiber 上。" },
      { code: "下面哪种写法不能修复定时器里的闭包陷阱？", opts: ["setN(c => c + 1)","用 useRef 保存最新的 n","把 n 写进 useEffect 的依赖数组","把 setInterval 改成 setTimeout，其他不变"], ans: 3, explain: "换成 setTimeout 仍然捕获的是旧闭包。" },
      { code: "示例代码最后打印的 Hook 链表有几个节点？", opts: ["1 个","2 个","3 个"], ans: 2, explain: "两个 useState 加一个 useRef，按调用顺序串起来。" },
    ],
    recall: [
      ["Hooks 为什么不能写在条件里？","Hooks 存在 Fiber 上的单向链表里，靠调用顺序和节点一一对应；条件调用会让顺序变化，后面的 Hook 全部错位。"],
      ["闭包陷阱的原因和修复？","每次渲染是新闭包，被长期持有的旧闭包只能看到旧 state；修复：函数式更新、补全依赖、useRef 存最新值、useEffectEvent。"],
    ],
    task: "① 在示例代码的 <code>Counter</code> 里加一行 <code>if (count &gt; 0) useState(99)</code> 放在第一个 useState 之前，运行，观察 fixed 和 ref 的值怎么错位，写出原因。② 再写一个 <code>useCallback</code> 漏写依赖的闭包陷阱例子（可以只写伪代码），并用两种方法修复。交付：错位的运行输出 + 原因说明 + 修复代码。",
    ai: "我在复习 React Hooks 原理。请你扮演阿里前端面试官，先给我一段包含 useEffect、setInterval 和 useCallback 的组件代码，让我预测页面行为；我回答后，追问 Hooks 链表结构、dispatchSetState 做了什么、eager state 是什么。每次只问一个问题，我答错时只给提示，不要直接说答案。",
  },

  283: {
    goal: "分清服务端状态和客户端状态，讲清 Context、Redux、Zustand、Jotai、MobX、React Query 的更新粒度和原理，并能为主线项目做选型",
    why: "\"项目里状态管理怎么选\"\"Context 为什么会导致重渲染\"是高级前端必问题；答好它体现的是架构判断，而不是会用几个库",
    theory: `
<p><b>结论</b>：选状态管理方案之前，先给状态分类。很多"状态管理太乱"的问题，根源是把<b>服务端数据的缓存</b>塞进了全局 store。分好类之后，比较的核心维度只有一个：<b>状态变化时，通知的粒度有多细</b>。</p>
<table>
<tr><th>状态类型</th><th>例子</th><th>推荐方案</th></tr>
<tr><td>服务端状态</td><td>会话列表、知识库文档、用户信息</td><td>React Query / SWR（缓存、失效、重试）</td></tr>
<tr><td>URL 状态</td><td>当前会话 id、筛选条件</td><td>路由参数</td></tr>
<tr><td>表单状态</td><td>上传表单、设置页</td><td>React Hook Form</td></tr>
<tr><td>全局客户端状态</td><td>流式消息、侧边栏折叠、草稿</td><td>Zustand / Redux Toolkit / Jotai</td></tr>
<tr><td>局部 UI 状态</td><td>弹窗开关、hover</td><td>useState</td></tr>
</table>
<p><b>方案原理对比</b>：</p>
<table>
<tr><th>方案</th><th>原理</th><th>更新粒度</th><th>适合</th></tr>
<tr><td>Context</td><td>Provider 的 value 引用变化时，React 遍历子树，找到读了这个 Context 的 Fiber 并标记更新</td><td>整个 value，无法按字段订阅</td><td>主题、登录用户等低频数据</td></tr>
<tr><td>Redux Toolkit</td><td>单一 store + reducer 纯函数，组件用 useSelector 订阅</td><td>selector 结果变化才渲染</td><td>大型团队、需要可追溯的状态变化</td></tr>
<tr><td>Zustand</td><td>闭包里的 store + 订阅列表，通过 useSyncExternalStore 接入 React</td><td>selector 级</td><td>中小项目、高频更新</td></tr>
<tr><td>Jotai / Recoil</td><td>原子（atom）组成依赖图，组件只订阅用到的 atom</td><td>atom 级</td><td>状态之间派生关系多</td></tr>
<tr><td>MobX / Valtio</td><td>Proxy 依赖收集，读了什么就订阅什么（和 Vue 一样）</td><td>属性级，自动</td><td>喜欢可变写法的团队</td></tr>
<tr><td>Pinia（Vue）</td><td>基于 Vue reactive，store 就是一个响应式对象</td><td>属性级</td><td>Vue 项目</td></tr>
</table>
<p><b>Context 为什么容易造成多余渲染</b>：只要 value 是新对象，所有 useContext 这个 Context 的组件都会重渲染，<code>React.memo</code> 也拦不住，因为 Context 变化不走 props 比较。缓解办法：value 用 useMemo 保持引用稳定；按变化频率拆成多个 Context；高频数据别放 Context。</p>
<p><b>useSyncExternalStore 和 tearing</b>：并发渲染下，一次渲染可能被切成好几段执行。如果外部 store 在两段之间变了，前半棵树读到旧值、后半棵树读到新值，同一屏出现两个版本的数据，这叫 <b>tearing（撕裂）</b>。React 18 提供 <code>useSyncExternalStore(subscribe, getSnapshot)</code>：渲染时读快照，如果检测到快照在渲染过程中变了，就同步重新渲染，保证一致。Redux 和 Zustand 新版本都基于它。</p>
<p><b>selector 的坑</b>：<code>useStore(s =&gt; ({ a: s.a, b: s.b }))</code> 每次返回新对象，<code>Object.is</code> 永远不相等，等于没优化，严重时还会无限循环：React 18 的 useSyncExternalStore 要求 store 没变时多次读取返回同一个引用，selector 每次返回新对象，React 每次检查都以为"数据又变了"，就再渲染一次，渲染时又得到新对象……直到报 Maximum update depth exceeded（Zustand v5 起这样写就会触发）。用 <code>useShallow</code> 做浅比较，或者拆成两个 selector。</p>
<p><b>主线项目怎么选</b>：会话列表和文档列表用 React Query（服务端状态，自带缓存和失效）；流式消息用 Zustand，消息组件只订阅自己那条消息；主题和当前用户用 Context。示例代码模拟了流式更新 3 次：Context 方案三个组件各渲染 4 次，Zustand selector 方案只有消息组件渲染 4 次，另外两个只在首次渲染 1 次。</p>
<p><b>面试这样答：</b>"我先按状态类型分：服务端数据用 React Query 管缓存和失效，URL 能表达的放路由，表单用 React Hook Form，剩下真正的全局客户端状态才进 store。选 store 主要看更新粒度：Context 是整个 value 变化就通知所有消费者，只适合主题这类低频数据；Zustand 和 Redux 是外部 store 加 selector，通过 useSyncExternalStore 接入，selector 结果不变就不渲染，也避免了并发渲染下的撕裂；MobX 和 Vue 是 Proxy 依赖收集，自动精确到属性。在我的 AI 项目里，流式消息高频更新，我用 Zustand 让每条消息只订阅自己。"</p>`,
    code: { file: "store-compare.mjs", verified: true, src: "// 状态管理对比：Context 一变全体重渲染 vs 外部 store + selector 只通知相关组件\n// 用渲染计数模拟 React 行为，不依赖 React 本身\nconst renders = {}\nconst hit = name => { renders[name] = (renders[name] || 0) + 1 }\n\n// ① Context 模式：Provider 的 value 是一个新对象，所有 useContext 的组件都会重渲染\nfunction contextDemo(updates) {\n  const consumers = ['Header(user)', 'Sidebar(sessions)', 'Chat(messages)']\n  let value = { user: 'bear', sessions: 3, messages: 0 }\n  consumers.forEach(c => hit('Context ' + c))      // 首次渲染\n  for (const patch of updates) {\n    value = { ...value, ...patch }                 // 引用变了，React 用 Object.is 比较 value\n    consumers.forEach(c => hit('Context ' + c))    // 不管组件用没用到 messages，都要重新渲染\n  }\n}\n\n// ② 外部 store（Zustand / Redux 思路）：组件订阅 selector，结果没变就跳过\nfunction createStore(init) {\n  let state = init\n  const listeners = new Set()\n  return {\n    getState: () => state,\n    setState: patch => { state = { ...state, ...patch }; listeners.forEach(l => l()) },\n    subscribe: l => (listeners.add(l), () => listeners.delete(l)),\n  }\n}\n// 模拟 useSyncExternalStore + selector：快照 Object.is 相等就不渲染\nfunction useSelector(store, name, selector) {\n  let last = selector(store.getState())\n  hit('Store ' + name)                             // 首次渲染\n  store.subscribe(() => {\n    const next = selector(store.getState())\n    if (!Object.is(next, last)) { last = next; hit('Store ' + name) }\n  })\n}\n\nconst updates = [{ messages: 1 }, { messages: 2 }, { messages: 3 }] // 流式输出时频繁更新消息\ncontextDemo(updates)\n\nconst store = createStore({ user: 'bear', sessions: 3, messages: 0 })\nuseSelector(store, 'Header(user)', s => s.user)\nuseSelector(store, 'Sidebar(sessions)', s => s.sessions)\nuseSelector(store, 'Chat(messages)', s => s.messages)\nupdates.forEach(p => store.setState(p))\n\nfor (const [k, v] of Object.entries(renders)) console.log(`${k.padEnd(26)} 渲染 ${v} 次`)\n\n// 坑：selector 每次返回新对象，Object.is 永远 false，等于没优化\nconst bad = createStore({ a: 1, b: 2 })\nlet badRenders = 0\nlet snap = (s => ({ a: s.a }))(bad.getState())\nbad.subscribe(() => { const n = { a: bad.getState().a }; if (!Object.is(n, snap)) { snap = n; badRenders++ } })\nbad.setState({ b: 3 })\nconsole.log(`selector 返回新对象：只改了 b，仍然重渲染 ${badRenders} 次 → 用 shallow 比较或拆成多个 selector`)", run: "node store-compare.mjs", output: "Context Header(user)       渲染 4 次\nContext Sidebar(sessions)  渲染 4 次\nContext Chat(messages)     渲染 4 次\nStore Header(user)         渲染 1 次\nStore Sidebar(sessions)    渲染 1 次\nStore Chat(messages)       渲染 4 次\nselector 返回新对象：只改了 b，仍然重渲染 1 次 → 用 shallow 比较或拆成多个 selector" },
    quiz: [
      { code: "const Ctx = createContext()\nfunction App() {\n  const [n, setN] = useState(0)\n  return <Ctx.Provider value={{ n, setN }}>...</Ctx.Provider>\n}\n// 消费 Ctx 的组件都用 React.memo 包过、props 没变。\n// App 每次渲染时，这些组件会怎样？", opts: ["只有读了 n 的组件渲染","所有 useContext(Ctx) 的组件都重渲染，因为 value 每次是新对象","都不渲染","只有 React.memo 包过的不渲染"], ans: 1, explain: "value 引用变化就通知所有消费者，memo 拦不住 Context 变化。" },
      { code: "并发渲染中，同一屏的两个组件读到外部 store 的两个不同版本，这叫？", opts: ["tearing（撕裂）","内存泄漏","hydration 错误","竞态条件"], ans: 0, explain: "useSyncExternalStore 就是为解决它而加的。" },
      { code: "const ab = useStore(s => ({ a: s.a, b: s.b }))\n// 主要问题是？", opts: ["语法错误","取不到值","每次返回新对象，Object.is 永远不等，每次 store 变化都重渲染","只会渲染一次"], ans: 2, explain: "用 useShallow 或拆成两个 selector。" },
      { code: "会话列表这种从接口拉来的数据，最合适的方案是？", opts: ["Context","React Query / SWR","放进 Redux 手动维护 loading","localStorage"], ans: 1, explain: "服务端状态需要缓存、失效、重试，React Query 专门做这件事。" },
    ],
    recall: [
      ["Context 为什么会导致多余渲染？","Provider 的 value 引用一变，所有消费这个 Context 的组件都会重渲染，不能按字段订阅，memo 也拦不住。"],
      ["useSyncExternalStore 解决什么问题？","让外部 store 安全接入并发渲染：渲染时读快照，发现渲染过程中快照变了就同步重渲染，避免撕裂（tearing）。"],
      ["状态管理怎么选？","先分类：服务端状态用 React Query，URL 状态用路由，表单用表单库；全局客户端状态按更新粒度选 Zustand / Redux / Jotai，低频数据用 Context。"],
    ],
    task: "① 运行示例代码，把 updates 改成 <code>[{ user: \"panda\" }]</code>，预测并验证两种方案各渲染几次。② 给 <code>bad</code> store 实现一个 <code>shallowEqual</code>，让\"只改 b\"时渲染次数变成 0。③ 列出你主线项目里的所有状态，按五种类型分类，写出各自用的方案。交付：运行输出 + shallowEqual 代码 + 状态分类表。",
    ai: "我是 7 年前端，要准备\"状态管理选型\"的面试题。请你扮演腾讯前端面试官，先问我项目里用了什么状态管理、为什么，然后追问 Context 的更新机制、useSyncExternalStore 和 tearing、Zustand 的 selector 原理、为什么服务端状态不该放 Redux。每次只问一个问题，等我回答后点评哪里说得不准，再继续，不要直接给答案。",
  },

  284: {
    goal: "手写出 Vue 3 响应式的 track / trigger / effect / computed，讲清依赖清理和调度批处理，并说出 PatchFlags、Block Tree、静态提升三项编译优化",
    why: "\"Vue 3 响应式原理\"\"Vue 3 比 Vue 2 快在哪\"是 Vue 方向必考题；能对比 React 的运行时优化，是前端专家的基本功",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>receiver</td><td>Proxy get 的第三个参数，表示"是谁在读"，通常就是代理对象本身</td></tr><tr><td>VNode</td><td>虚拟 DOM 节点：描述"这里该有个什么元素"的普通 JS 对象</td></tr><tr><td>$set</td><td>Vue 2 新增响应式属性的 API，因为 defineProperty 拦不到新增属性</td></tr></table>
<p><b>结论</b>：Vue 3 的性能来自两半。<b>运行时</b>：Proxy 拦截读写，读的时候记下"谁在读"（track），写的时候通知它们（trigger），依赖存在 <code>WeakMap&lt;target, Map&lt;key, Set&lt;effect&gt;&gt;&gt;</code> 里，更新精确到属性。<b>编译时</b>：模板编译器能看出哪些节点是动态的，给它们打上 PatchFlags、收集进 Block，运行时 diff 只比动态部分。</p>
<table>
<tr><th>对比</th><th>Vue 2</th><th>Vue 3</th></tr>
<tr><td>拦截方式</td><td>Object.defineProperty，逐个属性改写 getter / setter</td><td>Proxy 代理整个对象</td></tr>
<tr><td>新增 / 删除属性</td><td>检测不到，要用 $set / $delete</td><td>能拦截 set、deleteProperty、has、ownKeys</td></tr>
<tr><td>数组</td><td>改写 7 个数组方法，下标赋值检测不到</td><td>下标和 length 都能拦截</td></tr>
<tr><td>初始化</td><td>递归遍历整个对象，大对象启动慢</td><td>懒代理：读到嵌套对象时才把它转成 reactive</td></tr>
<tr><td>Map / Set</td><td>不支持</td><td>支持（collectionHandlers）</td></tr>
</table>
<p><b>运行时的关键细节</b>：</p>
<ul>
<li><code>Reflect.get(target, key, receiver)</code> 传入 receiver，保证对象里的 getter 读 <code>this.xxx</code> 时走的也是代理，依赖才能收集到。</li>
<li><b>依赖清理</b>：effect 每次执行前先把自己从所有旧依赖里删掉，执行时重新收集。<code>state.ok ? state.text : '已隐藏'</code> 在 ok 变成 false 之后不再依赖 text，改 text 不会触发无效渲染。示例代码里 text 的依赖数最后是 0。</li>
<li><b>嵌套 effect</b>：父组件渲染时会触发子组件渲染，所以用"保存上一个 activeEffect、执行完恢复"的方式维护一个栈。</li>
<li><b>computed</b>：懒计算 + dirty 标记。依赖变化时只把 dirty 设为 true，不立刻计算；读 <code>.value</code> 时才算，算完缓存。示例里改了两次 count，读两次 double，只计算了一次。</li>
<li><b>调度批处理</b>：组件的更新函数带 scheduler，trigger 时不直接执行，而是放进队列（Set 去重），在一个 Promise 微任务里统一 flush。同步改 3 次只更新 1 次，这也是 <code>nextTick</code> 能拿到更新后 DOM 的原因。</li>
<li>Vue 3.5 把每个 key 对应的 Set 换成了双向链表 + 版本号计数，减少内存和重复计算，但 track / trigger 的思路不变。</li>
</ul>
<p><b>编译优化</b>：</p>
<table>
<tr><th>优化</th><th>做了什么</th><th>效果</th></tr>
<tr><td>PatchFlags</td><td>给动态节点打位标记：1 TEXT、2 CLASS、4 STYLE、8 PROPS 等</td><td>diff 时只比标记过的那部分</td></tr>
<tr><td>Block Tree</td><td>根节点和 v-if / v-for 形成 Block，动态后代平铺收集进 dynamicChildren 数组</td><td>跳过静态层级，diff 复杂度和动态节点数相关，和模板大小无关</td></tr>
<tr><td>静态提升</td><td>纯静态节点提到 render 函数外面，只创建一次</td><td>每次渲染不再重新创建 VNode</td></tr>
<tr><td>事件缓存</td><td>内联事件处理函数缓存起来</td><td>子组件不会因为函数引用变化而更新</td></tr>
</table>
<pre>&lt;div&gt;&lt;p&gt;标题&lt;/p&gt;&lt;span&gt;{{ msg }}&lt;/span&gt;&lt;/div&gt;
// 编译结果（简化）
const _hoisted_1 = createVNode("p", null, "标题")          // 静态提升
function render(ctx) {
  return (openBlock(), createElementBlock("div", null, [
    _hoisted_1,
    createElementVNode("span", null, toDisplayString(ctx.msg), 1 /* TEXT */)
  ]))
}</pre>
<p><b>和 React 对比</b>：React 的 JSX 是任意 JavaScript，编译期很难知道哪里是静态的，所以 React 靠运行时的调度和开发者手写 memo / useMemo 来优化。React Compiler 的思路是在编译期自动加 memo，方向上是在补这一块。Vue 是模板受限换来了编译期信息。</p>
<p><b>面试这样答：</b>"Vue 3 响应式用 Proxy 代理对象，get 时调用 track，把当前正在执行的 effect 记进 WeakMap、Map、Set 三层结构里；set 时调用 trigger，找到这个 key 的所有 effect 执行或交给调度器。effect 每次执行前会清理旧依赖，保证分支切换后不做无效更新；computed 是带 dirty 标记的懒 effect；组件更新通过调度器放进队列去重，在微任务里批量执行。编译时，Vue 给动态节点打 PatchFlags，用 Block Tree 把动态节点平铺收集，静态节点提升到 render 外面，所以 diff 只比动态部分，成本和动态节点数相关。"</p>`,
    code: { file: "mini-reactive.mjs", verified: true, src: "// 迷你 Vue 3 响应式：Proxy 拦截 + WeakMap<target, Map<key, Set<effect>>> 依赖收集\nconst targetMap = new WeakMap()\nlet activeEffect = null\n\nfunction track(target, key) {                     // 读属性时：记下\"谁在读\"\n  if (!activeEffect) return\n  let deps = targetMap.get(target)\n  if (!deps) targetMap.set(target, (deps = new Map()))\n  let dep = deps.get(key)\n  if (!dep) deps.set(key, (dep = new Set()))\n  dep.add(activeEffect)\n  activeEffect.deps.push(dep)                      // 反向记录，方便下次执行前清理\n}\nfunction trigger(target, key) {                   // 写属性时：通知读过它的 effect\n  const dep = targetMap.get(target)?.get(key)\n  if (!dep) return\n  for (const e of [...dep]) e.scheduler ? e.scheduler() : e.run() // 复制一份，防止边遍历边加入死循环\n}\nfunction reactive(obj) {\n  return new Proxy(obj, {\n    get(t, k, r) { track(t, k); return Reflect.get(t, k, r) },\n    set(t, k, v, r) { const old = t[k]; const ok = Reflect.set(t, k, v, r); if (!Object.is(old, v)) trigger(t, k); return ok },\n  })\n}\nfunction effect(fn, scheduler) {\n  const e = { deps: [], scheduler, run() {\n    e.deps.forEach(dep => dep.delete(e)); e.deps = [] // 先清掉旧依赖：分支切换后不再收集没读到的 key\n    const prev = activeEffect; activeEffect = e       // 支持嵌套 effect（组件套组件）\n    try { return fn() } finally { activeEffect = prev }\n  } }\n  if (!scheduler) e.run()\n  return e\n}\nfunction computed(getter) {                       // 懒计算 + dirty 标记：依赖变了只标脏，读的时候才算\n  let value, dirty = true\n  const e = effect(getter, () => { dirty = true })\n  return { get value() { if (dirty) { value = e.run(); dirty = false } return value } }\n}\n\nconst raw = { ok: true, text: 'hello', count: 1 }\nconst state = reactive(raw)\neffect(() => console.log('渲染：' + (state.ok ? state.text : '已隐藏')))\nstate.text = 'world'                              // 触发重渲染\nstate.ok = false                                  // 分支切换，之后不再依赖 text\nstate.text = 'ignored'                            // 不触发：依赖已被清理\nconsole.log('text 的依赖数：' + targetMap.get(raw).get('text').size)\n\nconst double = computed(() => { console.log('  计算 double'); return state.count * 2 })\nstate.count = 2; state.count = 3                  // 改两次，computed 只标脏，不计算\nconsole.log('double = ' + double.value + '，再读一次 = ' + double.value) // 只算一次\n\n// 调度器：同步改 3 次，组件更新放进队列，微任务里只执行一次（nextTick 的原理）\nconst queue = new Set(); let pending = false\nconst job = effect(() => console.log('组件更新，count = ' + state.count), () => {\n  queue.add(job)                                  // Set 去重：同一个组件只排一次\n  if (!pending) { pending = true; Promise.resolve().then(() => { queue.forEach(j => j.run()); queue.clear(); pending = false }) }\n})\njob.run()\nstate.count = 4; state.count = 5; state.count = 6\nconsole.log('同步代码结束')", run: "node mini-reactive.mjs", output: "渲染：hello\n渲染：world\n渲染：已隐藏\ntext 的依赖数：0\n  计算 double\ndouble = 6，再读一次 = 6\n组件更新，count = 3\n同步代码结束\n组件更新，count = 6" },
    quiz: [
      { code: "const s = reactive({ ok: true, text: \"a\" })\neffect(() => console.log(s.ok ? s.text : \"无\"))\ns.ok = false\ns.text = \"b\"\n// 一共打印几次？", opts: ["1 次","2 次","3 次"], ans: 1, explain: "首次 1 次，ok 改成 false 1 次；之后 effect 不再依赖 text，改 text 不触发。" },
      { code: "Vue 3 的依赖存储结构是？", opts: ["Map<key, effect>","WeakMap<target, Map<key, Set<effect>>>","数组 [target, key, effect]","WeakSet<effect>"], ans: 1, explain: "WeakMap 以原始对象为键，对象被回收时依赖也能被回收。" },
      { code: "组件模板里读了 state.count（组件更新 effect 带 scheduler，按默认方式调度）。同步代码里连续执行 state.count = 4; state.count = 5; state.count = 6，组件重新渲染几次？", opts: ["3 次","1 次，在微任务里","0 次","1 次，立刻同步执行"], ans: 1, explain: "调度器把更新放进去重队列，Promise 微任务里统一执行。" },
      { code: "PatchFlags 值为 1 表示？", opts: ["节点是静态的","只有文本内容是动态的","整个节点都要全量 diff","节点有 ref"], ans: 1, explain: "1 是 TEXT，diff 时只比较文本。" },
    ],
    recall: [
      ["Vue 3 响应式原理一句话？","Proxy 拦截读写，get 时 track 把当前 effect 记进 WeakMap→Map→Set，set 时 trigger 执行或调度这些 effect；执行前清理旧依赖。"],
      ["Vue 3 编译优化有哪些？","PatchFlags 标记动态部分、Block Tree 平铺收集动态节点、静态提升、事件缓存，让 diff 只比动态内容。"],
      ["computed 为什么是懒的？","依赖变化时只把 dirty 置为 true，读 .value 时才重新计算并缓存，没人读就不算。"],
    ],
    task: "① 运行示例代码，然后去掉 <code>run()</code> 里清理旧依赖那一行，再运行，对比\"text 的依赖数\"和改 text 时的输出，写出原因。② 给迷你实现加上 <code>deleteProperty</code> 拦截，删除属性时也触发 effect。交付：两次运行输出对比 + 新增的拦截代码。",
    ai: "我在复习 Vue 3 响应式和编译优化。请你扮演百度前端面试官，从\"Vue 2 和 Vue 3 响应式的区别\"问起，追问 Reflect 的 receiver 有什么用、依赖为什么要清理、computed 怎么做到懒计算、nextTick 原理、PatchFlags 和 Block Tree 怎么减少 diff。每次只问一个，我回答后指出漏掉的点再继续，不要直接给答案。",
  },

  285: {
    goal: "把事件循环、渲染流水线、虚拟 DOM diff 三类原理题串起来，能从\"改一个状态\"一路讲到\"像素上屏\"，并手写 Vue 3 的最长递增子序列 diff",
    why: "大厂前端二面喜欢一道题串起多个原理，考的是知识之间的连接；单点背诵的候选人在串讲题上最容易露怯",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>分层</td><td>把页面拆成多个图层（如做 transform 动画的元素单独一层），变化时只重画这层</td></tr><tr><td>光栅化</td><td>把绘制指令变成屏幕上一个个像素点</td></tr><tr><td>lastPlacedIndex</td><td>React 列表 diff 里已放好节点在旧列表中的最大下标，比它小就要移动</td></tr><tr><td>LIS</td><td>最长递增子序列：数组里按顺序挑出、值一直变大的最长那一串</td></tr></table>
<p><b>结论</b>：前端原理题看着零散，其实是一条链：<b>状态变化 → 框架调度更新 → diff 出最少的 DOM 操作 → 浏览器样式、布局、绘制、合成 → 上屏</b>。事件循环决定每一步在什么时机执行。能把这条链讲顺，大部分原理题都是其中一段。</p>
<p><b>① 事件循环</b>：执行一个宏任务 → 清空所有微任务 → 浏览器判断是否需要渲染（rAF 回调 → 样式 → 布局 → 绘制）→ 下一个宏任务。</p>
<ul>
<li>宏任务：script、setTimeout、MessageChannel、I/O、用户事件。微任务：Promise.then、queueMicrotask、MutationObserver。</li>
<li>微任务里再加微任务会在本轮继续清空，写死循环会卡死页面，渲染一直轮不到。</li>
<li>Vue 的 nextTick 用微任务批量更新；React Scheduler 用 MessageChannel 宏任务切片；两者都是为了让出时机给渲染。</li>
</ul>
<p><b>② 渲染流水线</b>：解析 HTML 得到 DOM、解析 CSS 得到 CSSOM → 样式计算 → 布局（Layout，算几何位置）→ 分层 → 绘制（Paint，生成绘制指令）→ 光栅化 → 合成（Composite，在合成线程拼图层）。</p>
<table>
<tr><th>改了什么</th><th>触发哪些步骤</th><th>代价</th></tr>
<tr><td>width、top、字体大小</td><td>布局 → 绘制 → 合成（重排）</td><td>最大</td></tr>
<tr><td>color、background</td><td>绘制 → 合成（重绘）</td><td>中</td></tr>
<tr><td>transform、opacity（独立图层）</td><td>只合成，不占主线程</td><td>最小</td></tr>
</table>
<p>强制同步布局：先改样式再立刻读 <code>offsetHeight</code>，浏览器只能马上做布局；循环里交替读写会反复重排（layout thrashing）。解决：先批量读，再批量写。</p>
<p><b>③ 虚拟 DOM diff</b>：通用的树 diff 是 O(n³)，框架做了三个假设降到 O(n)：只比同一层、类型不同直接替换、同层用 key 识别节点。</p>
<table>
<tr><th></th><th>React</th><th>Vue 3</th></tr>
<tr><td>列表 diff</td><td>单向遍历：先按顺序比，不匹配后把旧节点放进 Map，用 lastPlacedIndex 判断是否需要移动</td><td>先掐头去尾，中间段建 key → 旧下标的映射，用最长递增子序列找出不用动的节点，只移动其余节点</td></tr>
<tr><td>典型弱点</td><td>把最后一个节点移到最前面，前面所有节点都会被判为移动</td><td>多了求 LIS 的 O(n log n) 计算</td></tr>
<tr><td>额外信息</td><td>无编译期信息</td><td>PatchFlags 和 Block 跳过静态节点</td></tr>
</table>
<p><b>为什么 LIS 能得到最少移动</b>：中间段每个新节点在旧列表里的下标组成一个数组。下标递增的那部分节点，相对顺序和以前一样，不用动；最长的那段递增子序列就是"最多不用动的节点"，剩下的才需要移动。示例代码里 <code>abcdefg → abecdhg</code>：头部 a、b 和尾部 g 直接复用，中间段的 c、d 在 LIS 里不动，只卸载 f、新建 h、移动 e，一共 3 次 DOM 操作。</p>
<p><b>代码里数组 p 怎么读</b>：<code>p[i]</code> 是"前驱表"，记的是"以 i 结尾的递增序列里，排在 i 前面的那个下标"。贪心 + 二分的过程中，<code>result</code> 只保证<b>长度</b>是对的，里面的下标可能被后来更小的值替换过，不一定是一条真实序列；所以最后从 <code>result</code> 的末尾开始，沿着 p 一路往前找前驱，把真实序列还原出来。和链表从尾节点沿 prev 指针回溯是一回事。</p>
<p><b>④ 串讲题："点击按钮 setState 之后，发生了什么？"</b></p>
<pre>点击（宏任务）→ 事件处理里 setState，创建 update，标记 lane
→ 同一个事件里的多次 setState 自动批处理
→ Scheduler 调度（离散事件是 SyncLane，在微任务里执行）
→ render 阶段：beginWork / completeWork，diff 打 flags
→ commit 阶段：改 DOM，执行 useLayoutEffect
→ 浏览器：样式 → 布局 → 绘制 → 合成 → 上屏
→ 绘制后执行 useEffect</pre>
<p>Vue 的版本：赋值触发 Proxy set → trigger → 组件更新任务进队列 → 微任务 flush → 组件 render 生成新 VNode → patch（按 PatchFlags 和 dynamicChildren 只比动态部分）→ 浏览器渲染。</p>
<p><b>面试这样答：</b>被问"key 有什么用，为什么不能用 index"："key 是同层 diff 时识别节点身份的依据。框架用 key 找到可以复用的旧节点，只做移动和属性更新，不用销毁重建。用 index 当 key，在头部插入或删除时，所有节点的 key 都会错位，框架会把内容不同的节点当成同一个复用，造成多余更新，带输入框这类有内部状态的组件还会串数据。Vue 3 在 key 的基础上用最长递增子序列算出不用动的节点，只移动其余节点，DOM 操作最少。"</p>`,
    code: { file: "keyed-diff.mjs", verified: true, src: "// 原理题串讲：Vue 3 带 key 的列表 diff。去掉相同的头尾后，用最长递增子序列（LIS）找出\"不用动\"的节点\n// getSequence 和 Vue 3 源码同款思路：贪心 + 二分，O(n log n)，返回的是下标\nfunction getSequence(arr) {\n  const p = arr.slice()                            // p[i]：i 在 LIS 中的前一个下标，用来回溯\n  const result = [0]                               // 存下标，对应的值保持递增\n  for (let i = 1; i < arr.length; i++) {\n    const v = arr[i]\n    if (v === 0) continue                          // 0 表示新节点，不参与\n    const last = result[result.length - 1]\n    if (arr[last] < v) { p[i] = last; result.push(i); continue }\n    let lo = 0, hi = result.length - 1             // 二分找第一个 >= v 的位置替换\n    while (lo < hi) { const mid = (lo + hi) >> 1; arr[result[mid]] < v ? (lo = mid + 1) : (hi = mid) }\n    if (v < arr[result[lo]]) { if (lo > 0) p[i] = result[lo - 1]; result[lo] = i }\n  }\n  let u = result.length, v = result[u - 1]\n  while (u-- > 0) { result[u] = v; v = p[v] }      // 回溯修正：贪心过程中 result 不一定是真实序列\n  return result\n}\n\nfunction diff(oldKeys, newKeys) {\n  let i = 0, e1 = oldKeys.length - 1, e2 = newKeys.length - 1\n  while (i <= e1 && i <= e2 && oldKeys[i] === newKeys[i]) i++          // 1. 头部相同，直接复用\n  while (i <= e1 && i <= e2 && oldKeys[e1] === newKeys[e2]) { e1--; e2-- } // 2. 尾部相同\n  const ops = [`头尾复用 ${i + (oldKeys.length - 1 - e1)} 个`]\n  const oldIndex = new Map(oldKeys.map((k, idx) => [k, idx]))\n  const middle = newKeys.slice(i, e2 + 1)\n  // 3. 新序列中间段每个节点在旧序列里的位置（+1，0 表示新增）\n  const source = middle.map(k => (oldIndex.has(k) ? oldIndex.get(k) + 1 : 0))\n  for (let j = i; j <= e1; j++) if (!newKeys.includes(oldKeys[j])) ops.push(`卸载 ${oldKeys[j]}`)\n  const stable = new Set(getSequence(source))       // LIS 里的节点相对顺序没变，原地不动\n  for (let j = middle.length - 1; j >= 0; j--) {    // 4. 倒序遍历，以后一个节点为锚点插入\n    const anchor = newKeys[i + j + 1] ?? '末尾'\n    if (source[j] === 0) ops.push(`新建 ${middle[j]} 插到 ${anchor} 前`)\n    else if (!stable.has(j)) ops.push(`移动 ${middle[j]} 到 ${anchor} 前`)\n  }\n  return ops\n}\n\nconsole.log('LIS 下标：' + getSequence([2, 3, 1, 5, 6, 8, 7, 9, 4]).join(','))\nconst before = ['a', 'b', 'c', 'd', 'e', 'f', 'g']\nconst after = ['a', 'b', 'e', 'c', 'd', 'h', 'g']\nconsole.log(before.join('') + ' → ' + after.join(''))\ndiff(before, after).forEach(op => console.log('  ' + op))", run: "node keyed-diff.mjs", output: "LIS 下标：0,1,3,4,6,7\nabcdefg → abecdhg\n  头尾复用 3 个\n  卸载 f\n  新建 h 插到 g 前\n  移动 e 到 c 前" },
    quiz: [
      { code: "console.log(1)\nsetTimeout(() => console.log(2))\nPromise.resolve().then(() => console.log(3))\nqueueMicrotask(() => console.log(4))\nconsole.log(5)", opts: ["1 5 3 4 2","1 3 4 5 2","1 5 2 3 4","1 2 3 4 5"], ans: 0, explain: "同步代码先执行，再按注册顺序清空微任务，最后执行宏任务 setTimeout。" },
      { code: "下面哪个属性做动画，可以只走合成、不占主线程？", opts: ["top","width","transform","margin-left"], ans: 2, explain: "transform 和 opacity 在独立图层上只需要合成。" },
      { code: "Vue 3 diff 中，中间段新节点在旧列表里的位置是 [5, 3, 4, 0]（0 表示新增），哪些节点不需要移动？", opts: ["位置 5 的节点","位置 3 和 4 对应的两个节点","全部都要移动","位置为 0 的节点"], ans: 1, explain: "最长递增子序列是 3、4，这两个节点相对顺序没变。" },
      { code: "在列表头部插入一项，用 index 当 key 会怎样？", opts: ["没有影响","所有项的 key 错位，框架复用错节点，带状态的组件可能串数据","直接报错","性能更好"], ans: 1, explain: "index 不是稳定的身份标识。" },
    ],
    recall: [
      ["Vue 3 列表 diff 的步骤？","掐头、去尾；中间段建 key 到旧下标的映射，卸载多余旧节点；求最长递增子序列，子序列里的节点不动，倒序遍历时新建或移动其余节点。"],
      ["重排、重绘、合成的区别？","改几何属性触发布局 + 绘制 + 合成；改颜色只绘制 + 合成；transform / opacity 在独立图层上只合成，不占主线程。"],
      ["事件循环一轮的顺序？","执行一个宏任务 → 清空所有微任务 → 需要时渲染（rAF → 样式 → 布局 → 绘制）→ 下一个宏任务。"],
    ],
    task: "① 运行示例代码，把 <code>after</code> 改成 <code>[\"g\", \"a\", \"b\", \"c\", \"d\", \"e\", \"f\"]</code>（最后一个移到最前），看 Vue 的算法需要几次移动，再按 React 的 lastPlacedIndex 规则手算需要几次移动，对比。② 白纸画出\"点击按钮 setState 之后\"的完整链路，不看资料。交付：运行输出 + 手算过程 + 链路图照片。",
    ai: "我在准备前端原理串讲题。请你扮演字节跳动前端面试官，问我\"在输入框打一个字，到屏幕上出现这个字，中间发生了什么\"，要求我从键盘事件讲到上屏。我讲的过程中，你在事件循环、React 调度、diff、渲染流水线四个环节各打断追问一次。每次只问一个问题，不要给答案，最后指出我讲漏的环节。",
  },

  286: {
    goal: "项目日 M41：给对话页做虚拟滚动、流式渲染按帧合并和首屏优化，1000 条消息不卡，拿到 Web Vitals 前后对比",
    why: "\"流式输出每个 token 都 setState 会卡\"是 AI 应用前端的真实难题；做完它，你的前端深度和 AI 项目就连在了一起，面试时可以讲到 Fiber 和渲染流水线",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>TBT</td><td>总阻塞时间：首屏期间每个长任务超出 50ms 的部分加起来，越小越不卡</td></tr><tr><td>ResizeObserver</td><td>浏览器 API：元素尺寸一变化就回调通知你</td></tr><tr><td>contain: content</td><td>CSS 属性：告诉浏览器这个元素内部的布局和绘制不影响外面</td></tr><tr><td>bundle analyzer</td><td>把打包产物画成方块图，一眼看出哪个依赖最大</td></tr><tr><td>INP</td><td>见第 276 天：交互后多久有反应</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，完成 M41：<b>前端性能优化</b>。验收标准三条：1000 条消息不卡顿；有 Lighthouse / Web Vitals 前后对比；流式渲染不频繁重排。<b>先测基线，再动手</b>，否则做完没有对比数据。</p>
<p><b>第 1 步：建基线（25 分钟）</b>。造一个 1000 条消息的长会话（长短混合，带代码块）。记录三组数据：① Lighthouse 移动端跑 5 次取中位数（LCP、TBT）；② 用 web-vitals 库在页面上报 INP、LCP、CLS；③ Chrome Performance 面板录一段流式输出，数长任务（超过 50ms）的个数；React Profiler 看每次 commit 耗时。坑：开着 React DevTools 和开发模式测，数据会差很多，要用生产构建。</p>
<p><b>第 2 步：虚拟滚动（45 分钟）</b>。只渲染可视区域加上下各几条缓冲。消息高度不固定，做法是：先按预估高度占位，渲染后用 <code>ResizeObserver</code> 量出真实高度修正；用前缀和数组记录每条的顶部位置，滚动时二分查找第一条可见消息。可以直接用 <code>@tanstack/react-virtual</code>：</p>
<pre>const v = useVirtualizer({
  count: messages.length,
  getScrollElement: () =&gt; listRef.current,
  estimateSize: () =&gt; 80,
  overscan: 3,
})
// 每条消息的容器上加 ref={v.measureElement}，渲染后自动量高度</pre>
<p>坑：流式输出时最后一条消息高度一直在变，要做"粘底"，只有用户本来就在底部时才自动滚到底；用户往上翻历史时不能被拽回去。</p>
<p><b>第 3 步：流式渲染按帧合并（40 分钟）</b>。token 到达时只追加到 ref 里的缓冲区，不 setState；用 <code>requestAnimationFrame</code> 每帧把缓冲区一次性刷进 state：</p>
<pre>const buf = useRef('')
const raf = useRef(0)
function onToken(t) {
  buf.current += t
  if (!raf.current) raf.current = requestAnimationFrame(() =&gt; {
    raf.current = 0
    const chunk = buf.current; buf.current = ''
    appendToLastMessage(chunk)            // 一帧只更新一次
  })
}
// 流结束时：cancelAnimationFrame 并立刻刷掉剩余缓冲区</pre>
<p>坑：① 流结束时一定要 flush 剩余内容，否则最后几个字丢失；② 标签页切到后台时 rAF 不执行，收到结束信号要强制 flush；③ 历史消息用 <code>React.memo</code> 包起来，只有最后一条在变。</p>
<p><b>第 4 步：减少重排（20 分钟）</b>。消息容器加 <code>contain: content</code>，让它内部的布局变化不影响外部；流式过程中不要读 <code>offsetHeight</code> 这类布局属性；Markdown 只重新解析最后一条，代码高亮等流结束后再做，或放进 Web Worker。</p>
<p><b>第 5 步：首屏优化（30 分钟）</b>。Markdown 渲染和代码高亮库用 <code>next/dynamic</code> 按需加载；会话列表服务端渲染；字体设 <code>font-display: swap</code>；图片用 <code>next/image</code>；用 bundle analyzer 找出最大的依赖。</p>
<p><b>第 6 步：复测与记录（20 分钟）</b>。同一台机器、同一份数据、生产构建，重复第 1 步的三组测量。写进 <code>docs/perf-frontend.md</code>：基线、每项优化、优化后数据，一次只改一项、分别记录，方便归因。</p>
<p>示例代码用 Node 模拟了两件事：1000 条不定高消息，任何滚动位置只需要渲染十几到二十个 DOM；2 秒 400 个 token，逐 token 更新要渲染 400 次，按帧合并只要 126 次。</p>`,
    code: { file: "perf-sim.mjs", verified: true, src: "// M41 前端性能：① 不定高虚拟滚动（前缀和 + 二分）② 流式 token 按帧合并更新\n// 用 Node 模拟计算过程，验证思路；页面里把 console 换成 setState / requestAnimationFrame\n\n// ① 1000 条消息，高度不一样（短问题 40px，长回答 160px），先按预估高度，渲染后再修正\nconst N = 1000\nconst heights = Array.from({ length: N }, (_, i) => (i % 5 === 0 ? 160 : 40))\nconst offsets = [0]                                // offsets[i] = 第 i 条消息的顶部位置\nfor (let i = 0; i < N; i++) offsets.push(offsets[i] + heights[i])\n\nfunction findStart(scrollTop) {                    // 二分找第一条底部超过 scrollTop 的消息\n  let lo = 0, hi = N - 1\n  while (lo < hi) { const mid = (lo + hi) >> 1; offsets[mid + 1] <= scrollTop ? (lo = mid + 1) : (hi = mid) }\n  return lo\n}\nfunction visibleRange(scrollTop, viewport, overscan = 3) {\n  const start = findStart(scrollTop)\n  let end = start\n  while (end < N && offsets[end] < scrollTop + viewport) end++\n  return [Math.max(0, start - overscan), Math.min(N, end + overscan)] // 上下多渲染几条，防止快速滚动白屏\n}\nconsole.log(`总高度 ${offsets[N]}px`)\nfor (const top of [0, 12000, offsets[N] - 800]) {\n  const [s, e] = visibleRange(top, 800)\n  console.log(`scrollTop=${top}：渲染第 ${s}～${e - 1} 条，共 ${e - s} 个 DOM（不是 ${N} 个）`)\n}\n\n// ② 流式输出：模型 2 秒吐出 400 个 token（每 5ms 一个），一帧 16ms\nconst tokens = Array.from({ length: 400 }, (_, i) => ({ at: i * 5, text: 'x' }))\nconst perToken = tokens.length                     // 每个 token 都 setState：400 次渲染\nlet buffer = '', frames = 0, shown = ''\nfor (let t = 0; t <= 2000; t += 16) {              // 模拟 requestAnimationFrame 回调\n  while (tokens.length && tokens[0].at <= t) buffer += tokens.shift().text\n  if (buffer) { shown += buffer; buffer = ''; frames++ } // 一帧只 setState 一次\n}\nconsole.log(`逐 token 更新：${perToken} 次渲染；按帧合并：${frames} 次渲染，内容长度 ${shown.length}`)", run: "node perf-sim.mjs", output: "总高度 64000px\nscrollTop=0：渲染第 0～13 条，共 14 个 DOM（不是 1000 个）\nscrollTop=12000：渲染第 183～202 条，共 20 个 DOM（不是 1000 个）\nscrollTop=63200：渲染第 983～999 条，共 17 个 DOM（不是 1000 个）\n逐 token 更新：400 次渲染；按帧合并：126 次渲染，内容长度 400" },
    quiz: [
      { code: "流式输出时用 rAF 合并更新，流结束时最容易出什么 bug？", opts: ["页面白屏","缓冲区里最后几个字没有刷进 state，内容丢失","内存溢出","重复请求接口"], ans: 1, explain: "结束时要 cancelAnimationFrame 并立刻 flush 剩余缓冲区。" },
      { code: "不定高虚拟列表，滚动时怎么快速找到第一条可见消息？", opts: ["从头遍历累加高度","用前缀和数组记录每条的顶部位置，二分查找","假设所有消息一样高","用 IntersectionObserver 监听全部 1000 条"], ans: 1, explain: "前缀和 + 二分，O(log n)。" },
      { code: "用户往上翻看历史消息时，新 token 还在输出，正确行为是？", opts: ["强制滚到底部","只有用户本来就在底部时才自动滚动","暂停流式输出","刷新页面"], ans: 1, explain: "\"粘底\"逻辑：尊重用户的滚动位置。" },
      { code: "为什么测量性能要用生产构建？", opts: ["开发模式有额外的检查和 DevTools 开销，数据偏差大","生产构建才有 Lighthouse","开发模式不能运行 React"], ans: 0, explain: "开发模式的 StrictMode 双渲染、警告检查都会拖慢。" },
    ],
    recall: [
      ["流式输出卡顿怎么优化？","token 先写进 ref 缓冲区，rAF 每帧刷一次 state；历史消息 memo；长列表虚拟滚动；结束时 flush 剩余缓冲区。"],
      ["不定高虚拟滚动怎么做？","预估高度占位，渲染后用 ResizeObserver 修正；前缀和记录位置，二分查找起点；加 overscan 缓冲；流式时做粘底。"],
    ],
    task: "① 按第 1～6 步完成优化，每一步完成后单独测一次数据。② 写 <code>docs/perf-frontend.md</code>，包含基线、各项优化、优化后数据（Lighthouse 截图 + web-vitals 数据）。③ README 的\"技术难点\"加一条流式渲染优化，链接到这份文档。④ 更新简历上对应那条成果，把 X / Y 占位换成今天测出的真实数字。⑤ 到\"项目\"页填写仓库链接，勾选 M41 的验收标准。",
    ai: "这是我对话页的性能优化代码（粘贴虚拟列表、rAF 合并、粘底滚动的实现）和前后对比数据。请你按大厂前端 Code Review 标准检查：流结束和切后台时会不会丢内容、粘底逻辑有没有边界问题、memo 是否真的生效、测量方法能不能支撑结论。只指出问题和原因，不要直接给改好的代码。",
  },

  287: {
    goal: "闭卷复盘第 41 周：能脱稿讲清 Fiber 调度、Hooks 链表与闭包陷阱、状态管理选型、Vue 3 响应式与编译优化，并把 M41 的优化讲成一个完整难点",
    why: "前端深度是你和后端转岗候选人拉开差距的地方；原理题靠讲出来检验，复盘日用\"前端深度\"模拟面试看能不能扛住源码级追问",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>不要先翻笔记</b>：</p>
<ol>
<li><b>15 分钟</b>：白纸闭卷画三张图：Fiber 链表和双缓存、Hooks 链表、Vue 的 WeakMap → Map → Set 依赖结构。再写出"点击按钮 setState 之后"的完整链路。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 281～286 天，找出白纸上漏掉的和画错的。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>前端深度</b> 类型做一轮模拟面试。开场用 M41 的流式渲染优化当项目难点，主动把追问引到 Fiber 调度和 React 批处理上。</li>
<li><b>10 分钟</b>：把答不顺的追问记进错题本，规划下周（前端深度复盘下：性能体系、工程化、监控、微前端）。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>主题</th><th>一句话核心</th><th>最常见追问</th><th>来自</th></tr>
<tr><td>Fiber 与调度</td><td>链表 + 循环可中断；render 可中断、commit 不可中断；小顶堆 + 5ms 切片 + Lane</td><td>插队后低优先级怎么处理？为什么用 MessageChannel？</td><td>第 281 天</td></tr>
<tr><td>Hooks 原理</td><td>Fiber.memoizedState 上的单向链表，靠调用顺序对应；每次渲染一个新闭包</td><td>dispatchSetState 做了什么？怎么修复闭包陷阱？</td><td>第 282 天</td></tr>
<tr><td>状态管理</td><td>先分类；比较更新粒度；useSyncExternalStore 防撕裂</td><td>Context 为什么多余渲染？selector 返回新对象会怎样？</td><td>第 283 天</td></tr>
<tr><td>Vue 3 响应式</td><td>Proxy + track / trigger；依赖清理；computed 懒计算；微任务批处理</td><td>为什么用 Reflect？Vue 3 比 Vue 2 快在哪？</td><td>第 284 天</td></tr>
<tr><td>原理串讲</td><td>状态变化 → 调度 → diff → 渲染流水线 → 上屏</td><td>key 为什么不能用 index？LIS 为什么最少移动？</td><td>第 285 天</td></tr>
<tr><td>M41 性能优化</td><td>虚拟滚动 + rAF 合并 + contain + 按需加载，有前后数据</td><td>自动批处理不是已经合并了吗？粘底怎么做？</td><td>第 286 天</td></tr>
</table>
<p><b>串讲练习</b>：用 3 分钟讲"React 和 Vue 的更新机制有什么本质区别"：React 是"推 + 重新执行"，状态变了从组件开始重新渲染整棵子树，靠调度和 memo 控制成本；Vue 是"依赖追踪"，精确知道哪个组件依赖了哪个属性，加上编译期的 PatchFlags 只比动态部分。两者在调度上都把更新批量放到稍后执行。</p>`,
    quiz: [
      { code: "React 渲染的哪个阶段可以被中断？", opts: ["commit 阶段","render 阶段","layout effect 执行时","都不能中断"], ans: 1, explain: "render 只在内存里计算，commit 要一次性改完 DOM。" },
      { code: "Scheduler 里 UserBlocking 优先级的超时时间是？", opts: ["-1ms","250ms","5000ms","永不过期"], ans: 1, explain: "Immediate -1，UserBlocking 250，Normal 5000，Idle 永不过期。" },
      { code: "const [n, setN] = useState(0)\nconst onClick = () => { setN(n + 1); setN(n + 1); setN(n + 1) }\n// 点击一次后 n 是？", opts: ["3","1","0","2"], ans: 1, explain: "三次都基于同一个闭包里的 n = 0；改成 setN(c => c + 1) 才是 3。" },
      { code: "下面哪种状态最不应该手动放进 Redux 管理？", opts: ["侧边栏折叠状态","从接口拉来的会话列表（需要缓存和失效）","流式消息草稿","多步骤表单的当前步骤"], ans: 1, explain: "服务端状态交给 React Query / SWR。" },
      { code: "Vue 3 中，effect 每次执行前清理旧依赖，是为了？", opts: ["节省 CPU","分支切换后不再被不读的属性触发","支持 Map 和 Set","让 computed 变成懒的"], ans: 1, explain: "依赖要和本次执行实际读到的属性一致。" },
      { code: "列表 diff 时，Vue 3 用最长递增子序列来？", opts: ["排序新列表","找出相对顺序没变、不需要移动的节点","生成 key","判断节点类型"], ans: 1, explain: "LIS 之外的节点才需要移动，DOM 操作最少。" },
      { code: "流式输出用 rAF 合并更新，相比逐 token setState，主要收益是？", opts: ["减少网络请求","渲染次数封顶在屏幕刷新率，减少长任务","让 token 更快到达","减少内存占用"], ans: 1, explain: "示例里 400 次渲染降到 126 次。" },
    ],
    recall: [
      ["React 和 Vue 更新机制的本质区别？","React 状态变化后重新执行组件子树，靠调度和 memo 控制成本；Vue 依赖追踪精确到属性，加编译期 PatchFlags 只比动态部分。"],
      ["本周最容易答乱的 3 个点？","时间片让出和优先级插队的区别、自动批处理和 rAF 合并的区别、Vue 依赖清理的作用。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week41-review.md</code> 写周复盘：① 三张原理图（拍照或用文本画）② 五个主题各一段 30 秒标准回答 ③ 模拟面试中被问住的追问及原因 ④ M41 的优化前后数据和简历上更新后的那一条 ⑤ 下周目标。push 到 GitHub。",
    ai: "你是字节跳动前端高级岗的面试官，面试一位 7 年 React / Vue 经验、正在转全栈的工程师。请进行 35 分钟\"前端深度\"模拟面试：先让我讲一个前端性能优化的项目难点，然后围绕它追问到 React Fiber 调度、Hooks 闭包、状态管理选型；再切到 Vue 3 响应式和编译优化；最后出一道\"从输入到上屏\"的串讲题。每次只问一个问题，不要给答案。结束后按\"原理深度、表达结构、和项目的结合\"三项打分，指出最需要补的 3 个点。",
  },
});

Object.assign(window.VISUALS, {
  274: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">简历先过<b>关键词筛选</b>，再过面试官 <b>30 秒扫读</b>；定位写成"高级全栈（AI 应用）"</div></div>
<div class="meta"><div class="emo">🏪</div><div class="txt">像<b>商品上架</b>：先要被搜索关键词搜到（筛选），再靠主图和标题让人点进来（30 秒扫读）。</div></div>
<h4 class="vt">一页简历的六个模块，从上到下</h4>
<div class="steps">
  <div class="st"><b>1</b>头部：联系方式 + GitHub + 在线 Demo + 求职意向"高级全栈（AI 应用）"</div>
  <div class="st"><b>2</b>个人优势：3～4 行，技术栈分层 + 一个最强亮点带数据</div>
  <div class="st"><b>3</b>专业技能：精通 / 熟悉 / 了解 三档，用 JD 原词</div>
  <div class="st"><b>4</b>工作经历：倒序，每段 2～4 条成果</div>
  <div class="st ok"><b>5</b>项目经历：主线项目放第一，占约 1/3 篇幅</div>
  <div class="st"><b>6</b>教育背景：一行</div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 改写前</b>求职意向：前端开发<br>熟悉 React、Java、Kafka、Docker……</div>
  <div class="box right"><b>✅ 改写后</b>求职意向：高级全栈（AI 应用）<br>后端（熟悉）：Java（Spring Boot）、MySQL、Redis</div></div>
<div class="traps">
  <div class="trap"><code>Spring 全家桶</code><b>不匹配</b><span>JD 写的是 Spring Boot</span></div>
  <div class="trap"><code>只写 Spring Boot</code><b>漏掉 Java</b><span>系统不会自动推断</span></div>
  <div class="trap ok"><code>Java（Spring Boot）</code><b>都命中</b><span>写进项目描述更好</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>招聘系统按词筛简历</td><td>ATS 关键词筛选</td><td>SEO 关键词召回</td></tr>
  <tr><td>岗位要求</td><td>JD（Job Description）</td><td>需求文档 PRD</td></tr>
  <tr><td>JD 里的词你写了几个</td><td>关键词覆盖率</td><td>测试覆盖率</td></tr>
  <tr><td>你想投的方向</td><td>求职意向 / 定位</td><td>-</td></tr></table>`,

  275: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">讲项目按 <b>STAR</b> 走，<b>行动段过半</b>，主语用<b>"我"</b>，结果给<b>数字</b></div></div>
<div class="meta"><div class="emo">🎬</div><div class="txt">像拍一部<b>短片</b>：开头交代背景，主角接下任务，大部分镜头给主角怎么解决难题，结尾给出结果。</div></div>
<h4 class="vt">2 分钟版本，四段的时间分配</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#8b91a5">S</div><b>背景</b><span>约 10 秒，一个痛点数字</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">T</div><b>任务</b><span>约 10 秒，你负责什么</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">A</div><b>行动</b><span>约 60 秒，2～3 个决定</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">R</div><b>结果</b><span>约 25 秒，X 从 A 到 B</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🪝</div><b>钩子</b><span>"这里踩过一个坑"</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>😶 面试官听了会皱眉</h4><div class="sr bad">我们做了登录、上传、问答</div><div class="sr bad">用了 React、Spring Boot、Redis</div><div class="sr bad">效果不错，大家都说好用</div></div>
  <div class="side b"><h4>🙂 面试官会追问</h4><div class="sr ok">我设计了混合检索再重排</div><div class="sr ok">我对比了节流和 rAF，选了 rAF</div><div class="sr ok">命中率从 X% 到 Y%</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>背景、任务、行动、结果</td><td>STAR 法则</td><td>PR 描述模板</td></tr>
  <tr><td>2 分钟开场版本</td><td>电梯演讲 elevator pitch</td><td>-</td></tr>
  <tr><td>引导面试官追问</td><td>留钩子</td><td>-</td></tr>
  <tr><td>你一个人做的部分</td><td>个人贡献</td><td>git blame 里你的那部分</td></tr></table>`,

  276: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">难点不是"用了什么"，而是<b>问题量化 + 根因 + 方案对比 + 结果数据</b>四件套</div></div>
<div class="meta"><div class="emo">⛏️</div><div class="txt">像<b>淘金</b>：项目里的功能是一堆沙子，过四道筛子还剩下的，才是能写进简历的金子。</div></div>
<h4 class="vt">候选难点要过四道关</h4>
<div class="gates">
  <div class="gt g-in"><b>① 问题量化</b>1000 条消息时输入卡顿<span>多严重、什么规模</span></div>
  <div class="gt g-chk"><b>② 根因</b>每个 token 都触发整列表重渲染<span>怎么定位的</span></div>
  <div class="gt g-chk"><b>③ 方案对比</b>节流 vs rAF 合并，选 rAF<span>为什么不用别的</span></div>
  <div class="gt g-safe"><b>④ 结果数据</b>INP 从 X 毫秒降到 Y 毫秒<span>测量条件写清楚</span></div>
</div>
<h4 class="vt">示例代码的打分结果</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">流式卡顿</span><i style="width:100%;--c:#3ecf8e"></i><em>4/4 能当主亮点</em></div>
  <div class="cup"><span class="cup-n">混合检索</span><i style="width:75%;--c:#f5b94a"></i><em>3/4 缺方案对比</em></div>
  <div class="cup"><span class="cup-n">对话页面</span><i style="width:4%;--c:#ff6b6b"></i><em>0/4 只是功能描述</em></div>
  <div class="cup"><span class="cup-n">接入 Redis</span><i style="width:4%;--c:#ff6b6b"></i><em>0/4 只是功能描述</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>真正的问题出在哪</td><td>根因 root cause</td><td>Profiler 里最长的那一条</td></tr>
  <tr><td>为什么选这个不选那个</td><td>取舍 trade-off</td><td>技术选型对比表</td></tr>
  <tr><td>连续往深处问</td><td>追问 3 层</td><td>-</td></tr>
  <tr><td>和别人不一样的地方</td><td>区分度</td><td>-</td></tr></table>`,

  277: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">每条成果写成<b>动作 + 方法 + 从 A 到 B</b>，并且说得清<b>怎么测的</b></div></div>
<div class="meta"><div class="emo">⚖️</div><div class="txt">像<b>减肥前后对比照</b>：只说"瘦了很多"没人信，要有前后体重、同一台秤、同一个时间称。</div></div>
<h4 class="vt">模糊说法 → 可验证说法</h4>
<div class="pair"><div class="box wrong"><b>❌ 优化了页面性能</b>没有指标、没有基线</div>
  <div class="box right"><b>✅ 首屏 LCP 从 X 秒降到 Y 秒</b>Lighthouse 移动端，5 次中位数</div></div>
<div class="pair"><div class="box wrong"><b>❌ 问答准确率显著提高</b>"显著"是多少？</div>
  <div class="box right"><b>✅ 200 题评估集命中率从 X% 到 Y%</b>写清评估集规模</div></div>
<h4 class="vt">数据的三个坑</h4>
<div class="traps">
  <div class="trap"><code>提升 300%</code><b>没有基数</b><span>可能是从 1 到 4</span></div>
  <div class="trap"><code>LCP 1 秒</code><b>没有条件</b><span>实验室还是真实用户？</span></div>
  <div class="trap"><code>三项一起改</code><b>归因不清</b><span>一次只改一个变量</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>改之前的数</td><td>基线 baseline</td><td>优化前的 Performance 截图</td></tr>
  <tr><td>在什么环境下测</td><td>测量条件</td><td>Lighthouse 的设备和网络设置</td></tr>
  <tr><td>真实用户的第 75 百分位</td><td>P75</td><td>web-vitals 上报</td></tr>
  <tr><td>功劳算谁的</td><td>归因</td><td>A/B 实验</td></tr>
  <tr><td>还没换的假数据</td><td>占位符 X / Y</td><td>TODO 注释</td></tr></table>`,

  278: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">仓库要让面试官 <b>30 秒</b>内确认：<b>能跑、架构清楚、像工程师写的</b>，而且<b>没有泄露密钥</b></div></div>
<div class="meta"><div class="emo">🏬</div><div class="txt">像<b>店铺橱窗</b>：路人只看一眼。橱窗（README 首屏）摆最好的商品，后仓（代码）要干净，门锁（密钥）不能挂在门上。</div></div>
<h4 class="vt">README 从上到下，越重要越靠前</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#ff6b6b"><b>首屏</b>不滚动也要看到</div><div class="fl-r">一句话介绍 + 在线 Demo + 测试账号 + 动图<em>面试官决定看不看下去</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>架构图</b></div><div class="fl-r">BFF → Spring Boot → MySQL / Redis / pgvector / MQ<em>和简历、面试讲法对上</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>快速开始</b></div><div class="fl-r">docker compose up -d<em>一条命令能跑</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>技术难点</b></div><div class="fl-r">3 条，链接到 docs 里的详细文章</div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>数据与规范</b></div><div class="fl-r">压测报告、评估集、CI 徽章、License</div></div>
  <div class="base"></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ Key 泄露后只删文件</b>历史提交里还在，几分钟就被扫到</div>
  <div class="box right"><b>✅ 先作废再清理</b>作废旧 Key → 新 Key 放环境变量 → filter-repo 清历史 → 查账单</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>仓库门面</td><td>README</td><td>落地页</td></tr>
  <tr><td>主页置顶的仓库</td><td>Pinned repositories</td><td>-</td></tr>
  <tr><td>自动检查代码</td><td>CI</td><td>提交前跑 lint + test</td></tr>
  <tr><td>改写 Git 历史</td><td>git filter-repo</td><td>-</td></tr>
  <tr><td>别人能不能用你的代码</td><td>License</td><td>npm 包的 license 字段</td></tr></table>`,

  279: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M40：把项目写成<b>系统设计文档</b>，每个关键选型都写<b>备选和取舍</b></div></div>
<div class="meta"><div class="emo">📐</div><div class="txt">像<b>装修竣工图</b>：不光画出房子长什么样，还要写清为什么墙在这、水管走哪、出问题去哪关总闸。</div></div>
<h4 class="vt">设计文档的结构</h4>
<div class="tree">
  <div class="tn top">📄 docs/design.md<i>README 里加链接</i></div>
  <div class="tk">
    <div class="tn">需求<i>功能 5 条 + 非功能数字</i></div>
    <div class="tn">容量估算<i>用第 38 周压测数据</i></div>
    <div class="tn">架构 + 数据模型<i>同步链路 / 异步链路</i></div>
    <div class="tn">核心流程<i>问答、入库，含失败处理</i></div>
    <div class="tn shared">ADR × 5<i>背景 / 决策 / 备选 / 取舍 / 后果</i></div>
    <div class="tn">部署图<i>容器、内存上限、备份</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只写决策</b>流式协议：SSE。<br>面试官："为什么不用 WebSocket？"</div>
  <div class="box right"><b>✅ 写清取舍</b>备选 WebSocket；回答只需单向推送，SSE 走普通 HTTP，网关和重连更简单</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>为什么这样选的记录</td><td>ADR 架构决策记录</td><td>技术方案评审纪要</td></tr>
  <tr><td>能扛多少量</td><td>容量估算</td><td>首屏资源预算</td></tr>
  <tr><td>东西实际跑在哪</td><td>部署图</td><td>CDN + 静态服务器的部署说明</td></tr>
  <tr><td>文档处理到哪一步了</td><td>状态机</td><td>请求的 loading / success / error</td></tr></table>`,

  280: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日检验三件事<b>对得上</b>：简历写的、嘴上讲的、仓库里能证明的</div></div>
<div class="meta"><div class="emo">🧩</div><div class="txt">像<b>拼图</b>：简历是盒子上的图，讲法是拼的过程，仓库是拼好的成品。三者对不上，面试官就会起疑。</div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">15'</div><b>白纸回忆</b><span>六模块 + STAR 提纲</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>做下面的题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>翻第 274～279 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>模拟面试</b><span>项目深挖 + 行为面</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>更新简历</b><span>记错题、列占位符</span></div>
</div>
<h4 class="vt">一条证据链，从简历到仓库</h4>
<div class="sock">
  <div class="sk-c">📄 简历上的主线项目第一行<i>独立设计并上线 AI 知识库问答平台</i></div>
  <div class="sk-p">
    <div class="sk">🎤 2 分钟 STAR</div>
    <div class="sk">⛏️ 难点追问 3 层</div>
    <div class="sk future">📁 docs 里的报告<i>数据从这里来</i></div>
  </div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>挑一个项目问到底</td><td>项目深挖</td></tr>
  <tr><td>问经历、动机、协作</td><td>行为面试</td></tr>
  <tr><td>还没换成真实数据的地方</td><td>占位符清单</td></tr></table>`,

  281: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Fiber 把渲染拆成<b>一小块一小块</b>，每 <b>5ms</b> 让出一次；有急事插队时，慢活<b>推倒重来</b></div></div>
<div class="meta"><div class="emo">🧱</div><div class="txt">像<b>搭积木</b>：每搭几块抬头看看有没有人找你。有人敲门（用户输入）就先开门，回来发现图纸变了，积木推倒按新图纸重搭。</div></div>
<h4 class="vt">示例代码的时间线：每格是一个工作单元</h4>
<div class="arr"><span class="al">0ms</span><i>列1</i><i>列2</i><i>列3</i><i class="z">让出</i></div>
<div class="arr"><span class="al">6ms</span><i class="z">丢弃</i><i>输入</i><i class="z">commit</i></div>
<div class="arr"><span class="al">9ms</span><i>列1</i><i>列2</i><i class="z">让出</i><i>列3</i><i>列4</i><i>列5</i><i class="z">让出</i><i>列6</i></div>
<div class="duo">
  <div class="side a"><h4>⏸ 时间片用完</h4><div class="sr">shouldYield() 返回 true</div><div class="sr">保存 workInProgress 指针</div><div class="sr ok">下个宏任务从断点继续</div></div>
  <div class="side b"><h4>🚨 高优先级插队</h4><div class="sr">取消当前任务</div><div class="sr">半成品 Fiber 树丢弃</div><div class="sr bad">高优先级 commit 后从头重来</div></div>
</div>
<h4 class="vt">一次更新的两个阶段</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📥</div><b>调度</b><span>小顶堆 + Lane</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🧮</div><b>render</b><span>可中断，只算不改 DOM</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🖌</div><b>commit</b><span>同步改 DOM，不能停</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔁</div><b>切换树</b><span>root.current = 新树</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一个组件一个工作单元</td><td>Fiber 节点</td><td>-</td></tr>
  <tr><td>屏幕上的和内存里的两棵树</td><td>双缓存 current / workInProgress</td><td>离屏 canvas 画完再贴</td></tr>
  <tr><td>该不该歇一下</td><td>shouldYield（5ms）</td><td>长任务拆分</td></tr>
  <tr><td>按急迫程度排队</td><td>小顶堆 + expirationTime</td><td>-</td></tr>
  <tr><td>更新的优先级位</td><td>Lane 位掩码</td><td>startTransition 标记</td></tr></table>`,

  282: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Hooks 是 Fiber 上<b>按顺序串起来的链表</b>；每次渲染一个<b>新闭包</b>，旧闭包只看得到<b>旧值</b></div></div>
<div class="meta"><div class="emo">📸</div><div class="txt">每次渲染像拍一张<b>照片</b>。定时器手里一直拿着第一张照片，照片上 count 永远是 0，世界变了它也不知道。</div></div>
<h4 class="vt">示例代码里的 Hook 链表（按调用顺序）</h4>
<div class="arr"><span class="al">顺序</span><i>1</i><i>2</i><i>3</i></div>
<div class="arr"><span class="al">Hook</span><i>count</i><i>fixed</i><i>ref</i></div>
<div class="arr"><span class="al">值</span><i>1</i><i>3</i><i class="z">{…}</i></div>
<h4 class="vt">定时器跑了 3 秒</h4>
<div class="traps">
  <div class="trap"><code>setCount(count + 1)</code><b>卡在 1</b><span>闭包里的 count 永远是 0</span></div>
  <div class="trap ok"><code>setFixed(c => c + 1)</code><b>1 → 2 → 3</b><span>基于队列里的最新值</span></div>
  <div class="trap ok"><code>latest.current</code><b>读到最新</b><span>ref 是同一个对象</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ Hook 写在 if 里</b>第二次渲染少调一个，后面全部错位</div>
  <div class="box right"><b>✅ 每次同样顺序调用</b>条件写在 Hook 里面，而不是外面</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>Hook 存在哪</td><td>fiber.memoizedState 链表</td><td>-</td></tr>
  <tr><td>setState 背后的函数</td><td>dispatchSetState</td><td>-</td></tr>
  <tr><td>拿旧照片做事</td><td>闭包陷阱 stale closure</td><td>事件监听里读到旧变量</td></tr>
  <tr><td>基于上一个值算</td><td>函数式更新</td><td>reducer</td></tr>
  <tr><td>永远指向最新值的盒子</td><td>useRef</td><td>实例属性 this.xxx</td></tr></table>`,

  283: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">先给状态<b>分类</b>，再比<b>通知粒度</b>：Context 喊<b>全楼</b>，selector 只敲<b>一家的门</b></div></div>
<div class="meta"><div class="emo">📢</div><div class="txt">Context 像小区<b>大喇叭</b>：谁家快递到了全楼都被吵醒。外部 store + selector 像<b>快递柜短信</b>，只通知收件人。</div></div>
<h4 class="vt">示例代码：流式更新 3 次，各组件渲染次数</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">Context 三个组件</span><i style="width:100%;--c:#ff6b6b"></i><em>各 4 次，不管用没用到消息</em></div>
  <div class="cup"><span class="cup-n">Store Header</span><i style="width:25%;--c:#3ecf8e"></i><em>1 次，只订阅 user</em></div>
  <div class="cup"><span class="cup-n">Store Sidebar</span><i style="width:25%;--c:#3ecf8e"></i><em>1 次，只订阅 sessions</em></div>
  <div class="cup"><span class="cup-n">Store Chat</span><i style="width:100%;--c:#6c8cff"></i><em>4 次，它真的需要</em></div>
</div>
<h4 class="vt">主线项目的状态分家</h4>
<div class="sock">
  <div class="sk-c">🗂 先分类，再选工具<i>不是所有状态都进全局 store</i></div>
  <div class="sk-p">
    <div class="sk">🌐 会话列表、文档<i>React Query</i></div>
    <div class="sk">💬 流式消息<i>Zustand selector</i></div>
    <div class="sk">🎨 主题、当前用户<i>Context</i></div>
  </div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>从接口拉来的数据</td><td>服务端状态</td><td>React Query 的缓存</td></tr>
  <tr><td>只挑我关心的那部分</td><td>selector</td><td>mapStateToProps</td></tr>
  <tr><td>同一屏看到两个版本</td><td>撕裂 tearing</td><td>-</td></tr>
  <tr><td>安全接入外部数据源</td><td>useSyncExternalStore</td><td>-</td></tr>
  <tr><td>只比第一层</td><td>浅比较 shallow</td><td>PureComponent</td></tr></table>`,

  284: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">运行时<b>读的时候记账、写的时候通知</b>；编译时<b>标出动态节点</b>，diff 只看它们</div></div>
<div class="meta"><div class="emo">📒</div><div class="txt">像<b>图书馆借阅登记</b>：谁借过哪本书都记在本子上。书更新了，只通知借过这本书的人，不用全馆广播。</div></div>
<h4 class="vt">依赖存在三层结构里</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>WeakMap</b>原始对象 → 它的依赖表<i>对象被回收，依赖跟着回收</i></div>
  <div class="nb n2"><div class="nl"><b>Map</b>属性名 → 依赖集合<i>"text"、"count"…</i></div>
    <div class="nb n3"><div class="nl"><b>Set</b>读过这个属性的 effect<i>组件渲染函数、computed、watch</i></div></div></div></div></div>
<h4 class="vt">示例代码的四个结论</h4>
<div class="steps">
  <div class="st"><b>1</b>改 text → 重新渲染（track 记下了依赖）</div>
  <div class="st"><b>2</b>ok 变 false 后改 text → 不渲染（执行前清理了旧依赖）</div>
  <div class="st"><b>3</b>改两次 count、读两次 double → 只计算一次（computed 懒 + dirty）</div>
  <div class="st ok"><b>4</b>同步改 3 次 count → 微任务里只更新 1 次（调度器去重）</div>
</div>
<div class="pair"><div class="box wrong"><b>Vue 2：defineProperty</b>新增属性、数组下标检测不到；启动时递归整个对象</div>
  <div class="box right"><b>Vue 3：Proxy</b>增删改查都能拦截；读到嵌套对象时才代理</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>记下谁在读</td><td>track</td><td>订阅 subscribe</td></tr>
  <tr><td>通知读过的人</td><td>trigger</td><td>发布 emit</td></tr>
  <tr><td>动态节点的标签</td><td>PatchFlags</td><td>-</td></tr>
  <tr><td>只收集动态节点的数组</td><td>Block Tree / dynamicChildren</td><td>-</td></tr>
  <tr><td>静态节点只建一次</td><td>静态提升 hoistStatic</td><td>把常量提到组件外</td></tr></table>`,

  285: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">原理题是一条链：<b>状态变化 → 调度 → diff → 布局绘制合成 → 上屏</b>，事件循环决定每步的时机</div></div>
<div class="meta"><div class="emo">🚂</div><div class="txt">像<b>火车过站</b>：每个原理题是一个站。面试官随便点一站，你都要知道它前一站从哪来、后一站去哪。</div></div>
<h4 class="vt">从改状态到上屏</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">✏️</div><b>改状态</b><span>setState / Proxy set</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">⏱</div><b>调度</b><span>批处理、优先级</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔍</div><b>diff</b><span>key + LIS</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">📐</div><b>布局绘制</b><span>重排 / 重绘</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🖥</div><b>合成上屏</b><span>合成线程</span></div>
</div>
<h4 class="vt">示例：abcdefg → abecdhg，中间段在旧列表的位置</h4>
<div class="arr"><span class="al">新</span><i>e</i><i>c</i><i>d</i><i>h</i></div>
<div class="arr"><span class="al">旧位置</span><i class="z">5</i><i>3</i><i>4</i><i class="z">0</i></div>
<div class="traps">
  <div class="trap ok"><code>c、d</code><b>不动</b><span>位置 3、4 递增，是 LIS</span></div>
  <div class="trap"><code>e</code><b>移动</b><span>插到 c 前面</span></div>
  <div class="trap"><code>h / f</code><b>新建 / 卸载</b><span>一共 3 次 DOM 操作</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>重新算位置</td><td>重排 reflow / layout</td><td>-</td></tr>
  <tr><td>重新上色</td><td>重绘 repaint</td><td>-</td></tr>
  <tr><td>只拼图层</td><td>合成 composite</td><td>transform 动画</td></tr>
  <tr><td>不用动的最长一串</td><td>最长递增子序列 LIS</td><td>-</td></tr>
  <tr><td>节点的身份证</td><td>key</td><td>数据库主键</td></tr></table>`,

  286: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M41：<b>只画看得见的</b>（虚拟滚动），<b>一帧只更新一次</b>（rAF 合并），先测基线再优化</div></div>
<div class="meta"><div class="emo">🎞</div><div class="txt">像<b>电影院放映</b>：观众只看得见银幕那一块，不用把整卷胶片铺开；画面一秒换固定几十格，不会因为台词多就换得更快。</div></div>
<h4 class="vt">示例代码的模拟结果</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">全量渲染</span><i style="width:100%;--c:#ff6b6b"></i><em>1000 个消息 DOM</em></div>
  <div class="cup"><span class="cup-n">虚拟滚动</span><i style="width:3%;--c:#3ecf8e"></i><em>14～20 个 DOM</em></div>
  <div class="cup"><span class="cup-n">逐 token 更新</span><i style="width:100%;--c:#ff6b6b"></i><em>400 次渲染</em></div>
  <div class="cup"><span class="cup-n">按帧合并</span><i style="width:32%;--c:#3ecf8e"></i><em>126 次渲染</em></div>
</div>
<h4 class="vt">今天 3 小时的步骤</h4>
<div class="steps">
  <div class="st"><b>1</b>建基线：Lighthouse × 5、web-vitals、Performance 长任务</div>
  <div class="st"><b>2</b>虚拟滚动：预估高度 + ResizeObserver 修正 + 粘底</div>
  <div class="st"><b>3</b>按帧合并：token 进 ref 缓冲，rAF 刷 state，结束时 flush</div>
  <div class="st"><b>4</b>减少重排：contain: content，流式中不读 offsetHeight</div>
  <div class="st"><b>5</b>首屏：Markdown / 高亮库按需加载</div>
  <div class="st ok"><b>6</b>复测并写 docs/perf-frontend.md，更新简历数据</div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>只渲染可视区域</td><td>虚拟滚动 virtualization</td><td>-</td></tr>
  <tr><td>每帧刷一次</td><td>requestAnimationFrame 合并</td><td>-</td></tr>
  <tr><td>自动跟到最新消息</td><td>粘底滚动</td><td>聊天软件的"回到底部"</td></tr>
  <tr><td>输入到画面响应的延迟</td><td>INP</td><td>-</td></tr>
  <tr><td>改之前的数据</td><td>基线 baseline</td><td>-</td></tr></table>`,

  287: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：React 是<b>重新执行 + 调度</b>，Vue 是<b>依赖追踪 + 编译标记</b>，用 M41 把原理和项目<b>连起来讲</b></div></div>
<div class="meta"><div class="emo">🗺</div><div class="txt">像<b>考前画地图</b>：把本周去过的地方按楼层画出来，哪层空着，就是还没走熟的地方。</div></div>
<h4 class="vt">本周知识楼层，从上到下</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#ff6b6b"><b>项目</b>M41</div><div class="fl-r">虚拟滚动 + rAF 合并 + 首屏优化<em>有前后数据</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>串讲</b>第 285 天</div><div class="fl-r">事件循环 → 调度 → diff → 渲染流水线</div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>Vue 3</b>第 284 天</div><div class="fl-r">Proxy + track / trigger、PatchFlags、Block Tree</div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>状态管理</b>第 283 天</div><div class="fl-r">先分类、比粒度、useSyncExternalStore</div></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>React 内核</b>第 281～282 天</div><div class="fl-r">Fiber 链表、Scheduler、Lane、Hooks 链表、闭包</div></div>
  <div class="base"></div>
</div>
<h4 class="vt">今天约 2 小时</h4>
<div class="wk">
  <div class="wd" style="--c:#6c8cff"><b>45 分钟 · 闭卷</b>三张原理图 + 周测 + 找漏<i>不看任何资料</i></div>
  <div class="wd" style="--c:#3ecf8e"><b>40 分钟 · 面试</b>前端深度<i>用 M41 开场</i></div>
  <div class="wd" style="--c:#f5b94a"><b>10 分钟 · 记录</b>错题本<i>规划下周</i></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>源码级追问</td><td>前端深度面试</td></tr>
  <tr><td>把多个原理连起来讲</td><td>串讲题</td></tr>
  <tr><td>合上书自己画</td><td>检索练习</td></tr></table>`,
});
