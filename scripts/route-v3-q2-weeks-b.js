// Q2 Java + AI 主线：第 20～21 周（Embedding/向量检索、RAG 工程）Java 版。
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
  // ---------- W20 Embedding 与向量检索（Java 版）----------
  134: D({
    goal: '说清 Embedding 是什么，能用 Java 手算余弦、点积、欧氏距离，理解归一化后三者为什么等价',
    why: 'RAG 的召回质量从 Embedding 开始；YokeAgent 的知识库检索、语义缓存、长期记忆都靠"文本变向量、向量比相似"，面试必问"余弦和点积有什么区别"',
    terms: [['Embedding', '模型把一段文本变成一串固定长度的数字，意思相近的文本数字也相近'], ['维度', '向量里有多少个数字；越高表达越细，存储和计算也越贵'], ['余弦相似度', '只看两个向量的方向夹角，-1～1，越大越像，和长度无关'], ['点积', '对应位置相乘再相加；向量长度会影响结果'], ['归一化', '把向量长度缩放成 1，方向不变；之后点积就等于余弦']],
    body: `<h4>1. Embedding 是怎么来的</h4><p>Embedding 模型（如 OpenAI text-embedding-3、BGE-M3、通义 text-embedding-v3）也是 Transformer，但它不生成文字，而是把整段文本压成一个向量。训练时让"问题和答案""同义句"在空间里靠近、无关句子远离。所以"退款"和"退钱"会挨得很近，哪怕字面完全不一样。</p><p>今天代码先用手写的 4 维向量（宠物、金钱、情绪、时间）理解原理，真实模型的每一维没人能解释。</p><h4>2. 三种度量怎么算</h4><table><tr><th>度量</th><th>公式</th><th>前端类比</th></tr><tr><td>余弦 cos</td><td>dot(a,b) / (|a| × |b|)</td><td>只看方向像不像，不看句子长短</td></tr><tr><td>点积 dot</td><td>Σ a[i] × b[i]</td><td>乘法再求和，最快</td></tr><tr><td>欧氏距离 L2</td><td>√Σ (a[i] - b[i])²</td><td>两点直线距离，越小越像</td></tr></table><p><b>归一化后三者排序一致</b>：长度都变成 1，点积 = 余弦，L2² = 2 - 2 × cos。生产里向量都先归一化，用点积算得最快。</p><h4>3. 工程上的四个注意点</h4><ul><li><b>入库和查询必须用同一个模型版本</b>：换了模型，旧向量全部作废，要全量重算。</li><li><b>注意最大输入长度</b>：超过模型上限会被静默截断，后半段等于没入库，所以要先切片。</li><li><b>有的模型查询要加指令前缀</b>（如"为这个句子生成表示用于检索文档"），按模型文档来。</li><li><b>阈值在自己的数据上评测</b>：余弦 0.8 像不像没有通用标准，用评测集定。</li></ul><p>向量擅长"意思相近"，但对错误码、型号、专有名词这类要字面精确匹配的内容不敏感，所以后面还要加 BM25 关键词检索。</p>`,
    answer: 'Embedding 把文本变成固定长度向量，意思相近的向量也相近。余弦只看方向；点积和欧氏距离受长度影响，归一化后点积等于余弦、L2² = 2 - 2cos，三者排序一致，用点积最快。工程上入库和查询必须同一模型版本，换模型要全量重算，切片不能超过模型输入上限。',
    code: { file: 'Day134Embedding.java', verified: true, run: 'java Day134Embedding.java', src: `public class Day134Embedding {
    static double dot(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }

    static double norm(double[] a) { return Math.sqrt(dot(a, a)); }

    static double cos(double[] a, double[] b) { return dot(a, b) / (norm(a) * norm(b)); }

    static double l2(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) { double d = a[i] - b[i]; s += d * d; }
        return Math.sqrt(s);
    }

    static double[] normalize(double[] a) {
        double n = norm(a);
        double[] r = new double[a.length];
        for (int i = 0; i < a.length; i++) r[i] = a[i] / n;
        return r;
    }

    public static void main(String[] args) {
        // 4 维手写向量：宠物、金钱、情绪、时间
        double[] cat = {0.9, 0.1, 0.2, 0.0};
        double[] dog = {0.8, 0.1, 0.2, 0.1};
        double[] refund = {0.0, 0.9, 0.3, 0.4};
        double[] bigDog = {8.0, 1.0, 2.0, 1.0};
        System.out.printf("cos(猫,狗)=%.3f dot=%.3f l2=%.3f%n", cos(cat, dog), dot(cat, dog), l2(cat, dog));
        System.out.printf("cos(猫,退款)=%.3f%n", cos(cat, refund));
        System.out.printf("cos(猫,狗x10)=%.3f%n", cos(cat, bigDog));
        double[] nc = normalize(cat), nd = normalize(dog);
        System.out.printf("归一化后 dot=%.3f l2=%.3f%n", dot(nc, nd), l2(nc, nd));
        System.out.printf("dot 与 cos 差=%.3f%n", Math.abs(dot(nc, nd) - cos(cat, dog)));
    }
}
` },
    quiz: [
      { code: '余弦相似度只关心两个向量的什么？', opts: ['长度', '方向夹角', '元素个数'], ans: 1, explain: '余弦除以了两个向量的长度，只看方向；长度变化不影响余弦。' },
      { code: '把狗向量整体放大 10 倍，cos(猫, 狗) 会怎样？', opts: ['变成 10 倍', '不变', '变成 1/10'], ans: 1, explain: '方向没变，余弦只看方向；但点积会变成 10 倍，所以点积要先归一化。' },
      { code: '向量归一化之后，点积和余弦的关系是？', opts: ['点积等于余弦', '点积是余弦的平方', '两者没有关系'], ans: 0, explain: '长度都变成 1，dot = cos；L2² = 2 - 2cos，排序也一致。' },
    ],
    recall: [['余弦、点积、欧氏距离有什么区别和联系？', '余弦只看方向；点积和 L2 受长度影响。归一化后点积 = 余弦、L2² = 2 - 2cos，排序一致，用点积最快。'], ['Embedding 工程上有哪些坑？', '入库和查询用同一模型版本，换模型全量重算；先切片避免超过输入上限；有的模型查询要加指令前缀；阈值在自己数据上评测。']],
    task: '<ol><li>运行代码，把 cat 向量改成 {0.1, 0.9, 0.2, 0}，观察它更像"退款"还是"狗"。</li><li>把 dog 放大 10 倍，对比 cos 和 dot 的变化。</li><li>用一句话写出：为什么向量检索还需要 BM25。</li></ol>',
    ai: '你是 RAG 面试官。一次问一个问题：Embedding 怎么训练、余弦和点积区别、归一化后为什么等价、换模型要做什么、为什么还要 BM25。不要直接给答案。',
    v: ['Embedding 把意思变成坐标；<b>归一化后点积 = 余弦</b>，排序最快', '🧭', '像地图上的坐标：意思相近的词离得近（猫和狗），无关的离得远（猫和退款）。', `<h4 class="vt">文本 → 向量 → 比距离</h4><div class="pipe"><div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>文本</b><span>"怎么退款"</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>Embedding</b><span>[0.12, -0.33, ...]</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#3ecf8e">3</div><b>比相似度</b><span>cos / dot / L2</span></div></div><div class="pair"><div class="box wrong"><b>❌ 没归一化就比点积</b>长向量分数虚高<br>排序被长度带偏</div><div class="box right"><b>✅ 先归一化</b>点积 = 余弦<br>L2 排序也一致</div></div>`, [['向量', 'Embedding', '对象转数组'], ['方向相似', 'cosine', '字符串相似度'], ['对应相乘', 'dot product', '数组内积'], ['缩放成长度 1', 'normalize', '单位化']]],
  }),
  135: D({
    goal: '讲清 pgvector 怎么存向量、HNSW 和 IVFFlat 两种索引的原理和取舍，会写建表、建索引和检索 SQL',
    why: '向量一多暴力扫描就扛不住，近似索引是向量检索的核心；YokeAgent 要在 pgvector 上建 HNSW，面试必问"HNSW 和 IVFFlat 怎么选、参数怎么调"',
    terms: [['pgvector', 'PostgreSQL 的向量扩展，加了 vector 类型、距离运算符和向量索引'], ['ANN 近似最近邻', '不保证找到最准的前 k 个，但快几十上百倍；用召回率衡量找对了多少'], ['IVFFlat', '先把向量聚类成 lists 个桶，查询时只扫离问题最近的 probes 个桶'], ['HNSW', '把向量连成多层近邻图，查询时从入口沿着边往更近的点走'], ['ef_search', 'HNSW 查询时的候选队列大小，越大越准越慢']],
    body: `<h4>1. 数据量小直接扫，大了再建索引</h4><p>几万条以内暴力扫描（顺序算距离）就够快；百万级必须上 ANN 索引。今天代码用 2 个桶的 IVFFlat 模拟：<code>probes=1</code> 只扫最近的桶，边界上的好结果会漏；<code>probes=2</code> 扫全部桶，召回变满但扫描数翻倍。</p><h4>2. pgvector 基本写法（以 0.8 为准）</h4><pre>CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE chunks (
  id BIGSERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  content TEXT,
  embedding vector(1024),
  embedding_model TEXT
);
-- 余弦距离用 vector_cosine_ops，点积 vector_ip_ops，欧氏 vector_l2_ops
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
SET hnsw.ef_search = 100;
SELECT id, content FROM chunks
  WHERE tenant_id = 'acme'
  ORDER BY embedding &lt;=&gt; $1 LIMIT 5;</pre><h4>3. HNSW 和 IVFFlat 怎么选</h4><table><tr><th>维度</th><th>HNSW</th><th>IVFFlat</th></tr><tr><td>结构</td><td>多层近邻图，贪心搜索</td><td>k-means 分桶，扫 probes 个桶</td></tr><tr><td>召回/速度</td><td>更高更快</td><td>依赖 probes，边界可能漏</td></tr><tr><td>建索引</td><td>慢、占内存，可边写边建</td><td>快、省内存，但表里要先有数据</td></tr><tr><td>适合</td><td>默认选择、在线写入多</td><td>数据分布稳定、内存紧张</td></tr></table><p>三个参数：<code>m</code> 每个点的边数（召回和内存）、<code>ef_construction</code> 建索引候选数（图质量和时间）、<code>ef_search</code> 查询候选数（可在线调，越大越准越慢）。</p><h4>4. 租户过滤的坑</h4><p>HNSW 会先取 <code>ef_search</code> 个候选再过滤 <code>WHERE tenant_id</code>，小租户可能过滤后结果不够甚至 0 条。解决：开 pgvector 0.8 的 <code>iterative_scan</code>、调大 <code>ef_search</code>、按租户分区或建部分索引，极小租户直接暴力扫描。</p>`,
    answer: '小数据量暴力扫描，大了建 ANN 索引。默认选 HNSW：多层近邻图，召回高查询快可边写边建，代价是建索引慢占内存；IVFFlat 建得快省内存但要先有数据、分布变了要重建。参数 m 和 ef_construction 影响图质量，ef_search 查询时可调。租户过滤要前置，或用 iterative_scan、分区、部分索引避免结果不足。',
    code: { file: 'Day135Ann.java', verified: true, run: 'java Day135Ann.java', src: `import java.util.*;

public class Day135Ann {
    record Pt(String id, double x) {}

    public static void main(String[] args) {
        List<Pt> pts = List.of(
            new Pt("a", 3.5), new Pt("b", 4.0), new Pt("c", 4.2),
            new Pt("d", 4.4), new Pt("e", 4.5), new Pt("f", 5.0), new Pt("g", 5.2));
        double split = 4.3; // 两个桶：x < 4.3 和 x >= 4.3
        double query = 4.25;
        List<Pt> truth = new ArrayList<>(pts);
        truth.sort(Comparator.comparingDouble(p -> Math.abs(p.x() - query)));
        Set<String> gold = Set.of(truth.get(0).id(), truth.get(1).id(), truth.get(2).id());
        System.out.println("truth top3=" + new TreeSet<>(gold));

        for (int probes = 1; probes <= 2; probes++) {
            List<Pt> cand = new ArrayList<>();
            for (Pt p : pts) {
                int bucket = p.x() < split ? 0 : 1;
                boolean nearBucket = bucket == (query < split ? 0 : 1);
                if (probes == 2 || nearBucket) cand.add(p);
            }
            cand.sort(Comparator.comparingDouble(p -> Math.abs(p.x() - query)));
            List<String> top3 = cand.subList(0, Math.min(3, cand.size())).stream().map(Pt::id).toList();
            long hit = top3.stream().filter(gold::contains).count();
            System.out.printf("probes=%d scanned=%d top3=%s recall=%.2f%n", probes, cand.size(), top3, hit / 3.0);
        }
    }
}
` },
    quiz: [
      { code: '今天代码里 probes 从 1 改成 2，发生了什么？', opts: ['recall 不变，扫描数不变', 'recall 提高，扫描数增加', 'recall 降低，扫描数增加'], ans: 1, explain: 'probes=1 只扫最近的桶漏了边界结果；probes=2 扫两个桶，召回变满但扫描数翻倍。' },
      { code: '线上 HNSW 召回不够，想不重建索引就提升，调哪个？', opts: ['m', 'ef_construction', 'hnsw.ef_search'], ans: 2, explain: 'ef_search 是查询时候选队列大小，可在线调大提升召回，代价是更慢。' },
      { code: '建索引用的是 vector_cosine_ops，查询却用 <->（欧氏距离）会怎样？', opts: ['照样走 HNSW 索引', '走不了这个索引，可能退化成顺序扫描', '结果一定错'], ans: 1, explain: '索引运算符要和查询运算符匹配；余弦索引用 <=>，点积用 <#>，L2 用 <->。' },
    ],
    recall: [['HNSW 和 IVFFlat 的原理和取舍？', 'IVFFlat 是 k-means 分桶扫 probes 个桶，建得快省内存，但要先有数据、分布变了要重建；HNSW 是多层近邻图贪心搜索，召回和速度更好，建得慢占内存，可边写边建。'], ['HNSW 三个参数分别影响什么？', 'm 每个点边数影响召回和内存；ef_construction 建索引候选数影响图质量和时间；ef_search 查询候选数可在线调。'], ['向量检索加租户过滤有什么坑？', 'HNSW 先取候选再过滤，小租户可能结果不足；用 iterative_scan、调大 ef_search、按租户分区或部分索引。']],
    task: '<ol><li>运行代码，把 split 改成 4.0 再观察 probes=1 的 recall。</li><li>写出 HNSW 建表建索引 SQL，并标出余弦距离用哪个运算符。</li><li>用 3 行写出：为什么多租户知识库不能只靠后置过滤。</li></ol>',
    ai: '你是向量数据库面试官。一次问一个问题：HNSW 和 IVFFlat 怎么选、三个参数怎么调、租户过滤有什么坑、pgvector 和专用向量库怎么选。不要直接给答案。',
    v: ['数据少直接扫；数据多建 <b>ANN 索引</b>，默认选 HNSW，参数可在线调', '🗂', '像图书馆找书：暴力扫描是一本本翻（慢但全）；IVFFlat 是按区域分书架，只翻最近两个；HNSW 是每本书都有"相似书"路标，顺着走。', `<h4 class="vt">查询时发生什么</h4><div class="gates"><div class="gt g-in"><b>问题向量</b>算距离<span>query</span></div><div class="gt g-chk"><b>找最近桶 / 走图</b>probes / ef_search<span>近似候选</span></div><div class="gt g-safe"><b>取 Top-K</b>再过滤租户<span>结果返回</span></div></div><div class="pair"><div class="box wrong"><b>❌ 先取 Top-K 再过滤租户</b>别家数据占位<br>过滤后结果不够</div><div class="box right"><b>✅ 租户条件前置</b>分区 / 部分索引<br>小租户暴力扫</div></div>`, [['近似最近邻', 'ANN', '模糊搜索'], ['分桶索引', 'IVFFlat', '按目录分区'], ['多层近邻图', 'HNSW', '跳表 + 导航'], ['查询候选数', 'ef_search', '搜索深度']]],
  }),
  136: D({
    goal: '写出 BM25 公式并解释 IDF、词频饱和、长度惩罚，知道中文全文检索要先分词',
    why: '向量检索对错误码、型号、人名这类要"字面精确"的查询很弱，BM25 是补上这块的标准方案；面试常让你手推 BM25',
    terms: [['BM25', '经典的关键词相关度打分公式，Elasticsearch / Lucene 的默认算法'], ['TF 词频', '词在这篇文档里出现几次，越多越相关，但有上限'], ['IDF 逆文档频率', '词在多少篇文档里出现过；越少见越值钱，"的""是"几乎不值钱'], ['k1 / b', 'k1 控制词频多快饱和（常用 1.2～2.0），b 控制长文档惩罚（常用 0.75）'], ['分词', '把句子切成词；英文按空格，中文要分词器或按字切 n-gram']],
    body: `<h4>1. 公式拆开看</h4><pre>score(D, Q) = Σ IDF(t) × tf × (k1 + 1) / (tf + k1 × (1 - b + b × |D| / avgdl))
IDF(t) = ln(1 + (N - n + 0.5) / (n + 0.5))</pre><ul><li><b>IDF</b>：今天的例子里 <code>err</code>、<code>4031</code> 只出现在少数文档，IDF 高，一个词就能把相关文档顶到前面。</li><li><b>词频饱和</b>：tf 从 1 到 2 分数涨得多，从 10 到 20 几乎不涨，重复刷词没用。</li><li><b>长度惩罚</b>：文档比平均长度长，同样的 tf 得分被压低，避免长文档占便宜。</li></ul><h4>2. 中文要先分词</h4><p>英文按空格切就行；中文没有空格，要么用 jieba / zhparser / pg_jieba 分词，要么按相邻两个字切 bigram（今天代码用的方式，简单但索引会变大）。错误码、版本号要整体保留，不能拆碎。</p><h4>3. BM25 和向量检索互补</h4><table><tr><th>查询</th><th>向量检索</th><th>BM25</th></tr><tr><td>"怎么把钱退回来"</td><td>强（语义相近）</td><td>弱（字面不重合）</td></tr><tr><td>"ERR-4031 怎么处理"</td><td>弱（编号不敏感）</td><td>强（编号精确命中）</td></tr></table><p>PostgreSQL 自带全文检索的 <code>ts_rank</code> 没有 IDF，不区分稀有词和常见词；要 BM25 效果通常上 Elasticsearch / OpenSearch，或者自己在应用层算。</p>`,
    answer: 'BM25 由三部分组成：IDF 让稀有词更值钱，饱和词频由 k1 控制避免刷词，长度修正由 b 控制惩罚长文档，对所有查询词求和。它只认字不认意思，对错误码、型号、人名很准，正好和向量检索互补。中文要先分词，错误码版本号要整体保留。',
    code: { file: 'Day136Bm25.java', verified: true, run: 'java Day136Bm25.java', src: `import java.util.*;

public class Day136Bm25 {
    static List<String> tokenize(String s) {
        List<String> out = new ArrayList<>();
        StringBuilder ascii = new StringBuilder();
        StringBuilder cjk = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c < 128 && Character.isLetterOrDigit(c)) {
                ascii.append(Character.toLowerCase(c));
                if (cjk.length() > 0) { addBigrams(cjk.toString(), out); cjk.setLength(0); }
            } else if (c >= 0x4e00 && c <= 0x9fff) {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                cjk.append(c);
            } else {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                if (cjk.length() > 0) { addBigrams(cjk.toString(), out); cjk.setLength(0); }
            }
        }
        if (ascii.length() > 0) out.add(ascii.toString());
        if (cjk.length() > 0) addBigrams(cjk.toString(), out);
        return out;
    }

    static void addBigrams(String s, List<String> out) {
        if (s.length() == 1) { out.add(s); return; }
        for (int i = 0; i < s.length() - 1; i++) out.add(s.substring(i, i + 2));
    }

    public static void main(String[] args) {
        List<String> docs = List.of(
            "ERR-4031 报错：先检查 API Key 是否过期",
            "退款申请提交后 1 到 3 个工作日到账",
            "ERR-4031 处理步骤：重新生成 API Key 再重试",
            "发票怎么开：电子发票 3 个工作日开出");
        List<List<String>> toks = docs.stream().map(Day136Bm25::tokenize).toList();
        List<String> q = tokenize("ERR-4031 怎么处理");
        System.out.println("query tokens=" + q);
        double k1 = 1.2, b = 0.75, avgdl = toks.stream().mapToInt(List::size).average().orElse(1);
        int N = docs.size();
        List<double[]> scored = new ArrayList<>();
        for (int i = 0; i < N; i++) {
            double score = 0;
            Map<String, Integer> tf = new HashMap<>();
            for (String t : toks.get(i)) tf.merge(t, 1, Integer::sum);
            for (String term : new HashSet<>(q)) {
                int n = 0;
                for (List<String> d : toks) if (d.contains(term)) n++;
                if (n == 0) continue;
                double idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
                int f = tf.getOrDefault(term, 0);
                if (f == 0) continue;
                double len = toks.get(i).size();
                score += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * len / avgdl));
            }
            scored.add(new double[]{i, score});
        }
        scored.sort((x, y) -> Double.compare(y[1], x[1]));
        for (int i = 0; i < 2; i++) System.out.printf("doc%d score=%.2f%n", (int) scored.get(i)[0], scored.get(i)[1]);
    }
}
` },
    quiz: [
      { code: '查询 "ERR-4031 怎么处理"，按今天的分词规则，token 里包含？', opts: ['err-4031 整体', 'err、4031、怎么、么处、处理', '每个汉字单独'], ans: 1, explain: '英文数字按非字母数字切开并转小写，中文按相邻两字 bigram。' },
      { code: 'BM25 公式里 b 设为 0 会怎样？', opts: ['不考虑文档长度，长短文档一视同仁', '词频不再饱和', 'IDF 失效'], ans: 0, explain: 'b 控制长度归一化强度；b=0 时完全不做长度惩罚。' },
      { code: '下面哪类查询 BM25 比向量检索更靠谱？', opts: ['"怎么把钱要回来"', '"错误码 ERR-4031 是什么意思"', '"我想退款"'], ans: 1, explain: 'BM25 对错误码、型号、专有名词这类字面精确匹配更准；语义相近的问法向量更强。' },
    ],
    recall: [['BM25 由哪几部分组成？', 'IDF（稀有词更值钱）× 饱和词频（k1 控制）× 长度修正（b 控制），对所有查询词求和。'], ['为什么向量检索之外还需要 BM25？', '向量对错误码、型号、人名这类字面精确匹配不敏感；BM25 只认字，这类查询很准，两者互补。'], ['中文全文检索怎么做？', '先分词：jieba / zhparser / pg_jieba，或按字切 bigram；错误码、版本号要整体保留。']],
    task: '<ol><li>运行代码，把查询改成"退款多久到账"，观察 top2 变成哪两篇。</li><li>把 k1 改成 0.1 和 10，观察分数变化。</li><li>写出 BM25 三个部分各自解决什么问题。</li></ol>',
    ai: '你是搜索 / RAG 面试官。一次问一个问题：BM25 公式每一项含义、为什么需要 IDF、中文怎么分词、BM25 和向量怎么互补。不要直接给答案。',
    v: ['BM25 只认<b>字</b>：稀有词值钱 + 词频有上限 + 长文档扣分，补上向量不擅长的精确匹配', '🔍', '像图书馆查索引：越少见的词越能锁定书（IDF）；同一词出现十次和二十次差别不大（饱和）；长书不占便宜（长度惩罚）。', `<h4 class="vt">BM25 的三块拼图</h4><div class="steps"><div class="st"><b>1</b><span>分词：英文按符号切，中文切 bigram</span></div><div class="st"><b>2</b><span>IDF：越少见的词分越高</span></div><div class="st"><b>3</b><span>tf 饱和 + 长度惩罚：刷词没用</span></div><div class="st ok"><b>4</b><span>按总分排序，和向量结果融合</span></div></div><div class="pair"><div class="box wrong"><b>❌ 只靠向量</b>"ERR-4031" 字面不敏感<br>可能排到后面</div><div class="box right"><b>✅ 向量 + BM25</b>语义和精确各管一段<br>再用 RRF 合并</div></div>`, [['关键词打分', 'BM25', '搜索排序'], ['词越少越值钱', 'IDF', '热词降权'], ['出现次数上限', 'tf saturation', '防刷量'], ['长文档惩罚', 'length norm', '按长度归一']]],
  }),
  137: D({
    goal: '用 RRF 把向量检索和关键词检索的结果融合起来，说清为什么不能直接把两种分数相加',
    why: '混合检索是生产级 RAG 的标配，也是 M20 的验收项；面试官常问"两路分数量纲不同怎么融合"，RRF 是最稳的标准答案',
    terms: [['混合检索', '同一个问题同时走向量和关键词两路召回，再合并成一个排序'], ['多路召回', '向量、BM25、标题匹配、FAQ 库各取 top N 再融合'], ['RRF', '倒数排名融合：每一路排第 r 名贡献 1/(k+r) 分，只看名次'], ['k 常数', 'RRF 里的平滑参数，论文里用 60；越大名次之间差距越小'], ['量纲', '分数的单位和范围；余弦在 -1～1，BM25 没有上限，不能直接比']],
    body: `<h4>1. 为什么不能直接把分数相加</h4><p>向量余弦挤在 0～1，BM25 分数可以是十几甚至几十，直接加权会被 BM25 完全主导；用 min-max 归一化又依赖每次查询的最大最小值，某个文档在向量路排最后会被压成 0，信息全丢。RRF 只看名次，不用调权重也不用归一化。</p><h4>2. RRF 公式</h4><pre>RRF(d) = Σ 1 / (k + rank_i(d))</pre><p>rank 从 1 开始；没出现在某一路的文档这一路贡献 0。k 常用 60，越大名次之间差距越小，更看重"两路都出现"而不是"某一路第一"。</p><h4>3. 工程注意点</h4><ul><li>两路各取 20～50 条并发查，注意过滤条件必须一致（同一租户、同一知识库）。</li><li>记录每条结果来自哪一路、原名次，方便排查和评测。</li><li>RRF 分数只用来排序，<b>不能拿来判断"没找到"</b>：它只反映名次不反映相关度，阈值要用 Rerank 分数或原始相似度。</li></ul>`,
    answer: '两路检索分数量纲不同：余弦在 0～1，BM25 没有上限，直接加权会被 BM25 主导，min-max 归一化又受每次查询极值影响。RRF 只看名次：每一路排第 r 名贡献 1/(k+r)，k 常用 60，两路都靠前的文档自然得分最高，不用调权重，也不用归一化。',
    code: { file: 'Day137Rrf.java', verified: true, run: 'java Day137Rrf.java', src: `import java.util.*;

public class Day137Rrf {
    static Map<String, Double> rrf(List<String>... lists) {
        Map<String, Double> score = new HashMap<>();
        double k = 60;
        for (List<String> list : lists) {
            for (int i = 0; i < list.size(); i++) {
                score.merge(list.get(i), 1.0 / (k + i + 1), Double::sum);
            }
        }
        return score;
    }

    public static void main(String[] args) {
        List<String> vec = List.of("d7", "d2", "d3", "d4", "d1");
        List<String> bm25 = List.of("d1", "d4", "d7", "d8", "d3");
        Map<String, Double> fused = rrf(vec, bm25);
        List<Map.Entry<String, Double>> top = new ArrayList<>(fused.entrySet());
        top.sort((a, b) -> Double.compare(b.getValue(), a.getValue()));
        System.out.println("原始分数相加: d1 0.95+12.0=12.95, d7 0.99+6.0=6.99 -> d1 第一");
        for (int i = 0; i < 3; i++) {
            Map.Entry<String, Double> e = top.get(i);
            System.out.printf("rrf #%d %s %.5f%n", i + 1, e.getKey(), e.getValue());
        }
        System.out.println("d7 向量第 1 + BM25 第 3 = " + String.format("%.5f", fused.get("d7")));
        System.out.println("d1 向量第 5 + BM25 第 1 = " + String.format("%.5f", fused.get("d1")));
    }
}
` },
    quiz: [
      { code: 'd7 向量第 1、BM25 第 3；d1 向量第 5、BM25 第 1，k=60，谁排第一？', opts: ['d1', 'd7', '并列'], ans: 1, explain: 'd7 = 1/61 + 1/63 = 0.0323；d1 = 1/65 + 1/61 = 0.0318；d7 略高。' },
      { code: '直接按原始分数 0.5 / 0.5 加权，为什么 BM25 会主导？', opts: ['BM25 更准', 'BM25 分数量级远大于余弦，权重不起作用', '向量检索没开启'], ans: 1, explain: '量纲不同，BM25 十几分乘 0.5 仍远大于余弦的 0.5，相当于只听了 BM25。' },
      { code: '混合检索能不能用 RRF 分数 < 0.02 判断"没找到相关内容"？', opts: ['能', '不能，RRF 只反映名次，阈值要用 Rerank 或原始相似度', '只有 k=60 时能'], ans: 1, explain: 'RRF 分数只和名次有关，和实际相关度无关，不能当阈值。' },
    ],
    recall: [['为什么混合检索不直接把两种分数相加？', '量纲不同：余弦挤在 0～1，BM25 没有上限，直接加权被 BM25 主导；min-max 依赖每次查询极值，不稳定。'], ['RRF 怎么算？k 有什么作用？', '每一路排第 r 名贡献 1/(k+r)，对所有路求和；k 常用 60，越大名次差距越小，更看重多路都出现。'], ['混合检索的工程注意点？', '两路各取 20～50 条并发查询；过滤条件一致；记录来源和名次；RRF 分数只排序不做阈值。']],
    task: '<ol><li>运行代码，把 k 改成 1 观察 d7 和 d1 的差距。</li><li>把 d1 从向量列表里删掉，再跑一次看排名。</li><li>写出 RRF 为什么不需要归一化。</li></ol>',
    ai: '你是 RAG 面试官。一次问一个问题：两路分数为什么不能直接相加、RRF 公式和 k 的作用、怎么评测混合检索、RRF 和加权融合怎么选。不要直接给答案。',
    v: ['两路分数量纲不同不能直接加；<b>RRF 只看名次</b>：每路第 r 名得 1/(k+r)', '🧩', '像投票选餐厅：两家榜单口味不同没法比分，但"两个榜单都进前 3"的餐厅肯定更稳。', `<h4 class="vt">两路召回 → 按名次投票</h4><div class="pipe"><div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>向量召回</b><span>top 20~50</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>BM25 召回</b><span>top 20~50</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#3ecf8e">3</div><b>RRF 融合</b><span>1/(k+rank) 求和</span></div></div><div class="pair"><div class="box wrong"><b>❌ 分数直接相加</b>BM25 十几分<br>把余弦压得没发言权</div><div class="box right"><b>✅ RRF 看名次</b>两路都靠前得分高<br>不用调权重</div></div>`, [['混合检索', 'Hybrid Search', '多源聚合'], ['倒数排名融合', 'RRF', '按排名打分'], ['平滑常数', 'k=60', '防第一名单点'], ['分数尺度', 'scale', '单位不统一']]],
  }),
  138: D({
    goal: '说清 Rerank 为什么比向量召回准、为什么只能用在少量候选上，会用重排分数做"答不了就说不知道"的阈值',
    why: '召回决定"能不能找到"，Rerank 决定"前几条准不准"，直接影响大模型答案质量；RAG 面试里"怎么提升检索精度"，Rerank 是必答项',
    terms: [['Rerank 重排', '召回之后，用更准但更慢的模型给候选重新打分排序'], ['双塔 Bi-Encoder', '问题和文档分别变向量再比相似度；文档向量可提前算好，所以快'], ['交叉编码器', '把"问题 + 文档"拼在一起送进模型直接打相关分；看得见两边每个词的关系，准但每对都要算'], ['P@k', '前 k 条结果里有几条是真正相关的'], ['相关性阈值', '重排最高分都低于它，就认为知识库里没有答案']],
    body: `<h4>1. 双塔和交叉编码器的区别</h4><table><tr><th></th><th>双塔（Embedding）</th><th>交叉编码器（Reranker）</th></tr><tr><td>怎么算</td><td>问题和文档各自编码成向量，再算余弦</td><td>问题 + 文档拼在一起过模型，输出一个相关分</td></tr><tr><td>看到什么</td><td>文档向量提前算好，看不到问题</td><td>注意力能看到问题和文档每个词之间的关系</td></tr><tr><td>速度</td><td>查询时一次矩阵乘法</td><td>每个候选跑一次模型，100 个候选就 100 次</td></tr><tr><td>用在哪</td><td>从百万条里粗召回</td><td>对几十条候选精排</td></tr></table><h4>2. 两阶段检索</h4><p>先粗召回 20～50 条（快），再 Rerank 出前 3～5 条给大模型（准）。今天代码里召回顺序是 d2、d5、d1、d6，前两条都不相关，P@2 = 0；重排后 d1、d6 排前二，P@2 = 1.0。</p><h4>3. 用阈值做拒答</h4><p>重排最高分低于阈值（如 0.5），说明知识库里没有相关内容，直接回答"不知道"，不要硬让模型编。阈值用无答案题在评测集上定。另外重排后前几条经常是同一段被切成的相邻块，可以用 MMR 在相关性和多样性之间取平衡。</p>`,
    answer: '召回用双塔，快但粗；Rerank 用交叉编码器，把问题和文档拼一起过模型直接打分，准但慢，所以只对召回出来的 20～50 条候选精排，取前 3～5 条给模型。重排最高分低于阈值就直接回答不知道，减少幻觉；阈值在评测集上定。',
    code: { file: 'Day138Rerank.java', verified: true, run: 'java Day138Rerank.java', src: `import java.util.*;

public class Day138Rerank {
    record Cand(String id, double score) {}

    static double pAt(List<Cand> list, int k, Set<String> rel) {
        int hit = 0;
        for (int i = 0; i < k && i < list.size(); i++) if (rel.contains(list.get(i).id())) hit++;
        return (double) hit / k;
    }

    public static void main(String[] args) {
        Set<String> rel = Set.of("d1", "d6");
        List<Cand> before = List.of(
            new Cand("d2", 0.88), new Cand("d5", 0.81), new Cand("d1", 0.79), new Cand("d6", 0.70));
        Map<String, Double> cross = Map.of("d1", 0.92, "d6", 0.85, "d2", 0.41, "d5", 0.30);
        List<Cand> after = new ArrayList<>(before);
        after.sort((a, b) -> Double.compare(cross.get(b.id()), cross.get(a.id())));
        System.out.printf("before P@2=%.1f%n", pAt(before, 2, rel));
        System.out.printf("after  P@2=%.1f order=%s%n", pAt(after, 2, rel), after.stream().map(Cand::id).toList());
        double maxScore = 0.28; // "发票怎么开" 的最高重排分
        System.out.println(maxScore < 0.5 ? "answer: 不知道：知识库里没有找到相关内容。" : "answer: 交给模型生成");
    }
}
` },
    quiz: [
      { code: '今天代码重排前后 P@2 分别是？', opts: ['0.0 和 1.0', '0.5 和 1.0', '1.0 和 1.0'], ans: 0, explain: '召回前二是 d2、d5 都不相关；重排后 d1、d6 排前二，都相关。' },
      { code: '为什么不直接用交叉编码器从 100 万条文档里检索？', opts: ['交叉编码器不准', '每个候选都要和问题一起跑一次模型，太慢', '不支持中文'], ans: 1, explain: '交叉编码器每个候选一次推理，只适合精排少量候选。' },
      { code: '重排最高分 0.28、阈值 0.5，系统应该？', opts: ['把前 3 条交给模型生成', '回答"知识库里没有找到相关内容"', '把阈值降到 0.2'], ans: 1, explain: '最高分低于阈值说明没有相关资料，直接拒答减少幻觉。' },
    ],
    recall: [['双塔和交叉编码器的区别？', '双塔分别编码问题和文档再算相似度，文档向量可离线算，快但粗；交叉编码器把问题和文档拼一起过模型打分，准但每对都要算，只能精排少量候选。'], ['Rerank 在 RAG 里怎么用？', '召回 20～50 条 → Rerank → 取前 3～5 条给大模型；最高分低于阈值就回答没找到，阈值在评测集上定。']],
    task: '<ol><li>运行代码，把 d6 从 before 里删掉，观察 after 的 P@2。</li><li>把阈值改成 0.2，观察输出变化并写出风险。</li><li>用两行写出为什么 Rerank 不能替代召回。</li></ol>',
    ai: '你是 RAG 面试官。一次问一个问题：双塔和交叉编码器区别、两阶段检索怎么定候选数、Rerank 分数怎么做拒答、MMR 解决什么。不要直接给答案。',
    v: ['召回用双塔快但粗，<b>Rerank 用交叉编码器准但慢</b>：先召回几十条，再精排前几条', '🎯', '像招聘：先用简历关键词粗筛 50 份（召回），再让面试官一对一聊 5 个（重排），不可能每个人细聊。', `<h4 class="vt">两阶段检索</h4><div class="gates"><div class="gt g-in"><b>粗召回</b>向量 + BM25<span>20~50 条</span></div><div class="gt g-chk"><b>Rerank</b>问题+文档一起打分<span>取 3~5 条</span></div><div class="gt g-safe"><b>阈值拒答</b>最高分 < 0.5<span>回答不知道</span></div></div><div class="pair"><div class="box wrong"><b>❌ 全用交叉编码器</b>百万文档百万次推理<br>根本跑不动</div><div class="box right"><b>✅ 先粗后精</b>几十条候选重排<br>P@2 从 0 到 1</div></div>`, [['重排', 'Rerank', '二次排序'], ['双塔编码', 'Bi-Encoder', '各自算哈希'], ['交叉编码', 'Cross-Encoder', '拼一起比对'], ['前 k 条命中率', 'P@k', '精准率']]],
  }),

  // ---------- W21 RAG 工程（Java 版）----------
  141: D({
    goal: '把 PDF、Word、Markdown 解析成统一的 Block 列表（文本 + 来源位置），说清每种格式的坑和工具选型',
    why: 'RAG 答得好不好，上限由解析决定：解析丢了的内容，后面检索和模型都救不回来；YokeAgent 知识库上传后的第一步就是解析',
    terms: [['文档解析', '把各种格式的文件变成"干净文本 + 结构信息"，后面才能切片和向量化'], ['文字型 / 扫描型 PDF', '文字型能直接提取字符；扫描型是一张张图片，必须先 OCR'], ['版面分析', '识别页面里哪块是标题、正文、表格、页眉页脚、双栏，决定阅读顺序'], ['run', 'Word 里一段连续同格式的文字；一句话改过格式就会被拆成好几个 run'], ['Block', '统一结构：来源文件 + 位置（页码 / 标题路径）+ 文本']],
    body: `<h4>1. 三种格式的本质区别</h4><table><tr><th>格式</th><th>里面存什么</th><th>主要的坑</th></tr><tr><td>PDF</td><td>排版指令：在坐标 (x, y) 处画某个字形，没有段落和标题概念</td><td>页眉页脚重复、双栏顺序乱、表格变散字、扫描件没文字层、字体缺映射中文乱码</td></tr><tr><td>Word（docx）</td><td>一个 zip 包，正文在 word/document.xml，有段落和样式</td><td>一句话被拆成多个 run 要拼起来；页眉页脚在别的 xml；老 .doc 是二进制</td></tr><tr><td>Markdown</td><td>纯文本 + 标记，# 就是标题层级</td><td>代码块里的 # 不是标题；表格要保留行列</td></tr></table><h4>2. 统一输出 Block</h4><p>今天代码把 Markdown 按标题路径切成 Block（<code>产品手册 &gt; 退款</code>），把 docx 的多个 run 拼成一段，去掉 PDF 每页重复的页眉。每个 Block 都带位置元数据，后面引用才能回答"出自第几页 / 哪个标题下"。</p><h4>3. 表格怎么入库</h4><p>不要拍平成一串字，转成 Markdown 表格，或者每行转成"列名：值"，保留行列对应关系。扫描件先 OCR（PaddleOCR / Tesseract / 多模态模型）。</p>`,
    answer: '解析的目标是把不同格式统一成带位置元数据的 Block 列表：文本决定能不能检索到，位置决定能不能给出引用。PDF 有页眉页脚、双栏、表格、扫描件、字体映射等坑；Word 要把拆开的 run 拼起来；Markdown 按标题路径切。表格转成行列结构，不要拍平。',
    code: { file: 'Day141ParseDocs.java', verified: true, run: 'java Day141ParseDocs.java', src: `import java.util.*;

public class Day141ParseDocs {
    record Block(String loc, String text) {}

    static List<Block> parseMd(String md) {
        List<Block> out = new ArrayList<>();
        Deque<String> heads = new ArrayDeque<>();
        for (String line : md.split("\\n")) {
            line = line.trim();
            if (line.isEmpty()) continue;
            if (line.startsWith("#")) {
                int level = line.indexOf(' ') > 0 ? line.indexOf(' ') : 1;
                while (heads.size() >= level) heads.removeLast();
                heads.addLast(line.substring(level).trim());
            } else {
                out.add(new Block(String.join(" > ", heads), line));
            }
        }
        return out;
    }

    static String parseDocx(String xml) {
        StringBuilder sb = new StringBuilder();
        for (String part : xml.split("<w:t>")) {
            int end = part.indexOf("</w:t>");
            if (end >= 0) sb.append(part, 0, end);
        }
        return sb.toString();
    }

    static List<String> parsePdf(List<String> pages) {
        List<String> out = new ArrayList<>();
        for (String page : pages) {
            for (String line : page.split("\\n")) {
                if (!line.trim().equals("ACME Handbook") && !line.isBlank()) out.add(line.trim());
            }
        }
        return out;
    }

    public static void main(String[] args) {
        String md = "# 产品手册\\n## 退款\\n退款 7 天内可申请。\\n## 发票\\n电子发票 3 个工作日开出。";
        for (Block b : parseMd(md)) System.out.println("md  [" + b.loc() + "] " + b.text());
        String docx = "<w:r><w:t>差旅住宿每晚上限 </w:t></w:r><w:r><w:t>500 元</w:t></w:r>";
        System.out.println("docx " + parseDocx(docx));
        List<String> pdf = List.of("ACME Handbook\\n退款 7 天内可申请。", "ACME Handbook\\n发票 3 个工作日开出。");
        System.out.println("pdf  " + parsePdf(pdf));
    }
}
` },
    quiz: [
      { code: 'docx 里一段被拆成两个 run："差旅住宿每晚上限 " 和 "500 元"，解析结果是？', opts: ['差旅住宿每晚上限', '差旅住宿每晚上限 500 元', '500 元'], ans: 1, explain: '同一段落里的多个 run 要按顺序拼起来，不能只取第一个。' },
      { code: 'Markdown "# 产品手册 / ## 退款 / ## 发票" 中，发票内容的 loc 是？', opts: ['发票', '产品手册 > 发票', '产品手册 > 退款 > 发票'], ans: 1, explain: '二级标题会弹出同级及更深的标题，所以发票的路径是"产品手册 > 发票"。' },
      { code: '扫描版合同 PDF 用 extract_text() 提取，最可能得到？', opts: ['完整合同文字', '空字符串或几乎为空', '自动 OCR 出全文'], ans: 1, explain: '扫描件只有图片没有文字层，必须先 OCR。' },
    ],
    recall: [['PDF 解析最常见的坑有哪些？', '页眉页脚页码重复、双栏阅读顺序错乱、表格被拍平、扫描件没有文字层要 OCR、字体缺映射导致中文乱码。'], ['为什么每个 Block 都要带位置元数据？', '检索结果要能回答出自哪个文件第几页、哪个标题下，这是引用溯源的基础，也方便排查解析问题。'], ['表格内容怎么入库？', '不要拍平成一串字，转成 Markdown 表格或每行转成"列名：值"，保留行列对应关系。']],
    task: '<ol><li>运行代码，在 md 里再加一行"## 换货"，观察 Block 的 loc。</li><li>把 parseDocx 的输入加一个空 run，确认输出不受影响。</li><li>写出你会存进元数据的 4 个字段。</li></ol>',
    ai: '你是 RAG 面试官。一次问一个问题：PDF/Word/Markdown 各自有什么坑、Block 为什么要带位置、表格怎么入库、扫描件怎么办。不要直接给答案。',
    v: ['解析的目标不是"读出字"，而是变成<b>带位置的 Block 列表</b>：能检索、能引用、能排查', '📄', '像把三种格式的试卷统一抄到同一种答题卡：每段都标上"来自第几页、哪个标题下"，后面才好找。', `<h4 class="vt">三种格式 → 统一 Block</h4><div class="pipe"><div class="pn"><div class="ring" style="--c:#6c8cff">PDF</div><b>坐标字形</b><span>页眉 / 双栏 / 扫描</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#b18cff">DOCX</div><b>XML 多个 run</b><span>拼回整句</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#3ecf8e">MD</div><b>标题层级</b><span>标题路径 loc</span></div></div><div class="traps"><div class="trap"><code>页眉重复</code><b>每页都有 "ACME Handbook"</b><span>切片前去掉</span></div><div class="trap ok"><code>位置元数据</code><b>文件 + 页码 / 标题路径</b><span>引用溯源靠它</span></div></div>`, [['文档解析', 'parsing', 'JSON.parse'], ['扫描件识字', 'OCR', '图片转文字'], ['文本块', 'Block', '段落对象'], ['位置信息', 'metadata', 'source map']]],
  }),
  142: D({
    goal: '实现固定长度、递归分隔符、父子块三种切片，并说清 chunk_size、overlap 怎么定',
    why: '切片决定检索的颗粒度：切太碎丢上下文，切太大向量不专一；面试问 RAG 必问"你怎么切的、为什么这么切"',
    terms: [['切片 chunk', '把长文档切成一段段，每段单独向量化、单独被检索'], ['chunk_size', '每段的长度上限，按字符或 token 算'], ['overlap 重叠', '相邻两段共享的部分，减少一句话被切断后两边都看不懂'], ['递归切分', '先按大分隔符（段落）切，太长再按小分隔符（句子）切，最后才硬切'], ['父子块', '小的子块用来检索，命中后把它所在的大父块交给模型']],
    body: `<h4>1. 固定长度切</h4><p>每 N 个字切一刀，步长 N - overlap。实现最简单，但不管语义：今天代码里第 3 块开头是半句、结尾也是半句，两个主题混在一起。只适合格式很乱、没有结构的文本兜底。</p><h4>2. 递归分隔符切</h4><p>分隔符从大到小试：<code>\\n\\n</code>（段落）→ <code>。</code>（句子）→ 硬切。相邻的小片段尽量合并到不超过 size。LangChain 的 RecursiveCharacterTextSplitter 就是这个思路，中文要把 <code>。！？；</code> 加进分隔符列表。</p><h4>3. 父子块</h4><p>子块（句子级）用来做向量检索，命中后按 parent_id 取它所在的父块（段落级）交给模型。今天代码 3 个父块、8 个子块：小块负责"找得到"，大块负责"答得全"。</p><h4>4. 参数怎么定</h4><ul><li>chunk_size：中文常见 300～600 字，英文 300～800 token；不要超过 Embedding 模型最大输入（超了会被静默截断）。</li><li>overlap：10%～20%，保证跨边界的句子两边都留一点。</li><li>用评测集对比两种切法的 Recall@5，不要拍脑袋。</li></ul>`,
    answer: '切片是在"检索准"和"上下文全"之间取舍：太小信息不全、一句话被切断；太大一块混多个主题，向量被平均，检索不准还浪费 token。默认按结构递归切 + 10%～20% overlap，长文档再加父子块：子块检索、父块给模型，参数用评测集验证。',
    code: { file: 'Day142Chunking.java', verified: true, run: 'java Day142Chunking.java', src: `import java.util.*;

public class Day142Chunking {
    static List<String> fixed(String s, int size, int overlap) {
        List<String> out = new ArrayList<>();
        int start = 0;
        while (start < s.length()) {
            int end = Math.min(start + size, s.length());
            out.add(s.substring(start, end));
            if (end == s.length()) break;
            start += size - overlap;
        }
        return out;
    }

    static List<String> splitKeep(String s, String sep) {
        List<String> out = new ArrayList<>();
        int start = 0, idx;
        while ((idx = s.indexOf(sep, start)) >= 0) {
            out.add(s.substring(start, idx + sep.length()));
            start = idx + sep.length();
        }
        if (start < s.length()) out.add(s.substring(start));
        return out;
    }

    static List<String> recursive(String s, int max, String[] seps, int si) {
        s = s.trim();
        if (s.length() <= max) return List.of(s);
        if (si >= seps.length) return fixed(s, max, 0);
        List<String> out = new ArrayList<>();
        String cur = "";
        for (String piece : splitKeep(s, seps[si])) {
            piece = piece.trim();
            if (piece.isEmpty()) continue;
            if (cur.isEmpty()) cur = piece;
            else if ((cur + piece).length() <= max) cur = cur + piece;
            else { out.addAll(recursive(cur, max, seps, si + 1)); cur = piece; }
        }
        if (!cur.isEmpty()) out.addAll(recursive(cur, max, seps, si + 1));
        return out;
    }

    public static void main(String[] args) {
        System.out.println("fixed=" + fixed("abcdefghij", 4, 1));
        String doc = "退款说明。VIP 用户 30 天内可退。普通用户 7 天内可退。\\n\\n"
            + "发票说明。电子发票 3 个工作日内开出。纸质发票需联系客服。\\n\\n"
            + "配送说明。全国包邮。";
        List<String> parents = Arrays.stream(doc.split("\\n\\n")).toList();
        List<String> children = new ArrayList<>();
        for (String p : parents) for (String c : p.split("。")) if (!c.isBlank()) children.add(c + "。");
        List<String> chunks = recursive(doc, 30, new String[]{"\\n\\n", "。"}, 0);
        System.out.println("recursive=" + chunks);
        System.out.println("parents=" + parents.size() + " children=" + children.size());
        System.out.println("child[0]=" + children.get(0));
    }
}
` },
    quiz: [
      { code: 'fixed("abcdefghij", size=4, overlap=1) 的结果是？', opts: ["[abcd, efgh, ij]", "[abcd, defg, ghij]", "[abcd, defg, ghij, j]"], ans: 1, explain: '步长 = 4 - 1 = 3：abcd、defg、ghij，最后一块刚好到末尾就停。' },
      { code: '今天代码里父子块的数量是？', opts: ['3 个父块、8 个子块', '3 个父块、3 个子块', '8 个父块、3 个子块'], ans: 0, explain: '三段段落是 3 个父块，每段拆成句子共 8 个子块。' },
      { code: 'Embedding 模型最大输入 512 token，你的切片有 900 token，通常会怎样？', opts: ['模型报错，入库失败', '被静默截断，后半段等于没入库', '模型自动切成两段分别向量化'], ans: 1, explain: '多数 Embedding 接口会直接截断超出部分，所以切片前要控制长度。' },
    ],
    recall: [['chunk_size 太大和太小分别有什么问题？', '太小信息不全、一句话被切断；太大一块混多个主题，向量被平均，检索不准，还浪费上下文 token。'], ['父子块是怎么工作的？', '子块（句子级）用来做向量检索，命中后按 parent_id 取它所在的父块（段落级）交给模型。'], ['overlap 有什么用？', '让跨边界的句子在相邻两块里都保留一点上下文，常见取 chunk_size 的 10%～20%。']],
    task: '<ol><li>运行代码，把 recursive 的 max 改成 20，观察切块数量变化。</li><li>把 overlap 改成 0，对比固定切分的输出。</li><li>写出你给 YokeAgent 知识库定的 chunk_size 和理由。</li></ol>',
    ai: '你是 RAG 面试官。一次问一个问题：chunk_size 怎么定、overlap 多少合适、递归切分怎么实现、父子块为什么能提升效果。不要直接给答案。',
    v: ['切片是<b>检索准 vs 上下文全</b>的取舍：默认递归切 + 10%～20% overlap，长文档用父子块', '✂️', '像剪报纸做资料卡：剪太小丢了上下文，剪太大一张卡混三件事；按段落剪再配"小卡检索、大卡阅读"。', `<h4 class="vt">三种切法对比</h4><div class="duo"><div class="side a"><h4>✅ 递归 + 父子块</h4><div class="sr">按段落 / 句子切</div><div class="sr">小块检索更准</div><div class="sr">命中后取父块给模型</div><div class="sr ok">评测集验证 Recall</div></div><div class="side b"><h4>❌ 固定长度硬切</h4><div class="sr">半句话开头</div><div class="sr">两个主题混一块</div><div class="sr">向量被平均</div><div class="sr bad">只适合乱文本兜底</div></div></div><div class="traps"><div class="trap ok"><code>chunk_size</code><b>中文 300~600 字</b><span>别超模型输入上限</span></div><div class="trap"><code>overlap</code><b>10%~20%</b><span>跨边界句子留一点</span></div></div>`, [['切片', 'chunking', '分页 / 分块'], ['块大小', 'chunk_size', '每页条数'], ['重叠', 'overlap', '预加载缓冲'], ['子块检索父块回答', 'parent-child', '摘要 + 详情']]],
  }),
  143: D({
    goal: '用元数据过滤做多租户知识库隔离，说清先过滤再检索和先检索再过滤的区别，以及 pgvector 里怎么做',
    why: '企业知识库最怕串数据：A 公司员工问出 B 公司制度就是事故；YokeAgent 是多租户平台，检索层必须做隔离',
    terms: [['元数据 metadata', '切片附带的标签：租户、知识库、部门、文档类型、更新时间、可见角色'], ['pre-filter 前置过滤', '先按条件圈出候选，再在候选里算相似度'], ['post-filter 后置过滤', '先在全库取 top k，再把不满足条件的扔掉'], ['ACL 访问控制列表', '每份文档记录哪些角色、部门能看'], ['分区 / 独立索引', '大租户单独一张表或一个 collection，物理隔离']],
    body: `<h4>1. 后置过滤的两个问题</h4><p>今天代码里用户 alice 属于 acme、role=member：全库相似度 top3 是 a1、g3、a2，其中 g3 是 globex 的，a2 只有 admin 能看。后置过滤完只剩 a1，用户本来能看的 a3 根本没进 top3。另一个更严重的问题是：一旦某个接口忘了写过滤条件，就直接串数据。</p><h4>2. 先过滤再算相似度</h4><p>pre-filter 先圈出 acme + member 可见的 a1、a3，再排序得到 a1、a3。没有租户上下文直接抛错——宁可报错，也不能默认查全库。</p><h4>3. 过滤条件分两类</h4><table><tr><th>类型</th><th>例子</th><th>谁来决定</th></tr><tr><td>安全过滤（必加）</td><td>tenant_id、可见角色、部门 ACL</td><td>服务端从 JWT 取，用户改不了</td></tr><tr><td>业务过滤（可选）</td><td>知识库 id、文档类型、更新时间</td><td>前端筛选项，或让模型从问题里抽取</td></tr></table><p>安全条件写死在检索函数内部，不能依赖调用方传参。pgvector 用 HNSW + <code>WHERE tenant_id</code> 时，索引先取候选再过滤，小租户可能结果不足：开 <code>iterative_scan</code>、调大 <code>ef_search</code>、按租户分区或建部分索引。语义缓存的 key 也必须带 tenant_id。</p>`,
    answer: '多租户检索必须前置过滤：租户和角色条件从服务端校验过的 JWT 取，不能信请求参数；安全条件写死在检索函数里，没有租户上下文直接抛错。后置过滤会让 top k 被别家数据占位导致结果不足，还容易漏写串数据。pgvector 用 iterative_scan、调大 ef_search、分区或部分索引解决过滤后结果不足。',
    code: { file: 'Day143TenantFilter.java', verified: true, run: 'java Day143TenantFilter.java', src: `import java.util.*;

public class Day143TenantFilter {
    record Chunk(String id, String tenant, String role, double score) {}

    static List<String> search(String query, List<Chunk> all, String tenant, String role, boolean pre) {
        if (tenant == null || tenant.isBlank()) throw new IllegalArgumentException("tenant is required");
        List<Chunk> pool = all.stream()
            .filter(c -> c.tenant().equals(tenant) && (c.role().equals("member") || c.role().equals(role)))
            .toList();
        List<Chunk> ranked = new ArrayList<>(pre ? pool : all);
        ranked.sort((a, b) -> Double.compare(b.score(), a.score()));
        List<Chunk> top = ranked.subList(0, Math.min(3, ranked.size()));
        return top.stream().filter(c -> c.tenant().equals(tenant) && (c.role().equals("member") || c.role().equals(role)))
            .map(Chunk::id).toList();
    }

    public static void main(String[] args) {
        List<Chunk> all = List.of(
            new Chunk("a1", "acme", "member", 0.91),
            new Chunk("g3", "globex", "member", 0.88),
            new Chunk("a2", "acme", "admin", 0.85),
            new Chunk("a3", "acme", "member", 0.80));
        System.out.println("post-filter: " + search("报销规则 住宿", all, "acme", "member", false));
        System.out.println("pre-filter:  " + search("报销规则 住宿", all, "acme", "member", true));
        try {
            search("报销规则", all, null, "member", true);
        } catch (IllegalArgumentException e) {
            System.out.println("no tenant -> " + e.getMessage());
        }
    }
}
` },
    quiz: [
      { code: '今天代码 post-filter 的结果是？', opts: ['[a1, a3]', '[a1]', '[a1, g3, a2]'], ans: 1, explain: '全库 top3 是 a1、g3、a2，后置过滤掉 globex 和 admin 后只剩 a1，漏了 a3。' },
      { code: '检索接口的 tenant_id 应该从哪里来？', opts: ['请求体里的 tenant_id 字段', 'URL 查询参数', '服务端校验过的 JWT'], ans: 2, explain: '安全过滤必须来自服务端可信上下文，请求参数可以被用户篡改。' },
      { code: 'pgvector HNSW + WHERE tenant_id，小租户只有 30 条数据，常见现象是？', opts: ['一定返回 LIMIT 条', '可能返回很少甚至 0 条，因为先取候选再过滤', '直接报错'], ans: 1, explain: 'HNSW 先取 ef_search 个候选再过滤，小租户的向量可能不在候选里。' },
    ],
    recall: [['多租户知识库为什么要先过滤再检索？', '后置过滤会让 top k 被别家数据占位导致结果不足，而且一旦漏写过滤就直接串数据；前置过滤保证候选全是有权限的数据。'], ['pgvector HNSW 加过滤条件有什么坑，怎么解决？', 'HNSW 先取 ef_search 个候选再过滤，条件严格时结果变少；开 iterative_scan、调大 ef_search、按租户分区或部分索引。'], ['语义缓存和多租户有什么关系？', '缓存 key 必须带 tenant_id 和权限范围，否则 A 公司的答案可能被 B 公司命中，造成串数据。']],
    task: '<ol><li>运行代码，把 a3 的分数改成 0.95，再对比 post-filter 和 pre-filter。</li><li>把 a2 的 role 改成 member，看 pre-filter 结果变化。</li><li>写出 3 个必须从 JWT 取、不能从请求参数取的字段。</li></ol>',
    ai: '你是 RAG 平台面试官。一次问一个问题：多租户怎么隔离、pre-filter 和 post-filter 区别、pgvector 过滤坑、语义缓存怎么防串数据。不要直接给答案。',
    v: ['多租户检索必须<b>先过滤再算相似度</b>，租户条件只信 JWT；没租户直接报错', '🏢', '像公司门禁：先刷工牌进自己楼层（前置过滤），再找会议室；不能先进所有楼层逛一圈再挑自己公司的。', `<h4 class="vt">检索函数内部的三道锁</h4><div class="gates"><div class="gt g-in"><b>JWT</b>取 tenant + role<span>不信请求参数</span></div><div class="gt g-chk"><b>前置过滤</b>先圈有权限的块<span>pre-filter</span></div><div class="gt g-safe"><b>再算相似度</b>top k 都是自己人<span>没租户就抛错</span></div></div><div class="pair"><div class="box wrong"><b>❌ 后置过滤</b>top3 被别家占位<br>过滤后只剩 1 条</div><div class="box right"><b>✅ 前置过滤</b>候选全是本租户<br>结果完整不串数据</div></div>`, [['附带标签', 'metadata', '埋点属性'], ['先筛后算', 'pre-filter', '先 where 再 order'], ['后置过滤', 'post-filter', '先查再 filter'], ['访问权限表', 'ACL', '路由守卫']]],
  }),
  144: D({
    goal: '用查询改写（指代消解、多查询、HyDE）和多路召回（BM25 + 向量）提高召回，并用 RRF 合并结果',
    why: '用户的问题经常是"那它呢"这种口语，直接检索什么都找不到；改写 + 多路召回是线上 RAG 提升召回最直接的手段',
    terms: [['查询改写', '检索前让模型把用户原话改成更适合检索的问题'], ['指代消解', '结合对话历史，把"它""那个"换成具体的东西'], ['Multi-Query', '把一个问题改写成几个不同说法或子问题，分别检索'], ['HyDE', '先让模型写一段"假设答案"，用这段假答案去做向量检索'], ['多路召回', '同时用向量、BM25、标题匹配等方式召回，再合并']],
    body: `<h4>1. 为什么原问题检索不到</h4><p>对话历史里在聊 YokePro 会员，用户问"那它能退吗，多久到账？"。原问题里没有"YokePro"，直接检索只能找到 d4（到账时间），完全漏掉 YokePro 的退款政策 d1。改写后的独立问题"YokePro 会员能退款吗，退款多久到账"里 d1 排第一。</p><h4>2. 常用改写方式</h4><table><tr><th>方式</th><th>解决什么</th><th>代价</th></tr><tr><td>指代消解 / 独立问题</td><td>多轮对话里的"它、那个、刚才说的"</td><td>一次小模型调用，多轮必做</td></tr><tr><td>Multi-Query</td><td>用户说法和文档说法不一致</td><td>检索次数翻倍</td></tr><tr><td>问题拆分</td><td>一句话问了两个问题</td><td>合并答案时要去重</td></tr><tr><td>HyDE</td><td>问题和文档写法差太远</td><td>假设答案编错会把检索带偏</td></tr></table><h4>3. 多路召回 + RRF</h4><p>改写后的查询分别走 BM25 和向量，各自取 top N，用 RRF 按名次合并。改写是一次额外 LLM 调用：用小模型、设超时，失败就退回原问题，不能因为改写把主流程拖挂。改写结果要记进 Trace 方便排查。</p>`,
    answer: '召回差的第一原因常常不是向量模型不好，而是问题本身不适合检索。多轮对话先做指代消解生成独立问题，再用 Multi-Query 或 HyDE 扩展；然后向量和 BM25 多路召回，用 RRF 按名次合并，最后 Rerank 精排。改写用小模型并设超时，失败退回原问题。',
    code: { file: 'Day144Rewrite.java', verified: true, run: 'java Day144Rewrite.java', src: `import java.util.*;

public class Day144Rewrite {
    static Map<String, String> docs = new LinkedHashMap<>();
    static {
        docs.put("d1", "YokePro 会员 30 天内可退款 退款 5 个工作日返还");
        docs.put("d2", "YokePro 会员价格 每月 39 元");
        docs.put("d3", "YokePro 会员支持多设备同时登录");
        docs.put("d4", "退款到账时间一般为 5 个工作日");
        docs.put("d5", "发票开具后 3 个工作日发送邮箱");
    }

    static List<String> tokens(String s) {
        List<String> out = new ArrayList<>();
        StringBuilder ascii = new StringBuilder(), cjk = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c < 128 && Character.isLetterOrDigit(c)) ascii.append(Character.toLowerCase(c));
            else if (c >= 0x4e00 && c <= 0x9fff) {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                cjk.append(c);
            } else {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                if (cjk.length() > 0) { for (int i = 0; i < cjk.length() - 1; i++) out.add(cjk.substring(i, i + 2)); cjk.setLength(0); }
            }
        }
        if (ascii.length() > 0) out.add(ascii.toString());
        if (cjk.length() > 0) for (int i = 0; i < cjk.length() - 1; i++) out.add(cjk.substring(i, i + 2));
        return out;
    }

    static List<String> search(String q) {
        Set<String> qt = new HashSet<>(tokens(q));
        List<Map.Entry<String, Integer>> scored = new ArrayList<>();
        for (var e : docs.entrySet()) {
            int hit = 0;
            for (String t : new HashSet<>(tokens(e.getValue()))) if (qt.contains(t)) hit++;
            if (hit > 0) scored.add(Map.entry(e.getKey(), hit));
        }
        scored.sort((a, b) -> b.getValue() - a.getValue());
        return scored.stream().map(Map.Entry::getKey).toList();
    }

    static List<String> rrf(int k, List<List<String>> lists) {
        Map<String, Double> m = new HashMap<>();
        for (List<String> l : lists) for (int i = 0; i < l.size(); i++) m.merge(l.get(i), 1.0 / (k + i + 1), Double::sum);
        return m.entrySet().stream().sorted((a, b) -> Double.compare(b.getValue(), a.getValue())).map(Map.Entry::getKey).toList();
    }

    public static void main(String[] args) {
        String raw = "那它能退吗，多久到账？";
        String rewritten = "YokePro 会员能退款吗 退款多久到账";
        System.out.println("raw top=" + search(raw));
        System.out.println("rewritten top=" + search(rewritten));
        List<List<String>> lists = List.of(search("YokePro 会员 退款"), search("退款多久到账"), search("YokePro 会员 价格"));
        System.out.println("rrf top3=" + rrf(60, lists).stream().limit(3).toList());
    }
}
` },
    quiz: [
      { code: '今天代码里，原问题"那它能退吗，多久到账？"直接检索的结果是？', opts: ['[d1, d4]', '[d4]', '[]'], ans: 1, explain: '原问题没有 YokePro 字样，只命中了含"到账"的 d4，漏掉 d1。' },
      { code: '用户问"错误码 E1024 是什么意思"，哪一路召回更靠谱？', opts: ['纯向量检索', 'BM25 / 关键词检索', '两路完全一样'], ans: 1, explain: '错误码、型号这类需要字面精确匹配，BM25 更靠谱，向量负责语义。' },
      { code: 'HyDE 的主要风险是？', opts: ['检索速度变快', '假设答案如果编错了，会把检索带偏到错误文档', '不能用于中文'], ans: 1, explain: 'HyDE 用模型生成的假设答案去检索，假设答案错就会带偏召回。' },
    ],
    recall: [['为什么要做查询改写？常见方式有哪些？', '原问题常有代词、口语、复合问题，不适合检索；常见方式是生成独立问题、Multi-Query、问题分解、HyDE。'], ['为什么用 RRF 合并多路召回？', '不同召回的分数量纲不同（余弦 vs BM25），RRF 只按名次算 1/(k+rank) 求和，不用归一化，简单稳定。'], ['改写失败怎么办？', '用小模型并设超时，失败退回原问题；改写结果记录到 Trace，便于排查召回问题。']],
    task: '<ol><li>运行代码，把 raw 改成"YokePro 能退吗"，观察结果。</li><li>给 search 加一路"标题匹配"，再用 rrf 合并。</li><li>写出你会记录到 Trace 的 3 个改写字段。</li></ol>',
    ai: '你是 RAG 面试官。一次问一个问题：为什么改写、指代消解怎么做、Multi-Query 和 HyDE 的代价、多路召回怎么融合。不要直接给答案。',
    v: ['先<b>改写问题</b>再做多路召回，最后用 RRF 合并：原问题口语化，直接检索会漏', '🔄', '像问路前先把"那地儿"换成具体地名：改写是把"它"翻译成"YokePro 会员"，检索才找得到。', `<h4 class="vt">改写 → 多路召回 → RRF</h4><div class="pipe"><div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>对话历史</b><span>YokePro 会员</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>查询改写</b><span>独立问题 / Multi-Query</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#f5b94a">3</div><b>多路召回</b><span>BM25 + 向量</span></div><div class="pa"></div><div class="pn"><div class="ring" style="--c:#3ecf8e">4</div><b>RRF 合并</b><span>按名次融合</span></div></div><div class="traps"><div class="trap ok"><code>改写成功</code><b>d1 排第一</b><span>找到退款政策</span></div><div class="trap"><code>HyDE 风险</code><b>假设答案编错</b><span>检索被带偏</span></div></div>`, [['改写问题', 'query rewrite', 'URL 规范化'], ['消掉代词', 'coreference', '把 it 换成对象'], ['多问法检索', 'Multi-Query', '多关键词搜索'], ['假设答案检索', 'HyDE', '先写草稿再搜']]],
  }),
  145: D({
    goal: '让模型按编号引用来源，并用程序校验引用（无引用、越界、数字不符），检索不到时明确回答"不知道"',
    why: '企业用户不信没出处的答案；带引用、可点开原文核对是知识库产品的基本要求，也是 M21 的验收标准',
    terms: [['引用 citation', '答案里每个结论后面标 [1] [2]，对应给模型的第几个片段'], ['溯源 grounding', '答案里的信息都能在给定资料里找到依据'], ['拒答', '资料不够时回答"不知道"，而不是凭模型自己的知识编'], ['引用校验', '程序检查模型给的引用是否存在、是否真的支持这句话'], ['来源卡片', '前端在答案下面展示的文件名 + 页码 + 原文片段，可点击跳转']],
    body: `<h4>1. 引用分三步</h4><ol><li><b>给片段编号</b>：用 [1] [2] 而不是数据库 id（c7），模型对短编号更不容易写错，服务端再映射回 chunk_id。</li><li><b>要求模型按编号引用</b>：Prompt 说清三条规则——只根据资料回答；每句末尾标编号；资料里没有就说"不知道"。</li><li><b>程序校验后再返回</b>：模型说的不能直接信，引用越界、引用了但数字对不上，都要在服务端拦下来。</li></ol><h4>2. 校验什么</h4><table><tr><th>检查</th><th>例子</th><th>处理</th></tr><tr><td>没有引用</td><td>这句话没有标 [n]</td><td>删掉或标记未经核实</td></tr><tr><td>引用越界</td><td>"退款不收手续费[5]"，只给了 2 个片段</td><td>删掉，典型的幻觉</td></tr><tr><td>数字不符</td><td>"3 个工作日到账[2]"，原文是 5 个工作日</td><td>删掉或重新生成</td></tr><tr><td>通过</td><td>"VIP 用户 30 天内可以退款[1]"</td><td>保留，生成来源卡片</td></tr></table><p>数字、日期、金额、专有名词的硬校验成本几乎为零，能拦住最危险的一类错误；语义是否支持的软校验交给 LLM-as-Judge 抽样做。</p><h4>3. 拒答要在两个地方做</h4><p>检索后最高分低于阈值直接拒答，不调模型；Prompt 里也明确允许资料不足时回答不知道。阈值用无答案题在评测集上定。流式输出时前端要缓冲到右括号再把 [1] 渲染成引用链接，不能看到 "[" 就渲染。</p>`,
    answer: '引用分三步：片段用 [1][2] 编号放进 Prompt，要求每句标编号；服务端校验无引用、越界、数字不符，再映射回文档和页码返回 sources。拒答在两个地方做：检索最高分低于阈值直接拒答不调模型，Prompt 里也明确允许回答不知道。',
    code: { file: 'Day145Citations.java', verified: true, run: 'java Day145Citations.java', src: `import java.util.*;
import java.util.regex.*;

public class Day145Citations {
    record Source(String title, String text) {}

    static List<String> check(String answer, List<Source> sources) {
        List<String> bad = new ArrayList<>();
        Matcher m = Pattern.compile("\\\\[(\\\\d+)\\\\]").matcher(answer);
        List<Integer> cited = new ArrayList<>();
        while (m.find()) cited.add(Integer.parseInt(m.group(1)));
        if (cited.isEmpty()) return List.of("无引用");
        for (int n : cited) if (n < 1 || n > sources.size()) bad.add("引用越界 [" + n + "]");
        Matcher num = Pattern.compile("(\\\\d+)\\\\s*个工作日").matcher(answer);
        while (num.find()) {
            boolean found = sources.stream().anyMatch(s -> s.text().contains(num.group(1) + " 个工作日"));
            if (!found) bad.add("数字不符 " + num.group(1) + " 个工作日");
        }
        return bad;
    }

    public static void main(String[] args) {
        List<Source> sources = List.of(
            new Source("退款制度", "VIP 用户 30 天内可以退款，5 个工作日到账"),
            new Source("发票制度", "电子发票 3 个工作日开出"));
        String a1 = "VIP 用户 30 天内可以退款[1]。5 个工作日到账[1]。";
        String a2 = "退款不收手续费[5]。";
        String a3 = "退款 7 个工作日到账[1]。";
        System.out.println("a1 -> " + check(a1, sources));
        System.out.println("a2 -> " + check(a2, sources));
        System.out.println("a3 -> " + check(a3, sources));
        double topScore = 0.12;
        System.out.println(topScore < 0.5 ? "拒绝回答: 不知道：知识库里没有找到相关内容。" : "调用模型生成");
    }
}
` },
    quiz: [
      { code: '只给了 2 个片段，模型输出"退款不收手续费[5]。"，check() 的结论是？', opts: ['通过', '引用越界 [5]', '数字不符'], ans: 1, explain: '片段编号只有 1、2，[5] 越界，是典型幻觉。' },
      { code: 'a3 是"退款 7 个工作日到账[1]。"，check() 的结论是？', opts: ['通过', '数字不符', '引用越界'], ans: 1, explain: '来源里没有"7 个工作日"，数字对不上，删掉或重新生成。' },
      { code: '流式输出时前端收到 "...退款[" 和 "1]。" 两个分块，正确做法？', opts: ['收到就渲染', '缓冲到右括号再把 [1] 渲染成引用链接', '丢弃不完整的分块'], ans: 1, explain: '引用标记被切在两个分块里，直接渲染会先露出 [ 再变成链接，应该缓冲到右括号。' },
    ],
    recall: [['怎么让 RAG 的答案带可靠的引用？', '片段用短编号放进 Prompt，要求每句标编号；服务端校验无引用、越界、数字不符，再映射回文档和页码返回 sources。'], ['RAG 的"不知道"在哪几个地方做？', '检索后最高分低于阈值直接拒答不调模型；Prompt 里明确允许资料不足时回答不知道；阈值用无答案题调。'], ['为什么编号用 [1][2] 而不是数据库 id？', '短编号模型更不容易写错，服务端再映射回 chunk_id；数据库 id 又长又容易编错。']],
    task: '<ol><li>运行代码，把 a1 里的 3 改成 7，观察数字不符的提示。</li><li>给 check 加一条"无引用"判断并跑一个没有 [n] 的答案。</li><li>写出你会返回给前端的 sources 字段。</li></ol>',
    ai: '你是 RAG 面试官。一次问一个问题：引用怎么设计、服务端校验哪些内容、拒答在哪做、流式引用怎么渲染。不要直接给答案。',
    v: ['引用三步：<b>编号 → 要求引用 → 服务端校验</b>；检索分数太低直接拒答，不让模型编', '📎', '像写论文查重：每个结论后面标参考文献编号，编辑（服务端）核对编号是否存在、数字是否对得上。', `<h4 class="vt">答案返回前的三道校验</h4><div class="gates"><div class="gt g-in"><b>片段编号</b>[1] [2] 放进 Prompt<span>不用数据库 id</span></div><div class="gt g-chk"><b>程序校验</b>无引用 / 越界 / 数字不符<span>服务端拦截</span></div><div class="gt g-safe"><b>拒答兜底</b>最高分 < 阈值<span>回答"不知道"</span></div></div><div class="pair"><div class="box wrong"><b>❌ 模型说啥都信</b>[5] 引用越界<br>数字对不上也返回</div><div class="box right"><b>✅ 校验后返回</b>映射回文件名 + 页码<br>前端展示来源卡片</div></div>`, [['答案标出处', 'citation', '引用链接'], ['有据可查', 'grounding', '溯源'], ['资料不够就说不知道', 'abstain', '兜底提示'], ['来源列表', 'sources', '附件列表']]],
  }),
};
