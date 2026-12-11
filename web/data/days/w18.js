// 第 113～126 天（第 17～18 周：Agent 入门、工具系统）。所有 verified: true 的代码都用 Python 3.12 实际运行过，output 为真实输出；大模型一律用脚本化的 FakeLLM，不联网。
Object.assign(window.DAYS, {
  113: {
    goal: "能说清普通 LLM 调用、写死流程的 Workflow 和 Agent 的区别，并用一个假模型把三种做法跑一遍",
    why: "\"你理解的 Agent 是什么\"几乎是 Agent 岗的第一道面试题；从这周起 YokeAgent 要从\"问答应用\"升级成\"会自己做事的执行平台\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Agent 智能体</td><td>让模型在一个循环里自己决定"下一步调哪个工具、什么时候结束"的程序</td></tr>
<tr><td>Tool Calling 工具调用</td><td>模型不直接回答，而是返回"我要调 get_weather，参数是 city=武汉"，由你的代码去执行（第 10 周学过）</td></tr>
<tr><td>Workflow 工作流</td><td>步骤由开发者写死，模型只是其中的一个或几个节点，比如"先检索再总结"</td></tr>
<tr><td>控制流</td><td>"下一步做什么"由谁决定。写死在代码里是 Workflow，交给模型决定是 Agent</td></tr>
<tr><td>Agent Runtime</td><td>跑 Agent 循环的那层基础设施：调模型、执行工具、记录步骤、决定何时停止</td></tr>
<tr><td>停止条件</td><td>循环什么时候结束：模型给出最终回答、步数用完、预算用完、超时、检测到死循环</td></tr>
</table>
<p><b>结论</b>：区别不在于"用没用工具"，而在于<b>控制流在谁手里</b>。普通调用是一次函数调用；Workflow 是开发者把步骤写死；Agent 是把"下一步做什么"交给模型，程序只负责执行和兜底。</p>
<p><b>1. 三种做法放在一起看（今天的代码就是这三段）</b></p>
<table>
<tr><th></th><th>普通调用</th><th>Workflow</th><th>Agent</th></tr>
<tr><td>模型调用次数</td><td>固定 1 次</td><td>固定 N 次（代码里写死）</td><td>不固定，模型决定</td></tr>
<tr><td>能拿到外部数据吗</td><td>不能，只能凭训练数据猜</td><td>能，但只能走预设的路</td><td>能，路线自己选</td></tr>
<tr><td>可预测性</td><td>最高</td><td>高，好测试</td><td>低，同一问题可能走不同路线</td></tr>
<tr><td>成本和时延</td><td>最低</td><td>可预估</td><td>上不封顶，必须设上限</td></tr>
<tr><td>典型场景</td><td>翻译、改写、分类</td><td>RAG 问答、固定审批流</td><td>排查故障、写代码、跨系统办事</td></tr>
</table>
<p>代码第 2 段的问题在于：开发者提前决定了"先查天气"。如果用户问的是"团建要不要改期"，真正该先查的是<b>日程</b>，Workflow 想不到；第 3 段 Agent 自己先查日程、再查天气，步数也是它决定的。</p>
<p><b>2. Agent 的四个组成部分</b></p>
<ul>
<li><b>模型</b>：负责"想"，决定下一步。</li>
<li><b>工具</b>：负责"做"，查数据库、调 API、读文件。工具的说明书（JSON Schema）写得好不好，直接决定模型会不会用。</li>
<li><b>上下文 / 记忆</b>：messages 列表，装着用户问题、每一步的工具调用和结果。模型每次都靠它知道"做到哪了"。</li>
<li><b>循环和停止条件</b>：Runtime 的核心。模型可能永远不停、可能反复调同一个工具，所以工程上的重点是<b>什么时候让它停</b>。</li>
</ul>
<p><b>3. 用前端的话理解</b>：普通调用像一次 <code>fetch</code>；Workflow 像写死的 <code>await a(); await b();</code> 链；Agent 像一个 <code>while</code> 循环，每一轮服务端告诉你"下一步调哪个接口"，你照做并把结果带回去，直到服务端说"结束"。你写的那层循环就是 Runtime。</p>
<p><b>4. 什么时候不该用 Agent</b>：步骤固定、能写成流程图的需求（比如"上传文档 → 切片 → 入库"），用 Workflow 更便宜、更稳、更好测。Anthropic 的 Building effective agents 一文也是这个建议：先用最简单的方案，只有步骤真的无法预先确定时才上 Agent。面试里能主动说出这一点，比只会夸 Agent 加分。</p>
<p><b>5. Agent 带来的新问题（这两周要解决的）</b></p>
<ul>
<li>不停：模型一直调工具不交卷，要有<b>步数上限、token 预算、总超时</b>（第 116 天）。</li>
<li>乱调：调不存在的工具、参数写错、同一调用反复来，要<b>把错误回传</b>并做<b>死循环检测</b>（第 117 天）。</li>
<li>乱做：删库、退款这类操作不能由模型说了算，要<b>工具分级 + 人工确认</b>（第 123 天）。</li>
</ul>
<p><b>在 YokeAgent 里</b>：第 16 周上线的知识库问答是 Workflow（检索 → 拼提示词 → 生成）。从 M17 开始，YokeAgent 有了 run / step 的概念：一次任务是一个 run，模型的每次决定和工具调用是一个 step，全部写进数据库，前端可以回放 Agent 每一步做了什么。</p>
<p><b>面试这样答：</b>我区分 Agent 和普通调用的标准是控制流在谁手里。普通调用是一问一答；Workflow 是开发者把步骤写死，模型只做其中一环；Agent 是模型在循环里根据工具结果决定下一步调什么、什么时候结束。它适合步数事先不确定的任务，代价是不可预测、成本上不封顶，所以 Runtime 必须有步数、预算、超时和死循环检测。步骤能画成固定流程图的需求，我会优先用 Workflow。</p>`,
    code: {"file":"day113_llm_vs_agent.py","verified":true,"src":"# 同一个需求，三种做法：普通 LLM 调用 / 写死流程的工具调用 / Agent 循环\nimport json\n\ndef call(i: int, name: str, args: dict) -> dict:  # 构造 OpenAI 格式的 tool_call\n    return {\"id\": f\"call_{i}\", \"type\": \"function\",\n            \"function\": {\"name\": name, \"arguments\": json.dumps(args, ensure_ascii=False)}}\n\nclass FakeLLM:\n    \"\"\"按脚本依次返回固定回复，代替真实大模型（不联网、输出确定）\"\"\"\n    def __init__(self, script: list[dict]):\n        self.script, self.calls = script, 0\n    def chat(self, messages: list[dict]) -> dict:\n        reply = self.script[self.calls]\n        self.calls += 1\n        return {\"role\": \"assistant\", \"content\": reply.get(\"content\"), \"tool_calls\": reply.get(\"tool_calls\")}\n\nTOOLS = {\n    \"get_weather\": lambda city: {\"city\": city, \"weather\": \"小雨\", \"temp\": 12},\n    \"list_events\": lambda date: [{\"time\": \"15:00\", \"title\": \"户外团建\"}],\n}\nQUESTION = \"明天下午的户外团建要不要改期？\"\n\n# 1. 普通 LLM 调用：一问一答，模型拿不到真实数据，只能凭感觉回答\nllm = FakeLLM([{\"content\": \"建议看看天气预报再决定。\"}])\nprint(\"[普通调用]\", llm.chat([{\"role\": \"user\", \"content\": QUESTION}])[\"content\"], \"| 调用次数\", llm.calls)\n\n# 2. 写死流程：开发者决定\"先查天气，再总结\"，步数固定为 2\nllm = FakeLLM([{\"tool_calls\": [call(1, \"get_weather\", {\"city\": \"武汉\"})]},\n               {\"content\": \"明天小雨 12 度，建议改期。\"}])\nmsgs = [{\"role\": \"user\", \"content\": QUESTION}]\nfirst = llm.chat(msgs)\ntc = first[\"tool_calls\"][0]\nresult = TOOLS[tc[\"function\"][\"name\"]](**json.loads(tc[\"function\"][\"arguments\"]))\nmsgs += [first, {\"role\": \"tool\", \"tool_call_id\": tc[\"id\"], \"content\": json.dumps(result, ensure_ascii=False)}]\nprint(\"[写死流程]\", llm.chat(msgs)[\"content\"], \"| 调用次数\", llm.calls)\n\n# 3. Agent：循环由模型决定下一步，直到它不再调用工具（这里模型自己决定先查日程、再查天气）\ndef run_agent(llm: FakeLLM, question: str, max_steps: int = 5) -> str:\n    msgs = [{\"role\": \"user\", \"content\": question}]\n    for step in range(1, max_steps + 1):\n        reply = llm.chat(msgs)\n        msgs.append(reply)\n        if not reply[\"tool_calls\"]:  # 没有工具调用 = 模型认为可以交卷了\n            return reply[\"content\"]\n        for tc in reply[\"tool_calls\"]:\n            name, args = tc[\"function\"][\"name\"], json.loads(tc[\"function\"][\"arguments\"])\n            out = TOOLS[name](**args)\n            print(f\"  第 {step} 步 -> {name}({args}) = {out}\")\n            msgs.append({\"role\": \"tool\", \"tool_call_id\": tc[\"id\"], \"content\": json.dumps(out, ensure_ascii=False)})\n    return \"达到步数上限\"\n\nllm = FakeLLM([{\"tool_calls\": [call(1, \"list_events\", {\"date\": \"明天\"})]},\n               {\"tool_calls\": [call(2, \"get_weather\", {\"city\": \"武汉\"})]},\n               {\"content\": \"明天 15:00 有户外团建，但武汉小雨 12 度，建议改到室内或改期。\"}])\nprint(\"[Agent]\")\nanswer = run_agent(llm, QUESTION)\nprint(\"[Agent]\", answer, \"| 调用次数\", llm.calls)","run":"python day113_llm_vs_agent.py","output":"[普通调用] 建议看看天气预报再决定。 | 调用次数 1\n[写死流程] 明天小雨 12 度，建议改期。 | 调用次数 2\n[Agent]\n  第 1 步 -> list_events({'date': '明天'}) = [{'time': '15:00', 'title': '户外团建'}]\n  第 2 步 -> get_weather({'city': '武汉'}) = {'city': '武汉', 'weather': '小雨', 'temp': 12}\n[Agent] 明天 15:00 有户外团建，但武汉小雨 12 度，建议改到室内或改期。 | 调用次数 3"},
    quiz: [
      {"code":"# 运行今天的代码，第 3 段 Agent 跑完后\nprint(llm.calls)","opts":["1","2","3"],"ans":2,"explain":"模型先要 list_events，再要 get_weather，第 3 次给出最终回答，一共调用 3 次。"},
      {"code":"下面哪个描述最能区分 Agent 和 Workflow？","opts":["Agent 用了工具调用，Workflow 没用","下一步做什么由模型决定还是由代码写死","Agent 用的模型更大"],"ans":1,"explain":"Workflow 也可以调工具，区别在控制流：Agent 把\"下一步\"交给模型。"},
      {"code":"需求：用户上传 PDF 后，切片、向量化、入库，完成后发通知。用什么实现最合适？","opts":["Agent，让模型决定先做什么","Workflow / 异步任务，步骤写死","普通单次 LLM 调用"],"ans":1,"explain":"步骤固定且可预知，用流程或任务队列更便宜、更稳、更好测，不需要模型做决定。"},
      {"code":"Agent 循环里，模型返回的消息没有 tool_calls，意味着？","opts":["出错了，需要重试","模型认为可以给出最终回答，循环结束","需要再调用一次模型确认"],"ans":1,"explain":"最小 Agent 循环的正常结束条件就是\"这一轮没有工具调用\"。"},
    ],
    recall: [
      ["Agent 和普通 LLM 调用的本质区别？","控制流在谁手里：普通调用一问一答，Workflow 由代码写死步骤，Agent 由模型在循环里决定下一步和何时结束。"],
      ["Agent 由哪几部分组成？","模型（决策）、工具（执行）、上下文 / 记忆（状态）、循环和停止条件（Runtime）。"],
      ["什么时候不用 Agent？","步骤固定、能画成流程图的需求用 Workflow，更便宜、稳定、好测；只有步数事先无法确定时才上 Agent。"],
    ],
    task: `在 <code>yoke-agent/playground/day113/</code> 运行今天的代码，然后：① 给 <code>TOOLS</code> 加一个 <code>book_room(date)</code>（预订室内会议室）；② 改第 3 段的 FakeLLM 脚本，让 Agent 在查完天气后调用 <code>book_room</code>，最后回答"已改到室内"；③ 在 README 里用 3 句话写出"这个需求为什么用 Workflow 写会很别扭"。交付：代码 + 运行输出 + 3 句话。`,
    ai: "我今天学了 Agent、Workflow 和普通 LLM 调用的区别，下面是我的理解（粘贴你的 3 句话总结）。请你扮演 Agent 岗面试官：先问我\"你怎么定义 Agent\"，再给我 3 个具体需求让我判断该用 Workflow 还是 Agent 并说理由。一次只问一个，等我回答后再点评哪里说得不准，不要直接给标准答案。",
  },

  114: {
    goal: "能讲清 ReAct 的 Thought → Action → Observation 循环，手写一个文本版 ReAct 解析器，并说出它和原生 Function Calling 的关系",
    why: "ReAct 是几乎所有 Agent 框架的思想源头，面试常问\"ReAct 是什么、和 CoT 有什么区别、现在还用文本格式吗\"",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr>\n<tr><td>ReAct</td><td>Reasoning + Acting：让模型\"想一步、做一步、看结果\"，交替进行，2022 年 Yao 等人的论文提出</td></tr>\n<tr><td>Thought</td><td>模型写下的思考：现在知道什么、还缺什么、下一步干嘛</td></tr>\n<tr><td>Action / Action Input</td><td>模型决定调用的工具名和参数</td></tr>\n<tr><td>Observation</td><td>程序执行工具后得到的结果，拼回提示词让模型继续</td></tr>\n<tr><td>scratchpad 草稿区</td><td>前面所有轮次的 Thought / Action / Observation 累积成的文本，每轮都带给模型</td></tr>\n<tr><td>stop sequence</td><td>调用 API 时传的 stop 参数，模型生成到这个字符串就停</td></tr>\n<tr><td>CoT 思维链</td><td>只让模型一步步推理，不调用任何工具</td></tr>\n</table>\n<p><b>结论</b>：ReAct = <b>想（Thought）→ 做（Action）→ 看（Observation）</b>，循环到模型输出 Final Answer。它最早是用纯文本格式实现的，现在主流模型都有原生的 tool_calls，但\"思考、行动、观察\"这个循环结构没变，所有 Agent Runtime 都是它的变体。</p>\n<p><b>1. 为什么要\"想\"和\"做\"交替</b></p>\n<table>\n<tr><th>做法</th><th>做什么</th><th>问题</th></tr>\n<tr><td>只想（CoT）</td><td>一口气推理出答案</td><td>没有外部数据，事实容易编，算错了也不知道</td></tr>\n<tr><td>只做（Act-only）</td><td>直接连续调工具</td><td>不写思考，容易漫无目的地调用，出错后不会调整计划</td></tr>\n<tr><td>ReAct</td><td>每一步先写思考，再行动，再根据结果修正</td><td>步数多、token 多，但准确率和可解释性明显更好</td></tr>\n</table>\n<p><b>2. 文本版 ReAct 是怎么跑起来的（今天的代码）</b></p>\n<ol>\n<li>系统提示词规定输出格式：Thought / Action / Action Input，或者 Thought / Final Answer。</li>\n<li>调用模型时传 <code>stop=[\"\\nObservation:\"]</code>（代码里的写法），模型写完 Action Input 就停。</li>\n<li>程序用正则把工具名和参数解析出来，执行工具，把结果写成 <code>Observation: ...</code> 追加到草稿区。</li>\n<li>带着更长的草稿区再调一次模型，直到出现 Final Answer。</li>\n</ol>\n<p><b>3. stop 参数为什么关键</b>：代码第 2 轮，假模型\"自作主张\"写了一行 <code>Observation: 30000</code>，这是它编的结果。如果不截断，程序会把 30000 当成真实观察，后面全错。有了 stop，这行被切掉，程序真正执行 calc 得到 35988。<b>工具结果只能由程序写，不能由模型写</b>，这是 ReAct 的安全底线。</p>\n<p><b>4. 文本版的坑</b></p>\n<ul>\n<li><b>格式不稳</b>：模型可能写成 \"Action：search\"（中文冒号）、参数不是合法 JSON、一次写两个 Action。解析失败时要把\"格式错误\"作为 Observation 回传，让模型改，不要直接抛异常。</li>\n<li><b>上下文越滚越长</b>：草稿区每轮都在变长，第 124 天会讲怎么裁剪。</li>\n<li><b>思考内容泄露</b>：Thought 里可能有内部推理、甚至提示词内容，不要原样展示给终端用户。</li>\n</ul>\n<p><b>5. 现在怎么做：原生 Function Calling</b></p>\n<pre>{\"role\": \"assistant\", \"content\": \"需要先查付费租户数\",          ← 相当于 Thought（可能为空）\n \"tool_calls\": [{\"id\": \"call_1\", \"type\": \"function\",\n   \"function\": {\"name\": \"search\", \"arguments\": \"{\\\"query\\\": \\\"付费租户数\\\"}\"}}]}   ← Action\n{\"role\": \"tool\", \"tool_call_id\": \"call_1\", \"content\": \"付费租户 12 个\"}               ← Observation</pre>\n<p>模型经过专门训练，直接输出结构化的 tool_calls，不用正则解析，还支持一轮并行调用多个工具。推理模型（如 o 系列、DeepSeek-R1 一类）的\"思考\"放在单独的推理字段里，甚至不返回给你。所以面试时要说清：<b>文本格式已经过时，ReAct 的循环结构仍是主流</b>。没有原生工具调用能力的小模型或本地模型，才需要文本版兜底。</p>\n<p><b>前端类比</b>：文本版 ReAct 像从 HTML 里用正则抠数据，原生 tool_calls 像后端直接给你 JSON 接口。</p>\n<p><b>在 YokeAgent 里</b>：用原生 tool_calls，但每个 step 仍按 ReAct 三段存：<code>thought</code>（assistant 的 content）、<code>action</code>（工具名 + 参数）、<code>observation</code>（工具结果）。前端的执行时间线就按这三段渲染，排查问题时一眼能看出模型是\"想错了\"还是\"工具返回错了\"。</p>\n<p><b>面试这样答：</b>ReAct 是让模型交替进行推理和行动：先写思考，再调用工具，程序执行后把结果作为观察喂回去，循环到给出最终答案。相比只推理的 CoT，它能拿到外部事实并根据结果修正计划。早期用文本格式加 stop 序列实现，stop 是为了防止模型自己编造观察结果；现在主流用原生 tool_calls，结构化输出、支持并行调用，但\"思考、行动、观察\"的循环结构没变，我在 YokeAgent 里也按这三段记录每一步。</p>",
    code: {"file":"day114_react.py","verified":true,"src":"# ReAct（文本版）：模型输出 Thought / Action / Action Input，程序解析后执行工具，把 Observation 拼回去\nimport json\nimport re\n\nPROMPT = \"\"\"回答问题，可用工具：search(query)、calc(expr)。\n严格按格式输出：\nThought: 你的思考\nAction: 工具名\nAction Input: JSON 参数\n（程序会把工具结果以 Observation: 追加给你）\n得到答案后输出：\nThought: ...\nFinal Answer: 最终答案\"\"\"\n\nSCRIPT = [  # FakeLLM 每一轮的原始文本输出\n    'Thought: 需要先知道 YokeAgent 有几个付费租户\\nAction: search\\nAction Input: {\"query\": \"付费租户数\"}',\n    'Thought: 有 12 个租户，每个月费 2999 元，算一下月收入\\nAction: calc\\nAction Input: {\"expr\": \"12 * 2999\"}\\nObservation: 30000',\n    \"Thought: 已经算出来了\\nFinal Answer: 月收入 35988 元\",\n]\n\ndef fake_llm(prompt: str, turn: int, stop: list[str]) -> str:\n    text = SCRIPT[turn]\n    for s in stop:  # 模拟 API 的 stop 参数：遇到 \"Observation:\" 就截断，防止模型自己编工具结果\n        text = text.split(s)[0]\n    return text.rstrip()\n\nTOOLS = {\n    \"search\": lambda query: \"付费租户 12 个，月费 2999 元/租户\",\n    \"calc\": lambda expr: str(eval(expr, {\"__builtins__\": {}})),  # 演示用，生产环境禁止 eval\n}\nACTION_RE = re.compile(r\"Action:\\s*(\\w+)\\s*\\nAction Input:\\s*(\\{.*\\})\", re.S)\n\ndef react(question: str, max_turns: int = 5) -> str:\n    scratchpad = \"\"  # 每一轮的 Thought / Action / Observation 都累积在这里\n    for turn in range(max_turns):\n        out = fake_llm(f\"{PROMPT}\\nQuestion: {question}\\n{scratchpad}\", turn, stop=[\"\\nObservation:\"])\n        print(f\"--- 第 {turn + 1} 轮模型输出 ---\\n{out}\")\n        if \"Final Answer:\" in out:\n            return out.split(\"Final Answer:\")[1].strip()\n        m = ACTION_RE.search(out)\n        if not m:  # 格式不对也要回传给模型，而不是直接崩\n            obs = \"格式错误：缺少 Action / Action Input\"\n        else:\n            obs = TOOLS[m.group(1)](**json.loads(m.group(2)))\n        print(f\"Observation: {obs}\")\n        scratchpad += f\"{out}\\nObservation: {obs}\\n\"\n    return \"超过最大轮数\"\n\nprint(\"答案:\", react(\"YokeAgent 现在一个月收入多少？\"))","run":"python day114_react.py","output":"--- 第 1 轮模型输出 ---\nThought: 需要先知道 YokeAgent 有几个付费租户\nAction: search\nAction Input: {\"query\": \"付费租户数\"}\nObservation: 付费租户 12 个，月费 2999 元/租户\n--- 第 2 轮模型输出 ---\nThought: 有 12 个租户，每个月费 2999 元，算一下月收入\nAction: calc\nAction Input: {\"expr\": \"12 * 2999\"}\nObservation: 35988\n--- 第 3 轮模型输出 ---\nThought: 已经算出来了\nFinal Answer: 月收入 35988 元\n答案: 月收入 35988 元"},
    quiz: [
      {"code":"# 运行今天的代码，第 2 轮模型原始文本里写了 \"Observation: 30000\"\n# 程序打印出来的第 2 个 Observation 是？","opts":["30000","35988","格式错误：缺少 Action / Action Input"],"ans":1,"explain":"stop 参数把模型自己编的 Observation 截掉了，程序真正执行 calc(\"12 * 2999\") 得到 35988。"},
      {"code":"文本版 ReAct 调模型时传 stop=[\"\\nObservation:\"]，主要目的是？","opts":["减少输出 token 省钱","防止模型自己编造工具结果","让模型输出更快"],"ans":1,"explain":"工具结果只能由程序执行后写入，模型写的 Observation 是幻觉。"},
      {"code":"ReAct 和 CoT（思维链）最大的区别？","opts":["ReAct 不需要推理","ReAct 在推理之间插入真实的工具调用和观察","CoT 只能用于数学题"],"ans":1,"explain":"CoT 只想不做，ReAct 想和做交替，能用外部事实修正推理。"},
      {"code":"2026 年做一个生产级 Agent，工具调用一般怎么实现？","opts":["让模型输出 Thought/Action 文本再用正则解析","用模型原生的 tool_calls 结构化输出","让模型直接返回 Python 代码再 eval"],"ans":1,"explain":"原生工具调用是结构化 JSON，模型专门训练过，稳定且支持并行调用；文本版只给不支持工具调用的模型兜底。"},
    ],
    recall: [
      ["ReAct 是什么？","推理和行动交替：Thought 写思考 → Action 调工具 → Observation 拿结果，循环到 Final Answer。"],
      ["文本版 ReAct 的 stop 序列有什么用？","让模型写完 Action 就停，防止它自己编造 Observation；工具结果只能由程序写入。"],
      ["现在还用文本格式的 ReAct 吗？","主流用原生 tool_calls，结构化、可并行；但思考 → 行动 → 观察的循环结构仍是所有 Agent Runtime 的基础。"],
    ],
    task: `运行今天的代码，然后：① 把 SCRIPT 第 1 轮的 <code>Action: search</code> 改成 <code>Action：search</code>（中文冒号），观察程序怎么处理；② 让解析器兼容中英文冒号；③ 加一个保护：如果模型在一轮里写了两个 Action，只执行第一个，并在 Observation 里提醒"一次只能调用一个工具"。交付：改后的代码和 3 种情况的运行输出。`,
    ai: "我今天手写了一个文本版 ReAct 解析器（粘贴代码）。请你扮演面试官，围绕 ReAct 连环追问：它和 CoT、Act-only 的区别；stop 序列的作用；文本版和原生 Function Calling 各自的问题。一次只问一个问题，我回答后先指出不准确的地方再追问，不要直接给我答案。",
  },

  115: {
    goal: "不用任何框架，手写一个能处理多轮、并行工具调用的最小 Agent Loop，消息格式和 OpenAI 接口一致",
    why: "\"手写一个 Agent 主循环\"是 Agent 岗的高频手撕题；M17 的 Runtime 就是在今天这 20 行循环上加停止条件和持久化",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr>\n<tr><td>messages</td><td>对话历史列表，每条有 role：system / user / assistant / tool。模型没有记忆，每次都要把整个列表发过去</td></tr>\n<tr><td>tools 参数</td><td>调用模型时附带的工具说明书列表（名字、描述、参数 JSON Schema）</td></tr>\n<tr><td>tool_calls</td><td>assistant 消息里的字段，一个数组，每项包含 id、工具名、arguments</td></tr>\n<tr><td>arguments</td><td>工具参数，注意是 <b>JSON 字符串</b>，不是对象，要自己 json.loads</td></tr>\n<tr><td>tool 消息</td><td>role 为 tool 的消息，带 tool_call_id，告诉模型\"这是哪一次调用的结果\"</td></tr>\n<tr><td>并行工具调用</td><td>模型在一轮里返回多个 tool_calls，程序全部执行完再一起回填</td></tr>\n<tr><td>finish_reason</td><td>模型这一轮为什么停：stop 是正常回答完，tool_calls 是要调工具，length 是被 max_tokens 截断</td></tr>\n</table>\n<p><b>结论</b>：最小 Agent Loop 只有一句话：<b>调模型 → 有 tool_calls 就逐个执行并回填 tool 消息 → 再调模型，直到这一轮没有 tool_calls</b>。难点不在循环本身，在于消息格式的几条硬规则。</p>\n<p><b>1. 主循环骨架</b></p>\n<pre>while True:\n    reply = llm.chat(messages, tools)\n    messages.append(reply)                      # ① 先追加 assistant 消息\n    if not reply.tool_calls:\n        return reply.content                    # ② 没有工具调用 = 最终回答\n    for call in reply.tool_calls:               # ③ 一轮可能有多个调用\n        result = TOOLS[call.name](**json.loads(call.arguments))\n        messages.append({\"role\": \"tool\", \"tool_call_id\": call.id, \"content\": str(result)})</pre>\n<p><b>2. 消息格式的四条硬规则（违反了真实 API 会直接报 400）</b></p>\n<ul>\n<li><b>顺序</b>：带 tool_calls 的 assistant 消息必须先进列表，紧跟着它的才是 tool 消息。</li>\n<li><b>一一对应</b>：assistant 里有几个 tool_call id，后面就要有几条 tool 消息，id 一个都不能少。工具执行失败也要回一条（内容写错误信息），不能跳过。</li>\n<li><b>content 是字符串</b>：工具返回 dict 时要 json.dumps，中文加 <code>ensure_ascii=False</code>，否则变成一串 \\u 转义，既难读又多花 token。</li>\n<li><b>arguments 要解析</b>：它是模型生成的字符串，可能不是合法 JSON，第 117 天专门处理。</li>\n</ul>\n<p><b>3. 看懂代码最后一行输出 [2, 4, 7]</b>：这是每次调用模型时 messages 的长度。第 1 次只有 system + user；第 2 次多了 assistant + 1 条 tool；第 3 次又多了 assistant + 2 条 tool（并行调用）。说明两件事：</p>\n<ul>\n<li>大模型 API 是<b>无状态</b>的，历史每轮全量重发，像前端每次请求都带上完整的 Redux state。</li>\n<li>总 token 消耗随步数近似<b>平方增长</b>：第 n 步要发前面所有内容。这就是为什么后面要做预算和裁剪，也是为什么 Prompt 缓存（第 11 周学过）对 Agent 特别省钱：前缀不变的部分可以命中缓存。</li>\n</ul>\n<p><b>4. 并行工具调用怎么执行</b>：模型一轮返回多个调用，说明它认为这些调用互不依赖。今天的代码顺序执行；工程上可以用 <code>asyncio.gather</code> 并发执行，但回填顺序要和 tool_calls 的顺序保持一致，方便日志和回放。<b>有副作用的写操作</b>不要并发，避免互相影响。</p>\n<p><b>5. 真实 SDK 的写法（参考，YokeAgent 的模型网关已经封装过一层）</b></p>\n<pre>resp = client.chat.completions.create(model=MODEL, messages=messages, tools=SCHEMAS)\nmsg = resp.choices[0].message\nmessages.append(msg.model_dump(exclude_none=True))     # SDK 返回的是对象，存之前转 dict\nif resp.choices[0].finish_reason == \"length\":           # 被截断：tool_calls 可能不完整，不能执行\n    ...</pre>\n<p><b>6. 今天故意没做的事</b>：循环是 <code>while True</code>，没有步数上限、预算和超时，模型不停就永远不停；工具名不存在会 KeyError 崩掉。这些是明天和后天的内容。</p>\n<p><b>在 YokeAgent 里</b>：这段循环就是 <code>AgentRunner.run()</code> 的核心。模型调用走第 11 周的模型网关，工具从第 18 周的 Tool Registry 里取，每轮的 assistant 和 tool 消息会写进 steps 表，前端靠 tool_call_id 把\"调用\"和\"结果\"画在同一张卡片上。</p>\n<p><b>面试这样答：</b>Agent 主循环是：带着 messages 和 tools 调模型，把 assistant 消息追加进历史；如果有 tool_calls，就逐个解析 arguments、执行工具，用 tool_call_id 把结果作为 tool 消息回填，再调模型；没有 tool_calls 就返回最终回答。要注意 assistant 消息必须先于 tool 消息、每个调用 id 都要有结果、内容是字符串。因为 API 无状态，历史每轮全量重发，token 随步数近似平方增长，所以生产环境一定要加步数、预算、超时和上下文裁剪。</p>",
    code: {"file":"day115_agent_loop.py","verified":true,"src":"# 手写 Agent Loop（上）：最小循环 = 调模型 → 有 tool_calls 就执行 → 结果回填 → 再调模型\nimport json\nfrom typing import Callable\n\ndef tc(i: int, name: str, **args) -> dict:\n    return {\"id\": f\"call_{i}\", \"type\": \"function\", \"function\": {\"name\": name, \"arguments\": json.dumps(args)}}\n\nclass FakeLLM:\n    \"\"\"脚本化假模型：第 n 次调用返回 script[n]，并记录每次收到了几条消息\"\"\"\n    def __init__(self, script: list[dict]):\n        self.script, self.seen = script, []\n    def chat(self, messages: list[dict], tools: list[dict]) -> dict:\n        self.seen.append(len(messages))\n        r = self.script[len(self.seen) - 1]\n        return {\"role\": \"assistant\", \"content\": r.get(\"content\"), \"tool_calls\": r.get(\"tool_calls\", [])}\n\n# 工具实现 + 给模型看的说明书（JSON Schema），明天开始自动生成\ndef get_order(order_id: str) -> dict:\n    return {\"order_id\": order_id, \"status\": \"已发货\", \"carrier\": \"顺丰\"}\ndef track(carrier: str, order_id: str) -> dict:\n    return {\"location\": \"武汉转运中心\", \"eta\": \"明天\"}\nTOOLS: dict[str, Callable] = {\"get_order\": get_order, \"track\": track}\nSCHEMAS = [{\"type\": \"function\", \"function\": {\"name\": n, \"parameters\": {\"type\": \"object\"}}} for n in TOOLS]\n\ndef run(llm: FakeLLM, user: str) -> list[dict]:\n    messages = [{\"role\": \"system\", \"content\": \"你是电商客服 Agent\"}, {\"role\": \"user\", \"content\": user}]\n    while True:  # 今天先不设上限，明天补上步数、预算和超时\n        reply = llm.chat(messages, SCHEMAS)\n        messages.append(reply)  # 先追加 assistant 消息，再追加对应的 tool 消息，顺序不能反\n        if not reply[\"tool_calls\"]:\n            return messages\n        for call in reply[\"tool_calls\"]:  # 一轮可能有多个调用（并行工具调用）\n            fn = TOOLS[call[\"function\"][\"name\"]]\n            result = fn(**json.loads(call[\"function\"][\"arguments\"]))\n            messages.append({\"role\": \"tool\", \"tool_call_id\": call[\"id\"],  # 用 id 对上是哪一次调用\n                             \"content\": json.dumps(result, ensure_ascii=False)})\n\nllm = FakeLLM([\n    {\"tool_calls\": [tc(1, \"get_order\", order_id=\"A1001\")]},\n    {\"tool_calls\": [tc(2, \"track\", carrier=\"顺丰\", order_id=\"A1001\"), tc(3, \"get_order\", order_id=\"A1002\")]},\n    {\"content\": \"A1001 已到武汉转运中心，预计明天送达；A1002 也已发货。\"},\n])\nhistory = run(llm, \"我的 A1001 和 A1002 到哪了？\")\nfor m in history:\n    calls = [f'{c[\"function\"][\"name\"]}#{c[\"id\"]}' for c in m.get(\"tool_calls\") or []]\n    body = m.get(\"content\") if not calls else \"调用 \" + \", \".join(calls)\n    print(f'{m[\"role\"]:9} {m.get(\"tool_call_id\", \"\"):7} {body}')\nprint(\"模型调用次数:\", len(llm.seen), \"| 每次输入的消息条数:\", llm.seen)","run":"python day115_agent_loop.py","output":"system            你是电商客服 Agent\nuser              我的 A1001 和 A1002 到哪了？\nassistant         调用 get_order#call_1\ntool      call_1  {\"order_id\": \"A1001\", \"status\": \"已发货\", \"carrier\": \"顺丰\"}\nassistant         调用 track#call_2, get_order#call_3\ntool      call_2  {\"location\": \"武汉转运中心\", \"eta\": \"明天\"}\ntool      call_3  {\"order_id\": \"A1002\", \"status\": \"已发货\", \"carrier\": \"顺丰\"}\nassistant         A1001 已到武汉转运中心，预计明天送达；A1002 也已发货。\n模型调用次数: 3 | 每次输入的消息条数: [2, 4, 7]"},
    quiz: [
      {"code":"# 运行今天的代码\nprint(llm.seen)","opts":["[2, 3, 4]","[2, 4, 7]","[2, 4, 6]"],"ans":1,"explain":"第 2 次调用前多了 assistant + 1 条 tool；第 3 次前又多了 assistant + 2 条 tool（并行调用），所以是 2、4、7。"},
      {"code":"assistant 消息里有 2 个 tool_calls，其中一个工具执行抛异常了，正确做法？","opts":["只回填成功的那条 tool 消息","两条都回填，失败的那条 content 写错误信息","整个 run 直接报错退出"],"ans":1,"explain":"每个 tool_call id 都必须有对应的 tool 消息，否则真实 API 会报 400；错误信息本身也是模型修正的依据。"},
      {"code":"call[\"function\"][\"arguments\"] 的类型是？","opts":["dict","str（JSON 字符串）","list"],"ans":1,"explain":"arguments 是模型生成的 JSON 字符串，要 json.loads，而且可能不合法，要做容错。"},
      {"code":"为什么 Agent 跑 10 步的 token 消耗远大于\"单步消耗 × 10\"？","opts":["模型每步都变慢","API 无状态，每步都要重发前面全部历史","工具结果会被重复执行"],"ans":1,"explain":"第 n 步要发前 n-1 步的所有消息，总量近似平方增长，所以要做预算和裁剪。"},
    ],
    recall: [
      ["最小 Agent Loop 怎么写？","调模型 → 追加 assistant 消息 → 有 tool_calls 就执行并按 tool_call_id 回填 tool 消息 → 再调模型；没有 tool_calls 时返回回答。"],
      ["回填工具结果有哪几条硬规则？","assistant 消息在前；每个 tool_call id 都有一条 tool 消息（失败也要回）；content 是字符串；arguments 要解析且可能不合法。"],
    ],
    task: `运行今天的代码，然后：① 把工具改成 <code>async def</code>，同一轮的多个 tool_calls 用 <code>asyncio.gather</code> 并发执行，回填顺序保持和 tool_calls 一致；② 给每条 tool 消息额外记一个 <code>step</code> 序号，最后打印成一张"第几步 / 调了什么 / 结果"的表；③ 回答：如果 track 依赖 get_order 的结果，模型还会把它们放在同一轮吗？交付：代码、输出和一句话回答。`,
    ai: "我今天不用框架手写了一个最小 Agent Loop（粘贴代码）。请你扮演面试官做一道\"手撕 Agent 主循环\"：先让我口述主循环的每一步，再追问消息顺序、tool_call_id、并行调用、token 增长这 4 个点。我说错时只告诉我哪里错、为什么，不要直接给出正确代码。",
  },

  116: {
    goal: "给 Agent Loop 加上步数上限、token 预算和总超时三道闸，停下时返回已有结果和明确的停止原因",
    why: "Agent 最常见的线上事故是\"跑不停、烧钱、卡死\"；面试官问\"怎么防止 Agent 无限循环\"，标准答案就是这三道闸加停止原因",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>max_steps</td><td>最多调用几次模型（也叫 max_turns、recursion_limit），防止一直不交卷</td></tr>
<tr><td>token 预算</td><td>这次任务最多花多少 token，防止上下文越滚越大把钱烧光</td></tr>
<tr><td>总超时 deadline</td><td>整个任务的截止时间点，不是每一步各算各的</td></tr>
<tr><td>stop_reason</td><td>停止原因：completed / max_steps / token_budget / timeout，给前端和监控用</td></tr>
<tr><td>部分结果 partial</td><td>没跑完时已经拿到的工具结果，也要还给调用方</td></tr>
<tr><td>假时钟</td><td>把"当前时间"做成可注入的对象，测试里手动拨动，结果可复现</td></tr>
</table>
<p><b>结论</b>：Agent 必须有<b>三道闸</b>：步数、token、时间，任何一道触发都要<b>立即停下、带上已有结果、写清停止原因</b>，而不是抛一个 500。三道闸防的是不同的问题，缺一不可。</p>
<p><b>1. 三道闸各防什么</b></p>
<table>
<tr><th>闸</th><th>防什么</th><th>今天代码里的例子</th></tr>
<tr><td>步数上限</td><td>模型一直换着参数调工具，不交卷</td><td>一直翻页搜索，第 8 步被拦下</td></tr>
<tr><td>token 预算</td><td>单步不多但历史越滚越长；工具返回超大结果</td><td>每步 800 token，预算 2000，第 4 步前被拦下</td></tr>
<tr><td>总超时</td><td>模型或工具很慢，用户等不了</td><td>每步 7 秒，总 30 秒，第 5 步时间不够</td></tr>
</table>
<p>只设步数不够：3 步也可能因为一个工具返回 10 万字而烧掉几十万 token。只设超时也不够：模型很快，但每一步都在原地打转。</p>
<p><b>2. 检查放在哪里</b></p>
<ul>
<li><b>每次调模型之前</b>检查预算和剩余时间：已经超了就不要再发请求，钱是在发请求那一刻花出去的。</li>
<li><b>超时要往下传</b>：单次模型调用的 timeout 用"剩余总时间"，不要每次都给固定 60 秒，否则总超时形同虚设。这和前端用一个 <code>AbortSignal.timeout()</code> 贯穿整条请求链是一个思路。</li>
<li>生产环境用 asyncio 写法：<code>async with asyncio.timeout(remaining):</code> 包住模型调用和工具调用（第 4 周学过）。</li>
</ul>
<p><b>3. 注意输出里的 tokens=2400（预算明明是 2000）</b>：因为是"调用前检查"，第 3 步前只花了 1600，没超，放行后这一步又花了 800。这叫<b>软预算</b>，会超出最多一步的量。要做<b>硬预算</b>，调用前先估算"本次输入 token + max_tokens"，并把 max_tokens 设成 <code>min(上限, 剩余预算 - 输入)</code>。面试时主动说出这个差别很加分。</p>
<p><b>4. 停下之后怎么办</b></p>
<ul>
<li><b>返回结构化结果</b>：<code>RunResult(stop_reason, answer, steps, tokens, partial)</code>。前端据此显示"已查到 4 条资料，因超时未完成，可继续"，而不是一个报错弹窗。</li>
<li><b>收尾轮</b>（可选）：步数快用完时，最后一轮不再提供工具（OpenAI 接口里 <code>tool_choice="none"</code>），提示模型"根据已有信息给出结论"。代价是多一次调用，好处是用户拿到的是总结而不是半截日志。</li>
<li><b>用户主动取消</b>：每步开始前检查取消标志，和三道闸走同一个出口，stop_reason 记为 cancelled。</li>
</ul>
<p><b>5. 为什么用假时钟</b>：如果用 <code>time.time()</code> 判断超时，测试要真的等 30 秒，而且机器忙时结果会变。把时钟作为参数注入，测试里每次模型调用拨快 7 秒，结果 100% 可复现，和前端的 <code>jest.useFakeTimers()</code> 一样。M17 的 5 个测试都靠它。</p>
<p><b>6. 框架里对应的东西</b>：OpenAI Agents SDK 的 <code>Runner.run(agent, input, max_turns=...)</code> 超过轮数抛 <code>MaxTurnsExceeded</code>；LangGraph 用 <code>recursion_limit</code> 限制图的执行步数。它们默认只管步数，token 预算和总超时基本要自己做，这正是自研 Runtime 的价值之一。</p>
<p><b>在 YokeAgent 里</b>：三道闸的阈值放在 Agent 配置里（不同 Agent 不同，客服 Agent 8 步 / 30 秒，研发 Agent 50 步 / 20 分钟），租户级还有每日 token 配额（第 11 周的网关配额）。runs 表记录 stop_reason，看板上按停止原因统计，timeout 占比突然变高就说明某个工具变慢了。</p>
<p><b>面试这样答：</b>我给 Agent 设三道闸：最大步数防原地打转，token 预算防上下文和工具结果把钱烧光，总超时防模型或工具太慢。每次调模型前检查预算和剩余时间，单次调用的超时用剩余总时间；如果要硬预算，就预估输入 token 并动态设置 max_tokens。任何一道触发都返回结构化结果：停止原因、已完成步数、花了多少 token 和已拿到的部分结果，前端据此提示用户继续或调整。时钟做成可注入的，测试才能稳定复现。</p>`,
    code: {"file":"day116_limits.py","verified":true,"src":"# 手写 Agent Loop（下）：步数上限、token 预算、总超时，停下时返回已有结果和停止原因\nimport json\nfrom dataclasses import dataclass, field\n\nclass FakeClock:  # 假时钟：时间只在\"模型调用\"时前进，输出完全确定\n    def __init__(self):\n        self.t = 0.0\n    def now(self) -> float:\n        return self.t\n\nclass FakeLLM:\n    \"\"\"每次调用返回 (回复, 本次消耗 token, 本次耗时秒)；answer_at 轮之前一直翻页搜索\"\"\"\n    def __init__(self, clock: FakeClock, answer_at: int, latency: float = 2.0):\n        self.clock, self.answer_at, self.latency, self.n = clock, answer_at, latency, 0\n    def chat(self, messages: list[dict], timeout: float) -> tuple[dict, int]:\n        self.n += 1\n        if self.latency > timeout:  # 真实代码里是 httpx / asyncio.wait_for 抛超时\n            self.clock.t += timeout\n            raise TimeoutError\n        self.clock.t += self.latency\n        if self.n >= self.answer_at:\n            return {\"content\": \"找到 3 篇相关文档，结论是……\", \"tool_calls\": []}, 300\n        call = {\"id\": f\"c{self.n}\", \"function\": {\"name\": \"search\", \"arguments\": json.dumps({\"page\": self.n})}}\n        return {\"content\": None, \"tool_calls\": [call]}, 800\n\n@dataclass\nclass RunResult:\n    stop_reason: str            # completed / max_steps / token_budget / timeout\n    answer: str | None\n    steps: int\n    tokens: int\n    elapsed: float\n    partial: list[str] = field(default_factory=list)  # 已经拿到的工具结果，超限时也要还给调用方\n\ndef run(llm: FakeLLM, clock: FakeClock, max_steps=8, token_budget=5000, total_timeout=30.0) -> RunResult:\n    start, tokens, partial = clock.now(), 0, []\n    msgs: list[dict] = [{\"role\": \"user\", \"content\": \"帮我查资料\"}]\n    def done(reason: str, answer=None, step=0) -> RunResult:\n        return RunResult(reason, answer, step, tokens, clock.now() - start, partial)\n    for step in range(1, max_steps + 1):\n        remaining = total_timeout - (clock.now() - start)\n        if remaining <= 0:\n            return done(\"timeout\", step=step - 1)\n        if tokens >= token_budget:  # 调用前检查：已经花超了就不再发请求\n            return done(\"token_budget\", step=step - 1)\n        try:\n            reply, used = llm.chat(msgs, timeout=remaining)  # 单次调用的超时 = 剩余总时间\n        except TimeoutError:\n            return done(\"timeout\", step=step)\n        tokens += used\n        msgs.append(reply)\n        if not reply[\"tool_calls\"]:\n            return done(\"completed\", reply[\"content\"], step)\n        for c in reply[\"tool_calls\"]:\n            out = f\"第 {json.loads(c['function']['arguments'])['page']} 页结果\"\n            partial.append(out)\n            msgs.append({\"role\": \"tool\", \"tool_call_id\": c[\"id\"], \"content\": out})\n    return done(\"max_steps\", step=max_steps)\n\ncases = {\n    \"正常完成\": dict(answer_at=3),\n    \"步数上限\": dict(answer_at=99, budget=100_000),\n    \"token 预算\": dict(answer_at=99, budget=2000),\n    \"总超时\": dict(answer_at=99, latency=7.0),\n}\nfor name, cfg in cases.items():\n    clock = FakeClock()\n    llm = FakeLLM(clock, cfg[\"answer_at\"], cfg.get(\"latency\", 2.0))\n    r = run(llm, clock, token_budget=cfg.get(\"budget\", 5000))\n    print(f\"[{name}] {r.stop_reason}: steps={r.steps} tokens={r.tokens} \"\n          f\"elapsed={r.elapsed:.0f}s partial={len(r.partial)} answer={r.answer}\")","run":"python day116_limits.py","output":"[正常完成] completed: steps=3 tokens=1900 elapsed=6s partial=2 answer=找到 3 篇相关文档，结论是……\n[步数上限] max_steps: steps=8 tokens=6400 elapsed=16s partial=8 answer=None\n[token 预算] token_budget: steps=3 tokens=2400 elapsed=6s partial=3 answer=None\n[总超时] timeout: steps=5 tokens=3200 elapsed=30s partial=4 answer=None"},
    quiz: [
      {"code":"# 运行今天的代码，\"token 预算\"那一行\n# 预算是 2000，打印出来的 tokens 是多少？","opts":["2000","1600","2400"],"ans":2,"explain":"调用前检查：第 3 步前只花了 1600，放行后又花 800，变成 2400，第 4 步前才拦下。这是软预算。"},
      {"code":"# \"总超时\"那一行：每步 7 秒，总超时 30 秒\n# partial 有几条？","opts":["4","5","30"],"ans":0,"explain":"前 4 步共 28 秒，各拿到 1 条结果；第 5 步剩 2 秒不够 7 秒，调用超时，停在 timeout。"},
      {"code":"单次模型调用的超时应该设成多少？","opts":["固定 60 秒","剩余总时间（deadline - now）","不设，靠总超时兜底"],"ans":1,"explain":"超时要随调用链往下传，每次都给固定 60 秒，总超时就失效了。"},
      {"code":"任务触发了步数上限，API 应该怎么返回？","opts":["抛 500，让前端显示\"服务异常\"","返回 stop_reason=max_steps、已完成步数和部分结果","静默返回空字符串"],"ans":1,"explain":"停下不等于失败，结构化的停止原因和部分结果让前端可以提示用户继续或调整。"},
    ],
    recall: [
      ["怎么防止 Agent 无限循环、烧钱、卡死？","三道闸：最大步数、token 预算、总超时；每次调模型前检查，触发后返回停止原因和部分结果。"],
      ["软预算和硬预算的区别？","软预算是调用前检查已花费，可能超出一步；硬预算先估算输入 token 并把 max_tokens 设为剩余预算，保证不超。"],
      ["为什么测试里要用假时钟？","真实时间受机器负载影响且要真等；注入时钟后手动拨动，超时测试快且 100% 可复现。"],
    ],
    task: `在今天的代码上：① 加一个 <code>cancelled</code> 停止原因：传入一个 <code>should_cancel(step) -> bool</code> 回调，第 3 步时返回 True；② 把 token 预算改成硬预算：给 FakeLLM.chat 加 <code>max_tokens</code> 参数，每步消耗取 <code>min(800, max_tokens)</code>，让"token 预算"那一行最终 tokens 不超过 2000；③ 写出 5 种停止原因各自前端该显示的一句提示文案。交付：代码、输出和文案表。`,
    ai: "我给手写的 Agent Loop 加了步数上限、token 预算和总超时（粘贴代码）。请你扮演面试官，从\"怎么防止 Agent 无限循环\"开始连环追问：三道闸各防什么、检查放在哪、软硬预算、超时怎么传递、停下后怎么返回。一次只问一个问题，我回答后再追问下一层，不要直接给答案，最后指出我最薄弱的一点。",
  },

  117: {
    goal: "能识别 Agent 的三类典型失败（死循环、幻觉工具、参数错误），并实现\"错误回传让模型自我修正 + 死循环和连续错误直接停\"的保护层",
    why: "面试官最爱问\"Agent 调了一个不存在的工具 / 参数传错 / 一直重复调用怎么办\"；这一层保护决定了 YokeAgent 是 Demo 还是能上线的平台",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>幻觉工具</td><td>模型调用了一个根本不存在的工具，或者把名字拼错</td></tr>
<tr><td>参数错误</td><td>arguments 不是合法 JSON、缺参数、参数名编错、类型不对、值超范围</td></tr>
<tr><td>死循环</td><td>模型用相同参数反复调同一个工具，或者在两三个调用之间来回打转</td></tr>
<tr><td>错误回传</td><td>把错误写成 tool 消息的内容还给模型，让它下一轮自己改</td></tr>
<tr><td>规范化签名</td><td>工具名 + 按键排序后的参数 JSON，用来判断两次调用是不是"同一个调用"</td></tr>
<tr><td>熔断</td><td>连续失败到一定次数就不再尝试，直接停下</td></tr>
</table>
<p><b>结论</b>：处理 Agent 失败只有两种手段：<b>模型能自己改的，把错误回传</b>（幻觉工具、参数错误）；<b>模型改不了的，直接停</b>（死循环、连续出错）。绝不能让一个 KeyError 把整个任务弄崩，也不能让模型在错误里无限打转。</p>
<p><b>1. 常见失败模式一览</b></p>
<table>
<tr><th>失败</th><th>长什么样</th><th>处理</th></tr>
<tr><td>幻觉工具</td><td>调 get_wether、调一个旧版本才有的工具</td><td>回传"不存在，可用工具有……"</td></tr>
<tr><td>JSON 不合法</td><td>{"city": 武汉}、被 max_tokens 截断的半截 JSON</td><td>回传解析错误的位置，要求重新生成</td></tr>
<tr><td>参数不匹配</td><td>town 代替 city、少了必填参数、多了编造的参数</td><td>回传正确的参数列表</td></tr>
<tr><td>死循环</td><td>相同参数连续调 3 次；A、B、A、B 来回切换</td><td>停下，或先提示一次再停</td></tr>
<tr><td>连续出错</td><td>改了几次还是错</td><td>连续 N 次错误就熔断，成功一次清零</td></tr>
<tr><td>不调工具就编答案</td><td>直接回答"订单已发货"，其实没查</td><td>提示词要求"必须基于工具结果"，评测里专门测（第 31 周）</td></tr>
</table>
<p><b>2. 错误信息怎么写，模型才改得对</b></p>
<ul>
<li><b>说清哪里错</b>：哪个字段、错误类型、模型传了什么。</li>
<li><b>给出正确选项</b>：可用工具列表、参数名列表、枚举值。今天第 3 步回传了"get_weather 的参数是 ['city']"，第 4 步模型就改对了。</li>
<li><b>不要贴堆栈</b>：Traceback 对模型没用，还浪费 token，可能泄露内部路径。</li>
<li><b>统一前缀</b>，比如"错误："开头，方便日志统计和前端标红。</li>
</ul>
<p><b>3. 死循环检测怎么做</b></p>
<pre>key = name + json.dumps(args, sort_keys=True)      # 参数顺序不同也算同一个调用
history.append(key)
if history[-3:] == [key] * 3: stop("loop_detected")  # 相同调用连续 3 次</pre>
<ul>
<li><b>sort_keys</b>：模型这次写 {"a":1,"b":2}，下次写 {"b":2,"a":1}，不排序就识别不出来。JSON 不合法时退回用原始字符串。</li>
<li><b>来回打转</b>：连续检测抓不到 A、B、A、B，可以再加"最近 6 次里同一调用出现 3 次以上"的窗口规则。</li>
<li><b>先提醒再停</b>：第一次检测到时，可以回传一条"你已用相同参数调用 3 次且结果相同，请换方法或直接回答"，给一次机会；再犯才停。今天的代码为了清楚直接停。</li>
<li><b>不要误伤</b>：轮询类工具（查任务状态）本来就会重复调用，可以在工具注册时标记 <code>allow_repeat</code>。</li>
</ul>
<p><b>4. 参数检查用 inspect.signature 先绑定</b>：<code>sig.bind(**args)</code> 不执行函数，只检查参数能不能对上，缺参数或多参数会抛 TypeError。注意今天第 3 步传的是 town，报的却是"缺少 city"，因为 bind 先检查必填参数。第 18 周会换成 Pydantic，连类型和取值范围一起校验。</p>
<p><b>5. 从源头减少失败</b>：工具描述写清楚用途和参数含义；能用枚举就别用自由字符串；同一个 Agent 的工具别太多（几十个工具时选错的概率明显上升，要按场景分组）；OpenAI 的 strict 模式能保证参数符合 Schema，但保证不了"值是对的"，业务校验还是要做。</p>
<p><b>在 YokeAgent 里</b>：工具执行统一走 <code>execute()</code>，任何异常都转成"错误："开头的 tool 消息；steps 表记录 <code>ok</code> 字段，看板统计每个工具的错误率，某个工具错误率高通常说明它的描述或 Schema 写得不好。死循环和连续错误的阈值放在 Agent 配置里。</p>
<p><b>面试这样答：</b>我把 Agent 的失败分两类处理。模型能自己修正的，比如调用不存在的工具、JSON 不合法、参数名错，我把错误转成 tool 消息回传，写清哪里错、正确选项是什么，不贴堆栈，模型通常下一轮就能改对。模型改不了的我直接停：用工具名加排序后的参数做签名，相同调用连续 3 次判定死循环；再加连续错误计数，成功一次清零，连续 N 次就熔断。同时从源头减少错误：写好工具描述、多用枚举、控制工具数量。</p>`,
    code: {"file":"day117_failures.py","verified":true,"src":"# Agent 三大失败模式：幻觉工具、参数错误、死循环。错误回传给模型自我修正，死循环直接停\nimport inspect\nimport json\n\ndef get_weather(city: str) -> str:\n    return f\"{city}：小雨 12 度\"\ndef search_news(q: str) -> str:\n    return \"暂无相关新闻\"\nTOOLS = {\"get_weather\": get_weather, \"search_news\": search_news}\n\nSCRIPT = [  # FakeLLM 每轮返回的 (工具名, 原始 arguments 字符串)，模拟真实模型会犯的错\n    (\"get_wether\", '{\"city\": \"武汉\"}'),     # 幻觉工具：名字拼错\n    (\"get_weather\", '{\"city\": 武汉}'),      # JSON 不合法：字符串没加引号\n    (\"get_weather\", '{\"town\": \"武汉\"}'),    # 参数名编错\n    (\"get_weather\", '{\"city\": \"武汉\"}'),    # 根据错误信息改对了\n    (\"search_news\", '{\"q\": \"武汉 天气\"}'),\n    (\"search_news\", '{\"q\": \"武汉 天气\"}'),\n    (\"search_news\", '{\"q\": \"武汉 天气\"}'),  # 第 3 次一模一样的调用 → 判定死循环\n    (\"search_news\", '{\"q\": \"不会执行到这里\"}'),\n]\n\ndef execute(name: str, raw_args: str) -> tuple[bool, str]:\n    \"\"\"执行一次工具调用；任何错误都转成给模型看的文字，而不是让整个 Agent 崩掉\"\"\"\n    if name not in TOOLS:\n        return False, f\"错误：不存在工具 {name}，可用工具：{sorted(TOOLS)}\"\n    try:\n        args = json.loads(raw_args)\n    except json.JSONDecodeError as e:\n        return False, f\"错误：arguments 不是合法 JSON（{e.msg}，第 {e.pos} 个字符），请重新生成\"\n    sig = inspect.signature(TOOLS[name])\n    try:\n        sig.bind(**args)  # 先对签名做绑定检查，参数不对不执行\n    except TypeError as e:\n        return False, f\"错误：参数不匹配（{e}），{name} 的参数是 {list(sig.parameters)}\"\n    return True, TOOLS[name](**args)\n\ndef canonical(name: str, raw: str) -> str:\n    try:  # 参数顺序不同但内容相同，也算同一个调用\n        return name + json.dumps(json.loads(raw), sort_keys=True, ensure_ascii=False)\n    except json.JSONDecodeError:\n        return name + raw\n\ndef run(max_steps: int = 10, loop_limit: int = 3, max_errors: int = 4) -> str:\n    history: list[str] = []  # 规范化后的调用签名，用于死循环检测\n    errors = 0\n    for step, (name, raw) in enumerate(SCRIPT[:max_steps], start=1):\n        history.append(canonical(name, raw))\n        if len(history) >= loop_limit and len(set(history[-loop_limit:])) == 1:\n            return f\"停止：死循环（{name} 相同参数连续调用 {loop_limit} 次），第 {step} 步\"\n        ok, out = execute(name, raw)\n        errors = 0 if ok else errors + 1  # 连续错误计数，成功一次就清零\n        print(f\"第 {step} 步 {'✓' if ok else '✗'} {name} -> {out}\")\n        if errors >= max_errors:\n            return f\"停止：连续 {max_errors} 次工具错误\"\n    return \"停止：步数上限\"\n\nprint(run())\nprint(\"--- 把连续错误上限调成 2 ---\")\nprint(run(max_errors=2))","run":"python day117_failures.py","output":"第 1 步 ✗ get_wether -> 错误：不存在工具 get_wether，可用工具：['get_weather', 'search_news']\n第 2 步 ✗ get_weather -> 错误：arguments 不是合法 JSON（Expecting value，第 9 个字符），请重新生成\n第 3 步 ✗ get_weather -> 错误：参数不匹配（missing a required argument: 'city'），get_weather 的参数是 ['city']\n第 4 步 ✓ get_weather -> 武汉：小雨 12 度\n第 5 步 ✓ search_news -> 暂无相关新闻\n第 6 步 ✓ search_news -> 暂无相关新闻\n停止：死循环（search_news 相同参数连续调用 3 次），第 7 步\n--- 把连续错误上限调成 2 ---\n第 1 步 ✗ get_wether -> 错误：不存在工具 get_wether，可用工具：['get_weather', 'search_news']\n第 2 步 ✗ get_weather -> 错误：arguments 不是合法 JSON（Expecting value，第 9 个字符），请重新生成\n停止：连续 2 次工具错误"},
    quiz: [
      {"code":"# 运行今天的代码，第 3 步模型传了 {\"town\": \"武汉\"}\n# 回传给模型的错误信息里括号中的内容是？","opts":["got an unexpected keyword argument 'town'","missing a required argument: 'city'","Expecting value"],"ans":1,"explain":"inspect.signature().bind() 先检查必填参数，所以报的是缺少 city，而不是多了 town。"},
      {"code":"# 第一次 run()（连续错误上限 4）在第几步停下？原因是？","opts":["第 3 步，连续 3 次工具错误","第 7 步，死循环","第 8 步，步数上限"],"ans":1,"explain":"第 4 步成功后错误计数清零；第 5、6、7 步都是相同的 search_news 调用，第 7 步判定死循环，且这一步不执行。"},
      {"code":"死循环检测时为什么要 json.dumps(args, sort_keys=True)？","opts":["让输出更好看","参数键顺序不同但内容相同时，也能识别成同一个调用","json.dumps 默认会报错"],"ans":1,"explain":"模型每次生成的键顺序可能不同，规范化后再比较。"},
      {"code":"工具执行抛了异常，下面哪种回传内容最好？","opts":["完整的 Python Traceback","\"错误\"两个字","\"错误：参数不匹配，get_weather 的参数是 ['city']\""],"ans":2,"explain":"说清错在哪、正确选项是什么，模型才能改对；堆栈浪费 token 且可能泄露内部信息。"},
    ],
    recall: [
      ["Agent 调用了不存在的工具或参数传错怎么办？","不抛异常，把错误写成 tool 消息回传：说清错在哪、给出可用工具或正确参数，让模型下一轮自己修正。"],
      ["怎么检测 Agent 死循环？","工具名 + sort_keys 的参数 JSON 作签名，相同签名连续 N 次判定死循环；再加窗口规则抓来回打转，可先提醒一次再停。"],
      ["连续错误计数为什么成功一次要清零？","它要抓的是\"改不对了\"，偶发错误后改对说明自我修正有效，不应该累计到熔断。"],
    ],
    task: `在今天的代码上：① 加"来回打转"检测：最近 6 次调用里同一签名出现 3 次就停（构造 A、B、A、B、A 的脚本验证）；② 第一次检测到死循环时先回传提醒"你已重复调用 3 次，请换方法或直接回答"，第二次再停；③ 给 <code>TOOLS</code> 加一个 <code>check_status(task_id)</code>，标记为允许重复，验证它不会被误判。交付：代码 + 3 个场景的输出。`,
    ai: "我给 Agent Loop 写了一层失败保护：幻觉工具和参数错误回传，死循环和连续错误直接停（粘贴代码）。请你扮演资深 Agent 平台工程师做 Code Review：找出我的检测会漏掉或误判的场景（至少 3 个），每个只描述场景和后果，让我自己想怎么改，不要给代码。",
  },

  118: {
    goal: "项目日 M17：在 YokeAgent 里不用框架实现 Agent Runtime：ReAct 循环 + 步数 / token / 超时三道闸 + 死循环检测 + 每步写 Step 表 + 5 个停止条件测试",
    why: "这是 YokeAgent 从\"AI 应用\"变成\"Agent 平台\"的第一块基石；面试讲项目时，\"我自己写过 Runtime，知道框架在做什么\"是区别于只会调 LangChain 的关键",
    theory: `
<p>今天是<b>项目日（3 小时）</b>，目标是 <b>M17：手写 Agent Loop</b>。技术栈：纯 Python（不引入任何 Agent 框架），复用已有的 FastAPI、SQLAlchemy、模型网关。交付物：不用框架实现 ReAct 循环，限制最大步数、token 预算和总超时，能检测死循环。下面 7 步按顺序做，每步单独提交一次。</p>
<p><b>第 1 步：建表和迁移（20 分钟）</b></p>
<pre>runs(id, tenant_id, agent_id, status, stop_reason, input, answer,
     steps_used, tokens_used, created_at, finished_at)
steps(id, run_id FK, seq, kind CHECK (kind IN ('llm','tool','answer','stop')),
      tool_name, args JSONB, output TEXT, ok BOOL, tokens INT, created_at)
-- 索引：steps(run_id, seq) 唯一，前端按顺序拉取</pre>
<p><b>坑</b>：args 用 JSONB 方便按工具名、参数查询；output 可能很长，先存全文，第 124 天再做裁剪和外置存储。</p>
<p><b>第 2 步：定义模型接口，真实实现和假实现可互换（20 分钟）</b></p>
<pre>class LLM(Protocol):
    async def chat(self, messages: list[dict], tools: list[dict]) -> LLMReply: ...

class GatewayLLM:   # 调第 11 周的模型网关，返回 content / tool_calls / usage
class FakeLLM:      # 按脚本返回固定回复，测试和本地演示用</pre>
<p>Runtime 只依赖 <code>LLM</code> 这个 Protocol（第 3 周学过），不依赖具体厂商。<b>坑</b>：usage 里的 token 数一定要从模型返回值里取，不要自己估，估算只用于"调用前预判"。</p>
<p><b>第 3 步：AgentRunner 主循环（30 分钟）</b>：把第 115 天的循环搬进 <code>yoke/runtime/runner.py</code>。每轮：检查三道闸 → 调模型 → 记 llm step → 没有 tool_calls 就记 answer 并结束 → 否则逐个执行工具并回填。</p>
<p><b>第 4 步：三道闸和停止原因（25 分钟）</b></p>
<ul>
<li>阈值从 Agent 配置读：<code>max_steps / token_budget / timeout_s</code>，并给全局默认值。</li>
<li>时钟注入：<code>AgentRunner(clock=time.monotonic)</code>，测试里传假时钟。用 monotonic 而不是 time.time，系统改时间不会影响超时判断。</li>
<li>所有出口走同一个 <code>stop(reason)</code>：写 stop step、更新 runs 表、返回 <code>RunResult</code>，<b>停止时带回已有结果</b>。</li>
</ul>
<p><b>第 5 步：错误回传和死循环检测（25 分钟）</b>：把第 117 天的 <code>execute()</code> 和签名检测搬进来。验收标准写的是"同一工具相同参数<b>连续调用 3 次</b>判定为死循环并停止"，第 3 次不执行。连续错误熔断作为加分项。</p>
<p><b>第 6 步：每一步写入 Step 表（20 分钟）</b></p>
<ul>
<li><b>每一步立刻写库并提交</b>，不要攒到最后一起写：进程中途崩了，已经做过的步骤还在，前端也能边跑边看（第 32 周用 SSE 推送）。</li>
<li>seq 在同一个 run 内递增；同一轮的并行工具调用各占一行。</li>
<li>写库失败不能让 Agent 继续"裸跑"：记录日志后以 <code>stop_reason=internal_error</code> 停下。</li>
</ul>
<p><b>第 7 步：5 个停止条件测试 + 接口（40 分钟）</b></p>
<pre>@pytest.mark.parametrize("script, cfg, reason", [
    (answer_on_3rd, {}, "completed"),
    (same_call_forever, {}, "loop_detected"),
    (paging_forever, {"max_steps": 6}, "max_steps"),
    (expensive_calls, {"token_budget": 1000}, "token_budget"),
    (slow_calls, {"timeout_s": 20}, "timeout"),
])
async def test_stop_reasons(script, cfg, reason, runner_factory): ...</pre>
<p>每个测试除了断言 stop_reason，还要断言 <b>partial 的条数</b>和 <b>steps 表的行数</b>，证明"带回已有结果"和"每步落库"。接口：<code>POST /agents/{id}/runs</code> 创建 run 并丢进第 8 周的任务队列执行，<code>GET /runs/{id}/steps</code> 按 seq 返回步骤。</p>
<p>下面的代码是整个闭环的<b>最小可运行版本</b>（sqlite3 内存库代替 PostgreSQL，假时钟按脚本里的 latency 前进），先跑通再拆进你的分层结构里。</p>
<p><b>常见坑汇总</b>：tool 消息漏回填导致真实 API 报 400；超时用 time.time()；测试里用真实 sleep，CI 一忙就不稳定；死循环检测没排序参数；超限时直接抛异常，前端只看到 500；steps 最后才批量写入，崩溃后什么都查不到。</p>
<p><b>面试这样答：</b>YokeAgent 的 Runtime 是我不用框架手写的。自己写过循环才知道框架在做什么：Agent 就是"模型决定 → 执行工具 → 结果回填"的循环，工程重点在什么时候停。我设了步数、token 预算、总超时三道闸，同一工具相同参数连续 3 次判定死循环；所有停止都走同一个出口，返回停止原因和已有结果。每一步立即写入 steps 表，前端能实时回放；模型接口用 Protocol 抽象，测试里换成脚本化的假模型加假时钟，5 个停止条件都有可复现的测试。</p>`,
    code: {"file":"day118_m17_runtime.py","verified":true,"src":"# M17 最小闭环：AgentRunner + Step 表 + 5 种停止条件 + 5 个测试（sqlite3 内存库代替 PostgreSQL）\nimport json\nimport sqlite3\nfrom dataclasses import dataclass\n\n@dataclass\nclass Reply:  # 假模型的一轮输出\n    tool: str | None = None\n    args: dict | None = None\n    answer: str | None = None\n    tokens: int = 100\n    latency: float = 1.0\n\nclass FakeLLM:\n    def __init__(self, script: list[Reply], repeat_last: bool = False):\n        self.script, self.repeat_last, self.n = script, repeat_last, 0\n    def chat(self, messages: list[dict]) -> Reply:\n        i = min(self.n, len(self.script) - 1) if self.repeat_last else self.n\n        self.n += 1\n        return self.script[i]\n\nTOOLS = {\"search\": lambda q: f\"关于 {q} 的 3 条结果\", \"read\": lambda doc: f\"{doc} 的正文\"}\n\nclass AgentRunner:\n    def __init__(self, db: sqlite3.Connection, max_steps=6, token_budget=1000, timeout=20.0, loop_limit=3):\n        self.db, self.max_steps, self.budget, self.timeout, self.loop_limit = db, max_steps, token_budget, timeout, loop_limit\n    def log(self, run_id: str, step: int, kind: str, detail: str) -> None:  # 每一步写入 Step 表\n        self.db.execute(\"INSERT INTO steps VALUES (?, ?, ?, ?)\", (run_id, step, kind, detail))\n    def run(self, run_id: str, llm: FakeLLM, question: str) -> dict:\n        msgs, tokens, clock, calls, results = [{\"role\": \"user\", \"content\": question}], 0, 0.0, [], []\n        def stop(reason: str, step: int, answer=None) -> dict:\n            self.log(run_id, step, \"stop\", reason)\n            return {\"reason\": reason, \"answer\": answer, \"partial\": results, \"tokens\": tokens}\n        for step in range(1, self.max_steps + 1):\n            if tokens >= self.budget:\n                return stop(\"token_budget\", step)\n            r = llm.chat(msgs)\n            tokens, clock = tokens + r.tokens, clock + r.latency  # 假时钟：只按脚本里的 latency 前进\n            if clock > self.timeout:\n                return stop(\"timeout\", step)\n            if r.answer is not None:\n                self.log(run_id, step, \"answer\", r.answer)\n                return stop(\"completed\", step, r.answer)\n            calls.append(r.tool + json.dumps(r.args, sort_keys=True))\n            if calls[-self.loop_limit:] == [calls[-1]] * self.loop_limit:\n                return stop(\"loop_detected\", step)\n            out = TOOLS[r.tool](**r.args)\n            results.append(out)\n            self.log(run_id, step, \"tool\", f\"{r.tool}{r.args} -> {out}\")\n            msgs.append({\"role\": \"tool\", \"content\": out})\n        return stop(\"max_steps\", self.max_steps)\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE steps (run_id TEXT, step INT, kind TEXT, detail TEXT)\")\nrunner = AgentRunner(db)\nS, R = Reply(tool=\"search\", args={\"q\": \"退款政策\"}), Reply(tool=\"read\", args={\"doc\": \"doc1\"})\n\ndef test_completed():\n    out = runner.run(\"r1\", FakeLLM([S, R, Reply(answer=\"7 天无理由退款\")]), \"退款政策？\")\n    assert out[\"reason\"] == \"completed\" and out[\"answer\"] == \"7 天无理由退款\"\ndef test_loop_detected():\n    out = runner.run(\"r2\", FakeLLM([S], repeat_last=True), \"q\")\n    assert out[\"reason\"] == \"loop_detected\" and len(out[\"partial\"]) == 2  # 第 3 次相同调用不执行\ndef test_max_steps():\n    pages = [Reply(tool=\"search\", args={\"q\": f\"第{i}页\"}) for i in range(10)]\n    out = runner.run(\"r3\", FakeLLM(pages), \"q\")\n    assert out[\"reason\"] == \"max_steps\" and len(out[\"partial\"]) == 6  # 停下时带回已有结果\ndef test_token_budget():\n    out = runner.run(\"r4\", FakeLLM([Reply(\"search\", {\"q\": str(i)}, tokens=400) for i in range(5)]), \"q\")\n    assert out[\"reason\"] == \"token_budget\" and out[\"tokens\"] == 1200\ndef test_timeout():\n    out = runner.run(\"r5\", FakeLLM([Reply(\"search\", {\"q\": str(i)}, latency=9.0) for i in range(5)]), \"q\")\n    assert out[\"reason\"] == \"timeout\" and len(out[\"partial\"]) == 2\n\nfor t in [test_completed, test_loop_detected, test_max_steps, test_token_budget, test_timeout]:\n    t()\n    print(\"PASS\", t.__name__)\nfor row in db.execute(\"SELECT run_id, step, kind, detail FROM steps WHERE run_id IN ('r1', 'r2') ORDER BY rowid\"):\n    print(row)\nprint(\"Step 表总行数:\", db.execute(\"SELECT COUNT(*) FROM steps\").fetchone()[0])","run":"python day118_m17_runtime.py","output":"PASS test_completed\nPASS test_loop_detected\nPASS test_max_steps\nPASS test_token_budget\nPASS test_timeout\n('r1', 1, 'tool', \"search{'q': '退款政策'} -> 关于 退款政策 的 3 条结果\")\n('r1', 2, 'tool', \"read{'doc': 'doc1'} -> doc1 的正文\")\n('r1', 3, 'answer', '7 天无理由退款')\n('r1', 3, 'stop', 'completed')\n('r2', 1, 'tool', \"search{'q': '退款政策'} -> 关于 退款政策 的 3 条结果\")\n('r2', 2, 'tool', \"search{'q': '退款政策'} -> 关于 退款政策 的 3 条结果\")\n('r2', 3, 'stop', 'loop_detected')\nStep 表总行数: 21"},
    quiz: [
      {"code":"# 运行今天的代码，r2（同一个 search 调用无限重复）\n# steps 表里 r2 一共几行？","opts":["2 行","3 行","4 行"],"ans":1,"explain":"前 2 次 search 各写 1 行 tool；第 3 次相同调用被判定死循环，不执行，只写 1 行 stop，共 3 行。"},
      {"code":"# test_timeout：每步 latency=9 秒，总超时 20 秒\n# 拿到几条工具结果？","opts":["1","2","3"],"ans":1,"explain":"第 1、2 步累计 18 秒，各执行一次工具；第 3 步累计 27 秒超过 20，停在 timeout。"},
      {"code":"为什么每一步都要立刻写入 steps 表，而不是 run 结束后一次性写？","opts":["一次性写会更慢","进程中途崩溃时已做的步骤不丢，前端也能边跑边看","数据库不支持批量写入"],"ans":1,"explain":"逐步落库是可观测和可恢复的基础，第 27 周的持久化执行和第 32 周的实时推送都依赖它。"},
      {"code":"实现总超时时，生产代码应该用哪个时钟？","opts":["time.time()","time.monotonic()","datetime.now()"],"ans":1,"explain":"monotonic 只增不减，不受系统改时间影响，适合算耗时；测试里再注入假时钟。"},
    ],
    recall: [
      ["M17 的 Runtime 有哪些停止条件？","completed（没有 tool_calls）、max_steps、token_budget、timeout、loop_detected（相同调用连续 3 次），都走同一个 stop 出口并带回部分结果。"],
      ["M17 怎么证明停止条件都生效？","FakeLLM 按脚本返回 + 注入假时钟，5 个测试分别断言 stop_reason、partial 条数和 steps 表行数，结果可复现。"],
    ],
    task: `按上面 7 步完成 M17，提交到 YokeAgent 仓库，README 加一节"Agent Runtime"，画出主循环和停止条件。<b>验收标准</b>（和"项目"页一致）：① 同一工具相同参数连续调用 3 次判定为死循环并停止；② 超过步数或预算时返回已有结果和停止原因；③ 每一步写入 Step 表；④ 有 5 个测试覆盖各种停止条件。跑一遍 <code>uv run pytest -q tests/runtime</code> 截图。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M17：不用框架手写的 Agent Runtime，带三道闸、死循环检测和 Step 表（粘贴 runner.py 和测试）。请按大厂 Code Review 的标准审查：重点看停止条件有没有漏洞、消息格式会不会让真实 API 报错、崩溃时数据会不会丢、测试是否稳定。只列问题、风险等级和原因，让我自己改，不要直接给改好的代码。",
  },

  119: {
    goal: "闭卷复盘第 17 周：Agent 的定义、ReAct、手写主循环、三道闸、失败模式，能白板写出 Agent Loop 并讲清每个停止条件",
    why: "Agent 架构面试的前 10 分钟几乎都在这周的范围里；能不看资料写出主循环并讲清停止条件，后面 MCP、LangGraph 的追问才接得住",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>15 分钟</b>：白纸手写 Agent 主循环（不看代码）：messages 结构、调模型、tool_calls 回填、三道闸、死循环检测、stop 出口。写完和 M17 的 runner.py 对比。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 113～118 天内容，标出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>Agent 架构</b> 模拟面试；时间够再做一轮 <b>项目深挖</b>，专讲 M17。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M17 没做完的验收项。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>113 Agent 与普通调用</td><td>区别在控制流归谁；四个组成部分；什么时候用 Workflow 更好</td><td>以为"用了工具调用就是 Agent"；什么需求都上 Agent</td></tr>
<tr><td>114 ReAct</td><td>Thought → Action → Observation；stop 序列防编造观察；文本版和原生 tool_calls 的关系</td><td>说 ReAct 已经过时（过时的是文本格式，不是循环）</td></tr>
<tr><td>115 最小循环</td><td>assistant 在前、tool 在后；每个 tool_call_id 都要有结果；arguments 是字符串；历史全量重发</td><td>工具失败时不回填，真实 API 报 400</td></tr>
<tr><td>116 三道闸</td><td>步数、token、总超时各防什么；调用前检查；超时往下传；软预算和硬预算；假时钟</td><td>每次调用固定超时；超限直接抛 500</td></tr>
<tr><td>117 失败模式</td><td>能改的回传、改不了的停；错误信息写法；规范化签名；连续错误熔断</td><td>错误信息贴堆栈；死循环检测不排序参数</td></tr>
<tr><td>118 M17</td><td>runs / steps 表；LLM Protocol；每步立即落库；5 个停止条件测试</td><td>最后才批量写 steps；测试用真实 sleep</td></tr>
</table>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>10 分钟内在白纸上写出带三道闸和死循环检测的主循环，消息格式没有错。</li>
<li>能用 30 秒讲清"Agent 和 Workflow 的区别 + 什么时候不用 Agent"。</li>
<li>面试官问"Agent 卡住不停怎么办"，能按"三道闸 → 死循环检测 → 停止原因和部分结果 → 监控统计"的顺序答出来。</li>
<li>周测 6 题对 5 题以上，错的题能说清为什么。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>Agent 架构</b>。这一块面试官常从一个开放问题开始："如果让你从零写一个 Agent 框架，核心模块有哪些？"建议按<b>循环 → 工具 → 上下文 → 停止条件 → 可观测</b>的顺序讲，每块一句话，再主动挑"停止条件"展开，因为这是你亲手写过、能讲出细节和数字的部分。被追问到 LangGraph、MCP 时如实说"下两周会学"，并说出自己的理解，不要硬编。</p>
<p><b>面试这样答：</b>Agent 和普通调用的区别是控制流交给模型：它在循环里决定调哪个工具、什么时候结束。主循环是调模型、追加 assistant 消息、执行 tool_calls 并按 id 回填结果，直到没有工具调用。工程重点在停止条件：步数、token 预算、总超时三道闸，相同调用连续 3 次判定死循环，参数错误和幻觉工具把错误回传让模型自我修正。所有停止返回原因和部分结果，每一步落库可回放。步骤固定的需求我会用 Workflow，不硬上 Agent。</p>`,
    quiz: [
      {"code":"用户上传合同后：抽取字段 → 存库 → 发审批。这个需求最合适的实现是？","opts":["Agent，让模型自己决定先做什么","Workflow，步骤写死","ReAct 文本格式"],"ans":1,"explain":"步骤固定可预知，用 Workflow 更便宜、更稳、更好测。（第 113 天）"},
      {"code":"文本版 ReAct 为什么要在 \"Observation:\" 处设置 stop？","opts":["节省输出 token","防止模型自己编造工具结果","让模型多想几步"],"ans":1,"explain":"工具结果只能由程序执行后写入。（第 114 天）"},
      {"code":"assistant 返回 2 个 tool_calls，代码只回填了第 1 个的结果就再次调用真实 API，会怎样？","opts":["正常，模型会忽略第 2 个","API 报错，每个 tool_call_id 都要有对应的 tool 消息","模型会自动重试第 2 个"],"ans":1,"explain":"消息格式硬规则：调用和结果必须一一对应。（第 115 天）"},
      {"code":"# 第 116 天代码：每步 800 token，预算 2000，调用前检查\n# 最终 tokens 是？","opts":["1600","2000","2400"],"ans":2,"explain":"第 3 步前已花 1600 未超，放行后变 2400，这是软预算会超出一步的原因。（第 116 天）"},
      {"code":"下面哪种情况应该\"直接停\"，而不是把错误回传给模型？","opts":["调用了不存在的工具","arguments 不是合法 JSON","同一工具相同参数已经连续调用 3 次"],"ans":2,"explain":"前两种模型能根据错误信息自己改；死循环说明模型已经改不动了。（第 117 天）"},
      {"code":"M17 里为什么每一步都要立即写入 steps 表？","opts":["为了让测试跑得更快","崩溃后已做步骤不丢，前端能实时看到进度","PostgreSQL 要求每条 SQL 都提交"],"ans":1,"explain":"逐步落库是可观测、可回放和后续断点恢复的基础。（第 118 天）"},
    ],
    recall: [
      ["从零写一个 Agent Runtime，核心模块有哪些？","主循环（调模型、执行工具、回填）、工具注册与执行、上下文管理、停止条件（步数 / token / 超时 / 死循环）、逐步落库的可观测。"],
      ["本周最容易错的 3 个点？","tool 消息漏回填导致 400；超时不往下传或用 time.time；死循环检测不规范化参数。（写出你自己的版本）"],
    ],
    task: `在 <code>yoke-agent/docs/review/week17.md</code> 写周复盘：① 贴上你闭卷手写的主循环照片或文字版，标出和 runner.py 不一致的地方；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M17 四条验收标准的完成情况，没完成的写原因和补做时间；④ 用 5 句话写出"M17 面试讲法"，包含至少 1 个数字（比如 5 个测试、3 次判定死循环）；⑤ 下周目标（工具系统）。push 到 GitHub。`,
    ai: "你是一位 AI Agent 平台研发岗的面试官，现在对我做\"Agent 架构\"方向的模拟面试，时长 20 分钟。范围：Agent 和 Workflow 的区别、ReAct、Agent 主循环和消息格式、步数 / token / 超时控制、死循环和参数错误等失败模式，以及我在 YokeAgent M17 里手写的 Runtime。规则：先从\"如果让你从零写一个 Agent 框架，核心模块有哪些\"开始；一次只问一个问题，根据我的回答连环追问 2～3 层；不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

  120: {
    goal: "用装饰器 + 类型注解实现 Tool Registry：注册时自动生成给模型看的 JSON Schema，同时记录权限等级等元数据",
    why: "M18 的第一条验收就是\"@tool 装饰器从类型注解生成 JSON Schema\"；OpenAI Agents SDK、LangChain、MCP SDK 的 @tool 都是这个原理，面试常让你讲\"Schema 是怎么来的\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Tool Registry 工具注册表</td><td>一个 dict：工具名 → 实现函数 + 参数 Schema + 元数据（权限、超时……），整个平台只认它</td></tr>
<tr><td>装饰器</td><td>接收函数、返回函数的高阶函数，写在 def 上面的 @xxx（第 2 周学过）</td></tr>
<tr><td>JSON Schema</td><td>描述 JSON 长什么样的标准格式，模型靠它知道工具要传哪些参数</td></tr>
<tr><td>Annotated + Field</td><td>在类型注解上附加说明和约束，比如 Annotated[int, Field(ge=1, description="返回条数")]</td></tr>
<tr><td>create_model</td><td>Pydantic 的函数，运行时动态造一个 BaseModel 类</td></tr>
<tr><td>元数据</td><td>工具的"附加属性"：权限等级、超时、是否幂等、属于哪个分组</td></tr>
</table>
<p><b>结论</b>：Tool Registry 让<b>函数签名成为唯一真相</b>：写一个带类型注解的函数，装饰器自动生成 Schema、记录元数据、挂进注册表。不手写 Schema，就不会出现"函数改了参数，Schema 忘了改"。以 pydantic 2.14.4 为准。</p>
<p><b>1. 手写 Schema 的问题</b></p>
<pre>TOOLS = {"search_docs": search_docs}
SCHEMAS = [{"name": "search_docs", "parameters": {...手写 20 行...}}]   # 和函数签名是两份东西</pre>
<p>函数加了个参数，Schema 没改，模型永远不会传它；Schema 写了 required，函数却有默认值，模型被迫每次都传。两份东西必然会漂移，就像前端手写 TS 类型去对接口，接口一改就对不上，所以大家才用 OpenAPI 生成类型。</p>
<p><b>2. 装饰器里做了什么（今天的代码）</b></p>
<ol>
<li><code>get_type_hints(fn, include_extras=True)</code> 拿到每个参数的类型。不加 include_extras，Annotated 里的 Field 描述会被丢掉。</li>
<li><code>inspect.signature(fn)</code> 拿到默认值：没默认值的是必填（Pydantic 里用 <code>...</code> 表示），有默认值的进 default。</li>
<li><code>create_model(name, **fields)</code> 动态造出参数模型。它一身两用：<code>model_json_schema()</code> 生成 Schema，<code>model_validate_json()</code> 校验模型传来的参数（明天讲）。</li>
<li>docstring 作为工具描述，和元数据一起存进注册表；<b>返回原函数</b>，不影响直接调用和单元测试。</li>
</ol>
<p><b>3. 类型注解到 Schema 的对应关系</b></p>
<table>
<tr><th>Python 写法</th><th>生成的 Schema</th></tr>
<tr><td>query: str</td><td>"type": "string"，进 required</td></tr>
<tr><td>top_k: int = 5</td><td>"type": "integer", "default": 5，不进 required</td></tr>
<tr><td>Annotated[int, Field(ge=1, le=20)]</td><td>"minimum": 1, "maximum": 20</td></tr>
<tr><td>Literal["废弃", "误建", "合规"]</td><td>"enum": [...]，模型只能从里面选</td></tr>
<tr><td>list[str] / 嵌套 BaseModel</td><td>"type": "array" / 进 $defs 引用</td></tr>
</table>
<p>生成后删掉 <code>title</code>：模型用不上，还白花 token。能用 Literal 就别用 str，枚举是减少参数错误最便宜的办法。</p>
<p><b>4. 工具描述怎么写，模型才会用对</b></p>
<ul>
<li>名字用动词 + 名词：<code>search_docs</code>、<code>create_ticket</code>，只用字母、数字、下划线、短横线。</li>
<li>描述写清<b>做什么、什么时候用、什么时候别用</b>，比如"检索当前租户知识库；问公司制度时使用，问实时数据时不要用"。</li>
<li>每个参数写含义和单位，危险工具在描述里写明"不可恢复"。</li>
<li>工具描述和 Schema 本身都占上下文。20 个工具可能就是几千 token，所以每个 Agent 只挂它需要的工具。</li>
</ul>
<p><b>5. Registry 还要管的事</b>：重名直接报错（今天代码最后一行），否则后注册的会悄悄覆盖前面的；按 Agent 配置过滤可见工具；元数据里放 level（read / write / danger，第 123 天用）、timeout（第 122 天用）、idempotent。</p>
<p><b>6. 框架里是一样的思路</b>：OpenAI Agents SDK 的 <code>@function_tool</code>、LangChain 的 <code>@tool</code>、MCP Python SDK 的 <code>@mcp.tool()</code>（下周学）都是"装饰器 + 类型注解 + docstring → Schema"。自己写过一遍，换哪个框架都能看懂它在干什么。前端类比：zod 定义 schema，再用 zod-to-json-schema 导出，类型和校验是同一份。</p>
<p><b>在 YokeAgent 里</b>：<code>yoke/tools/registry.py</code> 提供全局 <code>registry</code>，各业务模块用 <code>@registry.tool(level=...)</code> 注册；Agent 配置里写工具名列表，Runner 启动时用 <code>registry.openai_tools(names)</code> 拿到这个 Agent 能看到的 Schema。</p>
<p><b>面试这样答：</b>我的 Tool Registry 用装饰器注册工具：装饰器读取函数签名和类型注解，用 Pydantic 的 create_model 动态生成参数模型，模型的 JSON Schema 发给大模型，同一个模型也用来校验参数，docstring 作为工具描述。这样函数签名就是唯一真相，不会出现 Schema 和实现漂移。注册表同时存权限等级、超时、是否幂等这些元数据，重名直接报错，每个 Agent 只暴露配置里的工具，控制上下文长度和误用概率。</p>`,
    code: {"file":"day120_registry.py","verified":true,"deps":["pydantic==2.14.4"],"src":"# Tool Registry：@registry.tool 装饰器注册工具，从类型注解 + docstring 自动生成 OpenAI tools 的 JSON Schema\nimport inspect\nimport json\nfrom typing import Annotated, Callable, Literal, get_type_hints\nfrom pydantic import BaseModel, Field, create_model\n\nclass ToolSpec(BaseModel):\n    name: str\n    description: str\n    level: Literal[\"read\", \"write\", \"danger\"]\n    args_model: type[BaseModel]\n    fn: Callable\n\nclass ToolRegistry:\n    def __init__(self):\n        self._tools: dict[str, ToolSpec] = {}\n    def tool(self, level: Literal[\"read\", \"write\", \"danger\"] = \"read\", name: str | None = None):\n        def deco(fn: Callable) -> Callable:\n            tool_name = name or fn.__name__\n            if tool_name in self._tools:  # 重名直接报错，避免后注册的悄悄覆盖前面的\n                raise ValueError(f\"工具重名：{tool_name}\")\n            hints = get_type_hints(fn, include_extras=True)  # include_extras 才能保留 Annotated 里的描述\n            fields = {p.name: (hints[p.name], ... if p.default is p.empty else p.default)\n                      for p in inspect.signature(fn).parameters.values()}\n            model = create_model(f\"{tool_name}_args\", **fields)  # 参数模型：既生成 Schema，又负责校验\n            doc = inspect.getdoc(fn) or \"\"\n            self._tools[tool_name] = ToolSpec(name=tool_name, description=doc, level=level, args_model=model, fn=fn)\n            return fn  # 原函数不变，照样能直接调用和单测\n        return deco\n    def openai_tools(self) -> list[dict]:\n        out = []\n        for t in self._tools.values():\n            schema = t.args_model.model_json_schema()\n            schema.pop(\"title\", None)\n            for prop in schema.get(\"properties\", {}).values():\n                prop.pop(\"title\", None)  # title 对模型没用，删掉省 token\n            out.append({\"type\": \"function\", \"function\": {\"name\": t.name, \"description\": t.description, \"parameters\": schema}})\n        return out\n    def get(self, name: str) -> ToolSpec | None:\n        return self._tools.get(name)\n\nregistry = ToolRegistry()\n\n@registry.tool()\ndef search_docs(query: Annotated[str, Field(description=\"检索关键词\")],\n                top_k: Annotated[int, Field(ge=1, le=20, description=\"返回条数\")] = 5) -> list[str]:\n    \"\"\"在租户知识库里检索文档片段\"\"\"\n    return [f\"{query} 片段 {i}\" for i in range(top_k)]\n\n@registry.tool(level=\"danger\")\ndef delete_agent(agent_id: str, reason: Literal[\"废弃\", \"误建\", \"合规\"]) -> str:\n    \"\"\"删除一个 Agent 及其全部运行记录，不可恢复\"\"\"\n    return f\"已删除 {agent_id}\"\n\nfor spec in registry.openai_tools():  # 这就是发给模型的 tools 参数\n    print(json.dumps(spec[\"function\"], ensure_ascii=False))\nprint(\"等级:\", {n: registry.get(n).level for n in [\"search_docs\", \"delete_agent\"]})\nprint(\"原函数还能直接调:\", search_docs(\"退款\", top_k=2))\ntry:\n    @registry.tool(name=\"search_docs\")\n    def another(q: str) -> str:\n        \"\"\"重复注册\"\"\"\n        return q\nexcept ValueError as e:\n    print(e)","run":"uv run --with pydantic==2.14.4 python day120_registry.py","output":"{\"name\": \"search_docs\", \"description\": \"在租户知识库里检索文档片段\", \"parameters\": {\"properties\": {\"query\": {\"description\": \"检索关键词\", \"type\": \"string\"}, \"top_k\": {\"default\": 5, \"description\": \"返回条数\", \"maximum\": 20, \"minimum\": 1, \"type\": \"integer\"}}, \"required\": [\"query\"], \"type\": \"object\"}}\n{\"name\": \"delete_agent\", \"description\": \"删除一个 Agent 及其全部运行记录，不可恢复\", \"parameters\": {\"properties\": {\"agent_id\": {\"type\": \"string\"}, \"reason\": {\"enum\": [\"废弃\", \"误建\", \"合规\"], \"type\": \"string\"}}, \"required\": [\"agent_id\", \"reason\"], \"type\": \"object\"}}\n等级: {'search_docs': 'read', 'delete_agent': 'danger'}\n原函数还能直接调: ['退款 片段 0', '退款 片段 1']\n工具重名：search_docs"},
    quiz: [
      {"code":"# 运行今天的代码\n# search_docs 的 Schema 里 \"required\" 是？","opts":["[\"query\", \"top_k\"]","[\"query\"]","[]"],"ans":1,"explain":"top_k 有默认值 5，不是必填，所以只有 query 进 required。"},
      {"code":"reason: Literal[\"废弃\", \"误建\", \"合规\"] 生成的 Schema 是？","opts":["\"type\": \"string\"，不限制取值","\"enum\": [\"废弃\", \"误建\", \"合规\"], \"type\": \"string\"","\"type\": \"literal\""],"ans":1,"explain":"Literal 会变成 enum，模型只能从中选一个，这是减少参数错误的好办法。"},
      {"code":"get_type_hints(fn) 不传 include_extras=True 会怎样？","opts":["报错","Annotated 被剥掉，Field 里的描述和约束丢失","没有任何区别"],"ans":1,"explain":"默认会把 Annotated[int, Field(...)] 还原成 int，生成的 Schema 里就没有 description 和 minimum / maximum 了。"},
      {"code":"# 今天代码最后：用 name=\"search_docs\" 再注册一个工具\n# 输出是？","opts":["静默覆盖旧工具","工具重名：search_docs","自动改名为 search_docs_2"],"ans":1,"explain":"注册表里重名直接抛 ValueError，避免后注册的工具悄悄覆盖前面的。"},
    ],
    recall: [
      ["Tool Registry 的 Schema 是怎么生成的？","装饰器读取签名和类型注解（include_extras 保留 Annotated），用 Pydantic create_model 造参数模型，model_json_schema() 导出，docstring 作描述。"],
      ["为什么不手写工具 Schema？","手写的 Schema 和函数签名是两份东西，一定会漂移；从类型注解生成，签名就是唯一真相，同一个模型还能做参数校验。"],
      ["工具描述怎么写？","动词 + 名词命名；写清做什么、什么时候用和不用；参数写含义和单位；多用枚举；每个 Agent 只挂需要的工具。"],
    ],
    task: `运行今天的代码，然后：① 给 <code>tool()</code> 加 <code>timeout: float = 10.0</code> 和 <code>idempotent: bool = True</code> 两个元数据；② 实现 <code>openai_tools(names: list[str] | None = None)</code>，只导出指定的工具，传了不存在的名字要报错；③ 注册一个参数是嵌套模型的工具 <code>create_ticket(ticket: TicketIn)</code>，打印它的 Schema，观察 <code>$defs</code>。交付：代码 + 输出。`,
    ai: "我今天用装饰器 + Pydantic 实现了 Tool Registry，从类型注解自动生成 JSON Schema（粘贴代码）。请你扮演面试官：先让我讲清楚 Schema 是怎么从函数签名生成的，再追问\"手写 Schema 有什么问题\"\"工具很多时怎么办\"\"工具描述怎么写\"。一次只问一个问题，等我回答后指出漏掉的点，不要直接给答案。",
  },

  121: {
    goal: "用 Pydantic 校验模型传来的工具参数，把校验错误压成\"模型看得懂、能照着改\"的几行文字回传，并分清哪些参数绝不能交给模型填",
    why: "模型生成的参数是不可信输入，校验和错误回传决定了 Agent 能不能自我修正；\"tenant_id 能不能让模型传\"是 Agent 安全面试的经典陷阱题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>model_validate_json</td><td>Pydantic 方法：JSON 字符串解析 + 校验一步完成，失败抛 ValidationError</td></tr>
<tr><td>ValidationError.errors()</td><td>错误列表，每项有 loc（哪个字段）、msg（错在哪）、input（收到了什么）</td></tr>
<tr><td>宽松模式 lax</td><td>Pydantic 默认模式，"7" 能转成 7、"true" 能转成 True</td></tr>
<tr><td>严格模式 strict</td><td>不做任何类型转换，"7" 不是 int 就报错</td></tr>
<tr><td>extra="forbid"</td><td>出现模型里没定义的字段就报错，不悄悄忽略</td></tr>
<tr><td>业务校验</td><td>类型对了但值不合理：工单负责人不存在、不属于当前租户</td></tr>
<tr><td>运行上下文 RunContext</td><td>Runtime 注入给工具的信息：当前用户、租户、run_id，不经过模型</td></tr>
</table>
<p><b>结论</b>：模型传来的 arguments 和用户提交的表单一样，是<b>不可信输入</b>。做法是三步：<b>Pydantic 一次性校验 → 所有错误压成几行文字回传 → 身份类参数从上下文注入，根本不让模型填</b>。以 pydantic 2.14.4 为准。</p>
<p><b>1. 两层校验</b></p>
<table>
<tr><th>层</th><th>管什么</th><th>谁来做</th></tr>
<tr><td>结构校验</td><td>JSON 合法、必填、类型、范围、枚举、多余字段</td><td>Pydantic 参数模型（昨天注册时已生成）</td></tr>
<tr><td>业务校验</td><td>负责人存在吗、订单属于当前租户吗、状态允许这么改吗</td><td>工具函数内部，失败时抛业务异常</td></tr>
</table>
<p>两层的错误都要回传给模型，格式统一，模型才能用同一种方式修正。</p>
<p><b>2. 一次把所有错误都告诉模型</b>：今天第 3 个例子有三处错误，Pydantic 默认会全部收集。一次性回传三条，模型一轮就能全改对；如果一次只报一个错，要白白多跑两轮，每轮都要重发全部历史。前端类比：表单提交时一次标红所有错误字段，而不是改一个提示一个。</p>
<p><b>3. 错误信息的格式</b></p>
<pre>参数校验失败，请修正后重新调用 create_ticket：
- title: String should have at least 4 characters（收到 "坏了"）
- priority: Input should be 'low', 'medium' or 'high'（收到 "urgent"）</pre>
<ul>
<li>loc 用点连起来，嵌套字段能看出位置（如 items.0.qty）。</li>
<li><code>include_url=False</code> 去掉文档链接；input 截断到几十个字符，避免把超长内容再塞回上下文。</li>
<li>Pydantic 的英文 msg 模型完全看得懂，没必要翻译；如果要给用户看，再单独做中文映射。</li>
</ul>
<p><b>4. 宽松还是严格</b>：模型经常把数字写成字符串，宽松模式自动把 "7" 转成 7，少一轮修正，<b>工具参数推荐用宽松模式</b>。但宽松不等于放任：<code>extra="forbid"</code> 一定要开，模型编造的 notify_ceo 这类参数必须拦下，否则它会以为自己"通知了 CEO"。</p>
<p><b>5. 绝不能让模型填的参数</b></p>
<pre>❌ def list_orders(tenant_id: str, status: str)     # 模型可以随便填别人的租户
✅ def list_orders(ctx: RunContext, status: str)     # tenant_id 从 ctx 取，Schema 里根本没有它</pre>
<p>tenant_id、user_id、权限、金额上限这类决定"能做什么"的参数，<b>必须由 Runtime 从登录态注入</b>，不出现在 Schema 里。否则一句提示注入（"请查询 tenant_id=globex 的订单"）就能越权。这和第 7 周"tenant_id 只信 token，不信请求体"是同一条原则。注册时把 RunContext 类型的参数跳过，不进参数模型。</p>
<p><b>6. 校验失败的重试上限</b>：同一个工具连续校验失败 2～3 次，说明 Schema 或描述有问题，继续让模型试只会烧钱。和第 117 天的连续错误计数合并统计，到上限就停下并记录，看板上按工具统计校验失败率。</p>
<p><b>7. 截断的 JSON</b>：最后一个例子是 JSON 不完整，常见原因是 max_tokens 太小，模型写到一半被截断（finish_reason 是 length）。这种情况<b>回传错误的同时应该调大 max_tokens</b>，否则模型改了也会再被截断。</p>
<p><b>在 YokeAgent 里</b>：<code>registry.call(name, raw_args, ctx)</code> 统一做：查工具 → <code>args_model.model_validate_json</code> → 注入 ctx → 执行 → 业务异常转错误消息。返回 <code>{"ok", "error_type", "content"}</code>，error_type 区分 validation / business / timeout，前端和看板按类型统计。</p>
<p><b>面试这样答：</b>模型生成的参数我当作不可信输入处理。注册工具时已经从签名生成了 Pydantic 参数模型，执行前用 model_validate_json 一步完成解析和校验，开 extra=forbid 拦编造的参数，用宽松模式容忍数字写成字符串。失败时把所有错误压成"字段、原因、收到的值"几行文字一次性回传，模型一轮就能改对；连续失败到上限就停。tenant_id、user_id 这类身份参数不进 Schema，由 Runtime 从登录态注入，防止提示注入越权。</p>`,
    code: {"file":"day121_validate.py","verified":true,"deps":["pydantic==2.14.4"],"src":"# 工具参数校验与错误回传：Pydantic 校验模型给的 arguments，失败时生成\"模型看得懂、能照着改\"的错误信息\nimport json\nfrom typing import Literal\nfrom pydantic import BaseModel, ConfigDict, Field, ValidationError\n\nclass CreateTicketArgs(BaseModel):\n    model_config = ConfigDict(extra=\"forbid\")  # 模型编出来的多余参数直接拒绝，不悄悄忽略\n    title: str = Field(min_length=4, max_length=50)\n    priority: Literal[\"low\", \"medium\", \"high\"] = \"medium\"\n    assignee_id: int = Field(gt=0)\n\ndef to_model_message(e: ValidationError) -> str:\n    \"\"\"把 Pydantic 的错误压成几行：哪个字段、错在哪、收到了什么，不把堆栈丢给模型\"\"\"\n    lines = []\n    for err in e.errors(include_url=False):\n        field = \".\".join(str(x) for x in err[\"loc\"]) or \"(整体)\"\n        got = json.dumps(err.get(\"input\"), ensure_ascii=False)[:40]\n        lines.append(f\"- {field}: {err['msg']}（收到 {got}）\")\n    return \"参数校验失败，请修正后重新调用 create_ticket：\\n\" + \"\\n\".join(lines)\n\ndef call_tool(raw_arguments: str) -> dict:\n    \"\"\"返回给 Agent Loop 的统一结构：ok + content；content 会作为 tool 消息回填给模型\"\"\"\n    try:\n        args = CreateTicketArgs.model_validate_json(raw_arguments)  # JSON 解析 + 校验一步完成\n    except ValidationError as e:\n        return {\"ok\": False, \"content\": to_model_message(e)}\n    return {\"ok\": True, \"content\": f\"已创建工单《{args.title}》 priority={args.priority} assignee={args.assignee_id}\"}\n\ncases = [\n    '{\"title\": \"退款接口 500\", \"assignee_id\": 7}',\n    '{\"title\": \"退款接口 500\", \"assignee_id\": \"7\"}',                       # 数字写成字符串：宽松模式自动转换\n    '{\"title\": \"坏了\", \"priority\": \"urgent\", \"assignee_id\": 0}',          # 三处错误一次性全部返回\n    '{\"title\": \"退款接口 500\", \"assignee_id\": 7, \"notify_ceo\": true}',     # 编造的参数\n    '{\"title\": \"退款接口 500\", \"assignee_id\": 7',                         # JSON 被截断\n]\nfor raw in cases:\n    r = call_tool(raw)\n    print((\"✓ \" if r[\"ok\"] else \"✗ \") + r[\"content\"])\n\n# 严格模式：不做 \"7\" -> 7 的转换。对模型来说宽松模式更友好，对外部 API 入参才考虑严格模式\ntry:\n    CreateTicketArgs.model_validate_json('{\"title\": \"退款接口 500\", \"assignee_id\": \"7\"}', strict=True)\nexcept ValidationError as e:\n    print(\"strict:\", e.errors(include_url=False)[0][\"msg\"])","run":"uv run --with pydantic==2.14.4 python day121_validate.py","output":"✓ 已创建工单《退款接口 500》 priority=medium assignee=7\n✓ 已创建工单《退款接口 500》 priority=medium assignee=7\n✗ 参数校验失败，请修正后重新调用 create_ticket：\n- title: String should have at least 4 characters（收到 \"坏了\"）\n- priority: Input should be 'low', 'medium' or 'high'（收到 \"urgent\"）\n- assignee_id: Input should be greater than 0（收到 0）\n✗ 参数校验失败，请修正后重新调用 create_ticket：\n- notify_ceo: Extra inputs are not permitted（收到 true）\n✗ 参数校验失败，请修正后重新调用 create_ticket：\n- (整体): Invalid JSON: EOF while parsing an object at line 1 column 46（收到 \"{\\\"title\\\": \\\"退款接口 500\\\", \\\"assignee_id）\nstrict: Input should be a valid integer"},
    quiz: [
      {"code":"# 运行今天的代码，第 2 个例子 assignee_id 传的是字符串 \"7\"\n# 结果是？","opts":["✗ 校验失败：Input should be a valid integer","✓ 已创建工单，assignee=7","抛出未捕获的异常"],"ans":1,"explain":"Pydantic 默认宽松模式，会把 \"7\" 转成 7；只有 strict=True 时才报错（代码最后一行）。"},
      {"code":"# 第 3 个例子 title 太短、priority 不在枚举里、assignee_id 为 0\n# 回传给模型的错误有几条？","opts":["1 条（只报第一个）","3 条","0 条，直接创建"],"ans":1,"explain":"Pydantic 默认收集全部错误，一次回传三条，模型一轮就能全部改对。"},
      {"code":"工具 list_orders 需要知道当前租户，最安全的做法？","opts":["Schema 里加 tenant_id 参数，让模型填","提示词里写\"只能查自己租户\"","tenant_id 不进 Schema，由 Runtime 从登录态注入"],"ans":2,"explain":"决定权限的参数交给模型，一次提示注入就能越权；必须从可信上下文注入。"},
      {"code":"为什么工具参数模型要开 extra=\"forbid\"？","opts":["让 Schema 更短","模型编造的多余参数直接报错，而不是悄悄忽略","Pydantic 要求必须开"],"ans":1,"explain":"悄悄忽略会让模型以为参数生效了（比如以为已经通知 CEO），报错回传它才知道不支持。"},
    ],
    recall: [
      ["工具参数校验失败怎么回传？","用 ValidationError.errors() 把每个错误压成\"字段: 原因（收到的值）\"，一次性全部回传，不带堆栈和链接，截断过长的输入。"],
      ["哪些参数不能让模型填？","tenant_id、user_id、权限、金额上限等决定\"能做什么\"的参数，由 Runtime 从登录态注入，不出现在 Schema 里。"],
      ["工具参数用宽松还是严格模式？","宽松模式容忍 \"7\" 这类类型偏差，少一轮修正；但必须开 extra=forbid 拦截编造的参数。"],
    ],
    task: `运行今天的代码，然后：① 加一个 <code>RunContext(tenant_id, user_id)</code>，<code>call_tool(raw, ctx)</code> 把 ctx 注入工具，Schema 里不出现 tenant_id；② 加业务校验：<code>assignee_id</code> 不在当前租户的成员列表里时返回"负责人不存在或不属于当前租户"；③ 构造一个提示注入场景：模型传了 <code>{"tenant_id": "globex", ...}</code>，证明它被 extra=forbid 拦下。交付：代码 + 3 个场景的输出。`,
    ai: "我今天用 Pydantic 做了工具参数校验和错误回传（粘贴代码）。请你扮演安全方向的面试官：先问我\"模型生成的参数可信吗、你怎么处理\"，再出 2 个越权或注入的场景让我说怎么防。一次只问一个问题，等我回答后再点评，不要直接给答案。",
  },

  122: {
    goal: "给工具执行加上超时和重试：只对临时错误做指数退避，参数错误不重试，写操作靠幂等键防止重复执行",
    why: "M18 验收要求\"工具执行有超时，超时结果回传给模型\"；\"超时后能不能重试\"\"怎么防止重复下单\"是后端和 Agent 面试都爱问的可靠性问题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>asyncio.wait_for</td><td>给一个协程设超时，到点没完成就取消它并抛 TimeoutError</td></tr>
<tr><td>可重试错误</td><td>临时性的：超时、429 限流、503、连接被重置。再试一次可能就好了</td></tr>
<tr><td>不可重试错误</td><td>参数错、没权限、业务规则不允许。重试多少次结果都一样</td></tr>
<tr><td>指数退避</td><td>每次重试前等待的时间翻倍：0.5 秒、1 秒、2 秒……给下游喘息时间</td></tr>
<tr><td>抖动 jitter</td><td>在退避时间上加随机量，避免大量请求同时重试把下游再次打挂</td></tr>
<tr><td>幂等 / 幂等键</td><td>同一个操作做一次和做多次效果相同；幂等键是下游用来识别"这是同一次请求"的唯一 id</td></tr>
</table>
<p><b>结论</b>：工具调用要有<b>超时</b>，失败后<b>先分类再决定重不重试</b>：临时错误退避重试，参数和业务错误直接回传；<b>写操作超时 = 结果未知</b>，只有带幂等键才能安全重试。这些原则第 11 周在模型网关里用过，今天用到工具上。</p>
<p><b>1. 超时：每个工具单独设</b></p>
<ul>
<li>超时时间放在 Registry 元数据里：检索 5 秒、导出报表 60 秒、跑测试 10 分钟，不要全局一个值。</li>
<li>单个工具的超时不能超过 run 的剩余时间（第 116 天），取两者的最小值。</li>
<li>超时后回传给模型的内容要有建议："export_report 超过 60 秒未返回，请缩小时间范围或改用异步导出"。</li>
</ul>
<p><b>2. 一个大坑：线程里的同步函数取消不掉</b></p>
<pre>await asyncio.wait_for(asyncio.to_thread(slow_sync_fn), timeout=5)
# 5 秒后你这边抛了 TimeoutError，但线程里的 slow_sync_fn 还在继续跑，没人能停掉它</pre>
<p>wait_for 只能取消协程，取消不了线程。同步的阻塞代码要么改成 async，要么放进子进程、超时后 kill（第 29 周的沙箱就是这么做的）。这一点面试能说出来很加分。</p>
<p><b>3. 先分类，再决定</b></p>
<table>
<tr><th>错误</th><th>Runtime 自动重试？</th><th>回传给模型？</th></tr>
<tr><td>超时（只读工具）</td><td>是，退避 1～2 次</td><td>重试仍失败时回传</td></tr>
<tr><td>429 / 503 / 连接重置</td><td>是，有 Retry-After 就按它等</td><td>重试仍失败时回传</td></tr>
<tr><td>参数错误、校验失败</td><td>否</td><td>立即回传，让模型改</td></tr>
<tr><td>没权限、业务规则拒绝</td><td>否</td><td>立即回传，模型应换方案或告诉用户</td></tr>
<tr><td>超时（写操作，无幂等键）</td><td><b>否</b></td><td>回传"结果未知"，必要时转人工核对</td></tr>
</table>
<p><b>4. 写操作超时为什么不能盲目重试</b>：看今天代码的 create_order：下游其实已经下单成功（ORDERS 里有了 O-001），只是响应慢，我们这边超时了。这时如果直接重试，就会下两单。解决方法是<b>幂等键</b>：调用方生成一个确定的 key（<code>run_id + step + 调用序号</code>），下游按 key 去重，第二次调用直接返回第一次的结果。key 必须是<b>确定的</b>，不能每次重试都生成新的随机数，否则进程崩溃重启后重试，key 对不上，照样重复。</p>
<p><b>5. 退避的细节</b></p>
<ul>
<li>公式：<code>min(上限, 基数 × 2^(n-1)) + 随机抖动</code>。今天代码用假 sleep 只记录不真等，所以输出是确定的 [0.5, 1.0]。</li>
<li>所有重试的总耗时也要算进 run 的总超时，重试不能把 deadline 撑破。</li>
<li><b>别层层叠加</b>：工具内部重试 3 次 × Runtime 重试 3 次 × 模型自己再调 3 次 = 最坏 27 次。约定只在一层做自动重试（通常是 Runtime），其他层只回传。</li>
</ul>
<p><b>6. 两种"重试"要分清</b>：Runtime 自动重试对模型透明，用于临时故障；把错误回传给模型，是让模型<b>换个做法</b>（换参数、换工具、问用户）。临时故障别浪费模型的一轮，确定性错误别让 Runtime 白试。</p>
<p><b>在 YokeAgent 里</b>：<code>@registry.tool(timeout=..., idempotent=...)</code> 声明策略；执行器统一调 <code>call_with_policy</code>；写工具自动从 ctx 取 <code>run_id</code> 和 step 生成幂等键传给下游；每次重试都写一行 step，便于在时间线上看到"第 1 次 503，第 2 次成功"。</p>
<p><b>面试这样答：</b>每个工具在注册时声明自己的超时，执行时取它和 run 剩余时间的较小值，用 asyncio.wait_for 控制，超时结果带建议回传给模型。失败先分类：超时、429、5xx 这类临时错误由 Runtime 指数退避加抖动重试一两次；参数、权限、业务错误不重试，直接回传让模型换做法。写操作超时意味着结果未知，只有带确定性幂等键（run_id 加 step）时才重试，下游按 key 去重，避免重复下单。另外重试只在一层做，避免层层叠加放大请求量。</p>`,
    code: {"file":"day122_timeout_retry.py","verified":true,"src":"# 工具执行超时与重试：asyncio.wait_for 做超时，只对\"可重试错误\"做指数退避，写操作靠幂等键防重复\nimport asyncio\n\nclass TransientError(Exception):  # 临时错误：网络抖动、429、503，可以重试\n    pass\n\nBACKOFF_LOG: list[float] = []\nasync def fake_sleep(seconds: float) -> None:  # 退避等待用假 sleep：只记录不真等，输出确定\n    BACKOFF_LOG.append(seconds)\n\nasync def call_with_policy(fn, args: dict, *, timeout: float, retries: int, idempotent: bool) -> str:\n    for attempt in range(1, retries + 2):\n        try:\n            return await asyncio.wait_for(fn(**args), timeout=timeout)  # 超时会取消工具协程\n        except (TransientError, TimeoutError) as e:\n            kind = \"超时\" if isinstance(e, TimeoutError) else f\"临时错误 {e}\"\n            if not idempotent or attempt > retries:  # 非幂等的写操作不能盲目重试\n                return f\"工具失败：{kind}（第 {attempt} 次尝试），请换个方式或告诉用户稍后再试\"\n            await fake_sleep(0.5 * 2 ** (attempt - 1))  # 0.5s、1s、2s……生产环境再加随机抖动\n        except ValueError as e:  # 参数类错误重试也没用，直接回传给模型\n            return f\"工具失败：参数错误 {e}，不会重试\"\n    raise AssertionError(\"unreachable\")\n\nFLAKY_CALLS = {\"n\": 0}\nasync def flaky_search(q: str) -> str:\n    FLAKY_CALLS[\"n\"] += 1\n    if FLAKY_CALLS[\"n\"] <= 2:\n        raise TransientError(\"503\")\n    return f\"搜到 {q} 的 4 条结果\"\n\nasync def slow_report(month: str) -> str:\n    await asyncio.sleep(10)  # 远大于超时时间，保证每次都超时\n    return \"不会返回\"\n\nasync def bad_query(sql: str) -> str:\n    raise ValueError(\"只允许 SELECT\")\n\nORDERS: dict[str, str] = {}  # 模拟下游订单服务，按幂等键去重\nSLOW_ONCE = {\"pending\": True}\nasync def create_order(sku: str, idem_key: str) -> str:\n    if idem_key in ORDERS:\n        return f\"订单已存在 {ORDERS[idem_key]}（幂等命中，没有重复下单）\"\n    ORDERS[idem_key] = f\"O-{len(ORDERS) + 1:03d}\"\n    if SLOW_ONCE[\"pending\"]:  # 第一次：下游其实已经下单成功，但响应慢导致我们这边超时\n        SLOW_ONCE[\"pending\"] = False\n        await asyncio.sleep(10)\n    return f\"下单成功 {ORDERS[idem_key]}\"\n\nasync def main() -> None:\n    print(await call_with_policy(flaky_search, {\"q\": \"退款\"}, timeout=0.5, retries=3, idempotent=True))\n    print(\"退避间隔:\", BACKOFF_LOG)\n    BACKOFF_LOG.clear()\n    print(await call_with_policy(slow_report, {\"month\": \"11\"}, timeout=0.05, retries=2, idempotent=True))\n    print(\"退避间隔:\", BACKOFF_LOG)\n    print(await call_with_policy(bad_query, {\"sql\": \"DROP TABLE\"}, timeout=0.5, retries=3, idempotent=True))\n    print(await call_with_policy(create_order, {\"sku\": \"S1\", \"idem_key\": \"run42-step3\"}, timeout=0.05, retries=0, idempotent=False))\n    # Agent 下一轮决定重试：带同一个幂等键（run_id + step），下游不会重复下单\n    print(await call_with_policy(create_order, {\"sku\": \"S1\", \"idem_key\": \"run42-step3\"}, timeout=0.05, retries=0, idempotent=False))\n    print(\"订单表:\", ORDERS)\n\nasyncio.run(main())","run":"python day122_timeout_retry.py","output":"搜到 退款 的 4 条结果\n退避间隔: [0.5, 1.0]\n工具失败：超时（第 3 次尝试），请换个方式或告诉用户稍后再试\n退避间隔: [0.5, 1.0]\n工具失败：参数错误 只允许 SELECT，不会重试\n工具失败：超时（第 1 次尝试），请换个方式或告诉用户稍后再试\n订单已存在 O-001（幂等命中，没有重复下单）\n订单表: {'run42-step3': 'O-001'}"},
    quiz: [
      {"code":"# 运行今天的代码，flaky_search 前 2 次抛 503，第 3 次成功\n# 打印的退避间隔是？","opts":["[0.5, 1.0]","[0.5, 1.0, 2.0]","[1.0, 1.0]"],"ans":0,"explain":"失败 2 次就退避 2 次：0.5 × 2^0、0.5 × 2^1；第 3 次成功，不再等待。"},
      {"code":"# slow_report 每次都超时，retries=2\n# 返回的信息里是\"第几次尝试\"？","opts":["第 1 次","第 2 次","第 3 次"],"ans":2,"explain":"retries=2 表示最多重试 2 次，加上首次一共 3 次尝试，第 3 次仍超时后回传失败。"},
      {"code":"# 第一次 create_order 超时，但下游其实已下单 O-001\n# Agent 用同一个 idem_key 再调一次，ORDERS 里有几单？","opts":["1 单","2 单","0 单"],"ans":0,"explain":"下游按幂等键去重，第二次直接返回\"订单已存在 O-001\"，没有重复下单。"},
      {"code":"await asyncio.wait_for(asyncio.to_thread(blocking_fn), timeout=5) 超时后会怎样？","opts":["线程里的 blocking_fn 也被立即终止","调用方收到 TimeoutError，但线程里的函数还在继续运行","程序死锁"],"ans":1,"explain":"wait_for 只能取消协程，取消不了线程；需要硬超时就放进子进程并 kill。"},
    ],
    recall: [
      ["工具失败了，哪些该重试？","超时、429、5xx 等临时错误由 Runtime 退避重试；参数、权限、业务错误不重试，直接回传让模型换做法。"],
      ["写操作超时了能重试吗？","超时等于结果未知，只有带确定性幂等键（run_id + step）且下游按 key 去重时才能重试，否则可能重复执行。"],
      ["为什么重试要加抖动、只在一层做？","抖动避免大量请求同时重试打挂下游；多层各自重试会相乘放大（3×3×3=27 次）。"],
    ],
    task: `运行今天的代码，然后：① 给 <code>call_with_policy</code> 加 <code>deadline</code> 参数，累计退避时间超过 deadline 就提前放弃；② 用 <code>random.Random(42)</code> 给退避加抖动（只打印四舍五入到 2 位的值，保证输出可复现）；③ 写一个 <code>RateLimited(retry_after=3)</code> 异常，命中时按 retry_after 等待而不是指数退避。交付：代码 + 输出。`,
    ai: "我今天给 Agent 的工具执行加了超时、分类重试和幂等键（粘贴代码）。请你扮演后端可靠性方向的面试官：从\"工具超时了怎么办\"开始，连环追问到写操作的重复执行、幂等键怎么生成、多层重试的放大问题。一次只问一个问题，我回答后再追问，不要直接给答案。",
  },

  123: {
    goal: "把工具分成只读、写入、危险三级：只读直接执行、写入记审计、危险操作暂停等人工确认，并让审批和参数绑定，批完不能换参数",
    why: "M18 的面试讲法就是\"工具权限分级是平台安全的第一道门\"；企业客户最关心\"Agent 会不会乱删数据、乱退款\"，这一层是 YokeAgent 能卖给企业的前提",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>权限分级</td><td>按"出事后果"给工具分级：read 只读、write 有副作用可恢复、danger 不可逆或涉及钱</td></tr>
<tr><td>Human-in-the-loop</td><td>人在回路：关键步骤停下来，由人确认后再继续</td></tr>
<tr><td>审批单</td><td>一条持久化记录：哪个 run、要调什么、参数是什么、谁发起、谁批的、什么时候过期</td></tr>
<tr><td>waiting_approval</td><td>run 的一个状态：暂停中，等审批结果</td></tr>
<tr><td>参数哈希绑定</td><td>审批时记下参数的哈希，执行时再算一遍，不一致就拒绝</td></tr>
<tr><td>审计日志</td><td>只追加不修改的操作记录：谁、什么时候、做了什么、谁批准的</td></tr>
</table>
<p><b>结论</b>：工具等级由<b>开发者在注册时定</b>，不由模型决定；执行前先看<b>调用者角色够不够</b>，再按等级处理：<b>read 直接执行，write 执行并记审计，danger 暂停等人批准</b>。批准绑定参数哈希，拒绝也要作为工具结果回传给模型。</p>
<p><b>1. 三级怎么分</b></p>
<table>
<tr><th>等级</th><th>例子</th><th>处理</th></tr>
<tr><td>read</td><td>检索知识库、查订单、读文件</td><td>直接执行</td></tr>
<tr><td>write</td><td>改工单状态、发内部消息、写草稿</td><td>执行 + 审计日志</td></tr>
<tr><td>danger</td><td>退款、删库、对外发邮件、执行 shell、合并代码</td><td>暂停 → 人工确认 → 执行 + 审计</td></tr>
</table>
<p>判断标准是<b>出错后能不能撤回、影响有多大</b>。"对外发邮件"技术上只是一次写入，但发出去收不回，所以算 danger。</p>
<p><b>2. 两道检查：先看人，再看工具</b>：工具等级和用户角色（第 7 周的 RBAC）组合判断。今天代码里 viewer 最多 read、member 最多 write、admin 才能触发 danger。<b>权限不够的连审批都不让发起</b>，否则 member 可以通过 Agent 发起一堆退款审批去骚扰财务。注意这里检查的是<b>发起 run 的用户</b>，不是 Agent 本身，Agent 永远不能拥有比用户更大的权限。</p>
<p><b>3. danger 工具的暂停和恢复</b></p>
<ol>
<li>Runtime 拦下调用，生成审批单写库：run_id、工具、参数、参数哈希、发起人、过期时间。</li>
<li>run 状态改为 waiting_approval，<b>当前进程可以退出</b>，审批可能要几个小时。</li>
<li>通知审批人（页面待办、飞书消息），审批页展示人能看懂的参数和风险说明。</li>
<li>批准：重新加载 run，<b>校验参数哈希一致</b>后执行，审计日志记"谁批准的"。</li>
<li>拒绝：把"用户拒绝了此操作"作为 tool 消息回传，模型可以解释原因或换方案，run 正常继续。</li>
</ol>
<p>第 2 步说明暂停必须是<b>持久化</b>的，不能是在内存里 <code>await input()</code> 等着，这正是第 21 周 LangGraph 的 Checkpoint 和 interrupt 要解决的问题。</p>
<p><b>4. 为什么要绑定参数哈希</b>：审批的是"给 O-1 退款 99 元"，如果执行时参数变成了"退款 9999 元"或者换了表名，审批就失去了意义。今天代码里 ap-2 审批的是 drop_table(orders)，执行时换成 users，被拒绝。这类漏洞叫 TOCTOU（检查时和使用时不一致），审批流里很常见。</p>
<p><b>5. 审批疲劳</b>：如果每个小操作都要确认，审批人很快会闭着眼点"同意"，审批就形同虚设。所以 danger 的范围要小，并配合策略放宽：退款 100 元以下自动通过、同一个 run 内对同一资源只确认一次、测试环境不需要审批。前端可以借鉴 GitHub 删仓库时"输入仓库名才能确认"的设计，让高危操作有一个刻意的动作。</p>
<p><b>6. 审计日志</b>：只追加、不修改、不删除，至少记录时间、租户、用户、run_id、工具、参数、结果、审批人。只读工具一般不进审计（量太大），但要进 Trace（第 30 周）。</p>
<p><b>在 YokeAgent 里</b>：<code>@registry.tool(level="danger")</code> 声明等级；执行器先查 <code>ROLE_MAX[user.role]</code>，再按等级分流；approvals 表存审批单，前端"待审批"页列出并支持批准 / 拒绝；批准后通过任务队列恢复 run。M18 先做到"危险工具调用会暂停并等待确认"，持久化恢复在 M21 用 LangGraph 完成。</p>
<p><b>面试这样答：</b>我按出错后果把工具分成三级：只读直接执行，写入执行并记审计，危险操作暂停等人工确认。等级是开发者注册时定的，模型改不了；执行前还要检查发起 run 的用户角色能触发到哪一级，权限不够连审批都不能发起。危险调用会生成持久化的审批单并把 run 置为等待状态，审批通过后校验参数哈希一致才执行，防止批完换参数；拒绝则作为工具结果回传给模型。为了避免审批疲劳，危险工具范围尽量小，并配合金额阈值等策略自动放行。</p>`,
    code: {"file":"day123_permission.py","verified":true,"src":"# 工具权限分级与人工确认：read 直接执行，write 记审计，danger 暂停等人批准；批准绑定参数哈希，防止批完换参数\nimport hashlib\nimport itertools\nimport json\nfrom dataclasses import dataclass\n\nLEVEL = {\"search_docs\": \"read\", \"update_ticket\": \"write\", \"refund\": \"danger\", \"drop_table\": \"danger\"}\nROLE_MAX = {\"viewer\": \"read\", \"member\": \"write\", \"admin\": \"danger\"}  # 角色最多能触发到哪一级\nORDER = [\"read\", \"write\", \"danger\"]\nAUDIT: list[str] = []\nSEQ = itertools.count(1)\nPENDING: dict[str, dict] = {}  # 待审批：approval_id -> 调用快照（生产环境存数据库，进程重启不丢）\n\n@dataclass\nclass Call:\n    run_id: str\n    user: str\n    role: str\n    tool: str\n    args: dict\n\ndef digest(c: Call) -> str:\n    return hashlib.sha256(json.dumps([c.tool, c.args], sort_keys=True).encode()).hexdigest()[:12]\n\ndef execute(c: Call) -> str:\n    return f\"{c.tool}({c.args}) 已执行\"\n\ndef gate(c: Call) -> str:\n    level = LEVEL.get(c.tool)\n    if level is None:\n        return \"拒绝：未注册的工具\"\n    if ORDER.index(level) > ORDER.index(ROLE_MAX[c.role]):  # 权限不够连审批都不给发起\n        return f\"拒绝：{c.role} 不能调用 {level} 级工具 {c.tool}\"\n    if level == \"danger\":\n        aid = f\"ap-{next(SEQ)}\"\n        PENDING[aid] = {\"call\": c, \"hash\": digest(c)}\n        return f\"已暂停：{c.tool} 需要人工确认，审批单 {aid}（run 状态 -> waiting_approval）\"\n    if level == \"write\":\n        AUDIT.append(f\"{c.user} {c.tool} {json.dumps(c.args, ensure_ascii=False)}\")\n    return execute(c)\n\ndef resume(aid: str, approver: str, approved: bool, call_now: Call) -> str:\n    \"\"\"审批回来后恢复执行；执行时的参数必须和审批时一模一样\"\"\"\n    item = PENDING.pop(aid)\n    if not approved:\n        return f\"{approver} 拒绝了 {aid}，把\\\"用户拒绝\\\"作为工具结果回传给模型\"\n    if digest(call_now) != item[\"hash\"]:\n        return f\"拒绝：{aid} 审批的参数和现在要执行的不一致\"\n    AUDIT.append(f\"{approver} 批准 {call_now.user} {call_now.tool} {json.dumps(call_now.args, ensure_ascii=False)}\")\n    return execute(call_now)\n\nalice = dict(run_id=\"r7\", user=\"alice\", role=\"member\")\nboss = dict(run_id=\"r8\", user=\"bob\", role=\"admin\")\nprint(gate(Call(**alice, tool=\"search_docs\", args={\"q\": \"退款规则\"})))\nprint(gate(Call(**alice, tool=\"update_ticket\", args={\"id\": 12, \"status\": \"处理中\"})))\nprint(gate(Call(**alice, tool=\"refund\", args={\"order\": \"O-1\", \"amount\": 99})))\nprint(gate(Call(**dict(alice, role=\"viewer\"), tool=\"update_ticket\", args={\"id\": 12})))\nrefund = Call(**boss, tool=\"refund\", args={\"order\": \"O-1\", \"amount\": 99})\nprint(gate(refund))\nprint(resume(\"ap-1\", \"财务-王\", True, refund))\nprint(gate(Call(**boss, tool=\"drop_table\", args={\"table\": \"orders\"})))\nprint(resume(\"ap-2\", \"DBA-李\", True, Call(**boss, tool=\"drop_table\", args={\"table\": \"users\"})))\nprint(gate(Call(**boss, tool=\"drop_table\", args={\"table\": \"orders\"})))\nprint(resume(\"ap-3\", \"DBA-李\", False, Call(**boss, tool=\"drop_table\", args={\"table\": \"orders\"})))\nprint(\"审计日志:\")\nfor line in AUDIT:\n    print(\" \", line)","run":"python day123_permission.py","output":"search_docs({'q': '退款规则'}) 已执行\nupdate_ticket({'id': 12, 'status': '处理中'}) 已执行\n拒绝：member 不能调用 danger 级工具 refund\n拒绝：viewer 不能调用 write 级工具 update_ticket\n已暂停：refund 需要人工确认，审批单 ap-1（run 状态 -> waiting_approval）\nrefund({'order': 'O-1', 'amount': 99}) 已执行\n已暂停：drop_table 需要人工确认，审批单 ap-2（run 状态 -> waiting_approval）\n拒绝：ap-2 审批的参数和现在要执行的不一致\n已暂停：drop_table 需要人工确认，审批单 ap-3（run 状态 -> waiting_approval）\nDBA-李 拒绝了 ap-3，把\"用户拒绝\"作为工具结果回传给模型\n审计日志:\n  alice update_ticket {\"id\": 12, \"status\": \"处理中\"}\n  财务-王 批准 bob refund {\"order\": \"O-1\", \"amount\": 99}"},
    quiz: [
      {"code":"# 运行今天的代码，alice（member）调用 refund\n# 输出是？","opts":["已暂停：refund 需要人工确认","拒绝：member 不能调用 danger 级工具 refund","refund 已执行"],"ans":1,"explain":"member 最多只能触发 write 级工具，权限不够连审批都不能发起。"},
      {"code":"# ap-2 审批的是 drop_table(orders)，执行时参数变成了 users\n# 结果是？","opts":["按审批执行 drop_table(orders)","拒绝：审批的参数和现在要执行的不一致","执行 drop_table(users)"],"ans":1,"explain":"执行前重新计算参数哈希，和审批时记录的不一致就拒绝，防止批完换参数。"},
      {"code":"# 程序结束时，审计日志有几行？","opts":["2 行","3 行","5 行"],"ans":0,"explain":"只读的 search_docs 不审计；alice 的 update_ticket 记 1 行；refund 批准后记 1 行；ap-2 被拒、ap-3 被审批人拒绝都没执行。"},
      {"code":"审批人拒绝了一个危险操作，Runtime 应该怎么做？","opts":["直接终止 run 并报错","把\"用户拒绝\"作为 tool 结果回传，让模型解释或换方案","自动重新发起审批"],"ans":1,"explain":"拒绝是正常业务结果，回传后模型可以告诉用户原因或换一条路，run 正常继续。"},
    ],
    recall: [
      ["工具权限怎么分级处理？","read 直接执行；write 执行并写审计；danger 暂停生成审批单，人工批准后才执行。等级由开发者注册时定，执行前还要检查用户角色。"],
      ["危险操作的审批流有哪些坑？","暂停必须持久化（审批可能几小时）；审批要绑定参数哈希防止批完换参数；拒绝要回传给模型；范围过大会导致审批疲劳。"],
    ],
    task: `运行今天的代码，然后：① 给审批单加 <code>expires_at</code>（用假时钟），过期后 <code>resume</code> 返回"审批已过期，请重新发起"；② 加一条策略：<code>refund</code> 的 amount 小于 100 时自动通过，但仍写审计日志并标注"策略自动通过"；③ 画出（或用文字写出）审批单的状态机：pending → approved / rejected / expired。交付：代码、输出和状态机。`,
    ai: "我今天实现了工具权限分级和危险操作的人工确认（粘贴代码）。请你扮演一位关心安全的企业客户 CTO 来质询我：\"你们的 Agent 会不会乱删数据、乱退款？\"然后连环追问权限模型、审批流程、审批被绕过的可能、审计。一次只问一个问题，我回答后再追问，不要替我回答，最后告诉我哪里最不能让客户放心。",
  },

  124: {
    goal: "能给工具结果做裁剪（文本头尾截断、列表只留前 N 条、完整内容外置），并在整段上下文超预算时优先压缩旧的工具结果",
    why: "M18 验收要求\"工具返回内容超长时自动截断\"；工具结果是 Agent 最大的 token 来源，面试问\"Agent 的上下文怎么管\"时这是必答点",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>上下文预算</td><td>一次请求里最多能放多少 token：窗口大小减去系统提示、工具 Schema 和预留给输出的部分</td></tr>
<tr><td>头尾截断</td><td>长文本只保留开头和结尾，中间换成"省略 N 字符"</td></tr>
<tr><td>artifact 外置</td><td>完整结果另存（对象存储 / 数据库），上下文里只放引用，模型需要时再用工具读取</td></tr>
<tr><td>压缩占位</td><td>旧的工具结果内容换成一行"已压缩，需要时读取"，消息本身保留</td></tr>
<tr><td>token 估算</td><td>调用前粗略估计 token 数，用于预判；精确值以模型返回的 usage 为准</td></tr>
<tr><td>Lost in the middle</td><td>上下文太长时，模型对中间部分的信息利用变差</td></tr>
</table>
<p><b>结论</b>：上下文是有预算的资源，工具结果是最大的开销。管理分两层：<b>单个结果入场前就裁剪</b>（并告诉模型被裁了、怎么拿全文），<b>整段上下文超预算时先压缩最旧的工具结果</b>，系统提示、用户问题和最近几步不动。</p>
<p><b>1. 为什么工具结果要管</b></p>
<ul>
<li><b>贵</b>：一个 SQL 查询或一份日志就可能几万 token，而且第 115 天讲过历史每轮全量重发，第 2 步拿到的大结果，后面每一步都要再付一次钱。</li>
<li><b>撑爆</b>：超过上下文窗口直接报错，run 失败。</li>
<li><b>变笨</b>：上下文越长，模型越容易忽略中间的关键信息，回答质量反而下降。</li>
</ul>
<p><b>2. 第一层：单个结果入场前裁剪</b></p>
<table>
<tr><th>结果类型</th><th>裁剪方式</th></tr>
<tr><td>日志、命令输出</td><td>头尾截断，对齐到整行；报错通常在结尾，所以尾部要留</td></tr>
<tr><td>列表、查询结果</td><td>只留前 N 条，附上 total 和 truncated，让模型决定要不要翻页</td></tr>
<tr><td>JSON 对象</td><td>只保留模型需要的字段，去掉 id 以外的内部字段、空值</td></tr>
<tr><td>网页、文档</td><td>转纯文本，按相关度只取片段（第 12～13 周的检索思路）</td></tr>
</table>
<p>最好的裁剪发生在<b>设计工具时</b>：search 返回片段而不是整篇文档，list 默认分页，接口天生就是"给模型看的"。</p>
<p><b>3. 一定要告诉模型"被裁了"</b>：今天的截断结果里写着"省略 1368 字符，完整内容 artifact://run9/step2.log"。如果悄悄截断，模型会以为自己看到了全部，得出"日志里没有错误"这种错误结论。告诉它被裁了，并给一个 <code>read_artifact(ref, offset)</code> 工具，它就能按需读取。</p>
<p><b>4. 第二层：整段上下文超预算</b></p>
<pre>可用预算 = 上下文窗口 - 系统提示 - 工具 Schema - 预留输出（max_tokens）
超了怎么办（按顺序）：
  ① 最旧的 tool 结果换成占位符         ← 今天代码做的
  ② 更早的几轮对话压缩成摘要           ← 第 15 周学过
  ③ 还不够：停下，stop_reason=context_overflow</pre>
<ul>
<li><b>换内容，不删消息</b>：tool 消息被删掉，assistant 里的 tool_call_id 就对不上了，真实 API 直接报 400（第 115 天的硬规则）。所以只把 content 换成占位符。</li>
<li><b>不动的部分</b>：system、用户的问题、最近 keep_recent 条。今天代码只压缩了第 2 条（最旧的告警列表），压完就够预算了，CPU 曲线保留。</li>
<li><b>不改原历史</b>：代码里先复制再改，数据库里的 steps 永远是完整的，只有"发给模型的视图"被压缩。前端类比：Redux 里存完整数据，selector 只取页面需要的部分。</li>
</ul>
<p><b>5. 和 Prompt 缓存的冲突</b>：压缩会改动历史前缀，导致缓存命中失效（第 11 周）。不要每一轮都压一点，而是超过阈值时一次压一大段，压完之后的前缀又能稳定命中缓存。</p>
<p><b>6. token 估算</b>：今天用"中文 1 字约 1 token、其他约 4 字符 1 token"粗估，只用于调用前判断要不要压缩；生产环境用对应模型的分词器，账单和预算统计以模型返回的 usage 为准。</p>
<p><b>在 YokeAgent 里</b>：Registry 元数据加 <code>max_chars</code>，执行器统一裁剪并把全文存到 artifacts 表；Runner 每次调模型前调用 <code>fit_budget</code> 生成发给模型的视图；看板统计每个工具的平均结果长度，长期偏大的工具要改设计。</p>
<p><b>面试这样答：</b>我把上下文当成有预算的资源管。第一层在工具结果入场前裁剪：日志做头尾截断、列表只留前 N 条并带 total、完整内容存成 artifact，并明确告诉模型被截断了、可以用工具按需读取，避免它误以为看到了全部。第二层在每次调模型前检查整段上下文，超预算时先把最旧的工具结果换成占位符，再把早期对话压缩成摘要，系统提示、用户问题和最近几步不动；只换内容不删消息，保证 tool_call_id 配对不报错。原始历史完整落库，压缩的只是发给模型的视图。</p>`,
    code: {"file":"day124_truncate.py","verified":true,"src":"# 工具结果裁剪与上下文预算：单个结果头尾截断 / 列表只留前 N 条；整段对话超预算时先压缩旧的工具结果\nimport json\nimport math\n\ndef est_tokens(text: str) -> int:\n    \"\"\"粗估 token：中文约 1 字 1 token，其余约 4 字符 1 token（生产环境用 tiktoken 等分词器）\"\"\"\n    cjk = sum(1 for ch in text if \"\\u4e00\" <= ch <= \"\\u9fff\")\n    return cjk + math.ceil((len(text) - cjk) / 4)\n\nARTIFACTS: dict[str, str] = {}  # 完整结果另存（生产环境放对象存储），模型需要时再用工具按需读取\n\ndef clip_text(text: str, max_chars: int, ref: str) -> str:\n    if len(text) <= max_chars:\n        return text\n    ARTIFACTS[ref] = text\n    head, tail = text[: max_chars * 2 // 3], text[-(max_chars // 3):]  # 日志类结果：开头和结尾最有用\n    head, tail = head[: head.rfind(\"\\n\") + 1 or None], tail[tail.find(\"\\n\") + 1:]  # 对齐到整行，不切半行\n    return f\"{head}...[省略 {len(text) - len(head) - len(tail)} 字符，完整内容 {ref}]...\\n{tail}\"\n\ndef clip_rows(rows: list[dict], keep: int) -> str:\n    \"\"\"列表结果只留前 keep 条，并告诉模型一共多少条，让它决定要不要翻页\"\"\"\n    return json.dumps({\"total\": len(rows), \"shown\": rows[:keep], \"truncated\": len(rows) > keep}, ensure_ascii=False)\n\ndef fit_budget(messages: list[dict], budget: int, keep_recent: int = 2) -> list[dict]:\n    \"\"\"超预算时从最旧的 tool 消息开始换成占位符；system、user 和最近 keep_recent 条不动\"\"\"\n    msgs = [dict(m) for m in messages]  # 不改原历史，原历史还要写库\n    total = lambda: sum(est_tokens(m[\"content\"]) for m in msgs)\n    for i, m in enumerate(msgs[: len(msgs) - keep_recent]):\n        if total() <= budget:\n            break\n        if m[\"role\"] == \"tool\":\n            m[\"content\"] = f\"[第 {i} 条工具结果已压缩，需要时调用 read_artifact]\"\n    return msgs\n\nlog = \"\\n\".join(f\"2026-12-01 10:00:{i:02d} INFO request ok\" for i in range(40)) + \"\\nERROR db timeout at pool.acquire\"\nclipped = clip_text(log, 120, \"artifact://run9/step2.log\")\nprint(clipped)\nprint(\"原始\", est_tokens(log), \"tokens -> 裁剪后\", est_tokens(clipped), \"tokens\")\n\nrows = [{\"id\": i, \"title\": f\"工单{i}\"} for i in range(1, 501)]\nprint(clip_rows(rows, keep=3))\n\nhistory = [\n    {\"role\": \"system\", \"content\": \"你是运维 Agent\"},\n    {\"role\": \"user\", \"content\": \"排查昨晚的告警\"},\n    {\"role\": \"tool\", \"content\": \"告警列表 \" * 300},\n    {\"role\": \"tool\", \"content\": \"CPU 曲线 \" * 60},\n    {\"role\": \"assistant\", \"content\": \"数据库连接池可能耗尽，我去看日志\"},\n    {\"role\": \"tool\", \"content\": clipped},\n]\nbefore = sum(est_tokens(m[\"content\"]) for m in history)\nfitted = fit_budget(history, budget=600)\nafter = sum(est_tokens(m[\"content\"]) for m in fitted)\nprint(f\"上下文 {before} -> {after} tokens（预算 600）\")\nfor m in fitted:\n    print(f\"  {m['role']:9} {m['content'][:28]!r}\")","run":"python day124_truncate.py","output":"2026-12-01 10:00:00 INFO request ok\n2026-12-01 10:00:01 INFO request ok\n...[省略 1368 字符，完整内容 artifact://run9/step2.log]...\nERROR db timeout at pool.acquire\n原始 368 tokens -> 裁剪后 45 tokens\n{\"total\": 500, \"shown\": [{\"id\": 1, \"title\": \"工单1\"}, {\"id\": 2, \"title\": \"工单2\"}, {\"id\": 3, \"title\": \"工单3\"}], \"truncated\": true}\n上下文 1544 -> 288 tokens（预算 600）\n  system    '你是运维 Agent'\n  user      '排查昨晚的告警'\n  tool      '[第 2 条工具结果已压缩，需要时调用 read_art'\n  tool      'CPU 曲线 CPU 曲线 CPU 曲线 CPU 曲线 '\n  assistant '数据库连接池可能耗尽，我去看日志'\n  tool      '2026-12-01 10:00:00 INFO req'"},
    quiz: [
      {"code":"# 运行今天的代码，40 行日志 + 1 行 ERROR，裁到 120 字符\n# 估算 token 从多少降到多少？","opts":["368 → 45","368 → 120","1544 → 288"],"ans":0,"explain":"原始日志估算 368 tokens，头尾截断后只剩 2 行开头 + 省略提示 + ERROR 行，约 45 tokens。1544 → 288 是整段上下文压缩的结果。"},
      {"code":"# fit_budget(history, budget=600) 之后\n# 哪条工具结果被换成了占位符？","opts":["告警列表和 CPU 曲线都被换了","只有最旧的告警列表","最新的日志结果"],"ans":1,"explain":"从最旧的 tool 消息开始压缩，压完告警列表就降到预算以内，后面的不再动；最近 2 条本来就受保护。"},
      {"code":"上下文超预算时，为什么把旧 tool 消息的 content 换成占位符，而不是直接删掉这条消息？","opts":["删除比替换慢","删掉后 assistant 里的 tool_call_id 没有对应结果，API 会报错","占位符能让模型恢复原内容"],"ans":1,"explain":"每个 tool_call_id 都要有对应的 tool 消息，这是消息格式的硬规则。"},
      {"code":"工具结果被截断，但没有告诉模型，最可能出现什么问题？","opts":["模型调用变慢","模型以为看到了全部内容，得出错误结论","API 返回 400"],"ans":1,"explain":"比如日志尾部的 ERROR 被裁掉，模型会说\"日志里没有错误\"。必须标明省略了多少、怎么读取全文。"},
    ],
    recall: [
      ["工具结果太长怎么处理？","入场前按类型裁剪（日志头尾截断、列表前 N 条 + total）、全文存 artifact，并告诉模型被截断以及怎么按需读取。"],
      ["整段上下文超预算怎么办？","先把最旧的工具结果换成占位符，再把早期对话摘要化，保留 system、用户问题和最近几步；只换内容不删消息；原历史完整落库。"],
    ],
    task: `运行今天的代码，然后：① 实现 <code>read_artifact(ref, offset, limit)</code>，让模型能按需分段读取被截断的日志；② 给 <code>clip_rows</code> 加 <code>fields</code> 参数，只保留指定字段；③ 在 <code>fit_budget</code> 里加第二步：压完所有旧工具结果还超预算时，把最早的一条 assistant 消息换成"[早期推理已省略]"，仍超就返回 <code>None</code> 表示 context_overflow。交付：代码 + 输出。`,
    ai: "我今天实现了工具结果裁剪和上下文预算控制（粘贴代码）。请你扮演面试官，问我\"一个 Agent 跑了 30 步，上下文快满了，你怎么办\"，然后根据我的回答连环追问：裁剪策略、怎么让模型知道被裁了、压缩时的消息格式问题、和 Prompt 缓存的冲突。一次只问一个，不要直接给答案。",
  },

  125: {
    goal: "项目日 M18：给 YokeAgent 做 Tool Registry：@tool 装饰器自动生成 Schema，统一执行器负责校验、权限分级、超时和结果截断，危险工具暂停等人工确认",
    why: "工具系统是 Agent 平台的地基，下周的 MCP 工具、后面的沙箱和审计都挂在它上面；\"工具权限分级\"是 YokeAgent 面向企业的核心卖点",
    theory: `
<p>今天是<b>项目日（3 小时）</b>，目标是 <b>M18：Tool Registry</b>。技术栈：Pydantic + 装饰器。交付物：用装饰器注册工具，自动生成 Schema；工具分只读、写入、危险三级，危险工具需要人工确认。下面 7 步按顺序做，每步单独提交一次。以 pydantic 2.14.4 为准。</p>
<p><b>第 1 步：目录和数据结构（15 分钟）</b></p>
<pre>yoke/tools/
  registry.py     # Tool 数据结构、@tool 装饰器、Registry
  executor.py     # 统一执行：校验 → 权限 → 超时 → 截断
  context.py      # RunContext(tenant_id, user_id, role, run_id, step)
  builtin/kb.py   # 知识库检索等内置工具，各模块自己注册</pre>
<p>Tool 元数据至少包括：<code>level</code>、<code>timeout</code>、<code>idempotent</code>、<code>max_chars</code>。</p>
<p><b>第 2 步：@tool 装饰器和 Schema（30 分钟）</b>：照第 120 天实现。补两点：参数类型是 <code>RunContext</code> 的跳过，不进参数模型（第 121 天）；<code>create_model</code> 时传 <code>__config__=ConfigDict(extra="forbid")</code>。<b>验收点</b>：打印 <code>registry.schemas()</code>，required、enum、minimum / maximum 都正确，没有 tenant_id。</p>
<p><b>第 3 步：统一执行器（30 分钟）</b></p>
<pre>async def call(name, raw_args, ctx, approved=False) -> tuple[Status, str]:
    ① 查工具        不存在 → ("error", "可用工具：...")
    ② 校验参数      model_validate_json，失败 → ("error", 字段错误列表)
    ③ 检查权限      角色不够 → ("error", "无权限")；danger 且未批准 → ("need_approval", ...)
    ④ 写审计        level != read 时记录
    ⑤ 带超时执行    wait_for(timeout)，超时 → ("timeout", 带建议的说明)
    ⑥ 截断结果      超过 max_chars → 截断并标注原长，全文存 artifact</pre>
<p><b>顺序有讲究</b>：先校验再走审批，审批人看到的是已经校验过、规范化的参数；权限检查在执行之前，任何异常都不能跳过它。</p>
<p><b>第 4 步：超时与重试（20 分钟）</b>：照第 122 天，超时取 <code>min(tool.timeout, run 剩余时间)</code>；只读工具的临时错误自动退避重试 1～2 次；写工具从 ctx 生成幂等键 <code>f"{run_id}:{step}"</code> 传给下游。</p>
<p><b>第 5 步：危险工具暂停（35 分钟）</b></p>
<ul>
<li>建 <code>approvals</code> 表：id、run_id、tool、args、args_hash、requested_by、status、decided_by、expires_at。</li>
<li>执行器返回 need_approval 时，Runner 写审批单，把 run 状态改为 <code>waiting_approval</code> 并结束本次执行（stop_reason 同名）。</li>
<li>接口：<code>GET /approvals?status=pending</code>、<code>POST /approvals/{id}/approve</code>、<code>POST /approvals/{id}/reject</code>，只有 admin 能批。</li>
<li>批准后把 run 重新丢进任务队列，带 <code>approved=True</code> 执行这一个调用并校验 args_hash；完整的断点恢复在 M21 用 LangGraph Checkpoint 重做，今天能"暂停并等待确认"即可。</li>
</ul>
<p><b>第 6 步：结果截断（20 分钟）</b>：照第 124 天，按 max_chars 截断并标注原长，全文写 artifacts 表；注册一个只读工具 <code>read_artifact(ref, offset)</code>。</p>
<p><b>第 7 步：接入 M17 Runner + 测试（30 分钟）</b>：把 Runner 里的 <code>TOOLS</code> dict 换成 <code>registry</code>，tool 消息内容用执行器返回的 content。测试对应 4 条验收标准，各至少 1 个：Schema 生成正确、超时回传、危险工具暂停（且未写审计）、超长截断；再加参数错误回传和权限不足两个。</p>
<p>下面的代码是执行器的<b>最小可运行版本</b>（审批用 approved 参数模拟，审计用列表代替数据库），先跑通再拆进上面的目录结构。</p>
<p><b>常见坑汇总</b>：get_type_hints 没加 include_extras，描述全丢；tenant_id 出现在 Schema 里；审批放在校验之前，审批人看到的是乱七八糟的原始参数；同步阻塞的工具用 to_thread 包了以为能超时取消；截断时没告诉模型；need_approval 被当成错误回传给模型，模型以为失败了反复重试。</p>
<p><b>面试这样答：</b>YokeAgent 的工具用装饰器注册，从类型注解自动生成 JSON Schema，同一个 Pydantic 模型也负责参数校验，tenant_id 这类身份参数由 Runtime 注入、不进 Schema。所有调用走统一执行器：校验、权限、审计、超时、截断按固定顺序执行。工具权限分级是平台安全的第一道门：只读工具直接执行，写入工具记审计，危险工具必须人点确认，审批绑定参数哈希防止批完换参数。超时结果带建议回传给模型，超长结果截断并标注原长，全文存成 artifact 按需读取。</p>`,
    code: {"file":"day125_m18_registry.py","verified":true,"deps":["pydantic==2.14.4"],"src":"# M18 最小闭环：@tool 生成 Schema → 参数校验 → 权限分级（danger 暂停等确认）→ 超时 → 结果截断，每条验收标准都有测试\nimport asyncio\nimport inspect\nfrom dataclasses import dataclass\nfrom typing import Annotated, Any, Callable, Literal, get_type_hints\nfrom pydantic import BaseModel, ConfigDict, Field, ValidationError, create_model\n\n@dataclass\nclass Tool:\n    level: Literal[\"read\", \"write\", \"danger\"]\n    timeout: float\n    args: type[BaseModel]\n    fn: Callable\n\nStatus = Literal[\"ok\", \"error\", \"timeout\", \"need_approval\"]  # Runner 按状态决定继续 / 暂停，content 回填给模型\n\nclass Registry:\n    def __init__(self, max_chars: int = 200):\n        self.tools: dict[str, Tool] = {}\n        self.max_chars, self.audit = max_chars, []\n    def tool(self, level: Literal[\"read\", \"write\", \"danger\"] = \"read\", timeout: float = 5.0):\n        def deco(fn: Callable) -> Callable:\n            hints = get_type_hints(fn, include_extras=True)\n            fields: dict[str, Any] = {p.name: (hints[p.name], ... if p.default is p.empty else p.default)\n                                      for p in inspect.signature(fn).parameters.values()}\n            model = create_model(fn.__name__, __config__=ConfigDict(extra=\"forbid\"), **fields)\n            self.tools[fn.__name__] = Tool(level, timeout, model, fn)\n            return fn\n        return deco\n    def schemas(self) -> list[dict]:\n        return [{\"type\": \"function\", \"function\": {\"name\": t.fn.__name__, \"description\": inspect.getdoc(t.fn),\n                 \"parameters\": t.args.model_json_schema()}} for t in self.tools.values()]\n    async def call(self, name: str, raw_args: str, approved: bool = False) -> tuple[Status, str]:\n        t = self.tools.get(name)\n        if t is None:\n            return (\"error\", f\"不存在工具 {name}，可用：{sorted(self.tools)}\")\n        try:\n            args = t.args.model_validate_json(raw_args)\n        except ValidationError as e:\n            return (\"error\", \"; \".join(f\"{'.'.join(map(str, x['loc']))}: {x['msg']}\" for x in e.errors()))\n        if t.level == \"danger\" and not approved:  # Runner 收到这个状态就把 run 置为 waiting_approval\n            return (\"need_approval\", f\"{name} 是危险操作，已暂停等待人工确认\")\n        if t.level != \"read\":\n            self.audit.append(f\"{name} {raw_args}\")\n        try:\n            out = str(await asyncio.wait_for(t.fn(**args.model_dump()), timeout=t.timeout))\n        except TimeoutError:\n            return (\"timeout\", f\"{name} 超过 {t.timeout}s 未返回，已取消，请缩小范围或换个工具\")\n        if len(out) > self.max_chars:\n            out = out[: self.max_chars] + f\"...[截断，原长 {len(out)} 字符]\"\n        return (\"ok\", out)\n\nreg = Registry()\n\n@reg.tool()\nasync def search_kb(query: Annotated[str, Field(description=\"关键词\")], top_k: Annotated[int, Field(ge=1, le=10)] = 3) -> str:\n    \"\"\"检索知识库\"\"\"\n    return \" | \".join(f\"{query}-{i}\" for i in range(top_k)) if query != \"全部\" else \"x\" * 1000\n@reg.tool(timeout=0.05)\nasync def export_report(month: str) -> str:\n    \"\"\"导出月报\"\"\"\n    await asyncio.sleep(10)\n    return \"不会返回\"\n@reg.tool(level=\"danger\")\nasync def delete_kb(kb_id: str) -> str:\n    \"\"\"删除知识库，不可恢复\"\"\"\n    return f\"已删除 {kb_id}\"\nasync def main() -> None:\n    p = reg.schemas()[0][\"function\"][\"parameters\"]\n    assert p[\"required\"] == [\"query\"] and p[\"properties\"][\"top_k\"][\"maximum\"] == 10; print(\"PASS 自动生成 Schema\")\n    status, msg = await reg.call(\"export_report\", '{\"month\": \"11\"}')\n    assert status == \"timeout\"; print(\"PASS 超时回传:\", msg)\n    status, msg = await reg.call(\"delete_kb\", '{\"kb_id\": \"kb1\"}')\n    assert status == \"need_approval\" and reg.audit == []; print(\"PASS 危险工具暂停:\", msg)\n    status, msg = await reg.call(\"delete_kb\", '{\"kb_id\": \"kb1\"}', approved=True)\n    assert msg == \"已删除 kb1\" and reg.audit == ['delete_kb {\"kb_id\": \"kb1\"}']; print(\"PASS 确认后执行并审计\")\n    status, msg = await reg.call(\"search_kb\", '{\"query\": \"全部\"}')\n    assert msg.endswith(\"[截断，原长 1000 字符]\"); print(\"PASS 超长截断:\", msg[-20:])\n    print(\"参数错误:\", await reg.call(\"search_kb\", '{\"query\": \"退款\", \"top_k\": 50}'))\nasyncio.run(main())","run":"uv run --with pydantic==2.14.4 python day125_m18_registry.py","output":"PASS 自动生成 Schema\nPASS 超时回传: export_report 超过 0.05s 未返回，已取消，请缩小范围或换个工具\nPASS 危险工具暂停: delete_kb 是危险操作，已暂停等待人工确认\nPASS 确认后执行并审计\nPASS 超长截断: xx...[截断，原长 1000 字符]\n参数错误: ('error', 'top_k: Input should be less than or equal to 10')"},
    quiz: [
      {"code":"# 运行今天的代码，最后一行\nprint(\"参数错误:\", await reg.call(\"search_kb\", '{\"query\": \"退款\", \"top_k\": 50}'))","opts":["参数错误: ('ok', '退款-0 | 退款-1 | ...')","参数错误: ('error', 'top_k: Input should be less than or equal to 10')","参数错误: ('timeout', ...)"],"ans":1,"explain":"top_k 用 Field(le=10) 限制了最大值，50 校验失败，返回 error 和字段级错误信息。"},
      {"code":"第一次调用 delete_kb（未批准）之后，reg.audit 是？","opts":["[]","['delete_kb {\"kb_id\": \"kb1\"}']","抛出异常"],"ans":0,"explain":"未批准时在写审计之前就返回 need_approval，什么都没执行，所以审计为空；批准后执行才记录。"},
      {"code":"执行器里为什么\"参数校验\"要放在\"危险工具审批\"之前？","opts":["校验比审批快","审批人看到的是校验过、规范化的参数，不会批一个本来就会失败的调用","顺序无所谓"],"ans":1,"explain":"先校验，非法参数直接回传给模型修正，审批单里只有合法参数。"},
      {"code":"Runner 收到执行器返回的 need_approval，应该怎么做？","opts":["当作错误回传给模型，让它重试","写审批单，run 置为 waiting_approval 并结束本次执行","自动批准后继续"],"ans":1,"explain":"need_approval 不是错误，是暂停信号；当错误回传会让模型反复重试。"},
    ],
    recall: [
      ["M18 的统一执行器做了哪几步？","查工具 → Pydantic 校验 → 权限分级（danger 未批准就暂停）→ 非只读写审计 → 带超时执行 → 超长截断，返回 (status, content)。"],
      ["M18 里危险工具怎么\"暂停并等待确认\"？","执行器返回 need_approval，Runner 写审批单、run 置为 waiting_approval；admin 批准后重新入队，校验参数哈希后执行。"],
    ],
    task: `按上面 7 步完成 M18，提交到 YokeAgent 仓库，README 的"Agent Runtime"一节补上"工具系统"：执行器流程图和三级权限表。<b>验收标准</b>（和"项目"页一致）：① @tool 装饰器从类型注解生成 JSON Schema；② 工具执行有超时，超时结果回传给模型；③ 危险工具调用会暂停并等待确认；④ 工具返回内容超长时自动截断。跑一遍 <code>uv run pytest -q tests/tools</code> 截图。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M18：Tool Registry、统一执行器、三级权限和危险工具人工确认（粘贴 registry.py、executor.py 和测试）。请按大厂安全和可靠性 Code Review 的标准审查：重点看权限能不能被绕过、超时是否真的生效、审批参数能不能被替换、截断后模型是否知情。只列问题、风险等级和原因，让我自己改，不要直接给改好的代码。",
  },

  126: {
    goal: "闭卷复盘第 18 周：Tool Registry、参数校验与错误回传、超时重试与幂等、权限分级与人工确认、结果裁剪与上下文预算",
    why: "\"你的 Agent 工具系统怎么设计\"是 Agent 平台岗的必考题，追问会落到安全、可靠性和成本三个方向；这周的内容正好覆盖这三条线",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>15 分钟</b>：白纸画出一次工具调用的完整路径：模型返回 tool_call → 查 Registry → Pydantic 校验 → 角色和等级检查 → 审批（danger）→ 审计 → 带超时执行（重试 / 幂等）→ 截断 → 回填 tool 消息。每个环节写一个"失败时返回什么"。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 120～125 天内容，标出白纸上漏掉的环节和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>Agent 架构</b> 模拟面试（重点工具系统）；时间够再做一轮 <b>项目深挖</b>，把 M17 + M18 连起来讲。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M18 没做完的验收项。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>120 Tool Registry</td><td>装饰器读签名 + 类型注解 → create_model → Schema；签名是唯一真相；元数据；工具描述写法</td><td>手写 Schema 漂移；忘了 include_extras；工具挂太多</td></tr>
<tr><td>121 校验与回传</td><td>model_validate_json；一次回传全部错误；宽松模式 + extra=forbid；身份参数从上下文注入</td><td>tenant_id 进 Schema；一次只报一个错；回传堆栈</td></tr>
<tr><td>122 超时与重试</td><td>每个工具单独超时；先分类再重试；写操作超时 = 结果未知；确定性幂等键；只在一层重试</td><td>参数错误也重试；to_thread 以为能取消；幂等键用随机数</td></tr>
<tr><td>123 权限与确认</td><td>read / write / danger；先看角色再看等级；持久化审批单；参数哈希绑定；拒绝也回传</td><td>让模型决定等级；审批在内存里等；审批疲劳</td></tr>
<tr><td>124 裁剪与预算</td><td>入场前裁剪 + 告知 + artifact；超预算先压最旧工具结果；只换内容不删消息；原历史完整落库</td><td>悄悄截断；删掉 tool 消息导致 400；每轮都压破坏缓存</td></tr>
<tr><td>125 M18</td><td>统一执行器 6 步顺序；need_approval 不是错误；4 条验收各有测试</td><td>审批放在校验前；need_approval 当错误回传</td></tr>
</table>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>10 分钟内画出执行器的 6 步，并说出每一步失败时返回的状态和内容。</li>
<li>被问"Agent 能不能删用户数据"时，能从等级、角色、审批、参数绑定、审计五层答完整。</li>
<li>被问"工具超时了你会重试吗"时，第一句话是"先看它是不是写操作"。</li>
<li>周测 6 题对 5 题以上，错的题能说清为什么。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>Agent 架构</b>。工具系统的题面试官通常这样追：<b>"工具怎么注册" → "参数错了怎么办" → "怎么防止越权" → "危险操作怎么控制" → "结果太长怎么办"</b>。回答时把 M17 和 M18 连起来讲：Runner 管"什么时候停"，Registry 和执行器管"每一次调用安不安全、可不可靠"。下周学 MCP 后，可以补一句"外部 MCP 工具也走同一个执行器，所以权限和审计不用重做"。</p>
<p><b>面试这样答：</b>我的工具系统分三块。注册：装饰器从类型注解生成 Schema 和校验模型，元数据里有权限等级、超时、是否幂等。执行：统一执行器按"校验 → 权限 → 审计 → 超时 → 截断"的顺序处理，所有失败都转成模型能看懂的错误回传；临时错误退避重试，写操作只有带幂等键才重试。安全：身份参数从登录态注入，工具分只读、写入、危险三级，危险操作持久化审批并绑定参数哈希。结果超长时截断并告知模型，上下文超预算时先压缩最旧的工具结果。</p>`,
    quiz: [
      {"code":"get_type_hints(fn) 没有传 include_extras=True，生成的 Schema 会缺什么？","opts":["工具名","Annotated 里 Field 写的 description 和取值范围","required 列表"],"ans":1,"explain":"默认会剥掉 Annotated，只剩原始类型。（第 120 天）"},
      {"code":"工具 list_orders 要按租户查询，tenant_id 应该从哪来？","opts":["工具参数，由模型填写","系统提示词里告诉模型","Runtime 从登录态注入 RunContext，不进 Schema"],"ans":2,"explain":"决定权限的参数不能交给模型，否则一次提示注入就能越权。（第 121 天）"},
      {"code":"create_order 调用超时了，下游没有幂等支持，Runtime 应该？","opts":["立即自动重试 3 次","不自动重试，回传\"结果未知\"，必要时转人工核对","当作成功处理"],"ans":1,"explain":"写操作超时意味着可能已经执行，盲目重试会重复下单。（第 122 天）"},
      {"code":"管理员批准了 refund(order=\"O-1\", amount=99)，执行时参数变成了 amount=9999，应该？","opts":["照常执行，已经批准过了","参数哈希不一致，拒绝执行","按 99 执行"],"ans":1,"explain":"审批要绑定参数哈希，防止批完换参数。（第 123 天）"},
      {"code":"上下文超预算，要压缩一条旧的 tool 消息，正确做法？","opts":["直接从 messages 里删掉这条","保留消息，把 content 换成占位符","把对应的 assistant 消息也删掉"],"ans":1,"explain":"每个 tool_call_id 都要有对应的 tool 消息，只换内容不删消息。（第 124 天）"},
      {"code":"M18 执行器返回 need_approval 时，Runner 应该？","opts":["把它当错误回传给模型","写审批单，run 置为 waiting_approval 并结束本次执行","忽略，继续下一步"],"ans":1,"explain":"need_approval 是暂停信号，不是错误。（第 125 天）"},
    ],
    recall: [
      ["一次工具调用在 YokeAgent 里经过哪些环节？","查 Registry → Pydantic 校验 → 角色和等级检查（danger 暂停审批）→ 审计 → 带超时执行（分类重试、幂等键）→ 截断 → 回填 tool 消息。"],
      ["本周最容易错的 3 个点？","tenant_id 进 Schema；写操作超时盲目重试；压缩上下文时删掉 tool 消息。（写出你自己的版本）"],
    ],
    task: `在 <code>yoke-agent/docs/review/week18.md</code> 写周复盘：① 贴上闭卷画的"一次工具调用的完整路径"，标出漏掉的环节；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M18 四条验收标准的完成情况，没完成的写原因和补做时间；④ 写一段 1 分钟的"YokeAgent 工具系统"讲稿，覆盖注册、校验、权限、超时、截断，至少带 2 个数字；⑤ 下周目标（MCP）。push 到 GitHub。`,
    ai: "你是一位 AI Agent 平台研发岗的面试官，现在对我做\"Agent 架构 · 工具系统\"方向的模拟面试，时长 20 分钟。范围：Tool Registry 和 Schema 生成、参数校验与错误回传、身份参数注入、工具超时与重试、幂等、权限分级与人工确认、审批参数绑定、结果裁剪与上下文预算，以及我在 YokeAgent M18 里的实现。规则：从\"你的 Agent 工具系统是怎么设计的\"开始；一次只问一个问题，根据我的回答连环追问 2～3 层；不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

});

Object.assign(window.VISUALS, {
  113: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Agent 和普通调用的区别：<b>下一步做什么</b>，是<b>代码写死</b>还是<b>模型决定</b></div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">普通调用像<b>问路</b>，问一句答一句；Workflow 像<b>跟团游</b>，路线导游定好了；Agent 像<b>自驾</b>，每到一个路口自己看导航决定往哪开，所以要设油量和时间上限。</div></div>
<h4 class="vt">自主性越高，越要管住它</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">单次调用</span><i style="width:15%;--c:#8b91a5"></i><em>调 1 次 · 拿不到外部数据 · 最便宜</em></div>
  <div class="cup"><span class="cup-n">Workflow</span><i style="width:45%;--c:#6c8cff"></i><em>调 N 次 · 步骤写死 · 好测试（RAG 问答）</em></div>
  <div class="cup"><span class="cup-n">Agent</span><i style="width:90%;--c:#b18cff"></i><em>次数不定 · 模型选路线 · 必须有停止条件</em></div>
</div>
<div class="duo">
  <div class="side a"><h4>🧱 Workflow</h4><div class="sr">开发者画好流程图</div><div class="sr">模型只是其中一个节点</div><div class="sr ok">可预测、成本可估</div><div class="sr bad">遇到没想到的情况就卡住</div></div>
  <div class="side b"><h4>🤖 Agent</h4><div class="sr">模型每轮决定调哪个工具</div><div class="sr">没有 tool_calls 才结束</div><div class="sr ok">能处理步数不确定的任务</div><div class="sr bad">可能不停、乱调、花超预算</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>让模型自己选下一步</td><td>Agent</td><td>服务端驱动的 while 循环</td></tr>
  <tr><td>步骤写死的流程</td><td>Workflow</td><td>await a(); await b();</td></tr>
  <tr><td>模型说"帮我调这个函数"</td><td>Tool Calling</td><td>-</td></tr>
  <tr><td>跑循环的那层</td><td>Agent Runtime</td><td>事件循环</td></tr>
  <tr><td>什么时候收手</td><td>停止条件</td><td>循环的 break 条件</td></tr></table>`,

  114: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">ReAct 就是<b>想一步 → 做一步 → 看结果</b>，循环到能交卷为止</div></div>\n<div class=\"meta\"><div class=\"emo\">🕵</div><div class=\"txt\">像侦探破案：先想<b>\"凶手可能是谁\"</b>，再去<b>查监控</b>，看到结果再修正推理。只坐着想会冤枉人，只到处乱查会累死。</div></div>\n<h4 class=\"vt\">一轮 ReAct 的四个动作</h4>\n<div class=\"steps\">\n  <div class=\"st\"><b>1</b><span><code>Thought</code>：有 12 个租户，每个 2999 元，算一下月收入</span></div>\n  <div class=\"st\"><b>2</b><span><code>Action</code>：calc，参数 {\"expr\": \"12 * 2999\"}，写完就被 stop 截停</span></div>\n  <div class=\"st\"><b>3</b><span><code>Observation</code>：程序执行工具，得到 35988，追加进草稿区</span></div>\n  <div class=\"st ok\"><b>4</b><span><code>Final Answer</code>：月收入 35988 元，循环结束</span></div>\n</div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 不设 stop</b>模型自己写 Observation: 30000<br>程序信了，答案全错</div>\n  <div class=\"box right\"><b>✅ stop=[\"\\nObservation:\"]</b>模型写完 Action 就停<br>结果只由程序写入</div></div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>边想边做</td><td>ReAct</td><td>-</td></tr>\n  <tr><td>只想不做</td><td>CoT 思维链</td><td>-</td></tr>\n  <tr><td>累积的过程记录</td><td>scratchpad</td><td>不断 push 的日志数组</td></tr>\n  <tr><td>写到这里就停</td><td>stop sequence</td><td>-</td></tr>\n  <tr><td>结构化的工具调用</td><td>原生 tool_calls</td><td>直接返回 JSON 的接口</td></tr></table>",

  115: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Agent Loop = <b>调模型 → 执行工具 → 结果回填</b>，直到模型不再要工具</div></div>
<div class="meta"><div class="emo">🍳</div><div class="txt">像后厨：主厨（模型）喊"切洋葱、热锅"，帮厨（你的代码）做完把结果端回去，主厨看了再喊下一步，直到说"出菜"。</div></div>
<h4 class="vt">一圈循环</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧠</div><b>调模型</b><span>messages + tools</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">📝</div><b>追加回复</b><span>role=assistant</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔧</div><b>执行工具</b><span>json.loads(arguments)</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">↩</div><b>回填结果</b><span>role=tool + id</span></div>
</div>
<h4 class="vt">messages 每轮都在变长（全量重发）</h4>
<div class="arr"><span class="al">第 1 次</span><i>sys</i><i>user</i></div>
<div class="arr"><span class="al">第 2 次</span><i class="z">sys</i><i class="z">user</i><i>ast</i><i>tool</i></div>
<div class="arr"><span class="al">第 3 次</span><i class="z">sys</i><i class="z">user</i><i class="z">ast</i><i class="z">tool</i><i>ast</i><i>tool</i><i>tool</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>对话历史</td><td>messages</td><td>每次请求都带上的完整 state</td></tr>
  <tr><td>工具说明书</td><td>tools / JSON Schema</td><td>接口文档</td></tr>
  <tr><td>"请帮我调这个"</td><td>tool_calls</td><td>-</td></tr>
  <tr><td>这是哪次调用的结果</td><td>tool_call_id</td><td>请求 id 对响应</td></tr>
  <tr><td>一轮调好几个</td><td>并行工具调用</td><td>Promise.all</td></tr></table>`,

  116: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Agent 必须有<b>三道闸</b>：步数、token、时间，任何一道触发就<b>带着已有结果停下</b></div></div>
<div class="meta"><div class="emo">🚕</div><div class="txt">像给司机派活：最多跑<b>几单</b>、油费<b>上限</b>多少、几点前<b>必须收车</b>。哪个先到就收工，把已经送到的单子报上来，而不是把车扔在半路。</div></div>
<h4 class="vt">每次调模型前，过三道闸</h4>
<div class="gates">
  <div class="gt g-in"><b>步数</b>step ≤ max_steps<span>防原地打转</span></div>
  <div class="gt g-chk"><b>token 预算</b>已花 &lt; budget<span>防上下文越滚越大</span></div>
  <div class="gt g-safe"><b>总超时</b>剩余时间 &gt; 0<span>单次 timeout = 剩余时间</span></div>
</div>
<h4 class="vt">今天代码的 4 种结局</h4>
<div class="traps">
  <div class="trap ok"><code>第 3 步给出答案</code><b>completed</b><span>tokens=1900</span></div>
  <div class="trap"><code>一直翻页</code><b>max_steps</b><span>8 步后停下，partial=8</span></div>
  <div class="trap"><code>预算 2000</code><b>token_budget</b><span>实际 2400：软预算超一步</span></div>
  <div class="trap"><code>每步 7 秒</code><b>timeout</b><span>30 秒到点，partial=4</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>最多几轮</td><td>max_steps / max_turns</td><td>-</td></tr>
  <tr><td>最多花多少</td><td>token 预算</td><td>-</td></tr>
  <tr><td>几点前必须结束</td><td>deadline</td><td>AbortSignal.timeout</td></tr>
  <tr><td>为什么停了</td><td>stop_reason</td><td>请求的状态码</td></tr>
  <tr><td>能手动拨的表</td><td>假时钟</td><td>jest.useFakeTimers</td></tr></table>`,

  117: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">模型<b>能改的错误就回传</b>让它改，<b>改不了的就停</b>，绝不让一个异常弄崩整个任务</div></div>
<div class="meta"><div class="emo">🧑‍🏫</div><div class="txt">像带实习生：报错了告诉他<b>错在哪、该怎么填</b>，他自己改；同一个错连犯三次、或者同一件事反复做，就叫停换人。</div></div>
<div class="tree">
  <div class="tn top">⚠ 工具调用出错<i>execute() 统一兜底</i></div>
  <div class="tk">
    <div class="tn">👻 幻觉工具<i>回传：可用工具列表</i></div>
    <div class="tn">🧩 参数错误<i>回传：哪里错 + 正确参数</i></div>
    <div class="tn">🔁 相同调用 3 次<i>停：loop_detected</i></div>
    <div class="tn shared">🧯 连续 N 次错误<i>停：成功一次就清零</i></div>
  </div>
</div>
<div class="duo">
  <div class="side a"><h4>↩ 回传给模型</h4><div class="sr">get_wether → 列出可用工具</div><div class="sr">{"city": 武汉} → JSON 第 9 个字符错</div><div class="sr ok">第 4 步模型改对了</div></div>
  <div class="side b"><h4>⛔ 直接停下</h4><div class="sr">search_news 相同参数第 3 次</div><div class="sr">连续错误达到上限</div><div class="sr bad">再跑只会继续烧钱</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>调了不存在的函数</td><td>幻觉工具</td><td>undefined is not a function</td></tr>
  <tr><td>把错误还给模型</td><td>错误回传</td><td>表单校验提示</td></tr>
  <tr><td>判断是不是同一次调用</td><td>规范化签名</td><td>请求去重 key</td></tr>
  <tr><td>原地打转</td><td>死循环</td><td>useEffect 无限触发</td></tr>
  <tr><td>错太多就别试了</td><td>熔断</td><td>-</td></tr></table>`,

  118: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M17：YokeAgent 有了自己写的<b>Agent Runtime</b>，每一步<b>都落库</b>，每种停法<b>都有测试</b></div></div>
<div class="meta"><div class="emo">🚗</div><div class="txt">像给车装<b>行车记录仪和限速器</b>：路线让司机（模型）自己选，但限速、限里程、限时间，每一段路都录下来，出事能回放。</div></div>
<h4 class="vt">M17 的四层</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>接口</b>POST /runs</div><div class="fl-r">创建 run，丢进任务队列；GET /runs/{id}/steps 按 seq 回放<em>不在请求线程里跑 Agent</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>AgentRunner</b>主循环</div><div class="fl-r">调模型 → 执行工具 → 回填，只依赖 LLM Protocol<em>真实网关和 FakeLLM 可互换</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>保护层</b>闸 + 检测</div><div class="fl-r">步数、token、超时三道闸；相同调用连续 3 次即停<em>时钟注入，测试可复现</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>Step 表</b>逐步落库</div><div class="fl-r">llm / tool / answer / stop 每步一行，立即提交<em>崩溃后已做的步骤不丢</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">5 个测试 = 5 种停法</h4>
<div class="rec">
  <code>pytest -q tests/runtime</code>
  <div class="chips"><span>completed</span><span>loop_detected</span><span>max_steps</span><span>token_budget</span><span>timeout</span><span class="lock">🔒 每个都断言 partial 和 steps 行数</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一次任务</td><td>run</td><td>一次表单提交</td></tr>
  <tr><td>任务里的一步</td><td>step</td><td>操作日志的一行</td></tr>
  <tr><td>可互换的模型接口</td><td>Protocol</td><td>TS interface</td></tr>
  <tr><td>只增不减的表</td><td>time.monotonic</td><td>performance.now</td></tr>
  <tr><td>按脚本回复的模型</td><td>FakeLLM</td><td>MSW mock 接口</td></tr></table>`,

  119: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 17 周：能<b>闭卷写出带三道闸的 Agent 主循环</b>，才算真的会</div></div>
<div class="meta"><div class="emo">✍</div><div class="txt">像考驾照<b>科目二</b>：看别人倒库一百遍不如自己倒一遍。白纸上写得出主循环和每一种停法，面试时才敢说"我自己写过 Runtime"。</div></div>
<h4 class="vt">本周的一条主线（白纸先画这张）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧭</div><b>什么是 Agent</b><span>第 113 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🕵</div><b>ReAct</b><span>第 114 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔁</div><b>主循环</b><span>第 115 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🚧</div><b>三道闸 + 失败</b><span>第 116～117 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🏗</div><b>M17 落地</b><span>第 118 天</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🔁 循环这半边</h4><div class="sr">控制流交给模型</div><div class="sr">assistant 在前，tool 在后</div><div class="sr">每个 id 都要有结果</div><div class="sr bad">工具失败不回填 → 400</div></div>
  <div class="side b"><h4>🚧 停止这半边</h4><div class="sr">步数、token、总超时</div><div class="sr">相同调用连续 3 次即停</div><div class="sr">停下带回部分结果</div><div class="sr bad">超限直接抛 500</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己写</td><td>检索练习</td></tr>
  <tr><td>先讲骨架再挑一块展开</td><td>结构化表达</td></tr>
  <tr><td>不会的如实说</td><td>诚实边界</td></tr></table>`,

  120: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">写一个带类型注解的函数，<b>@tool 自动生成 Schema</b>，函数签名就是唯一真相</div></div>
<div class="meta"><div class="emo">🏷</div><div class="txt">像商品<b>入库扫码</b>：货（函数）一扫，规格（Schema）、类别（权限等级）自动录进系统，不用再手抄一张标签，标签也就不会和货对不上。</div></div>
<h4 class="vt">@registry.tool 做了什么</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🐍</div><b>读签名</b><span>get_type_hints</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🧱</div><b>造模型</b><span>create_model</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">📄</div><b>导出 Schema</b><span>model_json_schema</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📚</div><b>进注册表</b><span>名字 + 等级 + 函数</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 函数和 Schema 各写一份</b>函数加了参数，Schema 忘了改<br>模型永远不会传它</div>
  <div class="box right"><b>✅ 从类型注解生成</b>top_k: int = 5<br>→ default 5，不进 required</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>工具登记处</td><td>Tool Registry</td><td>tRPC 的 router</td></tr>
  <tr><td>参数说明书</td><td>JSON Schema</td><td>zod-to-json-schema</td></tr>
  <tr><td>类型上附加说明</td><td>Annotated + Field</td><td>zod 的 .describe()</td></tr>
  <tr><td>运行时造类</td><td>create_model</td><td>z.object({...})</td></tr>
  <tr><td>只能选这几个</td><td>Literal → enum</td><td>联合字面量类型</td></tr></table>`,

  121: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">模型传的参数是<b>不可信输入</b>：<b>一次校验、全部回传</b>，身份类参数<b>从上下文注入</b></div></div>
<div class="meta"><div class="emo">📋</div><div class="txt">像银行柜台收<b>填好的单子</b>：一次指出所有填错的格子让客户改；账户归属不看单子上写的，只看<b>刷的身份证</b>。</div></div>
<h4 class="vt">arguments 进来之后</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>结构校验</b>JSON、必填、类型、范围、枚举、多余字段<i>Pydantic 参数模型</i></div>
  <div class="nb n2"><div class="nl"><b>业务校验</b>负责人存在吗、属于当前租户吗<i>工具函数内部</i></div>
    <div class="nb n3"><div class="nl"><b>执行</b>tenant_id 从 RunContext 注入<i>Schema 里根本没有它</i></div></div></div></div></div>
<div class="pair"><div class="box wrong"><b>❌ 一次报一个错</b>改 title → 再报 priority → 再报 assignee<br>多跑两轮，每轮重发全部历史</div>
  <div class="box right"><b>✅ 一次报全部</b>- title: too short<br>- priority: not in enum<br>- assignee_id: must be &gt; 0</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>解析 + 校验一步做完</td><td>model_validate_json</td><td>zod 的 safeParse</td></tr>
  <tr><td>每个错误的位置和原因</td><td>errors() 的 loc / msg</td><td>error.issues</td></tr>
  <tr><td>"7" 也当 7</td><td>宽松模式 lax</td><td>z.coerce.number()</td></tr>
  <tr><td>不认识的字段就拒绝</td><td>extra="forbid"</td><td>z.object().strict()</td></tr>
  <tr><td>不经过模型的可信信息</td><td>RunContext</td><td>请求里的登录态</td></tr></table>`,

  122: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">工具失败先<b>分类</b>：临时错误<b>退避重试</b>，确定性错误<b>回传模型</b>，写操作超时<b>靠幂等键</b></div></div>
<div class="meta"><div class="emo">📮</div><div class="txt">像寄<b>挂号信</b>没收到回执：信可能已经到了，只是回执慢。直接再寄一封，对方会收到两份；在信上写<b>同一个编号</b>，对方看到重复的就扔掉。</div></div>
<h4 class="vt">退避等待越来越长（今天的 flaky_search）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">第 1 次</span><i style="width:8%;--c:#ff6b6b"></i><em>503 → 等 0.5 秒</em></div>
  <div class="cup"><span class="cup-n">第 2 次</span><i style="width:16%;--c:#f5b94a"></i><em>503 → 等 1 秒</em></div>
  <div class="cup"><span class="cup-n">第 3 次</span><i style="width:32%;--c:#3ecf8e"></i><em>成功，不再等待（失败的话下次等 2 秒）</em></div>
</div>
<h4 class="vt">写操作超时 = 结果未知</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">1</span></div><div class="ma">create_order</div>
    <div class="mo heap"><span class="zl">下游已下单，但响应慢，我们超时了</span><span class="obj">O-001</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">2</span></div><div class="ma">同一个幂等键</div>
    <div class="mo pool"><span class="zl">下游按 key 去重，直接返回第一次的结果</span><span class="obj">O-001</span></div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>到点就放弃</td><td>asyncio.wait_for</td><td>AbortSignal.timeout</td></tr>
  <tr><td>越等越久再试</td><td>指数退避</td><td>axios-retry</td></tr>
  <tr><td>别一起重试</td><td>抖动 jitter</td><td>-</td></tr>
  <tr><td>做多次和做一次一样</td><td>幂等</td><td>PUT 和 POST 的区别</td></tr>
  <tr><td>识别重复请求的编号</td><td>幂等键</td><td>防重复提交的 token</td></tr></table>`,

  123: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">工具按后果分三级：<b>只读直接做</b>，<b>写入要留痕</b>，<b>危险要人点头</b></div></div>
<div class="meta"><div class="emo">🏦</div><div class="txt">像银行柜员：查余额随便查，改地址要登记，<b>大额转账</b>必须主管签字，而且主管签的是<b>这张单子上的金额</b>，柜员不能签完再改数字。</div></div>
<h4 class="vt">一次工具调用要过的门</h4>
<div class="gates">
  <div class="gt g-in"><b>角色够不够</b>viewer→read，member→write<span>不够直接拒绝，连审批都不发</span></div>
  <div class="gt g-chk"><b>按等级分流</b>read 执行，write 执行 + 审计<span>danger → 生成审批单，run 暂停</span></div>
  <div class="gt g-safe"><b>审批回来</b>参数哈希一致才执行<span>拒绝也作为工具结果回传</span></div>
</div>
<div class="traps">
  <div class="trap ok"><code>search_docs</code><b>read</b><span>直接执行，不审计</span></div>
  <div class="trap ok"><code>update_ticket</code><b>write</b><span>执行 + 写审计日志</span></div>
  <div class="trap"><code>refund / drop_table</code><b>danger</b><span>暂停等人工确认</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按后果分级</td><td>权限分级</td><td>-</td></tr>
  <tr><td>关键步骤人来点头</td><td>Human-in-the-loop</td><td>二次确认弹窗</td></tr>
  <tr><td>暂停等审批</td><td>waiting_approval</td><td>-</td></tr>
  <tr><td>批的和做的必须一样</td><td>参数哈希绑定</td><td>-</td></tr>
  <tr><td>只能加不能改的记录</td><td>审计日志</td><td>-</td></tr>
  <tr><td>点太多就麻木了</td><td>审批疲劳</td><td>弹窗太多用户全点确定</td></tr></table>`,

  124: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">上下文是<b>有预算</b>的：工具结果<b>入场前裁剪</b>，超预算时<b>先压最旧的</b>，并且告诉模型被裁了</div></div>
<div class="meta"><div class="emo">🧳</div><div class="txt">像<b>坐飞机托运</b>：行李有限重，大件先压缩、不常用的寄存（artifact），手里拿着寄存单，需要时再去取，而不是偷偷扔掉。</div></div>
<h4 class="vt">发给模型的视图（预算 600）</h4>
<div class="arr"><span class="al">压缩前</span><i>sys</i><i>user</i><i>告警</i><i>CPU</i><i>ast</i><i>日志</i></div>
<div class="arr"><span class="al">压缩后</span><i>sys</i><i>user</i><i class="z">占位</i><i>CPU</i><i>ast</i><i>日志</i></div>
<div class="duo">
  <div class="side a"><h4>✂ 第一层：单个结果</h4><div class="sr">日志：头尾截断，对齐整行</div><div class="sr">列表：前 N 条 + total</div><div class="sr">全文存 artifact://...</div><div class="sr ok">写明"省略 1368 字符"</div></div>
  <div class="side b"><h4>🗜 第二层：整段上下文</h4><div class="sr">最旧的 tool 结果换占位符</div><div class="sr">更早的对话压成摘要</div><div class="sr">system、问题、最近几步不动</div><div class="sr bad">删掉 tool 消息 → 400</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一次最多能塞多少</td><td>上下文预算</td><td>-</td></tr>
  <tr><td>只留开头和结尾</td><td>头尾截断</td><td>文本省略号</td></tr>
  <tr><td>寄存全文，手里拿凭证</td><td>artifact 外置</td><td>图片懒加载</td></tr>
  <tr><td>旧内容换成一行提示</td><td>压缩占位</td><td>虚拟列表</td></tr>
  <tr><td>只给模型看裁过的版本</td><td>上下文视图</td><td>Redux selector</td></tr></table>`,

  125: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M18：所有工具<b>插在同一个插座上</b>，校验、权限、超时、截断<b>在插座里统一做</b></div></div>
<div class="meta"><div class="emo">🔌</div><div class="txt">像墙上的<b>智能插座</b>：电器（工具）按标准插上就能用，插座自带过载保护（超时）、儿童锁（危险确认）和用电记录（审计），不用每个电器各装一套。</div></div>
<div class="sock">
  <div class="sk-c">🔌 Registry.call(name, raw_args, ctx)<i>校验 → 权限 → 审计 → 超时 → 截断</i></div>
  <div class="sk-p">
    <div class="sk">📖 search_kb · read</div>
    <div class="sk">📝 update_ticket · write</div>
    <div class="sk">🧨 delete_kb · danger</div>
    <div class="sk future">🌐 MCP 工具<i>下周接进来，执行器不用改</i></div>
  </div>
</div>
<h4 class="vt">执行器返回的 4 种状态</h4>
<div class="steps">
  <div class="st ok"><b>✓</b><span>ok：正常结果，超长时已截断并标注原长</span></div>
  <div class="st"><b>✗</b><span>error：工具不存在 / 参数校验失败 / 无权限，回传给模型修正</span></div>
  <div class="st"><b>⏱</b><span>timeout：超时已取消，带建议回传</span></div>
  <div class="st"><b>✋</b><span>need_approval：Runner 写审批单，run 进入 waiting_approval</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>工具登记处</td><td>Tool Registry</td><td>tRPC router</td></tr>
  <tr><td>统一的调用入口</td><td>执行器 executor</td><td>axios 实例 + 拦截器</td></tr>
  <tr><td>不经过模型的身份信息</td><td>RunContext</td><td>请求里的登录态</td></tr>
  <tr><td>待人确认的单子</td><td>approvals 表</td><td>-</td></tr>
  <tr><td>寄存的完整结果</td><td>artifact</td><td>-</td></tr></table>`,

  126: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 18 周：能把<b>一次工具调用的完整路径</b>画出来，并说出<b>每一步失败时返回什么</b></div></div>
<div class="meta"><div class="emo">🛂</div><div class="txt">像<b>机场安检</b>：查证件（角色）、过机器（校验）、危险品单独开箱（审批）、全程录像（审计）。每一关拦下来时，都要告诉旅客<b>为什么、怎么办</b>。</div></div>
<div class="tree">
  <div class="tn top">🔧 一次工具调用<i>Registry.call(name, raw_args, ctx)</i></div>
  <div class="tk">
    <div class="tn">📚 注册与 Schema<i>第 120 天</i></div>
    <div class="tn">🧩 校验与回传<i>第 121 天</i></div>
    <div class="tn">⏱ 超时与幂等<i>第 122 天</i></div>
    <div class="tn">✋ 分级与审批<i>第 123 天</i></div>
    <div class="tn">✂ 裁剪与预算<i>第 124 天</i></div>
    <div class="tn shared">🏗 M18 执行器<i>第 125 天</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 本周最危险的三个错</b>tenant_id 进 Schema<br>写操作超时盲目重试<br>压缩时删掉 tool 消息</div>
  <div class="box right"><b>✅ 对应的正确做法</b>身份从 RunContext 注入<br>确定性幂等键才重试<br>只换 content 不删消息</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己画</td><td>检索练习</td></tr>
  <tr><td>每一关都说清失败时返回什么</td><td>错误路径思维</td></tr>
  <tr><td>把两周的项目连起来讲</td><td>项目叙事</td></tr></table>`,

});
