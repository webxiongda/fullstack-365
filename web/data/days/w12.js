// 第 71～84 天（第 11～12 周：模型网关、Embedding 与向量检索）。所有 verified: true 的代码都用 Python 3.12 实际运行过，output 为真实输出；不调用真实大模型、不联网。
Object.assign(window.DAYS, {
  71: {
    goal: "能说清 OpenAI 兼容协议是什么，并用适配器把一家\"不兼容\"的厂商接成统一的 Chat Completions 格式",
    why: "模型网关的第一件事就是\"多家模型一个接口\"；YokeAgent 的 Agent Runtime 只认统一格式，换模型、加厂商都不改业务代码，面试也常问\"你们怎么接多家模型\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>OpenAI 兼容协议</td><td>请求和响应长得跟 OpenAI 的 <code>/v1/chat/completions</code> 一样，换 base_url 和 api_key 就能用同一个 SDK 调</td></tr>
<tr><td>base_url</td><td>SDK 发请求的根地址，比如 <code>https://api.deepseek.com</code>，指向谁就调谁</td></tr>
<tr><td>适配器 Adapter</td><td>一层翻译：把统一格式翻成某家厂商的格式，再把它的响应翻回来</td></tr>
<tr><td>finish_reason</td><td>模型为什么停：stop 正常结束、length 被 max_tokens 截断、tool_calls 要调工具</td></tr>
<tr><td>usage</td><td>这次用了多少 token：prompt_tokens 输入、completion_tokens 输出，计费和配额都靠它</td></tr>
<tr><td>规范模型名</td><td>网关内部用"厂商/模型"的名字（如 deepseek/chat），业务方不用关心实际调到哪家</td></tr>
</table>
<p><b>结论</b>：选一种格式当网关的"内部标准"（几乎都选 OpenAI Chat Completions），兼容的厂商直接透传，不兼容的写适配器。业务代码只认这一种格式，换模型只改配置。</p>
<p><b>1. 为什么 OpenAI 格式成了事实标准</b></p>
<p>DeepSeek、通义千问（DashScope 的 compatible-mode）、Kimi、智谱，以及本地部署的 vLLM、Ollama，都提供了 <code>/v1/chat/completions</code> 兼容接口。对调用方来说，切换厂商只改三样：<code>base_url</code>、<code>api_key</code>、<code>model</code>。这跟前端把 axios 的 <code>baseURL</code> 从测试环境换到生产环境差不多。</p>
<pre># 以 openai==3.66.0 为准（3.x 底层用的是 httpx2）
from openai import OpenAI, DefaultHttpxClient
client = OpenAI(api_key=os.environ["DEEPSEEK_API_KEY"], base_url="https://api.deepseek.com",
                http_client=DefaultHttpxClient(trust_env=False))  # 本机开了系统代理时，可以不读代理环境变量
resp = client.chat.completions.create(model="deepseek-chat", messages=[{"role": "user", "content": "你好"}])
print(resp.choices[0].message.content, resp.usage.total_tokens)</pre>
<p><b>2. "兼容"不等于"完全一样"</b>：同样叫兼容，细节差异很多，网关必须收住这些差异。</p>
<table>
<tr><th>差异点</th><th>OpenAI 格式</th><th>Anthropic Messages 这类格式</th></tr>
<tr><td>系统提示</td><td>messages 里一条 role=system</td><td>顶层单独的 <code>system</code> 字段</td></tr>
<tr><td>max_tokens</td><td>可选</td><td>必填</td></tr>
<tr><td>返回内容</td><td>choices[0].message.content 字符串</td><td>content 是 block 数组（text / tool_use）</td></tr>
<tr><td>结束原因</td><td>stop / length / tool_calls</td><td>end_turn / max_tokens / tool_use</td></tr>
<tr><td>用量字段</td><td>prompt_tokens / completion_tokens</td><td>input_tokens / output_tokens</td></tr>
<tr><td>流式事件</td><td>每个 chunk 是 choices[0].delta</td><td>message_start、content_block_delta 等多种事件</td></tr>
</table>
<p>就算是"兼容"的厂商，也常有小差异：有的不支持 <code>response_format</code> 或并行工具调用；推理模型会多一个 <code>reasoning_content</code> 字段；temperature 的取值范围不同；错误码和错误体格式不同。这些都要在适配层处理或者显式报错，不能让业务方踩。</p>
<p><b>3. 适配器怎么设计</b></p>
<ul>
<li><b>统一内部格式</b>：请求用 OpenAI 的 messages / tools / max_tokens，响应统一成 <code>{content, finish_reason, usage, tool_calls}</code>。</li>
<li><b>Provider 接口</b>：每家厂商实现 4 个函数：<code>to_request</code>（翻请求）、<code>from_response</code>（翻响应）、<code>from_stream_chunk</code>（翻流式块）、<code>map_error</code>（翻错误）。今天代码里的 <code>PROVIDERS</code> 表就是最小版本。</li>
<li><b>注册表</b>：按规范模型名的前缀找 Provider（<code>vendor-b/chat-large</code> → B 厂商适配器），发给上游前去掉前缀。新增厂商 = 新增一个适配器 + 一行注册，不改调用方。前端类比：axios 的 adapter、或者一个支付组件同时接微信和支付宝 SDK。</li>
</ul>
<p><b>4. 错误也要统一</b>：把各家的错误翻成几个内部类型：<code>rate_limited</code>（429）、<code>timeout</code>、<code>upstream_error</code>（5xx）、<code>invalid_request</code>（4xx 参数错）、<code>content_filter</code>（内容审核拦截）。明天的重试和后天的 Fallback 只看这几个类型做决定，不用懂每家的错误格式。</p>
<p><b>5. 流式适配</b>：第 61 天学过 SSE。上游如果是 Anthropic 风格，要把 <code>content_block_delta</code> 里的文本翻成 OpenAI 的 <code>choices[0].delta.content</code> 再推给前端，最后一个事件里带上 usage。流式时 usage 常在最后一块才出现（OpenAI 要设 <code>stream_options={"include_usage": true}</code>），网关要等流结束再记账。</p>
<p><b>6. 用开源网关还是自研</b>：LiteLLM、One API / New API 已经做好了上百家适配，原型阶段可以直接用。YokeAgent 选择自研一层薄网关，原因是要和自己的租户、配额、审计、Trace 打通；适配器本身可以参考 LiteLLM 的写法。</p>
<p><b>在 YokeAgent 里</b>：Agent 配置里只写规范模型名（如 <code>deepseek/chat</code>），Runtime 调网关的统一接口；第 76 天的 M11 就是在这层上加重试、Fallback 和用量统计。</p>
<p><b>面试这样答：</b>我们网关内部统一用 OpenAI Chat Completions 格式，兼容的厂商直接改 base_url 透传，不兼容的写适配器，每个适配器负责请求、响应、流式块和错误四种翻译，比如把 system 消息提到顶层、把 input_tokens 改名成 prompt_tokens、把 end_turn 映射成 stop。模型用"厂商/模型"的规范名注册，业务只认一个接口，新增厂商只加一个适配器。错误统一成限流、超时、上游错误、参数错误几类，后面的重试和切换只看这几类。</p>`,
    code: {"file":"day71_adapters.py","verified":true,"deps":["httpx==0.29.0"],"src":"# 模型网关的第一层：统一用 OpenAI Chat Completions 格式，对\"非兼容厂商\"写适配器\nimport json, threading\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nimport httpx\n\n\nclass FakeVendors(BaseHTTPRequestHandler):\n    \"\"\"本地假服务：/a 是 OpenAI 兼容厂商，/b 是 Anthropic 风格厂商（字段名都不一样）\"\"\"\n    def log_message(self, *args): pass\n    def do_POST(self):\n        req = json.loads(self.rfile.read(int(self.headers[\"Content-Length\"])))\n        last = req[\"messages\"][-1][\"content\"]\n        if self.path == \"/a/v1/chat/completions\":\n            out = {\"choices\": [{\"message\": {\"role\": \"assistant\", \"content\": f\"A 答：{last}\"}, \"finish_reason\": \"stop\"}],\n                   \"usage\": {\"prompt_tokens\": 12, \"completion_tokens\": 5, \"total_tokens\": 17}}\n        else:  # /b/v1/messages：system 单独一个字段、必须给 max_tokens、内容是 block 数组\n            assert \"max_tokens\" in req and all(m[\"role\"] != \"system\" for m in req[\"messages\"])\n            out = {\"content\": [{\"type\": \"text\", \"text\": f\"B 答（system={req['system']}）：{last}\"}],\n                   \"stop_reason\": \"max_tokens\", \"usage\": {\"input_tokens\": 20, \"output_tokens\": 8}}\n        data = json.dumps(out, ensure_ascii=False).encode()\n        self.send_response(200)\n        self.send_header(\"Content-Type\", \"application/json\")\n        self.send_header(\"Content-Length\", str(len(data)))\n        self.end_headers()\n        self.wfile.write(data)\n\n\ndef to_vendor_b(req: dict) -> dict:\n    # 统一格式 → B 厂商格式：抽出 system，补默认 max_tokens\n    system = \"\\n\".join(m[\"content\"] for m in req[\"messages\"] if m[\"role\"] == \"system\")\n    msgs = [m for m in req[\"messages\"] if m[\"role\"] != \"system\"]\n    return {\"model\": req[\"model\"], \"system\": system, \"messages\": msgs, \"max_tokens\": req.get(\"max_tokens\", 1024)}\n\n\nSTOP_MAP = {\"end_turn\": \"stop\", \"max_tokens\": \"length\", \"tool_use\": \"tool_calls\"}\n\n\ndef from_vendor_b(resp: dict) -> dict:\n    # B 厂商响应 → 统一格式：拼文本、映射结束原因、改 usage 字段名\n    text = \"\".join(b[\"text\"] for b in resp[\"content\"] if b[\"type\"] == \"text\")\n    u = resp[\"usage\"]\n    return {\"content\": text, \"finish_reason\": STOP_MAP[resp[\"stop_reason\"]],\n            \"usage\": {\"prompt_tokens\": u[\"input_tokens\"], \"completion_tokens\": u[\"output_tokens\"],\n                      \"total_tokens\": u[\"input_tokens\"] + u[\"output_tokens\"]}}\n\n\ndef from_openai(resp: dict) -> dict:\n    c = resp[\"choices\"][0]\n    return {\"content\": c[\"message\"][\"content\"], \"finish_reason\": c[\"finish_reason\"], \"usage\": resp[\"usage\"]}\n\n\n# 模型名 → (厂商前缀, 路径, 请求转换, 响应转换)\nPROVIDERS = {\n    \"vendor-a/chat-small\": (\"/a\", \"/v1/chat/completions\", lambda r: r, from_openai),\n    \"vendor-b/chat-large\": (\"/b\", \"/v1/messages\", to_vendor_b, from_vendor_b),\n}\n\n\ndef chat(client: httpx.Client, req: dict) -> dict:\n    prefix, path, to_req, from_resp = PROVIDERS[req[\"model\"]]\n    upstream = {**to_req(req), \"model\": req[\"model\"].split(\"/\")[1]}  # 去掉厂商前缀再发给上游\n    r = client.post(prefix + path, json=upstream)\n    r.raise_for_status()\n    return {\"model\": req[\"model\"], **from_resp(r.json())}\n\n\nsrv = ThreadingHTTPServer((\"127.0.0.1\", 0), FakeVendors)\nthreading.Thread(target=srv.serve_forever, daemon=True).start()\n# trust_env=False：不读系统代理环境变量，本地假服务直连\nwith httpx.Client(base_url=f\"http://127.0.0.1:{srv.server_port}\", trust_env=False, timeout=5) as client:\n    for model in PROVIDERS:\n        req = {\"model\": model, \"messages\": [{\"role\": \"system\", \"content\": \"你是客服\"},\n                                            {\"role\": \"user\", \"content\": \"退款多久到账\"}]}\n        print(json.dumps(chat(client, req), ensure_ascii=False))\nprint(\"B 请求体:\", json.dumps(to_vendor_b({\"model\": \"x\", \"messages\": [{\"role\": \"system\", \"content\": \"s\"},\n                                                                    {\"role\": \"user\", \"content\": \"u\"}]}), ensure_ascii=False))\nsrv.shutdown()","run":"uv run --with httpx==0.29.0 python day71_adapters.py","output":"{\"model\": \"vendor-a/chat-small\", \"content\": \"A 答：退款多久到账\", \"finish_reason\": \"stop\", \"usage\": {\"prompt_tokens\": 12, \"completion_tokens\": 5, \"total_tokens\": 17}}\n{\"model\": \"vendor-b/chat-large\", \"content\": \"B 答（system=你是客服）：退款多久到账\", \"finish_reason\": \"length\", \"usage\": {\"prompt_tokens\": 20, \"completion_tokens\": 8, \"total_tokens\": 28}}\nB 请求体: {\"model\": \"x\", \"system\": \"s\", \"messages\": [{\"role\": \"user\", \"content\": \"u\"}], \"max_tokens\": 1024}"},
    quiz: [
      {"code":"# 运行今天的代码，B 厂商返回 stop_reason = \"max_tokens\"\nprint(chat(client, req)[\"finish_reason\"])","opts":["max_tokens","length","stop"],"ans":1,"explain":"STOP_MAP 把 max_tokens 映射成统一格式里的 length，表示输出被截断。"},
      {"code":"print(to_vendor_b({\"model\": \"x\", \"messages\": [\n  {\"role\": \"system\", \"content\": \"s\"}, {\"role\": \"user\", \"content\": \"u\"}]})[\"messages\"])","opts":["[{'role': 'system', 'content': 's'}, {'role': 'user', 'content': 'u'}]","[{'role': 'user', 'content': 'u'}]","[]"],"ans":1,"explain":"B 厂商要求 system 放在顶层字段，适配器把它从 messages 里抽出来，只留 user 消息。"},
      {"code":"公司要从 OpenAI 换到一家 OpenAI 兼容的国产模型，用官方 openai SDK，最少要改什么？","opts":["重写所有调用代码","改 base_url、api_key 和 model 名","只改 model 名"],"ans":1,"explain":"兼容协议的意义就是 SDK 不变，只改指向的地址、密钥和模型名；但仍要回归测试参数支持差异。"},
      {"code":"网关为什么要把各家的错误统一成 rate_limited / timeout / upstream_error / invalid_request 几类？","opts":["为了好看","重试和 Fallback 只看统一类型做决策，不用懂每家的错误格式","厂商要求这样做"],"ans":1,"explain":"上层策略和厂商细节解耦，新增厂商时只要在适配器里写 map_error。"},
    ],
    recall: [
      ["什么是 OpenAI 兼容协议？切换厂商要改什么？","请求响应格式和 OpenAI 的 /v1/chat/completions 一致，同一个 SDK 改 base_url、api_key、model 就能调别家。"],
      ["不兼容的厂商怎么接进网关？","写适配器：请求、响应、流式块、错误四种翻译，比如 system 提到顶层、补 max_tokens、usage 改名、结束原因映射；按规范模型名前缀注册。"],
      ["\"兼容\"厂商之间还有哪些常见差异？","response_format、并行工具调用支持不一，推理模型多 reasoning_content，temperature 范围、错误格式、流式 usage 的返回方式不同。"],
    ],
    task: `运行今天的代码，然后给适配器加一个能力：<b>工具调用</b>。① 在假服务 B 的响应里加一个 <code>{"type": "tool_use", "id": "t1", "name": "get_weather", "input": {"city": "武汉"}}</code> block、stop_reason 改为 <code>tool_use</code>；② 在 <code>from_vendor_b</code> 里把它翻成 OpenAI 格式的 <code>tool_calls: [{"id", "type": "function", "function": {"name", "arguments": JSON 字符串}}]</code>，finish_reason 为 <code>tool_calls</code>。交付：代码 + 输出，输出里能看到 arguments 是字符串而不是 dict。`,
    ai: "我今天写了一个模型网关的适配器，把 Anthropic 风格的接口翻成 OpenAI Chat Completions 格式（粘贴代码）。请你扮演 AI 平台方向的面试官：先问我统一格式为什么选 OpenAI、适配器要处理哪几类翻译；再追问流式和工具调用的适配难点。一次只问一个问题，等我回答后点评哪里说得不准，不要直接给出完整答案。",
  },

  72: {
    goal: "能给模型调用加上单次超时、指数退避重试和总时间预算，并说清哪些错误该重试、哪些不该",
    why: "大模型接口超时、429、5xx 是日常；重试写错要么白白失败，要么把上游打爆。YokeAgent 的每次模型调用和工具调用都要走这套策略",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>超时 timeout</td><td>等多久没结果就放弃；要分连接超时、读超时和整体超时</td></tr>
<tr><td>指数退避</td><td>每次重试前等的时间翻倍：0.5s、1s、2s、4s……给上游喘息时间</td></tr>
<tr><td>抖动 Jitter</td><td>在等待时间上加随机数，避免一大批客户端在同一时刻一起重试</td></tr>
<tr><td>Retry-After</td><td>上游在 429 / 503 响应头里告诉你"多少秒后再来"，有就听它的</td></tr>
<tr><td>可重试错误</td><td>临时性的失败：超时、429、5xx；参数错、鉴权错重试多少次都没用</td></tr>
<tr><td>重试预算</td><td>整次调用最多花多少时间 / 重试多少次，超过就放弃，交给 Fallback</td></tr>
</table>
<p><b>结论</b>：只重试临时错误；等待时间用"指数退避 + 抖动 + 上限"；有 Retry-After 就听它的；整体有时间预算，超出就停下交给 Fallback。重试的代价是延迟和费用，不是免费的。</p>
<p><b>1. 超时要分层设</b></p>
<ul>
<li><b>连接超时</b>（几秒）：连不上就快速失败。<b>读超时</b>：两次收到数据之间最长等多久。流式接口要特别注意，首 token 可能要等十几秒，读超时设太短会误杀。</li>
<li><b>整体超时</b>：一次调用（含所有重试）最多花多久，用 <code>asyncio.timeout()</code> 包住整个过程（第 25 天）。</li>
<li>httpx 写法：<code>httpx.Timeout(60, connect=5)</code>；openai SDK 有 <code>timeout</code> 和 <code>max_retries</code> 参数，自己的网关做重试时把 SDK 的 <code>max_retries</code> 设成 0，否则两层重试会相乘。</li>
</ul>
<p><b>2. 哪些错误该重试</b></p>
<table>
<tr><th>错误</th><th>重试？</th><th>原因</th></tr>
<tr><td>超时 / 连接断开</td><td>✅</td><td>网络抖动或上游忙</td></tr>
<tr><td>429 限流</td><td>✅ 听 Retry-After</td><td>过一会儿就有额度</td></tr>
<tr><td>500 / 502 / 503 / 504</td><td>✅</td><td>上游临时故障</td></tr>
<tr><td>400 参数错 / 413 上下文太长</td><td>❌</td><td>请求本身有问题，要改请求（比如先压缩上下文）</td></tr>
<tr><td>401 / 403</td><td>❌</td><td>密钥或权限问题，重试只会刷错误日志</td></tr>
<tr><td>内容审核拦截</td><td>❌</td><td>换个说法或提示用户，不是重试能解决的</td></tr>
</table>
<p><b>3. 退避公式</b></p>
<pre>等待 = random(0, min(上限, 基数 × 2^第几次))   # Full Jitter，AWS 架构博客推荐的写法
基数 0.5s、上限 8s：0.5 → 1 → 2 → 4 → 8 → 8</pre>
<p>为什么要抖动：上游一次故障，成千上万的客户端同时失败；如果都精确等 1 秒再重试，就会在 1 秒后同时打过去，形成"重试风暴"。加了随机数，重试被摊平到一段时间里。前端类比：WebSocket 断线重连也要加随机延迟，否则服务器一重启就被所有客户端同时重连打挂。</p>
<p><b>4. 重试的副作用</b></p>
<ul>
<li><b>流式已经开始输出</b>：前端已经显示了半句话，再重试就会重复。规则是"首个 token 出来之前可以重试，之后不重试"，失败就告诉用户中断了。</li>
<li><b>工具调用有副作用</b>：发邮件、扣款这类工具不能随便重试，必须带幂等键（第 51 天）。模型调用本身没有副作用，可以重试，但每次都花钱。</li>
<li><b>重试放大</b>：网关重试 3 次、SDK 重试 2 次、Agent 层再重试 2 次，最坏就是 12 倍流量。只在一层做重试，其他层设 0。</li>
</ul>
<p><b>5. 用库还是手写</b>：Python 里常用 <code>tenacity</code>（装饰器 <code>@retry(wait=wait_random_exponential(max=8), stop=stop_after_attempt(4))</code>）。网关里建议自己写一个 30 行的版本，原因是要和 Retry-After、总预算、Trace 记录结合，今天的代码就是这个结构。测试时注入假的 sleep 和固定随机种子，输出才可复现。</p>
<p><b>在 YokeAgent 里</b>：网关层统一做重试，每次失败都记一条 Span（第 30 周的 Trace 会用到）；第 20 天 M3 配置里的最大步数和预算再兜住整个任务。</p>
<p><b>面试这样答：</b>我只重试临时错误：超时、429 和 5xx，400、401、内容拦截直接失败。等待时间用指数退避加 Full Jitter，基数 0.5 秒、上限 8 秒，避免重试风暴；429 带 Retry-After 时按上游给的时间等。整次调用有总时间预算，再等就超预算时停止重试，交给 Fallback 换模型。还要注意三点：流式输出开始后不重试；只在网关一层重试，SDK 的 max_retries 设 0，避免重试次数相乘；有副作用的工具必须带幂等键才能重试。</p>`,
    code: {"file":"day72_retry.py","verified":true,"src":"# 超时 + 重试 + 指数退避（带抖动）+ 总时间预算：只重试\"临时错误\"\nimport asyncio\nimport random\n\n\nclass UpstreamError(Exception):\n    def __init__(self, status: int, retry_after: float | None = None):\n        super().__init__(f\"HTTP {status}\")\n        self.status, self.retry_after = status, retry_after\n\n\nRETRYABLE = {408, 409, 429, 500, 502, 503, 504}  # 4xx 里只有超时、冲突、限流值得重试\n\n\ndef backoff(attempt: int, rng: random.Random, base: float = 0.5, cap: float = 8.0) -> float:\n    # Full Jitter：在 [0, min(cap, base * 2^attempt)] 里随机取，避免所有客户端同一时刻重试\n    return round(rng.uniform(0, min(cap, base * 2 ** attempt)), 2)\n\n\nasync def call_with_retry(name: str, script: list, max_attempts: int = 4, budget: float = 6.0) -> str:\n    rng = random.Random(7)  # 固定种子，演示输出可复现；线上不用固定种子\n    waited = 0.0             # 假时钟：只累计\"该等多久\"，不真的 sleep\n    for attempt in range(max_attempts):\n        step = script[min(attempt, len(script) - 1)]\n        try:\n            if step == \"slow\":  # 上游 200ms 才回，单次超时 50ms\n                await asyncio.wait_for(asyncio.sleep(0.2), timeout=0.05)\n            elif isinstance(step, UpstreamError):\n                raise step\n            return f\"{name}: 第 {attempt + 1} 次成功，累计等待 {waited:.2f}s\"\n        except (asyncio.TimeoutError, UpstreamError) as e:\n            status = e.status if isinstance(e, UpstreamError) else 408\n            if status not in RETRYABLE:\n                return f\"{name}: {status} 不可重试，立即失败\"\n            if attempt == max_attempts - 1:\n                return f\"{name}: 重试 {max_attempts} 次仍失败（最后一次 {status}），交给 fallback\"\n            # 429 带 Retry-After 时听上游的，否则用指数退避\n            wait = e.retry_after if getattr(e, \"retry_after\", None) else backoff(attempt, rng)\n            if waited + wait > budget:\n                return f\"{name}: 再等 {wait}s 会超出 {budget}s 总预算，停止重试\"\n            print(f\"  {name} 第 {attempt + 1} 次失败 {status}，{wait}s 后重试\")\n            waited += wait\n    return f\"{name}: 不会走到这里\"\n\n\nasync def main() -> None:\n    cases = {\n        \"超时后恢复\": [\"slow\", \"slow\", \"ok\"],\n        \"限流听 Retry-After\": [UpstreamError(429, retry_after=2.0), \"ok\"],\n        \"参数错误\": [UpstreamError(400)],\n        \"一直 503\": [UpstreamError(503)],\n        \"预算不够\": [UpstreamError(429, retry_after=5.0), UpstreamError(429, retry_after=5.0)],\n    }\n    for name, script in cases.items():\n        print(await call_with_retry(name, script))\n    print(\"退避上限:\", [min(8.0, 0.5 * 2 ** a) for a in range(6)])\n\n\nasyncio.run(main())","run":"python day72_retry.py","output":"  超时后恢复 第 1 次失败 408，0.16s 后重试\n  超时后恢复 第 2 次失败 408，0.15s 后重试\n超时后恢复: 第 3 次成功，累计等待 0.31s\n  限流听 Retry-After 第 1 次失败 429，2.0s 后重试\n限流听 Retry-After: 第 2 次成功，累计等待 2.00s\n参数错误: 400 不可重试，立即失败\n  一直 503 第 1 次失败 503，0.16s 后重试\n  一直 503 第 2 次失败 503，0.15s 后重试\n  一直 503 第 3 次失败 503，1.3s 后重试\n一直 503: 重试 4 次仍失败（最后一次 503），交给 fallback\n  预算不够 第 1 次失败 429，5.0s 后重试\n预算不够: 再等 5.0s 会超出 6.0s 总预算，停止重试\n退避上限: [0.5, 1.0, 2.0, 4.0, 8.0, 8.0]"},
    quiz: [
      {"code":"# 今天的代码：脚本是 [UpstreamError(400)]\nprint(await call_with_retry(\"参数错误\", [UpstreamError(400)]))","opts":["参数错误: 重试 4 次仍失败（最后一次 400），交给 fallback","参数错误: 400 不可重试，立即失败","参数错误: 第 1 次成功，累计等待 0.00s"],"ans":1,"explain":"400 不在 RETRYABLE 里，请求本身有问题，重试没有意义，立即返回。"},
      {"code":"print([min(8.0, 0.5 * 2 ** a) for a in range(6)])","opts":["[0.5, 1.0, 2.0, 4.0, 8.0, 16.0]","[0.5, 1.0, 2.0, 4.0, 8.0, 8.0]","[1, 2, 4, 8, 16, 32]"],"ans":1,"explain":"指数增长到上限 8 秒后就不再增长；真正的等待时间在 0 到这个值之间随机取。"},
      {"code":"网关自己实现了 3 次重试，同时 openai SDK 默认 max_retries=2，最坏一次请求会打到上游几次？","opts":["3 次","5 次","最多 12 次（网关 4 次尝试 × SDK 每次 3 次尝试）"],"ans":2,"explain":"两层重试会相乘。只在一层做重试，另一层 max_retries 设 0。"},
      {"code":"流式输出已经推给前端半句话，这时上游连接断了，应该？","opts":["自动重试，从头再生成一遍接着推","不再重试，告诉前端中断了，由用户决定是否重新生成","静默忽略"],"ans":1,"explain":"首 token 之后重试会让前端出现重复内容；只在首 token 之前重试。"},
    ],
    recall: [
      ["哪些模型调用错误该重试？","超时、连接断开、429、5xx 重试；400、401/403、上下文超长、内容拦截不重试。"],
      ["指数退避为什么要加抖动？","没有抖动时大量客户端会在同一时刻一起重试，形成重试风暴；Full Jitter 在 0 到退避上限之间随机取，把重试摊开。"],
      ["重试有哪些副作用要防？","流式开始后不重试；多层重试会相乘，只在一层做；有副作用的工具重试要带幂等键；每次重试都花钱和时间，要有总预算。"],
    ],
    task: `在今天代码的基础上：① 给 <code>call_with_retry</code> 加一个 <code>started_streaming</code> 参数，为 True 时任何错误都不重试，返回"流式已开始，不重试"；② 把"预算不够"的判断改成同时限制<b>最多重试次数</b>和<b>总等待秒数</b>，两个都写成参数；③ 新增一个用例：<code>[UpstreamError(503), UpstreamError(401)]</code>，确认第二次 401 时立即停止。交付：代码 + 运行输出。`,
    ai: "我写了一个模型调用的重试函数，支持超时、指数退避加抖动、Retry-After 和总预算（粘贴代码）。请你当 Code Reviewer 和面试官：先找出代码里可能导致重试风暴或重复扣费的地方，只指出问题不给改法；再问我\"流式输出过程中断了怎么办\"\"多层重试怎么避免相乘\"。一次一个问题，等我回答后再追问。",
  },

  73: {
    goal: "能设计模型路由规则和 Fallback 链，并用熔断器让持续故障的模型暂时下线",
    why: "单一模型一挂整个产品就挂；路由决定成本和效果，Fallback 和熔断决定可用性。面试问\"模型网关怎么做高可用\"，答的就是这三件事",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>模型路由</td><td>按任务类型、上下文长度、租户套餐等规则，决定这次请求用哪个模型</td></tr>
<tr><td>Fallback 降级链</td><td>主模型失败就按顺序换下一个，全失败再返回友好提示</td></tr>
<tr><td>熔断器 Circuit Breaker</td><td>某个上游连续失败就先"拉闸"一段时间，期间直接跳过它，不再浪费请求</td></tr>
<tr><td>closed / open / half_open</td><td>熔断器三种状态：正常放行 / 拉闸跳过 / 到点后放一个探测请求试试</td></tr>
<tr><td>上下文窗口</td><td>模型一次能接收的最大 token 数，请求超过它直接报错</td></tr>
<tr><td>语义路由</td><td>用一个小模型或 Embedding 先判断问题类型，再选模型</td></tr>
</table>
<p><b>结论</b>：路由回答"该用谁"，Fallback 回答"它挂了用谁"，熔断回答"它一直挂着还要不要试"。三者组合，网关才能在某家模型故障时自动绕开，用户基本无感。</p>
<p><b>1. 路由规则怎么定</b></p>
<table>
<tr><th>维度</th><th>规则举例</th></tr>
<tr><td>任务类型</td><td>分类、抽取、改写用小模型；写代码、复杂推理用大模型</td></tr>
<tr><td>上下文长度</td><td>估算的输入 token × 1.2（给输出留余量）超过窗口的模型直接剔除</td></tr>
<tr><td>能力要求</td><td>要工具调用、要 JSON Schema 输出、要看图，就只选支持的模型</td></tr>
<tr><td>租户套餐</td><td>免费用户只能用小模型；企业客户可以指定私有部署的模型</td></tr>
<tr><td>合规</td><td>某些客户数据不能出境，只能路由到国内厂商或本地模型</td></tr>
</table>
<p>路由的输出不是一个模型，而是一条<b>候选链</b>，比如 <code>["large", "small", "long"]</code>，后面的 Fallback 按这个顺序试。今天代码里 <code>chat 900k</code> 返回空列表，说明没有模型装得下，这时不该硬调，而是先压缩上下文（第 15 周）或直接告诉用户。</p>
<p><b>2. Fallback 的规则</b></p>
<ul>
<li><b>只对"换个模型可能就好了"的错误切换</b>：超时、5xx、429。400 参数错换了模型多半也错；但"上下文太长"可以切到窗口更大的模型。</li>
<li><b>先重试再切换</b>：同一个模型按昨天的策略重试 1～2 次，仍失败再切下一个；总时间预算由整条链共享。</li>
<li><b>切换要留痕</b>：响应里带实际使用的模型名，日志和 Trace 记录"从 A 切到 B，原因是 503"，方便算故障率和对账。</li>
<li><b>注意效果差异</b>：备用模型的提示词效果可能不一样，重要场景的提示词要在备用模型上也跑过评测（第 14 周）。</li>
</ul>
<p><b>3. 熔断器</b></p>
<pre>closed ──连续失败 3 次──▶ open ──过 30 秒──▶ half_open
  ▲                                         │
  └──────────── 探测成功 ◀──────────────────┤
                 探测失败 ──▶ 重新 open ─────┘</pre>
<p>没有熔断时，一个挂掉的模型每次都要等超时（可能 30 秒）才切到备用，所有用户都慢。熔断后直接跳过，延迟回到正常。今天代码里 t=3s 和 t=10s 都直接"熔断跳过"；t=33s 进入 half_open，放一个请求去探测，成功后回到 closed。生产实现还会按"时间窗口内的错误率"判断，而不是简单数连续失败次数，并且熔断状态要放 Redis，让多个网关实例共享。前端类比：接口连续报错时前端先显示降级 UI，隔一段时间再自动重试。</p>
<p><b>4. 更进一步的路由</b></p>
<ul>
<li><b>加权 / 灰度</b>：新模型先分 5% 流量，看评测指标和投诉率再放量。</li>
<li><b>按健康度和延迟动态选</b>：同一个模型在两家云上都有，选最近 1 分钟 P95 延迟低的那家。</li>
<li><b>语义路由 / 小模型路由</b>：先用便宜模型判断问题难度，简单的直接回答，难的交给大模型（第 34 周"小模型路由"会深入）。</li>
</ul>
<p><b>在 YokeAgent 里</b>：Agent 配置写 <code>model: auto</code> 和能力要求（要工具调用），网关按规则生成候选链；规划步骤用大模型，摘要、分类这类子步骤路由到小模型省钱。</p>
<p><b>面试这样答：</b>网关先按任务类型、上下文长度、能力要求和租户套餐算出一条候选模型链，窗口装不下的直接剔除。调用时每个模型先重试一两次，超时、5xx、429 再按链切换到下一个，参数错误不切换，切换过程记进日志和 Trace。每个上游有熔断器，连续失败或错误率超阈值就打开，期间直接跳过，过一段时间进入半开放一个探测请求，成功就恢复。这样某家模型故障时，用户最多感觉到几次慢请求，之后网关直接绕开它。</p>`,
    code: {"file":"day73_fallback.py","verified":true,"src":"# 模型路由 + Fallback 链 + 熔断器：选对模型，挂了自动换，连续失败就先别打它\nfrom dataclasses import dataclass, field\n\nMODELS = {  # 名称: (上下文窗口, 每百万输入 token 的示例价格)\n    \"small\": (32_000, 1), \"large\": (128_000, 10), \"long\": (1_000_000, 15),\n}\n\n\ndef route(task: str, prompt_tokens: int) -> list[str]:\n    # 规则路由：简单任务用便宜模型，窗口不够的直接跳过，返回按优先级排的候选链\n    prefer = {\"classify\": [\"small\", \"large\"], \"code\": [\"large\", \"long\"], \"chat\": [\"large\", \"small\"]}[task]\n    chain = [m for m in prefer + [\"long\"] if MODELS[m][0] >= prompt_tokens * 1.2]  # 留 20% 给输出\n    return list(dict.fromkeys(chain))  # 去重且保持顺序\n\n\n@dataclass\nclass Breaker:\n    \"\"\"熔断器：closed 正常 → 连续失败 3 次 open（30s 内直接跳过）→ 到点 half_open 放一个探测请求\"\"\"\n    fails: int = 0\n    opened_at: float | None = None\n    def state(self, now: float) -> str:\n        if self.opened_at is None:\n            return \"closed\"\n        return \"half_open\" if now - self.opened_at >= 30 else \"open\"\n    def record(self, ok: bool, now: float) -> None:\n        if ok:\n            self.fails, self.opened_at = 0, None\n        else:\n            self.fails += 1\n            if self.fails >= 3 or self.opened_at is not None:  # half_open 探测失败立刻再打开\n                self.opened_at = now\n\n\n@dataclass\nclass Gateway:\n    health: dict[str, bool]                      # 假上游：True 正常，False 返回 503\n    breakers: dict[str, Breaker] = field(default_factory=lambda: {m: Breaker() for m in MODELS})\n    def chat(self, task: str, tokens: int, now: float) -> str:\n        tried = []\n        for m in route(task, tokens):\n            st = self.breakers[m].state(now)\n            if st == \"open\":\n                tried.append(f\"{m}(熔断跳过)\")\n                continue\n            ok = self.health[m]\n            self.breakers[m].record(ok, now)\n            if ok:\n                return \" → \".join(tried + [f\"{m}({st} 成功)\"])\n            tried.append(f\"{m}(503)\")\n        return \" → \".join(tried + [\"全部失败，返回降级提示\"])\n\n\nprint(\"classify 2k:\", route(\"classify\", 2_000))\nprint(\"code 200k:\", route(\"code\", 200_000))\nprint(\"chat 900k:\", route(\"chat\", 900_000))\ngw = Gateway(health={\"small\": True, \"large\": False, \"long\": True})\nfor t in [0, 1, 2, 3, 10]:\n    print(f\"t={t:>2}s\", gw.chat(\"chat\", 5_000, now=t))\ngw.health[\"large\"] = True  # 上游恢复\nprint(\"t=33s\", gw.chat(\"chat\", 5_000, now=33), \"| large 状态:\", gw.breakers[\"large\"].state(33))\nprint(\"t=34s\", gw.chat(\"chat\", 5_000, now=34), \"| large 状态:\", gw.breakers[\"large\"].state(34))","run":"python day73_fallback.py","output":"classify 2k: ['small', 'large', 'long']\ncode 200k: ['long']\nchat 900k: []\nt= 0s large(503) → small(closed 成功)\nt= 1s large(503) → small(closed 成功)\nt= 2s large(503) → small(closed 成功)\nt= 3s large(熔断跳过) → small(closed 成功)\nt=10s large(熔断跳过) → small(closed 成功)\nt=33s large(half_open 成功) | large 状态: closed\nt=34s large(closed 成功) | large 状态: closed"},
    quiz: [
      {"code":"# MODELS 窗口：small 32k、large 128k、long 1M，预留 20% 给输出\nprint(route(\"code\", 200_000))","opts":["['large', 'long']","['long']","[]"],"ans":1,"explain":"200k × 1.2 = 240k，超过 large 的 128k，只剩窗口 1M 的 long。"},
      {"code":"# large 一直 503，熔断阈值连续 3 次，open 持续 30 秒\n# t=0、1、2 各请求一次后，t=10 再请求，large 的处理是？","opts":["再试一次 large，失败后切 small","直接跳过 large（熔断中），用 small","返回 503 给用户"],"ans":1,"explain":"第 3 次失败时熔断器打开，30 秒内直接跳过，t=10 输出 large(熔断跳过) → small。"},
      {"code":"主模型返回 400：messages 格式错误。网关应该？","opts":["切到备用模型","直接把错误返回给调用方","无限重试"],"ans":1,"explain":"参数错误是请求本身的问题，换模型大概率还是错，直接返回让调用方修。"},
      {"code":"熔断器 half_open 状态的作用是？","opts":["永久下线这个模型","放少量探测请求，成功就恢复、失败就重新打开","把流量平分给所有模型"],"ans":1,"explain":"半开状态用一个真实请求试探上游是否恢复，避免一恢复就被全部流量打挂。"},
    ],
    recall: [
      ["模型路由一般看哪些维度？","任务类型、上下文长度（含输出余量）、能力要求（工具调用 / 结构化输出 / 多模态）、租户套餐、合规要求；输出是一条候选链。"],
      ["Fallback 什么时候切、什么时候不切？","超时、5xx、429 先重试再切下一个；400 参数错不切；上下文超长可以切到窗口更大的模型；切换要记录原因。"],
      ["熔断器的三种状态怎么转换？","closed 连续失败或错误率超阈值 → open 直接跳过 → 冷却时间到 → half_open 放探测请求，成功回 closed，失败回 open。"],
    ],
    task: `在今天代码上加两个能力：① 给 <code>route</code> 加 <code>need_tools: bool</code> 参数，假设 <code>small</code> 不支持工具调用，需要工具时把它剔除；② 把熔断判断从"连续失败 3 次"改成"最近 10 次请求里失败率 ≥ 50% 且至少 4 次请求"（用 <code>collections.deque(maxlen=10)</code> 记录结果）。交付：代码 + 输出，输出里要能看到熔断在第几次请求打开。`,
    ai: "我在学模型网关的路由、Fallback 和熔断，下面是我的实现（粘贴代码）。请你扮演系统设计面试官，给我一个场景：\"主力模型厂商在晚高峰大面积 503，持续 20 分钟\"，让我讲网关会发生什么、用户会看到什么。根据我的回答追问熔断状态多实例共享、备用模型效果差异、切换后的成本变化。一次一个问题，不要直接给答案。",
  },

  74: {
    goal: "能区分厂商侧的 Prompt 前缀缓存、网关的精确缓存和语义缓存，知道各自省什么、各自的风险",
    why: "缓存是降低 LLM 成本和首 token 延迟最直接的手段；面试官常追问\"语义缓存会不会答错\"\"缓存怎么做租户隔离\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Prompt 缓存（前缀缓存）</td><td>厂商把你上次请求开头相同的部分算好的中间结果存起来，下次相同前缀直接复用，便宜又快</td></tr>
<tr><td>精确缓存</td><td>网关把"完全相同的请求"的回答存下来，下次直接返回，一个 token 都不花</td></tr>
<tr><td>语义缓存</td><td>问题意思差不多（向量相似度超过阈值）就返回之前的答案</td></tr>
<tr><td>规范化 JSON</td><td>把请求按固定顺序序列化（排序键、去空格），保证内容相同的请求得到相同的缓存 key</td></tr>
<tr><td>KV Cache</td><td>模型推理时每个 token 的中间计算结果；前缀缓存缓存的就是这个</td></tr>
<tr><td>误命中</td><td>语义缓存把"意思不同"的问题当成同一个，返回了错误答案</td></tr>
</table>
<p><b>结论</b>：三种缓存层级不同。前缀缓存在厂商那边，<b>只要把稳定内容放前面</b>就自动生效；精确缓存在网关，只缓存 temperature=0 的确定性请求；语义缓存省得最多但会答错，只用在 FAQ 这类答案稳定的场景，并且阈值要靠评测定。</p>
<p><b>1. 厂商侧的 Prompt 前缀缓存</b></p>
<p>模型处理输入时，要为每个 token 计算 KV Cache。如果两次请求开头完全相同（系统提示 + 工具定义 + 知识库片段），这部分就可以复用。OpenAI 对 1024 token 以上的提示自动做前缀缓存，命中部分按折扣价计费；Anthropic 需要在消息里标 <code>cache_control</code> 断点，默认缓存约 5 分钟；DeepSeek 也有自动的上下文硬盘缓存。具体规则和价格以各厂商文档为准。</p>
<ul>
<li><b>关键是"从头开始一字不差"</b>：今天的代码里，把"现在时间"放在最前面，前缀从第一个字就不同，命中 0；放到系统提示和工具定义之后，命中 4500 字符。</li>
<li>所以提示词的顺序是：<b>系统提示 → 工具定义 → 固定示例 → 检索到的文档 → 历史消息 → 本轮问题</b>，越稳定越靠前。时间、用户名、随机 ID 这类动态内容往后放。</li>
<li>工具列表的顺序也要固定（按名字排序），JSON 序列化要稳定，否则每次都打不中。</li>
<li>usage 里会返回命中的 token 数（OpenAI 是 <code>prompt_tokens_details.cached_tokens</code>），网关要把它记下来算真实成本。</li>
</ul>
<p><b>2. 网关精确缓存</b></p>
<ul>
<li>key = <code>sha256(规范化 JSON(model, messages, tools, temperature...))</code>，规范化后字段顺序不同也能命中。</li>
<li>只缓存 <b>temperature = 0</b> 的请求；有随机性的请求用户本来就期望每次不同。</li>
<li>key 里带上 <b>租户</b>和<b>模型版本</b>；模型升级后旧缓存要作废。</li>
<li>适合：批量评测重跑、相同文档的重复摘要、Agent 回放调试。前端类比：React Query 用 queryKey 做缓存键。</li>
</ul>
<p><b>3. 语义缓存</b></p>
<pre>查询 → Embedding → 在同租户的缓存向量里找最相似的
  相似度 ≥ 阈值 → 返回缓存答案（不调大模型）
  相似度 &lt; 阈值 → 调大模型，把 (向量, 问题, 答案) 写入缓存</pre>
<ul>
<li>今天代码的结果说明了风险："上海明天天气怎么样"和"北京明天天气怎么样"相似度 0.78，只差 0.02 就会误命中，用户问上海得到北京的天气。而"多久能退款到账"意思一样，却只有 0.72 没命中。<b>字面相似和意思相同是两回事</b>，阈值要用标注过的问题对做评测来定。</li>
<li>适用：FAQ 客服、固定知识问答。不适用：带个人数据的问题（"我的订单到哪了"）、时效性问题、多轮对话中依赖上下文的问题、Agent 的工具决策。</li>
<li>工程要点：按租户隔离（今天代码里 globex 查不到 acme 的缓存）；设置 TTL；知识库更新时清掉相关缓存；记录命中率和被用户点"不满意"的命中。</li>
</ul>
<p><b>4. 三种缓存对比</b></p>
<table>
<tr><th></th><th>前缀缓存</th><th>精确缓存</th><th>语义缓存</th></tr>
<tr><td>在哪</td><td>厂商</td><td>网关（Redis）</td><td>网关（向量库）</td></tr>
<tr><td>省什么</td><td>输入 token 打折 + 首 token 更快</td><td>整次调用</td><td>整次调用</td></tr>
<tr><td>风险</td><td>几乎没有</td><td>模型升级后返回旧答案</td><td>误命中答错</td></tr>
<tr><td>你要做的</td><td>稳定内容放前面</td><td>规范化 key + 只缓存 temperature=0</td><td>阈值评测 + 租户隔离 + 场景白名单</td></tr>
</table>
<p><b>在 YokeAgent 里</b>：Agent 的系统提示和工具定义固定在最前面，靠前缀缓存省钱；评测回归和执行回放走精确缓存；只有客服类 Agent 打开语义缓存，并且只对白名单问题生效。</p>
<p><b>面试这样答：</b>我们分三层。厂商侧的前缀缓存要求请求开头一字不差，所以提示词按系统提示、工具定义、固定示例、检索内容、历史、本轮问题排列，动态内容放后面，并从 usage 里统计 cached_tokens。网关的精确缓存用规范化 JSON 的哈希做 key，只缓存 temperature 为 0 的请求，key 里带租户和模型版本。语义缓存只在 FAQ 场景开，按租户隔离，阈值用标注的问题对评测出来，因为字面相似的问题意思可能完全不同，比如城市不同的天气问题。</p>`,
    code: {"file":"day74_cache.py","verified":true,"src":"# 三种缓存：厂商侧 Prompt 前缀缓存（看命中多少 token）、网关精确缓存、语义缓存\nimport hashlib, json, math\n\n\ndef cached_prefix(prev: list[str], cur: list[str]) -> int:\n    # 前缀缓存按\"从头开始完全相同的部分\"命中；这里一个字符串段代表一段 token\n    n = 0\n    for a, b in zip(prev, cur):\n        if a != b:\n            break\n        n += len(a)\n    return n\n\n\nSYSTEM, TOOLS = \"S\" * 3000, \"T\" * 1500           # 固定的系统提示和工具定义\nbad = lambda now, q: [f\"现在时间 {now}\", SYSTEM, TOOLS, q]  # 动态内容放最前面\ngood = lambda now, q: [SYSTEM, TOOLS, f\"现在时间 {now}\", q]  # 稳定内容在前、动态在后\nfor name, build in [(\"动态在前\", bad), (\"稳定在前\", good)]:\n    hit = cached_prefix(build(\"10:00\", \"问题1\"), build(\"10:01\", \"问题2\"))\n    print(f\"{name}: 第二次请求命中前缀 {hit} 字符\")\n\n\ndef exact_key(req: dict) -> str | None:\n    if req.get(\"temperature\", 1) > 0:  # 有随机性的请求不缓存\n        return None\n    canon = json.dumps(req, sort_keys=True, ensure_ascii=False, separators=(\",\", \":\"))\n    return \"llm:exact:\" + hashlib.sha256(canon.encode()).hexdigest()[:16]\n\n\nr1 = {\"model\": \"small\", \"temperature\": 0, \"messages\": [{\"role\": \"user\", \"content\": \"你好\"}]}\nr2 = {\"messages\": [{\"role\": \"user\", \"content\": \"你好\"}], \"temperature\": 0, \"model\": \"small\"}\nprint(\"字段顺序不同 key 相同:\", exact_key(r1) == exact_key(r2), \"| temperature=0.7:\", exact_key({**r1, \"temperature\": 0.7}))\n\n\ndef embed(text: str, dim: int = 64) -> list[float]:\n    # 假 Embedding：字符二元组哈希到 64 维再归一化（真实项目调 embedding 模型）\n    v = [0.0] * dim\n    for i in range(len(text) - 1):\n        v[int(hashlib.md5(text[i:i + 2].encode()).hexdigest(), 16) % dim] += 1\n    norm = math.sqrt(sum(x * x for x in v)) or 1\n    return [x / norm for x in v]\n\n\ndef cos(a: list[float], b: list[float]) -> float:\n    return sum(x * y for x, y in zip(a, b))\n\n\nclass SemanticCache:\n    def __init__(self, threshold: float):\n        self.threshold, self.items = threshold, []  # [(tenant, 向量, 原问题, 答案)]\n    def put(self, tenant: str, q: str, answer: str) -> None:\n        self.items.append((tenant, embed(q), q, answer))\n    def get(self, tenant: str, q: str) -> str:\n        qv = embed(q)\n        best = max(((cos(qv, v), oq, a) for t, v, oq, a in self.items if t == tenant), default=(0.0, \"\", \"\"))\n        tag = \"命中\" if best[0] >= self.threshold else \"未命中\"\n        return f\"{tag} sim={best[0]:.2f} 最像「{best[1]}」\"\n\n\ncache = SemanticCache(threshold=0.8)\ncache.put(\"acme\", \"退款多久能到账\", \"1～3 个工作日\")\ncache.put(\"acme\", \"北京明天天气怎么样\", \"晴\")\nfor tenant, q in [(\"acme\", \"退款多久能到账呢\"), (\"acme\", \"上海明天天气怎么样\"),\n                  (\"acme\", \"多久能退款到账\"), (\"globex\", \"退款多久能到账\")]:\n    print(f\"{tenant} {q} -> {cache.get(tenant, q)}\")","run":"python day74_cache.py","output":"动态在前: 第二次请求命中前缀 0 字符\n稳定在前: 第二次请求命中前缀 4500 字符\n字段顺序不同 key 相同: True | temperature=0.7: None\nacme 退款多久能到账呢 -> 命中 sim=0.93 最像「退款多久能到账」\nacme 上海明天天气怎么样 -> 未命中 sim=0.78 最像「北京明天天气怎么样」\nacme 多久能退款到账 -> 未命中 sim=0.72 最像「退款多久能到账」\nglobex 退款多久能到账 -> 未命中 sim=0.00 最像「」"},
    quiz: [
      {"code":"bad  = [f\"现在时间 {now}\", SYSTEM, TOOLS, q]\ngood = [SYSTEM, TOOLS, f\"现在时间 {now}\", q]\n# SYSTEM 3000 字、TOOLS 1500 字，两次请求时间不同，good 的前缀命中多少？","opts":["0","4500","4500 + 时间那一段"],"ans":1,"explain":"前缀从头比较，SYSTEM 和 TOOLS 完全一样共 4500 字，到时间那一段不同就停止。bad 一开头就不同，命中 0。"},
      {"code":"print(exact_key({**r1, \"temperature\": 0.7}))","opts":["一个 llm:exact: 开头的 key","None","抛出异常"],"ans":1,"explain":"有随机性的请求（temperature > 0）不缓存，exact_key 返回 None。"},
      {"code":"# 阈值 0.8，缓存里有\"北京明天天气怎么样\"\ncache.get(\"acme\", \"上海明天天气怎么样\")","opts":["命中 sim=0.78","未命中 sim=0.78 最像「北京明天天气怎么样」","命中 sim=1.00"],"ans":1,"explain":"0.78 低于阈值 0.8 所以未命中；如果阈值调到 0.75，就会把北京的天气答给问上海的用户。"},
      {"code":"下面哪个问题最不适合走语义缓存？","opts":["退款多久能到账","怎么重置密码","我昨天下的那个订单发货了吗"],"ans":2,"explain":"答案依赖个人数据和实时状态，不同用户问同一句话答案不同，缓存必然出错。"},
    ],
    recall: [
      ["怎么让厂商的 Prompt 前缀缓存命中更多？","稳定内容放前面：系统提示 → 工具定义 → 固定示例 → 检索内容 → 历史 → 本轮问题；时间、用户名等动态内容往后放，工具顺序和 JSON 序列化保持稳定。"],
      ["网关精确缓存的 key 怎么设计？","规范化 JSON（排序键、去空格）后取 sha256，包含模型、消息、工具和参数，带租户和模型版本；只缓存 temperature=0。"],
      ["语义缓存的主要风险和对策？","字面相似但意思不同会误命中；对策是阈值用标注数据评测、按租户隔离、只对 FAQ 白名单开启、设 TTL、知识库更新时清缓存。"],
    ],
    task: `在今天的代码上：① 给 <code>SemanticCache</code> 加 TTL（<code>put</code> 时记录 <code>now</code>，<code>get</code> 时传入 <code>now</code>，超过 3600 秒视为过期）；② 写一个小评测：准备 6 对问题（3 对意思相同、3 对意思不同），对阈值 0.7 / 0.8 / 0.9 分别算出"该命中的命中了几对、不该命中的误命中了几对"，打印成表；③ 根据结果写一句话：你会选哪个阈值，为什么。交付：代码 + 输出 + 结论。`,
    ai: "我今天学了 Prompt 前缀缓存、网关精确缓存和语义缓存，下面是我的代码和我写的阈值评测结果（粘贴）。请你扮演 AI 平台面试官：先让我解释前缀缓存为什么要求\"从头一字不差\"，再给我一个线上客服场景，让我判断哪些问题能走语义缓存。每次只问一个问题，指出我说法里不准确的地方，不要直接给标准答案。",
  },

  75: {
    goal: "能为模型调用记录用量和费用，按用户做每日 token 配额（先预扣后结算），按用户做请求速率限流",
    why: "没有用量统计和配额，一个死循环的 Agent 一晚上就能烧掉一个月预算；这也是 M11 的验收项和面试\"成本控制\"题的基础",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>用量记录 Usage Ledger</td><td>每次调用一行：谁、哪个模型、输入输出各多少 token、花了多少钱</td></tr>
<tr><td>配额 Quota</td><td>一段时间内允许用的总量，比如每个用户每天 10 万 token</td></tr>
<tr><td>限流 Rate Limit</td><td>单位时间内允许的请求次数，比如每分钟 10 次；管"速度"，配额管"总量"</td></tr>
<tr><td>预扣 / 结算</td><td>调用前按最坏情况先扣住额度，拿到真实用量后多退少补</td></tr>
<tr><td>RPM / TPM</td><td>每分钟请求数 / 每分钟 token 数，厂商对你的 API Key 也是按这两个限流</td></tr>
<tr><td>Decimal</td><td>精确十进制小数，算钱不用 float</td></tr>
</table>
<p><b>结论</b>：限流管"速度"（令牌桶，每用户每分钟多少次），配额管"总量"（每天多少 token），账本管"事后对账"（每次调用一行）。配额要<b>调用前按 max_tokens 预扣</b>，否则并发请求会一起把额度打穿。</p>
<p><b>1. 怎么算钱</b></p>
<pre>费用 = 输入 token × 输入单价 + 输出 token × 输出单价   （单价通常按"每百万 token"标）
有前缀缓存时：输入 = 未命中部分 × 原价 + 命中部分 × 折扣价</pre>
<ul>
<li>输出通常比输入贵好几倍，所以 <code>max_tokens</code> 和"让模型少说废话"对成本影响很大。</li>
<li>token 数以厂商返回的 <code>usage</code> 为准，不要自己估算后记账；自己估算（tiktoken 或厂商的 tokenizer）只用于调用前的预扣和路由（第 68 天）。</li>
<li>金额用 <code>Decimal</code>，数据库用 <code>NUMERIC(12, 6)</code>；价格表放配置并带生效时间，涨价降价时历史账单不变。</li>
</ul>
<p><b>2. 配额为什么要预扣</b></p>
<p>假设用户剩 1000 token，同时发来 5 个请求，每个"检查时"都看到剩 1000，都放行，实际用掉 5000。今天代码的做法：<code>reserve</code> 按 <code>prompt + max_tokens</code> 先扣住，<code>settle</code> 拿到真实 usage 后退回预扣、记实际用量。代码里 u1 第 5 次请求需要预扣 4800，只剩 3900，直接 429，哪怕它实际可能只输出 100 个 token。这是"宁可保守"的取舍。</p>
<p>线上用 Redis 实现：<code>INCRBY quota:u1:20261212 4800</code> 后判断是否超限，超了就 <code>DECRBY</code> 回滚，或者用 Lua 脚本把"检查 + 扣减"做成原子操作（第 47 天）。key 带日期，TTL 设两天。</p>
<p><b>3. 限流用令牌桶</b></p>
<ul>
<li>桶容量 = 允许的突发次数，补充速率 = 平均速度。今天的代码每个用户一个桶：容量 3、每 6 秒补 1 个，所以 t=0 连续两次和 t=1 一次都放行，t=2 被拒。</li>
<li>维度要分层：<b>用户</b>（防单人刷）、<b>租户</b>（按套餐）、<b>全局对上游</b>（不能超过厂商给你 API Key 的 RPM / TPM，否则全站一起被 429）。</li>
<li>超限返回 <code>429</code> + <code>Retry-After</code>，错误体里区分 <code>rate_limited</code>（等一会儿就好）和 <code>quota_exceeded</code>（今天用完了），前端展示的文案不同。</li>
</ul>
<p><b>4. 账本和看板</b></p>
<pre>CREATE TABLE llm_usage (
  id BIGSERIAL PRIMARY KEY, tenant_id TEXT, user_id TEXT, run_id TEXT,  -- run_id 关联到 Agent 的一次执行
  model TEXT, prompt_tokens INT, cached_tokens INT, completion_tokens INT,
  cost NUMERIC(12, 6), latency_ms INT, status TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX ON llm_usage (tenant_id, created_at);</pre>
<p>账本写入不要阻塞主流程：先放进内存队列或 Redis Stream，后台批量落库。看板按租户、用户、模型、Agent 聚合（第 6 周的 GROUP BY 和窗口函数）。前端类比：埋点 SDK 先缓存再批量上报。</p>
<p><b>5. 预算告警和熔断</b>：每个 Run 也要有 token 预算（第 20 天），超了就停；租户日消耗到 80% 发告警，100% 拒绝。第 34 周的"成本预算与熔断"会在这个基础上做。</p>
<p><b>在 YokeAgent 里</b>：每次模型调用都带 <code>run_id</code> 写账本，任务详情页能看到"这次执行花了多少钱"；配额按租户套餐配置，Agent 死循环时最多烧掉当天配额。</p>
<p><b>面试这样答：</b>我把成本控制分三层。限流管速度，用令牌桶按用户、租户和全局对上游分别限，超了返回 429 加 Retry-After；配额管总量，按用户每日 token 计，调用前按输入加 max_tokens 预扣，拿到真实 usage 再结算，Redis 里用 Lua 保证检查和扣减原子，避免并发打穿；账本每次调用记一行，包含模型、输入、缓存命中、输出 token 和用 Decimal 算的费用，关联 run_id，异步批量落库，用来做看板和对账。</p>`,
    code: {"file":"day75_quota.py","verified":true,"src":"# 用量统计 + 每日 token 配额（先预扣、后结算）+ 令牌桶限流（每分钟请求数）\nfrom collections import defaultdict\nfrom dataclasses import dataclass\nfrom decimal import Decimal\n\nPRICE = {\"small\": (Decimal(\"1\"), Decimal(\"4\")), \"large\": (Decimal(\"10\"), Decimal(\"40\"))}  # 示例价：元 / 百万 token（输入, 输出）\n\n\ndef cost(model: str, prompt: int, completion: int) -> Decimal:\n    pin, pout = PRICE[model]\n    return ((pin * prompt + pout * completion) / 1_000_000).quantize(Decimal(\"0.000001\"))\n\n\n@dataclass\nclass TokenBucket:\n    rate: float        # 每秒补多少个令牌\n    capacity: float    # 桶容量 = 允许的突发量\n    tokens: float = -1\n    last: float = 0.0\n    def allow(self, now: float) -> bool:\n        if self.tokens < 0:\n            self.tokens = self.capacity\n        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)  # 按流逝时间补令牌\n        self.last = now\n        if self.tokens >= 1:\n            self.tokens -= 1\n            return True\n        return False\n\n\nclass Quota:\n    def __init__(self, daily_limit: int):\n        self.limit, self.used, self.reserved = daily_limit, defaultdict(int), defaultdict(int)\n        self.ledger: list[tuple] = []\n    def reserve(self, user: str, prompt: int, max_tokens: int) -> bool:\n        need = prompt + max_tokens  # 调用前按最坏情况预扣，防止并发请求一起把配额打穿\n        if self.used[user] + self.reserved[user] + need > self.limit:\n            return False\n        self.reserved[user] += need\n        return True\n    def settle(self, user: str, model: str, prompt: int, max_tokens: int, completion: int) -> None:\n        self.reserved[user] -= prompt + max_tokens  # 拿到真实 usage 后退回预扣、记实际\n        self.used[user] += prompt + completion\n        self.ledger.append((user, model, prompt, completion, cost(model, prompt, completion)))\n\n\nquota = Quota(daily_limit=10_000)\nbuckets: dict[str, TokenBucket] = {}  # 每个用户一个桶：每分钟 10 次，允许突发 3 次\ncalls = [(0, \"u1\", \"small\", 1200, 1000, 300), (0, \"u1\", \"large\", 3000, 2000, 900), (1, \"u1\", \"large\", 500, 4000, 200),\n         (2, \"u1\", \"small\", 800, 500, 100), (20, \"u1\", \"small\", 800, 4000, 100), (20, \"u2\", \"small\", 9000, 2000, 0), (21, \"u2\", \"small\", 2000, 500, 400)]\nfor now, user, model, prompt, max_tokens, real_out in calls:\n    if not buckets.setdefault(user, TokenBucket(rate=1 / 6, capacity=3)).allow(now):\n        print(f\"t={now} {user} 429 请求太频繁\")\n        continue\n    if not quota.reserve(user, prompt, max_tokens):\n        left = quota.limit - quota.used[user] - quota.reserved[user]\n        print(f\"t={now} {user} 429 配额不足：需要 {prompt + max_tokens}，剩余 {left}\")\n        continue\n    quota.settle(user, model, prompt, max_tokens, real_out)\n    print(f\"t={now} {user} {model} ok，已用 {quota.used[user]}\")\n\nreport: dict[str, list] = defaultdict(lambda: [0, Decimal(\"0\")])\nfor user, model, p, c, money in quota.ledger:\n    report[f\"{user}/{model}\"][0] += p + c\n    report[f\"{user}/{model}\"][1] += money\nfor k in sorted(report):\n    print(f\"账单 {k}: {report[k][0]} tokens, ¥{report[k][1]}\")","run":"python day75_quota.py","output":"t=0 u1 small ok，已用 1500\nt=0 u1 large ok，已用 5400\nt=1 u1 large ok，已用 6100\nt=2 u1 429 请求太频繁\nt=20 u1 429 配额不足：需要 4800，剩余 3900\nt=20 u2 429 配额不足：需要 11000，剩余 10000\nt=21 u2 small ok，已用 2400\n账单 u1/large: 4600 tokens, ¥0.079000\n账单 u1/small: 1500 tokens, ¥0.002400\n账单 u2/small: 2400 tokens, ¥0.003600"},
    quiz: [
      {"code":"# 每日配额 10000，u1 已用 6100、无预扣\nquota.reserve(\"u1\", prompt=800, max_tokens=4000)","opts":["True，因为实际只会用 900","False，预扣需要 4800，只剩 3900","True，因为 6100 + 800 < 10000"],"ans":1,"explain":"预扣按 prompt + max_tokens 的最坏情况算，4800 > 3900，拒绝。"},
      {"code":"print(cost(\"large\", 3000, 900))   # large 单价：输入 10、输出 40（元 / 百万 token）","opts":["0.039000","0.066000","0.030000"],"ans":1,"explain":"3000 × 10 / 1e6 + 900 × 40 / 1e6 = 0.03 + 0.036 = 0.066。"},
      {"code":"限流和配额的区别？","opts":["是一回事","限流管单位时间内的请求速度，配额管一段时间内的总用量","限流管 token，配额管请求次数"],"ans":1,"explain":"令牌桶限每分钟多少次；配额限每天多少 token。两个都要有。"},
      {"code":"为什么记账要用厂商返回的 usage，而不是自己用 tokenizer 估算？","opts":["自己估算更准","厂商按 usage 收费，自己估算会有误差（缓存命中、系统注入的 token）","usage 不准"],"ans":1,"explain":"对账以厂商为准；自己估算只用于调用前的预扣和路由。"},
    ],
    recall: [
      ["配额为什么要先预扣后结算？","并发请求在检查时都看到有余额，会一起打穿；调用前按 prompt + max_tokens 预扣，拿到真实 usage 后退回差额。Redis 里用 Lua 让检查和扣减原子。"],
      ["一次 LLM 调用的费用怎么算？","输入 token × 输入单价 + 输出 token × 输出单价，前缀缓存命中部分按折扣价；用 Decimal，价格表带生效时间。"],
      ["模型网关的限流要分哪几层？","用户、租户（套餐）、全局对上游（不超过厂商给的 RPM / TPM）；超限返回 429 + Retry-After，区分 rate_limited 和 quota_exceeded。"],
    ],
    task: `在今天代码上：① 给账本加 <code>cached_tokens</code> 字段，命中部分按输入单价的 10% 计费（示例比例），新增一个用例 prompt=3000、cached=2000 并打印费用；② 加一个<b>租户级</b>令牌桶（acme 租户每分钟 20 次），用户桶和租户桶都通过才放行；③ 每日用量到配额的 80% 时打印一次"告警"。交付：代码 + 输出。`,
    ai: "我实现了模型调用的用量账本、每日 token 配额（预扣 + 结算）和令牌桶限流（粘贴代码）。请你扮演面试官，给我一个场景：\"某个租户的 Agent 进入死循环，一小时调用了 3000 次大模型\"，问我现有设计会在哪一层拦住它、用户会看到什么、账单会是多少。根据我的回答追问 Redis 原子性和多实例部署的问题。一次一个问题，不要直接给答案。",
  },

  76: {
    goal: "项目日 M11：给 YokeAgent 做一个模型网关：统一接口接入至少 2 家模型，带超时重试、自动切换和用量记录",
    why: "网关是 AI 全栈 v1 的心脏，之后的 RAG、Agent 都从这里调模型；能讲清\"主模型挂了怎么办、钱怎么算\"，面试里就有了可量化的工程故事",
    theory: `
<p>今天是<b>项目日（3 小时）</b>。目标是 <b>M11：模型网关</b>。技术栈：FastAPI + httpx + OpenAI 兼容协议。下面 7 步按顺序做，每步都能单独提交一次。</p>
<p><b>第 1 步：定接口和目录（20 分钟）</b></p>
<pre>yoke_agent/gateway/
  schemas.py      # ChatRequest / ChatResponse，和 OpenAI 格式对齐
  providers/      # base.py（Provider 协议）、openai_compat.py、anthropic_like.py
  router.py       # 规则路由，输出候选链
  retry.py        # 指数退避 + 抖动 + 总预算
  breaker.py      # 熔断器（先内存版，状态以后放 Redis）
  usage.py        # 配额预扣 / 结算 + 账本
  api.py          # POST /v1/chat/completions</pre>
<p>对外接口就叫 <code>/v1/chat/completions</code>，这样官方 openai SDK 把 base_url 指向你的网关就能直接调，前端和 Agent Runtime 都不用写新客户端。</p>
<p><b>第 2 步：接入 2 家模型（30 分钟）</b>：一家走 OpenAI 兼容透传（如 DeepSeek），另一家写适配器（第 71 天）。API Key 只从环境变量读：<code>DEEPSEEK_API_KEY</code>、<code>BACKUP_API_KEY</code>，启动时缺了就报错。开发和测试一律用 <code>httpx.MockTransport</code> 假上游，不花钱、结果可复现。<b>坑</b>：<code>httpx.Client</code> 要全局复用（连接池），并显式设置 <code>httpx.Timeout(60, connect=5)</code>。</p>
<p><b>第 3 步：重试（25 分钟）</b>：照第 72 天的策略，超时、429、5xx 重试，等待 = <code>random(0, min(8, 0.5 × 2^i))</code>，429 优先听 Retry-After；每个模型最多 2 次尝试，整条链共享总预算。测试里把 sleep 换成记录函数，随机数用固定种子。</p>
<p><b>第 4 步：Fallback + 熔断（30 分钟）</b>：按候选链依次调用，<code>call</code> 返回 None 表示"这个模型重试用完了"，换下一个；拿到 4xx 直接返回，不切换。熔断器连续失败 3 次打开 30 秒。响应里带实际使用的 <code>model</code>，日志记录切换原因。</p>
<p><b>第 5 步：配额和账本（30 分钟）</b></p>
<ul>
<li>调用前：<code>需要 = 估算输入 token + max_tokens</code>，超过用户当日剩余额度返回 429，错误体 <code>{"error": {"type": "quota_exceeded"}}</code>。</li>
<li>调用后：按 usage 和价格表算费用（Decimal），写一行账本：用户、模型、输入 / 输出 token、费用、耗时、run_id。</li>
<li>Alembic 建 <code>llm_usage</code> 表（第 75 天的 SQL），配额计数先用 Redis <code>INCRBY</code> + 日期 key。</li>
</ul>
<p><b>第 6 步：测试（30 分钟）</b>：验收要求"主模型超时或 5xx 时自动切到备用（有测试）"。至少覆盖：主模型超时后切备用；主模型 503 后切备用；400 不切换；全部失败返回 503；超配额 429；账本费用计算正确。用 <code>TestClient</code> + 假上游剧本，和下面的代码一样。</p>
<p><b>第 7 步：用 openai SDK 验证兼容性（15 分钟）</b></p>
<pre>client = OpenAI(api_key="yoke-dev-token", base_url="http://127.0.0.1:8000/v1", max_retries=0)
r = client.chat.completions.create(model="auto", messages=[{"role": "user", "content": "你好"}])
print(r.model, r.usage)   # 能跑通，就证明网关真的"OpenAI 兼容"</pre>
<p>下面的代码是整个闭环的<b>最小可运行版本</b>（内存代替 Redis 和 PostgreSQL，MockTransport 代替真实模型），先跑通理解流程，再拆进上面的目录结构。</p>
<p><b>常见坑汇总</b>：SDK 的 max_retries 没设 0 导致重试相乘；4xx 也切换模型，把参数错误掩盖了；配额只检查不预扣，并发打穿；费用用 float 累加出现 0.30000000000000004；API Key 写进了日志（日志里只记 key 的后 4 位）。</p>
<p><b>面试这样答：</b>网关把多家模型的差异收在一层，对外就是 OpenAI 兼容的 /v1/chat/completions，业务和 Agent Runtime 只认这一个接口。请求进来先按 prompt 加 max_tokens 预扣用户当日配额，再按候选链调用：每个模型对超时、429、5xx 做指数退避加抖动的重试，重试用完切到备用模型，4xx 不重试也不切换；拿到 usage 后按价格表用 Decimal 算费用、写账本并结算配额。主模型超时切备用、参数错误不切换、超配额 429 都有测试覆盖。</p>`,
    code: {"file":"day76_m11_gateway.py","verified":true,"deps":["fastapi==0.167.0","httpx==0.29.0","pydantic==2.14.4"],"src":"# M11 最小闭环：OpenAI 兼容入口 → 重试（指数退避 + 抖动）→ 主模型挂了切备用 → 记用量和费用 → 每日配额 429\nimport random, warnings\nwarnings.filterwarnings(\"ignore\", message=\".*httpx2\")  # 屏蔽 TestClient 的弃用提示\nimport httpx\nfrom fastapi import FastAPI, Header\nfrom fastapi.responses import JSONResponse\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel\n\nSCRIPT = {\"primary\": [], \"backup\": []}  # 假上游的剧本：每次调用弹出一个动作\nPRICE = {\"primary\": (10, 40), \"backup\": (1, 4)}  # 示例价：元 / 百万 token\nDAILY_LIMIT, USED, LEDGER, SLEPT = 3500, {}, [], []\n\ndef fake_upstream(request: httpx.Request) -> httpx.Response:\n    name = request.url.host.split(\".\")[0]\n    act = SCRIPT[name].pop(0) if SCRIPT[name] else \"ok\"\n    if act == \"timeout\":\n        raise httpx.ReadTimeout(\"上游超时\", request=request)\n    if isinstance(act, int):\n        return httpx.Response(act, json={\"error\": {\"message\": f\"{name} {act}\"}})\n    return httpx.Response(200, json={\"choices\": [{\"message\": {\"role\": \"assistant\", \"content\": f\"{name} 回答\"}}],\n                                     \"usage\": {\"prompt_tokens\": 800, \"completion_tokens\": 200}})\n\nclient = httpx.Client(transport=httpx.MockTransport(fake_upstream), trust_env=False, timeout=10)\nrng = random.Random(11)  # 固定种子让演示可复现；线上不固定\n\nclass ChatReq(BaseModel):\n    model: str = \"auto\"\n    messages: list[dict]\n    max_tokens: int = 1000\n\n\ndef call(name: str, body: dict, attempts: int = 2) -> httpx.Response | None:\n    for i in range(attempts):\n        try:\n            r = client.post(f\"http://{name}.llm.local/v1/chat/completions\", json=body)\n            if r.status_code < 500 and r.status_code != 429:\n                return r  # 成功或 4xx（参数错）都不重试\n        except httpx.TimeoutException:\n            pass\n        if i < attempts - 1:\n            SLEPT.append(round(rng.uniform(0, 0.5 * 2 ** i), 2))  # 真实代码这里 await asyncio.sleep\n    return None  # 本模型重试用完，交给下一个\n\n\napp = FastAPI()\n@app.post(\"/v1/chat/completions\")\ndef chat(req: ChatReq, x_user: str = Header()):\n    need = sum(len(m[\"content\"]) for m in req.messages) + req.max_tokens  # 粗估，项目里用 tokenizer\n    if USED.get(x_user, 0) + need > DAILY_LIMIT:\n        return JSONResponse({\"error\": {\"type\": \"quota_exceeded\", \"message\": \"今日 token 配额已用完\"}}, 429)\n    for name in [\"primary\", \"backup\"]:\n        r = call(name, req.model_dump())\n        if r is None:\n            continue\n        if r.status_code != 200:\n            return JSONResponse(r.json(), r.status_code)  # 4xx 是请求本身的问题，换模型也没用\n        u = r.json()[\"usage\"]\n        pin, pout = PRICE[name]\n        LEDGER.append((x_user, name, u[\"prompt_tokens\"], u[\"completion_tokens\"],\n                       (pin * u[\"prompt_tokens\"] + pout * u[\"completion_tokens\"]) / 1e6))\n        USED[x_user] = USED.get(x_user, 0) + u[\"prompt_tokens\"] + u[\"completion_tokens\"]\n        return {**r.json(), \"model\": name}\n    return JSONResponse({\"error\": {\"type\": \"upstream_unavailable\", \"message\": \"所有模型暂不可用\"}}, 503)\n\n\ntc = TestClient(app)\nask = lambda mt=1000: tc.post(\"/v1/chat/completions\", headers={\"X-User\": \"u1\"},\n                              json={\"messages\": [{\"role\": \"user\", \"content\": \"你好\"}], \"max_tokens\": mt})\nSCRIPT[\"primary\"] = [\"timeout\", 503]\nr = ask(); print(\"主模型超时+503:\", r.status_code, r.json()[\"model\"], \"| 退避等待:\", SLEPT)\nr = ask(); print(\"主模型恢复:\", r.status_code, r.json()[\"model\"])\nSCRIPT[\"primary\"] = [400]\nr = ask(); print(\"参数错误不切换:\", r.status_code, r.json()[\"error\"][\"message\"])\nSCRIPT[\"primary\"], SCRIPT[\"backup\"] = [502, 502], [\"timeout\", \"timeout\"]\nr = ask(); print(\"全部挂掉:\", r.status_code, r.json()[\"error\"][\"type\"])\nr = ask(2000); print(\"max_tokens=2000 超配额:\", r.status_code, r.json()[\"error\"][\"type\"], \"| u1 已用:\", USED[\"u1\"])\nfor row in LEDGER:\n    print(\"用量记录:\", row[:4], f\"¥{row[4]:.4f}\")","run":"uv run --with fastapi==0.167.0 --with httpx==0.29.0 --with pydantic==2.14.4 python day76_m11_gateway.py","output":"主模型超时+503: 200 backup | 退避等待: [0.23]\n主模型恢复: 200 primary\n参数错误不切换: 400 primary 400\n全部挂掉: 503 upstream_unavailable\nmax_tokens=2000 超配额: 429 quota_exceeded | u1 已用: 2000\n用量记录: ('u1', 'backup', 800, 200) ¥0.0016\n用量记录: ('u1', 'primary', 800, 200) ¥0.0160"},
    quiz: [
      {"code":"# 今天的代码：SCRIPT[\"primary\"] = [\"timeout\", 503]，每个模型最多 2 次尝试\nr = ask(); print(r.status_code, r.json()[\"model\"])","opts":["503 primary","200 backup","200 primary"],"ans":1,"explain":"主模型第 1 次超时、第 2 次 503，重试用完返回 None，切到 backup 成功。"},
      {"code":"# SCRIPT[\"primary\"] = [400]\nr = ask(); print(r.status_code)","opts":["200（切到 backup）","400","503"],"ans":1,"explain":"4xx 是请求本身的问题，网关直接返回，不切换模型。"},
      {"code":"# 每日配额 3500，u1 已用 2000，本次 max_tokens=2000、输入估算 2\nr = ask(2000); print(r.status_code)","opts":["200","429","400"],"ans":1,"explain":"2000 + 2 + 2000 = 4002 > 3500，预扣不通过，返回 429 quota_exceeded。"},
    ],
    recall: [
      ["M11 网关一次请求的处理顺序？","校验请求 → 配额预扣 → 路由出候选链 → 每个模型带退避重试 → 失败按链切换（4xx 不切）→ 按 usage 记账结算 → 返回带实际模型名的 OpenAI 格式响应。"],
      ["怎么证明网关是\"OpenAI 兼容\"的？","对外接口就是 /v1/chat/completions，用官方 openai SDK 把 base_url 指向网关能直接调通，并拿到 usage。"],
    ],
    task: `按上面 7 步完成 M11，提交到 YokeAgent 仓库，README 加一节"模型网关"画出请求流程。<b>验收标准</b>（和"项目"页一致）：① 主模型超时或 5xx 时自动切到备用模型（有测试）；② 重试用指数退避加随机抖动；③ 每次调用记录模型、输入输出 token 和费用；④ 按用户的每日 token 配额限流。跑一遍 <code>uv run pytest -q</code> 截图。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M11 模型网关：OpenAI 兼容接口、2 家模型、重试退避、Fallback、熔断、配额和账本（粘贴 api.py、retry.py、usage.py 的关键代码）。请按大厂 Code Review 的标准列出问题和风险等级，重点看并发下的配额正确性、重试放大、密钥泄露和账单精度。只说问题和原因，让我自己改，不要直接给改好的代码。",
  },

  77: {
    goal: "闭卷复盘第 11 周：OpenAI 兼容与适配器、重试退避、路由 Fallback 熔断、三种缓存、用量配额限流",
    why: "模型网关是\"LLM 与 RAG\"面试里最容易出工程深度的一块；能把一次请求在网关里经过的每一层讲清楚，M11 的项目深挖就接得住",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出一次 <code>POST /v1/chat/completions</code> 在网关里经过的每一层：配额预扣 → 路由出候选链 → 熔断检查 → 适配器翻译 → 带退避的重试 → Fallback → usage 结算记账 → 返回。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 71～75 天内容，找出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>LLM 与 RAG</b> 模拟面试（重点模型网关），时间够再做一轮 <b>系统设计</b>（题目："设计一个支撑 100 个租户的统一模型网关"）。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M11 没做完的验收项。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>71 兼容协议与适配</td><td>内部统一 OpenAI 格式；适配器四种翻译（请求、响应、流式、错误）；规范模型名注册</td><td>以为"兼容"就完全一样；错误不统一，上层要懂每家格式</td></tr>
<tr><td>72 超时与重试</td><td>只重试超时 / 429 / 5xx；Full Jitter；Retry-After；总预算；流式开始后不重试</td><td>400 也重试；SDK 和网关两层重试相乘；没有抖动</td></tr>
<tr><td>73 路由与 Fallback</td><td>路由输出候选链；4xx 不切换；熔断三态；切换留痕</td><td>窗口不够还硬调；挂掉的模型每次都等超时</td></tr>
<tr><td>74 缓存</td><td>前缀缓存要稳定内容在前；精确缓存只缓存 temperature=0；语义缓存阈值靠评测</td><td>把时间放提示词开头；语义缓存用在个人数据问题上；不做租户隔离</td></tr>
<tr><td>75 用量与配额</td><td>限流管速度、配额管总量、账本管对账；预扣后结算；Decimal</td><td>只检查不预扣被并发打穿；用 float 算钱；自己估算 token 记账</td></tr>
</table>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>能不看资料写出退避公式 <code>random(0, min(cap, base × 2^n))</code>，并说出为什么要随机。</li>
<li>能画出熔断器三种状态和转换条件。</li>
<li>能用 30 秒说清三种缓存各在哪一层、省什么、风险是什么。</li>
<li>周测 6 题对 5 题以上，错的题能说清为什么。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>LLM 与 RAG</b>。网关题面试官喜欢从一个线上事故开始追问，例如"晚高峰主力模型大面积 429 → 你的重试会不会把情况变得更糟 → 熔断怎么判断 → 切到备用模型效果变差怎么办 → 成本涨了多少怎么知道"。练习时每题先给结论，再说机制，最后说一个局限，比如"熔断状态如果只在单实例内存里，多实例部署时每台都要各自失败 3 次才会打开，所以要放 Redis"。</p>
<p><b>面试这样答：</b>（本周 30 秒总结）我的模型网关内部统一 OpenAI 格式，不兼容的厂商写适配器；调用时只重试超时、429 和 5xx，用指数退避加抖动并有总预算；路由给出候选链，失败按链切换，持续故障的模型由熔断器暂时摘掉；稳定内容放提示词前面吃厂商的前缀缓存，确定性请求走精确缓存；每个用户按令牌桶限速、按每日 token 预扣配额，每次调用都记账。</p>`,
    quiz: [
      {"code":"B 厂商的响应 usage 是 {\"input_tokens\": 20, \"output_tokens\": 8}，经过第 71 天的适配器后 total_tokens 是？","opts":["20","28","8"],"ans":1,"explain":"适配器把字段改名成 prompt_tokens / completion_tokens，并补上 total_tokens = 20 + 8。"},
      {"code":"下面哪种错误网关应该重试？","opts":["401 密钥无效","400 messages 格式错误","503 服务暂不可用"],"ans":2,"explain":"503 是上游临时故障；401 和 400 重试多少次结果都一样。"},
      {"code":"熔断器处于 open 状态时，新请求会怎样？","opts":["照常发给这个模型","直接跳过这个模型，按候选链用下一个","排队等它恢复"],"ans":1,"explain":"open 期间不再浪费请求和等待时间，直到冷却结束进入 half_open 探测。"},
      {"code":"要让厂商的 Prompt 前缀缓存命中率最高，提示词里\"当前时间\"应该放在？","opts":["最前面","系统提示和工具定义之后","无所谓"],"ans":1,"explain":"前缀缓存要求从头一字不差，动态内容越靠后，能复用的前缀越长。"},
      {"code":"用户剩余配额 1000 token，同时发来 5 个请求，每个 max_tokens=800。只做\"检查余额\"不做预扣会怎样？","opts":["只放行 1 个","5 个都可能放行，实际用量远超配额","全部拒绝"],"ans":1,"explain":"检查时每个请求都看到剩 1000，并发下都放行；预扣按 prompt + max_tokens 先占住额度才能防住。"},
      {"code":"网关自己重试 3 次，为什么要把 openai SDK 的 max_retries 设为 0？","opts":["SDK 的重试有 bug","避免两层重试次数相乘，放大对上游的压力","为了让报错更快"],"ans":1,"explain":"重试只在一层做，否则最坏情况是两层次数的乘积。"},
    ],
    recall: [
      ["一次请求在 M11 网关里经过哪些层？","配额预扣 → 路由出候选链 → 熔断检查 → 适配器翻译 → 退避重试 → Fallback 切换 → usage 结算记账 → 返回带实际模型名的响应。"],
      ["本周最容易错的 3 个点？","4xx 也重试或切换；两层重试相乘；配额只检查不预扣。（写出你自己的版本）"],
    ],
    task: `在 <code>yoke-agent/docs/review/week11.md</code> 写周复盘：① 画出（或用文字描述）网关的请求处理链路，标出每层对应的代码文件；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M11 验收标准完成情况，没完成的写原因和补做时间；④ 记录一个数字：用假上游跑 100 次"主模型 30% 概率 503"的请求，最终成功率和平均重试次数各是多少；⑤ 下周目标（Embedding 与向量检索）。push 到 GitHub。`,
    ai: "你是一位 AI 平台方向的面试官，现在对我做\"模型网关\"专题模拟面试，时长 20 分钟。范围：OpenAI 兼容协议与适配器、超时重试与指数退避、模型路由与 Fallback、熔断器、Prompt 缓存与语义缓存、用量统计配额与限流。规则：从一个线上事故场景开始（比如主力模型晚高峰大面积 429），一次只问一个问题，根据我的回答连环追问 2～3 层；不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

  78: {
    goal: "能说清 Embedding 是什么，会用 numpy 算余弦、点积、欧氏距离，知道归一化后三者为什么等价",
    why: "RAG 的召回质量从 Embedding 开始；YokeAgent 的知识库检索、语义缓存、长期记忆都建立在\"文本变向量、向量比相似\"上，面试必问\"余弦和点积有什么区别\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Embedding 向量</td><td>模型把一段文本变成一串固定长度的数字（比如 1024 个浮点数），意思相近的文本数字也相近</td></tr>
<tr><td>维度 dim</td><td>向量有多少个数字；维度越高能表达的细节越多，存储和计算也越贵</td></tr>
<tr><td>余弦相似度</td><td>只看两个向量的方向夹角，-1 到 1，越大越像，和长度无关</td></tr>
<tr><td>点积 dot</td><td>对应位置相乘再相加；向量长度会影响结果</td></tr>
<tr><td>欧氏距离 L2</td><td>两点之间的直线距离，越小越像</td></tr>
<tr><td>归一化</td><td>把向量长度缩放成 1，方向不变；之后点积就等于余弦</td></tr>
</table>
<p><b>结论</b>：Embedding 把"意思"变成"坐标"，检索就是找离问题最近的坐标。<b>先归一化</b>，之后余弦、点积、欧氏距离给出的排序完全一致，用点积算得最快。</p>
<p><b>1. Embedding 是怎么来的</b></p>
<p>Embedding 模型（如 OpenAI text-embedding-3、BGE-M3、通义 text-embedding-v3）也是 Transformer（第 57 天），但它不生成文字，而是把整段文本压成一个向量。训练时让"问题和它的答案""同义句"在空间里靠近、无关句子远离（对比学习）。所以"退款"和"退钱"会挨得很近，即使字面不一样。</p>
<p>今天的代码先用手写的 4 维向量理解原理（每一维有含义：宠物、金钱、情绪、时间），真实模型的每一维没有人能解释。代码最后用"字符二元组哈希"做了个假 Embedding：它只认字面重合，"怎么申请退款"和"钱能退回来吗"几乎不相关。这正是真实 Embedding 模型要解决的问题，也是后面要用 BM25 补"字面精确匹配"的原因。</p>
<p><b>2. 三种度量</b></p>
<table>
<tr><th>度量</th><th>公式</th><th>特点</th><th>pgvector 运算符</th></tr>
<tr><td>余弦相似度</td><td>a·b / (|a||b|)</td><td>只看方向，最常用</td><td><code>&lt;=&gt;</code>（返回的是余弦<b>距离</b> = 1 - 余弦）</td></tr>
<tr><td>点积</td><td>Σ aᵢbᵢ</td><td>受长度影响；归一化后等于余弦</td><td><code>&lt;#&gt;</code>（返回负的点积）</td></tr>
<tr><td>欧氏距离</td><td>√Σ(aᵢ-bᵢ)²</td><td>受长度影响；归一化后 L2² = 2 - 2cos</td><td><code>&lt;-&gt;</code></td></tr>
</table>
<p>今天的代码验证了两件事：把"狗"的向量放大 10 倍，余弦还是 0.984，点积从 0.84 变成 8.4；归一化后"退款"和"退钱"的 L2² 是 0.021，正好等于 2 - 2 × 0.990。所以只要入库前归一化（OpenAI 的 embedding 返回时已经归一化），选哪种度量排序都一样，用点积最省计算。</p>
<p><b>3. 批量计算：矩阵乘法</b></p>
<pre>M: (N, d) 文档向量矩阵     q: (d,) 查询向量
scores = M @ q             # 一次得到 N 个分数
top_k = np.argsort(-scores)[:k]</pre>
<p>这就是"暴力检索"：每个查询和所有文档算一遍。10 万条 1024 维向量，numpy 一次矩阵乘法只要几毫秒；上千万条就要靠明天的 HNSW / IVFFlat 索引。前端类比：数组的 <code>map</code> 算分再 <code>sort</code>，只是 numpy 在 C 里一次算完。</p>
<p><b>4. 工程上要注意</b></p>
<ul>
<li><b>入库和查询必须用同一个模型、同一个版本</b>。换模型等于换坐标系，旧向量全部作废，要重新向量化（所以表里要存 <code>embedding_model</code> 字段）。</li>
<li><b>维度和成本</b>：1024 维 float32 一条 4KB，100 万条 4GB。有的模型支持截短维度（OpenAI text-embedding-3 的 <code>dimensions</code> 参数），pgvector 也有 <code>halfvec</code> 半精度类型省一半空间。</li>
<li><b>非对称检索</b>：有的模型要求问题前加"查询："这类指令前缀，文档不加，用错了效果明显下降，按模型文档来。</li>
<li><b>长度限制</b>：Embedding 模型也有最大输入长度（常见 512～8192 token），超长文本会被截断，所以要先切片（第 13 周）。</li>
<li><b>相似度不是概率</b>：0.8 不代表"80% 相关"，不同模型的分数分布差别很大，阈值要在自己的数据上评测。</li>
</ul>
<p><b>在 YokeAgent 里</b>：知识库切片入库时调 Embedding 模型、归一化后存 pgvector；第 74 天的语义缓存、第 22 周的长期记忆检索用的是同一套"向量化 + 相似度"流程。Embedding 调用也走 M11 网关，记用量。</p>
<p><b>面试这样答：</b>Embedding 是用对比学习训练的编码模型把文本压成固定维度的向量，意思相近的文本在空间里距离近。相似度常用余弦，只看方向；点积和欧氏距离会受向量长度影响。实际做法是入库前归一化，这时点积等于余弦，L2 的平方等于 2 减 2 倍余弦，三者排序一致，就用计算最快的点积。工程上要保证入库和查询用同一个模型版本，换模型必须全量重算；阈值不能拍脑袋，要在自己的数据上评测。</p>`,
    code: {"file":"day78_embedding.py","verified":true,"deps":["numpy==2.5.5"],"src":"# Embedding 与相似度：余弦、点积、欧氏距离的关系，以及矩阵一次算完 top-k\nimport hashlib\nimport numpy as np\n\n# 手写 4 维\"语义向量\"：[宠物, 金钱, 情绪积极, 时间]（真实模型是 768～3072 维，每一维没有人能读懂的含义）\nWORDS = {\n    \"猫\": [0.9, 0.0, 0.3, 0.0], \"狗\": [0.8, 0.1, 0.4, 0.0], \"退款\": [0.0, 0.9, -0.5, 0.2],\n    \"退钱\": [0.0, 0.85, -0.6, 0.1], \"到账时间\": [0.0, 0.6, 0.0, 0.8],\n}\nV = {k: np.array(v) for k, v in WORDS.items()}\n\n\ndef cosine(a: np.ndarray, b: np.ndarray) -> float:\n    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))\n\n\nfor a, b in [(\"猫\", \"狗\"), (\"退款\", \"退钱\"), (\"猫\", \"退款\")]:\n    print(f\"{a}-{b}: cos={cosine(V[a], V[b]):.3f} dot={V[a] @ V[b]:.3f} L2={np.linalg.norm(V[a] - V[b]):.3f}\")\n\n# 点积受长度影响：把\"狗\"放大 10 倍，方向没变，余弦不变，点积暴涨\nbig = V[\"狗\"] * 10\nprint(f\"放大后 cos={cosine(V['猫'], big):.3f} dot={V['猫'] @ big:.3f}\")\n\n# 归一化之后：点积 == 余弦，且 L2² == 2 - 2cos，三种度量排序一致\nunit = {k: v / np.linalg.norm(v) for k, v in V.items()}\nc = float(unit[\"退款\"] @ unit[\"退钱\"])\nl2sq = float(np.sum((unit[\"退款\"] - unit[\"退钱\"]) ** 2))\nprint(f\"归一化后 dot={c:.3f} L2²={l2sq:.3f} 2-2cos={2 - 2 * c:.3f}\")\n\n# 批量检索：文档矩阵 (N, d) 乘查询向量 (d,) 一次得到 N 个分数，argsort 取 top-k\nnames = list(unit)\nM = np.stack([unit[n] for n in names])\nq = unit[\"退钱\"]\nscores = M @ q\ntop = np.argsort(-scores)[:3]\nprint(\"查『退钱』top3:\", [(names[i], round(float(scores[i]), 3)) for i in top])\n\n\ndef fake_embed(text: str, dim: int = 32) -> np.ndarray:\n    # 假 Embedding：字符二元组哈希。只认字面重合，不懂\"退款\"和\"退钱\"是一个意思\n    v = np.zeros(dim)\n    for i in range(len(text) - 1):\n        v[int(hashlib.md5(text[i:i + 2].encode()).hexdigest(), 16) % dim] += 1\n    return v / (np.linalg.norm(v) or 1)\n\n\nfor a, b in [(\"怎么申请退款\", \"如何申请退款\"), (\"怎么申请退款\", \"钱能退回来吗\")]:\n    print(f\"字面哈希 {a} vs {b}: {float(fake_embed(a) @ fake_embed(b)):.3f}\")","run":"uv run --with numpy==2.5.5 python day78_embedding.py","output":"猫-狗: cos=0.984 dot=0.840 L2=0.173\n退款-退钱: cos=0.990 dot=1.085 L2=0.150\n猫-退款: cos=-0.151 dot=-0.150 L2=1.517\n放大后 cos=0.984 dot=8.400\n归一化后 dot=0.990 L2²=0.021 2-2cos=0.021\n查『退钱』top3: [('退钱', 1.0), ('退款', 0.99), ('到账时间', 0.564)]\n字面哈希 怎么申请退款 vs 如何申请退款: 0.676\n字面哈希 怎么申请退款 vs 钱能退回来吗: 0.169"},
    quiz: [
      {"code":"big = V[\"狗\"] * 10\nprint(f\"{cosine(V['猫'], big):.3f}\")   # 放大前猫-狗 cos=0.984","opts":["0.098","0.984","9.840"],"ans":1,"explain":"余弦只看方向，把向量放大 10 倍方向不变，余弦不变；变的是点积（0.84 → 8.4）。"},
      {"code":"两个已经归一化的向量，余弦相似度是 0.990，它们欧氏距离的平方是多少？","opts":["0.010","0.020","0.990"],"ans":1,"explain":"归一化后 L2² = 2 - 2cos = 2 - 1.98 = 0.02，今天代码输出 0.021（cos 实际是 0.9897）。"},
      {"code":"知识库用模型 A 向量化入库，后来查询改用效果更好的模型 B，会怎样？","opts":["效果变好","检索结果基本是乱的，必须用模型 B 重新向量化全部文档","只有新文档受影响"],"ans":1,"explain":"不同模型的向量空间不同，坐标没法比较；换模型要全量重算，表里要记录 embedding_model。"},
      {"code":"pgvector 里 ORDER BY embedding <=> $1 的 <=> 返回的是？","opts":["余弦相似度，越大越像","余弦距离（1 - 余弦），越小越像","点积"],"ans":1,"explain":"<=> 是余弦距离，所以 ORDER BY 升序取前 k 个就是最相似的。"},
    ],
    recall: [
      ["余弦相似度、点积、欧氏距离有什么区别和联系？","余弦只看方向；点积和 L2 受长度影响。归一化后点积 = 余弦、L2² = 2 - 2cos，三者排序一致，用点积最快。"],
      ["Embedding 的工程注意点？","入库和查询用同一模型版本，换模型全量重算；注意最大输入长度要先切片；有的模型查询要加指令前缀；阈值在自己数据上评测。"],
      ["为什么有了 Embedding 还需要关键词检索？","Embedding 擅长语义相近，但对错误码、型号、专有名词这类要字面精确匹配的内容不敏感。"],
    ],
    task: `运行今天的代码，然后：① 给 <code>WORDS</code> 再加 3 个词（比如"仓鼠""转账""明天"），按你理解的含义手写 4 维向量；② 对每个词打印和它最像的 2 个词（不包括自己），看结果是否符合直觉；③ 把 <code>fake_embed</code> 的维度从 32 改成 8 和 256，分别打印"字面哈希"两组的相似度，用一句话解释维度变化带来的影响（提示：哈希碰撞）。交付：代码 + 输出 + 解释。`,
    ai: "我今天学了 Embedding 和三种相似度，下面是我的代码和输出（粘贴）。请你扮演面试官：先让我解释为什么归一化之后点积等于余弦，再问我\"知识库换 Embedding 模型要做哪些事\"。根据我的回答追问一层，一次只问一个问题，指出我说法里不准确的地方，不要直接给标准答案。",
  },

  79: {
    goal: "能讲清 pgvector 怎么存向量，HNSW 和 IVFFlat 两种索引的原理、参数和取舍，会写建表、建索引和检索 SQL",
    why: "向量一多暴力扫描就扛不住，近似索引是向量检索的核心；M12 要在 pgvector 上建 HNSW，面试必问\"HNSW 和 IVFFlat 怎么选、参数怎么调\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>pgvector</td><td>PostgreSQL 的向量扩展，加了 vector 类型、距离运算符和向量索引，向量和业务数据放在一个库里</td></tr>
<tr><td>ANN 近似最近邻</td><td>不保证找到最准的前 k 个，但快几十上百倍；用召回率衡量"找对了多少"</td></tr>
<tr><td>recall@k</td><td>近似结果的前 k 个里，有多少个在真实的前 k 个里</td></tr>
<tr><td>IVFFlat</td><td>先把向量聚类成 lists 个桶，查询时只扫离问题最近的 probes 个桶</td></tr>
<tr><td>HNSW</td><td>把向量连成多层"近邻图"，查询时从入口沿着边往更近的点走</td></tr>
<tr><td>ef_search</td><td>HNSW 查询时候选队列的大小，越大越准越慢</td></tr>
</table>
<p><b>结论</b>：数据量小（几万条）直接暴力扫描；再大就建索引。<b>默认选 HNSW</b>：召回高、查询快、可以边写边建，代价是建索引慢、占内存多。IVFFlat 建得快、省内存，但要先有数据才能建，数据分布变了要重建。</p>
<p><b>1. pgvector 基本用法</b>（以 pgvector 0.8 为准）</p>
<pre>CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE chunks (
  id BIGSERIAL PRIMARY KEY, tenant_id TEXT NOT NULL, doc_id BIGINT, content TEXT,
  embedding vector(1024), embedding_model TEXT);
-- HNSW 索引：余弦距离用 vector_cosine_ops（点积 vector_ip_ops，欧氏 vector_l2_ops）
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
SET hnsw.ef_search = 100;          -- 默认 40，按会话 / 事务调整
SELECT id, content, embedding &lt;=&gt; $1 AS distance
FROM chunks WHERE tenant_id = $2
ORDER BY embedding &lt;=&gt; $1 LIMIT 5;   -- ORDER BY 距离 + LIMIT 才会走向量索引

-- IVFFlat：要先有数据再建；lists 约为 行数/1000（100 万行以内）
CREATE INDEX ON chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
SET ivfflat.probes = 10;           -- 常用 sqrt(lists) 起步</pre>
<p>Python 端用 <code>pgvector</code> 包注册类型（<code>from pgvector.psycopg import register_vector</code>，SQLAlchemy 有 <code>pgvector.sqlalchemy.Vector</code> 列类型）。索引的距离类型必须和查询运算符一致，用 <code>vector_cosine_ops</code> 建的索引，查询却写 <code>&lt;-&gt;</code>，就不会走索引。</p>
<p><b>2. IVFFlat 原理</b>（今天代码的前半段）</p>
<ul>
<li>建索引：用 k-means 把所有向量分到 lists 个桶里，每个桶有一个中心点。</li>
<li>查询：先算问题和所有中心点的距离，挑最近的 probes 个桶，只在这些桶里暴力比较。</li>
<li>今天的结果：30 个桶、probes=1 只扫了 105 个向量（3.5%），召回 0.84；probes=3 扫 301 个，召回 1.00。答案落在桶的边界附近时，只扫一个桶就会漏，这就是 probes 要大于 1 的原因。</li>
<li>弱点：中心点是建索引时算的，之后插入大量分布不同的数据，桶会越来越不均匀，需要 <code>REINDEX</code>。</li>
</ul>
<p><b>3. HNSW 原理</b>（今天代码的后半段，简化成了单层图）</p>
<ul>
<li>建索引：每插入一个点，就连到已有点里离它最近的 M 个，边是双向的。早插入的点会连到很远的点，自然形成"高速路"。</li>
<li>真实 HNSW 有多层：上层点少、边跨度大，像高速公路；最底层包含所有点，像小区道路。查询从顶层入口开始贪心走到最近点，再下一层继续，最后在底层用大小为 ef_search 的候选队列细搜。</li>
<li>今天的结果：ef_search=10 时平均只算了 173 次距离（全量是 3000 次），召回 0.94；ef_search=100 算 269 次，召回 1.00。<b>ef_search 是查询时的旋钮</b>，不用重建索引就能用速度换精度。</li>
<li>参数：<code>m</code>（每个点连几条边，默认 16）越大召回越高、越占内存；<code>ef_construction</code>（建索引时的候选队列，默认 64）越大图质量越好、建得越慢。</li>
</ul>
<p><b>4. 怎么选</b></p>
<table>
<tr><th></th><th>暴力扫描</th><th>IVFFlat</th><th>HNSW</th></tr>
<tr><td>召回</td><td>100%</td><td>看 probes</td><td>通常更高，看 ef_search</td></tr>
<tr><td>查询速度</td><td>随数据线性变慢</td><td>快</td><td>最快</td></tr>
<tr><td>建索引</td><td>不用建</td><td>快，但要先有数据</td><td>慢，内存占用大</td></tr>
<tr><td>持续写入</td><td>没问题</td><td>分布变了要重建</td><td>可以边写边建</td></tr>
<tr><td>适合</td><td>几万条以内、按租户过滤后很少</td><td>数据量大、更新少、内存紧</td><td>大多数在线检索场景</td></tr>
</table>
<p><b>5. 过滤的坑（多租户必遇）</b>：HNSW 先按向量找 ef_search 个候选，再用 <code>WHERE tenant_id</code> 过滤。如果这个租户的数据只占 1%，过滤完可能一条都不剩。解决办法：pgvector 0.8 的迭代扫描 <code>SET hnsw.iterative_scan = relaxed_order</code>（不够就继续往下找）；大租户单独建分区或部分索引；小租户数据量少，直接按 tenant_id 走 B-tree 再暴力算。</p>
<p><b>在 YokeAgent 里</b>：知识库表 <code>chunks</code> 建 HNSW 索引，查询带 <code>tenant_id</code> 和 <code>kb_id</code> 过滤，打开迭代扫描；M12 里要同时对比暴力扫描和索引的召回率，证明索引参数是调过的。</p>
<p><b>面试这样答：</b>pgvector 让向量和业务数据放在同一个 PostgreSQL 里，可以和租户、权限条件一起查。近似索引有两种：IVFFlat 用 k-means 分桶，查询只扫最近的 probes 个桶，建得快、省内存，但要先有数据，分布变了要重建；HNSW 是多层近邻图，查询从上层贪心往下走，底层用 ef_search 大小的候选队列细搜，召回和速度都更好，代价是建索引慢、占内存。我默认用 HNSW，m=16、ef_construction=64，按评测把 ef_search 从 40 调到 100 左右。多租户过滤时要注意先找候选再过滤导致结果变少，用 0.8 的迭代扫描或者按租户分区解决。</p>`,
    code: {"file":"day79_ann.py","verified":true,"deps":["numpy==2.5.5"],"src":"# 向量索引原理：暴力扫描 vs IVFFlat（先聚类再只搜几个桶）vs HNSW 简化版（在近邻图上贪心走）\nimport numpy as np\n\nrng = np.random.default_rng(0)  # 固定种子，数据可复现\ncenters = rng.normal(size=(20, 16))\nX = centers[rng.integers(0, 20, 3000)] + rng.normal(scale=0.6, size=(3000, 16))  # 3000 个 16 维向量，成簇分布\nX /= np.linalg.norm(X, axis=1, keepdims=True)\nQ = X[rng.choice(3000, 50, replace=False)] + rng.normal(scale=0.05, size=(50, 16))\nQ /= np.linalg.norm(Q, axis=1, keepdims=True)\nK = 10\ntruth = [set(np.argsort(-(X @ q))[:K]) for q in Q]  # 暴力扫描 = 标准答案（pgvector 不建索引时就是这样）\n\n\ndef recall(found: list[set]) -> float:\n    return float(np.mean([len(f & t) / K for f, t in zip(found, truth)]))\n\n\n# ---- IVFFlat：k-means 分 lists 个桶，查询时只扫最近的 probes 个桶 ----\nlists = 30\ncent = X[rng.choice(3000, lists, replace=False)].copy()\nfor _ in range(10):  # 简化版 k-means，跑 10 轮\n    assign = np.argmax(X @ cent.T, axis=1)\n    for c in range(lists):\n        if np.any(assign == c):\n            v = X[assign == c].mean(axis=0)\n            cent[c] = v / np.linalg.norm(v)\nbuckets = [np.where(assign == c)[0] for c in range(lists)]\nfor probes in [1, 3, 8]:\n    found, scanned = [], 0\n    for q in Q:\n        ids = np.concatenate([buckets[c] for c in np.argsort(-(cent @ q))[:probes]])\n        scanned += len(ids)\n        found.append(set(ids[np.argsort(-(X[ids] @ q))[:K]]))\n    print(f\"IVFFlat probes={probes}: recall@10={recall(found):.2f} 平均扫描 {scanned // len(Q)} / 3000 个向量\")\n\n# ---- HNSW 简化版（单层 NSW）：按顺序插入，每个新点连向\"已插入点\"里最近的 M 个（双向边）----\n# 早插入的点会连到很远的点，天然形成\"高速路\"；真实 HNSW 再加多层 + 启发式选边 + 度数上限\nM = 8\ngraph: list[list[int]] = [[] for _ in range(3000)]\nfor i in range(1, 3000):\n    for j in np.argsort(-(X[:i] @ X[i]))[:M]:\n        graph[i].append(int(j))\n        graph[int(j)].append(i)\n\n\ndef search(q: np.ndarray, ef: int, entry: int = 0) -> tuple[set, int]:\n    seen = {entry}\n    cand = {entry: float(X[entry] @ q)}  # 待扩展的点\n    best = dict(cand)                     # 目前最好的 ef 个点\n    while cand:\n        cur = max(cand, key=cand.get)\n        score = cand.pop(cur)\n        if len(best) >= ef and score < min(best.values()):\n            break  # 候选里最好的都不如结果里最差的，停止\n        for nb in graph[cur]:\n            if nb in seen:\n                continue\n            seen.add(nb)\n            s = float(X[nb] @ q)\n            if len(best) < ef or s > min(best.values()):\n                cand[nb] = best[nb] = s\n                if len(best) > ef:\n                    best.pop(min(best, key=best.get))\n    return set(sorted(best, key=best.get, reverse=True)[:K]), len(seen)\n\n\nfor ef in [10, 40, 100]:\n    res = [search(q, ef) for q in Q]\n    print(f\"HNSW ef_search={ef}: recall@10={recall([r[0] for r in res]):.2f} \"\n          f\"平均计算 {sum(r[1] for r in res) // len(Q)} 次距离\")","run":"uv run --with numpy==2.5.5 python day79_ann.py","output":"IVFFlat probes=1: recall@10=0.84 平均扫描 105 / 3000 个向量\nIVFFlat probes=3: recall@10=1.00 平均扫描 301 / 3000 个向量\nIVFFlat probes=8: recall@10=1.00 平均扫描 793 / 3000 个向量\nHNSW ef_search=10: recall@10=0.94 平均计算 173 次距离\nHNSW ef_search=40: recall@10=0.96 平均计算 230 次距离\nHNSW ef_search=100: recall@10=1.00 平均计算 269 次距离"},
    quiz: [
      {"code":"# 今天代码：IVFFlat 30 个桶\n# probes=1: recall 0.84，扫描 105 个；probes=3 时？","opts":["recall 0.84，扫描 105 个","recall 1.00，平均扫描 301 个","recall 0.50，扫描 3000 个"],"ans":1,"explain":"多扫两个桶，边界附近的近邻也被找回来了，代价是扫描量变成约 3 倍。"},
      {"code":"线上发现 HNSW 召回不够，想在不重建索引的情况下提升，调哪个参数？","opts":["m","ef_construction","hnsw.ef_search"],"ans":2,"explain":"m 和 ef_construction 是建索引时的参数，改了要重建；ef_search 是查询时参数，SET 一下就生效。"},
      {"code":"CREATE INDEX ... USING hnsw (embedding vector_cosine_ops);\nSELECT ... ORDER BY embedding <-> $1 LIMIT 5;\n这条查询会走 HNSW 索引吗？","opts":["会","不会，索引是余弦距离，查询用的是欧氏距离运算符","会，但结果是错的"],"ans":1,"explain":"索引的 ops 要和运算符对应：vector_cosine_ops 对应 <=>，vector_l2_ops 对应 <->。"},
      {"code":"IVFFlat 和 HNSW 相比，下面哪个说法正确？","opts":["IVFFlat 可以在空表上先建好","IVFFlat 建索引更快、更省内存，但数据分布变化后需要重建","HNSW 建索引比 IVFFlat 快"],"ans":1,"explain":"IVFFlat 的中心点依赖已有数据；HNSW 建得慢、占内存，但支持持续写入。"},
    ],
    recall: [
      ["HNSW 和 IVFFlat 的原理和取舍？","IVFFlat：k-means 分桶，查询只扫最近的 probes 个桶，建得快省内存，但要先有数据、分布变了要重建；HNSW：多层近邻图贪心搜索，召回和速度更好，建得慢占内存，可边写边建。"],
      ["HNSW 的三个参数分别影响什么？","m 每个点的边数，影响召回和内存；ef_construction 建索引时的候选数，影响图质量和建索引时间；ef_search 查询时的候选数，查询时调节速度和召回。"],
      ["向量检索加租户过滤有什么坑？","HNSW 先找 ef_search 个候选再过滤，小租户可能过滤后结果不够；用 pgvector 0.8 的 iterative_scan、按租户分区或部分索引，小租户直接暴力扫描。"],
    ],
    task: `在今天代码上做两组实验并画成表：① IVFFlat 固定 probes=2，把 lists 改成 10 / 30 / 100，记录召回和平均扫描数；② HNSW 把 M 改成 4 / 8 / 16（ef_search 固定 40），记录召回和平均计算次数。最后写两句话：如果你的知识库有 50 万条、每天新增 1 万条，你选哪种索引、参数从多少开始调。交付：代码 + 两张表 + 结论。`,
    ai: "我用 numpy 模拟了 IVFFlat 和简化版 HNSW，下面是我的实验表（粘贴）。请你扮演数据库方向的面试官：先让我解释为什么 probes 和 ef_search 能用速度换召回；再给我一个场景\"一个 SaaS 有 500 个租户共用一张 chunks 表，某小租户总是搜不到东西\"，让我排查原因。一次只问一个问题，等我回答后追问，不要直接给答案。",
  },

  80: {
    goal: "能写出 BM25 的公式并解释 idf、词频饱和、长度惩罚，知道中文全文检索要先分词，以及 PostgreSQL 全文检索和 BM25 的区别",
    why: "向量检索对错误码、型号、人名这类要\"字面精确\"的查询很弱，BM25 是补上这块的标准方案；M12 的混合检索需要它，面试也常让你手推 BM25",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>BM25</td><td>经典的关键词相关度打分公式，Elasticsearch / Lucene 的默认算法</td></tr>
<tr><td>TF 词频</td><td>词在这篇文档里出现了几次，越多越相关，但有上限</td></tr>
<tr><td>IDF 逆文档频率</td><td>这个词在多少篇文档里出现过；越少见越值钱，"的""是"几乎不值钱</td></tr>
<tr><td>k1 / b</td><td>k1 控制词频多快饱和（常用 1.2～2.0），b 控制长文档惩罚力度（常用 0.75）</td></tr>
<tr><td>分词 Tokenize</td><td>把句子切成词；英文按空格，中文要用分词器（jieba、zhparser）或按字切 n-gram</td></tr>
<tr><td>倒排索引</td><td>"词 → 包含它的文档列表"的索引，全文检索靠它快速找到候选</td></tr>
</table>
<p><b>结论</b>：BM25 = Σ（每个查询词的 IDF × 饱和后的词频，再按文档长度修正）。它只认"字"不认"意思"，所以对错误码、产品型号、人名特别准，对同义词和换说法完全无能为力，正好和向量检索互补。</p>
<p><b>1. 公式拆开看</b></p>
<pre>score(D, Q) = Σ IDF(t) × tf × (k1 + 1) / (tf + k1 × (1 - b + b × |D| / avgdl))
              t∈Q
IDF(t) = ln(1 + (N - n + 0.5) / (n + 0.5))     N 总文档数，n 含有 t 的文档数（Lucene 的写法）</pre>
<ul>
<li><b>IDF</b>：今天的例子里 "err-4031" 只出现在 1 篇文档里，IDF 高，一个词就把文档 0 顶到第一。</li>
<li><b>词频饱和</b>：tf 从 1 到 2 分数涨得多，从 10 到 20 几乎不涨。不像早期 TF-IDF 那样，把一个词重复 100 遍就能刷到第一。</li>
<li><b>长度惩罚</b>：|D| / avgdl 越大（文档比平均长），分数被压得越多，因为长文档天然更容易包含任何词。b=0 不惩罚，b=1 完全按长度归一化。</li>
</ul>
<p><b>2. 实现细节会影响分数</b>：今天的代码里，手写版和 <code>rank-bm25</code>（以 0.2.2 为准）给出的分数不一样（3.22 和 1.82），排序却一致。原因是 rank-bm25 的 BM25Okapi 用 <code>ln((N-n+0.5)/(n+0.5))</code>，出现在一半以上文档里的词 IDF 会变负，库会把它抬到 <code>epsilon × 平均 IDF</code>；Lucene 加了 1，永远不为负。所以 <b>BM25 分数只能在同一个索引内部比较</b>，不能和向量分数、也不能跨实现直接比较，这就是明天要用 RRF 的原因。</p>
<p><b>3. 中文要先分词</b></p>
<ul>
<li>英文按空格切就差不多了；中文没有空格，"退款多久到账"要切成"退款 / 多久 / 到账"。</li>
<li>做法一：分词器（jieba、PostgreSQL 的 zhparser / pg_jieba 扩展），切得准，但专有名词要加自定义词典。</li>
<li>做法二：按字切 n-gram（今天代码用的二元组，或 pg_trgm / SQLite FTS5 的 trigram），不需要词典，召回高，但索引更大、会有误匹配。</li>
<li>错误码、版本号（ERR-4031、v2.1）要整体保留，别被切碎，今天代码的正则就是先把英文数字串整体拿出来。</li>
</ul>
<p><b>4. PostgreSQL 全文检索不是 BM25</b></p>
<pre>ALTER TABLE chunks ADD COLUMN tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED;   -- 中文换成 zhparser 的配置
CREATE INDEX ON chunks USING gin (tsv);
SELECT id, ts_rank_cd(tsv, q) AS score
FROM chunks, websearch_to_tsquery('simple', 'ERR-4031 处理') q
WHERE tsv @@ q AND tenant_id = $1 ORDER BY score DESC LIMIT 20;</pre>
<p>PG 自带的 <code>ts_rank</code> / <code>ts_rank_cd</code> 主要看词频和词距，<b>没有 IDF</b>，排序质量不如 BM25，但"能不能匹配上"这一步（GIN 倒排索引）很快。需要真正的 BM25 可以用 ParadeDB 的 pg_search 扩展，或者单独上 Elasticsearch / OpenSearch。YokeAgent 初期知识库不大，用 PG 全文检索召回候选、靠后面的 RRF 和 Rerank 排序就够了。</p>
<p><b>5. BM25 的盲区</b>：今天代码最后一行，"怎么把钱要回来"和所有文档的分数都是 0，因为没有一个词重合。用户换个说法就搜不到，这是关键词检索的天花板，要靠向量检索补。前端类比：BM25 像 <code>includes</code> 加权打分，Embedding 像"懂你意思的搜索"。</p>
<p><b>在 YokeAgent 里</b>：知识库切片同时写 tsvector 列，查询时关键词召回 top 20、向量召回 top 20，第 81 天用 RRF 融合；错误码、工单号、函数名这类查询主要靠这一路。</p>
<p><b>面试这样答：</b>BM25 对每个查询词算 IDF 乘以饱和后的词频，再按文档长度修正：IDF 让稀有词更值钱，k1 让词频增长到一定程度后饱和，防止堆关键词刷分，b 惩罚比平均长度长的文档。它只做字面匹配，所以对错误码、型号、人名很准，对同义词无能为力，正好和向量检索互补。中文要先分词，可以用 jieba / zhparser 或 n-gram。PostgreSQL 自带的 ts_rank 没有 IDF，不是 BM25，要 BM25 可以用 pg_search 或 Elasticsearch。不同实现的 BM25 分数不能直接比较，所以混合检索用 RRF 按名次融合。</p>`,
    code: {"file":"day80_bm25.py","verified":true,"deps":["rank-bm25==0.2.2"],"src":"# BM25 关键词检索：手写公式 + 用 rank-bm25 验证；中文先切词（这里用字符二元组）\nimport math\nimport re\nfrom rank_bm25 import BM25Okapi\n\nDOCS = [\n    \"错误码 ERR-4031 表示 API Key 已过期，请在控制台重新生成\",\n    \"退款申请提交后，一般 1～3 个工作日到账，原路退回\",\n    \"API Key 是调用接口的凭证，不要写进前端代码\",\n    \"订单超过 7 天未支付会自动关闭，关闭后无法退款\",\n    \"如何重置密码：在登录页点击忘记密码，按提示操作\",\n]\n\n\ndef tokenize(text: str) -> list[str]:\n    # 英文 / 数字 / 错误码按整词保留，中文按字符二元组切（真实项目用 jieba 或 PG 的 zhparser）\n    tokens = [w.lower() for w in re.findall(r\"[A-Za-z0-9][A-Za-z0-9\\-]*\", text)]\n    for seg in re.findall(r\"[\\u4e00-\\u9fff]+\", text):\n        tokens += [seg[i:i + 2] for i in range(len(seg) - 1)] or [seg]\n    return tokens\n\n\ncorpus = [tokenize(d) for d in DOCS]\nN, avgdl = len(corpus), sum(map(len, corpus)) / len(corpus)\n\n\ndef bm25(query: list[str], doc: list[str], k1: float = 1.5, b: float = 0.75) -> float:\n    score = 0.0\n    for t in set(query):\n        n = sum(t in d for d in corpus)        # 包含这个词的文档数\n        if n == 0:\n            continue\n        idf = math.log((N - n + 0.5) / (n + 0.5) + 1)  # 越稀有的词越值钱（这是 Lucene 的 +1 版本，不会为负）\n        tf = doc.count(t)                      # 词频：出现越多越相关，但有上限（k1 控制饱和）\n        score += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len(doc) / avgdl))  # b 控制长文档惩罚\n    return score\n\n\nprint(\"分词示例:\", tokenize(\"ERR-4031 怎么处理\"))\nfor q in [\"ERR-4031 怎么处理\", \"退款多久到账\", \"API Key 能放前端吗\"]:\n    qt = tokenize(q)\n    scores = [bm25(qt, d) for d in corpus]\n    best = max(range(N), key=lambda i: scores[i])\n    print(f\"{q} -> 文档{best}  分数 {[round(s, 2) for s in scores]}\")\n\n# rank-bm25 的 BM25Okapi：idf 用 log((N-n+0.5)/(n+0.5))，出现在一半以上文档的词 idf 为负，会被抬到 epsilon * 平均 idf\nlib = BM25Okapi(corpus, k1=1.5, b=0.75)\nqt = tokenize(\"API Key 能放前端吗\")\nprint(\"rank-bm25 分数:\", [round(float(s), 2) for s in lib.get_scores(qt)])\nprint(\"rank-bm25 top1:\", lib.get_top_n(qt, DOCS, n=1)[0])\nprint(\"同义词查不到:\", [round(bm25(tokenize(\"怎么把钱要回来\"), d), 2) for d in corpus])","run":"uv run --with rank-bm25==0.2.2 python day80_bm25.py","output":"分词示例: ['err-4031', '怎么', '么处', '处理']\nERR-4031 怎么处理 -> 文档0  分数 [1.42, 0.0, 0.0, 0.0, 0.0]\n退款多久到账 -> 文档1  分数 [0.0, 2.26, 0.0, 0.85, 0.0]\nAPI Key 能放前端吗 -> 文档2  分数 [1.8, 0.0, 3.22, 0.0, 0.0]\nrank-bm25 分数: [0.69, 0.0, 1.82, 0.0, 0.0]\nrank-bm25 top1: API Key 是调用接口的凭证，不要写进前端代码\n同义词查不到: [0.0, 0.0, 0.0, 0.0, 0.0]"},
    quiz: [
      {"code":"print(tokenize(\"ERR-4031 怎么处理\"))","opts":["['ERR-4031', '怎么处理']","['err-4031', '怎么', '么处', '处理']","['err', '4031', '怎么', '处理']"],"ans":1,"explain":"英文数字串整体保留并转小写，中文按字符二元组切。"},
      {"code":"# 查询 \"怎么把钱要回来\"，文档里有\"退款申请提交后，一般 1～3 个工作日到账\"\nprint([round(bm25(tokenize(\"怎么把钱要回来\"), d), 2) for d in corpus])","opts":["[0.0, 1.36, 0.0, 0.0, 0.0]","[0.0, 0.0, 0.0, 0.0, 0.0]","报错"],"ans":1,"explain":"没有一个二元组和任何文档重合，BM25 全是 0。换说法就搜不到，这是关键词检索的盲区。"},
      {"code":"BM25 公式里参数 b 设为 0 会怎样？","opts":["不考虑文档长度，长短文档一视同仁","词频不再饱和","IDF 失效"],"ans":0,"explain":"b 控制长度惩罚，b=0 时 |D|/avgdl 那一项不起作用。"},
      {"code":"PostgreSQL 的 ts_rank 和 BM25 最大的区别？","opts":["ts_rank 更准","ts_rank 没有 IDF，不区分稀有词和常见词","ts_rank 不支持中文"],"ans":1,"explain":"ts_rank 主要看词频和位置；BM25 的核心之一是 IDF。中文支持取决于分词配置。"},
    ],
    recall: [
      ["BM25 由哪几部分组成？","IDF（稀有词更值钱）× 饱和词频（k1 控制）× 长度修正（b 控制，长文档惩罚）；对所有查询词求和。"],
      ["为什么向量检索之外还需要 BM25？","向量对错误码、型号、人名这类字面精确匹配不敏感；BM25 只认字，这类查询很准，两者互补。"],
      ["中文全文检索怎么做？","先分词：jieba / zhparser / pg_jieba，或按字切 n-gram（pg_trgm、FTS5 trigram）；错误码、版本号要整体保留。"],
    ],
    task: `在今天代码上：① 把手写 <code>bm25</code> 的 IDF 改成和 rank-bm25 一样的写法（不加 1，负数抬到 0.25 × 平均 IDF），确认分数和库输出一致（保留两位小数）；② 往 DOCS 里加一篇把"API Key"重复 10 遍的长文档，观察它的排名，用一句话解释 k1 和 b 在这里起了什么作用；③ 把 k1 改成 0.5 和 3.0 各跑一次，对比"API Key 能放前端吗"的分数。交付：代码 + 输出 + 解释。`,
    ai: "我今天手写了 BM25，并和 rank-bm25 对比了分数（粘贴代码和输出）。请你扮演搜索方向的面试官：先让我在白板上写出 BM25 公式并解释每个参数，再问我\"为什么手写版和库的分数不同但排序一致\"\"中文检索要注意什么\"。一次一个问题，我答错时给提示让我再想，不要直接说答案。",
  },

  81: {
    goal: "能用 RRF 把向量检索和关键词检索的结果融合起来，说清为什么不能直接把两种分数相加",
    why: "混合检索是生产级 RAG 的标配，也是 M12 的验收项；面试官常问\"两路分数量纲不同怎么融合\"，RRF 是最稳的标准答案",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>混合检索 Hybrid Search</td><td>同一个问题同时走向量和关键词两路召回，再合并成一个排序</td></tr>
<tr><td>多路召回</td><td>不止两路也行：向量、BM25、标题匹配、FAQ 库，各取 top N 再融合</td></tr>
<tr><td>RRF</td><td>Reciprocal Rank Fusion 倒数排名融合：每一路排第 r 名，贡献 1/(k+r) 分，只看名次</td></tr>
<tr><td>k 常数</td><td>RRF 里的平滑参数，论文里用 60；越大，名次之间的差距越小</td></tr>
<tr><td>min-max 归一化</td><td>把分数线性缩放到 0～1：(x - 最小) / (最大 - 最小)</td></tr>
<tr><td>量纲</td><td>分数的单位和范围；余弦在 -1～1，BM25 没有上限，两者不能直接比</td></tr>
</table>
<p><b>结论</b>：两路检索的分数不在一个尺度上，直接加权会被数值大的一路完全主导。RRF 只看名次：两路都靠前的文档得分最高，不用调权重，不用归一化，是混合检索的默认选择。</p>
<p><b>1. 为什么不能直接相加</b>（今天代码的三种做法）</p>
<table>
<tr><th>做法</th><th>结果</th><th>问题</th></tr>
<tr><td>原始分数 0.5 / 0.5 加权</td><td>d1 6.585、d7 3.365、d3 3.05、d8 1.1</td><td>BM25 分数是十几，余弦不到 1，向量那一路几乎没有发言权；只出现在 BM25 第 4 名的 d8 都排进了前 4</td></tr>
<tr><td>min-max 归一化后加权</td><td>d7 0.71、d1 0.5</td><td>能用，但每次查询的最大最小值都不同；d1 在向量里是最后一名，被归一化成 0，等于向量那一路的信息全丢了</td></tr>
<tr><td>RRF k=60</td><td>d7 0.0323、d1 0.0318</td><td>两路都出现的文档自然靠前，不用调参</td></tr>
</table>
<p><b>2. RRF 公式</b></p>
<pre>RRF(d) = Σ  1 / (k + rank_i(d))       rank 从 1 开始，没出现在某一路就不加
         i
d7：向量第 1、BM25 第 3 → 1/61 + 1/63 = 0.0323
d1：向量第 5、BM25 第 1 → 1/65 + 1/61 = 0.0318</pre>
<ul>
<li><b>k 的作用</b>：k=60 时第 1 名（1/61）和第 5 名（1/65）只差一点，所以"两路都出现"比"某一路第 1"更重要。k=1 时第 1 名得 0.5、第 2 名 0.33，名次差距被放大，更像"谁第 1 听谁的"。一般用 60，不用调。</li>
<li><b>并列</b>：今天代码里 d2（向量第 2）和 d3（BM25 第 2）都是 1/62，按 id 排序保证结果稳定。</li>
<li><b>加权 RRF</b>：如果评测发现某一路更可靠，可以给每路乘一个权重 wᵢ / (k + r)，但先用不加权的版本建立基线。</li>
</ul>
<p><b>3. 在 PostgreSQL 里一条 SQL 做混合检索</b></p>
<pre>WITH vec AS (
  SELECT id, row_number() OVER (ORDER BY embedding &lt;=&gt; $1) AS r
  FROM chunks WHERE tenant_id = $3 ORDER BY embedding &lt;=&gt; $1 LIMIT 20
), kw AS (
  SELECT id, row_number() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM chunks, websearch_to_tsquery('simple', $2) q
  WHERE tsv @@ q AND tenant_id = $3 ORDER BY ts_rank_cd(tsv, q) DESC LIMIT 20
)
SELECT id, COALESCE(1.0 / (60 + vec.r), 0) + COALESCE(1.0 / (60 + kw.r), 0) AS rrf
FROM vec FULL OUTER JOIN kw USING (id)
ORDER BY rrf DESC LIMIT 5;</pre>
<p>第 6 周学的窗口函数 <code>row_number()</code> 在这里派上用场。也可以在 Python 里分别查两路再融合，好处是两路可以并发（<code>asyncio.gather</code>），还能接入不在 PG 里的召回源。Elasticsearch / OpenSearch、Milvus、Weaviate 都内置了 RRF。</p>
<p><b>4. 工程要点</b></p>
<ul>
<li>每一路取多少：通常各取 20～50 条，融合后取前 20 交给 Rerank（明天），再取前 5 交给大模型。</li>
<li>两路的过滤条件必须一致（租户、知识库、权限），否则一路过滤了一路没过滤，会把别人的文档融合进来。</li>
<li>记录每个结果来自哪一路、各自的名次，评测时才能分析是哪一路漏了。</li>
<li>RRF 的分数只能用来排序，不能当"相关度"做阈值判断。阈值要用 Rerank 的分数。</li>
</ul>
<p><b>在 YokeAgent 里</b>：知识库检索服务对外只有一个 <code>search(query, tenant, kb)</code>，内部并发跑向量和关键词两路，RRF 融合，返回结果里带 <code>sources: ["vector#1", "bm25#3"]</code> 方便调试。</p>
<p><b>面试这样答：</b>向量检索的余弦分数挤在零点几，BM25 分数没有上限，直接加权会被 BM25 主导；min-max 归一化依赖每次查询的最大最小值，很不稳定。所以我用 RRF：每一路排第 r 名贡献 1/(60+r)，只看名次不看分数，两路都靠前的文档自然排前面，不需要调权重。实现上两路各取 20 条，可以在 PostgreSQL 里用两个 CTE 加 row_number 和 FULL OUTER JOIN 一条 SQL 完成，也可以 Python 里并发查再融合。注意两路的租户过滤要一致，RRF 分数只用来排序，阈值判断交给后面的 Rerank。</p>`,
    code: {"file":"day81_rrf.py","verified":true,"src":"# 混合检索：向量 + BM25 两路召回，用 RRF 按\"名次\"融合，避开分数量纲不同的问题\n\n# 查询：\"ERR-4031 报错怎么解决\"。两路各返回 top 5（文档 id, 分数），分数来自各自的算法\nvector_hits = [(\"d7\", 0.83), (\"d2\", 0.81), (\"d9\", 0.80), (\"d4\", 0.78), (\"d1\", 0.77)]  # 余弦，挤在 0.7～0.9\nbm25_hits = [(\"d1\", 12.4), (\"d3\", 6.1), (\"d7\", 5.9), (\"d8\", 2.2), (\"d5\", 1.0)]       # BM25，没有上限\n\nTITLES = {\"d1\": \"ERR-4031：API Key 过期的处理办法\", \"d7\": \"常见报错排查指南\", \"d2\": \"接口报错怎么联系客服\",\n          \"d3\": \"ERR-4031 与 ERR-4032 的区别\", \"d9\": \"报错日志在哪里看\"}\n\n\ndef rrf(*rankings: list[tuple[str, float]], k: int = 60) -> list[tuple[str, float]]:\n    # RRF：每一路里排第 r 名（从 1 开始）贡献 1 / (k + r)，只看名次不看分数\n    fused: dict[str, float] = {}\n    for hits in rankings:\n        for rank, (doc, _score) in enumerate(hits, start=1):\n            fused[doc] = fused.get(doc, 0.0) + 1 / (k + rank)\n    return sorted(fused.items(), key=lambda x: (-x[1], x[0]))\n\n\ndef weighted_raw(alpha: float = 0.5) -> list[tuple[str, float]]:\n    # 直接按原始分数加权：BM25 的数值大，向量那一路几乎没有发言权\n    s: dict[str, float] = {}\n    for d, v in vector_hits:\n        s[d] = s.get(d, 0) + alpha * v\n    for d, v in bm25_hits:\n        s[d] = s.get(d, 0) + (1 - alpha) * v\n    return sorted(s.items(), key=lambda x: (-x[1], x[0]))\n\n\ndef minmax(hits: list[tuple[str, float]]) -> dict[str, float]:\n    lo, hi = min(v for _, v in hits), max(v for _, v in hits)\n    return {d: (v - lo) / (hi - lo) for d, v in hits}\n\n\ndef weighted_norm(alpha: float = 0.5) -> list[tuple[str, float]]:\n    # 归一化后再加权：能用，但每次查询的 min / max 都不同，一个离群高分会把别人全压扁\n    s: dict[str, float] = {}\n    for hits, w in [(vector_hits, alpha), (bm25_hits, 1 - alpha)]:\n        for d, v in minmax(hits).items():\n            s[d] = s.get(d, 0) + w * v\n    return sorted(s.items(), key=lambda x: (-x[1], x[0]))\n\n\nfmt = lambda res: [(d, round(v, 4)) for d, v in res[:4]]\nprint(\"原始分数加权:\", fmt(weighted_raw()))\nprint(\"min-max 后加权:\", fmt(weighted_norm()))\nprint(\"RRF k=60:\", fmt(rrf(vector_hits, bm25_hits)))\ntop = rrf(vector_hits, bm25_hits)[:3]\nfor d, _ in top:\n    print(\" \", d, TITLES.get(d, \"-\"))\n# d1 在向量里第 5、BM25 里第 1；d7 两路都靠前（第 1、第 3）\nprint(\"d1 =\", round(1 / 65 + 1 / 61, 4), \"| d7 =\", round(1 / 61 + 1 / 63, 4))\nprint(\"k=1 时:\", fmt(rrf(vector_hits, bm25_hits, k=1)))","run":"python day81_rrf.py","output":"原始分数加权: [('d1', 6.585), ('d7', 3.365), ('d3', 3.05), ('d8', 1.1)]\nmin-max 后加权: [('d7', 0.7149), ('d1', 0.5), ('d2', 0.3333), ('d9', 0.25)]\nRRF k=60: [('d7', 0.0323), ('d1', 0.0318), ('d2', 0.0161), ('d3', 0.0161)]\n  d7 常见报错排查指南\n  d1 ERR-4031：API Key 过期的处理办法\n  d2 接口报错怎么联系客服\nd1 = 0.0318 | d7 = 0.0323\nk=1 时: [('d7', 0.75), ('d1', 0.6667), ('d2', 0.3333), ('d3', 0.3333)]"},
    quiz: [
      {"code":"# d7：向量第 1、BM25 第 3；d1：向量第 5、BM25 第 1；k=60\nprint(fmt(rrf(vector_hits, bm25_hits))[:2])","opts":["[('d1', 0.0318), ('d7', 0.0323)]","[('d7', 0.0323), ('d1', 0.0318)]","[('d1', 6.585), ('d7', 3.365)]"],"ans":1,"explain":"d7 = 1/61 + 1/63 = 0.0323，d1 = 1/65 + 1/61 = 0.0318，d7 略高。"},
      {"code":"原始分数直接 0.5 / 0.5 加权时，为什么 d8（只在 BM25 排第 4）能排进前 4？","opts":["d8 和问题最相关","BM25 分数数值大，0.5 × 2.2 = 1.1 已经超过向量那一路能贡献的上限（不到 0.5）","随机的"],"ans":1,"explain":"量纲不同，数值大的一路主导结果；这就是要用 RRF 或归一化的原因。"},
      {"code":"RRF 的 k 从 60 改成 1，会怎样？","opts":["没有变化","名次之间的差距被放大，更接近\"哪一路排第 1 就听谁的\"","所有文档得分相同"],"ans":1,"explain":"k=1 时第 1 名 0.5、第 2 名 0.33，差距很大；k=60 时差距很小，更看重两路是否都出现。"},
      {"code":"混合检索的结果能不能用 RRF 分数 < 0.02 判断\"没找到相关内容\"？","opts":["能","不能，RRF 分数只反映名次，不反映相关度；阈值要用 Rerank 的分数","只有 k=60 时能"],"ans":1,"explain":"不管文档多不相关，总有第 1 名，RRF 分数都差不多。"},
    ],
    recall: [
      ["为什么混合检索不直接把两种分数相加？","量纲不同：余弦挤在 0～1，BM25 没有上限，直接加权被 BM25 主导；min-max 依赖每次查询的极值，不稳定。"],
      ["RRF 怎么算？k 有什么作用？","每一路排第 r 名贡献 1/(k+r)，对所有路求和；k 常用 60，越大名次差距越小，更看重是否多路都出现。"],
      ["混合检索的工程注意点？","两路各取 20～50 条并发查询；过滤条件必须一致；记录结果来源和名次；RRF 分数只排序不做阈值。"],
    ],
    task: `在今天代码上：① 写一个 <code>weighted_rrf(rankings, weights, k=60)</code>，给 BM25 一路权重 2.0，看 d1 和 d7 的顺序是否改变；② 加第三路召回"标题匹配"：<code>[("d3", 1.0), ("d1", 0.9)]</code>，三路一起 RRF，打印 top 4；③ 用一句话说明：什么情况下你会给某一路加权，依据是什么（提示：评测集）。交付：代码 + 输出 + 结论。`,
    ai: "我今天学了混合检索和 RRF，下面是我的代码和三种融合方式的对比输出（粘贴）。请你扮演 RAG 方向的面试官：先让我解释为什么原始分数加权不行；再追问\"RRF 的 k 怎么选\"\"三路召回怎么融合\"\"融合后为什么还要 Rerank\"。一次一个问题，等我回答后再追问，不要直接给答案。",
  },

  82: {
    goal: "能说清 Rerank 为什么比向量召回准、为什么只能用在少量候选上，会用重排分数做\"答不了就说不知道\"的阈值",
    why: "召回决定\"能不能找到\"，Rerank 决定\"前几条准不准\"，直接影响大模型答案质量；RAG 面试里\"怎么提升检索精度\"，Rerank 是必答项",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Rerank 重排</td><td>召回之后，用更准但更慢的模型给候选重新打分排序</td></tr>
<tr><td>双塔 Bi-Encoder</td><td>问题和文档分别变成向量再比相似度；文档向量可以提前算好，所以快</td></tr>
<tr><td>交叉编码器 Cross-Encoder</td><td>把"问题 + 文档"拼在一起送进模型直接打相关分；能看到两边每个词的关系，所以准，但每对都要算一次</td></tr>
<tr><td>P@k 精确率</td><td>前 k 条结果里有几条是真正相关的</td></tr>
<tr><td>两阶段检索</td><td>先粗召回几十条（快），再精排出几条（准）</td></tr>
<tr><td>相关性阈值</td><td>重排最高分都低于它，就认为知识库里没有答案</td></tr>
</table>
<p><b>结论</b>：召回用双塔，快但粗；Rerank 用交叉编码器，准但慢。所以先召回 20～50 条，再 Rerank 出前 3～5 条给大模型。Rerank 分数还能当阈值，最高分太低就回答"没找到"，减少幻觉。</p>
<p><b>1. 为什么交叉编码器更准</b></p>
<table>
<tr><th></th><th>双塔（Embedding）</th><th>交叉编码器（Reranker）</th></tr>
<tr><td>怎么算</td><td>问题、文档各自编码成向量，再算余弦</td><td>"[问题] [SEP] [文档]" 一起过 Transformer，输出一个相关分</td></tr>
<tr><td>看到什么</td><td>文档向量提前算好，看不到问题</td><td>注意力能看到问题和文档每个词之间的关系</td></tr>
<tr><td>速度</td><td>文档向量离线算，查询时一次矩阵乘法</td><td>每个候选都要跑一次模型，100 个候选就 100 次</td></tr>
<tr><td>用在</td><td>从百万条里召回</td><td>对几十条候选精排</td></tr>
</table>
<p>今天代码里，召回阶段的前两名是"常见报错排查指南"和"API Key 是调用接口的凭证"，都和"API Key"或"报错"字面相关，但没有回答"过期了怎么办"，P@2 = 0。假的交叉编码器同时看问题和文档，发现 d1 里"API Key 已过期"连在一起且给出了动作"重新生成"，排到第一，P@2 = 1.0。真实模型学到的是类似但复杂得多的匹配规律。</p>
<p><b>2. 常用的 Reranker</b></p>
<ul>
<li>开源：BGE 系列的 bge-reranker-v2-m3（中英文都行）、Jina Reranker，可以本地部署在 GPU 上。</li>
<li>API：Cohere Rerank、阿里云百炼 / 通义的 rerank 模型、Jina API，按调用计费。</li>
<li>LLM 当 Reranker：让大模型给每个候选打 0～10 分或直接排序，效果好但慢且贵，适合候选很少的场景。</li>
<li>调用格式大同小异：输入 <code>query</code> + <code>documents</code> 列表，返回每个文档的 <code>relevance_score</code>。Rerank 也走 M11 网关记用量。</li>
</ul>
<p><b>3. 用分数做阈值：会说"不知道"</b></p>
<pre>召回 top 20 → Rerank → 最高分 &lt; 阈值？ → 是：直接回答"知识库里没有找到相关内容"
                                    → 否：取分数 ≥ 阈值的前 3～5 条，拼进提示词</pre>
<p>今天代码里"发票怎么开"最高分 0.0，不调大模型直接回答没找到。这比把无关片段塞给模型、让它硬编一个答案好得多（第 58 天说过幻觉的来源之一就是上下文不相关）。M12 / 知识库 RAG 的验收项"检索不到时明确回答不知道"就靠这一步。阈值要在评测集上定：画出"阈值 vs 误拒率 / 误答率"的曲线，按业务选点。</p>
<p><b>4. 时延和成本</b></p>
<ul>
<li>Rerank 的耗时和候选数量、文档长度成正比，候选控制在 20～50 条，每条截断到 512 token 左右。</li>
<li>候选可以分批并发发给 Reranker；本地模型用 GPU 批量推理。</li>
<li>对时延特别敏感的场景（输入联想），可以只在召回分数接近、难以区分时才 Rerank。</li>
</ul>
<p><b>5. 其他排序技巧</b>：<b>MMR</b>（最大边际相关）在相关的同时去掉内容重复的片段，避免前 5 条都是同一段话的不同切片；<b>元数据加权</b>，比如最新版本的文档加分；<b>父子块</b>，用小块召回和重排，返回它所在的大块给模型（第 13 周）。</p>
<p><b>在 YokeAgent 里</b>：检索服务的完整链路是"向量 + 关键词各 20 条 → RRF → Rerank 取前 5 → 阈值过滤"；Agent 调用知识库工具时，没有达到阈值的结果直接返回"未找到"，让 Agent 决定换个关键词再查还是问用户。</p>
<p><b>面试这样答：</b>检索分两阶段：召回用双塔 Embedding 加 BM25，文档向量离线算好，从大量数据里快速找出几十条；精排用交叉编码器，把问题和文档拼在一起过模型，能看到两边词和词之间的关系，所以更准，但每个候选都要算一次，只能用在几十条上。我一般召回 20 到 50 条，Rerank 后取前 5 条。Rerank 的分数还能做阈值，最高分低于阈值就直接回答没找到，减少幻觉，阈值在评测集上按误拒率和误答率选。</p>`,
    code: {"file":"day82_rerank.py","verified":true,"src":"# Rerank：召回 top-N（快但粗）→ 交叉编码器逐对打分（慢但准）→ 取 top-k，低于阈值就承认\"不知道\"\nimport re\n\nQUERY = \"API Key 过期了怎么办\"\nRECALLED = [  # 混合检索 RRF 后的前 6 名（召回阶段的顺序）\n    (\"d7\", \"常见报错排查指南：先看错误码，再看日志\"),\n    (\"d2\", \"API Key 是调用接口的凭证，不要泄露\"),\n    (\"d9\", \"Key 的权限范围可以在控制台修改\"),\n    (\"d1\", \"ERR-4031 表示 API Key 已过期，请在控制台重新生成新的 Key\"),\n    (\"d4\", \"账号过期后数据会保留 30 天\"),\n    (\"d6\", \"API Key 过期前 7 天会发邮件提醒\"),\n]\nRELEVANT = {\"d1\", \"d6\"}  # 人工标注：真正回答了问题的文档\n\n\ndef terms(text: str) -> set[str]:\n    words = {w.lower() for w in re.findall(r\"[A-Za-z0-9\\-]+\", text)}\n    for seg in re.findall(r\"[\\u4e00-\\u9fff]+\", text):\n        words |= {seg[i:i + 2] for i in range(len(seg) - 1)}\n    return words\n\n\ndef fake_cross_encoder(query: str, doc: str) -> float:\n    \"\"\"假的交叉编码器：真实模型（如 bge-reranker）把 query 和 doc 拼在一起过一遍 Transformer 输出 0～1 分。\n    这里用规则模拟它\"同时看两边\"的能力：覆盖率 + 关键短语是否连在一起 + 是否给出了动作\"\"\"\n    q, d = terms(query), terms(doc)\n    coverage = len(q & d) / len(q)\n    if coverage < 0.3:  # 话题都对不上，后面的加分不算\n        return round(coverage * 0.5, 2)\n    phrase = 0.3 if re.search(r\"api key (已)?过期\", doc.lower()) else 0.0\n    action = 0.2 if re.search(r\"重新生成|更换|续期\", doc) else 0.0\n    return round(min(1.0, coverage * 0.5 + phrase + action), 2)\n\n\ndef precision_at(ids: list[str], k: int) -> float:\n    return len(set(ids[:k]) & RELEVANT) / k\n\n\nbefore = [d for d, _ in RECALLED]\nscored = sorted(((fake_cross_encoder(QUERY, t), d) for d, t in RECALLED), key=lambda x: (-x[0], x[1]))\nafter = [d for _, d in scored]\nprint(\"召回顺序:\", before, \"P@2 =\", precision_at(before, 2))\nprint(\"重排打分:\", [(d, s) for s, d in scored])\nprint(\"重排顺序:\", after, \"P@2 =\", precision_at(after, 2))\n\nTHRESHOLD = 0.5  # 最高分都低于阈值：不把无关片段塞给大模型，直接回答\"没找到\"\nfor q in [QUERY, \"发票怎么开\"]:\n    ranked = sorted(((fake_cross_encoder(q, t), d) for d, t in RECALLED), reverse=True)\n    ctx = [d for s, d in ranked[:3] if s >= THRESHOLD]\n    print(f\"{q}: 最高分 {ranked[0][0]} ->\", f\"送给模型 {ctx}\" if ctx else \"回答：知识库里没有找到相关内容\")","run":"python day82_rerank.py","output":"召回顺序: ['d7', 'd2', 'd9', 'd1', 'd4', 'd6'] P@2 = 0.0\n重排打分: [('d1', 0.71), ('d6', 0.51), ('d2', 0.14), ('d4', 0.07), ('d9', 0.07), ('d7', 0.0)]\n重排顺序: ['d1', 'd6', 'd2', 'd4', 'd9', 'd7'] P@2 = 1.0\nAPI Key 过期了怎么办: 最高分 0.71 -> 送给模型 ['d1', 'd6']\n发票怎么开: 最高分 0.0 -> 回答：知识库里没有找到相关内容"},
    quiz: [
      {"code":"# 今天的代码，RELEVANT = {\"d1\", \"d6\"}\nprint(precision_at(before, 2), precision_at(after, 2))","opts":["0.0 1.0","0.5 1.0","1.0 1.0"],"ans":0,"explain":"召回顺序前两名是 d7、d2，都不相关；重排后前两名是 d1、d6，都相关。"},
      {"code":"为什么不直接用交叉编码器从 100 万条文档里检索？","opts":["交叉编码器不准","每个候选都要和问题一起跑一次模型，100 万条就是 100 万次推理，太慢","交叉编码器不支持中文"],"ans":1,"explain":"双塔的文档向量可以离线算好；交叉编码器必须查询时逐对计算，只能用于少量候选。"},
      {"code":"# 阈值 0.5，\"发票怎么开\"的重排最高分是 0.0\n# 系统应该？","opts":["把前 3 条片段交给大模型生成答案","直接回答\"知识库里没有找到相关内容\"","降低阈值直到有结果"],"ans":1,"explain":"最高分低于阈值说明没有相关内容，塞给模型只会诱发幻觉。"},
      {"code":"Rerank 之后前 5 条都是同一段话被切成的相邻小块，可以用什么方法改善？","opts":["MMR，在相关性的同时惩罚和已选结果重复的片段","把 k1 调大","换成 IVFFlat"],"ans":0,"explain":"MMR（最大边际相关）兼顾相关性和多样性。"},
    ],
    recall: [
      ["双塔和交叉编码器的区别？","双塔分别编码问题和文档再算相似度，文档向量可离线算，快但粗；交叉编码器把问题和文档拼在一起过模型直接打分，准但每对都要算，只能精排少量候选。"],
      ["Rerank 在 RAG 里怎么用？","召回 20～50 条 → Rerank → 取前 3～5 条给大模型；最高分低于阈值就回答没找到，阈值在评测集上定。"],
      ["Rerank 的时延怎么控制？","限制候选数量和每条长度（约 512 token），分批并发或 GPU 批量推理，必要时只在召回分数难区分时才重排。"],
    ],
    task: `在今天代码上：① 写一个 <code>mmr(candidates, lambda_=0.7)</code>：每次选"重排分 × λ - 和已选结果的最大字面相似度 × (1-λ)"最大的一条（字面相似度用 <code>terms</code> 的 Jaccard），往 RECALLED 里加一条和 d1 几乎一样的文档，对比用和不用 MMR 的前 3 名；② 准备 4 个问题（2 个知识库里有答案、2 个没有），分别用阈值 0.3 / 0.5 / 0.7 跑一遍，统计误拒和误答各几次。交付：代码 + 输出 + 你会选的阈值。`,
    ai: "我今天学了 Rerank，用规则模拟了交叉编码器，并做了阈值实验（粘贴代码和结果）。请你扮演 RAG 方向的面试官：先让我讲清双塔和交叉编码器的区别，再给我一个场景\"用户反馈机器人经常一本正经地答错\"，让我说 Rerank 和阈值能怎么帮上忙、还有什么不能解决。一次一个问题，不要直接给答案。",
  },

  83: {
    goal: "项目日 M12：给 YokeAgent 做向量检索服务：文档向量化入库，建 HNSW 索引，实现关键词 + 向量的混合检索",
    why: "这是下周知识库 RAG 的地基；能拿出\"同一个问题三种检索的 top 5 对比\"，面试时就能用数据说明为什么要做混合检索",
    theory: `
<p>今天是<b>项目日（3 小时）</b>。目标是 <b>M12：向量检索服务</b>。技术栈：PostgreSQL + pgvector + 全文检索 + RRF。下面 7 步按顺序做，每步都能单独提交一次。</p>
<p><b>第 1 步：起带 pgvector 的数据库（15 分钟）</b>：docker compose 里把镜像换成 <code>pgvector/pgvector:pg17</code>（已经装好扩展），Alembic 迁移里执行 <code>CREATE EXTENSION IF NOT EXISTS vector</code>。<b>坑</b>：扩展要在每个数据库里各执行一次，测试库也要。</p>
<p><b>第 2 步：建表（25 分钟）</b></p>
<pre>CREATE TABLE kb_chunks (
  id BIGSERIAL PRIMARY KEY, tenant_id TEXT NOT NULL, kb_id BIGINT NOT NULL, doc_id BIGINT NOT NULL,
  seq INT NOT NULL, content TEXT NOT NULL, embedding vector(1024) NOT NULL, embedding_model TEXT NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED);
CREATE INDEX ON kb_chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX ON kb_chunks USING gin (tsv);
CREATE INDEX ON kb_chunks (tenant_id, kb_id);</pre>
<p>SQLAlchemy 里用 <code>pgvector.sqlalchemy.Vector(1024)</code> 列类型。维度以你选的 Embedding 模型为准，表里记录 <code>embedding_model</code>，换模型时能找出要重算的行。中文全文检索建议装 zhparser，装不了就先用 <code>simple</code> 配置加 pg_trgm 兜底。</p>
<p><b>第 3 步：向量化入库（30 分钟）</b>：写 <code>ingest(tenant_id, kb_id, doc_id, chunks: list[str])</code>：Embedding 调用走 M11 网关，<b>批量</b>调用（一次 32～64 条），归一化后写库。开发时用假 Embedding（下面代码里的同义词概念 + 字符哈希），保证测试不依赖外部服务。</p>
<p><b>第 4 步：两路召回（30 分钟）</b></p>
<ul>
<li>向量：<code>WHERE tenant_id = $1 AND kb_id = $2 ORDER BY embedding &lt;=&gt; $3 LIMIT 20</code>，会话里设 <code>hnsw.ef_search = 100</code> 和 <code>hnsw.iterative_scan = relaxed_order</code>。</li>
<li>关键词：<code>tsv @@ websearch_to_tsquery(...)</code> 加同样的租户条件，按 <code>ts_rank_cd</code> 取 20 条。</li>
<li>两路用 <code>asyncio.gather</code> 并发执行（每路用自己的数据库会话，第 39 天说过会话不能跨协程共享）。</li>
</ul>
<p><b>第 5 步：RRF 融合（20 分钟）</b>：照第 81 天的写法，k=60，返回结果带上每条来自哪一路、各自第几名，方便调试。</p>
<p><b>第 6 步：对比报告（30 分钟）</b>：验收要求"同一个问题能对比三种检索的 top 5"。做一个调试接口 <code>GET /kb/{kb_id}/search/compare?q=...</code>，返回 <code>{vector: [...], keyword: [...], hybrid: [...]}</code>；准备 5 个问题（包括错误码类、换说法类、普通问题），把结果贴进 README。下面代码的输出就是这份报告的雏形：</p>
<ul>
<li>"ERR-4031 报错"：向量第一名是泛泛的"常见报错排查"，关键词精确命中 ERR-4031，混合后精确答案排第一。</li>
<li>"钱多久能退回来"：关键词一条都没有，向量靠同义概念找到退款文档，混合结果保留了向量的发现。</li>
<li>globex 租户只能查到自己的文档。</li>
</ul>
<p><b>第 7 步：测试和索引验证（30 分钟）</b>：① 跨租户查询不返回别家数据；② <code>EXPLAIN</code> 确认向量查询用到了 HNSW 索引（看到 <code>Index Scan using ..._embedding_idx</code>）；③ 在 1 万条假数据上，对比"建索引"和"暴力扫描"（<code>SET enable_indexscan = off</code>）的 top 10 重合率，记录 ef_search = 40 / 100 时的召回。</p>
<p>下面的代码用 SQLite 的 FTS5（trigram 分词）代替 PostgreSQL 全文检索、numpy 暴力扫描代替 HNSW，把"入库 → 两路召回 → RRF → 对比"的闭环先跑通，再换成上面的 pgvector 实现。</p>
<p><b>常见坑汇总</b>：索引的 ops 和查询运算符不一致导致没走索引；忘了 LIMIT 导致不走索引；向量没归一化却用了点积；两路召回的过滤条件不一致；Embedding 一条一条调用，入库慢几十倍；中文用 <code>simple</code> 配置整句变成一个词，关键词召回全空。</p>
<p><b>面试这样答：</b>纯向量检索对专有名词和编号不敏感，所以我在 pgvector 里同时存向量和 tsvector：向量走 HNSW 索引，关键词走 GIN 倒排索引，两路都带租户和知识库过滤，各取 20 条并发召回，再用 RRF 按名次融合，避免两种分数量纲不同。我做了一个对比接口，同一个问题能看到三种检索的 top 5：错误码类问题靠关键词，换说法的问题靠向量，混合检索两类都能找到；并用 EXPLAIN 确认走了索引，用暴力扫描对比测了不同 ef_search 的召回。</p>`,
    code: {"file":"day83_m12_hybrid.py","verified":true,"deps":["numpy==2.5.5"],"src":"# M12 最小闭环：切片入库 → 向量召回 + 全文召回（SQLite FTS5 代替 PG 全文检索）→ RRF 融合 → 对比三种 top 5\nimport hashlib, sqlite3\nimport numpy as np\n\nCHUNKS = [  # (id, 租户, 内容)\n    (1, \"acme\", \"ERR-4031 表示 API Key 已过期，请到控制台重新生成\"), (2, \"acme\", \"退款申请通过后，1～3 个工作日原路退回\"),\n    (3, \"acme\", \"订单 7 天未支付自动关闭，关闭后不能退款\"), (4, \"acme\", \"钱包余额可以提现到银行卡，手续费 0.1%\"),\n    (5, \"acme\", \"API Key 只能放在服务端环境变量里\"), (6, \"acme\", \"ERR-4032 表示 API Key 权限不足\"),\n    (7, \"acme\", \"常见报错排查：先看错误码，再看请求日志\"), (8, \"globex\", \"退款规则：globex 用户 24 小时内到账\"),\n]\nCONCEPTS = {\"退款\": 0, \"退回\": 0, \"退钱\": 0, \"钱退\": 0, \"到账\": 1, \"工作日\": 1, \"多久\": 1,\n            \"报错\": 2, \"错误\": 2, \"ERR\": 2, \"Key\": 3, \"密钥\": 3, \"凭证\": 3}  # 假模型\"懂\"的同义概念\n\n\ndef embed(text: str, dim: int = 32) -> np.ndarray:\n    # 假 Embedding：同义词映射到同一个概念维度（模拟语义），再加少量字符二元组哈希（模拟字面）\n    v = np.zeros(dim)\n    for word, c in CONCEPTS.items():\n        v[c] += 3.0 * (word in text)\n    for i in range(len(text) - 1):\n        v[4 + int(hashlib.md5(text[i:i + 2].encode()).hexdigest(), 16) % (dim - 4)] += 0.3\n    return v / (np.linalg.norm(v) or 1)\n\n\ndb = sqlite3.connect(\":memory:\")\ndb.execute(\"CREATE TABLE chunks(id INTEGER PRIMARY KEY, tenant TEXT, content TEXT, embedding BLOB)\")\ndb.execute(\"CREATE VIRTUAL TABLE chunks_fts USING fts5(content, content='chunks', content_rowid='id', tokenize='trigram')\")\nfor cid, tenant, text in CHUNKS:\n    db.execute(\"INSERT INTO chunks VALUES (?, ?, ?, ?)\", (cid, tenant, text, embed(text).astype(np.float32).tobytes()))\ndb.execute(\"INSERT INTO chunks_fts(chunks_fts) VALUES ('rebuild')\")  # 外部内容表：从 chunks 重建全文索引\n\n\ndef vector_search(q: str, tenant: str, k: int = 5) -> list[int]:\n    # 先按租户过滤再算相似度；pgvector 里是 WHERE tenant_id = $1 ORDER BY embedding <=> $2 LIMIT k\n    rows = db.execute(\"SELECT id, embedding FROM chunks WHERE tenant = ?\", (tenant,)).fetchall()\n    qv = embed(q)\n    scored = sorted(((float(np.frombuffer(e, dtype=np.float32) @ qv), i) for i, e in rows), reverse=True)\n    return [i for s, i in scored[:k] if s > 0.2]\n\n\ndef keyword_search(q: str, tenant: str, k: int = 5) -> list[int]:\n    # trigram 分词：把查询切成 3 字片段用 OR 连起来；bm25() 越小越相关\n    grams = {q[i:i + 3] for i in range(len(q) - 2) if \" \" not in q[i:i + 3]}\n    if not grams:\n        return []\n    match = \" OR \".join(f'\"{g}\"' for g in sorted(grams))\n    sql = (\"SELECT c.id FROM chunks_fts f JOIN chunks c ON c.id = f.rowid \"\n           \"WHERE chunks_fts MATCH ? AND c.tenant = ? ORDER BY bm25(chunks_fts), c.id LIMIT ?\")\n    return [r[0] for r in db.execute(sql, (match, tenant, k))]\n\n\ndef rrf(*lists: list[int], k: int = 60) -> list[int]:\n    score: dict[int, float] = {}\n    for ids in lists:\n        for rank, i in enumerate(ids, 1):\n            score[i] = score.get(i, 0) + 1 / (k + rank)\n    return sorted(score, key=lambda i: (-score[i], i))[:5]\n\n\nfor q in [\"ERR-4031 报错\", \"钱多久能退回来\", \"API Key 放哪里\"]:\n    v, kw = vector_search(q, \"acme\"), keyword_search(q, \"acme\")\n    print(f\"【{q}】 向量 {v} | 关键词 {kw} | 混合 {rrf(v, kw)}\")\nprint(\"globex 查退款:\", rrf(vector_search(\"退款多久到账\", \"globex\"), keyword_search(\"退款多久到账\", \"globex\")))","run":"uv run --with numpy==2.5.5 python day83_m12_hybrid.py","output":"【ERR-4031 报错】 向量 [7, 6, 1] | 关键词 [1, 6] | 混合 [1, 6, 7]\n【钱多久能退回来】 向量 [2, 3] | 关键词 [] | 混合 [2, 3]\n【API Key 放哪里】 向量 [5, 6, 1] | 关键词 [5, 6, 1] | 混合 [5, 6, 1]\nglobex 查退款: [8]"},
    quiz: [
      {"code":"# 今天的代码\nprint(vector_search(\"ERR-4031 报错\", \"acme\")[0], keyword_search(\"ERR-4031 报错\", \"acme\")[0])","opts":["1 1","7 1","7 7"],"ans":1,"explain":"向量把\"常见报错排查\"（7）排第一，因为它和\"报错\"概念最像；关键词精确命中 ERR-4031 的文档 1。混合后 1 排第一。"},
      {"code":"# \"钱多久能退回来\" 关键词召回返回 []，向量召回返回 [2, 3]\nprint(rrf([2, 3], []))","opts":["[]","[2, 3]","[3, 2]"],"ans":1,"explain":"RRF 只累加出现过的名次，一路为空时结果就是另一路的顺序。"},
      {"code":"在 pgvector 上建了 HNSW 索引，怎么确认查询真的用到了它？","opts":["看查询变快了","EXPLAIN 看执行计划里有没有 Index Scan using ...embedding 索引","看表的大小"],"ans":1,"explain":"变快可能是缓存的原因；执行计划才是证据。还要确认 ORDER BY 用的运算符和索引的 ops 一致并带了 LIMIT。"},
    ],
    recall: [
      ["M12 检索服务的链路？","文档切片 → 批量 Embedding（走网关）→ 写 pgvector（HNSW）+ tsvector（GIN）→ 查询时向量和关键词各取 20 条并发召回 → RRF 融合 → 返回带来源和名次的结果。"],
      ["怎么证明混合检索比单一检索好？","准备错误码类、换说法类、普通问题，对比三种检索的 top 5；错误码靠关键词、换说法靠向量，混合检索两类都能找到。"],
    ],
    task: `按上面 7 步完成 M12，提交到 YokeAgent 仓库，README 加一节"向量检索服务"，贴上 5 个问题的三种检索对比表和 ef_search 召回数据。<b>验收标准</b>（和"项目"页一致）：① pgvector 存向量并建 HNSW 索引；② PostgreSQL 全文检索做关键词召回；③ RRF 融合两路结果；④ 同一个问题能对比三种检索的 top 5。跑一遍 <code>uv run pytest -q</code> 截图。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M12 向量检索服务：pgvector + HNSW、PostgreSQL 全文检索、RRF 混合检索，还有三种检索的对比报告（粘贴建表 SQL、检索代码和对比表）。请按大厂 Code Review 的标准列出问题和风险等级，重点看索引是否真的被用到、多租户过滤、两路召回的一致性和入库性能。只说问题和原因，不要直接给改好的代码。",
  },

  84: {
    goal: "闭卷复盘第 12 周：Embedding 与相似度、pgvector 与 HNSW / IVFFlat、BM25、RRF 混合检索、Rerank",
    why: "检索是 RAG 的上半场，下周的知识库问答全靠它；\"LLM 与 RAG\"面试里，检索链路每一层都可能被追问到原理和参数",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出一个问题从输入到拿到 5 条片段的全过程：Embedding → 向量召回（HNSW）和关键词召回（BM25 / 全文检索）→ RRF → Rerank → 阈值过滤。每一步写出关键参数（ef_search、k1 / b、k=60、阈值）。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 78～82 天内容，找出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>LLM 与 RAG</b> 模拟面试（重点检索），时间够再做一轮 <b>数据库与中间件</b>（重点 pgvector 索引和多租户过滤）。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M12 没做完的验收项。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>78 Embedding</td><td>对比学习得到语义向量；归一化后点积 = 余弦、L2² = 2 - 2cos；同一模型版本</td><td>换模型不重算；把相似度当概率；不切片直接塞长文本</td></tr>
<tr><td>79 pgvector 索引</td><td>IVFFlat 分桶 + probes；HNSW 多层图 + ef_search；m / ef_construction 建索引时定；过滤问题</td><td>ops 和运算符不一致不走索引；空表上建 IVFFlat；小租户过滤后结果为空</td></tr>
<tr><td>80 BM25</td><td>IDF × 饱和词频 × 长度修正；中文先分词；ts_rank 没有 IDF</td><td>以为 PG 全文检索就是 BM25；错误码被分词切碎；跨实现比较分数</td></tr>
<tr><td>81 RRF</td><td>1/(k+r) 只看名次；k=60；两路过滤一致；SQL 用 row_number + FULL OUTER JOIN</td><td>原始分数直接加权；用 RRF 分数做阈值</td></tr>
<tr><td>82 Rerank</td><td>双塔快而粗、交叉编码器准而慢；召回 20～50 精排到 5；阈值说不知道；MMR 去重</td><td>对全库做 Rerank；没有阈值，无关片段也塞给模型</td></tr>
</table>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>能不看资料写出 BM25 公式和 RRF 公式，并各解释一个参数的作用。</li>
<li>能画出 HNSW 的分层搜索过程，说出 ef_search 调大会怎样。</li>
<li>能用 M12 的对比报告举一个"只用向量检索会漏"和一个"只用关键词会漏"的例子。</li>
<li>周测 6 题对 5 题以上，错的题能说清为什么。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>LLM 与 RAG</b>。检索题面试官喜欢从效果问题倒推，例如"用户搜错误码搜不到 → 为什么向量检索搜不到 → 加 BM25 后分数怎么融合 → 融合后前几条还是不准怎么办 → Rerank 太慢怎么办"。练习时每层都先说结论，再给出你在 M12 里实测的数字（召回率、对比表），最后说一个局限，比如"RRF 不需要调参，但如果某一路明显更可靠，要靠评测集来决定是否加权"。</p>
<p><b>面试这样答：</b>（本周 30 秒总结）检索分召回和排序两段。召回用两路：Embedding 归一化后存 pgvector，用 HNSW 索引按余弦距离找近邻，ef_search 在查询时调召回；再用 BM25 或全文检索补错误码、型号这类字面匹配。两路分数量纲不同，用 RRF 按名次融合。排序用交叉编码器 Rerank 前几十条，取前 5 条给大模型，最高分低于阈值就回答没找到。</p>`,
    quiz: [
      {"code":"两个归一化向量的点积是 0.9，它们的余弦相似度是？","opts":["0.81","0.9","0.2"],"ans":1,"explain":"长度都是 1 时，点积除以长度乘积还是它自己，点积 = 余弦。"},
      {"code":"HNSW 召回率不够，最先调哪个参数、要不要重建索引？","opts":["m，要重建","hnsw.ef_search，不用重建","lists，要重建"],"ans":1,"explain":"ef_search 是查询时参数；m、ef_construction 改了要重建；lists 是 IVFFlat 的参数。"},
      {"code":"BM25 中，一个词在所有文档里都出现，它的 IDF 会怎样？","opts":["很高","很低（接近 0，某些实现甚至为负再被抬到下限）","等于 1"],"ans":1,"explain":"IDF 衡量稀有程度，处处都有的词没有区分度。"},
      {"code":"向量检索 top 5 是 [a, b, c, d, e]，关键词 top 5 是 [e, f, a, g, h]，RRF（k=60）第一名是？","opts":["a","e","f"],"ans":0,"explain":"a = 1/61 + 1/63 ≈ 0.0323；e = 1/65 + 1/61 ≈ 0.0318；两路都出现且名次更靠前的 a 第一。"},
      {"code":"为什么 Rerank 只用在召回后的几十条上？","opts":["Reranker 只支持 50 条","交叉编码器要把问题和每个候选一起过模型，候选越多越慢越贵","召回结果已经足够准"],"ans":1,"explain":"双塔可以离线算文档向量，交叉编码器必须查询时逐对计算。"},
      {"code":"用户问\"发票怎么开\"，知识库里没有相关内容。哪一步能让系统回答\"没找到\"而不是硬编？","opts":["RRF 分数阈值","Rerank 最高分低于阈值时直接返回没找到","把 ef_search 调大"],"ans":1,"explain":"RRF 只反映名次，总有第一名；Rerank 分数反映相关度，可以做阈值。"},
    ],
    recall: [
      ["一个问题在检索链路里经过哪些步骤？","Embedding → 向量召回（HNSW，ef_search）+ 关键词召回（BM25 / 全文检索）各 20 条 → RRF（k=60）→ Rerank 取前 5 → 低于阈值回答没找到。"],
      ["本周最容易错的 3 个点？","索引 ops 和运算符不一致不走索引；原始分数直接加权；用 RRF 分数做阈值。（写出你自己的版本）"],
    ],
    task: `在 <code>yoke-agent/docs/review/week12.md</code> 写周复盘：① 画出（或用文字描述）检索链路，每一步写出你在 M12 里用的参数；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M12 验收标准完成情况，贴上三种检索的对比表；④ 列出 3 个你的检索还处理不好的问题类型（比如多跳问题、表格里的数据），留给下周 RAG 工程和第 14 周评测；⑤ 下周目标（RAG 工程）。push 到 GitHub。`,
    ai: "你是一位 RAG 方向的面试官，现在对我做\"向量检索\"专题模拟面试，时长 20 分钟。范围：Embedding 与相似度、pgvector 存储与 HNSW / IVFFlat 索引、BM25 与全文检索、混合检索与 RRF、Rerank。规则：从一个效果问题开始（比如\"用户搜错误码总是搜不到\"），一次只问一个问题，根据我的回答连环追问 2～3 层；不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

});

Object.assign(window.VISUALS, {
  71: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">网关内部只认<b>一种格式</b>（OpenAI Chat Completions），别家的格式靠<b>适配器</b>翻译</div></div>
<div class="meta"><div class="emo">🔌</div><div class="txt">像出国带的<b>万能转换插头</b>：墙上的插座各国不同，你的电器只有一种插头，中间那个转换头就是适配器。</div></div>
<h4 class="vt">业务只认一个插座，厂商各自做插头</h4>
<div class="sock">
  <div class="sk-c">🔌 /v1/chat/completions<i>messages、usage、finish_reason</i></div>
  <div class="sk-p">
    <div class="sk">🟢 兼容厂商<i>改 base_url 直接透传</i></div>
    <div class="sk">🟣 Anthropic 风格<i>system 提到顶层、补 max_tokens</i></div>
    <div class="sk future">🧩 以后的新厂商<i>加一个适配器，调用方不改</i></div>
  </div>
</div>
<h4 class="vt">适配器要翻译的 4 样东西</h4>
<div class="rec">
  <code>to_request · from_response · from_stream_chunk · map_error</code>
  <div class="chips"><span>system 位置</span><span>max_tokens 必填</span><span>end_turn → stop</span><span>input_tokens → prompt_tokens</span><span>流式事件</span><span class="lock">错误统一成几类</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 业务代码里 if 厂商 == ...</b>每接一家改一遍<br>重试逻辑要懂每家的错误</div>
  <div class="box right"><b>✅ 规范模型名 + 适配器注册表</b>vendor-b/chat-large → B 适配器<br>上层只看统一格式</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>大家都学 OpenAI 的格式</td><td>OpenAI 兼容协议</td><td>-</td></tr>
  <tr><td>请求发到哪</td><td>base_url</td><td>axios baseURL</td></tr>
  <tr><td>格式转换头</td><td>适配器 Adapter</td><td>axios adapter</td></tr>
  <tr><td>为什么停下</td><td>finish_reason</td><td>-</td></tr>
  <tr><td>用了多少 token</td><td>usage</td><td>-</td></tr></table>`,

  72: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">只重试<b>临时错误</b>，每次等得<b>更久一点、再随机一点</b>，总时间有<b>上限</b></div></div>
<div class="meta"><div class="emo">📞</div><div class="txt">像打客服电话占线：隔一会儿再打，每次多等一会儿；号码打错了（400）打多少遍都没用；等太久就换个渠道（Fallback）。</div></div>
<h4 class="vt">一直 503 的那次调用（今天代码的真实输出）</h4>
<div class="steps">
  <div class="st"><b>1</b><span>第 1 次 503 → 等 0.16s（上限 0.5s 内随机）</span></div>
  <div class="st"><b>2</b><span>第 2 次 503 → 等 0.15s（上限 1s 内随机）</span></div>
  <div class="st"><b>3</b><span>第 3 次 503 → 等 1.3s（上限 2s 内随机）</span></div>
  <div class="st"><b>4</b><span>第 4 次 503 → 次数用完</span></div>
  <div class="st ok"><b>✓</b><span>交给 Fallback 换下一个模型</span></div>
</div>
<h4 class="vt">退避上限：翻倍增长，封顶 8 秒</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">第 1 次</span><i style="width:6%;--c:#3ecf8e"></i><em>0.5s</em></div>
  <div class="cup"><span class="cup-n">第 2 次</span><i style="width:12%;--c:#6c8cff"></i><em>1s</em></div>
  <div class="cup"><span class="cup-n">第 3 次</span><i style="width:25%;--c:#b18cff"></i><em>2s</em></div>
  <div class="cup"><span class="cup-n">第 4 次</span><i style="width:50%;--c:#f5b94a"></i><em>4s</em></div>
  <div class="cup"><span class="cup-n">第 5 次起</span><i style="width:100%;--c:#ff6b6b"></i><em>8s 封顶</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 固定等 1 秒再试</b>一万个客户端同一秒重试<br>上游刚恢复又被打挂</div>
  <div class="box right"><b>✅ 指数退避 + Full Jitter</b>random(0, min(8, 0.5×2ⁿ))<br>429 优先听 Retry-After</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>等不及就放弃</td><td>timeout</td><td>AbortController + setTimeout</td></tr>
  <tr><td>每次多等一倍</td><td>指数退避</td><td>WebSocket 重连退避</td></tr>
  <tr><td>加点随机</td><td>抖动 Jitter</td><td>-</td></tr>
  <tr><td>上游说几秒后再来</td><td>Retry-After</td><td>-</td></tr>
  <tr><td>一起重试把服务打挂</td><td>重试风暴</td><td>-</td></tr></table>`,

  73: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>路由</b>选谁、<b>Fallback</b> 挂了换谁、<b>熔断</b>一直挂就先别试</div></div>
<div class="meta"><div class="emo">🚇</div><div class="txt">像地铁出行：导航按距离和时间给你排几条路线（路由），一条线停运就换下一条（Fallback），停运的线暂时从导航里拿掉（熔断）。</div></div>
<h4 class="vt">一次请求沿候选链往下走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧭</div><b>路由</b><span>任务类型 + 窗口 + 能力</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">⛔</div><b>large</b><span>熔断中，直接跳过</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✅</div><b>small</b><span>成功，响应带 model</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#8b91a5">💬</div><b>全失败</b><span>返回降级提示</span></div>
</div>
<h4 class="vt">熔断器的三种状态（今天代码的时间线）</h4>
<div class="traps">
  <div class="trap ok"><code>closed</code><b>正常放行</b><span>t=0～2 连续失败 3 次</span></div>
  <div class="trap"><code>open</code><b>直接跳过</b><span>t=3、t=10 不再打 large</span></div>
  <div class="trap"><code>half_open</code><b>放一个探测</b><span>t=33 成功 → 回到 closed</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 400 也切模型</b>请求本身有错<br>换谁都错，还掩盖了 bug</div>
  <div class="box right"><b>✅ 只对超时 / 5xx / 429 切换</b>上下文超长可切大窗口模型<br>切换原因写进日志</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>挑模型</td><td>模型路由</td><td>按条件选 CDN 节点</td></tr>
  <tr><td>挂了换下一个</td><td>Fallback</td><td>图片加载失败换备用地址</td></tr>
  <tr><td>拉闸</td><td>熔断器</td><td>接口报错时的降级 UI</td></tr>
  <tr><td>试探是否恢复</td><td>half_open</td><td>-</td></tr>
  <tr><td>一次能看多少字</td><td>上下文窗口</td><td>-</td></tr></table>`,

  74: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">前缀缓存<b>稳定内容放前面</b>就生效，精确缓存<b>一模一样才命中</b>，语义缓存<b>意思像就命中但可能答错</b></div></div>
<div class="meta"><div class="emo">📋</div><div class="txt">像复印文件：前几页每次都一样就提前印好（前缀缓存）；整份一样直接拿上次那份（精确缓存）；差不多就拿上次那份，可能拿错（语义缓存）。</div></div>
<h4 class="vt">同样的内容，顺序不同，前缀缓存命中完全不同</h4>
<div class="duo">
  <div class="side a"><h4>❌ 动态在前</h4><div class="sr bad">现在时间 10:01</div><div class="sr">系统提示 3000 字</div><div class="sr">工具定义 1500 字</div><div class="sr bad">命中 0 字</div></div>
  <div class="side b"><h4>✅ 稳定在前</h4><div class="sr ok">系统提示 3000 字</div><div class="sr ok">工具定义 1500 字</div><div class="sr">现在时间 10:01</div><div class="sr ok">命中 4500 字</div></div>
</div>
<h4 class="vt">语义缓存（阈值 0.8）的真实结果</h4>
<div class="traps">
  <div class="trap ok"><code>退款多久能到账呢</code><b>命中 0.93</b><span>意思一样，该命中</span></div>
  <div class="trap"><code>上海明天天气怎么样</code><b>0.78 差点误命中</b><span>城市不同，答案不同</span></div>
  <div class="trap"><code>多久能退款到账</code><b>0.72 没命中</b><span>意思一样却漏了</span></div>
  <div class="trap ok"><code>globex 问同一句</code><b>不命中</b><span>租户隔离</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>厂商帮你记住开头</td><td>Prompt 前缀缓存</td><td>HTTP 缓存的公共资源</td></tr>
  <tr><td>完全一样才复用</td><td>精确缓存</td><td>React Query 的 queryKey</td></tr>
  <tr><td>意思差不多就复用</td><td>语义缓存</td><td>-</td></tr>
  <tr><td>算好的中间结果</td><td>KV Cache</td><td>-</td></tr>
  <tr><td>拿错答案</td><td>误命中</td><td>缓存 key 冲突</td></tr></table>`,

  75: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>限流</b>管速度，<b>配额</b>管总量，<b>账本</b>管对账；配额要<b>先预扣再结算</b></div></div>
<div class="meta"><div class="emo">⛽</div><div class="txt">像加油卡：加油站限制每分钟进几辆车（限流），卡里每天最多刷多少钱（配额），先按满箱冻结金额，加完按实际扣（预扣结算）。</div></div>
<h4 class="vt">一次调用要过的四层</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>限流</b>令牌桶</div><div class="fl-r">每用户容量 3、每 6 秒补 1 个<em>t=2 第 4 次请求 → 429 请求太频繁</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>预扣</b>reserve</div><div class="fl-r">按 prompt + max_tokens 先占住额度<em>需要 4800 只剩 3900 → 429 配额不足</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>结算</b>settle</div><div class="fl-r">拿到真实 usage，退回预扣、记实际用量<em>以厂商 usage 为准</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>账本</b>ledger</div><div class="fl-r">用户 / 模型 / token / Decimal 费用 / run_id<em>异步批量落库，做看板</em></div></div>
  <div class="base"></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只查余额不预扣</b>5 个并发都看到"还剩 1000"<br>一起放行，实际用掉 4000</div>
  <div class="box right"><b>✅ 预扣 + Lua 原子</b>检查和扣减一步完成<br>拿到 usage 后多退少补</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>每分钟能来几次</td><td>限流 / RPM</td><td>节流 throttle</td></tr>
  <tr><td>每天能用多少</td><td>配额 Quota</td><td>-</td></tr>
  <tr><td>先冻结再扣款</td><td>预扣 / 结算</td><td>-</td></tr>
  <tr><td>每次调用记一笔</td><td>用量账本</td><td>埋点批量上报</td></tr>
  <tr><td>算钱不丢精度</td><td>Decimal</td><td>用分存金额</td></tr></table>`,

  76: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M11：所有模型调用走<b>一个网关</b>，主模型挂了<b>自动换</b>，每一分钱<b>记得清</b></div></div>
<div class="meta"><div class="emo">🏦</div><div class="txt">像银行的统一柜台：客户只认一个窗口，后面对接几家机构；一家系统故障就转到另一家，每笔业务都记流水。</div></div>
<h4 class="vt">M11 网关的分层</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>api.py</b>/v1/chat/completions，OpenAI 兼容<i>≈ 一个 BFF 接口</i></div>
  <div class="nb n2"><div class="nl"><b>usage.py + router.py</b>配额预扣 → 候选链<i>超配额直接 429</i></div>
    <div class="nb n3"><div class="nl"><b>retry.py + breaker.py + providers/</b>退避重试、熔断、适配器翻译<i>≈ axios 拦截器 + adapter</i></div></div></div></div></div>
<h4 class="vt">测试要证明的 5 件事（今天代码的真实结果）</h4>
<div class="traps">
  <div class="trap ok"><code>主模型超时 + 503</code><b>200 backup</b><span>自动切换</span></div>
  <div class="trap ok"><code>主模型恢复</code><b>200 primary</b><span>回到主模型</span></div>
  <div class="trap"><code>主模型 400</code><b>400</b><span>参数错不切换</span></div>
  <div class="trap"><code>全部挂掉</code><b>503</b><span>upstream_unavailable</span></div>
  <div class="trap"><code>超出每日配额</code><b>429</b><span>quota_exceeded</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>假的上游</td><td>httpx.MockTransport</td><td>MSW 拦截请求</td></tr>
  <tr><td>不读系统代理</td><td>trust_env=False</td><td>-</td></tr>
  <tr><td>测试里直接调接口</td><td>TestClient</td><td>supertest</td></tr>
  <tr><td>一个模型的重试用完</td><td>call 返回 None</td><td>-</td></tr></table>`,

  77: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 11 周：能把<b>一次请求在网关里的每一层</b>讲清楚，才算真的会</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">像出门前不看地图先自己画一遍路线：画得出来的路是真记住了，画不出来的地方，就是今天要补的。</div></div>
<h4 class="vt">本周的一条请求链路（白纸先画这张）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">⛽</div><b>配额限流</b><span>第 75 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🧭</div><b>路由熔断</b><span>第 73 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔌</div><b>适配器</b><span>第 71 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔁</div><b>重试退避</b><span>第 72 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">📋</div><b>缓存记账</b><span>第 74～75 天</span></div>
</div>
<h4 class="vt">本周关键词格子：灰色是最容易踩的坑</h4>
<div class="arr"><span class="al">适配</span><i>base_url</i><i>四种翻译</i><i>规范名</i><i class="z">兼容≠一样</i></div>
<div class="arr"><span class="al">重试</span><i>只重试临时错</i><i>Jitter</i><i>Retry-After</i><i class="z">两层相乘</i></div>
<div class="arr"><span class="al">切换</span><i>候选链</i><i>熔断三态</i><i>留痕</i><i class="z">400 也切</i></div>
<div class="arr"><span class="al">缓存</span><i>稳定在前</i><i>temperature=0</i><i>租户隔离</i><i class="z">语义误命中</i></div>
<div class="arr"><span class="al">成本</span><i>令牌桶</i><i>预扣结算</i><i>Decimal</i><i class="z">只查不扣</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己写</td><td>检索练习</td></tr>
  <tr><td>从事故场景开始追问</td><td>场景题</td></tr>
  <tr><td>先结论再机制最后说局限</td><td>结构化表达</td></tr></table>`,

  78: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Embedding 把<b>意思</b>变成<b>坐标</b>；先<b>归一化</b>，余弦、点积、距离排序就一样了</div></div>
<div class="meta"><div class="emo">🗺</div><div class="txt">像在地图上给每句话标一个点：意思相近的句子住得近，"退款"和"退钱"是邻居，"猫"住在城市另一头。</div></div>
<h4 class="vt">三个词，在空间里离得多远（今天代码的余弦）</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">退款</span><span class="var">退钱</span></div><div class="ma">cos 0.990</div>
    <div class="mo pool"><span class="zl">方向几乎一样：意思相同</span><span class="obj">金钱区</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">猫</span><span class="var">退款</span></div><div class="ma">cos -0.151</div>
    <div class="mo heap"><span class="zl">方向相反：毫不相干</span><span class="obj">宠物区 ↔ 金钱区</span></div></div>
</div>
<h4 class="vt">"狗"的向量放大 10 倍之后</h4>
<div class="traps">
  <div class="trap ok"><code>余弦</code><b>0.984 不变</b><span>只看方向</span></div>
  <div class="trap"><code>点积</code><b>0.84 → 8.4</b><span>受长度影响</span></div>
  <div class="trap ok"><code>归一化之后</code><b>dot = cos</b><span>L2² = 2 - 2cos</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 换了 Embedding 模型不重算</b>新旧向量不在一个坐标系<br>检索结果基本是乱的</div>
  <div class="box right"><b>✅ 表里存 embedding_model</b>换模型时全量重算<br>入库和查询用同一版本</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>文字变坐标</td><td>Embedding</td><td>-</td></tr>
  <tr><td>坐标有几个数</td><td>维度 dim</td><td>数组长度</td></tr>
  <tr><td>看方向像不像</td><td>余弦相似度</td><td>-</td></tr>
  <tr><td>把长度缩成 1</td><td>归一化</td><td>-</td></tr>
  <tr><td>一次算完所有分数</td><td>矩阵乘法 M @ q</td><td>arr.map 打分</td></tr></table>`,

  79: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">IVFFlat <b>先分桶只翻几个桶</b>，HNSW <b>沿着近邻图一路走过去</b>；都是用一点点准确换大量速度</div></div>
<div class="meta"><div class="emo">📚</div><div class="txt">IVFFlat 像图书馆分区：先找到最可能的几个书架再细翻。HNSW 像问路：先坐地铁到大概位置，再一路问"离这更近的是哪家"。</div></div>
<h4 class="vt">HNSW 的分层（上层稀疏跨度大，底层全量细搜）</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>上层</b>点很少、边很长<i>≈ 高速公路，快速到达大致区域</i></div>
  <div class="nb n2"><div class="nl"><b>中层</b>点多一些<i>≈ 城市主干道</i></div>
    <div class="nb n3"><div class="nl"><b>底层</b>所有点，每个连 m 个近邻，用 ef_search 大小的队列细搜<i>≈ 小区道路</i></div></div></div></div></div>
<h4 class="vt">今天代码的实测：3000 个向量，查 top 10</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">IVFFlat probes=1</span><i style="width:84%;--c:#f5b94a"></i><em>召回 0.84，扫 105 个</em></div>
  <div class="cup"><span class="cup-n">IVFFlat probes=3</span><i style="width:100%;--c:#3ecf8e"></i><em>召回 1.00，扫 301 个</em></div>
  <div class="cup"><span class="cup-n">HNSW ef=10</span><i style="width:94%;--c:#6c8cff"></i><em>召回 0.94，算 173 次</em></div>
  <div class="cup"><span class="cup-n">HNSW ef=100</span><i style="width:100%;--c:#b18cff"></i><em>召回 1.00，算 269 次</em></div>
</div>
<div class="duo">
  <div class="side a"><h4>🗂 IVFFlat</h4><div class="sr">建得快、省内存</div><div class="sr">查询旋钮：probes</div><div class="sr bad">要先有数据，分布变了要重建</div></div>
  <div class="side b"><h4>🕸 HNSW</h4><div class="sr ok">召回高、查询快</div><div class="sr">查询旋钮：ef_search</div><div class="sr bad">建得慢、占内存</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>差不多最近就行</td><td>ANN 近似最近邻</td><td>-</td></tr>
  <tr><td>找对了几成</td><td>recall@k</td><td>-</td></tr>
  <tr><td>翻几个书架</td><td>probes</td><td>-</td></tr>
  <tr><td>细搜时的候选队列</td><td>ef_search</td><td>-</td></tr>
  <tr><td>Postgres 的向量插件</td><td>pgvector</td><td>-</td></tr></table>`,

  80: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">BM25 只认<b>字</b>：越<b>稀有</b>的词越值钱，出现<b>多</b>有加分但会饱和，文档<b>太长</b>要扣分</div></div>
<div class="meta"><div class="emo">🔍</div><div class="txt">像在一堆简历里搜"Rust"：会的人少所以很有分量；写十遍不比写两遍强多少；十页的简历提到一次，不如一页的提到一次。</div></div>
<h4 class="vt">一个查询词要过的三道关</h4>
<div class="gates">
  <div class="gt g-in"><b>IDF 稀有度</b>ln(1 + (N-n+0.5)/(n+0.5))<span>err-4031 只在 1 篇里 → 很值钱</span></div>
  <div class="gt g-chk"><b>词频饱和</b>tf × (k1+1) / (tf + k1 × …)<span>重复 10 遍也涨不了多少</span></div>
  <div class="gt g-safe"><b>长度修正</b>b × 文档长度 / 平均长度<span>长文档被压分</span></div>
</div>
<h4 class="vt">它的强项和盲区（今天代码的结果）</h4>
<div class="traps">
  <div class="trap ok"><code>ERR-4031 怎么处理</code><b>精确命中文档 0</b><span>错误码、型号最拿手</span></div>
  <div class="trap ok"><code>退款多久到账</code><b>文档 1：2.26 分</b><span>两个词都命中</span></div>
  <div class="trap"><code>怎么把钱要回来</code><b>全部 0 分</b><span>换个说法就搜不到</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 以为 ts_rank 就是 BM25</b>PG 自带的排序没有 IDF<br>常见词和稀有词一样值钱</div>
  <div class="box right"><b>✅ PG 全文检索负责"匹配上"</b>排序交给 RRF + Rerank<br>要真 BM25 用 pg_search / ES</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>出现几次</td><td>TF 词频</td><td>-</td></tr>
  <tr><td>有多稀有</td><td>IDF</td><td>-</td></tr>
  <tr><td>句子切成词</td><td>分词 tokenize</td><td>split，但中文没有空格</td></tr>
  <tr><td>词 → 文档列表</td><td>倒排索引</td><td>Map&lt;词, id[]&gt;</td></tr>
  <tr><td>按字切片段</td><td>n-gram / trigram</td><td>-</td></tr></table>`,

  81: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">两路分数<b>单位不同不能相加</b>，RRF <b>只看名次</b>：两路都靠前的文档最靠前</div></div>
<div class="meta"><div class="emo">🏅</div><div class="txt">像两个评委打分：一个打 1～10 分，一个打 1～100 分，直接相加就是第二个说了算。只看每人给的名次再汇总，才公平。</div></div>
<h4 class="vt">同一批结果，三种融合方式（今天代码的真实输出）</h4>
<div class="duo">
  <div class="side a"><h4>❌ 原始分数加权</h4><div class="sr">d1 6.585</div><div class="sr">d7 3.365</div><div class="sr bad">d8 只在 BM25 第 4 也挤进前 4</div><div class="sr bad">向量那一路几乎没有发言权</div></div>
  <div class="side b"><h4>✅ RRF k=60</h4><div class="sr ok">d7 = 1/61 + 1/63 = 0.0323</div><div class="sr ok">d1 = 1/65 + 1/61 = 0.0318</div><div class="sr">两路都出现的排前面</div><div class="sr">不用调权重和归一化</div></div>
</div>
<h4 class="vt">一个混合检索请求</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧭</div><b>向量召回</b><span>top 20</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔍</div><b>关键词召回</b><span>top 20，并发</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🏅</div><b>RRF</b><span>Σ 1/(60+名次)</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🎯</div><b>Rerank</b><span>明天</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>两条路一起找</td><td>混合检索</td><td>-</td></tr>
  <tr><td>按名次汇总</td><td>RRF</td><td>-</td></tr>
  <tr><td>名次平滑参数</td><td>k = 60</td><td>-</td></tr>
  <tr><td>分数缩放到 0～1</td><td>min-max 归一化</td><td>-</td></tr>
  <tr><td>给每行编号</td><td>row_number()</td><td>map 的 index</td></tr></table>`,

  82: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">召回<b>快而粗</b>捞几十条，Rerank <b>慢而准</b>挑前几条；最高分太低就<b>说不知道</b></div></div>
<div class="meta"><div class="emo">🎓</div><div class="txt">像招聘：HR 按关键词先筛出 30 份简历（召回），面试官逐个面谈挑出 3 个（Rerank），都不合适就这次不招（阈值）。</div></div>
<h4 class="vt">两阶段检索</h4>
<div class="steps">
  <div class="st"><b>1</b><span>双塔召回：文档向量提前算好，从全库捞出 20～50 条</span></div>
  <div class="st"><b>2</b><span>交叉编码器：问题 + 每条候选一起过模型，逐条打分</span></div>
  <div class="st"><b>3</b><span>按分数重排，取前 3～5 条</span></div>
  <div class="st"><b>4</b><span>最高分低于阈值 → 回答"没有找到相关内容"</span></div>
  <div class="st ok"><b>✓</b><span>今天代码：P@2 从 0.0 提升到 1.0；"发票怎么开"最高 0.0 分，不调大模型</span></div>
</div>
<h4 class="vt">重排打分（问题：API Key 过期了怎么办）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">d1 已过期，请重新生成</span><i style="width:71%;--c:#3ecf8e"></i><em>0.71</em></div>
  <div class="cup"><span class="cup-n">d6 过期前 7 天提醒</span><i style="width:51%;--c:#6c8cff"></i><em>0.51</em></div>
  <div class="cup"><span class="cup-n">d2 Key 是凭证</span><i style="width:14%;--c:#f5b94a"></i><em>0.14</em></div>
  <div class="cup"><span class="cup-n">d7 报错排查指南</span><i style="width:2%;--c:#ff6b6b"></i><em>0.00（召回时排第 1）</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>分开编码再比</td><td>双塔 Bi-Encoder</td><td>-</td></tr>
  <tr><td>放在一起看再打分</td><td>交叉编码器</td><td>-</td></tr>
  <tr><td>前 k 条对了几条</td><td>P@k</td><td>-</td></tr>
  <tr><td>相关又不重复</td><td>MMR</td><td>-</td></tr>
  <tr><td>分太低就不答</td><td>相关性阈值</td><td>空状态兜底</td></tr></table>`,

  83: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M12：向量和关键词<b>两路一起找</b>，RRF 合并，用<b>对比报告</b>证明混合检索更好</div></div>
<div class="meta"><div class="emo">🔦</div><div class="txt">像找东西时开两盏灯：一盏看形状（向量，换说法也认得），一盏看标签（关键词，编号一字不差），两盏都照到的最先拿。</div></div>
<h4 class="vt">M12 的四层</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>对比接口</b>/search/compare</div><div class="fl-r">同一问题返回 vector / keyword / hybrid 三份 top 5<em>结果带来源和名次</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>融合</b>RRF k=60</div><div class="fl-r">两路各 20 条，按名次合并<em>两路过滤条件必须一致</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>两路召回</b>并发</div><div class="fl-r">embedding &lt;=&gt; $q 走 HNSW；tsv @@ query 走 GIN<em>都带 tenant_id + kb_id</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>入库</b>ingest</div><div class="fl-r">批量 Embedding（走网关）→ 归一化 → 写 kb_chunks<em>记录 embedding_model</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">对比报告的雏形（今天代码的真实输出）</h4>
<div class="traps">
  <div class="trap"><code>ERR-4031 报错</code><b>向量第 1 是 7</b><span>泛泛的排查指南</span></div>
  <div class="trap ok"><code>同一问题</code><b>混合 [1, 6, 7]</b><span>关键词把精确答案顶上来</span></div>
  <div class="trap ok"><code>钱多久能退回来</code><b>混合 [2, 3]</b><span>关键词全空，靠向量找到</span></div>
  <div class="trap ok"><code>globex 查退款</code><b>[8]</b><span>只看得到自己租户</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>装好插件的 PG 镜像</td><td>pgvector/pgvector:pg17</td><td>-</td></tr>
  <tr><td>自动算出来的列</td><td>GENERATED ... STORED</td><td>computed 属性</td></tr>
  <tr><td>SQLite 自带全文检索</td><td>FTS5 trigram</td><td>-</td></tr>
  <tr><td>看查询怎么执行</td><td>EXPLAIN</td><td>Performance 面板</td></tr></table>`,

  84: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 12 周：能把<b>一个问题变成 5 条片段</b>的每一步和参数讲清楚，才算真的会</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">像出门前不看地图先自己画一遍路线：画得出来的路是真记住了，画不出来的地方，就是今天要补的。</div></div>
<h4 class="vt">本周的检索链路（白纸先画这张）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🗺</div><b>Embedding</b><span>第 78 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🕸</div><b>HNSW 召回</b><span>第 79 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔍</div><b>BM25 召回</b><span>第 80 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🏅</div><b>RRF</b><span>第 81 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🎯</div><b>Rerank</b><span>第 82 天</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🧭 召回这半边</h4><div class="sr">归一化后点积 = 余弦</div><div class="sr">ef_search 查询时可调</div><div class="sr">BM25 补错误码和型号</div><div class="sr bad">ops 和运算符不一致不走索引</div></div>
  <div class="side b"><h4>🎯 排序这半边</h4><div class="sr">RRF 只看名次</div><div class="sr">Rerank 精排几十条</div><div class="sr">阈值让系统会说不知道</div><div class="sr bad">用 RRF 分数做阈值</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己写</td><td>检索练习</td></tr>
  <tr><td>从效果问题倒推原因</td><td>场景题</td></tr>
  <tr><td>用实测数字说话</td><td>数据化表达</td></tr></table>`,

});
