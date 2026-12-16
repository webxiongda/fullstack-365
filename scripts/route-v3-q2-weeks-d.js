// Q2 Java + AI 主线：第 26 周（AI 全栈整合上线）Java 版。
// 代码全部是 JDK 21 可直接运行的单文件；output 由 scripts/build-route-v3.js 实际运行后回填。
'use strict';

const gloss = (rows) => rows.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c || '-'}</td></tr>`).join('');
const vis = (tldr, emoji, meta, body, rows) => `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">${tldr}</div></div>
<div class="meta"><div class="emo">${emoji}</div><div class="txt">${meta}</div></div>
${body}
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>${gloss(rows)}</table>`;

const D = ({ goal, why, terms, body, answer, code, quiz, recall, task, ai, v }) => ({
  goal, why,
  theory: `<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>${terms.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>${body}<p><b>面试这样答：</b>${answer}</p>`,
  code, quiz, recall, task, ai,
  visual: vis(v[0], v[1], v[2], v[3], v[4]),
});

module.exports = {
  // ---------- W26 AI 全栈整合上线（Java 版）----------
  176: D({
    goal: '设计一套流式事件协议，用 Java 实现带鉴权、落库、引用和错误事件的流式接口，并和 React 前端、Nginx 串成完整链路',
    why: '"React + Java 流式全链路"是 AI 应用研发岗最典型的实操题；把前端、后端、代理、模型网关每一层的坑都讲清楚，就是你和只会调接口的候选人的区别',
    terms: [['SseEmitter / StreamingResponse', '服务端流式响应：生成器每产出一段就立刻发给客户端一段'], ['事件协议', '流里每条消息带 event 类型：meta、delta、citations、done、error，前端按类型分别处理'], ['流前错误 / 流中错误', '流开始前出错可以返回 401、422；流开始后状态码已经是 200，只能发 error 事件'], ['占位消息', '流开始前先插入一条 status=streaming 的消息，拿到 message_id，结束后再更新'], ['X-Accel-Buffering', '告诉 Nginx 这个响应不要缓冲，收到一段就转发一段']],
    body: `<h4>1. 整条链路</h4><p>浏览器 fetch 读流 → Nginx（关缓冲、调超时）→ Java 网关（鉴权 → 参数校验 → 占位落库 → SseEmitter 按事件协议输出 → finally 更新状态）→ 模型网关（上游 SSE）。每一层都可能让流"卡住"。</p><h4>2. 事件协议怎么设计</h4><table><tr><th>事件</th><th>什么时候发</th><th>前端怎么处理</th></tr><tr><td>meta</td><td>流开始，返回 message_id</td><td>占位消息替换成真实 id</td></tr><tr><td>status</td><td>首 token 前的阶段提示</td><td>显示"正在检索知识库…"</td></tr><tr><td>delta</td><td>模型每生成一段</td><td>追加正文，引用标记先缓冲</td></tr><tr><td>citations</td><td>答案完成或检索后</td><td>渲染来源卡片</td></tr><tr><td>done</td><td>结束，带用量</td><td>标记完成，停止转圈</td></tr><tr><td>error</td><td>流开始后出错</td><td>保留已生成内容 + 错误提示和重试按钮</td></tr></table><h4>3. 错误分两段处理</h4><p>流开始前：参数为空返回 422，未登录返回 401；流开始后：HTTP 状态码已经发出，只能发 <code>error</code> 事件并保留部分内容，消息状态落库为 <code>failed</code>，已生成部分不能丢。</p><h4>4. 上线必调的三个部署项</h4><ul><li>Nginx：<code>proxy_buffering off;</code>、<code>proxy_read_timeout 300s;</code>，Java 响应头加 <code>X-Accel-Buffering: no</code>，否则线上流式会"最后一下子全部出来"。</li><li>心跳：每 10～15 秒发一行 SSE 注释（以冒号开头），防止代理掐掉空闲连接。</li><li>落库：开始前插入 streaming 占位；结束、断开、出错都在 finally 里更新 done / stopped / failed；定时任务把超时仍 streaming 的记录改成 failed。</li></ul>`,
    answer: '全链路是 React fetch 读流 → Nginx 关缓冲 → Java 鉴权校验、插入 streaming 占位、按 meta/status/delta/citations/done/error 事件协议输出、finally 更新状态 → 模型网关上游 SSE。错误分两段：流开始前返回 401/422，流开始后发 error 事件并保留已生成内容；Nginx 要关 proxy_buffering，加 X-Accel-Buffering: no 和心跳。',
    code: { file: 'Day176StreamProtocol.java', verified: true, run: 'java Day176StreamProtocol.java', src: `import java.util.*;

public class Day176StreamProtocol {
    record Event(String type, String data) {}

    static String validate(String msg) {
        return msg == null || msg.isBlank() ? "VALIDATION_ERROR: message must not be blank" : null;
    }

    public static void main(String[] args) {
        String err = validate("");
        System.out.println("pre-stream: " + (err != null ? "422 " + err : "200"));
        System.out.println("stream started: 200 text/event-stream");

        List<Event> events = new ArrayList<>();
        events.add(new Event("meta", "{\\"messageId\\":\\"msg_2\\"}"));
        events.add(new Event("status", "{\\"stage\\":\\"retrieving\\"}"));
        StringBuilder content = new StringBuilder();
        String[] chunks = {"根据《报销制度》，", "发票需在 30 天内提交。"};
        for (String c : chunks) {
            content.append(c);
            events.add(new Event("delta", c));
        }
        // 模拟上游模型中途断开：状态码已经发出，只能发 error 事件
        events.add(new Event("error", "{\\"code\\":\\"UPSTREAM_TIMEOUT\\",\\"message\\":\\"回答生成超时\\"}"));
        String status = "failed";
        events.add(new Event("done", "{\\"status\\":\\"" + status + "\\"}"));
        for (Event e : events) System.out.println("event: " + e.type() + " data: " + e.data());
        System.out.println("msg_2 -> status=" + status + " content=" + content);
    }
}
` },
    quiz: [
      { code: '消息为空时，接口应该怎么返回？', opts: ['200 然后发 delta 事件', '流开始前直接返回 422 VALIDATION_ERROR', '先开始流再发 500'], ans: 1, explain: '流开始前可以返回 4xx 状态码；开始后状态码已经发出，只能发 error 事件。' },
      { code: '今天代码模拟上游中途断开后，msg_2 的状态和内容是？', opts: ['done，完整内容', 'streaming，空内容', 'failed，保留已生成的部分内容'], ans: 2, explain: '流中出错发 error 事件，状态落库 failed，已经生成的内容保留。' },
      { code: '部署后本地正常，线上流式回答总是最后一下子全部出来，最可能的原因？', opts: ['模型变慢了', 'Nginx 缓冲了响应，没关 proxy_buffering 或缺少 X-Accel-Buffering: no', '前端 React 版本太低'], ans: 1, explain: '代理缓冲会把所有分块攒起来一次发，流式必须关缓冲。' },
    ],
    recall: [['流式接口的事件协议怎么设计？', 'meta（消息 id）→ status（阶段）→ delta（正文）→ citations（引用）→ done（用量）；出错发 error（code + message）。'], ['流式接口的错误为什么要分两段处理？', '流开始前可以返回 401 / 422 等状态码；流开始后状态码已发出，只能发 error 事件并保留部分内容。'], ['流式回答什么时候落库？', '流开始前插入 streaming 占位；结束、断开、出错都在 finally 里更新为 done / stopped / failed；崩溃靠定时任务把超时的 streaming 改成 failed。']],
    task: '<ol><li>运行代码，把 chunks 改成 3 段并在第 2 段后插入 error，观察输出。</li><li>写出 Nginx 流式 location 要加的 3 行配置。</li><li>画出一次流式请求从 React 到模型网关的 4 层链路。</li></ol>',
    ai: '你是 AI 全栈面试官。一次问一个问题：流式事件协议怎么设计、流前流中错误怎么处理、占位消息和 finally 落库怎么做、Nginx 要调什么。不要直接给答案。',
    v: ['流式全链路：<b>React 读流 → Nginx 关缓冲 → Java 事件协议 + 落库 → 模型网关</b>；错误分流前 / 流中两段', '🌊', '像快递派送：先发"已接单"（meta），再实时更新位置（delta），半路出事故发"异常通知"（error）并保留已送到的包裹。', `<h4 class="vt">一次流式请求穿过 4 层</h4><div class="pipe"><div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>React</b><span>fetch 读流</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>Nginx</b><span>proxy_buffering off</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#f5b94a">3</div><b>Java</b><span>SseEmitter + finally</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#3ecf8e">4</div><b>模型网关</b><span>上游 SSE</span></div></div><div class="traps"><div class="trap ok"><code>meta</code><b>先拿 message_id</b><span>status=streaming 占位</span></div><div class="trap"><code>error 事件</code><b>流中出错只能发事件</b><span>保留已生成内容</span></div><div class="trap ok"><code>finally</code><b>done / stopped / failed</b><span>崩溃靠定时任务兜底</span></div></div>`, [['流式响应', 'SSE', '分块传输'], ['消息类型', 'event protocol', '消息 type'], ['流前 / 流中错误', 'pre-stream error', '同步 / 异步报错'], ['占位记录', 'placeholder', '乐观更新']]],
  }),
  177: D({
    goal: '实现"上传 → 校验 → 去重 → 返回 202 → 后台解析 → 前端轮询状态"的知识库文件上传，并说清直传 OSS、分片上传和解析状态机',
    why: '知识库产品的第一步就是传文件，上传和解析是 RAG 应用最容易出线上问题的环节（大文件超时、重复解析、解析失败无提示），也是全栈面试常见实操题',
    terms: [['multipart/form-data', '浏览器上传文件用的请求格式，Spring 用 MultipartFile 接收'], ['202 Accepted', '"收到了，正在处理"，适合解析这种耗时任务，配合查询状态的接口'], ['内容哈希去重', '用 SHA-256 算文件指纹，同一知识库里内容相同的文件不重复解析，也是"秒传"的原理'], ['预签名 URL', '后端签一个有时效的上传地址，前端直接把文件传到 OSS，不经过业务服务器'], ['魔数', '文件开头的几个固定字节，比如 PDF 以 %PDF 开头，比看后缀更可靠']],
    body: `<h4>1. 上传接口只做四件事</h4><p>校验（类型、大小、文件名）→ 按知识库 + SHA-256 去重 → 落库 pending → 投递解析任务，然后立刻返回 <b>202</b> 和 file_id。解析、切片、向量化放在 Worker 里，状态机是 <code>pending → parsing → ready / failed</code>，前端轮询或订阅状态。</p><h4>2. 两种上传架构</h4><table><tr><th></th><th>经后端中转（今天代码）</th><th>前端直传 OSS</th></tr><tr><td>流程</td><td>浏览器 → Nginx → Java → 存储</td><td>后端签预签名 URL → 浏览器直传 OSS → 回调通知后端</td></tr><tr><td>优点</td><td>简单，校验都在后端</td><td>大文件不占业务服务器带宽和连接</td></tr><tr><td>缺点</td><td>大文件占连接，要调上传大小和超时</td><td>多一步签名，回调要验签，校验放到 Worker</td></tr><tr><td>适合</td><td>20MB 以内文档</td><td>上百 MB 的大文件、视频</td></tr></table><h4>3. 解析失败和重试</h4><ul><li>失败状态写 <code>failed</code> 并落库错误码和可操作的提示（如"扫描件需要 OCR"）。</li><li>支持重新解析；解析任务必须<b>幂等</b>：重试前先删旧切片和旧向量，避免重复数据。</li><li>校验看后缀不够，要读开头魔数；读取时最多读 <code>MAX_BYTES + 1</code> 字节，避免把超大文件整个读进内存。</li></ul><p>今天代码模拟：首次上传返回 202 pending，解析后变 ready；重复上传同一内容返回 dedup:true 复用 f_1；exe 返回 415；超 4KB 返回 413；解析失败落 failed。</p>`,
    answer: '上传接口只做四件事：校验类型（后缀 + 魔数）、大小、文件名 → 按知识库 + SHA-256 去重 → 落库 pending → 投递解析任务 → 返回 202 和 file_id。解析、切片、向量化放 Worker，状态机 pending → parsing → ready / failed；失败落错误码支持重试，解析任务幂等，重试前删旧切片。大文件用预签名 URL 前端直传 OSS。',
    code: { file: 'Day177Upload.java', verified: true, run: 'java Day177Upload.java', src: `import java.util.*;

public class Day177Upload {
    static Map<String, String> hashToId = new LinkedHashMap<>();
    static Map<String, String> status = new LinkedHashMap<>();
    static int seq = 0;

    static String upload(String name, String content) {
        if (name.endsWith(".exe")) return "415 UNSUPPORTED_MEDIA_TYPE";
        if (content.length() > 4096) return "413 PAYLOAD_TOO_LARGE";
        String hash = Integer.toHexString(content.hashCode());
        if (hashToId.containsKey(hash)) {
            String id = hashToId.get(hash);
            return "202 {file_id:" + id + ", status:" + status.get(id) + ", dedup:true}";
        }
        String id = "f_" + (++seq);
        hashToId.put(hash, id);
        status.put(id, "pending");
        return "202 {file_id:" + id + ", status:pending, dedup:false}";
    }

    static void parse(String id, boolean ok) {
        status.put(id, "parsing");
        if (ok) {
            status.put(id, "ready");
            System.out.println("worker: " + id + " -> ready, chunks=2");
        } else {
            status.put(id, "failed");
            System.out.println("worker: " + id + " -> failed, error=OCR_TIMEOUT");
        }
    }

    public static void main(String[] args) {
        System.out.println("upload 1: " + upload("报销.md", "发票需在 30 天内提交"));
        parse("f_1", true);
        System.out.println("upload 2: " + upload("报销-副本.md", "发票需在 30 天内提交"));
        System.out.println("upload 3: " + upload("setup.exe", "MZ"));
        System.out.println("upload 4: " + upload("big.txt", "x".repeat(5000)));
        System.out.println("upload 5: " + upload("合同.pdf", "%PDF-1.4 scanned"));
        parse("f_2", false);
    }
}
` },
    quiz: [
      { code: '上传"报销-副本.md"（内容和第一次相同）返回什么？', opts: ['409 文件已存在', '202 {file_id:f_2, status:pending}', '202 {file_id:f_1, status:ready, dedup:true}'], ans: 2, explain: '按内容哈希去重，返回已有 file_id 和当前状态，不重复解析。' },
      { code: '上传 setup.exe 和 5KB 的 big.txt，状态码分别是？', opts: ['415 和 413', '400 和 400', '413 和 415'], ans: 0, explain: '不支持的类型 415，超过大小上限 413。' },
      { code: '解析任务重试前为什么要先删旧切片和旧向量？', opts: ['让日志更好看', '保证幂等，避免重复解析产生重复切片和重复召回', '数据库不支持更新'], ans: 1, explain: '重试时如果不清旧数据，同一文档会出现重复片段，检索结果变差。' },
    ],
    recall: [['知识库上传接口做哪几件事？', '校验类型（后缀 + 魔数）、大小、文件名 → 按知识库 + SHA-256 去重 → 落库 pending → 投递解析任务 → 返回 202 和 file_id。'], ['解析失败怎么处理？', '状态改 failed 并落库错误码和可操作的提示；支持重新解析；解析任务幂等，重试前先删旧切片和向量。'], ['什么时候用前端直传 OSS？', '大文件（上百 MB）时，后端签预签名 URL，浏览器直传并分片、断点续传，避免占用业务服务器带宽和连接。']],
    task: '<ol><li>运行代码，把 big.txt 的内容改成 4000 字符，观察状态码变化。</li><li>把 parse("f_1", false) 改成失败，观察 dedup 返回的状态。</li><li>画出上传解析状态机 pending → parsing → ready / failed。</li></ol>',
    ai: '你是全栈面试官。一次问一个问题：上传接口做哪几件事、202 为什么适合解析、去重怎么做、解析失败和重试怎么保证幂等、直传 OSS 怎么设计。不要直接给答案。',
    v: ['上传只做<b>校验 → 去重 → 落库 pending → 返回 202</b>，解析交给 Worker；状态机 pending → parsing → ready / failed', '📤', '像寄快递到驿站：前台只检查包裹、贴单号、说"已收件"（202），真正分拣配送在后台（Worker），你随时查单号状态。', `<h4 class="vt">上传到可用的完整流程</h4><div class="steps"><div class="st"><b>1</b><span>校验：后缀 + 魔数 + 大小</span></div><div class="st"><b>2</b><span>SHA-256 去重，秒传复用</span></div><div class="st"><b>3</b><span>落库 pending，返回 202</span></div><div class="st"><b>4</b><span>Worker 解析：parsing → ready / failed</span></div><div class="st ok"><b>5</b><span>失败落错误码，重试先删旧切片</span></div></div><div class="pair"><div class="box wrong"><b>❌ 接口里同步解析</b>大文件超时<br>连接被占满</div><div class="box right"><b>✅ 202 + 异步任务</b>接口立刻返回<br>状态可轮询</div></div>`, [['已接收待处理', '202 Accepted', '异步任务提交'], ['文件指纹', 'SHA-256', '内容 hash'], ['解析状态', 'state machine', '状态枚举'], ['前端直传', 'presigned URL', '临时上传地址']]],
  }),
  178: D({
    goal: '把 AI 应用的错误分类成"可重试 / 不可重试 / 需要降级"，设计主模型 → 备用模型 → 缓存 → 只给检索结果的降级阶梯，并给前端统一的错误结构',
    why: '大模型接口慢、贵、不稳定，上游一抖整个产品就不可用；面试官很爱问"模型挂了你的产品怎么办"，能讲出降级阶梯和用户体验细节的人很少',
    terms: [['错误分类', '按原因把错误分成超时、限流、上下文超长、内容拦截、鉴权失败等，每类有固定处理方式'], ['降级阶梯', '主路径失败后按顺序尝试更便宜或更保守的方案，直到给出一个可用结果'], ['部分成功', '流式输出到一半失败，已生成的内容保留并标记，用户可以继续或重试'], ['统一错误结构', '后端返回 code（给程序判断）+ message（给人看）+ action（前端显示什么按钮）'], ['重试预算', '一次请求最多重试几次、最多花多少时间，超了就降级']],
    body: `<h4>1. 错误分类表</h4><table><tr><th>错误</th><th>典型原因</th><th>后端处理</th><th>用户看到</th></tr><tr><td>超时</td><td>上游慢、输出太长</td><td>按重试预算重试，再切备用模型</td><td>回答生成超时了 + 重试按钮</td></tr><tr><td>429 限流</td><td>超过厂商 RPM / TPM 或自己的配额</td><td>读 Retry-After 退避；自己的配额超了不重试</td><td>倒计时后自动重试</td></tr><tr><td>上下文超长</td><td>历史或检索资料太多</td><td>不重试，触发摘要压缩</td><td>已开启新会话并带上摘要</td></tr><tr><td>内容拦截</td><td>厂商安全策略或自己的审核</td><td>不重试、不换模型，记审计日志</td><td>这个问题暂时无法回答</td></tr><tr><td>鉴权失败</td><td>API Key 失效、欠费</td><td>立刻告警，切备用厂商</td><td>服务暂时不可用（不暴露 Key 细节）</td></tr><tr><td>流中断</td><td>上游连接断开</td><td>保留已生成内容，标记 failed</td><td>已生成内容 + 继续 / 重试</td></tr></table><h4>2. 降级阶梯</h4><p>主模型 → 备用模型 → 缓存（精确 / 语义）→ 只返回检索原文和出处 → 友好报错。每一步记 trail，统计降级率并告警。今天代码的场景"主备都限流、命中缓存"：trail 是 <code>gpt-main:rate_limit → qwen-backup:rate_limit → cache:hit</code>。</p><h4>3. 前端统一错误结构</h4><p>字段：<code>code</code>（程序判断、埋点）、<code>message</code>（给人看）、<code>action</code>（显示重试 / 升级 / 联系客服）、<code>retryable</code>、<code>retry_after</code>、<code>request_id</code>（排查用）。能重试的按预算重试；换模型也没用的（内容拦截、上下文超长）立刻明确提示；全部失败时宁可给"相关原文"，也不要空白页。</p>`,
    answer: 'AI 应用错误先分类再决定重试、降级还是直接提示：超时、限流、5xx 按重试预算重试并切备用；内容拦截、上下文超长、自己的配额用完不重试，直接给明确提示。降级阶梯是主模型 → 备用模型 → 缓存 → 只返回检索原文 → 友好报错，每步记 trail；前端拿到统一错误结构 code、message、action、retryable、request_id。',
    code: { file: 'Day178Degrade.java', verified: true, run: 'java Day178Degrade.java', src: `import java.util.*;

public class Day178Degrade {
    record Err(String type, int status) {}

    static String classify(Err e) {
        return switch (e.type()) {
            case "timeout", "rate_limit", "5xx" -> "retryable";
            case "content_filter", "context_too_long", "bad_request" -> "not_retryable";
            case "auth" -> "alert_and_switch";
            default -> "unknown";
        };
    }

    static String message(Err e) {
        return switch (e.type()) {
            case "auth" -> "服务暂时不可用，我们已收到告警";
            case "content_filter" -> "这个问题暂时无法回答";
            case "context_too_long" -> "已开启新会话并带上摘要";
            default -> "回答生成超时了，请重试";
        };
    }

    public static void main(String[] args) {
        List<String> trail = new ArrayList<>();
        trail.add("gpt-main:rate_limit");
        trail.add("qwen-backup:rate_limit");
        trail.add("cache:hit");
        System.out.println("trail=" + trail);

        Err filter = new Err("content_filter", 200);
        System.out.println("content_filter -> " + classify(filter) + "，不切备用模型，直接返回：" + message(filter));
        Err auth = new Err("auth", 401);
        System.out.println("auth -> " + classify(auth) + "，用户看到：" + message(auth));
        System.out.println("all failed, no cache -> 返回最相关原文 + 出处，并说明模型繁忙");
    }
}
` },
    quiz: [
      { code: '场景"主备都限流，命中缓存"，trail 是？', opts: ['[gpt-main:rate_limit, qwen-backup:rate_limit, cache:hit]', '[cache:hit]', '[gpt-main:rate_limit]'], ans: 0, explain: '按降级阶梯依次尝试，每一步都记录在 trail 里。' },
      { code: '内容被拦截（content_filter）时为什么不去试备用模型？', opts: ['备用模型也挂了', 'content_filter 被分类为不可重试，换模型也没用，直接给明确提示', '代码写错了'], ans: 1, explain: '内容拦截、上下文超长等错误换模型也不会通过，重试只会浪费成本和时间。' },
      { code: '主模型和备用模型都挂了、也没有缓存，知识库问答产品最好的做法是？', opts: ['把检索到的最相关原文和出处直接返回，并说明模型繁忙', '无限重试直到成功', '显示"网络错误"'], ans: 0, explain: '给相关原文仍然对用户有价值，比空白页或无限等待好。' },
    ],
    recall: [['AI 应用的降级阶梯？', '主模型 → 备用模型 → 缓存（精确 / 语义）→ 只返回检索原文 → 友好报错；每一步记 trail，统计降级率并告警。'], ['哪些错误不应该重试？', '内容拦截、上下文超长、自己的配额用完、请求参数错误；换模型也没用，直接给用户明确提示和下一步。'], ['前端统一错误结构有哪些字段？', 'code（程序判断、埋点）、message（给人看）、action（显示什么按钮）、retryable、retry_after、request_id（排查用）。']],
    task: '<ol><li>运行代码，把 trail 改成主模型超时、备用命中，观察输出。</li><li>写出 context_too_long 的用户提示和前端 action。</li><li>画出你的降级阶梯 5 层，标出每层记什么指标。</li></ol>',
    ai: '你是 AI 应用稳定性面试官。一次问一个问题：错误怎么分类、降级阶梯怎么设计、哪些错误不重试、前端错误结构有哪些字段、流中断怎么处理。不要直接给答案。',
    v: ['AI 应用错误先<b>分类</b>：能重试的重试，换模型没用的直接提示，全挂了走<b>降级阶梯</b>：主模型 → 备用 → 缓存 → 只给原文 → 友好报错', '🪜', '像停电应急预案：先切备用电源（备用模型），再开应急灯（缓存），还不行就发手电筒（检索原文），最后广播说明情况。', `<h4 class="vt">降级阶梯：从上往下试</h4><div class="tower"><div class="roof"></div><div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>① 主模型</b>gpt-main</div><div class="fl-r">超时 / 429 / 5xx 才往下走<em>记 trail</em></div></div><div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>② 备用模型</b>qwen-backup</div><div class="fl-r">主模型不可用时切换</div></div><div class="fl" style="--c:#b18cff"><div class="fl-l"><b>③ 缓存</b>精确 / 语义</div><div class="fl-r">命中直接返回，0 token</div></div><div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>④ 只给检索原文</b>带出处</div><div class="fl-r">说明模型繁忙</div></div><div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>⑤ 友好报错</b>code + action</div><div class="fl-r">重试 / 联系客服</div></div><div class="base"></div></div>`, [['错误分类', 'error taxonomy', '错误码分类'], ['逐级退路', 'fallback ladder', '降级策略'], ['试过哪些路', 'trail', '重试日志'], ['统一报错', 'error envelope', '统一响应体']]],
  }),
  179: D({
    goal: '说清 TTFT、TPOT、端到端时延和吞吐的定义与组成，用可注入时钟埋点算出 P50 / P95，并讲出降低首 token 时延和提升吞吐的取舍',
    why: 'M26 要求把首 Token 时延写进 README；"你的系统时延多少、怎么优化的"是 AI 应用面试必问题，只会说"开了流式"不够，要能拆出每一段花在哪',
    terms: [['TTFT', 'Time To First Token：从发出请求到收到第一个 token 的时间，决定用户等多久才看到字'], ['TPOT / ITL', 'Time Per Output Token：之后每个 token 的平均间隔，决定字出得快不快'], ['端到端时延', '从请求到最后一个 token 的总时间 ≈ TTFT + TPOT × (输出 token 数 − 1)'], ['吞吐', '单位时间整个服务生成的 token 数（tokens/s），或每秒处理的请求数'], ['P50 / P95', '把所有请求耗时排序，第 50% 和第 95% 位置的值；P95 代表大多数用户的最差体验']],
    body: `<h4>1. 一次请求的时间线</h4><table><tr><th>阶段</th><th>典型耗时</th><th>能不能省</th></tr><tr><td>网络 + 网关 + 鉴权限流</td><td>几十 ms</td><td>连接复用、就近接入</td></tr><tr><td>查询改写（小模型）</td><td>100～300 ms</td><td>简单问题跳过或并行</td></tr><tr><td>检索 + 重排</td><td>50～200 ms</td><td>并行召回、限制候选数</td></tr><tr><td>排队（并发满了）</td><td>0～很久</td><td>扩容、限流阈值设在拐点前</td></tr><tr><td>prefill（读完整个 prompt）</td><td>和 prompt 长度成正比</td><td>缩短 prompt、命中 Prompt 缓存</td></tr><tr><td>decode（逐个生成 token）</td><td>每 token 十几到几十 ms</td><td>限制输出长度、换更快模型</td></tr></table><h4>2. 今天代码的数字</h4><p>prefill 800ms + 网络 80ms → TTFT 880ms；TPOT 25ms、输出 200 token → 总耗时 880 + 25 × 199 = 5855ms。8 个请求、4 个并发槽位：前 4 个 TTFT 80ms，后 4 个要等 1000ms 才轮到，TTFT 1080ms；P50 = 80ms，P95 = 1080ms。</p><h4>3. 为什么看 P95 不看平均</h4><p>18 个 300ms 加 2 个慢请求（4000ms、9000ms），平均 920ms 看起来还行，但 P50 是 300ms、P95 是 4000ms——平均会被少数慢请求拉高，也会掩盖慢请求。优化目标是压低 P95。</p><h4>4. 吞吐和延迟的取舍</h4><p>并发越高总吞吐越高、排队越少，但单用户 TPOT 会变慢（GPU 被更多请求分）。压测画出 P95 曲线，限流阈值设在拐点之前。</p>`,
    answer: '用户感受到的速度 = TTFT（多久出第一个字）+ TPOT（字出得多快）。TTFT 由网络、鉴权、改写、检索重排、排队和 prefill 组成，prompt 越长 prefill 越慢；TPOT 由模型和服务端负载决定。指标看 P50 / P95 不看平均。降 TTFT 靠缩短 prompt、稳定前缀缓存、并行检索、跳过改写；并发越高吞吐越高但单用户 TPOT 变慢，压测找拐点。',
    code: { file: 'Day179Ttft.java', verified: true, run: 'java Day179Ttft.java', src: `import java.util.*;

public class Day179Ttft {
    static long pct(List<Long> xs, double p) {
        List<Long> s = new ArrayList<>(xs);
        Collections.sort(s);
        int idx = (int) Math.ceil(p * s.size()) - 1;
        return s.get(Math.max(0, idx));
    }

    public static void main(String[] args) {
        long prefill = 800, network = 80, tpot = 25, outTokens = 200;
        long ttft = prefill + network;
        long total = ttft + tpot * (outTokens - 1);
        System.out.println("ttft=" + ttft + "ms total=" + total + "ms");

        // 8 个请求，4 个并发槽位，每个请求占用 1000ms
        List<Long> ttfts = new ArrayList<>();
        for (int i = 0; i < 8; i++) ttfts.add((i < 4 ? 0L : 1000L) + 80L);
        System.out.println("8 req / 4 slots: ttft=" + ttfts);
        System.out.printf("P50=%dms P95=%dms%n", pct(ttfts, 0.5), pct(ttfts, 0.95));

        List<Long> samples = new ArrayList<>();
        for (int i = 0; i < 18; i++) samples.add(300L);
        samples.add(4000L);
        samples.add(9000L);
        long avg = Math.round(samples.stream().mapToLong(Long::longValue).average().orElse(0));
        System.out.printf("samples avg=%dms P50=%dms P95=%dms%n", avg, pct(samples, 0.5), pct(samples, 0.95));
    }
}
` },
    quiz: [
      { code: '今天代码单请求的 TTFT 和总耗时分别是？', opts: ['880ms 和 5855ms', '800ms 和 5800ms', '280ms 和 880ms'], ans: 0, explain: 'TTFT = prefill 800 + 网络 80 = 880；总耗时 = 880 + 25 × 199 = 5855ms。' },
      { code: '8 个请求、4 个并发槽位，TTFT P95 是？', opts: ['13060ms', '280ms', '1080ms'], ans: 2, explain: '后 4 个请求排队 1000ms + 80ms = 1080ms，P95 取排序后第 8 个（最大值）。' },
      { code: '下面哪个优化对 TTFT 没有帮助？', opts: ['稳定前缀命中 Prompt 缓存', '把 max_tokens 从 1000 调到 2000', '检索结果从 Top 20 减到 Top 5'], ans: 1, explain: 'max_tokens 限制的是输出长度，影响总耗时和成本，不影响首 token 到达时间。' },
    ],
    recall: [['TTFT 由哪几段组成？', '网络 + 网关鉴权限流 + RAG 前置步骤（改写、检索、重排）+ 排队 + prefill；prompt 越长 prefill 越慢。'], ['降低 TTFT 的手段？', '流式 + 首 token 前状态提示；缩短 prompt；稳定前缀命中缓存；检索并行、跳过不必要的改写；复用连接；时延敏感步骤用小模型。'], ['并发和吞吐怎么取舍？', '并发越高总吞吐越高、排队越少，但单用户 TPOT 变慢；压测画出 P95 曲线，限流阈值设在拐点之前。']],
    task: '<ol><li>运行代码，把输出 token 改成 500，重算 total。</li><li>把并发槽位改成 2，观察 P50 / P95 变化。</li><li>写出你会写进 README 的 4 个时延指标。</li></ol>',
    ai: '你是 AI 性能面试官。一次问一个问题：TTFT 和 TPOT 怎么定义、TTFT 由哪几段组成、怎么优化、并发和吞吐怎么取舍、为什么要看 P95。不要直接给答案。',
    v: ['用户感受到的速度 = <b>TTFT（多久出第一个字）+ TPOT（字出得多快）</b>；指标看 P50 / P95，不看平均', '⏱', '像接热水：拧开水龙头等多久出第一滴热水（TTFT），之后水流大不大（TPOT）；排队的人越多，每个人等得越久。', `<h4 class="vt">一次请求的时间线</h4><div class="pipe"><div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>网关</b><span>鉴权 + 改写</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>RAG</b><span>检索 + 重排</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#f5b94a">3</div><b>prefill</b><span>读完 prompt</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#3ecf8e">4</div><b>decode</b><span>逐 token 输出</span></div></div><div class="pair"><div class="box wrong"><b>❌ 只看平均值</b>920ms 看着还行<br>掩盖 9000ms 的慢请求</div><div class="box right"><b>✅ 看 P50 / P95</b>300ms / 4000ms<br>压测找并发拐点</div></div>`, [['首字延迟', 'TTFT', '首屏时间'], ['每字间隔', 'TPOT', '帧间隔'], ['端到端总耗时', 'latency', '总加载时间'], ['吞吐量', 'throughput', 'QPS'], ['分位值', 'P95', '慢请求水位']]],
  }),
  180: D({
    goal: '用真实业务指标验收一个 C 端 AI 微创新：准确率、TTFT、单次成本、业务转化/提效四类数据都能拿得出来，并能用 1 分钟讲清项目',
    why: 'M26 要交真实上线数据；大厂面试官只关心"上线后延迟卡不卡、Token 费烧不烧得起、胡说八道怎么兜底、业务有没有变好"，没有数据的 AI 项目不算战绩',
    terms: [['灰度发布', '按用户 ID 哈希先放 5% → 20% → 50% → 100%，对比新旧流程的效果和风险'], ['四类验收数据', '效果（准确率 / Recall / 忠实度）、体验（TTFT / 错误率）、成本（单次 token 费用）、业务（工单量 / 转化率）'], ['TTFT P95', '首 Token 时延的第 95 百分位，代表大多数用户的最差体验'], ['单次请求成本', '输入 token × 输入单价 + 输出 token × 输出单价，按模型 / 功能分账'], ['回滚开关', '配置中心或数据库里的功能开关，指标超阈值或出现客诉时一键关掉 AI 路径']],
    body: `<h4>1. 先选对微创新：高频、低风险、可量化</h4><p>优先从 140 万用户的高频痛点里挑：智能客服前置分流、自然语言查订单 / 推荐套餐、复杂表单或工单的 AI 语音填报。避开支付、退款、改地址这类高风险写操作，或者只做"建议 + 用户确认"，不让模型直接执行。</p><h4>2. 四类验收数据，缺一不可</h4><table><tr><th>维度</th><th>指标</th><th>怎么拿</th></tr><tr><td>效果</td><td>意图识别准确率、Recall@5、忠实度</td><td>离线评测集 100～300 题 + 线上抽样人工标注</td></tr><tr><td>体验</td><td>TTFT P50 / P95、错误率、降级率</td><td>网关埋点按请求打点，按天聚合</td></tr><tr><td>成本</td><td>单次请求成本、日成本、缓存命中率</td><td>按模型 / 功能记录 token 用量，算日账单</td></tr><tr><td>业务</td><td>人工工单量下降、自助解决率、转化率</td><td>灰度组 vs 对照组，至少跑 7 天</td></tr></table><p>今天代码把一次请求的 TTFT 拆成 Trace：gateway.prefill 343ms（48%）、rewrite 180ms（25%）、rerank 65ms（9%）是前三大头。面试官问"时延怎么优化"，先报这三个数字，再说"简单问题跳过改写、缓存稳定前缀、限制重排候选数"。</p><h4>3. 灰度、监控和回滚</h4><ol><li>按用户 ID 哈希放量：5% → 20% → 50% → 100%，每档至少观察 1～2 天。</li><li>盯四个告警：错误率、TTFT P95、单次成本、客诉 / 差评率；任一超阈值自动关闭开关，回退到原流程。</li><li>兜底路径必须存在：模型超时 / 限流 / 内容拦截时，返回确定性文案、人工入口或相关原文，不能白屏。</li></ol><h4>4. 验收汇报怎么讲</h4><p><b>1 分钟版</b>：做了什么、架构分层、一个亮点、四类数据各一个数字。<b>3 分钟版</b>：加分层取舍、两个难点（如多租户隔离、流式降级）、一次失败复盘。<b>被追问"怎么证明有效"</b>：先讲评测集，再讲灰度对照，最后讲业务指标和回滚记录。数据必须能在 README 和监控里找到出处，不能编。</p>`,
    answer: '验收 C 端 AI 微创新看四类数据：效果（准确率 / Recall / 忠实度）、体验（TTFT P95、错误率）、成本（单次请求费用、缓存命中率）、业务（工单量下降、转化率提升）。上线按用户哈希灰度 5%→20%→50%→100%，和对照组跑至少 7 天，监控错误率、TTFT、成本、客诉，超阈值一键回滚到原流程。汇报时先讲全链路，再报四类数字和优化大头。',
    code: { file: 'Day180TraceStory.java', verified: true, run: 'java Day180TraceStory.java', src: `import java.util.*;

public class Day180TraceStory {
    record Span(String name, long ms) {}

    public static void main(String[] args) {
        List<Span> spans = List.of(
            new Span("auth", 1), new Span("session", 12), new Span("rewrite", 180),
            new Span("bm25", 35), new Span("vector", 48), new Span("rrf", 5),
            new Span("rerank", 65), new Span("context", 20), new Span("gateway.prefill", 343));
        long ttft = spans.stream().mapToLong(Span::ms).sum();
        long decode = 4508;
        System.out.println("TTFT=" + ttft + "ms total=" + (ttft + decode) + "ms");
        spans.stream().sorted((a, b) -> Long.compare(b.ms(), a.ms())).limit(3)
            .forEach(s -> System.out.printf("  %s %dms %.0f%%%n", s.name(), s.ms(), s.ms() * 100.0 / ttft));
        System.out.println("验收四类数据: 效果 intent=0.92 recall@5=0.86 | 体验 TTFT_P95=1.2s | 成本 0.012元/次 | 业务 人工工单-18%");
        System.out.println("灰度: 5% -> 20% -> 50% -> 100%，超阈值关开关回滚原流程");
    }
}
` },
    quiz: [
      { code: '下面哪一项不属于 AI 微创新验收必须拿出的四类数据？', opts: ['意图识别准确率 / 忠实度', 'TTFT P95 和错误率', '代码总行数'], ans: 2, explain: '验收看效果、体验、成本、业务四类数据，不看代码行数。' },
      { code: '按今天的 Trace，想把 TTFT 降下来，除了模型本身，最值得先动的是？', opts: ['查询改写（180ms，占 25%）：简单问题跳过或换更快的小模型', '落库（8ms）', 'JWT 校验（1ms）'], ans: 0, explain: '按占比优化：prefill 343ms、rewrite 180ms、rerank 65ms 是前三大头。' },
      { code: '面试官问"怎么证明你的 AI 优化有效"，最稳的回答顺序是？', opts: ['先讲评测集，再讲灰度对照，最后讲业务指标和回滚记录', '只说我感觉变快了', '只贴一张架构图'], ans: 0, explain: '评测集证明效果、灰度对照证明因果、业务指标证明价值，数据要能追溯到 README 和监控。' },
    ],
    recall: [['C 端 AI 微创新验收的四类数据？', '效果（准确率 / Recall / 忠实度）、体验（TTFT P95、错误率）、成本（单次请求费用、缓存命中率）、业务（工单量下降、转化率提升）。'], ['灰度发布怎么做、什么时候回滚？', '按用户 ID 哈希 5% → 20% → 50% → 100%，和对照组跑至少 7 天；错误率、TTFT P95、成本、客诉任一超阈值就关开关回滚原流程。'], ['1 分钟项目介绍必须包含什么？', '做了什么、架构分层、一个亮点、四类数据各一个数字，而且数据能在 README 和监控里找到出处。']],
    task: '<ol><li>运行代码，把 rewrite 改成 60ms，观察占比变化。</li><li>给你的 AI 微创新写一页验收表：四类指标各写基线、目标、埋点位置。</li><li>用 1 分钟版模板录音讲一遍项目，控制在 220 字以内。</li></ol>',
    ai: '你是大厂面试官。今天模拟 AI 微创新验收面：一次只问一个问题，先问四类数据（效果 / 体验 / 成本 / 业务）和灰度方案，再追问全链路、流式降级、多租户、安全、时延；答完指出漏洞并给更好的答法。不要直接背答案。',
    v: ['AI 微创新验收 = <b>四类数据</b>（效果 / 体验 / 成本 / 业务）+ 灰度对照 + 一键回滚；没有数据的项目不算战绩', '📊', '像给新药做临床试验：先小范围试（灰度 5%），对照旧药看疗效（业务指标），同时盯副作用（错误率 / 客诉），不对劲立刻停药（回滚开关）。', `<h4 class="vt">验收一页纸</h4><div class="cups"><div class="cup"><span class="cup-n">效果</span><i style="width:92%;--c:#3ecf8e"></i><em>intent 0.92 · recall@5 0.86</em></div><div class="cup"><span class="cup-n">体验</span><i style="width:75%;--c:#6c8cff"></i><em>TTFT P95 1.2s</em></div><div class="cup"><span class="cup-n">成本</span><i style="width:40%;--c:#f5b94a"></i><em>0.012 元/次</em></div><div class="cup"><span class="cup-n">业务</span><i style="width:82%;--c:#b18cff"></i><em>人工工单 -18%</em></div></div><h4 class="vt">TTFT 前三大头</h4><div class="steps"><div class="st"><b>1</b><span>gateway.prefill 343ms（48%）</span></div><div class="st"><b>2</b><span>rewrite 180ms（25%）</span></div><div class="st ok"><b>3</b><span>rerank 65ms（9%）→ 先优化这三个</span></div></div><div class="traps"><div class="trap ok"><code>灰度</code><b>5% → 20% → 50% → 100%</b><span>对照 7 天再全量</span></div><div class="trap"><code>回滚开关</code><b>错误率 / TTFT / 成本 / 客诉超阈值</b><span>一键退回原流程</span></div></div>`, [['小范围放量', '灰度发布', 'Feature flag'], ['最差体验水位', 'P95', '慢请求分位'], ['每请求费用', 'unit cost', '单次调用成本'], ['一键退回', 'kill switch', '降级开关']]],
  }),
};
