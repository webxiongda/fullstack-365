// Q2 Java + AI 主线新课程（第 18～23 周、第 26 周；第 159 天前端流式保留 v2 的 .mjs）。
// 本文件覆盖第 18～19 周；其余见 route-v3-q2-weeks-b/c/d.js。代码为 JDK 21 单文件，output 由 build-route-v3.js 实际运行回填。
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

const queue = (ranks, k) => {
  const m = new Map();
  ranks.forEach((id, i) => m.set(id, (m.get(id) || 0) + 1 / (60 + i + 1)));
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, k);
};

module.exports = {
  // ---------- W18 结构化输出与工具调用（Java 版）----------
  120: D({
    goal: '用 Java 在模型边界上校验结构化输出，校验失败把错误回传模型重试，避免“字段缺了/类型错了”直接落库',
    why: '模型输出不可信，Java 服务必须像校验表单一样校验模型返回；大厂面试会问“模型胡说八道时你怎么兜底”',
    terms: [['Structured Output', '把模型输出约束成固定字段和类型的 JSON'], ['JSON Schema', '描述字段名、类型、枚举、必填的契约'], ['校验重试', '校验失败把具体错误回给模型，让它改，最多 N 次'], ['DTO', '接模型输出的 Java record，不直接透传 Map'], ['人工兜底', '重试仍失败就转人工或返回确定性兜底']],
    body: `<h4>1. 为什么要在 Java 侧再校验一次</h4><p>模型可能把金额写成字符串、漏掉订单号、编造枚举值。前端和数据库不能信任它，必须用 DTO + 校验规则在<b>服务端边界</b>挡住。</p><h4>2. 校验失败怎么重试</h4><p>第一次让模型输出订单 JSON；Java 校验失败时，把字段错误（如 <code>amountFen must be integer</code>）作为下一轮消息发回去，最多重试 2 次；仍失败返回 <code>VALIDATION_ERROR</code> 并转人工。</p><h4>3. 代码里的做法</h4><p>今天用 record 定义 <code>Order</code>，解析 Map 后逐字段校验，打印合法/非法结果。真实 Spring AI 用 <code>BeanOutputConverter</code> 或 JSON Schema + Jackson 校验。</p>`,
    answer: '我在服务端用 DTO + JSON Schema 校验模型输出，字段或类型不对时把具体错误回传模型重试，最多 2 次；仍失败返回统一错误码并转人工兜底，绝不把未校验的 JSON 直接落库。',
    code: { file: 'Day120Schema.java', verified: true, run: 'java Day120Schema.java', src: `import java.util.*;

public class Day120Schema {
    record Order(String id, String currency, int amountFen) {}

    static List<String> validate(Map<String, String> raw) {
        List<String> errs = new ArrayList<>();
        if (!raw.getOrDefault("id", "").matches("[A-Z]\\\\d{4}")) errs.add("id must match [A-Z]\\\\d{4}");
        if (!Set.of("CNY", "USD").contains(raw.get("currency"))) errs.add("currency must be CNY or USD");
        try {
            int amount = Integer.parseInt(raw.getOrDefault("amountFen", "-1"));
            if (amount <= 0) errs.add("amountFen must be > 0");
        } catch (NumberFormatException e) {
            errs.add("amountFen must be integer");
        }
        return errs;
    }

    public static void main(String[] args) {
        var good = Map.of("id", "A1024", "currency", "CNY", "amountFen", "12900");
        var bad = Map.of("id", "x1", "currency", "EUR", "amountFen", "12.5");
        System.out.println("good -> " + validate(good));
        System.out.println("bad -> " + validate(bad));
        System.out.println("retry: 把 schema 错误回传模型，最多重试 2 次");
    }
}
` },
    quiz: [
      { code: '模型输出的金额字段变成 "12.5" 字符串，Java 服务应该？', opts: ['直接转 int', '校验失败并把错误回传模型重试', '忽略这个字段'], ans: 1, explain: '服务端边界必须校验；失败回传具体错误让模型修正，不能直接落库。' },
      { code: '校验重试最多几次比较合理？', opts: ['无限重试', '1～2 次后转人工/兜底', '永远不重试'], ans: 1, explain: '重试有成本，1～2 次仍失败要转人工或确定性兜底。' },
      { code: '为什么用 record DTO 而不是直接传 Map？', opts: ['字段和类型明确，便于校验和复用', 'Map 性能差', 'record 能自动调模型'], ans: 0, explain: 'DTO 把契约写进类型，边界清楚，测试和序列化都更稳。' },
    ],
    recall: [['结构化输出校验失败怎么处理？', '把具体字段错误回传模型重试，最多 2 次；仍失败返回错误码并转人工。'], ['为什么模型输出必须在 Java 侧校验？', '模型输出不可信，可能缺字段/类型错/编造枚举；服务端边界校验后才能落库或返回前端。']],
    task: '<ol><li>跑通今天代码，把 bad 里的 amountFen 改成 0，观察报错。</li><li>给 Order 再加一个 status 枚举校验（PAID / REFUNDED）。</li><li>写 3 行：校验失败时回传给模型的错误消息长什么样。</li></ol>',
    ai: '你是 Java + AI 面试官。我给你一段结构化输出校验代码（粘贴），一次问一个问题：为什么要在服务端校验、重试几次、失败怎么兜底、DTO 怎么设计。不要直接给答案。',
    v: ['结构化输出要在<b>Java 服务端边界</b>校验；失败回传错误重试，最多 2 次', '📐', '像快递入库：先扫码核对品名、数量、地址（Schema），不对就退回发货方改单，不能直接上架。', `<h4 class="vt">模型输出进业务前的三道门</h4><div class="gates"><div class="gt g-in"><b>解析</b>JSON → DTO<span>Jackson / record</span></div><div class="gt g-chk"><b>校验</b>字段/类型/枚举<span>Schema</span></div><div class="gt g-safe"><b>兜底</b>重试 2 次<span>失败转人工</span></div></div>`, [['固定结构输出', 'Structured Output', 'TS interface'], ['字段契约', 'JSON Schema', 'zod'], ['失败重试', 'retry', '表单重填'], ['边界校验', 'validation', '接口参数校验']]],
  }),
  121: D({
    goal: '说清 Tool Calling 的完整两轮调用链，并能在 Java 里模拟“模型选工具 → 执行 → 结果回填 → 模型总结”',
    why: 'Agent 的核心机制就是工具调用；面试必问“一次工具调用发了几次请求、参数怎么校验、结果怎么回传”',
    terms: [['Tool Calling', '模型返回“要调用哪个工具、参数是什么”，应用执行后再把结果发回模型'], ['tool_call', '模型输出里的结构化工具调用请求'], ['tool 消息', '工具执行结果回填给模型的消息'], ['工具白名单', '只允许模型调用注册过的工具'], ['两轮请求', '第一轮模型选工具，第二轮把结果给模型生成最终回答']],
    body: `<h4>1. 完整链路</h4><p>用户提问 → 模型返回 <code>tool_call(name, args)</code> → Java 校验参数、执行本地工具 → 把结果作为 <code>tool</code> 消息再次发给模型 → 模型生成最终回答。一次工具调用至少两轮模型请求。</p><h4>2. 为什么要工具白名单</h4><p>模型可能编造不存在的工具名。Java 侧维护 <code>Map&lt;String, Tool&gt;</code>，不认识的名字直接返回 <code>UNKNOWN_TOOL</code>，不能让异常冒泡。</p><h4>3. 代码里看什么</h4><p>今天的 <code>fakeLlm</code> 只做两件事：需要查订单就返回 <code>queryOrder</code>，否则返回 null 直接回答。看 <code>main</code> 里两轮消息怎么串起来。</p>`,
    answer: 'Tool Calling 是两轮请求：第一轮模型返回工具名和参数，我在 Java 侧用白名单和 Schema 校验后执行，把结果作为 tool 消息回传，第二轮模型生成最终回答；未知工具、超时和异常都回传结构化错误。',
    code: { file: 'Day121ToolCall.java', verified: true, run: 'java Day121ToolCall.java', src: `import java.util.*;

public class Day121ToolCall {
    record ToolCall(String name, Map<String, String> args) {}

    static ToolCall fakeLlm(String user) {
        return user.contains("订单") ? new ToolCall("queryOrder", Map.of("orderId", "A1024")) : null;
    }

    static String execute(ToolCall call) {
        if (!call.name().equals("queryOrder")) return "{\\"error\\":\\"UNKNOWN_TOOL\\"}";
        return "{\\"orderId\\":\\"" + call.args().get("orderId") + "\\",\\"status\\":\\"PAID\\"}";
    }

    public static void main(String[] args) {
        for (String user : List.of("帮我查订单 A1024", "今天天气怎么样")) {
            System.out.println("user: " + user);
            ToolCall call = fakeLlm(user);
            if (call == null) {
                System.out.println("assistant: 直接回答，不调用工具");
                continue;
            }
            System.out.println("assistant -> tool_call: " + call.name() + call.args());
            System.out.println("tool -> " + execute(call));
            System.out.println("assistant -> 第二轮汇总: 订单 A1024 已支付");
        }
    }
}
` },
    quiz: [
      { code: '一次 Tool Calling 通常需要几轮模型请求？', opts: ['1 轮', '2 轮：选工具 + 汇总结果', '不需要模型请求'], ans: 1, explain: '模型先返回工具调用，应用执行后再发一轮让模型生成最终回答。' },
      { code: '模型返回了没注册的工具名，Java 侧应该？', opts: ['直接执行反射调用', '返回 UNKNOWN_TOOL 错误给模型', '崩溃重启'], ans: 1, explain: '工具白名单挡住未知工具，错误结构化回传，不能任意执行。' },
      { code: '工具参数为什么要在 Java 侧校验？', opts: ['模型可能编造/类型错', '减少模型调用次数', '让日志更好看'], ans: 0, explain: '模型参数不可信，执行前必须校验。' },
    ],
    recall: [['Tool Calling 完整链路是哪几步？', '模型返回 tool_call → Java 校验并执行 → 结果作为 tool 消息回传 → 模型生成最终回答。'], ['未知工具名怎么处理？', '工具白名单拦截，返回 UNKNOWN_TOOL 结构化错误给模型，不执行。']],
    task: '<ol><li>运行代码，观察“查订单”和“普通问题”两条输出。</li><li>新增一个 <code>queryCoupon</code> 工具，让含“优惠券”的问题走它。</li><li>写出第二轮发给模型的消息包含哪些字段。</li></ol>',
    ai: '你是 Agent 面试官。请围绕 Tool Calling 一次问一个问题：两轮请求分别发什么、参数怎么校验、未知工具怎么办、结果太长怎么裁剪。不要直接给答案。',
    v: ['Tool Calling = 模型选工具 → Java 执行 → 结果回填 → 模型总结', '🛠', '像点外卖：顾客说想吃啥（模型选工具），后厨按单做（Java 执行），做好了再告诉顾客（结果回填）。', `<h4 class="vt">两轮请求</h4><div class="pipe"><div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>用户</b><span>查订单</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>模型</b><span>返回 tool_call</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#f5b94a">3</div><b>Java</b><span>白名单校验 + 执行</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#3ecf8e">4</div><b>模型</b><span>汇总回答</span></div></div>`, [['模型选工具', 'Tool Calling', '函数调用'], ['工具名单', 'registry', '路由表'], ['结果消息', 'tool message', '接口返回'], ['调用轮次', 'round', '请求次数']]],
  }),
  122: D({
    goal: '用 CompletableFuture 并行执行多个工具，单个工具超时/失败不影响其他结果，并合并成结构化返回',
    why: 'C 端聚合接口和 Agent 工具调用都怕串行等待；大厂面试必问 ComtableFuture、线程池和超时降级',
    terms: [['并行工具调用', '模型一轮返回多个 tool_call，Java 并行执行'], ['CompletableFuture', 'Java 异步编排，可组合多个异步任务'], ['线程池隔离', '不同下游用不同线程池，避免一个慢依赖拖垮全部'], ['超时降级', '单个工具超时返回兜底值，不阻塞整体'], ['错误回传', '失败工具的结果以错误结构交回模型']],
    body: `<h4>1. 为什么要并行</h4><p>查订单、查库存、查优惠券串行要 3 倍时间；并行后总耗时取决于最慢的那个。用 <code>CompletableFuture.supplyAsync</code> 提交到有界线程池，再按顺序 <code>get()</code> 汇总。</p><h4>2. 一个失败怎么办</h4><p>单个 future 抛 <code>ExecutionException</code> 时，只把这个工具标成 <code>ERROR</code>，其他结果照常返回；模型看到错误结果后可以重试或换工具。</p><h4>3. 生产坑</h4><p>不要用默认 <code>ForkJoinPool</code> 跑阻塞 IO；线程池要有界、命名、监控；每个下游设置单独超时。</p>`,
    answer: '多工具调用我用 CompletableFuture 提交到有界线程池并行执行，按工具顺序汇总；单个工具超时或异常只把该工具标成 ERROR 回传，不影响其他结果。线程池按下游隔离并设置超时，避免一个慢依赖拖垮整体。',
    code: { file: 'Day122Parallel.java', verified: true, run: 'java Day122Parallel.java', src: `import java.util.*;
import java.util.concurrent.*;

public class Day122Parallel {
    record ToolResult(String tool, String status, String data) {}

    static ToolResult call(String tool) {
        if (tool.equals("stock")) throw new RuntimeException("timeout");
        return new ToolResult(tool, "OK", tool + "-data");
    }

    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(3);
        List<String> tools = List.of("order", "stock", "coupon");
        List<Future<ToolResult>> futures = new ArrayList<>();
        for (String tool : tools) futures.add(pool.submit(() -> call(tool)));
        for (int i = 0; i < tools.size(); i++) {
            try {
                System.out.println(futures.get(i).get());
            } catch (ExecutionException e) {
                System.out.println(new ToolResult(tools.get(i), "ERROR", e.getCause().getMessage()));
            }
        }
        pool.shutdown();
    }
}
` },
    quiz: [
      { code: '并行调用 3 个工具，总耗时主要由什么决定？', opts: ['三者耗时之和', '最慢的那个工具', '最快那个'], ans: 1, explain: '并行后总耗时约等于最慢下游，除非有整体超时。' },
      { code: '一个工具超时，最合适的处理是？', opts: ['整个请求失败', '该工具返回 ERROR，其他结果照常汇总', '无限重试'], ans: 1, explain: '部分失败要隔离，错误结构化回传，让上层决定降级。' },
      { code: '为什么不用默认 ForkJoinPool 跑阻塞 IO？', opts: ['它会抢占公共线程，影响全应用', '它不支持 Future', '它只能跑 CPU 任务且无线程名'], ans: 0, explain: '阻塞 IO 会占满公共池；要用有界、可监控的业务线程池。' },
    ],
    recall: [['并行工具调用用什么 API，注意什么？', 'CompletableFuture.supplyAsync + 有界线程池；按顺序汇总，单工具失败隔离为 ERROR。'], ['为什么线程池要按下游隔离？', '避免一个慢依赖占满线程拖垮其他接口；不同下游可独立超时和扩容。']],
    task: '<ol><li>运行代码，给 stock 工具加一个 200ms 超时模拟。</li><li>把池大小改成 2，观察 3 个任务怎么排队。</li><li>口述：为什么不能用 Executors.newFixedThreadPool 无界队列。</li></ol>',
    ai: '你是 Java 并发面试官。一次只问一个问题：CompletableFuture 怎么编排、线程池参数怎么定、一个下游超时怎么办、怎么监控队列。不要直接给答案。',
    v: ['多个工具并行跑，<b>单个失败隔离成 ERROR</b>，不要让整单挂掉', '⚡', '像同时问三个柜台：一个柜台排队/关门，不影响另外两个的结果，最后把“没问到”的也如实记下来。', `<h4 class="vt">并行汇总</h4><div class="sock"><div class="sk-c">🧵 有界线程池</div><div class="sk-p"><div class="sk">order → OK</div><div class="sk future">stock → ERROR timeout</div><div class="sk">coupon → OK</div></div></div><div class="pair"><div class="box wrong"><b>❌ 串行 + 默认线程池</b>慢下游拖垮全部<br>线程占满</div><div class="box right"><b>✅ 并行 + 隔离 + 超时</b>单点失败只标 ERROR<br>其他结果可用</div></div>`, [['并行编排', 'CompletableFuture', 'Promise.all'], ['有界池', 'ThreadPoolExecutor', '连接池'], ['单点失败', 'ERROR 结果', '部分失败'], ['超时', 'timeout', 'AbortController']]],
  }),
  123: D({
    goal: '工具参数校验失败时，把具体错误回传模型，让模型在 2 次内自我修正，而不是直接抛 500',
    why: '模型第一次给的参数经常不对（金额为负、订单号格式错）；能否自愈是 Agent 工程能力的分水岭',
    terms: [['参数校验', '工具执行前检查必填、类型、范围、格式'], ['错误回传', '把校验错误作为 tool 结果交给模型，让它修正'], ['最大重试', '防止模型反复犯同一个错，通常 2 次'], ['自愈闭环', '校验 → 错误 → 修正 → 再校验'], ['兜底', '重试耗尽仍失败就转人工或返回明确失败']],
    body: `<h4>1. 为什么不能直接抛异常</h4><p>模型第一次参数错了是常态。如果直接 500，用户看到“系统异常”，模型也没机会修正。正确做法是把错误文本作为工具结果回传，模型看到 <code>amountFen must be > 0</code> 后会改。</p><h4>2. 重试要有上限</h4><p>模型可能反复给同一个错参数；设最大 2 次，仍失败就返回 <code>VALIDATION_ERROR</code>。每次重试都记录尝试次数，便于评测。</p><h4>3. 代码看 main</h4><p><code>fakeLlm</code> 第 1 次参数非法抛异常，第 2 次修正；循环最多 3 次。真实项目里异常文本就是回传给模型的 <code>tool</code> 消息。</p>`,
    answer: '工具参数先做 Schema 校验，失败不直接抛 500，而是把具体错误作为 tool 结果回传模型，让它修正；最多重试 2 次，仍失败返回统一错误码并转人工，同时记录重试次数用于评测。',
    code: { file: 'Day123Retry.java', verified: true, run: 'java Day123Retry.java', src: `public class Day123Retry {
    record Args(String orderId, int amountFen) {}

    static Args fakeLlm(int attempt) {
        if (attempt == 1) throw new IllegalArgumentException("amountFen must be > 0");
        return new Args("A1024", 12900);
    }

    public static void main(String[] args) {
        for (int attempt = 1; attempt <= 3; attempt++) {
            try {
                Args parsed = fakeLlm(attempt);
                System.out.println("attempt " + attempt + " -> OK " + parsed);
                break;
            } catch (IllegalArgumentException e) {
                System.out.println("attempt " + attempt + " -> INVALID: " + e.getMessage());
            }
        }
    }
}
` },
    quiz: [
      { code: '工具参数非法时，最合适的返回是？', opts: ['500 系统错误', '把字段错误作为 tool 结果回传模型', '静默忽略'], ans: 1, explain: '错误回传让模型有机会修正，同时用户看到的是可解释的失败。' },
      { code: '为什么重试要有上限？', opts: ['日志太多', '模型可能反复犯同一个错，消耗 token', 'Java 不支持无限循环'], ans: 1, explain: '没有上限会烧 token 且拖慢响应；2 次后转人工。' },
      { code: '重试次数应该记录到哪？', opts: ['只打印到控制台', '作为指标/trace 记录，用于评测和排障', '不记录'], ans: 1, explain: '重试次数是 Agent 质量指标，进入 Trace 便于定位模型或工具问题。' },
    ],
    recall: [['工具参数校验失败怎么让模型自愈？', '把具体字段错误作为 tool 消息回传，模型据此修正；最多重试 2 次，仍失败兜底。'], ['为什么要记录重试次数？', '它是评测指标，能发现模型或工具描述的问题；也用于成本与超时分析。']],
    task: '<ol><li>运行代码，观察两次尝试输出。</li><li>让 fakeLlm 第 1、2 次都失败，看循环在第 3 次停止。</li><li>把错误消息改成中文，思考模型是否能理解。</li></ol>',
    ai: '你是 Agent 工程师面试官。围绕“工具参数校验失败重试”一次问一个问题：错误怎么回传、重试几次、怎么防重复副作用、怎么记录指标。不要直接给答案。',
    v: ['参数错了把<b>具体错误回传模型</b>，让它自己改；最多 2 次，失败兜底', '🔁', '像填表被退回：窗口告诉你“金额必须大于 0”，你改完再交；改两次还错就找人工窗口。', `<h4 class="vt">自愈闭环</h4><div class="steps"><div class="st"><b>1</b><span>模型给参数</span></div><div class="st"><b>2</b><span>Schema 校验失败</span></div><div class="st"><b>3</b><span>错误回传 → 模型修正</span></div><div class="st ok"><b>4</b><span>通过，或 2 次后兜底</span></div></div>`, [['参数校验', 'Schema validation', '表单校验'], ['错误回传', 'tool error', '接口报错'], ['最大重试', 'max retries', '重试次数'], ['自愈', 'self-correction', '自动恢复']]],
  }),
  124: D({
    goal: '用 Java 计算一次模型调用的 token 与成本，说清输入/输出 token 价格不同、模型路由为什么能省 80% 费用',
    why: '140 万用户 C 端 AI 最现实的约束是成本；面试会问“怎么算一次请求多少钱、怎么降本”',
    terms: [['Token', '模型计费单位，约等于 0.5～1 个汉字或 4 个英文字符'], ['输入 token', '发给模型的 prompt 计入输入价格'], ['输出 token', '模型生成内容计入输出价格，通常更贵'], ['成本路由', '简单问题走便宜模型，复杂问题走旗舰模型'], ['用量表', '按模型/用户/功能记录 token 和费用，用于看板和配额']],
    body: `<h4>1. 成本怎么算</h4><p><code>费用 = 输入 token × 输入单价 / 1000 + 输出 token × 输出单价 / 1000</code>。不同模型单价差 10 倍以上，所以模型路由和上下文压缩是 C 端 AI 的生死线。</p><h4>2. 今天代码的结果</h4><p>同一个 800 输入 + 400 输出请求，便宜模型 1.0000、旗舰模型 8.0000，差 88%。真实项目要按租户/功能/模型记录用量，超预算熔断。</p><h4>3. 面试怎么讲</h4><p>先讲单位经济：单次成本 × 日调用量 × 30 天；再说控制手段：小模型路由、语义缓存、上下文压缩、输出长度限制。</p>`,
    answer: '成本按输入/输出 token 分别乘单价计算；同一个请求便宜模型和旗舰模型能差 88%。我在 Java 网关按模型、租户、功能记录 token 和费用，简单请求路由到小模型，加语义缓存和上下文压缩，超预算熔断。',
    code: { file: 'Day124Cost.java', verified: true, run: 'java Day124Cost.java', src: `public class Day124Cost {
    record Usage(String model, int inTok, int outTok, double inPrice, double outPrice) {}

    static double cost(Usage u) {
        return (u.inTok() * u.inPrice() + u.outTok() * u.outPrice()) / 1000.0;
    }

    public static void main(String[] args) {
        var cheap = new Usage("cheap", 800, 400, 0.5, 1.5);
        var flagship = new Usage("flagship", 800, 400, 4.0, 12.0);
        System.out.printf("cheap cost: %.4f%n", cost(cheap));
        System.out.printf("flagship cost: %.4f%n", cost(flagship));
        System.out.printf("saving: %.0f%%%n", (1 - cost(cheap) / cost(flagship)) * 100);
    }
}
` },
    quiz: [
      { code: '模型费用由哪两部分构成？', opts: ['只有输入 token', '输入 token × 输入单价 + 输出 token × 输出单价', '固定月费'], ans: 1, explain: '按 token 计费，输入和输出单价通常不同，输出更贵。' },
      { code: 'C 端 AI 降本最有效的手段之一是？', opts: ['把温度调高', '简单请求路由到便宜小模型 + 缓存', '增加上下文长度'], ans: 1, explain: '模型路由、语义缓存和上下文压缩都是直接降本手段。' },
      { code: '为什么要按租户/功能记录用量？', opts: ['方便写周报', '做成本看板、配额和熔断', '让日志更漂亮'], ans: 1, explain: '没有分账就不知道谁在烧钱，也无法做配额和预算熔断。' },
    ],
    recall: [['一次模型调用成本怎么算？', '输入 token × 输入单价 / 1000 + 输出 token × 输出单价 / 1000。'], ['C 端 AI 降本三个手段？', '模型路由（简单走小模型）、语义缓存、上下文压缩/限制输出。']],
    task: '<ol><li>运行代码，把调用量乘以 10 万，算出日成本。</li><li>假设 60% 请求路由到 cheap，重算平均成本。</li><li>写出你会记录的 5 个用量字段。</li></ol>',
    ai: '你是 AI 平台成本面试官。一次问一个问题：成本怎么归因、模型路由怎么选、缓存命中率怎么提升、预算熔断怎么做。不要直接给答案。',
    v: ['模型费用按 <b>输入/输出 token</b> 分开算；路由到小模型可省 80%+', '💰', '像打车：赶时间叫专车（旗舰），日常通勤坐地铁（小模型），月底账单差好几倍。', `<h4 class="vt">同一个请求的两种成本</h4><div class="cups"><div class="cup"><span class="cup-n">cheap</span><i style="width:12%;--c:#3ecf8e"></i><em>1.0 元/千次</em></div><div class="cup"><span class="cup-n">flagship</span><i style="width:95%;--c:#ff6b6b"></i><em>8.0 元/千次</em></div></div>`, [['计费单位', 'token', '流量字节'], ['输入价格', 'input price', '-'], ['输出价格', 'output price', '-'], ['成本路由', 'model routing', '按场景选服务'], ['用量表', 'usage meter', '埋点']]],
  }),

  // ---------- W19 模型网关（Java 版）----------
  127: D({
    goal: '用一个统一接口适配多家模型，业务代码只依赖接口，不关心厂商差异',
    why: '大厂 AI 平台都会做模型网关；面试问“怎么接入多家模型、怎么切换”，答“用适配器 + 统一契约”',
    terms: [['模型网关', '统一收口多模型接入、鉴权、重试、计费的一层'], ['适配器', '把各厂商不同的请求/响应转成统一格式'], ['统一契约', '所有模型都实现同一个 chat(messages) 接口'], ['厂商差异', '字段名、结束原因、流式格式不同'], ['可替换', '换模型不改业务代码，只改配置']],
    body: `<h4>1. 业务不应该认识厂商</h4><p>如果 Controller 里到处写 <code>if (provider == 通义)</code>，换模型要改一片代码。网关定义 <code>ModelClient.chat()</code>，每个厂商写一个实现类适配，业务只拿接口。</p><h4>2. 网关还要做什么</h4><p>鉴权、限流、超时、重试、Fallback、用量统计、敏感词、缓存都在这一层收口。业务层只关心“给我答案”。</p><h4>3. 代码映射</h4><p>今天用 Cheap/Flagship 两个实现模拟两家厂商，<code>call()</code> 只依赖 <code>Client</code> 接口。真实项目用 Spring AI 的 ChatClient + 多 Model 配置。</p>`,
    answer: '模型网关用适配器模式统一各家协议，业务只依赖统一的 chat 接口；重试、超时、Fallback、计费、限流都在网关收口，换模型只改配置不改业务代码。',
    code: { file: 'Day127Adapter.java', verified: true, run: 'java Day127Adapter.java', src: `public class Day127Adapter {
    interface Client { String chat(String prompt); }
    static class Cheap implements Client { public String chat(String p) { return "cheap:" + p.length(); } }
    static class Flagship implements Client { public String chat(String p) { return "flagship:" + p.length(); } }

    static String call(Client client, String prompt) {
        return "model=" + client.getClass().getSimpleName() + " reply=" + client.chat(prompt);
    }

    public static void main(String[] args) {
        System.out.println(call(new Cheap(), "你好"));
        System.out.println(call(new Flagship(), "帮我分析 140 万用户的缓存命中率"));
        System.out.println("contract: {model, messages, stream, tools} -> {content, usage, finish_reason}");
    }
}
` },
    quiz: [
      { code: '模型网关最核心的价值是？', opts: ['让模型更快', '统一多厂商接入和治理，业务不感知差异', '替代数据库'], ans: 1, explain: '网关收口接入、鉴权、重试、计费，业务只依赖统一接口。' },
      { code: '换模型时最理想的改动范围是？', opts: ['改 Controller 业务流程', '只改网关配置/适配器', '重写前端'], ans: 1, explain: '业务依赖接口，适配器隔离厂商差异。' },
      { code: '下面哪项不适合放网关层？', opts: ['限流', '用量统计', '业务订单状态机'], ans: 2, explain: '订单状态机是业务逻辑，不属于模型网关。' },
    ],
    recall: [['模型网关用什么模式隔离厂商差异？', '适配器模式 + 统一 chat 接口，业务不感知厂商字段和流式差异。'], ['网关层通常收口哪些能力？', '鉴权、限流、超时重试、Fallback、用量计费、缓存、安全。']],
    task: '<ol><li>运行代码，给 Client 加一个 stream() 方法，打印模拟流式。</li><li>写一张表：3 家厂商在 messages/stream/tool 字段上的差异。</li><li>画出业务 → 网关 → 模型的调用图。</li></ol>',
    ai: '你是 AI 平台面试官。一次问一个问题：多模型怎么适配、统一契约怎么定、流式怎么做、换模型怎么灰度。不要直接给答案。',
    v: ['业务只认<b>统一 chat 接口</b>，厂商差异收在适配器里', '🔌', '像万能转换插头：墙上的插座五花八门（厂商协议），你只需要一个标准插口（统一接口）。', `<h4 class="vt">网关收口</h4><div class="nest"><div class="nb n1"><div class="nl"><b>业务</b>只依赖 Chat 接口<i>不关心厂商</i></div><div class="nb n2"><div class="nl"><b>模型网关</b>鉴权 / 重试 / 计费 / 缓存<i>统一治理</i></div><div class="nb n3"><div class="nl"><b>适配器</b>厂商 A / B / C<i>协议转换</i></div></div></div></div></div>`, [['统一入口', 'model gateway', 'API Gateway'], ['协议转换', 'adapter', '适配层'], ['统一接口', 'ChatClient', '统一 SDK'], ['多厂商', 'providers', '多端']]],
  }),
  128: D({
    goal: '给模型调用设计超时、重试、指数退避，并说清哪些错误该重试、哪些绝不能重试',
    why: '模型 API 超时和 5xx 很常见；无脑重试会烧钱、放大故障，面试必问退避和重试边界',
    terms: [['超时', '单次调用最多等待时间，防止线程被卡死'], ['可重试错误', '网络超时、429 限流、502/503/504'], ['不可重试', '400 参数错、401/403 权限、业务拒绝'], ['指数退避', '每次等待时间翻倍，可加随机抖动'], ['最大次数', '重试上限，超过就降级/报错']],
    body: `<h4>1. 先分清错误类型</h4><p>429/5xx/超时可以重试；400/401/403/404 重试也不会成功。超时但下游可能已执行时，要靠幂等键确认，不能盲目重试。</p><h4>2. 退避怎么算</h4><p>第 i 次重试等待 <code>base × 2^i</code> 毫秒，加少量随机抖动避免惊群；同时设最大尝试次数和总超时。</p><h4>3. 代码输出</h4><p>前两次模拟 503，等待 100ms、200ms，第三次成功。真实代码把 <code>sleep</code> 加上，并限制总耗时。</p>`,
    answer: '只有超时、429 和 5xx 才重试，400/401/403 不重试；重试用指数退避加抖动，设最大次数和总超时。超时结果不确定时先靠幂等键确认，避免重复副作用。',
    code: { file: 'Day128Retry.java', verified: true, run: 'java Day128Retry.java', src: `public class Day128Retry {
    static int calls = 0;

    static String call() {
        calls++;
        if (calls < 3) throw new RuntimeException("503");
        return "ok";
    }

    public static void main(String[] args) {
        int base = 100, maxAttempts = 3;
        for (int i = 0; i < maxAttempts; i++) {
            try {
                System.out.println("attempt " + (i + 1) + " -> " + call());
                break;
            } catch (RuntimeException e) {
                int wait = base * (1 << i);
                System.out.println("attempt " + (i + 1) + " -> " + e.getMessage() + ", backoff=" + wait + "ms");
            }
        }
        System.out.println("total attempts=" + calls);
    }
}
` },
    quiz: [
      { code: '下面哪个错误适合重试？', opts: ['400 参数错', '503 服务暂不可用', '403 无权限'], ans: 1, explain: '503 是暂时性故障；400/403 重试也不会成功。' },
      { code: '指数退避第 3 次（i=2）的等待时间怎么算？', opts: ['base', 'base × 2^2', 'base + 2'], ans: 1, explain: '第 i 次（从 0 开始）等待 base × 2^i。' },
      { code: '超时但下游可能已执行，重试前应该？', opts: ['直接重试', '先靠幂等键确认', '把超时调大'], ans: 1, explain: '超时结果不确定，幂等键避免重复扣款/发券。' },
    ],
    recall: [['哪些错误可以重试，哪些不能？', '超时、429、5xx 可重试；400、401/403、404、业务拒绝不重试。'], ['指数退避公式和额外要求？', '等待 base × 2^i，加随机抖动；设最大次数和总超时。']],
    task: '<ol><li>运行代码，把 maxAttempts 改成 2，观察结果。</li><li>给等待加随机抖动范围 0～50ms，写出伪代码。</li><li>列出你业务里 3 个下游的超时和重试配置。</li></ol>',
    ai: '你是稳定性面试官。一次问一个问题：哪些错误重试、退避怎么算、超时后怎么防重复、重试预算怎么控。不要直接给答案。',
    v: ['只对<b>超时/429/5xx</b> 重试，指数退避 + 抖动 + 最大次数', '⏳', '像打电话：占线等几秒再拨（可重试），号码错了再拨一百次也没用（不可重试）。', `<h4 class="vt">重试决策</h4><div class="steps"><div class="st"><b>1</b><span>区分错误类型</span></div><div class="st"><b>2</b><span>可重试 → 退避等待</span></div><div class="st"><b>3</b><span>超时不确定 → 查幂等键</span></div><div class="st ok"><b>4</b><span>超过次数/总超时 → 降级</span></div></div>`, [['最多等多久', 'timeout', '请求超时'], ['再试一次', 'retry', '重试'], ['越等越久', 'backoff', '轮询退避'], ['重试上限', 'max attempts', '重试次数']]],
  }),
  129: D({
    goal: '按问题复杂度路由模型，并配置 Fallback：简单问题走便宜模型，复杂问题走旗舰，主模型挂了自动切换',
    why: '140 万用户不可能全走旗舰模型；面试会问“模型路由怎么选、Fallback 怎么做、哪些错误能切换”',
    terms: [['模型路由', '按任务类型/长度/难度选择不同模型'], ['Fallback', '主模型失败时切到备用模型'], ['复杂度判断', '先用规则或小模型分类，再路由'], ['成本/效果权衡', '简单任务小模型够用，复杂推理才用旗舰'], ['降级提示', '所有模型都失败时返回人工入口或缓存答案']],
    body: `<h4>1. 路由规则先简单后智能</h4><p>一开始用规则：长度超过阈值、包含“推理/方案/对比”走旗舰，其余走小模型；再按评测数据调整。路由错误比模型错误更常见，要打点记录。</p><h4>2. Fallback 只对可重试错误</h4><p>主模型超时/5xx 才切备用；400 参数错切了也没用。切换要记录原因和次数，避免主模型长期挂着却无人发现。</p><h4>3. 代码在做什么</h4><p>短问题路由 cheap，长问题路由 flagship；模拟 flagship 不可用时自动 fallback 到 cheap。</p>`,
    answer: '我按问题长度/意图规则先做模型路由，简单问题走小模型、复杂推理走旗舰；主模型超时或 5xx 时自动 Fallback 到备用模型，400/403 不切换。路由与 Fallback 都打点记录，并用评测集验证效果没变差。',
    code: { file: 'Day129Route.java', verified: true, run: 'java Day129Route.java', src: `public class Day129Route {
    static String route(String q) {
        return q.length() > 10 || q.contains("推理") ? "flagship" : "cheap";
    }

    static String call(String model, boolean fail) {
        if (fail) throw new RuntimeException(model + " unavailable");
        return model + " answer";
    }

    public static void main(String[] args) {
        for (String q : new String[]{"你好", "帮我推理一下 140 万用户缓存方案"}) {
            String model = route(q);
            try {
                System.out.println(q + " -> " + model + " -> " + call(model, model.equals("flagship")));
            } catch (RuntimeException e) {
                System.out.println(q + " -> fallback -> " + call("cheap", false));
            }
        }
    }
}
` },
    quiz: [
      { code: '简单问候类问题最适合路由到？', opts: ['旗舰模型', '便宜的小模型', '人工'], ans: 1, explain: '简单任务小模型足够，成本和延迟都更低。' },
      { code: '主模型返回 400 参数错误，应该 Fallback 吗？', opts: ['应该，所有错误都切', '不应该，切了也会 400', '应该无限重试'], ans: 1, explain: 'Fallback 只对超时/5xx；参数错要修请求。' },
      { code: '为什么要记录路由和 Fallback 次数？', opts: ['为了日志好看', '发现主模型长期故障、评估路由准确率', '减少 token'], ans: 1, explain: '没有埋点就不知道主模型挂了多久、路由有没有选错。' },
    ],
    recall: [['模型路由最开始的规则可以怎么定？', '按问题长度、关键词（推理/方案/对比）路由，简单走小模型，复杂走旗舰，再用评测调整。'], ['Fallback 对哪些错误生效？', '超时、429、5xx 等可重试错误；400/401/403 不切换。']],
    task: '<ol><li>运行代码，观察短问题和长问题走了哪个模型。</li><li>加一个“普通问题但 cheap 失败就降级人工”的分支。</li><li>写出你会打点的 3 个路由指标。</li></ol>',
    ai: '你是模型网关面试官。一次问一个问题：路由规则怎么定、Fallback 怎么防抖动、怎么验证路由没降低效果、成本降了多少。不要直接给答案。',
    v: ['简单问题走<b>小模型</b>，复杂推理走旗舰；主模型可重试错误才 Fallback', '🔀', '像医院分诊：感冒去普通门诊（小模型），疑难杂症去专家号（旗舰），专家停诊再转普通门诊。', `<h4 class="vt">路由 + Fallback</h4><div class="tree"><div class="tn top">问题<i>复杂度判断</i></div><div class="tk"><div class="tn">cheap<i>简单/短</i></div><div class="tn">flagship<i>推理/长</i></div></div></div><div class="pair"><div class="box wrong"><b>❌ 全部走旗舰</b>成本爆炸<br>延迟高</div><div class="box right"><b>✅ 路由 + Fallback</b>成本降 80%<br>主模型挂了自动切</div></div>`, [['挑模型', 'routing', '分流'], ['切备用', 'fallback', '兜底方案'], ['复杂判断', 'complexity', '分支条件'], ['降级', 'degrade', '降级页']]],
  }),
  130: D({
    goal: '用规范化 key 做语义缓存的前置版本：把高频重复问题命中缓存，既降成本又降延迟',
    why: 'C 端大量问题高度重复；面试会问“缓存命中率怎么算、怎么防脏数据、语义缓存和精确缓存区别”',
    terms: [['精确缓存', '问题文本完全一致才命中'], ['语义缓存', '问法不同但意思相近也能命中'], ['规范化', '去空格、标点、大小写后再做 key'], ['命中率', '命中次数 / 总请求数'], ['TTL', '缓存过期时间，兜底防止脏答案']],
    body: `<h4>1. 先做精确缓存，再做语义缓存</h4><p>高频 FAQ（怎么退款、营业时间）用规范化后的文本做 key 就能命中大部分；语义缓存要用 embedding + 阈值，成本和误命中风险更高，先别急。</p><h4>2. 缓存不能存什么</h4><p>用户私有订单、余额、实时库存不能按公共 key 缓存；带用户 ID/权限的数据要么不缓存，要么 key 加租户与权限版本。</p><h4>3. 代码结果</h4><p>“怎么退款？”和“ 怎么退款 ”规范化后是同一个 key，第二次命中；英文问法不同则 miss。</p>`,
    answer: '我先用规范化后的精确缓存覆盖高频 FAQ，key 去掉空格标点并设 TTL；语义缓存用 embedding 加相似度阈值，但要评估误命中。用户私有数据和实时数据不缓存或按租户隔离。指标看命中率、节省 token 和答案准确率。',
    code: { file: 'Day130Cache.java', verified: true, run: 'java Day130Cache.java', src: `import java.util.*;

public class Day130Cache {
    static Map<String, String> cache = new HashMap<>();
    static int hits = 0, misses = 0;

    static String normalize(String q) {
        return q.toLowerCase().replaceAll("[\\\\s\\\\p{Punct}，。？！]", "");
    }

    static String answer(String q) {
        String key = normalize(q);
        if (cache.containsKey(key)) {
            hits++;
            return "hit:" + cache.get(key);
        }
        misses++;
        cache.put(key, "answer-" + key.length());
        return "miss:" + cache.get(key);
    }

    public static void main(String[] args) {
        for (String q : new String[]{"怎么退款？", " 怎么退款 ", "HOW TO REFUND"})
            System.out.println(q + " -> " + answer(q));
        System.out.println("hits=" + hits + ", misses=" + misses);
    }
}
` },
    quiz: [
      { code: '精确缓存和语义缓存最大的区别是？', opts: ['语义缓存不需要模型', '语义缓存能命中意思相近但文字不同的问法', '精确缓存永久有效'], ans: 1, explain: '精确缓存 key 完全相同；语义缓存靠向量相似度。' },
      { code: '哪些数据不建议按公共 key 缓存？', opts: ['营业时间', '用户订单和余额', '退款政策'], ans: 1, explain: '私有/实时数据会越权或过期，必须按用户隔离或不缓存。' },
      { code: '缓存命中率怎么算？', opts: ['命中次数 / 总请求数', '总请求数 / 模型数', '缓存大小 / 内存'], ans: 0, explain: '命中率 = hits / (hits + misses)。' },
    ],
    recall: [['精确缓存和语义缓存分别适合什么？', '精确缓存适合高频 FAQ，规范化 key 即可；语义缓存适合问法多样但意图相同的问题，需要向量与阈值评估误命中。'], ['哪些数据不能按公共 key 缓存？', '用户私有、实时库存/余额、权限相关数据；必须按租户/用户隔离或不缓存。']],
    task: '<ol><li>运行代码，观察哪些问题命中缓存。</li><li>给 cache 加 TTL 字段（模拟过期时间），写出伪代码。</li><li>列出你业务里 5 个适合和 3 个不适合缓存的问题。</li></ol>',
    ai: '你是 AI 成本面试官。一次问一个问题：精确和语义缓存怎么选、命中率怎么提升、脏数据怎么防、语义缓存误命中怎么评估。不要直接给答案。',
    v: ['先做<b>规范化精确缓存</b>，再做语义缓存；私有数据不能公共缓存', '🗃', '像便利店常备问路答案：同样的问题直接指路（命中），不用每次都查地图（调模型）。', `<h4 class="vt">缓存命中</h4><div class="traps"><div class="trap ok"><code>怎么退款？</code><b>miss → 调模型</b><span>写入缓存</span></div><div class="trap ok"><code> 怎么退款 </code><b>hit</b><span>0 token</span></div><div class="trap"><code>HOW TO REFUND</code><b>miss</b><span>英文 key 不同</span></div></div>`, [['完全一样才命中', 'exact cache', 'Map key'], ['意思相近也能命中', 'semantic cache', '相似度搜索'], ['多久过期', 'TTL', '缓存有效期'], ['命中比例', 'hit rate', '缓存命中率']]],
  }),
  131: D({
    goal: '按用户做令牌桶限流和配额，防止单个用户/租户把模型预算打穿',
    why: '140 万用户的 AI 功能必须防刷；面试会问“令牌桶 vs 固定窗口、按用户还是按 IP、超限返回什么”',
    terms: [['令牌桶', '桶里放令牌，请求取一个，没有就拒绝或排队，按速率补充'], ['配额', '按天/月给用户或租户的 token/次数上限'], ['限流维度', '用户、租户、接口、模型分别限额'], ['超限返回', '429 + 友好文案 + 重试时间'], ['热 key 隔离', '大客户单独配额，避免挤占小客户']],
    body: `<h4>1. 为什么按用户限流</h4><p>只按 IP 会被代理绕过；只按全局限流会被单个大客户占满。至少按用户 + 租户 + 模型三层限额，危险接口单独配额。</p><h4>2. 令牌桶代码</h4><p>今天用简化版固定容量桶：每个用户 3 个令牌，用完返回 429。真实生产用 Redis Lua 做原子扣减，并设置补充速率。</p><h4>3. 超限体验</h4><p>返回 429 和明确文案（“今天额度用完了，明天再来/升级套餐”），不要报 500；监控按用户统计 429 比例。</p>`,
    answer: '我按用户、租户、模型三层做配额与令牌桶限流，Redis Lua 原子扣减，超限返回 429 和友好文案；大客户单独配额防止挤占。监控 429 比例、消耗速率和预算余额，接近阈值提前告警。',
    code: { file: 'Day131Quota.java', verified: true, run: 'java Day131Quota.java', src: `import java.util.*;

public class Day131Quota {
    static Map<String, Integer> tokens = new HashMap<>();
    static int capacity = 3;

    static boolean allow(String user) {
        int left = tokens.getOrDefault(user, capacity);
        if (left <= 0) return false;
        tokens.put(user, left - 1);
        return true;
    }

    public static void main(String[] args) {
        for (int i = 1; i <= 5; i++) System.out.println("req " + i + " -> " + (allow("u1") ? "allowed" : "429"));
        tokens.put("u2", capacity);
        System.out.println("u2 -> " + (allow("u2") ? "allowed" : "429"));
    }
}
` },
    quiz: [
      { code: '令牌桶和固定窗口相比的优势是？', opts: ['实现更复杂', '允许一定突发流量，长期速率可控', '不需要 Redis'], ans: 1, explain: '令牌桶按速率补充，可吸收短突发，比固定窗口平滑。' },
      { code: '超过配额最合适的 HTTP 状态码？', opts: ['500', '429', '404'], ans: 1, explain: '429 Too Many Requests，附重试时间和友好文案。' },
      { code: '只按 IP 限流为什么不够？', opts: ['IP 太短', '代理/ NAT 会共享 IP，且容易被换 IP 绕过', '模型不支持 IP'], ans: 1, explain: '要按用户/租户/接口等业务维度限流。' },
    ],
    recall: [['令牌桶限流的原理？', '桶按速率补充令牌，请求取令牌，没有就拒绝或排队；可吸收一定突发。'], ['AI 功能限流应该按哪些维度？', '用户、租户、接口、模型；大客户单独配额，危险工具单独限额。']],
    task: '<ol><li>运行代码，把 capacity 改成 5 再观察。</li><li>给不同用户设置不同 capacity（VIP 10，普通 3）。</li><li>写出 Redis Lua 令牌桶需要哪些 key 和字段。</li></ol>',
    ai: '你是 AI 平台面试官。一次问一个问题：令牌桶怎么实现、怎么按租户限流、429 怎么设计、怎么防止大客户挤占。不要直接给答案。',
    v: ['按<b>用户/租户/模型</b>限额，令牌桶防刷；超限返回 429 + 友好文案', '🪣', '像游乐园快速通行证：每人每天 3 次（桶），用完只能明天再来；VIP 有单独配额，不影响普通游客。', `<h4 class="vt">三层限流</h4><div class="gates"><div class="gt g-in"><b>用户</b>防刷<span>3 次/分钟</span></div><div class="gt g-chk"><b>租户</b>防挤占<span>单独配额</span></div><div class="gt g-safe"><b>模型</b>防成本<span>token 预算</span></div></div>`, [['令牌桶', 'token bucket', '限流器'], ['配额', 'quota', '额度'], ['超限', '429', '限流提示'], ['大客户隔离', 'tenant quota', '独立配额']]],
  }),
};
