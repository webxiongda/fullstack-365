// 第 85～98 天（第 13～14 周：RAG 工程、RAG 评测与优化）。所有 verified: true 的代码都用 Python 3.12 实际运行过，output 为真实输出；第三方库版本以 deps 为准（pypdf 7.3.1、fastapi 0.167.0）。
Object.assign(window.DAYS, {
  85: {
    goal: "能把 PDF、Word、Markdown 解析成统一的 Block 列表（文本 + 来源位置），说清每种格式的坑和工具选型",
    why: "RAG 答得好不好，上限由解析决定：解析丢了的内容，后面检索和模型都救不回来；YokeAgent 知识库上传后的第一步就是解析",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>文档解析 parsing</td><td>把各种格式的文件变成"干净的文本 + 结构信息"，后面才能切片、向量化</td></tr>
<tr><td>文字型 / 扫描型 PDF</td><td>文字型里存着字符，能直接提取；扫描型只是一张张图片，必须先 OCR</td></tr>
<tr><td>OCR</td><td>从图片里识别文字，常用 PaddleOCR、Tesseract，或者多模态大模型</td></tr>
<tr><td>版面分析 layout</td><td>识别页面里哪块是标题、正文、表格、页眉页脚、双栏，决定阅读顺序</td></tr>
<tr><td>run</td><td>Word 里一段连续同格式的文字；一句话改过格式就会被拆成好几个 run</td></tr>
<tr><td>Block 块</td><td>我们自己定义的统一结构：来源文件 + 位置（页码 / 标题路径）+ 文本</td></tr>
</table>
<p><b>结论</b>：解析的目标是把不同格式统一成 <code>list[Block]</code>，每个 Block 都带<b>位置元数据</b>。文本决定能不能检索到，位置决定第 89 天能不能给出"出自第几页"的引用。PDF 最难，Word 次之，Markdown 最友好。</p>
<p><b>1. 三种格式的本质区别</b></p>
<table>
<tr><th>格式</th><th>里面存的是什么</th><th>主要的坑</th></tr>
<tr><td>PDF</td><td><b>排版指令</b>：在坐标 (x, y) 处画某个字形。没有"段落""标题"的概念</td><td>页眉页脚和页码每页重复；双栏顺序错乱；表格变成散字；扫描件没有文字层；字体缺 ToUnicode 映射时中文变乱码</td></tr>
<tr><td>Word（docx）</td><td>一个 zip 包，正文在 <code>word/document.xml</code>，有段落 <code>w:p</code>、样式 <code>Heading1</code>、表格 <code>w:tbl</code></td><td>一句话被拆成多个 run，要拼起来；页眉页脚在单独的 xml 里；老的 .doc 是二进制，要先转换</td></tr>
<tr><td>Markdown</td><td>纯文本 + 标记，<code>#</code> 就是标题层级</td><td>代码块里的 <code>#</code> 不是标题；表格和图片链接要单独处理</td></tr>
</table>
<p>前端类比：PDF 像一张 canvas 截图，你只能拿到"在哪画了什么字"；docx 像一棵 DOM 树，结构都在；Markdown 像 MDX 源码，最好解析。</p>
<p><b>2. 今天代码做了什么</b></p>
<ul>
<li><b>PDF</b>：在脚本里手写了一个两页的最小 PDF（不依赖外部文件），用 pypdf 提取每页文本，再把<b>每一页都出现的行</b>（页眉）和 <code>- 1 -</code> 这样的页码去掉。不去掉的话，每个切片都会混进"ACME Handbook"，检索时所有切片都和"ACME"相关，噪音很大。</li>
<li><b>Word</b>：直接用 <code>zipfile</code> + <code>ElementTree</code> 读 <code>document.xml</code>，把同一段落里的多个 <code>w:t</code> 拼起来，用 <code>pStyle</code> 判断是不是标题。真实项目用 python-docx，原理就是这个。</li>
<li><b>Markdown</b>：按标题切段，同时维护<b>标题路径</b>（"产品手册 > 退款"）。这个路径后面要拼到切片前面，让"7 天无理由"这种短句也知道自己属于"退款"。</li>
</ul>
<p><b>3. 工具选型（以 pypdf 7.3.1 为准）</b></p>
<table>
<tr><th>场景</th><th>工具</th><th>说明</th></tr>
<tr><td>文字型 PDF，要轻</td><td>pypdf</td><td>纯 Python，没有系统依赖；<code>extract_text(extraction_mode="layout")</code> 能尽量保留版面</td></tr>
<tr><td>PDF 里有表格</td><td>pdfplumber</td><td>能拿到每个字的坐标，<code>extract_tables()</code> 抽表格</td></tr>
<tr><td>要快</td><td>PyMuPDF</td><td>C 实现，速度快；<b>AGPL 许可</b>，商用闭源要买授权</td></tr>
<tr><td>复杂版面、扫描件、论文</td><td>docling、MinerU、unstructured</td><td>带版面分析、表格识别和 OCR，效果好但重，适合放在独立 Worker 里</td></tr>
<tr><td>Word</td><td>python-docx</td><td>读段落、样式、表格</td></tr>
<tr><td>Markdown</td><td>markdown-it-py</td><td>解析成 token 流，能正确跳过代码块</td></tr>
</table>
<pre>from pypdf import PdfReader
reader = PdfReader("handbook.pdf")
for i, page in enumerate(reader.pages, 1):
    text = page.extract_text()          # 扫描件这里几乎是空字符串，要走 OCR
    if len(text.strip()) &lt; 20:
        text = ocr(page)                # 按页判断，混合型 PDF 很常见

from docx import Document               # uv add python-docx
doc = Document("policy.docx")
for p in doc.paragraphs:
    print(p.style.name, p.text)         # p.text 已经帮你把多个 run 拼好了</pre>
<p><b>4. 表格怎么办</b>：不要把表格拍平成一串文字（"渠道 天数 微信 1 银行卡 5"），模型看不出哪个数字对应哪一行。转成 Markdown 表格，或者每行转成一句话"渠道：银行卡，到账天数：5"，再入库。</p>
<p><b>5. 工程上要注意的</b></p>
<ul>
<li>解析放在 <b>Worker</b> 里异步执行（第 50 天的任务队列），大 PDF 解析几十秒，不能卡住上传接口。</li>
<li>用文件内容的 sha256 去重，同一个文件重复上传不重复解析。</li>
<li>记录 <code>parser_version</code>，以后换了更好的解析器，可以只重建旧版本解析的文档。</li>
<li>解析结果先人工抽查几份：打印 Block 列表看一眼，比调一周 Prompt 有用。</li>
</ul>
<p><b>在 YokeAgent 里</b>：知识库模块定义 <code>PARSERS = {".pdf": parse_pdf, ".docx": parse_docx, ".md": parse_md}</code>，Worker 按扩展名分发，统一产出 Block 交给切片。M13 项目日直接用。</p>
<p><b>面试这样答：</b>RAG 的第一步是把不同格式解析成统一的块结构，每块带来源和位置。PDF 存的是排版指令，要处理页眉页脚、双栏顺序、表格和扫描件 OCR；docx 是 zip 加 XML，结构信息全，但要拼接被拆开的 run；Markdown 按标题切并保留标题路径。工具上文字型 PDF 用 pypdf，表格用 pdfplumber，复杂版面用 docling 或 MinerU。解析放在异步 Worker 里，按文件哈希去重，记录解析器版本方便重建。</p>`,
    code: {"file":"day85_parse_docs.py","verified":true,"deps":["pypdf==7.3.1"],"src":"# 三种文档解析成统一的 Block 结构：PDF（pypdf）、Word（docx 本质是 zip + XML）、Markdown\nimport io, re, zipfile\nfrom collections import Counter\nfrom dataclasses import dataclass\nfrom xml.etree import ElementTree as ET\nfrom pypdf import PdfReader\n\n@dataclass\nclass Block:\n    source: str\n    loc: str      # 页码 / 段落号 / 标题路径，后面做引用溯源要用\n    text: str\n\ndef make_pdf(pages: list[list[str]]) -> bytes:\n    # 脚本内手写一个最小 PDF，不依赖外部文件；每页一个文本流\n    objs = [\"<< /Type /Catalog /Pages 2 0 R >>\", \"\"]\n    font_id, kids = 3 + 2 * len(pages), []\n    for i, lines in enumerate(pages):\n        page_id, stream_id = 3 + 2 * i, 4 + 2 * i\n        kids.append(f\"{page_id} 0 R\")\n        ops = \"\".join(f\"BT /F1 12 Tf 72 {720 - 20 * j} Td ({t}) Tj ET\\n\" for j, t in enumerate(lines))\n        objs.append(f\"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents {stream_id} 0 R \"\n                    f\"/Resources << /Font << /F1 {font_id} 0 R >> >> >>\")\n        objs.append(f\"<< /Length {len(ops)} >>\\nstream\\n{ops}endstream\")\n    objs[1] = f\"<< /Type /Pages /Kids [{' '.join(kids)}] /Count {len(pages)} >>\"\n    objs.append(\"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\")\n    out, offsets = b\"%PDF-1.4\\n\", []\n    for n, body in enumerate(objs, 1):\n        offsets.append(len(out))\n        out += f\"{n} 0 obj\\n{body}\\nendobj\\n\".encode()\n    xref = len(out)\n    out += f\"xref\\n0 {len(objs) + 1}\\n0000000000 65535 f \\n\".encode()\n    out += \"\".join(f\"{o:010d} 00000 n \\n\" for o in offsets).encode()\n    return out + f\"trailer\\n<< /Size {len(objs) + 1} /Root 1 0 R >>\\nstartxref\\n{xref}\\n%%EOF\".encode()\n\ndef parse_pdf(data: bytes, name: str) -> list[Block]:\n    pages = [p.extract_text().splitlines() for p in PdfReader(io.BytesIO(data)).pages]\n    # 每页都出现的行是页眉页脚，去掉，否则每个切片都混进噪音\n    common = Counter(line for lines in pages for line in set(lines))\n    noise = {line for line, c in common.items() if c == len(pages) and len(pages) > 1}\n    return [Block(name, f\"p{i}\", \" \".join(l for l in lines if l not in noise and not re.fullmatch(r\"- \\d+ -\", l)))\n            for i, lines in enumerate(pages, 1)]\n\nW = \"{http://schemas.openxmlformats.org/wordprocessingml/2006/main}\"\ndef parse_docx(data: bytes, name: str) -> list[Block]:\n    root = ET.fromstring(zipfile.ZipFile(io.BytesIO(data)).read(\"word/document.xml\"))\n    blocks = []\n    for i, p in enumerate(root.iter(W + \"p\"), 1):\n        style = p.find(f\"{W}pPr/{W}pStyle\")\n        text = \"\".join(t.text or \"\" for t in p.iter(W + \"t\"))\n        kind = \"标题\" if style is not None and style.get(W + \"val\", \"\").startswith(\"Heading\") else \"正文\"\n        blocks.append(Block(name, f\"段{i}/{kind}\", text))\n    return blocks\n\ndef parse_md(text: str, name: str) -> list[Block]:\n    blocks, path = [], []\n    for part in re.split(r\"\\n(?=#)\", text.strip()):\n        head, _, body = part.partition(\"\\n\")\n        level = len(head) - len(head.lstrip(\"#\"))\n        path = path[: level - 1] + [head.lstrip(\"# \")]   # 维护标题路径，切片时带上\n        blocks.append(Block(name, \" > \".join(path), body.strip().replace(\"\\n\", \" \")))\n    return blocks\n\npdf = make_pdf([[\"ACME Handbook\", \"Refund within 7 days.\", \"- 1 -\"],\n                [\"ACME Handbook\", \"VIP refund within 30 days.\", \"- 2 -\"]])\nxml = (f'<w:document xmlns:w=\"{W[1:-1]}\"><w:body>'\n       '<w:p><w:pPr><w:pStyle w:val=\"Heading1\"/></w:pPr><w:r><w:t>报销制度</w:t></w:r></w:p>'\n       '<w:p><w:r><w:t>差旅住宿每晚上限 </w:t></w:r><w:r><w:t>500 元</w:t></w:r></w:p></w:body></w:document>')\nbuf = io.BytesIO()\nwith zipfile.ZipFile(buf, \"w\") as z:\n    z.writestr(\"word/document.xml\", xml)\nmd = \"# 产品手册\\n简介\\n## 退款\\n7 天无理由\\n## 发票\\n联系财务\"\nfor b in parse_pdf(pdf, \"handbook.pdf\") + parse_docx(buf.getvalue(), \"policy.docx\") + parse_md(md, \"guide.md\"):\n    print(f\"{b.source} | {b.loc} | {b.text}\")","run":"uv run --with pypdf==7.3.1 python day85_parse_docs.py","output":"handbook.pdf | p1 | Refund within 7 days.\nhandbook.pdf | p2 | VIP refund within 30 days.\npolicy.docx | 段1/标题 | 报销制度\npolicy.docx | 段2/正文 | 差旅住宿每晚上限 500 元\nguide.md | 产品手册 | 简介\nguide.md | 产品手册 > 退款 | 7 天无理由\nguide.md | 产品手册 > 发票 | 联系财务"},
    quiz: [
      {"code":"# 今天代码里 docx 的一段：\n# <w:r><w:t>差旅住宿每晚上限 </w:t></w:r><w:r><w:t>500 元</w:t></w:r>\nprint(parse_docx(...)[1].text)","opts":["差旅住宿每晚上限","差旅住宿每晚上限 500 元","500 元"],"ans":1,"explain":"一个段落 w:p 里有两个 run，代码把段落里所有 w:t 拼起来，所以得到完整的一句。只取第一个 run 就会丢掉数字。"},
      {"code":"# 今天代码里的 Markdown 片段：\n# # 产品手册 / ## 退款 / ## 发票\n# 第三个 Block（发票）的 loc 是？","opts":["发票","产品手册 > 发票","产品手册 > 退款 > 发票"],"ans":1,"explain":"遇到二级标题时，路径保留前 1 级再加上自己，同级的\"退款\"被替换掉，所以是\"产品手册 > 发票\"。"},
      {"code":"一份扫描版的合同 PDF，用 pypdf 的 extract_text() 提取，最可能得到？","opts":["完整的合同文字","空字符串或几乎为空","抛出异常"],"ans":1,"explain":"扫描件每页只是一张图片，没有文字层，extract_text 拿不到字，要先判断再走 OCR。"},
      {"code":"为什么要去掉每页都出现的页眉\"ACME Handbook\"？","opts":["为了让文件变小","否则每个切片都带着同一段噪音，检索时干扰相似度","pypdf 要求必须去掉"],"ans":1,"explain":"页眉页脚重复出现在每个切片里，会让所有切片都和这几个词相关，挤占真正有区分度的内容。"},
    ],
    recall: [
      ["PDF 解析最常见的坑有哪些？","页眉页脚页码重复、双栏阅读顺序错乱、表格被拍平、扫描件没有文字层要 OCR、字体缺映射导致中文乱码。"],
      ["为什么每个 Block 都要带位置元数据？","检索结果要能回答\"出自哪个文件第几页 / 哪个标题下\"，这是引用溯源的基础，也方便排查解析问题。"],
      ["表格内容怎么入库？","不要拍平成一串字，转成 Markdown 表格或者每行转成一句\"列名：值\"，保留行列对应关系。"],
    ],
    task: `运行今天的代码，然后改 3 处：① <code>make_pdf</code> 第 2 页加一行 <code>Contact: finance@acme.com</code>，确认它没有被当成页眉删掉；② 给 <code>parse_md</code> 加规则：<code>&#96;&#96;&#96;</code> 代码块里以 <code>#</code> 开头的行不算标题；③ 给 <code>Block</code> 加一个 <code>kind</code> 字段（标题 / 正文 / 表格）。交付：代码 + 运行输出，输出里能看到新加的那行和 kind 字段。`,
    ai: "我今天学了 RAG 的文档解析：用 pypdf 解析 PDF、用 zipfile 读 docx 的 XML、按标题路径切 Markdown，统一成带位置的 Block。代码如下（粘贴）。请你扮演做过企业知识库的工程师，先问我：如果客户上传的是双栏论文、带合并单元格的表格、扫描件混合文字页，我分别怎么处理？一次只问一个场景，等我回答后指出遗漏，不要直接给方案。",
  },

  86: {
    goal: "能实现固定长度、递归分隔符、父子块三种切片，并说清 chunk_size、overlap 怎么定",
    why: "切片决定检索的颗粒度，切太碎丢上下文，切太大向量不专一；面试问 RAG 必问\"你怎么切的、为什么这么切\"，M14 还要用评测数字对比两种切法",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr>\n<tr><td>切片 chunk</td><td>把长文档切成一段段，每段单独向量化、单独被检索</td></tr>\n<tr><td>chunk_size</td><td>每段的长度上限，按字符或 token 算</td></tr>\n<tr><td>overlap 重叠</td><td>相邻两段共享的部分，减少一句话被切断后两边都看不懂</td></tr>\n<tr><td>递归切分</td><td>先按大分隔符（段落）切，太长再按小分隔符（句号）切，最后才硬切</td></tr>\n<tr><td>语义切分</td><td>算相邻句子的向量相似度，相似度突然下降的地方切开</td></tr>\n<tr><td>父子块</td><td>小的子块用来检索，命中后把它所在的大父块交给模型</td></tr>\n</table>\n<p><b>结论</b>：切片要在\"<b>检索准</b>\"和\"<b>上下文全</b>\"之间取舍。小块向量专一、容易召回，但信息不全；大块信息全，但一块里混了多个主题，向量被\"平均\"掉。工程上的默认答案是：<b>按结构递归切 + 适量重叠</b>，长文档再加<b>父子块</b>。</p>\n<p><b>1. 固定长度切</b>：每 N 个字切一刀，步长 N - overlap。实现最简单，速度最快，缺点是不管语义。看今天代码的输出，第 3 块是 <code>' 天内可退款。\\n\\n发票说明。电子发票在付'</code>，开头半句、结尾半句，两个主题混在一起。适合格式很乱、没有结构的文本兜底使用。</p>\n<p><b>2. 递归分隔符切</b>：分隔符从大到小试：<code>\\n\\n</code>（段落）→ <code>。</code>（句子）→ 硬切。相邻的小片段会尽量合并到不超过 size。今天输出的 4 块每块都是完整的句子，而且同一主题的句子在一起。LangChain 的 <code>RecursiveCharacterTextSplitter</code> 就是这个思路，中文要把 <code>。！？；</code> 加进分隔符列表。</p>\n<p><b>3. 按结构切</b>：Markdown 按标题、HTML 按 <code>h1~h3</code>、代码按函数 / 类（用 AST）。第 85 天保留的<b>标题路径</b>在这里用上：给每个切片前面拼上\"产品手册 > 退款：\"，短句也有了上下文。这招叫 <b>contextual chunk header</b>，成本几乎为零，效果很明显。</p>\n<p><b>4. 语义切分</b>：逐句算 Embedding，相邻句子相似度低于阈值就切。好处是主题边界准；坏处是入库时要对每句话调一次 Embedding，慢且贵，阈值也要调。适合没有标题结构的长文（会议纪要、访谈稿）。</p>\n<p><b>5. 父子块（small-to-big）</b>：子块是一句话，向量很\"专一\"，问\"纸质发票多久\"能精准命中；命中后返回它的父块（整个\"发票说明\"段落），模型拿到完整上下文。实现上子块表存 <code>parent_id</code>，检索后按 parent_id 去重再取父块。今天代码里命中 <code>P2-3</code>，喂给模型的是整段 P2。</p>\n<p><b>6. 参数怎么定</b></p>\n<table>\n<tr><th>参数</th><th>经验起点</th><th>怎么调</th></tr>\n<tr><td>chunk_size</td><td>中文 300～500 字（约 200～400 token）</td><td>FAQ 类短一点，合同 / 手册长一点；最终看第 93 天的 recall 数字</td></tr>\n<tr><td>overlap</td><td>size 的 10%～20%</td><td>按句切时可以用\"重叠 1 句\"代替按字符重叠</td></tr>\n<tr><td>Embedding 模型上限</td><td>不能超过模型最大输入长度</td><td>超了会被静默截断，后半段等于没入库</td></tr>\n</table>\n<p><b>7. 一定要存的元数据</b>：<code>doc_id、chunk_index、标题路径、页码、parent_id、chunker_version</code>。chunker_version 的意义和 parser_version 一样：换了切法可以只重建受影响的文档，M14 对比两种切法时也靠它区分。</p>\n<pre>-- PostgreSQL 里的切片表（第 12 周的 pgvector 表加几列）\nCREATE TABLE chunks (\n  id BIGSERIAL PRIMARY KEY,\n  doc_id BIGINT NOT NULL REFERENCES documents(id),\n  parent_id BIGINT,                  -- 父子块时指向父块\n  chunk_index INT NOT NULL,\n  heading_path TEXT,                 -- 产品手册 > 退款\n  page INT,\n  content TEXT NOT NULL,\n  embedding vector(1024),\n  chunker_version TEXT NOT NULL\n);</pre>\n<p><b>在 YokeAgent 里</b>：知识库默认用\"按标题 + 递归分隔符\"切，文档超过 20 页时开父子块；chunker 做成可配置项，M14 用评测集对比效果。</p>\n<p><b>面试这样答：</b>切片是在检索精度和上下文完整度之间取舍。我默认按文档结构递归切：先按标题和段落，太长再按句子，相邻小段合并到 300～500 字，加 10%～20% 重叠，并把标题路径拼到切片前面。长文档用父子块，小块检索、命中后返回父块。参数不靠感觉定，我用评测集对比不同切法的 recall@5 和 MRR 再决定。另外切片长度不能超过 Embedding 模型的输入上限，否则会被静默截断。</p>",
    code: {"file":"day86_chunking.py","verified":true,"src":"# 三种切片策略对比：固定长度 + 重叠、递归按分隔符、父子块（小块检索，大块喂给模型）\nfrom dataclasses import dataclass\n\nDOC = (\"退款政策。普通用户 7 天内可无理由退款。VIP 用户 30 天内可退款。\\n\\n\"\n       \"发票说明。电子发票在付款后 24 小时内开出。纸质发票需要联系财务，邮寄 5 个工作日。\\n\\n\"\n       \"账号安全。密码连续输错 5 次锁定 15 分钟。\")\n\ndef fixed_chunks(text: str, size: int, overlap: int) -> list[str]:\n    # 按字符数硬切，step = size - overlap；简单，但会把一句话拦腰切断\n    step = size - overlap\n    return [text[i:i + size] for i in range(0, len(text), step) if text[i:i + size].strip()]\n\ndef recursive_chunks(text: str, size: int, seps: tuple[str, ...] = (\"\\n\\n\", \"。\")) -> list[str]:\n    # 先按大的分隔符（段落）切，太长再用小的（句号）切，最后才硬切；和 LangChain 的 RecursiveCharacterTextSplitter 同一思路\n    if len(text) <= size:\n        return [text.strip()] if text.strip() else []\n    if not seps:\n        return fixed_chunks(text, size, 0)\n    sep, rest = seps[0], seps[1:]\n    parts = [p + (sep if sep == \"。\" else \"\") for p in text.split(sep) if p.strip()]\n    chunks, buf = [], \"\"\n    for p in parts:\n        if len(buf) + len(p) <= size:\n            buf += p        # 相邻的小片段尽量合并，避免碎成一句一个块\n        else:\n            chunks += recursive_chunks(buf, size, rest) if buf else []\n            buf = p\n    return chunks + recursive_chunks(buf, size, rest)\n\n@dataclass\nclass Child:\n    id: str\n    parent_id: str\n    text: str\n\ndef parent_child(text: str) -> tuple[dict[str, str], list[Child]]:\n    # 父块 = 一个段落（上下文完整），子块 = 一句话（向量更\"专一\"，好召回）\n    parents = {f\"P{i}\": p.strip() for i, p in enumerate(text.split(\"\\n\\n\"), 1)}\n    children = [Child(f\"{pid}-{j}\", pid, s + \"。\")\n                for pid, p in parents.items()\n                for j, s in enumerate([s for s in p.split(\"。\") if s], 1)]\n    return parents, children\n\nprint(\"== 固定长度 size=20 overlap=5\")\nfor c in fixed_chunks(DOC, 20, 5)[:4]:\n    print(repr(c))\nprint(\"== 递归分隔符 size=40\")\nfor c in recursive_chunks(DOC, 40):\n    print(len(c), repr(c))\nprint(\"== 父子块\")\nparents, children = parent_child(DOC)\nprint(\"父块\", len(parents), \"个，子块\", len(children), \"个\")\nhit = next(c for c in children if \"纸质发票\" in c.text)   # 假设检索命中这个子块\nprint(\"命中子块:\", hit.id, hit.text)\nprint(\"喂给模型:\", parents[hit.parent_id])","run":"python day86_chunking.py","output":"== 固定长度 size=20 overlap=5\n'退款政策。普通用户 7 天内可无理由退款'\n'无理由退款。VIP 用户 30 天内可退'\n' 天内可退款。\\n\\n发票说明。电子发票在付'\n'子发票在付款后 24 小时内开出。纸质发'\n== 递归分隔符 size=40\n37 '退款政策。普通用户 7 天内可无理由退款。VIP 用户 30 天内可退款。'\n23 '发票说明。电子发票在付款后 24 小时内开出。'\n21 '纸质发票需要联系财务，邮寄 5 个工作日。'\n24 '账号安全。密码连续输错 5 次锁定 15 分钟。'\n== 父子块\n父块 3 个，子块 8 个\n命中子块: P2-3 纸质发票需要联系财务，邮寄 5 个工作日。\n喂给模型: 发票说明。电子发票在付款后 24 小时内开出。纸质发票需要联系财务，邮寄 5 个工作日。"},
    quiz: [
      {"code":"print(fixed_chunks(\"abcdefghij\", size=4, overlap=1))","opts":["['abcd', 'efgh', 'ij']","['abcd', 'defg', 'ghij', 'j']","['abcd', 'defg', 'ghij']"],"ans":1,"explain":"步长 = 4 - 1 = 3，起点是 0、3、6、9，最后一块只剩 'j'。所以真实项目里常把太短的尾块合并到前一块。"},
      {"code":"# 今天代码：父子块\nparents, children = parent_child(DOC)\nprint(len(parents), len(children))","opts":["3 3","3 8","8 3"],"ans":1,"explain":"按空行切出 3 个段落做父块，按句号切出 8 句做子块，输出\"父块 3 个，子块 8 个\"。"},
      {"code":"Embedding 模型最大输入 512 token，你的切片有 900 token，会怎样？","opts":["模型报错，入库失败","通常被静默截断，后半段相当于没入库","模型自动切成两段分别向量化"],"ans":1,"explain":"多数 Embedding 接口会截断而不是报错，所以切片长度要按 token 控制在模型上限以内。"},
      {"code":"\"问得很细、需要完整段落才能回答好\"的场景，最合适的切法？","opts":["一律切成一句话","父子块：子块检索，返回父块","整篇文档一个块"],"ans":1,"explain":"子块向量专一好召回，父块给模型完整上下文，两头兼顾。"},
    ],
    recall: [
      ["chunk_size 太大和太小分别有什么问题？","太小信息不全、一句话被切断；太大一块混多个主题，向量被平均，检索不准，还浪费上下文 token。"],
      ["父子块是怎么工作的？","子块（句子级）用来做向量检索，命中后按 parent_id 取它所在的父块（段落级）交给模型。"],
    ],
    task: `在今天的代码上做 2 件事：① 给 <code>recursive_chunks</code> 加一个参数 <code>header</code>，每个切片前面拼上"所属标题："（标题取段落第一句，例如"退款政策"）；② 写一个 <code>fixed_chunks</code> 的尾块合并：最后一块短于 size 的一半时并入前一块。交付：两种切法的新输出，各自说一句"这种切法适合什么文档"。`,
    ai: "我今天学了 RAG 切片：固定长度、递归分隔符、语义切分和父子块，代码如下（粘贴）。请你出 3 种不同的文档（比如 FAQ、合同、会议纪要），每次只给一种，让我说出切法和 chunk_size、overlap 的取值和理由；我答完后你追问一个反例场景，不要直接告诉我标准答案。",
  },

  87: {
    goal: "能用元数据过滤做多租户知识库隔离，说清先过滤再检索和先检索再过滤的区别，以及 pgvector 里怎么做",
    why: "企业知识库最怕串数据：A 公司的员工问出 B 公司的制度就是事故；YokeAgent 是多租户平台，检索层必须和第 44 天的 API 层一样做隔离",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>元数据 metadata</td><td>切片附带的标签：租户、知识库、部门、文档类型、更新时间、可见角色</td></tr>
<tr><td>pre-filter 前置过滤</td><td>先按条件圈出候选，再在候选里算相似度</td></tr>
<tr><td>post-filter 后置过滤</td><td>先在全库取 top k，再把不满足条件的扔掉</td></tr>
<tr><td>ACL 访问控制列表</td><td>每份文档记录"哪些角色 / 部门能看"</td></tr>
<tr><td>分区 / 独立索引</td><td>大租户单独一张表或一个 collection，物理隔离</td></tr>
</table>
<p><b>结论</b>：多租户检索要<b>先过滤再算相似度</b>，并且租户条件<b>只能来自 token，不能来自请求参数</b>。后置过滤有两个问题：一是结果条数不够（top 3 被别家占了 2 个位置，过滤后只剩 1 条），二是一旦忘了过滤就直接串数据。</p>
<p><b>1. 看今天代码的输出</b></p>
<ul>
<li>全库相似度 top 3 是 <code>a1、g3、a2</code>：g3 是 globex 的，a2 是 admin 才能看的。</li>
<li>post-filter 过滤后只剩 <code>['a1']</code>，用户本来能看到的 a3 根本没进 top 3。</li>
<li>pre-filter 先圈出 acme + member 可见的 a1、a3，再排序，结果是 <code>['a1', 'a3']</code>。</li>
<li>没有租户上下文直接抛错。<b>宁可报错，也不能默认查全库</b>。</li>
</ul>
<p><b>2. 过滤条件分两类</b></p>
<table>
<tr><th>类型</th><th>例子</th><th>谁来决定</th></tr>
<tr><td>安全过滤（必加）</td><td>tenant_id、可见角色、部门 ACL</td><td>服务端从 JWT 取，用户改不了</td></tr>
<tr><td>业务过滤（可选）</td><td>知识库 id、文档类型、更新时间晚于某天、语言</td><td>前端筛选项，或者让 LLM 从问题里抽取（self-query）</td></tr>
</table>
<p>两类在代码里要分开：安全条件写死在检索函数内部（今天代码的 <code>must</code>），业务条件作为参数合并进去，<b>业务条件不能覆盖安全条件</b>。</p>
<p><b>3. pgvector 里怎么写</b></p>
<pre>SELECT id, content, embedding &lt;=&gt; :qvec AS dist
FROM chunks
WHERE tenant_id = :tid                       -- 来自 JWT
  AND kb_id = ANY(:kb_ids)
  AND allow_roles @&gt; ARRAY[:role]::text[]    -- 数组包含
ORDER BY embedding &lt;=&gt; :qvec
LIMIT 5;

CREATE INDEX ON chunks (tenant_id, kb_id);   -- 先用 B-tree 缩小范围
SET hnsw.iterative_scan = relaxed_order;      -- pgvector 0.8+：过滤后不够数会继续往下扫</pre>
<p>这里有个坑：HNSW 索引扫描先按向量取出 <code>ef_search</code>（默认 40）个候选，再应用 WHERE。过滤条件很严格时（比如某个小租户只有 50 条数据），候选里可能一条都不满足，<b>结果变少甚至为空</b>，本质上就是后置过滤的问题。解决办法：pgvector 0.8 起打开 <code>iterative_scan</code>；或者调大 <code>hnsw.ef_search</code>；或者给大租户建<b>分区表 / 部分索引</b>；小租户数据少，直接走精确扫描也很快。</p>
<p><b>4. 多租户隔离的三种粒度</b></p>
<table>
<tr><th>方案</th><th>隔离强度</th><th>成本</th><th>适合</th></tr>
<tr><td>共享表 + tenant_id 过滤</td><td>逻辑隔离</td><td>最低</td><td>中小租户，YokeAgent 默认</td></tr>
<tr><td>按租户分区 / 独立 collection</td><td>中</td><td>中</td><td>数据量大的租户，检索性能更稳</td></tr>
<tr><td>独立数据库 / 独立部署</td><td>物理隔离</td><td>最高</td><td>金融、政府客户合同要求</td></tr>
</table>
<p>共享表方案再加一层 PostgreSQL <b>RLS（行级安全）</b>兜底（第 44 天讲过）：即使代码漏写了 tenant_id 条件，数据库也只返回当前租户的数据。</p>
<p><b>5. 容易漏的地方</b></p>
<ul>
<li><b>缓存</b>：语义缓存的 key 必须带 tenant_id，否则 A 公司问过的答案会被 B 公司命中（第 11 周的语义缓存）。</li>
<li><b>BM25 / 全文检索</b>那一路也要加同样的过滤，不要只记得向量那一路。</li>
<li><b>删除和权限变更</b>：文档删了或可见范围改了，切片的元数据要同步更新，不然还能被检索到。</li>
<li><b>Rerank 和日志</b>：日志里会打印检索到的片段，日志平台的权限也要控制。</li>
</ul>
<p><b>在 YokeAgent 里</b>：<code>KnowledgeRepo</code> 和第 48 天的 <code>AgentRepo</code> 一样，依赖注入时绑定 token 里的 tenant_id 和 role，检索函数内部强制加安全过滤，路由层拿不到"查全库"的入口。</p>
<p><b>面试这样答：</b>多租户 RAG 我在检索层做强制隔离：tenant_id 和角色只从 JWT 取，检索函数内部写死安全过滤，业务筛选作为额外条件合并且不能覆盖它。用先过滤再算相似度，避免后置过滤导致结果不足或串数据。pgvector 的 HNSW 是先取候选再过滤，过滤严格时结果会变少，我会打开 0.8 版本的 iterative_scan 或调大 ef_search，大租户单独分区。另外语义缓存 key、BM25 那一路、日志都要带租户，数据库再用 RLS 兜底。</p>`,
    code: {"file":"day87_metadata_filter.py","verified":true,"src":"# 元数据过滤与多租户知识库：先过滤再算相似度（pre-filter），对比先检索再过滤（post-filter）\nimport hashlib, math\nfrom dataclasses import dataclass, field\n\ndef embed(text: str, dim: int = 32) -> list[float]:\n    # 假 Embedding：字符二元组哈希到固定维度再归一化，结果确定，不调模型\n    v = [0.0] * dim\n    for a, b in zip(text, text[1:]):\n        v[int(hashlib.md5((a + b).encode()).hexdigest(), 16) % dim] += 1\n    n = math.sqrt(sum(x * x for x in v)) or 1.0\n    return [x / n for x in v]\n\ndef cos(a: list[float], b: list[float]) -> float:\n    return sum(x * y for x, y in zip(a, b))\n\n@dataclass\nclass Chunk:\n    id: str\n    text: str\n    meta: dict = field(default_factory=dict)   # tenant_id / kb_id / dept / allow_roles / updated\n\nDB = [\n    Chunk(\"g1\", \"globex 报销规则：住宿每晚上限 800 元\", {\"tenant_id\": \"globex\", \"dept\": \"财务\", \"allow_roles\": [\"member\", \"admin\"]}),\n    Chunk(\"g2\", \"globex 报销规则：机票必须经济舱\", {\"tenant_id\": \"globex\", \"dept\": \"财务\", \"allow_roles\": [\"member\", \"admin\"]}),\n    Chunk(\"g3\", \"globex 报销规则：餐补每天 100 元\", {\"tenant_id\": \"globex\", \"dept\": \"财务\", \"allow_roles\": [\"member\", \"admin\"]}),\n    Chunk(\"a1\", \"acme 报销规则：住宿每晚上限 500 元\", {\"tenant_id\": \"acme\", \"dept\": \"财务\", \"allow_roles\": [\"member\", \"admin\"]}),\n    Chunk(\"a2\", \"acme 高管薪酬与报销规则\", {\"tenant_id\": \"acme\", \"dept\": \"人事\", \"allow_roles\": [\"admin\"]}),\n    Chunk(\"a3\", \"acme 请假流程：提前一天在系统提交\", {\"tenant_id\": \"acme\", \"dept\": \"人事\", \"allow_roles\": [\"member\", \"admin\"]}),\n]\nVECS = {c.id: embed(c.text) for c in DB}\n\ndef match(meta: dict, where: dict) -> bool:\n    for k, v in where.items():\n        val = meta.get(k)\n        ok = v in val if isinstance(val, list) else val == v   # 列表字段按\"包含\"判断，类似 Postgres 的 @>\n        if not ok:\n            return False\n    return True\n\ndef search(query: str, user: dict, k: int = 3, where: dict | None = None, pre: bool = True) -> list[str]:\n    if not user.get(\"tid\"):\n        raise PermissionError(\"没有租户上下文，拒绝检索\")      # 宁可报错也不能查全库\n    must = {\"tenant_id\": user[\"tid\"], \"allow_roles\": user[\"role\"], **(where or {})}\n    q = embed(query)\n    if pre:   # 先过滤再排序：结果一定是 k 条（只要候选够）\n        pool = [c for c in DB if match(c.meta, must)]\n        return [c.id for c in sorted(pool, key=lambda c: -cos(q, VECS[c.id]))[:k]]\n    top = sorted(DB, key=lambda c: -cos(q, VECS[c.id]))[:k]    # 先取全库 top k 再过滤：被别家占了位置\n    return [c.id for c in top if match(c.meta, must)]\n\nalice = {\"tid\": \"acme\", \"role\": \"member\"}\nprint(\"全库相似度 top3:\", [c.id for c in sorted(DB, key=lambda c: -cos(embed(\"报销规则 住宿\"), VECS[c.id]))[:3]])\nprint(\"post-filter:\", search(\"报销规则 住宿\", alice, pre=False))\nprint(\"pre-filter :\", search(\"报销规则 住宿\", alice))\nprint(\"加 dept=人事:\", search(\"报销规则\", alice, where={\"dept\": \"人事\"}))\nprint(\"admin 查人事:\", search(\"报销规则\", {\"tid\": \"acme\", \"role\": \"admin\"}, where={\"dept\": \"人事\"}))\ntry:\n    search(\"报销规则\", {\"role\": \"member\"})\nexcept PermissionError as e:\n    print(\"无租户:\", e)","run":"python day87_metadata_filter.py","output":"全库相似度 top3: ['a1', 'g3', 'a2']\npost-filter: ['a1']\npre-filter : ['a1', 'a3']\n加 dept=人事: ['a3']\nadmin 查人事: ['a2', 'a3']\n无租户: 没有租户上下文，拒绝检索"},
    quiz: [
      {"code":"# 今天代码：alice 属于 acme，role=member\nprint(search(\"报销规则 住宿\", alice, pre=False))","opts":["['a1', 'a3']","['a1']","['a1', 'g3', 'a2']"],"ans":1,"explain":"全库 top 3 是 a1、g3、a2，过滤掉 globex 的 g3 和 admin 才能看的 a2，只剩 a1。这就是后置过滤结果不够数的问题。"},
      {"code":"检索接口的 tenant_id 应该从哪里来？","opts":["请求体里的 tenant_id 字段","URL 查询参数","服务端校验过的 JWT"],"ans":2,"explain":"请求参数用户可以随便改，只有签过名的 token 里的租户才可信。"},
      {"code":"pgvector 用 HNSW 索引 + WHERE tenant_id = 'small'，这个租户只有 30 条数据，常见现象是？","opts":["一定返回 LIMIT 条","可能返回很少甚至 0 条，因为先取候选再过滤","直接报错"],"ans":1,"explain":"HNSW 先按向量取 ef_search 个候选再过滤，小租户的数据可能根本不在候选里；用 iterative_scan、调大 ef_search 或分区解决。"},
      {"code":"语义缓存的 key 只用了问题的向量，没带 tenant_id，会出什么事？","opts":["没影响，问题一样答案就一样","A 公司的答案可能被 B 公司命中，串数据","缓存命中率下降"],"ans":1,"explain":"不同租户的制度不同，同样的问题答案也不同，缓存层同样要做租户隔离。"},
    ],
    recall: [
      ["多租户知识库为什么要先过滤再检索？","后置过滤会让 top k 被别家数据占位导致结果不足，而且一旦漏写过滤就直接串数据；前置过滤保证候选全是有权限的数据。"],
      ["pgvector HNSW 加过滤条件有什么坑，怎么解决？","HNSW 先取 ef_search 个候选再过滤，条件严格时结果变少；开 0.8 版本的 iterative_scan、调大 ef_search、按租户分区或部分索引。"],
    ],
    task: `在今天的代码上：① 给每个 Chunk 加 <code>updated</code>（如 <code>"2026-12-01"</code>），实现业务过滤 <code>where={"updated_after": "2026-11-01"}</code>；② 写一个测试：用户传 <code>where={"tenant_id": "globex"}</code> 时，结果里<b>仍然只有 acme 的数据</b>（安全条件不能被覆盖，提示：调整 <code>must</code> 的合并顺序）。交付：代码 + 输出，输出能证明第 ② 点。`,
    ai: "我今天学了多租户知识库的元数据过滤，写了 pre-filter 和 post-filter 的对比（粘贴代码）。请你扮演安全审计员，找出我这段检索代码里可能导致越权或串数据的地方，每次只指出一个问题并让我自己说怎么修，等我回答后再给下一个，不要直接给修复代码。",
  },

  88: {
    goal: "能用查询改写（指代消解、多查询、HyDE）和多路召回（BM25 + 向量）提高召回，并用 RRF 合并结果",
    why: "用户的问题经常是\"那它呢\"这种口语，直接拿去检索什么都找不到；改写 + 多路召回是线上 RAG 提升召回最直接的手段，也是面试 RAG 优化的高频题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>查询改写 query rewrite</td><td>检索前让 LLM 把用户原话改成更适合检索的问题</td></tr>
<tr><td>指代消解</td><td>结合对话历史，把"它""那个"换成具体的东西</td></tr>
<tr><td>Multi-Query 多查询</td><td>把一个问题改写成几个不同说法或子问题，分别检索</td></tr>
<tr><td>HyDE</td><td>先让模型写一段"假设答案"，用这段假答案去做向量检索</td></tr>
<tr><td>多路召回</td><td>同时用向量、BM25、标题匹配等多种方式召回，再合并</td></tr>
<tr><td>RRF</td><td>按名次融合多路结果：每路的得分是 1 / (k + 名次)，加起来排序</td></tr>
</table>
<p><b>结论</b>：召回差的第一原因往往不是向量模型不好，而是<b>问题本身不适合检索</b>。先改写，再多路召回，最后用 RRF 合并、Rerank 精排（第 12 周）。改写是一次额外的 LLM 调用，要用小模型、要设超时，失败时退回原问题。</p>
<p><b>1. 看今天代码</b>：对话历史里在聊 YokePro 会员，用户问"那它能退吗，多久到账？"</p>
<ul>
<li>原问题直接检索，BM25 只找到 <code>d4</code>（到账时间），<b>完全没找到</b> YokePro 的退款政策 d1，因为原话里根本没有"YokePro"。</li>
<li>改写后的独立问题"YokePro 会员能退款吗，退款多久到账"两路都把 d1 排第一。</li>
<li>再加两个子查询分别检索，6 个排名列表用 RRF 合并，最终 top 3 是 d1、d3、d4。d3（价格）是噪音，这正是下一步要用 Rerank 去掉的。</li>
</ul>
<p><b>2. 常用的改写方式</b></p>
<table>
<tr><th>方式</th><th>解决什么</th><th>代价</th></tr>
<tr><td>指代消解 / 独立问题</td><td>多轮对话里的"它、那个、刚才说的"</td><td>一次小模型调用，多轮对话场景必做</td></tr>
<tr><td>Multi-Query</td><td>用户说法和文档说法不一致（"买错了能退吗" vs "无理由退款"）</td><td>检索次数乘以 N</td></tr>
<tr><td>问题分解</td><td>一个问题问了两件事（能不能退 + 多久到账）</td><td>同上，适合复合问题</td></tr>
<tr><td>HyDE</td><td>问题很短、和文档的语言风格差很远</td><td>要生成一段文字，慢；假答案编错了会带偏检索</td></tr>
<tr><td>Step-back</td><td>问题太具体，先问一个更抽象的问题拿背景</td><td>多一轮检索</td></tr>
</table>
<p><b>3. 改写 Prompt 要点</b>：要求返回 JSON（第 10 周的结构化输出），字段固定为 <code>standalone</code> 和 <code>queries</code>；明确"不要回答问题，只改写"；"不要编造历史里没有的实体"；限制最多 3 个子查询。</p>
<pre>REWRITE_PROMPT = """根据对话历史，把用户最后一个问题改写成可以独立检索的问题。
只改写，不回答。不要加入历史里没有出现的产品名或数字。
输出 JSON：{"standalone": "...", "queries": ["最多 3 个子问题"]}"""</pre>
<p><b>4. 为什么要多路召回</b>：向量检索擅长语义相近（"买错了"≈"无理由退款"），但对<b>专有名词、型号、编号、错误码</b>不敏感；BM25 正好相反。两路互补，再用 RRF 合并。RRF 只看名次不看分数，所以向量的余弦值（0～1）和 BM25 分数（可能是 12.7）不用归一化就能合并，k 一般取 60。</p>
<p>前端类比：多路召回像搜索框同时查"本地缓存 + 服务端模糊搜索 + 标签匹配"，最后合并去重展示。</p>
<p><b>5. 工程上的取舍</b></p>
<ul>
<li><b>时延</b>：改写串行在检索前，会增加一次模型调用的时间。用小模型，设 1～2 秒超时，超时就用原问题。多个子查询的检索用 <code>asyncio.gather</code> 并发（第 4 周）。</li>
<li><b>什么时候不改写</b>：单轮、问题已经很完整时可以跳过，用规则判断（有没有代词、长度够不够）。</li>
<li><b>可观测</b>：把原问题、改写结果、每一路召回的结果都记进 Trace，排查"为什么没找到"时第一个看改写对不对。</li>
<li><b>评测</b>：改写有没有用不靠感觉，用第 93 天的 recall@5 对比开关改写前后的数字。</li>
</ul>
<p><b>在 YokeAgent 里</b>：知识库问答的检索链是 <code>rewrite → gather(bm25, vector) × 每个查询 → RRF → rerank → top 5</code>，改写失败自动降级为原问题直接检索。</p>
<p><b>面试这样答：</b>用户的原话经常不适合检索，尤其是多轮里的代词，所以我先用小模型做查询改写：结合历史生成独立问题，必要时拆成不超过 3 个子查询，输出固定 JSON，超时就退回原问题。然后每个查询并发走向量和 BM25 两路召回，向量管语义，BM25 管专有名词和编号，用 RRF 按名次融合，不需要处理分数量纲，最后 Rerank 取前 5。改写前后的效果用评测集的 recall@5 来验证。</p>`,
    code: {"file":"day88_rewrite_multi_recall.py","verified":true,"src":"# 查询改写（指代消解 + 多查询扩展）+ 多路召回（BM25 + 向量）+ RRF 融合\nimport hashlib, json, math\nfrom collections import Counter\n\nDOCS = {\n    \"d1\": \"YokePro 会员退款政策：购买后 30 天内可全额退款\",\n    \"d2\": \"普通版退款政策：购买后 7 天内可无理由退款\",\n    \"d3\": \"YokePro 会员价格：每月 99 元，年付 899 元\",\n    \"d4\": \"退款到账时间：原路退回，3 到 5 个工作日到账\",\n    \"d5\": \"发票开具：在订单页申请电子发票\",\n}\n\ndef grams(t: str) -> list[str]:\n    t = t.lower().replace(\" \", \"\")\n    return [t[i:i + 2] for i in range(len(t) - 1)]   # 中文按字二元组切词，演示够用；生产用 jieba / 分词器\n\nclass BM25:\n    def __init__(self, docs: dict[str, str], k1: float = 1.5, b: float = 0.75):\n        self.tf = {d: Counter(grams(t)) for d, t in docs.items()}\n        self.avg = sum(sum(c.values()) for c in self.tf.values()) / len(docs)\n        df = Counter(g for c in self.tf.values() for g in c)\n        self.idf = {g: math.log(1 + (len(docs) - n + 0.5) / (n + 0.5)) for g, n in df.items()}\n        self.k1, self.b = k1, b\n    def search(self, q: str, k: int = 3) -> list[str]:\n        def score(d: str) -> float:\n            c, L = self.tf[d], sum(self.tf[d].values())\n            return sum(self.idf.get(g, 0) * c[g] * (self.k1 + 1) / (c[g] + self.k1 * (1 - self.b + self.b * L / self.avg)) for g in grams(q))\n        return sorted((d for d in self.tf if score(d) > 0), key=lambda d: (-score(d), d))[:k]\n\ndef embed(t: str, dim: int = 64) -> list[float]:\n    v = [0.0] * dim\n    for g in grams(t):\n        v[int(hashlib.md5(g.encode()).hexdigest(), 16) % dim] += 1\n    n = math.sqrt(sum(x * x for x in v)) or 1.0\n    return [x / n for x in v]\n\ndef vector_search(q: str, k: int = 3) -> list[str]:\n    qv = embed(q)\n    sim = {d: sum(a * b for a, b in zip(qv, embed(t))) for d, t in DOCS.items()}\n    return sorted(sim, key=lambda d: (-sim[d], d))[:k]\n\ndef fake_llm_rewrite(history: list[str], question: str) -> str:\n    # 假模型：真实项目里是一次 LLM 调用，要求返回 JSON；这里按脚本返回固定结果\n    return json.dumps({\"standalone\": \"YokePro 会员能退款吗，退款多久到账\",\n                       \"queries\": [\"YokePro 会员退款政策\", \"退款到账时间\"]}, ensure_ascii=False)\n\ndef rrf(rankings: list[list[str]], k: int = 60) -> list[tuple[str, float]]:\n    score: Counter = Counter()\n    for r in rankings:\n        for rank, d in enumerate(r, 1):\n            score[d] += 1 / (k + rank)      # 只看名次不看原始分数，不同量纲的召回可以直接合并\n    return sorted(score.items(), key=lambda x: (-x[1], x[0]))\n\nbm25 = BM25(DOCS)\nhistory = [\"用户：YokePro 会员多少钱？\", \"助手：每月 99 元。\"]\nquestion = \"那它能退吗，多久到账？\"\nprint(\"原问题 BM25:\", bm25.search(question), \"向量:\", vector_search(question))\nplan = json.loads(fake_llm_rewrite(history, question))\nqueries = [plan[\"standalone\"], *plan[\"queries\"]]\nrankings = []\nfor q in queries:\n    b, v = bm25.search(q, k=2), vector_search(q, k=2)\n    rankings += [b, v]\n    print(f\"{q} -> BM25 {b} 向量 {v}\")\nprint(\"RRF 融合 top3:\", [(d, round(s, 4)) for d, s in rrf(rankings)[:3]])","run":"python day88_rewrite_multi_recall.py","output":"原问题 BM25: ['d4'] 向量: ['d4', 'd3', 'd2']\nYokePro 会员能退款吗，退款多久到账 -> BM25 ['d1', 'd3'] 向量 ['d1', 'd3']\nYokePro 会员退款政策 -> BM25 ['d1', 'd3'] 向量 ['d1', 'd3']\n退款到账时间 -> BM25 ['d4', 'd2'] 向量 ['d4', 'd2']\nRRF 融合 top3: [('d1', 0.0656), ('d3', 0.0645), ('d4', 0.0328)]"},
    quiz: [
      {"code":"# 今天代码：原问题直接检索\nprint(bm25.search(\"那它能退吗，多久到账？\"))","opts":["['d1', 'd4']","['d4']","[]"],"ans":1,"explain":"原问题里只有\"到账\"能和 d4 的字二元组对上，\"它\"指的 YokePro 没出现，所以找不到 d1。"},
      {"code":"rrf([[\"a\", \"b\"], [\"b\", \"c\"]], k=60) 的第一名是？","opts":["a","b","c"],"ans":1,"explain":"b 在两路都出现：1/62 + 1/61 ≈ 0.0325；a 只有 1/61 ≈ 0.0164。两路都靠前的胜出。"},
      {"code":"用户问\"错误码 E1024 是什么意思\"，哪一路召回更靠谱？","opts":["纯向量检索","BM25 / 关键词检索","两路一样"],"ans":1,"explain":"错误码、型号、编号这类精确字符串，向量检索不敏感，关键词检索能精确命中。"},
      {"code":"HyDE 的主要风险是？","opts":["检索速度变快","假设答案如果编错了，会把检索带偏到错误的文档","不能用于中文"],"ans":1,"explain":"HyDE 用模型生成的假答案去检索，假答案方向错了，召回也跟着错，而且多了一次生成的时延。"},
    ],
    recall: [
      ["为什么要做查询改写？常见方式有哪些？","原问题常有代词、口语、复合问题，不适合检索；常见方式是生成独立问题、Multi-Query、问题分解、HyDE、Step-back。"],
      ["为什么用 RRF 合并多路召回？","不同召回的分数量纲不同（余弦 vs BM25），RRF 只按名次算 1/(k+rank) 求和，不用归一化，简单稳定。"],
    ],
    task: `在今天的代码上：① 写一个规则函数 <code>need_rewrite(question)</code>：包含"它 / 这个 / 那个 / 刚才"或者长度小于 6 个字时返回 True，否则跳过改写直接检索；② 把 <code>fake_llm_rewrite</code> 改成第一次调用抛 <code>TimeoutError</code>，实现"超时降级为原问题"并打印一行 <code>改写超时，使用原问题</code>。交付：代码 + 输出。`,
    ai: "我今天学了查询改写和多路召回（BM25 + 向量 + RRF），代码如下（粘贴）。请你给我 4 个真实用户问题（包含多轮代词、错误码、复合问题、问法和文档用词完全不同的情况），每次只给一个，让我说用哪种改写、走哪几路召回、为什么；我答完后你点评并追问时延或成本，不要直接给答案。",
  },

  89: {
    goal: "能让模型按编号引用来源，并用程序校验引用（无引用、越界、数字不符），检索不到时明确回答\"不知道\"",
    why: "企业用户不信没出处的答案；带引用、可点开原文核对是知识库产品的基本要求，也是 M13 的验收标准",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>引用 citation</td><td>答案里每个结论后面标 [1] [2]，对应给模型的第几个片段</td></tr>
<tr><td>溯源 grounding</td><td>答案里的信息都能在给定资料里找到依据</td></tr>
<tr><td>拒答</td><td>资料不够时回答"不知道"，而不是凭模型自己的知识编</td></tr>
<tr><td>引用校验</td><td>程序检查模型给的引用是否存在、是否真的支持这句话</td></tr>
<tr><td>来源卡片</td><td>前端在答案下面展示的"文件名 + 页码 + 原文片段"，可点击跳转</td></tr>
</table>
<p><b>结论</b>：引用分三步：<b>给片段编号</b> → <b>要求模型按编号引用</b> → <b>程序校验引用后再返回</b>。模型说的不能直接信，引用越界、引用了但内容对不上，都要在服务端拦下来。检索分数太低时干脆不调模型，直接回答"不知道"。</p>
<p><b>1. Prompt 怎么写</b>：片段用 <code>[1] [2]</code> 编号放在分隔符里（第 9 周的分隔符技巧），说清三条规则：只根据资料回答；每句末尾标编号；资料里没有就说"不知道"。编号用 1、2、3 而不是数据库 id（<code>c7</code>），模型对短编号更不容易写错，服务端再映射回 chunk_id。</p>
<p><b>2. 程序校验（今天代码的 check）</b></p>
<table>
<tr><th>检查</th><th>今天的例子</th><th>处理</th></tr>
<tr><td>这句话没有引用</td><td>-</td><td>删掉，或标记"未经核实"</td></tr>
<tr><td>引用编号越界</td><td>"退款不收手续费[5]"，只给了 2 个片段</td><td>删掉，这是典型的幻觉</td></tr>
<tr><td>数字对不上</td><td>"3 个工作日到账[2]"，原文是 5 个工作日</td><td>删掉或重新生成</td></tr>
<tr><td>通过</td><td>"VIP 用户 30 天内可以退款[1]"</td><td>保留，生成来源卡片</td></tr>
</table>
<p>数字、日期、金额、专有名词的硬校验成本几乎为零，能拦住最危险的一类错误。"语义上是否支持"这种软校验，交给第 94 天的 LLM-as-Judge，线上可以抽样做。</p>
<p><b>3. 拒答要在两个地方做</b></p>
<ul>
<li><b>检索后</b>：最高分低于阈值（今天是 0.5）就不调模型，直接返回"不知道"，省钱也不会被模型编出答案。阈值用评测集里的"无答案题"来调（第 92 天）。</li>
<li><b>生成时</b>：Prompt 里允许并鼓励说"不知道"。不写这句，模型倾向于用自己的知识补全。</li>
</ul>
<p><b>4. 返回给前端的结构</b></p>
<pre>{
  "answer": "VIP 用户 30 天内可以退款[1]。",
  "sources": [
    {"n": 1, "doc": "退款政策.pdf", "loc": "p2", "chunk": "c7"}
  ]
}</pre>
<p>前端把 <code>[1]</code> 渲染成上标链接，hover 显示原文片段，点击打开 PDF 跳到第 2 页（PDF.js 支持 <code>#page=2</code>）。流式输出时，<code>[1]</code> 可能被拆在两个 chunk 里（先来 <code>[</code> 后来 <code>1]</code>），前端要缓冲到右括号再渲染，和第 13 天处理 SSE 半包是同一类问题。sources 可以在流结束时作为最后一个事件发出。</p>
<p><b>5. 引用的粒度</b>：句子级引用（每句一个编号）最常见；要求更高的场景（法务、医疗）做到"引用原文的具体一句"，片段里再按句编号 <code>[2.3]</code>；更省事的做法是只在答案末尾列出用到的文档，但用户没法核对每句话。</p>
<p><b>6. 还有哪些做法</b>：部分模型 API 提供原生的 citations 能力（直接返回引用的原文区间），效果更稳，但换模型就要换解析逻辑，所以 YokeAgent 在模型网关后面统一成上面的结构。</p>
<p><b>在 YokeAgent 里</b>：问答接口固定返回 <code>answer + sources</code>，校验没通过的句子会被删掉并记一条 <code>citation_check_failed</code> 指标，指标升高说明模型或检索出问题了。</p>
<p><b>面试这样答：</b>我把检索到的片段编号后放进 Prompt，要求每句话标注来源编号、资料没有就回答不知道。模型返回后服务端做引用校验：没有引用、编号越界、数字和原文对不上的句子删掉，再把编号映射回文档和页码生成来源卡片，前端可以点开原文核对。检索阶段最高分低于阈值就直接拒答，不调模型。语义层面的支持度用 LLM-as-Judge 离线评测和线上抽样。</p>`,
    code: {"file":"day89_citations.py","verified":true,"src":"# 引用来源与答案溯源：编号喂片段 → 模型按 [n] 引用 → 程序校验引用 → 生成前端可点的来源列表\nimport re\nfrom dataclasses import dataclass\n\n@dataclass\nclass Hit:\n    chunk_id: str\n    source: str\n    loc: str\n    text: str\n    score: float\n\ndef build_prompt(question: str, hits: list[Hit]) -> str:\n    ctx = \"\\n\".join(f\"[{i}] {h.text}\" for i, h in enumerate(hits, 1))\n    return (\"只根据<资料>回答，每句话末尾用 [编号] 标注来源；资料里没有就回答\\\"不知道\\\"。\\n\"\n            f\"<资料>\\n{ctx}\\n</资料>\\n问题：{question}\")\n\ndef fake_llm(prompt: str) -> str:\n    # 假模型：第二句故意编了一个资料里没有的数字，第三句故意引用不存在的 [5]\n    return \"VIP 用户 30 天内可以退款[1]。退款 3 个工作日到账[2]。退款不收手续费[5]。\"\n\ndef check(answer: str, hits: list[Hit]) -> list[dict]:\n    report = []\n    for sent in [s for s in re.split(r\"(?<=[。！？])\", answer) if s.strip()]:\n        ids = [int(x) for x in re.findall(r\"\\[(\\d+)\\]\", sent)]\n        claim = re.sub(r\"\\[\\d+\\]\", \"\", sent)\n        if not ids:\n            report.append({\"句子\": claim, \"结论\": \"无引用\"})\n            continue\n        if any(i < 1 or i > len(hits) for i in ids):\n            report.append({\"句子\": claim, \"结论\": f\"引用越界 {ids}\"})\n            continue\n        cited = \"\".join(hits[i - 1].text for i in ids)\n        # 便宜的硬校验：句子里的数字必须在被引用的原文里出现；语义层面的支持度交给第 94 天的 Judge\n        bad_nums = [n for n in re.findall(r\"\\d+\", claim) if n not in re.findall(r\"\\d+\", cited)]\n        report.append({\"句子\": claim, \"结论\": f\"数字不符 {bad_nums}\" if bad_nums else \"通过\", \"引用\": ids})\n    return report\n\ndef answer(question: str, hits: list[Hit], min_score: float = 0.5) -> dict:\n    hits = [h for h in hits if h.score >= min_score]\n    if not hits:   # 检索不到可信片段就不调模型，直接说不知道，省钱也防幻觉\n        return {\"answer\": \"不知道：知识库里没有找到相关内容。\", \"sources\": []}\n    raw = fake_llm(build_prompt(question, hits))\n    report = check(raw, hits)\n    kept = \"\".join(r[\"句子\"].rstrip(\"。\") + \"\".join(f\"[{i}]\" for i in r[\"引用\"]) + \"。\" for r in report if r[\"结论\"] == \"通过\")\n    used = sorted({i for r in report if r[\"结论\"] == \"通过\" for i in r[\"引用\"]})\n    return {\"answer\": kept, \"report\": report,\n            \"sources\": [{\"n\": i, \"doc\": hits[i - 1].source, \"loc\": hits[i - 1].loc, \"chunk\": hits[i - 1].chunk_id} for i in used]}\n\nhits = [Hit(\"c7\", \"退款政策.pdf\", \"p2\", \"VIP 用户 30 天内可退款。\", 0.82),\n        Hit(\"c9\", \"退款政策.pdf\", \"p3\", \"退款原路退回，5 个工作日内到账。\", 0.71),\n        Hit(\"c2\", \"发票.md\", \"开票 > 电子发票\", \"电子发票付款后开出。\", 0.31)]\nprint(build_prompt(\"VIP 怎么退款？\", [h for h in hits if h.score >= 0.5]).splitlines()[1:4])\nres = answer(\"VIP 怎么退款？\", hits)\nfor r in res[\"report\"]:\n    print(r[\"结论\"], \"|\", r[\"句子\"])\nprint(\"最终回答:\", res[\"answer\"])\nprint(\"来源:\", res[\"sources\"])\nprint(answer(\"公司年会在哪办？\", [Hit(\"c2\", \"发票.md\", \"开票\", \"电子发票付款后开出。\", 0.12)]))","run":"python day89_citations.py","output":"['<资料>', '[1] VIP 用户 30 天内可退款。', '[2] 退款原路退回，5 个工作日内到账。']\n通过 | VIP 用户 30 天内可以退款。\n数字不符 ['3'] | 退款 3 个工作日到账。\n引用越界 [5] | 退款不收手续费。\n最终回答: VIP 用户 30 天内可以退款[1]。\n来源: [{'n': 1, 'doc': '退款政策.pdf', 'loc': 'p2', 'chunk': 'c7'}]\n{'answer': '不知道：知识库里没有找到相关内容。', 'sources': []}"},
    quiz: [
      {"code":"# 今天代码：只给了 2 个片段，模型输出\"退款不收手续费[5]。\"\n# check() 对这句话的结论是？","opts":["通过","引用越界 [5]","数字不符"],"ans":1,"explain":"编号只有 1～2，引用 [5] 说明模型编造了来源，直接拦下。"},
      {"code":"# 今天代码：问\"公司年会在哪办？\"，唯一的片段 score=0.12\nprint(answer(\"公司年会在哪办？\", hits)[\"answer\"])","opts":["模型根据片段编一个地点","不知道：知识库里没有找到相关内容。","抛出异常"],"ans":1,"explain":"分数低于阈值 0.5，所有片段被过滤掉，不调模型直接拒答。"},
      {"code":"流式输出时前端收到 \"...退款[\" 和 \"1]。\" 两个分块，正确做法？","opts":["收到就渲染，[ 先显示出来","缓冲到右括号再把 [1] 渲染成引用链接","丢弃不完整的分块"],"ans":1,"explain":"引用标记可能被拆到两个分块，要缓冲完整再渲染，和 SSE 半包处理是同一个道理。"},
      {"code":"Prompt 里给片段编号，用 [1][2] 还是数据库 id [c7][c9] 更好？","opts":["数据库 id，省得映射","短编号，模型不容易写错，服务端再映射回 id","都不用，让模型自己写文件名"],"ans":1,"explain":"短编号对模型更友好，也方便做越界检查；映射关系在服务端，模型无法伪造 id。"},
    ],
    recall: [
      ["怎么让 RAG 的答案带可靠的引用？","片段编号放进 Prompt，要求每句标编号；服务端校验无引用、越界、数字不符，再映射回文档和页码返回 sources。"],
      ["RAG 的\"不知道\"在哪几个地方做？","检索后最高分低于阈值直接拒答不调模型；Prompt 里明确允许资料不足时回答不知道；阈值用无答案题调。"],
    ],
    task: `在今天的代码上：① 给 <code>check</code> 加一条规则：句子里出现的<b>专有名词</b>（简单起见，用正则匹配连续的英文单词，如 VIP、YokePro）必须在被引用的原文里出现；② 让 <code>fake_llm</code> 输出一句"YokePro 用户 30 天内可退款[1]。"，确认被拦下。交付：代码 + 输出，输出里能看到新规则的拦截结果。`,
    ai: "我今天实现了 RAG 的引用校验和拒答（粘贴代码）。请你扮演挑剔的产品经理 + 测试，设计 3 个能骗过我这个校验的模型输出（例如数字对但意思反了），每次给一个，让我判断能不能拦住、如果拦不住怎么补；不要直接告诉我怎么改。",
  },

  90: {
    goal: "项目日 M13：做出知识库 RAG：上传文档 → Worker 异步解析 → 切片 → 入库 → 问答，回答附引用来源，检索不到明确说\"不知道\"",
    why: "这是 YokeAgent 第一个完整的 AI 业务闭环，也是简历上\"企业知识库 RAG\"那一条的实物证据；面试项目深挖时会从这里问到解析、切片、检索、引用每一环",
    theory: `
<p>今天是<b>项目日（3 小时）</b>。目标是 <b>M13：知识库 RAG</b>，技术栈 FastAPI + pgvector（第 12 周的向量检索服务）+ 第 8 周的任务队列。下面 7 步按顺序做，每步单独提交。</p>
<p><b>第 1 步：表结构（20 分钟）</b></p>
<pre>documents(id, tenant_id, kb_id, filename, sha256, status, progress, error, parser_version, created_at)
-- status: queued / parsing / indexing / done / failed
chunks(id, tenant_id, kb_id, doc_id FK, parent_id, chunk_index, heading_path, page, content,
       embedding vector(1024), tsv tsvector, chunker_version)
CREATE UNIQUE INDEX ON documents (tenant_id, kb_id, sha256);   -- 同一文件不重复入库</pre>
<p><b>坑</b>：chunks 表也要冗余 tenant_id，检索时直接过滤，不要每次 join documents（第 87 天）。</p>
<p><b>第 2 步：上传接口（20 分钟）</b>：<code>POST /kb/{kb_id}/documents</code> 用 <code>UploadFile</code>（要装 python-multipart），校验扩展名（.pdf / .md）和大小上限（比如 20MB），原文件存本地目录或对象存储，插入 documents（status=queued），投递 <code>parse_document(doc_id)</code>，返回 <b>202</b> 和 doc_id。不支持的格式返回 415。</p>
<p><b>第 3 步：Worker 解析（40 分钟）</b>：arq 任务按扩展名调用第 85 天的 <code>parse_pdf</code> / <code>parse_md</code>，每完成一个阶段更新 status 和 progress（parsing 30 → indexing 70 → done 100）。<b>坑</b>：异常要捕获后把 status 改成 failed 并写 error，不然前端永远卡在"解析中"；任务要幂等（第 51 天）：重跑前先删掉这个 doc_id 已有的切片。</p>
<p><b>第 4 步：切片和入库（30 分钟）</b>：用第 86 天的递归切片，切片前面拼标题路径；批量调用 Embedding（经过第 11 周的模型网关，一次 32～64 条），同时写 tsvector 给关键词召回用。<b>坑</b>：Embedding 接口有每分钟请求数限制，批量 + 重试退避。</p>
<p><b>第 5 步：进度查询（15 分钟）</b>：<code>GET /kb/documents/{id}</code> 返回 status / progress / error。前端先用 2 秒轮询，第 32 周再换成 SSE 推送。</p>
<p><b>第 6 步：问答接口（40 分钟）</b></p>
<pre>@router.post("/kb/{kb_id}/ask")
async def ask(kb_id: int, body: AskIn, repo: KnowledgeRepo = Depends(get_kb_repo)):
    query = await rewrite(body.question, body.history)          # 第 88 天，超时退回原问题
    hits = await repo.hybrid_search(kb_id, query, k=20)         # 向量 + BM25 + RRF，自带租户过滤
    hits = (await rerank(query, hits))[:5]
    if not hits or hits[0].score &lt; settings.min_score:
        return AskOut(answer="不知道：知识库里没有相关内容。", sources=[])
    raw = await llm.chat(build_prompt(body.question, hits))     # 第 89 天的编号 Prompt
    return verify_citations(raw, hits)                          # 校验后返回 answer + sources</pre>
<p><b>第 7 步：测试（25 分钟）</b>：至少覆盖：上传 .md 后进度走到 done；上传 .exe 返回 415；能答的问题回答里有 <code>[1]</code> 且 sources 指向正确文档；答不了的问题返回"不知道"；另一个租户问同样的问题拿不到这份文档的内容。测试里 LLM 和 Embedding 用 <code>app.dependency_overrides</code> 换成假实现。</p>
<p>下面的代码是整个闭环的<b>最小可运行版本</b>：内存代替数据库和队列，<code>worker_step()</code> 每调用一次推进一个阶段，所以能看到进度从 0 到 100 的变化；检索用字二元组覆盖率代替混合检索，回答用抽取式假模型。先跑通理解流程，再按上面 7 步换成真实组件。</p>
<p><b>常见坑汇总</b>：在接口里同步解析导致上传超时；解析失败没有改状态；重复上传同一文件生成两份切片；切片没带 tenant_id；回答里引用了不存在的编号却原样返回；阈值随便拍，没用无答案题校准。</p>`,
    code: {"file":"day90_m13_kb_rag.py","verified":true,"deps":["fastapi==0.167.0","httpx==0.29.0","pydantic==2.14.4"],"src":"# M13 最小闭环：上传 → 入队 → Worker 解析/切片/入库（可查进度）→ 问答带引用 → 查不到答\"不知道\"\nimport base64, re, warnings\nwarnings.filterwarnings(\"ignore\", message=\".*httpx2\")  # 屏蔽 TestClient 的弃用提示\nfrom fastapi import FastAPI, HTTPException\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel\napp = FastAPI()\nJOBS: dict[str, dict] = {}                  # 代替 Postgres 的 jobs 表\nQUEUE: list[tuple[str, str, bytes]] = []    # 代替 arq / Celery 队列\nCHUNKS: list[dict] = []                     # 代替 pgvector 的 chunks 表\nSTAGING: dict[str, list] = {}               # 解析结果的中间存储（真实项目放对象存储 / 临时表）\n\nclass Upload(BaseModel):   # 演示用 JSON + base64；真实接口用 UploadFile（需要 python-multipart）\n    filename: str\n    content_b64: str\nclass Ask(BaseModel):\n    question: str\n\ndef parse_md(raw: bytes) -> list[tuple[str, str]]:\n    # 返回 (标题路径, 正文)；PDF 换成第 85 天的 parse_pdf 即可，接口不变\n    out = []\n    for part in re.split(r\"\\n(?=#)\", raw.decode().strip()):\n        head, _, body = part.partition(\"\\n\")\n        out.append((head.lstrip(\"# \"), body.strip()))\n    return out\n\nPARSERS = {\".md\": parse_md}\n@app.post(\"/kb/documents\", status_code=202)\ndef upload(body: Upload):\n    ext = body.filename[body.filename.rfind(\".\"):]\n    if ext not in PARSERS:\n        raise HTTPException(415, f\"不支持的格式 {ext}\")\n    job_id = f\"job{len(JOBS) + 1}\"\n    JOBS[job_id] = {\"status\": \"queued\", \"progress\": 0}\n    QUEUE.append((job_id, body.filename, base64.b64decode(body.content_b64)))\n    return {\"job_id\": job_id}               # 接口立刻返回，不等解析\n@app.get(\"/kb/jobs/{job_id}\")\ndef job(job_id: str):\n    if job_id not in JOBS: raise HTTPException(404, \"任务不存在\")\n    return JOBS[job_id]\ndef worker_step() -> None:\n    # Worker 每次推进一个阶段，前端轮询 / SSE 就能看到进度变化\n    job_id, name, raw = QUEUE[0]\n    j = JOBS[job_id]\n    if j[\"status\"] == \"queued\":\n        STAGING[job_id] = PARSERS[name[name.rfind(\".\"):]](raw)\n        j.update(status=\"parsing\", progress=30)\n    elif j[\"status\"] == \"parsing\":\n        j.update(status=\"indexing\", progress=70)\n        for loc, text in STAGING.pop(job_id):\n            for sent in (s for s in text.split(\"。\") if s):\n                CHUNKS.append({\"id\": f\"{job_id}-{len(CHUNKS)}\", \"doc\": name, \"loc\": loc, \"text\": sent + \"。\"})\n    else:\n        j.update(status=\"done\", progress=100)\n        QUEUE.pop(0)\n\ndef score(q: str, t: str) -> float:   # 字二元组覆盖率，代替向量 + BM25 混合检索\n    g = lambda s: {s[i:i + 2] for i in range(len(s) - 1)}\n    return len(g(q) & g(t)) / (len(g(q)) or 1)\n\n@app.post(\"/kb/ask\")\ndef ask(body: Ask):\n    hits = sorted((c for c in CHUNKS if score(body.question, c[\"text\"]) >= 0.5), key=lambda c: -score(body.question, c[\"text\"]))[:2]\n    if not hits:\n        return {\"answer\": \"不知道：知识库里没有相关内容。\", \"sources\": []}\n    # 假模型：抽取式回答，每句带 [n]；真实项目这里调模型网关，再做第 89 天的引用校验\n    answer = \"\".join(h[\"text\"].rstrip(\"。\") + f\"[{i}]。\" for i, h in enumerate(hits, 1))\n    return {\"answer\": answer, \"sources\": [{\"n\": i, \"doc\": h[\"doc\"], \"loc\": h[\"loc\"]} for i, h in enumerate(hits, 1)]}\n\nc = TestClient(app)\nmd = \"# 退款\\nVIP 用户 30 天内可退款。普通用户 7 天内可退款。\\n# 发票\\n电子发票付款后 24 小时开出。\"\nr = c.post(\"/kb/documents\", json={\"filename\": \"guide.md\", \"content_b64\": base64.b64encode(md.encode()).decode()})\nprint(r.status_code, r.json())\nfor _ in range(3):\n    print(\"进度:\", c.get(\"/kb/jobs/job1\").json())\n    worker_step()\nprint(\"进度:\", c.get(\"/kb/jobs/job1\").json(), \"切片数:\", len(CHUNKS))\nprint(c.post(\"/kb/documents\", json={\"filename\": \"a.exe\", \"content_b64\": \"\"}).status_code)\nprint(c.post(\"/kb/ask\", json={\"question\": \"VIP 用户多久内可退款\"}).json())\nprint(c.post(\"/kb/ask\", json={\"question\": \"年会在哪里举办\"}).json())","run":"uv run --with fastapi==0.167.0 --with httpx==0.29.0 --with pydantic==2.14.4 python day90_m13_kb_rag.py","output":"202 {'job_id': 'job1'}\n进度: {'status': 'queued', 'progress': 0}\n进度: {'status': 'parsing', 'progress': 30}\n进度: {'status': 'indexing', 'progress': 70}\n进度: {'status': 'done', 'progress': 100} 切片数: 3\n415\n{'answer': 'VIP 用户 30 天内可退款[1]。', 'sources': [{'n': 1, 'doc': 'guide.md', 'loc': '退款'}]}\n{'answer': '不知道：知识库里没有相关内容。', 'sources': []}"},
    quiz: [
      {"code":"# 运行今天的代码，上传后第一次查进度\nc.get(\"/kb/jobs/job1\").json()","opts":["{'status': 'done', 'progress': 100}","{'status': 'queued', 'progress': 0}","{'status': 'parsing', 'progress': 30}"],"ans":1,"explain":"上传接口只入队就返回 202，Worker 还没推进，所以是 queued / 0。"},
      {"code":"上传接口返回 202 而不是 200，含义是？","opts":["上传失败","请求已接受，正在异步处理","需要重定向"],"ans":1,"explain":"202 Accepted 表示收到了但还没处理完，客户端要再去查进度。"},
      {"code":"Worker 解析一个 PDF 到一半崩溃，重试时最需要注意？","opts":["直接再插一遍切片","先删除这个 doc_id 已有的切片再写入，保证幂等","把文件删掉让用户重新上传"],"ans":1,"explain":"重试会再跑一遍入库，不先清理就会出现重复切片，检索时同一内容出现两次。"},
    ],
    recall: [
      ["M13 的上传到问答链路是怎样的？","上传存文件、记 queued、投递任务、返回 202；Worker 解析 → 切片 → Embedding 入库并更新进度；问答走改写、混合检索、Rerank、阈值拒答、编号 Prompt、引用校验。"],
      ["为什么解析要放在 Worker 里？","大文件解析和批量 Embedding 要几十秒，放接口里会超时；Worker 可以重试、单独扩容，前端通过进度接口看状态。"],
    ],
    task: `按上面 7 步完成 M13，提交到 YokeAgent 仓库，README 加一节"知识库 RAG 链路"（画一张从上传到回答的流程图）。<b>验收标准</b>（和"项目"页一致）：① 支持 PDF 和 Markdown；② 解析在 Worker 里异步执行，前端能看到进度；③ 回答里每个结论标注来源片段；④ 检索不到时明确回答"不知道"。录一段 1 分钟的演示视频或 GIF：上传 → 进度 → 提问 → 点开引用。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M13 知识库 RAG：上传、Worker 异步解析、切片入库、混合检索、引用校验和拒答。下面是关键代码（粘贴上传接口、Worker 任务和 ask 接口）。请按大厂 Code Review 的标准，从可靠性（失败、重试、幂等）、安全（租户隔离、文件上传）、效果（阈值、引用）三方面列出问题和风险等级，只说问题和原因，不要直接给改好的代码。",
  },

  91: {
    goal: "闭卷复盘第 13 周：文档解析、切片策略、多租户过滤、查询改写与多路召回、引用溯源",
    why: "RAG 工程是 AI 应用岗面试\"LLM 与 RAG\"环节的主菜；能把 M13 的每一环讲清楚并说出取舍，项目深挖就稳了",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出 M13 的完整链路：上传 → 队列 → 解析 → 切片 → Embedding 入库 → 改写 → 多路召回 → RRF → Rerank → 阈值 → 编号 Prompt → 引用校验 → 返回。每个箭头旁边写一个"这里最容易出的错"。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 85～89 天内容，找出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>LLM 与 RAG</b> 模拟面试；时间够再做一轮 <b>项目深挖</b>，让面试官追问 M13。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M13 没做完的验收项。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>85 文档解析</td><td>PDF 是排版指令；页眉页脚、双栏、表格、扫描件 OCR；docx 是 zip + XML；Block 带位置元数据</td><td>表格拍平成散字；扫描件不检测直接入库空文本；不去页眉页脚</td></tr>
<tr><td>86 切片</td><td>固定 / 递归 / 语义 / 父子块的取舍；300～500 字 + 10%～20% 重叠；标题路径拼进切片</td><td>切片超过 Embedding 上限被截断；参数拍脑袋不评测</td></tr>
<tr><td>87 元数据过滤</td><td>先过滤再检索；安全条件来自 JWT；HNSW 过滤后结果变少与 iterative_scan；RLS 兜底</td><td>tenant_id 从请求体取；缓存 key 不带租户；BM25 那一路忘了过滤</td></tr>
<tr><td>88 改写与多路召回</td><td>指代消解、Multi-Query、HyDE；向量管语义、BM25 管专有名词；RRF 按名次融合</td><td>改写没超时降级；HyDE 编错带偏检索；分数直接相加</td></tr>
<tr><td>89 引用溯源</td><td>编号 Prompt；校验无引用 / 越界 / 数字不符；阈值拒答；流式时缓冲 [n]</td><td>模型给的引用原样返回；只在 Prompt 里拒答，检索层不拦</td></tr>
</table>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>能不看资料说出 RRF 的公式，并解释为什么不用把分数归一化。</li>
<li>能举出一个"后置过滤导致结果不够"的具体例子（第 87 天的 a1、g3、a2）。</li>
<li>能说出 M13 里至少 3 个失败场景和对应处理（解析失败、重复上传、检索不到）。</li>
<li>周测 6 题对 5 题以上，错的题能说清为什么。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>LLM 与 RAG</b>。这一块面试官最爱从"你的 RAG 效果怎么样"开始追问：怎么切的 → 为什么这么切 → 召回不到怎么办 → 怎么证明变好了。下周要学的评测就是最后一问的答案，今天先练前三问，每题先给结论，再给具体参数，最后说一个局限。</p>`,
    quiz: [
      {"code":"一份财务制度 PDF 里有\"渠道 / 到账天数\"表格，入库前最合适的处理？","opts":["直接拍平成一串文字","转成 Markdown 表格或每行一句\"列名：值\"","表格不重要，丢掉"],"ans":1,"explain":"拍平后行列关系丢失，模型分不清哪个数字对应哪一行。"},
      {"code":"print(fixed_chunks(\"abcdefgh\", size=4, overlap=2))","opts":["['abcd', 'efgh']","['abcd', 'cdef', 'efgh', 'gh']","['abcd', 'cdef', 'efgh']"],"ans":1,"explain":"步长 4 - 2 = 2，起点 0、2、4、6，最后一块只剩 'gh'。"},
      {"code":"多租户知识库的检索函数里，下面哪种写法最安全？","opts":["where 参数由前端传，包含 tenant_id","安全条件从 token 取并写死在函数内部，业务条件不能覆盖它","检索完在前端按租户过滤"],"ans":1,"explain":"安全过滤必须在服务端强制，前端和请求参数都不可信。"},
      {"code":"向量和 BM25 两路召回的分数分别是 0.83 和 12.7，最简单稳妥的合并方式？","opts":["直接相加","RRF：按名次算 1/(k+rank) 求和","只保留分数大的那一路"],"ans":1,"explain":"两种分数量纲不同，相加没有意义；RRF 只看名次。"},
      {"code":"多轮对话里用户问\"那它多少钱？\"，检索前第一步该做？","opts":["直接检索","结合历史做指代消解，生成独立问题","让用户重新问"],"ans":1,"explain":"\"它\"在检索里没有任何信息，先把它换成具体的产品名。"},
      {"code":"模型回答\"退款 3 个工作日到账[2]\"，片段 [2] 写的是 5 个工作日，服务端应该？","opts":["原样返回，模型说的应该对","数字校验不通过，删掉这句或重新生成","把 [2] 改成 [1]"],"ans":1,"explain":"数字、金额、日期的硬校验成本低，能拦住最危险的错误。"},
    ],
    recall: [
      ["M13 链路里最容易出错的 3 个地方？","解析（表格、扫描件、页眉页脚）、检索（改写失败、多租户过滤、阈值）、引用（模型编号越界或数字不符没被拦）。（写出你自己的版本）"],
      ["面试官问\"你的 RAG 召回不到怎么办\"，答题顺序？","先看是不是解析和切片丢了，再看改写和多路召回，再看 Rerank 和 top k，最后用评测集数字证明改进有效。"],
    ],
    task: `在 <code>yoke-agent/docs/review/week13.md</code> 写周复盘：① 画出（或文字描述）M13 从上传到回答的链路，标出每一环的失败处理；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M13 验收标准完成情况，没完成的写原因和补做时间；④ 列出 3 个你觉得效果还不好的问题，作为下周评测集的种子题。push 到 GitHub。`,
    ai: "你是一位 AI 应用方向的面试官，现在对我做\"LLM 与 RAG\"方向的模拟面试，时长 20 分钟，从\"介绍一下你做的知识库 RAG\"开始。范围：文档解析、切片策略、多租户元数据过滤、查询改写、多路召回与 RRF、引用溯源与拒答。规则：一次只问一个问题，根据我的回答连环追问 2～3 层（比如\"切片多大 → 为什么 → 怎么证明\"）；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

  92: {
    goal: "能建一份可用的 RAG 评测集：题目从哪来、每题存哪些字段、覆盖哪些题型，并用脚本做自动体检和稳定切分",
    why: "没有评测集，所有 RAG 优化都是\"感觉变好了\"；面试官问\"你怎么证明效果提升\"，评测集就是答案的起点，M14 要交 50 题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>评测集 eval set</td><td>一批固定的问题 + 标准答案 + 应命中的资料，每次改动后都拿它重跑打分</td></tr>
<tr><td>gold / 标注</td><td>人确认过的"正确答案"和"应该被检索到的片段"</td></tr>
<tr><td>题型 / 切面</td><td>按难度和场景给题目分类：单跳、多跳、无答案、口语改写等</td></tr>
<tr><td>dev / test 切分</td><td>dev 集日常调参用，test 集只在发版前看，防止调参调到"背答案"</td></tr>
<tr><td>合成数据</td><td>让 LLM 根据切片出题，再由人审核修改</td></tr>
<tr><td>JSONL</td><td>每行一个 JSON 对象的文件格式，方便追加和 diff</td></tr>
</table>
<p><b>结论</b>：评测集是 RAG 的"单元测试"。起步 <b>50～100 题</b>就够用，关键是<b>覆盖真实问法和各种题型</b>，每题都有人确认过的 gold。题目来源按价值排序：<b>线上真实问题 > 业务专家出题 > LLM 合成后人工审</b>。</p>
<p><b>1. 每道题存什么</b></p>
<table>
<tr><th>字段</th><th>用途</th><th>例子</th></tr>
<tr><td>question</td><td>用户会怎么问，越像真实口吻越好</td><td>VIP 退款后多久到账？</td></tr>
<tr><td>answer</td><td>标准答案，给正确性和忠实度打分用</td><td>30 天内可退，5 个工作日到账</td></tr>
<tr><td>gold</td><td>应命中的片段，给 recall / MRR 用</td><td>["c1", "c3"]</td></tr>
<tr><td>kind</td><td>题型，出报告时按题型拆分看</td><td>多跳</td></tr>
<tr><td>source</td><td>题目来源，线上题的权重更高</td><td>线上日志</td></tr>
<tr><td>tenant / kb</td><td>多租户场景下这题属于哪个知识库</td><td>acme / 财务制度</td></tr>
</table>
<p><b>一个关键细节</b>：gold 如果只存 chunk_id，换了切片策略 id 全变，评测集就废了。更稳的做法是存 <b>doc_id + 关键原文</b>（或字符区间），评测时再判断"哪个切片包含这段原文"。M14 对比两种切法就必须这样做（第 97 天的代码就是按内容判定命中）。</p>
<p><b>2. 题型要覆盖哪些</b></p>
<table>
<tr><th>题型</th><th>考什么</th><th>建议占比</th></tr>
<tr><td>单跳事实</td><td>一个片段就能答</td><td>40%</td></tr>
<tr><td>口语 / 同义改写</td><td>"买错了能退吗"对"无理由退款"</td><td>20%</td></tr>
<tr><td>多跳</td><td>要两个以上片段拼起来</td><td>15%</td></tr>
<tr><td>无答案</td><td>知识库里没有，期望回答"不知道"</td><td>15%</td></tr>
<tr><td>表格 / 数字 / 时效</td><td>表格里的值、新旧版本制度</td><td>10%</td></tr>
</table>
<p>多租户平台再加一类<b>越权题</b>：用 A 租户的身份问 B 租户才有的内容，期望"不知道"。</p>
<p><b>3. LLM 合成题要人审</b>：看今天代码的输出，LLM 照着切片出的题是"密码输错 5 次锁定 15 分钟是真的吗？"，几乎照抄原文，检索当然能命中，分数虚高。人工要改成用户口吻（"账号怎么突然登不上了"），并补上多跳和无答案题。合成题适合快速凑出覆盖面，不能代替线上真实问题。</p>
<p><b>4. 自动体检</b>：评测集本身也会有 bug。今天的 <code>lint</code> 查出两类：q6 和 q5 重复（重复题会让某类题权重虚高）；q7 的 gold 指向不存在的 c9（文档更新后切片 id 变了）。其他常见检查：有答案的题必须有 gold、题型分布是否失衡、答案是否过期。体检放进 CI，评测集改动也要过检查。</p>
<p><b>5. dev / test 切分</b>：日常调 chunk_size、阈值只看 dev；test 只在发版前看一次，防止反复对着同一批题调参导致过拟合。切分用<b>稳定哈希</b>（sha1(id) 取模），不要用 <code>random</code> 或内置 <code>hash()</code>，后者每次进程启动结果都可能不同（第 3 天讲过的 PYTHONHASHSEED）。</p>
<p><b>6. 版本管理</b>：评测集用 JSONL 存在仓库里（<code>evals/kb_v1.jsonl</code>），每次改动走 PR，报告里写明评测集版本。线上发现答错的问题，修好后<b>把它加进评测集</b>，这就是回归测试。</p>
<pre>{"id": "q3", "question": "VIP 退款后多久到账？", "answer": "30 天内可退，5 个工作日到账",
 "gold": [{"doc": "refund.pdf", "quote": "VIP 用户 30 天内可退款"}, {"doc": "refund.pdf", "quote": "5 个工作日到账"}],
 "kind": "多跳", "source": "人工"}</pre>
<p><b>在 YokeAgent 里</b>：每个知识库可以挂一份评测集，后台改了切片或检索配置后，一键跑评测出报告（M14）；线上被用户点"踩"的问题自动进入待标注池。</p>
<p><b>面试这样答：</b>我先建 50～100 题的评测集，来源优先线上真实问题，其次业务专家，LLM 合成的题必须人工改成真实口吻。每题存问题、标准答案、应命中的资料和题型，gold 存文档加原文片段而不是切片 id，这样换切法也能复用。题型覆盖单跳、改写、多跳、无答案、表格，多租户再加越权题。评测集本身做自动体检，按稳定哈希切 dev 和 test，用 JSONL 放在仓库里做版本管理，线上答错的题修好后加进去做回归。</p>`,
    code: {"file":"day92_build_evalset.py","verified":true,"src":"# 评测集怎么建：从切片生成候选题 → 人工标注 gold → 自动体检（缺字段、gold 不存在、重复、分布）→ 稳定切分 dev / test\nimport hashlib, json\nfrom collections import Counter\nfrom dataclasses import asdict, dataclass\n\nCHUNKS = {\"c1\": \"VIP 用户 30 天内可退款\", \"c2\": \"普通用户 7 天内可无理由退款\", \"c3\": \"退款原路退回，5 个工作日到账\",\n          \"c4\": \"电子发票付款后 24 小时开出\", \"c5\": \"密码输错 5 次锁定 15 分钟\"}\n\n@dataclass\nclass Case:\n    id: str\n    question: str\n    answer: str                # 标准答案（给忠实度 / 正确性打分用）\n    gold: list[str]            # 应该命中的片段 id（给 recall / MRR 用）\n    kind: str                  # 单跳 / 多跳 / 口语改写 / 无答案\n    source: str = \"人工\"        # 人工 / 线上日志 / LLM 生成后人工审\n\ndef fake_llm_generate(chunk_id: str, text: str) -> dict:\n    # 假模型：真实项目里让 LLM 针对每个切片出一道题，再由人审核；这里按脚本返回\n    return {\"question\": f\"{text.split('，')[0]}是真的吗？\", \"answer\": text, \"gold\": [chunk_id]}\n\ncases = [\n    Case(\"q1\", \"VIP 多久内能退款？\", \"30 天内\", [\"c1\"], \"单跳\"),\n    Case(\"q2\", \"我是普通会员，买错了还能退吗\", \"7 天内可无理由退款\", [\"c2\"], \"口语改写\", \"线上日志\"),\n    Case(\"q3\", \"VIP 退款后多久到账？\", \"30 天内可退，5 个工作日到账\", [\"c1\", \"c3\"], \"多跳\"),\n    Case(\"q4\", \"公司年会在哪里举办？\", \"不知道\", [], \"无答案\"),\n    Case(\"q5\", \"发票多久开出？\", \"24 小时内\", [\"c4\"], \"单跳\"),\n    Case(\"q6\", \"发票多久开出？\", \"24 小时内\", [\"c4\"], \"单跳\"),            # 故意重复\n    Case(\"q7\", \"账号被锁怎么办？\", \"15 分钟后自动解锁\", [\"c9\"], \"单跳\"),    # 故意写错 gold\n]\ngen = fake_llm_generate(\"c5\", CHUNKS[\"c5\"])\ncases.append(Case(\"q8\", gen[\"question\"], gen[\"answer\"], gen[\"gold\"], \"单跳\", \"LLM 生成后人工审\"))\n\ndef lint(cases: list[Case]) -> list[str]:\n    problems, seen = [], {}\n    for c in cases:\n        if any(g not in CHUNKS for g in c.gold):\n            problems.append(f\"{c.id}: gold 片段不存在 {c.gold}\")\n        if c.kind != \"无答案\" and not c.gold:\n            problems.append(f\"{c.id}: 有答案的题必须标 gold\")\n        key = c.question.strip().rstrip(\"？?\")\n        if key in seen:\n            problems.append(f\"{c.id}: 和 {seen[key]} 重复\")\n        seen.setdefault(key, c.id)\n    return problems\n\ndef split(case_id: str) -> str:\n    # 用稳定哈希切分，换机器、换顺序结果都一样；不要用 random 或内置 hash()\n    return \"test\" if int(hashlib.sha1(case_id.encode()).hexdigest(), 16) % 10 < 3 else \"dev\"\n\nprint(\"LLM 生成的题:\", gen[\"question\"], \"（照抄原文，要人工改写成用户口吻）\")\nfor p in lint(cases):\n    print(\"体检:\", p)\nclean = [c for c in cases if c.id not in {\"q6\", \"q7\"}]\nprint(\"题型分布:\", dict(sorted(Counter(c.kind for c in clean).items())))\nprint(\"来源分布:\", dict(sorted(Counter(c.source for c in clean).items())))\nprint(\"切分:\", {c.id: split(c.id) for c in clean})\nprint(\"一行 JSONL:\", json.dumps(asdict(clean[2]), ensure_ascii=False))","run":"python day92_build_evalset.py","output":"LLM 生成的题: 密码输错 5 次锁定 15 分钟是真的吗？ （照抄原文，要人工改写成用户口吻）\n体检: q6: 和 q5 重复\n体检: q7: gold 片段不存在 ['c9']\n题型分布: {'单跳': 3, '口语改写': 1, '多跳': 1, '无答案': 1}\n来源分布: {'LLM 生成后人工审': 1, '人工': 4, '线上日志': 1}\n切分: {'q1': 'dev', 'q2': 'dev', 'q3': 'test', 'q4': 'dev', 'q5': 'dev', 'q8': 'dev'}\n一行 JSONL: {\"id\": \"q3\", \"question\": \"VIP 退款后多久到账？\", \"answer\": \"30 天内可退，5 个工作日到账\", \"gold\": [\"c1\", \"c3\"], \"kind\": \"多跳\", \"source\": \"人工\"}"},
    quiz: [
      {"code":"# 今天代码：lint(cases) 查出了几个问题？","opts":["1 个","2 个：q6 重复、q7 的 gold 不存在","0 个"],"ans":1,"explain":"输出两行体检结果：\"q6: 和 q5 重复\"和\"q7: gold 片段不存在 ['c9']\"。"},
      {"code":"为什么评测集的 gold 最好存\"文档 + 原文片段\"而不是 chunk_id？","opts":["chunk_id 太长","换切片策略后 chunk_id 全变，按原文内容判定命中才能复用","数据库不支持存 id"],"ans":1,"explain":"对比不同切法时，切片 id 不一样，只有按内容判定才能用同一份评测集。"},
      {"code":"dev / test 切分为什么不用 random.random() < 0.3？","opts":["random 太慢","每次运行结果不同，题目在两个集合间乱跳，报告不可复现","random 不能生成小数"],"ans":1,"explain":"切分必须稳定，用 sha1(id) 取模这种确定的哈希；内置 hash() 对字符串也会随进程变化。"},
      {"code":"完全由 LLM 根据切片生成的题目，最大的问题是？","opts":["题目太难","措辞照抄原文，检索很容易命中，分数虚高","不能生成中文"],"ans":1,"explain":"真实用户的说法和文档差别很大，照抄原文的题测不出改写和同义召回的能力。"},
    ],
    recall: [
      ["RAG 评测集每道题要存哪些字段？","问题、标准答案、应命中的资料（文档 + 原文片段）、题型、来源，多租户场景再加所属知识库。"],
      ["评测集的题从哪里来、覆盖哪些题型？","线上真实问题优先，其次业务专家，LLM 合成要人审；覆盖单跳、口语改写、多跳、无答案、表格数字，多租户加越权题。"],
    ],
    task: `在今天的代码上：① 把 <code>gold</code> 改成 <code>[{"doc": ..., "quote": ...}]</code> 结构，<code>lint</code> 改成检查 quote 是否真的出现在某个切片里；② 补 2 道题：一道越权题（kind=越权，期望"不知道"），一道表格题；③ 输出题型分布。交付：代码 + 输出 + 你自己为 YokeAgent 知识库写的前 10 道真实问题（JSONL）。`,
    ai: "我今天学了怎么建 RAG 评测集（粘贴代码和我写的 10 道题）。请你扮演做过搜索评测的工程师，逐题审核我的评测集：每次只挑一道，指出它的问题（太像原文、gold 不全、题型重复、答案模糊等），让我自己改；我改完再看下一道。不要直接帮我改写题目。",
  },

  93: {
    goal: "能手算 Hit@k、Recall@k、MRR、nDCG，说清它们各自衡量什么，并用固定数据对比两种检索器",
    why: "检索指标是 RAG 优化的\"体温计\"：先看检索有没有问题，再看生成；面试官会让你解释 MRR 的计算方式和\"为什么 recall 高但答案还是不对\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Hit@k 命中率</td><td>前 k 个结果里至少有一个是对的，这题就算命中</td></tr>
<tr><td>Recall@k 召回率</td><td>应命中的片段里，有几成出现在前 k 个结果里</td></tr>
<tr><td>Precision@k 精确率</td><td>前 k 个结果里有几成是对的</td></tr>
<tr><td>MRR</td><td>第一个正确结果排第几，取倒数，再对所有题求平均</td></tr>
<tr><td>nDCG@k</td><td>考虑所有正确结果的位置，越靠前得分越高，归一化到 0～1</td></tr>
</table>
<p><b>结论</b>：<b>Recall@k 看"找没找到"，MRR 看"排得靠不靠前"</b>。RAG 只把前 k 个片段喂给模型，所以 k 要和线上真正用的 top k 一致。检索指标不好，生成再好也没用；检索指标好但答案还错，问题在生成。</p>
<p><b>1. 四个指标怎么算（对照今天代码）</b></p>
<table>
<tr><th>指标</th><th>公式</th><th>q3 纯向量：排序 c1, c2, c4，gold = {c1, c3}</th></tr>
<tr><td>Hit@1</td><td>前 1 个里有没有 gold</td><td>c1 是 gold → 1</td></tr>
<tr><td>Recall@3</td><td>|前 3 ∩ gold| / |gold|</td><td>只找到 c1 → 1/2 = 0.5</td></tr>
<tr><td>RR</td><td>1 / 第一个 gold 的名次</td><td>c1 排第 1 → 1.0</td></tr>
<tr><td>nDCG@3</td><td>Σ 1/log2(名次+1) ÷ 理想情况</td><td>1 ÷ (1 + 1/log2 3) ≈ 0.613</td></tr>
</table>
<p>q3 是多跳题，Hit@1 和 RR 都是满分，但 Recall 只有 0.5，说明<b>只找到一半资料</b>，模型最多答对一半。这就是只看 Hit 会被骗的地方：多跳题一定要看 Recall。</p>
<p><b>2. 今天的对比结果</b></p>
<table>
<tr><th>检索器</th><th>Hit@3</th><th>Recall@3</th><th>MRR</th><th>nDCG@3</th></tr>
<tr><td>纯向量</td><td>0.8</td><td>0.7</td><td>0.5667</td><td>0.5488</td></tr>
<tr><td>混合 + RRF</td><td>1.0</td><td>1.0</td><td>0.9</td><td>0.9262</td></tr>
</table>
<p>纯向量的 MRR 只有 0.57：q2 排第 3（RR = 0.333），q5 排第 2（0.5），q4 压根没找到（0）。混合检索把这些都提到了前面。<b>报告里不要只给平均数</b>，把"第一名没命中的题"列出来（今天输出的 q2、q4、q5），逐题看原因才知道下一步改哪。</p>
<p><b>3. 怎么选指标</b></p>
<ul>
<li><b>Recall@k</b>：RAG 的主指标。k 取线上 Rerank 之后真正喂给模型的数量（YokeAgent 是 5）。</li>
<li><b>MRR</b>：模型对前面的片段注意力更高（lost in the middle），而且上下文预算紧张时会裁掉后面的片段，排序很重要。</li>
<li><b>Hit@k</b>：单跳题为主时最直观，和"用户能不能得到答案"最接近。</li>
<li><b>nDCG</b>：有多个正确片段、而且有"更相关 / 一般相关"等级时用，搜索团队常用。</li>
<li><b>Precision@k</b>：RAG 里不太看重，多塞几个无关片段影响有限；但上下文很贵时要看。</li>
</ul>
<p><b>4. 分两段测</b>：召回阶段（top 50）看 Recall@50，判断"有没有进候选池"；Rerank 之后（top 5）看 Recall@5 和 MRR，判断"排序有没有把它提上来"。两段一对比就知道该改召回还是改 Rerank（第 95 天的排查就用这个思路）。</p>
<p><b>5. 注意事项</b></p>
<ul>
<li>无答案题不参与检索指标（gold 为空，Recall 没法算），单独统计"拒答率"。</li>
<li>题量少时一两道题就能让指标跳 0.1 以上，50 题的评测集，差异小于 0.02～0.04 不要下结论，看逐题变化。</li>
<li>指标按题型拆开看：总分涨了，可能是单跳涨了、多跳跌了。</li>
</ul>
<p><b>在 YokeAgent 里</b>：评测脚本对每个知识库输出 Recall@5、MRR、按题型拆分的表格和"没命中题清单"，M14 报告直接用。</p>
<p><b>面试这样答：</b>检索我主要看 Recall@k 和 MRR。Recall@k 是应命中的片段有几成出现在前 k 个，k 和线上喂给模型的数量一致；MRR 是第一个正确片段名次的倒数求平均，反映排序好不好，因为模型对靠前的内容更敏感，裁剪时也是先丢后面的。多跳题要看 Recall 而不只是 Hit。我会分召回和 Rerank 两段测，判断问题出在哪一段，报告里除了平均值还列出没命中的题逐题分析，题量少时小于几个百分点的差异不下结论。</p>`,
    code: {"file":"day93_retrieval_metrics.py","verified":true,"src":"# 检索指标手算：Hit@k、Recall@k、MRR、nDCG@k；用固定的小评测集对比两种检索\nimport math\n\n# 每题的 gold 片段（无答案题不参与检索指标，单独统计拒答率）\nGOLD = {\"q1\": {\"c1\"}, \"q2\": {\"c2\"}, \"q3\": {\"c1\", \"c3\"}, \"q4\": {\"c4\"}, \"q5\": {\"c5\"}}\n# 两种检索器对每道题返回的排序结果（真实项目里是跑出来的，这里固定下来方便核对）\nRUNS = {\n    \"纯向量\": {\"q1\": [\"c1\", \"c2\", \"c3\"], \"q2\": [\"c1\", \"c3\", \"c2\"], \"q3\": [\"c1\", \"c2\", \"c4\"],\n             \"q4\": [\"c2\", \"c3\", \"c1\"], \"q5\": [\"c9\", \"c5\", \"c1\"]},\n    \"混合+RRF\": {\"q1\": [\"c1\", \"c3\", \"c2\"], \"q2\": [\"c2\", \"c1\", \"c3\"], \"q3\": [\"c3\", \"c1\", \"c2\"],\n               \"q4\": [\"c2\", \"c4\", \"c1\"], \"q5\": [\"c5\", \"c9\", \"c2\"]},\n}\n\ndef hit_at_k(ranked: list[str], gold: set[str], k: int) -> float:\n    return 1.0 if set(ranked[:k]) & gold else 0.0        # top k 里至少命中一个\n\ndef recall_at_k(ranked: list[str], gold: set[str], k: int) -> float:\n    return len(set(ranked[:k]) & gold) / len(gold)       # 应命中的片段找回了几成\n\ndef reciprocal_rank(ranked: list[str], gold: set[str]) -> float:\n    for i, c in enumerate(ranked, 1):\n        if c in gold:\n            return 1 / i                                   # 第一个命中排第几，取倒数\n    return 0.0\n\ndef ndcg_at_k(ranked: list[str], gold: set[str], k: int) -> float:\n    dcg = sum(1 / math.log2(i + 1) for i, c in enumerate(ranked[:k], 1) if c in gold)\n    ideal = sum(1 / math.log2(i + 1) for i in range(1, min(len(gold), k) + 1))\n    return dcg / ideal\n\ndef evaluate(run: dict[str, list[str]], k: int) -> dict[str, float]:\n    n = len(GOLD)\n    return {f\"Hit@{k}\": sum(hit_at_k(run[q], g, k) for q, g in GOLD.items()) / n,\n            f\"Recall@{k}\": sum(recall_at_k(run[q], g, k) for q, g in GOLD.items()) / n,\n            \"MRR\": sum(reciprocal_rank(run[q], g) for q, g in GOLD.items()) / n,\n            f\"nDCG@{k}\": sum(ndcg_at_k(run[q], g, k) for q, g in GOLD.items()) / n}\n\nprint(\"q3 纯向量逐题:\", \"Hit@1\", hit_at_k(RUNS[\"纯向量\"][\"q3\"], GOLD[\"q3\"], 1),\n      \"Recall@3\", recall_at_k(RUNS[\"纯向量\"][\"q3\"], GOLD[\"q3\"], 3), \"RR\", reciprocal_rank(RUNS[\"纯向量\"][\"q3\"], GOLD[\"q3\"]))\nprint(\"q2 纯向量 RR:\", round(reciprocal_rank(RUNS[\"纯向量\"][\"q2\"], GOLD[\"q2\"]), 4))\nfor k in (1, 3):\n    for name, run in RUNS.items():\n        print(f\"k={k} {name}\", {m: round(v, 4) for m, v in evaluate(run, k).items()})\nbad = [q for q in GOLD if reciprocal_rank(RUNS[\"纯向量\"][q], GOLD[q]) < 1]\nprint(\"纯向量第一名没命中的题:\", bad)","run":"python day93_retrieval_metrics.py","output":"q3 纯向量逐题: Hit@1 1.0 Recall@3 0.5 RR 1.0\nq2 纯向量 RR: 0.3333\nk=1 纯向量 {'Hit@1': 0.4, 'Recall@1': 0.3, 'MRR': 0.5667, 'nDCG@1': 0.4}\nk=1 混合+RRF {'Hit@1': 0.8, 'Recall@1': 0.7, 'MRR': 0.9, 'nDCG@1': 0.8}\nk=3 纯向量 {'Hit@3': 0.8, 'Recall@3': 0.7, 'MRR': 0.5667, 'nDCG@3': 0.5488}\nk=3 混合+RRF {'Hit@3': 1.0, 'Recall@3': 1.0, 'MRR': 0.9, 'nDCG@3': 0.9262}\n纯向量第一名没命中的题: ['q2', 'q4', 'q5']"},
    quiz: [
      {"code":"ranked = [\"c2\", \"c4\", \"c1\"]; gold = {\"c4\"}\nprint(reciprocal_rank(ranked, gold))","opts":["1.0","0.5","0.3333"],"ans":1,"explain":"第一个正确结果 c4 排第 2，RR = 1/2 = 0.5。"},
      {"code":"ranked = [\"c1\", \"c2\", \"c4\"]; gold = {\"c1\", \"c3\"}\nprint(recall_at_k(ranked, gold, 3), hit_at_k(ranked, gold, 3))","opts":["1.0 1.0","0.5 1.0","0.5 0.5"],"ans":1,"explain":"两个 gold 只找到 c1，Recall = 0.5；但 top 3 里有命中，Hit = 1.0。"},
      {"code":"# 今天代码：纯向量检索 k=3 的 MRR\n# q1=1, q2=1/3, q3=1, q4=0, q5=1/2","opts":["0.5667","0.7","0.8"],"ans":0,"explain":"(1 + 0.3333 + 1 + 0 + 0.5) / 5 = 0.5667，和代码输出一致。"},
      {"code":"Recall@5 从 0.92 提升到 0.94，评测集只有 50 题，应该怎么看？","opts":["明显提升，马上上线","只差 1 道题，先看逐题变化再下结论","说明评测集有 bug"],"ans":1,"explain":"50 题里 1 道题就是 0.02，可能是随机波动，要看具体哪道题变了、其他题有没有变差。"},
    ],
    recall: [
      ["Recall@k 和 MRR 分别衡量什么？","Recall@k：应命中的片段有几成进了前 k 个，看找没找到；MRR：第一个正确结果名次倒数的平均，看排得靠不靠前。"],
      ["为什么要分召回和 Rerank 两段测指标？","Recall@50 低说明候选池里就没有，要改召回；Recall@50 高但 Recall@5 低说明排序没提上来，要改 Rerank。"],
    ],
    task: `在今天的代码上：① 加一个 <code>precision_at_k</code>，输出两个检索器的 Precision@3；② 给 RUNS 加一个"混合 + Rerank"，自己编排序结果，让它的 Recall@3 和混合一样、但 MRR 更高；③ 把结果打印成 Markdown 表格。交付：代码 + 表格 + 一句话说明"为什么 MRR 提高了而 Recall 没变"。`,
    ai: "我今天学了检索评测指标 Hit@k、Recall@k、MRR、nDCG，代码如下（粘贴）。请你给我出 3 道手算题：每题给一个排序列表和 gold 集合，让我算出这几个指标，算完你只告诉我对错和哪一步错了，不要直接给答案；最后问我一个\"这种情况该看哪个指标\"的场景题。",
  },

  94: {
    goal: "能用 LLM-as-Judge 算忠实度和答案相关性：拆结论、逐条评审、解析 JSON、处理坏输出，并说清评审模型的偏差和校准方法",
    why: "检索指标只能说明\"资料找对了\"，答案有没有编、有没有跑题要靠生成指标；M14 要交忠实度数字，面试也常问\"LLM 当评委靠谱吗\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>LLM-as-Judge</td><td>用一个大模型按评分规则给另一个模型的输出打分</td></tr>
<tr><td>忠实度 faithfulness</td><td>答案里的结论有几成能被给定资料支持，衡量有没有编</td></tr>
<tr><td>答案相关性 answer relevancy</td><td>答案是不是在回答这个问题，衡量有没有跑题</td></tr>
<tr><td>结论拆分 claim</td><td>把答案拆成一条条能单独判断对错的陈述</td></tr>
<tr><td>评分规则 rubric</td><td>写给评审模型的打分标准，越具体越稳定</td></tr>
<tr><td>一致率</td><td>评审模型和人工标注结果相同的比例，用来校准评审</td></tr>
</table>
<p><b>结论</b>：<b>忠实度 = 被资料支持的结论数 / 结论总数</b>，衡量幻觉；<b>答案相关性</b>衡量答非所问。两者都用 LLM 评审，但评审本身会出错，所以要：二元判断而不是 1～10 打分、给明确规则、输出 JSON 并校验、解析失败按不通过算、定期和人工标注对一致率。</p>
<p><b>1. 忠实度怎么算（今天代码）</b></p>
<ol>
<li><b>拆结论</b>：把答案按句拆成 3 条。真实项目里让 LLM 拆，因为一句话可能包含两个结论。</li>
<li><b>逐条评审</b>：每条结论 + 资料发给评审模型，问"资料是否支持这条结论"，只能回答 supported / unsupported。</li>
<li><b>算分</b>：今天 3 条里"赠送优惠券"资料没提，忠实度 = 2/3 = 0.67。</li>
</ol>
<p>注意第 2 条结论的评审输出带了 markdown 围栏 <code>&#96;&#96;&#96;json</code>，第 3 条第一次输出了"好的，我认为……"这种非 JSON。代码先剥围栏再解析，解析失败重试一次，还失败就<b>按不通过算</b>。评审出错时宁严勿松，不然坏输出会把分数抬高。真实项目里用第 10 周的结构化输出（JSON Schema）能大幅减少格式问题。</p>
<p><b>2. 答案相关性怎么算</b>：Ragas 的做法是让模型<b>根据答案反推几个问题</b>，再算这些问题和原问题的 Embedding 相似度平均值。答案切题，反推出来的问题就和原问题很像。今天代码里切题答案得 0.623，跑题答案得 0.141。注意它<b>不管答案对不对</b>，只管切不切题，所以要和忠实度一起看。</p>
<p><b>3. 四个常用的 RAG 指标（Ragas 的分法）</b></p>
<table>
<tr><th>指标</th><th>输入</th><th>回答的问题</th></tr>
<tr><td>Context Recall</td><td>标准答案 + 检索片段</td><td>需要的资料都找到了吗</td></tr>
<tr><td>Context Precision</td><td>问题 + 检索片段</td><td>找到的资料里有用的排在前面吗</td></tr>
<tr><td>Faithfulness</td><td>答案 + 检索片段</td><td>答案有没有编</td></tr>
<tr><td>Answer Relevancy</td><td>问题 + 答案</td><td>答案有没有跑题</td></tr>
</table>
<p>有标准答案时，还可以加<b>正确性</b>（答案和标准答案是否一致）。忠实度高不代表正确：资料本身过期了，答案忠实于资料也是错的。</p>
<p><b>4. 评审模型的偏差和对策</b></p>
<table>
<tr><th>偏差</th><th>表现</th><th>对策</th></tr>
<tr><td>打分漂移</td><td>1～10 分时同一答案这次 7 分下次 8 分</td><td>改成二元判断或 3 档，temperature 设 0</td></tr>
<tr><td>位置偏差</td><td>两两比较时偏爱放在前面的</td><td>交换顺序各评一次，两次一致才算</td></tr>
<tr><td>长度偏差</td><td>偏爱更长、更"完整"的答案</td><td>规则里写明"长度不加分"</td></tr>
<tr><td>自我偏好</td><td>偏爱同一家族模型生成的答案</td><td>评审用不同厂商或更强的模型</td></tr>
<tr><td>随机性</td><td>边界情况结果摇摆</td><td>评 3 次取多数（今天代码的投票）</td></tr>
</table>
<p><b>5. 评审也要被评测</b>：抽 50～100 条让人工标注，算评审模型和人的一致率，低于 85%～90% 就改规则或换模型。规则改了要重新对一致率。评审成本也不低：每题拆出 3～5 条结论，每条一次调用，用便宜模型做初筛、只把边界情况交给强模型。</p>
<p><b>在 YokeAgent 里</b>：评测脚本里的 Judge 走模型网关（第 11 周），固定评审模型和 Prompt 版本，报告里写明"评审模型 + Prompt 版本 + 一致率"，换评审模型时先重测一致率。</p>
<p><b>面试这样答：</b>生成质量我主要看忠实度和答案相关性。忠实度是把答案拆成独立结论，逐条让评审模型判断资料是否支持，支持数除以总数；相关性是让模型根据答案反推问题，算和原问题的相似度。LLM 评审有打分漂移、位置偏差、长度偏差和自我偏好，所以我用二元判断、temperature 0、明确规则、JSON 输出并校验，解析失败按不通过算，评审用不同厂商的模型，边界情况多次投票。最重要的是用人工标注集校准，一致率达标才信它的分数。</p>`,
    code: {"file":"day94_llm_judge.py","verified":true,"src":"# LLM-as-Judge：忠实度（答案里的每条结论是否被资料支持）+ 答案相关性（答案是否在回答这个问题）\nimport hashlib, json, math, re\nfrom collections import Counter\n\nCONTEXT = \"[1] VIP 用户 30 天内可退款。[2] 退款原路退回，5 个工作日内到账。\"\nQUESTION = \"VIP 退款多久到账？\"\nANSWER = \"VIP 用户 30 天内可以退款。退款 5 个工作日内到账。退款会额外赠送优惠券。\"\n\nJUDGE_PROMPT = \"\"\"你是严格的评审。只根据<资料>判断<结论>是否被支持，不要用你自己的知识。\n输出 JSON：{{\"verdict\": \"supported\" 或 \"unsupported\", \"reason\": \"一句话\"}}\n<资料>{context}</资料>\n<结论>{claim}</结论>\"\"\"\n\n# 假评审模型：按调用顺序返回脚本化输出，其中故意混入带 markdown 围栏的、格式坏掉的输出\nSCRIPT = iter([\n    '{\"verdict\": \"supported\", \"reason\": \"[1] 写了 30 天\"}',\n    '```json\\n{\"verdict\": \"supported\", \"reason\": \"[2] 写了 5 个工作日\"}\\n```',\n    '好的，我认为这条不被支持',                               # 第一次格式坏了，要重试\n    '{\"verdict\": \"unsupported\", \"reason\": \"资料没提优惠券\"}',\n])\ndef fake_judge(prompt: str) -> str:\n    return next(SCRIPT)\n\ndef parse_verdict(raw: str) -> dict:\n    raw = re.sub(r\"^```(json)?|```$\", \"\", raw.strip(), flags=re.M).strip()\n    data = json.loads(raw)\n    if data.get(\"verdict\") not in {\"supported\", \"unsupported\"}:\n        raise ValueError(\"verdict 取值非法\")\n    return data\n\ndef judge_claim(claim: str, retries: int = 2) -> dict:\n    for attempt in range(1, retries + 1):\n        try:\n            return parse_verdict(fake_judge(JUDGE_PROMPT.format(context=CONTEXT, claim=claim))) | {\"attempt\": attempt}\n        except (json.JSONDecodeError, ValueError):\n            continue\n    return {\"verdict\": \"unsupported\", \"reason\": \"评审输出无法解析\", \"attempt\": retries}   # 解析失败按不通过算，宁严勿松\n\ndef embed(t: str, dim: int = 64) -> list[float]:\n    v = [0.0] * dim\n    for i in range(len(t) - 1):\n        v[int(hashlib.md5(t[i:i + 2].encode()).hexdigest(), 16) % dim] += 1\n    n = math.sqrt(sum(x * x for x in v)) or 1.0\n    return [x / n for x in v]\n\ndef answer_relevancy(question: str, generated: list[str]) -> float:\n    # 思路同 Ragas：让模型根据答案反推几个问题，和原问题越像，说明答案越切题\n    q = embed(question)\n    return sum(sum(a * b for a, b in zip(q, embed(g))) for g in generated) / len(generated)\n\nclaims = [s for s in re.split(r\"(?<=。)\", ANSWER) if s]\nresults = [judge_claim(c) for c in claims]\nfor c, r in zip(claims, results):\n    print(r[\"verdict\"], f\"(第 {r['attempt']} 次)\", c, \"|\", r[\"reason\"])\nsupported = sum(r[\"verdict\"] == \"supported\" for r in results)\nprint(f\"忠实度 = {supported}/{len(claims)} = {supported / len(claims):.2f}\")\n\n# 假模型根据两个不同答案反推出的问题（真实项目里同样是一次 LLM 调用）\non_topic = [\"VIP 退款多久能到账？\", \"VIP 的退款几天到账？\", \"退款到账要多久？\"]\noff_topic = [\"VIP 有什么权益？\", \"优惠券怎么用？\", \"怎么开发票？\"]\nprint(\"相关性（切题答案）:\", round(answer_relevancy(QUESTION, on_topic), 3))\nprint(\"相关性（跑题答案）:\", round(answer_relevancy(QUESTION, off_topic), 3))\n\nvotes = Counter([\"supported\", \"unsupported\", \"supported\"])   # 同一条结论评 3 次取多数，降低评审的随机性\nprint(\"3 次投票:\", dict(sorted(votes.items())), \"->\", votes.most_common(1)[0][0])","run":"python day94_llm_judge.py","output":"supported (第 1 次) VIP 用户 30 天内可以退款。 | [1] 写了 30 天\nsupported (第 1 次) 退款 5 个工作日内到账。 | [2] 写了 5 个工作日\nunsupported (第 2 次) 退款会额外赠送优惠券。 | 资料没提优惠券\n忠实度 = 2/3 = 0.67\n相关性（切题答案）: 0.623\n相关性（跑题答案）: 0.141\n3 次投票: {'supported': 2, 'unsupported': 1} -> supported"},
    quiz: [
      {"code":"# 今天代码：3 条结论，第 3 条\"赠送优惠券\"资料里没有\nprint(f\"{supported / len(claims):.2f}\")","opts":["1.00","0.67","0.33"],"ans":1,"explain":"2 条被支持，2/3 = 0.67。"},
      {"code":"评审模型连续 2 次都没输出合法 JSON，今天代码怎么处理？","opts":["跳过这条结论，不计入分母","按 unsupported 计入，宁严勿松","按 supported 计入"],"ans":1,"explain":"跳过或算通过都会让分数虚高，评审出错时按不通过算更安全。"},
      {"code":"答案是\"VIP 有专属客服和免运费券\"，问题是\"VIP 退款多久到账\"。资料里确实写了专属客服和免运费券。哪个指标会低？","opts":["忠实度","答案相关性","两个都高"],"ans":1,"explain":"内容都有出处，忠实度高；但完全没回答到账时间，相关性低。"},
      {"code":"让 LLM 两两比较 A、B 两个答案，怎么减少位置偏差？","opts":["总是把好的放前面","交换顺序各评一次，两次一致才算数","让答案更长"],"ans":1,"explain":"评审模型常偏爱第一个，交换顺序后结论仍一致才可信。"},
    ],
    recall: [
      ["忠实度怎么算？","把答案拆成独立结论，逐条让评审模型判断是否被检索资料支持，支持数 / 结论总数。"],
      ["LLM-as-Judge 有哪些偏差，怎么让它可信？","打分漂移、位置偏差、长度偏差、自我偏好；用二元判断、temperature 0、明确规则、换厂商模型、多次投票，并和人工标注对一致率。"],
    ],
    task: `在今天的代码上：① 写一个 <code>split_claims</code> 的改进版：遇到"，并且"或"；"时也拆成两条结论；② 准备 6 条结论，自己当"人工标注"写下 supported / unsupported，再和 <code>fake_judge</code> 脚本化的结果比，算出一致率；③ 让一致率故意低于 80%，打印一行"评审不可信，需要改规则"。交付：代码 + 输出。`,
    ai: "我今天学了 LLM-as-Judge，实现了忠实度和答案相关性的计算（粘贴代码和评审 Prompt）。请你扮演评测负责人，挑我评审 Prompt 的毛病：每次指出一个可能导致评审不准的地方（比如规则模糊、没说怎么处理部分支持），问我怎么改，等我回答后再指出下一个，不要直接给改好的 Prompt。",
  },

  95: {
    goal: "能按链路从前往后定位 RAG 失败的根因：知识缺失、解析丢失、召回失败、排序失败、上下文被裁、生成出错",
    why: "线上 RAG 答错是常态，能不能快速说出\"问题出在哪一环、怎么验证、怎么修\"是高级工程师和调包工程师的区别，面试场景题必考",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>失败模式</td><td>RAG 答错的典型原因分类</td></tr>
<tr><td>Trace 链路记录</td><td>一次问答每一步的输入输出：改写结果、召回列表、Rerank 结果、最终 Prompt、答案</td></tr>
<tr><td>知识缺失</td><td>知识库里本来就没有答案</td></tr>
<tr><td>lost in the middle</td><td>长上下文中间的内容容易被模型忽略</td></tr>
<tr><td>坏例集 bad case</td><td>线上答错的问题汇总，排查后加进评测集</td></tr>
</table>
<p><b>结论</b>：排查 RAG 不要一上来就改 Prompt。<b>沿着链路从前往后查，第一个断掉的环节就是根因</b>：原文有没有 → 切片有没有 → 召回 top 50 有没有 → Rerank top 5 有没有 → 进 Prompt 了没有 → 模型用对了没有。前提是每次问答都记了完整的 Trace。</p>
<p><b>1. 六个环节，六种修法（今天代码的判断顺序）</b></p>
<table>
<tr><th>环节</th><th>怎么判断</th><th>典型原因</th><th>修法</th></tr>
<tr><td>① 知识缺失</td><td>原文里搜不到关键事实</td><td>文档没上传、过期</td><td>补文档；加拒答约束，别让模型编（今天的 q3 编了个电话号码）</td></tr>
<tr><td>② 解析 / 切片丢失</td><td>原文有，所有切片里都没有</td><td>表格被拍平、扫描件、关键句被切断</td><td>换解析器、表格转行、调切片（今天的 q2）</td></tr>
<tr><td>③ 召回失败</td><td>gold 不在 top 50</td><td>口语和文档用词不同、专有名词、代词</td><td>查询改写、加 BM25、换 Embedding 模型</td></tr>
<tr><td>④ 排序失败</td><td>在 top 50，不在 top 5</td><td>Rerank 模型弱、top k 太小</td><td>换 Rerank、调 k、加元数据加权</td></tr>
<tr><td>⑤ 上下文被裁</td><td>在 top 5，但没进 Prompt</td><td>token 预算太紧、片段太长</td><td>压缩片段、调预算、重要的放前面</td></tr>
<tr><td>⑥ 生成出错</td><td>资料进了 Prompt，答案还是错</td><td>模型忽略资料、理解错、被其他片段干扰</td><td>改 Prompt、换模型、减少干扰片段、引用校验</td></tr>
</table>
<p>这个分类和论文 <b>Seven Failure Points When Engineering a RAG System</b>（Barnett 等，2024）的思路一致：内容缺失、排名靠后没被选中、没进上下文、没被模型抽取出来、格式错误、具体程度不对、答案不完整。</p>
<p><b>2. 为什么顺序很重要</b>：今天的 q2（银行卡几天到账）答"不知道"，表面看像生成问题，往前查才发现表格在解析时就丢了，改 Prompt 改一周也没用。同理，召回没找到的问题，换更强的模型也答不对。<b>越靠前的环节越便宜也越根本</b>。</p>
<p><b>3. 前提：Trace 要记全</b></p>
<pre>{"trace_id": "t-81f", "tenant": "acme", "question": "VIP 退款多久到账",
 "rewrite": "VIP 会员退款到账时间",
 "recall_top50": ["c1", "c3", ...], "rerank_top5": ["c1", "c3"],
 "in_prompt": ["c1"], "prompt_tokens": 1830,
 "answer": "...", "citation_check": "passed", "feedback": "thumb_down"}</pre>
<p>第 30 周会用 OpenTelemetry 和 Langfuse 把这些做成可视化 Trace，现在先把这些字段写进日志表。</p>
<p><b>4. 其他常见失败模式</b></p>
<ul>
<li><b>新旧版本冲突</b>：2024 版和 2026 版制度都在库里，模型引用了旧的。修法：元数据带生效日期，检索时过滤或加权最新版本。</li>
<li><b>片段互相矛盾</b>：不同部门文档说法不同。修法：Prompt 要求指出冲突并分别引用，而不是挑一个。</li>
<li><b>问得太宽</b>："总结一下所有报销制度"，top 5 覆盖不了。修法：识别成"总结类"问题，走 map-reduce 或第 96 天的 GraphRAG 全局检索。</li>
<li><b>答案不完整</b>：多跳题只找到一半资料（第 93 天 Recall 0.5 的 q3）。修法：问题分解、多查询。</li>
<li><b>中间被忽略</b>：关键片段在长 Prompt 中间。修法：最相关的放最前或最后，减少片段数量。</li>
</ul>
<p><b>5. 排查流程固定下来</b>：线上点"踩"的问题进坏例池 → 每周拿 Trace 自动跑一遍诊断脚本按环节分类 → 按数量最多的环节排优先级 → 修完把这些题加进评测集（第 92 天），跑评测确认没有带坏别的题。</p>
<p><b>在 YokeAgent 里</b>：问答接口把上面的 Trace 字段写进 <code>qa_traces</code> 表，后台有一个"诊断"按钮，对选中的坏例跑今天的 diagnose，输出按环节统计的饼图。</p>
<p><b>面试这样答：</b>RAG 答错我不会先改 Prompt，而是按链路从前往后查：原文有没有，切片有没有，召回 top 50 有没有，Rerank 后的 top 5 有没有，最终进 Prompt 没有，最后才是模型有没有用对。第一个断掉的环节就是根因，对应的修法分别是补文档、换解析和切片、改写和混合检索、调 Rerank、调上下文预算、改 Prompt 和模型。前提是每次问答都记完整 Trace。坏例修完要加进评测集回归，确认没有把别的题带坏。</p>`,
    code: {"file":"day95_rag_diagnose.py","verified":true,"src":"# RAG 失败排查：按链路从前往后逐段检查，第一个断掉的环节就是根因\nfrom collections import Counter\nfrom dataclasses import dataclass\n\nRAW_DOCS = {\"refund.pdf\": \"VIP 用户 30 天内可退款。到账时间见下表：| 渠道 | 天数 | | 微信 | 1 | | 银行卡 | 5 |\",\n            \"invoice.md\": \"电子发票付款后 24 小时开出。\"}\nCHUNKS = {\"c1\": \"VIP 用户 30 天内可退款。\", \"c2\": \"到账时间见下表：\",          # 表格解析时丢了\n          \"c3\": \"电子发票付款后 24 小时开出。\"}\n\n@dataclass\nclass Trace:              # 一次问答的完整链路记录，线上要落日志 / Trace 才能这样排查\n    qid: str\n    key_fact: str         # 标准答案里的关键事实\n    gold: str | None      # 标注的应命中片段\n    recall_top50: list[str]\n    rerank_top5: list[str]\n    in_prompt: list[str]  # 按 token 预算裁剪后真正进 prompt 的片段\n    answer: str\n\ndef diagnose(t: Trace) -> str:\n    if not any(t.key_fact in d for d in RAW_DOCS.values()):\n        if t.answer == \"不知道\":\n            return \"✅ 正确拒答：知识库本来就没有\"\n        return \"① 知识缺失还编了答案：补文档 + 加拒答约束\"\n    if not any(t.key_fact in c for c in CHUNKS.values()):\n        return \"② 解析/切片丢失：原文有、切片没有，查解析器和切片\"\n    if t.gold not in t.recall_top50:\n        return \"③ 召回失败：查 Embedding、查询改写、加关键词召回\"\n    if t.gold not in t.rerank_top5:\n        return \"④ 排序失败：查 Rerank 模型和 top k\"\n    if t.gold not in t.in_prompt:\n        return \"⑤ 上下文被裁掉：查 token 预算和片段排序\"\n    if t.key_fact not in t.answer:\n        return \"⑥ 生成问题：资料给了但没用上或答错，查 Prompt 和模型\"\n    return \"✅ 正常\"\n\ntraces = [\n    Trace(\"q1\", \"30 天\", \"c1\", [\"c1\", \"c3\"], [\"c1\"], [\"c1\"], \"VIP 30 天内可退款[1]\"),\n    Trace(\"q2\", \"银行卡 | 5\", \"c2\", [\"c2\"], [\"c2\"], [\"c2\"], \"不知道\"),\n    Trace(\"q3\", \"客服电话\", None, [\"c1\"], [\"c1\"], [\"c1\"], \"VIP 客服电话 400-800-1234\"),\n    Trace(\"q4\", \"24 小时\", \"c3\", [\"c1\", \"c2\"], [\"c1\"], [\"c1\"], \"不知道\"),\n    Trace(\"q5\", \"24 小时\", \"c3\", [\"c1\", \"c2\", \"c3\"], [\"c1\", \"c2\"], [\"c1\"], \"不知道\"),\n    Trace(\"q6\", \"24 小时\", \"c3\", [\"c3\", \"c1\"], [\"c1\", \"c3\"], [\"c1\"], \"不知道\"),\n    Trace(\"q7\", \"30 天\", \"c1\", [\"c1\"], [\"c1\"], [\"c1\"], \"VIP 7 天内可退款[1]\"),\n    Trace(\"q8\", \"年会地点\", None, [\"c3\"], [\"c3\"], [\"c3\"], \"不知道\"),\n]\nresults = {t.qid: diagnose(t) for t in traces}\nfor qid, r in results.items():\n    print(qid, r)\nstage = Counter(r.split(\"：\")[0] for r in results.values())\nprint(\"按环节统计:\", dict(sorted(stage.items())))","run":"python day95_rag_diagnose.py","output":"q1 ✅ 正常\nq2 ② 解析/切片丢失：原文有、切片没有，查解析器和切片\nq3 ① 知识缺失还编了答案：补文档 + 加拒答约束\nq4 ③ 召回失败：查 Embedding、查询改写、加关键词召回\nq5 ④ 排序失败：查 Rerank 模型和 top k\nq6 ⑤ 上下文被裁掉：查 token 预算和片段排序\nq7 ⑥ 生成问题：资料给了但没用上或答错，查 Prompt 和模型\nq8 ✅ 正确拒答：知识库本来就没有\n按环节统计: {'① 知识缺失还编了答案': 1, '② 解析/切片丢失': 1, '③ 召回失败': 1, '④ 排序失败': 1, '⑤ 上下文被裁掉': 1, '⑥ 生成问题': 1, '✅ 正常': 1, '✅ 正确拒答': 1}"},
    quiz: [
      {"code":"# 今天代码：q5 的 gold=c3，召回 top50 有 c3，Rerank top5 = [c1, c2]\nprint(diagnose(q5))","opts":["③ 召回失败","④ 排序失败","⑥ 生成问题"],"ans":1,"explain":"候选池里有 c3，Rerank 之后没进前 5，问题出在排序。"},
      {"code":"原文 PDF 里有\"银行卡 | 5\"，所有切片里都找不到这段，这是哪个环节的问题？","opts":["召回失败","解析 / 切片丢失","生成问题"],"ans":1,"explain":"原文有、切片没有，内容在入库前就丢了，检索和模型都救不回来。"},
      {"code":"知识库里没有客服电话，模型回答\"客服电话 400-800-1234\"，最该做的两件事？","opts":["换更大的模型","补文档 + 加强拒答约束（阈值和 Prompt）","调大 top k"],"ans":1,"explain":"知识缺失时模型用自己的知识编了答案，一要补内容，二要让它在资料不足时说不知道。"},
      {"code":"为什么排查顺序要从前往后？","opts":["前面的代码更好改","前面的环节断了，后面怎么调都没用，而且越前越便宜","论文规定的"],"ans":1,"explain":"比如解析丢了内容，改 Prompt 改再多也答不对。"},
    ],
    recall: [
      ["RAG 答错的排查顺序？","原文有没有 → 切片有没有 → 召回 top 50 有没有 → Rerank top 5 有没有 → 进 Prompt 没有 → 模型用对没有，第一个断掉的就是根因。"],
      ["排查 RAG 问题的前提是什么？","每次问答记完整 Trace：改写结果、召回列表、Rerank 结果、进 Prompt 的片段、答案和用户反馈。"],
    ],
    task: `在今天的代码上：① 加一个环节"新旧版本冲突"：Trace 里加 <code>versions</code> 字段，进 Prompt 的片段里同时有 2024 和 2026 版本时判为这一类；② 编 3 条你在 M13 里真实遇到（或能想到）的坏例，写成 Trace 跑诊断；③ 输出按环节统计。交付：代码 + 输出 + 每条坏例的修法一句话。`,
    ai: "我今天学了 RAG 失败模式的排查方法（粘贴代码）。请你扮演线上值班的同事，给我描述 4 个用户投诉（只描述现象，比如\"问银行卡到账时间总说不知道\"），每次一个，让我说先看 Trace 里的哪个字段、怎么判断是哪一环、怎么修；我答完你再告诉我真实原因，并追问一个验证方法。",
  },

  96: {
    goal: "能说清 GraphRAG 和 Agentic RAG 各自解决什么问题、怎么工作、代价是什么，并用代码跑通图上多跳和多轮检索",
    why: "普通 RAG 对多跳问题和总结类问题很吃力；GraphRAG 和 Agentic RAG 是面试里的\"进阶题\"，Agentic RAG 也是下一阶段 Agent 的入口",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>知识图谱</td><td>用"实体 - 关系 - 实体"三元组表示知识，比如（张三，所属部门，研发部）</td></tr>
<tr><td>GraphRAG</td><td>入库时用 LLM 抽取实体关系建图，检索时沿图找相关内容</td></tr>
<tr><td>社区摘要</td><td>把图里联系紧密的一群实体聚成"社区"，提前为每个社区写摘要，回答全局问题</td></tr>
<tr><td>Agentic RAG</td><td>把检索做成工具，让模型自己决定搜什么、搜几次、什么时候停</td></tr>
<tr><td>多跳 multi-hop</td><td>答案要经过好几步推理才能拿到，每一步依赖上一步的结果</td></tr>
</table>
<p><b>结论</b>：普通 RAG 是"<b>一次检索、一次生成</b>"，适合单跳事实题。<b>GraphRAG</b> 用入库时建好的关系图解决多跳和全局总结；<b>Agentic RAG</b> 用多轮检索 + 模型决策解决多跳和复杂问题。两者都更贵、更慢，先用评测集证明普通 RAG 不够再上。</p>
<p><b>1. 普通 RAG 为什么答不好多跳题</b>：问"YokePro 负责人所在部门的报销上限"，答案要走三步：YokePro → 张三 → 研发部 → 800 元。一次检索时，第二跳"张三属于研发部"里没有问题中的任何关键词，很难被召回。今天代码一次检索拿到 c1 和 c3，<b>缺了 c2</b>，而 c3 只是因为同分时 id 排在 c4（市场部）前面碰巧选对，换个顺序就答错了。</p>
<p><b>2. GraphRAG 怎么做（以微软 GraphRAG 的思路为准）</b></p>
<ol>
<li><b>入库</b>：每个切片让 LLM 抽取实体和关系，合并同名实体，建成图；每条边记住出自哪个切片（今天 TRIPLES 的第 4 列），回答时才能引用。</li>
<li><b>聚社区</b>：用 Leiden 等社区发现算法把图分成若干群，为每个社区生成摘要。</li>
<li><b>Local Search</b>：问题里有具体实体时，从实体出发沿边走几跳，收集相关的三元组和原始切片。今天的 <code>graph_walk</code> 就是这个，三跳拿到 800 元和证据 c1、c2、c3。</li>
<li><b>Global Search</b>：问"所有报销制度有什么共同点"这种全局问题，对社区摘要做 map-reduce，普通 RAG 的 top 5 根本覆盖不了。</li>
</ol>
<p><b>代价</b>：入库时每个切片都要调 LLM 抽取，成本是普通 RAG 的几倍到几十倍；文档更新后图要增量维护；实体合并（"张三""张总""zhangsan"）容易出错。轻量方案有 LightRAG 等，入库成本低一些。</p>
<p><b>3. Agentic RAG 怎么做</b>：把 <code>search(query)</code> 做成第 10 周学的工具，模型在循环里决定下一步：</p>
<pre>while 步数 &lt; 上限:
    动作 = 模型(问题 + 已经检索到的内容)
    if 动作 == 回答: 校验引用 → 返回
    if 动作 == 检索: 结果 = search(动作.query)，追加到消息里</pre>
<p>今天的代码里，模型三次检索分别拿到 c1、c2、c3，第 4 步回答并引用这三个片段。程序检查引用的片段<b>是不是自己真的检索到的</b>（"非法引用"为空才通过）。几个必须有的护栏：<b>最大步数</b>（防止一直搜）、<b>每步超时</b>、<b>总 token 预算</b>、<b>引用校验</b>。这其实就是一个最小的 Agent Loop，第 17 周会正式手写。</p>
<p><b>4. 相关的变体</b></p>
<ul>
<li><b>Self-RAG</b>：模型自己判断要不要检索、检索结果有没有用、答案是否被支持。</li>
<li><b>Corrective RAG（CRAG）</b>：先给检索结果打分，质量差就改写问题重搜，或者转去网页搜索。</li>
<li><b>路由</b>：先判断问题类型，事实题走普通 RAG，多跳走 Agentic，总结题走 GraphRAG Global。</li>
</ul>
<p><b>5. 怎么选</b></p>
<table>
<tr><th>方案</th><th>擅长</th><th>代价</th><th>什么时候用</th></tr>
<tr><td>普通 RAG</td><td>单跳事实题</td><td>最低，1 次检索 + 1 次生成</td><td>默认方案，大部分 FAQ 和制度问答</td></tr>
<tr><td>GraphRAG</td><td>实体关系多跳、全局总结</td><td>入库很贵，图要维护</td><td>实体关系密集的领域（组织架构、供应链、案件）</td></tr>
<tr><td>Agentic RAG</td><td>多跳、需要追问的复杂问题</td><td>时延和 token 是普通 RAG 的几倍，结果不稳定</td><td>问题复杂、用户能接受多等几秒</td></tr>
</table>
<p><b>在 YokeAgent 里</b>：第 13～16 周先做好普通 RAG 并用评测集打底；评测里多跳题明显偏低时，在 Agent 阶段把知识库检索注册成工具（<code>kb_search</code>），由 Agent 多轮调用，这就是 Agentic RAG，不需要另起一套。</p>
<p><b>面试这样答：</b>普通 RAG 一次检索一次生成，多跳题的中间环节因为没有问题里的关键词很难被召回，总结类问题 top k 也覆盖不了。GraphRAG 在入库时用 LLM 抽实体关系建图并做社区摘要，局部问题沿图多跳，全局问题对社区摘要做 map-reduce，代价是入库成本高、图要维护。Agentic RAG 把检索做成工具，让模型多轮决定搜什么，配合最大步数、超时、token 预算和引用校验。我的做法是普通 RAG 打底，用评测集证明多跳题不行再按问题类型路由到这两种方案。</p>`,
    code: {"file":"day96_graph_agentic_rag.py","verified":true,"src":"# GraphRAG：用三元组图做多跳；Agentic RAG：让（假）模型决定搜什么、搜几次、什么时候停\nimport json\nfrom collections import defaultdict\n\nCHUNKS = {\"c1\": \"YokePro 项目的负责人是张三。\", \"c2\": \"张三属于研发部。\",\n          \"c3\": \"研发部的差旅报销上限是每晚 800 元。\", \"c4\": \"市场部的差旅报销上限是每晚 600 元。\"}\n# GraphRAG 入库时让 LLM 从每个切片抽取 (实体, 关系, 实体)，这里直接写出抽取结果\nTRIPLES = [(\"YokePro\", \"负责人\", \"张三\", \"c1\"), (\"张三\", \"所属部门\", \"研发部\", \"c2\"),\n           (\"研发部\", \"报销上限\", \"每晚 800 元\", \"c3\"), (\"市场部\", \"报销上限\", \"每晚 600 元\", \"c4\")]\nGRAPH: dict[str, list[tuple[str, str, str]]] = defaultdict(list)\nfor h, r, t, src in TRIPLES:\n    GRAPH[h].append((r, t, src))\n\ndef graph_walk(start: str, relations: list[str]) -> tuple[str, list[str]]:\n    node, path = start, []\n    for rel in relations:                      # 沿着关系一跳一跳走，每跳记下证据片段\n        r, node, src = next(e for e in GRAPH[node] if e[0] == rel)\n        path.append(src)\n    return node, path\n\ndef keyword_search(q: str, k: int = 2) -> list[str]:\n    score = {cid: sum(w in t for w in q.split()) for cid, t in CHUNKS.items()}\n    return [cid for cid in sorted(score, key=lambda c: (-score[c], c)) if score[cid] > 0][:k]\n\nquestion = \"YokePro 负责人 所在部门 报销上限\"\nprint(\"一次检索 top2:\", keyword_search(question), \"<- 缺第二跳 c2；c3 只是同分时碰巧排在 c4 前面\")\nprint(\"图上三跳:\", graph_walk(\"YokePro\", [\"负责人\", \"所属部门\", \"报销上限\"]))\n\n# Agentic RAG：假模型按脚本输出\"下一步动作\"，真实项目里就是带 search 工具的 tool calling\nSCRIPT = iter([\n    {\"action\": \"search\", \"query\": \"YokePro 负责人\"},\n    {\"action\": \"search\", \"query\": \"张三 属于\"},\n    {\"action\": \"search\", \"query\": \"研发部 报销上限\"},\n    {\"action\": \"answer\", \"text\": \"每晚 800 元\", \"cite\": [\"c1\", \"c2\", \"c3\"]},\n])\ndef fake_llm(messages: list[dict]) -> dict:\n    return next(SCRIPT)\n\ndef agentic_rag(question: str, max_steps: int = 5) -> dict:\n    messages, seen = [{\"role\": \"user\", \"content\": question}], []\n    for step in range(1, max_steps + 1):       # 一定要有步数上限，防止模型一直搜下去\n        act = fake_llm(messages)\n        if act[\"action\"] == \"answer\":\n            missing = [c for c in act[\"cite\"] if c not in seen]   # 只能引用自己真正检索到的片段\n            return {\"answer\": act[\"text\"], \"steps\": step, \"cite\": act[\"cite\"], \"非法引用\": missing}\n        hits = keyword_search(act[\"query\"], k=1)\n        seen += hits\n        print(f\"第 {step} 步 search({act['query']}) -> {hits} {CHUNKS[hits[0]]}\")\n        messages.append({\"role\": \"tool\", \"content\": json.dumps({h: CHUNKS[h] for h in hits}, ensure_ascii=False)})\n    return {\"answer\": \"不知道\", \"steps\": max_steps, \"cite\": [], \"非法引用\": []}\n\nprint(agentic_rag(\"YokePro 负责人所在部门的差旅报销上限是多少？\"))","run":"python day96_graph_agentic_rag.py","output":"一次检索 top2: ['c1', 'c3'] <- 缺第二跳 c2；c3 只是同分时碰巧排在 c4 前面\n图上三跳: ('每晚 800 元', ['c1', 'c2', 'c3'])\n第 1 步 search(YokePro 负责人) -> ['c1'] YokePro 项目的负责人是张三。\n第 2 步 search(张三 属于) -> ['c2'] 张三属于研发部。\n第 3 步 search(研发部 报销上限) -> ['c3'] 研发部的差旅报销上限是每晚 800 元。\n{'answer': '每晚 800 元', 'steps': 4, 'cite': ['c1', 'c2', 'c3'], '非法引用': []}"},
    quiz: [
      {"code":"# 今天代码：一次关键词检索 top2\nprint(keyword_search(\"YokePro 负责人 所在部门 报销上限\"))","opts":["['c1', 'c2']","['c1', 'c3']","['c3', 'c4']"],"ans":1,"explain":"c1 命中 YokePro 和负责人得 2 分；c3、c4 都只命中\"报销上限\"得 1 分，同分按 id 排，c3 在前。c2 一个词都没命中。"},
      {"code":"\"把所有部门的报销制度对比总结一下\"，最适合哪种方案？","opts":["普通 RAG top 5","GraphRAG 的 Global Search（社区摘要 map-reduce）","只用 BM25"],"ans":1,"explain":"全局总结类问题需要覆盖大量文档，top 5 不够；社区摘要提前做好了聚合。"},
      {"code":"Agentic RAG 里最不能少的护栏是？","opts":["更长的系统提示词","最大步数、超时和 token 预算","更高的 temperature"],"ans":1,"explain":"模型可能一直搜下去或越搜越偏，必须有步数和预算上限，到了上限就收尾或回答不知道。"},
      {"code":"GraphRAG 相比普通 RAG 最大的代价在哪？","opts":["检索时要用 GPU","入库时每个切片都要调 LLM 抽取实体关系，成本高，图还要维护","不能引用来源"],"ans":1,"explain":"建图要对每个切片调 LLM，文档更新后要增量维护图，实体合并也容易出错。"},
    ],
    recall: [
      ["GraphRAG 怎么工作？","入库时 LLM 抽取实体关系建图并聚社区写摘要；局部问题从实体出发沿边多跳，全局问题对社区摘要做 map-reduce。"],
      ["Agentic RAG 和普通 RAG 的区别？","普通 RAG 一次检索一次生成；Agentic RAG 把检索做成工具，模型多轮决定搜什么、何时停，要配步数、超时、预算和引用校验。"],
    ],
    task: `在今天的代码上：① 给 <code>TRIPLES</code> 加一条（李四，所属部门，市场部）和（YokeLite，负责人，李四），用 <code>graph_walk</code> 回答"YokeLite 负责人所在部门的报销上限"；② 把 <code>SCRIPT</code> 改成模型一直输出 search，确认 <code>max_steps=3</code> 时返回"不知道"。交付：代码 + 两段输出。`,
    ai: "我今天学了 GraphRAG 和 Agentic RAG（粘贴代码）。请你扮演架构评审，给我 3 个业务场景（比如公司制度问答、供应链关系查询、法律案件分析），每次一个，让我判断用普通 RAG、GraphRAG 还是 Agentic RAG，并说出代价；我答完你追问一个反例，不要直接给答案。",
  },

  97: {
    goal: "项目日 M14：建 50 题评测集，一条命令算出 recall@5、MRR 和忠实度，对比两种切片策略并写出评测报告",
    why: "这是\"我不靠感觉调 RAG\"的证据：面试时拿出一张对比表比说十句\"效果很好\"都管用；评测脚本以后也是 Agent 评测（第 31 周）的基础",
    theory: `
<p>今天是<b>项目日（3 小时）</b>。目标是 <b>M14：RAG 评测报告</b>，技术栈 pytest + LLM-as-Judge。下面 7 步按顺序做，每步单独提交。</p>
<p><b>第 1 步：写满 50 题评测集（50 分钟）</b>：在 <code>evals/kb_v1.jsonl</code> 里，按第 92 天的字段（question、answer、gold、kind、source）写。来源：第 91 天复盘时攒的种子题 + M13 演示时自己问过的问题 + LLM 合成后人工改写。题型大致按单跳 20、改写 10、多跳 8、无答案 7、表格数字 5 分配。<b>gold 存"文档 + 原文片段"</b>，因为下面要对比两种切法，切片 id 会变。</p>
<p><b>第 2 步：评测集体检（15 分钟）</b>：用第 92 天的 lint 检查重复题、gold 原文是否真的在文档里、有答案的题是否都有 gold。体检不过不许跑评测。</p>
<p><b>第 3 步：两种切片各建一份索引（25 分钟）</b>：同一批文档分别用策略 A（固定长度，比如 300 字无重叠）和策略 B（按标题 + 递归分隔符，300～500 字，重叠 1 句）入库，<code>chunker_version</code> 分别记为 <code>fixed-300</code> 和 <code>recursive-v1</code>。其他环节（Embedding、检索、Rerank、Prompt）完全相同，<b>一次只变一个因素</b>。</p>
<p><b>第 4 步：检索指标（25 分钟）</b>：对每题跑检索，按"切片是否包含 gold 原文"判定命中，算 recall@5 和 MRR（第 93 天）。无答案题不进检索指标，单独算拒答率。</p>
<p><b>第 5 步：忠实度（30 分钟）</b>：对每题生成答案，用第 94 天的 Judge 拆结论、逐条评审，算忠实度。评审模型和 Prompt 版本写死在配置里；先抽 20 条人工标注对一致率。<b>坑</b>：评审调用多，用 <code>asyncio.Semaphore</code> 控并发（第 4 周），结果缓存到本地文件，重跑时只评新答案。</p>
<p><b>第 6 步：一条命令可重跑（20 分钟）</b></p>
<pre># Makefile / pyproject 里的脚本
uv run python -m yoke.evals.run --set evals/kb_v1.jsonl --chunker fixed-300,recursive-v1 --out reports/

# tests/test_rag_eval.py：评测作为回归门禁，指标跌破基线就失败
def test_recall_not_regressed():
    m = run_eval("evals/kb_v1.jsonl", chunker="recursive-v1")
    assert m["recall@5"] &gt;= BASELINE["recall@5"] - 0.02
    assert m["faithfulness"] &gt;= 0.85</pre>
<p><b>坑</b>：评测依赖真实模型时不要放进每次提交的 CI，单独一个手动触发或每晚运行的 job；单元测试里用假模型。</p>
<p><b>第 7 步：写报告（15 分钟）</b>：<code>reports/rag_eval_v1.md</code> 包含：评测集版本和题型分布；两种策略的对比表（切片数、recall@5、MRR、忠实度）；按题型拆分的表；没命中题清单和原因（用第 95 天的诊断）；结论和下一步。</p>
<p>下面的代码是报告的<b>最小可运行版本</b>：同一份文档，"固定 16 字"和"按句切"两种切法，10 道题，规则版评审代替 LLM。看输出：固定切法有 3 个关键事实被切断（"15 分钟""2 个工作日""21 点"），recall@5 只有 0.60；按句切 1.00。忠实度 0.50 比 recall 还低，因为假模型只看前 3 个片段，关键事实排在第 4、5 名时就开始编，这正说明 <b>MRR 也很重要</b>。</p>
<p><b>常见坑汇总</b>：两种策略同时改了别的参数，结论说不清是谁的功劳；gold 存 chunk_id，换切法后全部失效；只报平均值不列错题；评审模型没校准；题量太少就下结论；评测集和调参用同一批题，没有留 test 集。</p>`,
    code: {"file":"day97_m14_eval_report.py","verified":true,"src":"# M14 评测报告最小版：同一评测集，对比\"固定长度\"和\"按句切\"两种切片的 recall@5、MRR、忠实度\nimport re\n\nDOC = (\"退款政策：普通用户购买后 7 天内可以无理由退款。VIP 用户购买后 30 天内可以退款。\"\n       \"退款原路退回，银行卡 5 个工作日到账，微信 1 个工作日到账。\"\n       \"发票说明：电子发票在付款后 24 小时内开出。纸质发票需要联系财务，邮寄需要 3 天。\"\n       \"账号安全：密码连续输错 5 次，账号锁定 15 分钟。修改手机号需要人工审核 2 个工作日。\"\n       \"会员权益：VIP 每月赠送 2 张免运费券。VIP 专属客服工作时间是 9 点到 21 点。\")\n# 评测集：问题 + 标准答案里的关键事实；\"应命中的片段\" = 包含关键事实的切片（两种切法 id 不同，所以按内容判定）\nEVAL = [(\"VIP 多久内能退款\", \"30 天\"), (\"普通用户退款期限\", \"7 天\"), (\"银行卡退款几天到账\", \"银行卡 5 个工作日\"),\n        (\"电子发票多久开出\", \"24 小时\"), (\"纸质发票邮寄要多久\", \"3 天\"), (\"密码输错几次会锁定\", \"5 次\"),\n        (\"账号锁定多久\", \"15 分钟\"), (\"改手机号要多久\", \"2 个工作日\"), (\"VIP 送几张免运费券\", \"2 张\"),\n        (\"VIP 客服几点下班\", \"21 点\")]\n\ndef fixed(text: str, size: int = 16) -> list[str]:\n    return [text[i:i + size] for i in range(0, len(text), size)]\n\ndef by_sentence(text: str) -> list[str]:\n    return [s for s in re.split(r\"(?<=。)\", text) if s]\n\ndef grams(s: str) -> set[str]:\n    s = s.replace(\" \", \"\")\n    return {s[i:i + 2] for i in range(len(s) - 1)}\n\ndef retrieve(q: str, chunks: list[str], k: int = 5) -> list[str]:\n    score = {i: len(grams(q) & grams(c)) for i, c in enumerate(chunks)}\n    return [chunks[i] for i in sorted(score, key=lambda i: (-score[i], i))[:k]]\n\ndef fake_generate(ctx: list[str], fact: str) -> str:\n    # 假模型：关键事实在前 3 个片段里就照抄；不在就\"凭感觉\"编一个，模拟幻觉\n    return f\"答案是{fact}\" if any(fact in c for c in ctx[:3]) else \"答案大概是 10 天\"\n\ndef judge_faithful(answer: str, ctx: list[str]) -> bool:\n    # 规则版评审（代替 LLM-as-Judge）：答案里的每个数字都要在上下文里出现过\n    return all(n in \"\".join(ctx[:3]) for n in re.findall(r\"\\d+\", answer))\n\ndef evaluate(chunks: list[str]) -> dict[str, float]:\n    recall = mrr = faithful = 0.0\n    for q, fact in EVAL:\n        top = retrieve(q, chunks)\n        ranks = [i for i, c in enumerate(top, 1) if fact in c]\n        recall += 1 if ranks else 0            # 每题只有一个关键事实，recall@5 等于 hit@5\n        mrr += 1 / ranks[0] if ranks else 0\n        faithful += judge_faithful(fake_generate(top, fact), top)\n    n = len(EVAL)\n    return {\"recall@5\": recall / n, \"MRR\": mrr / n, \"忠实度\": faithful / n}\n\nrows = {\"固定 16 字\": fixed(DOC), \"按句切\": by_sentence(DOC)}\nprint(f\"评测集 {len(EVAL)} 题\")\nprint(\"| 策略 | 切片数 | recall@5 | MRR | 忠实度 |\")\nprint(\"|---|---|---|---|---|\")\nfor name, chunks in rows.items():\n    m = evaluate(chunks)\n    print(f\"| {name} | {len(chunks)} | {m['recall@5']:.2f} | {m['MRR']:.3f} | {m['忠实度']:.2f} |\")\nlost = [f for _, f in EVAL if not any(f in c for c in rows[\"固定 16 字\"])]\nprint(\"固定切法里被切断的关键事实:\", lost)","run":"python day97_m14_eval_report.py","output":"评测集 10 题\n| 策略 | 切片数 | recall@5 | MRR | 忠实度 |\n|---|---|---|---|---|\n| 固定 16 字 | 14 | 0.60 | 0.520 | 0.50 |\n| 按句切 | 9 | 1.00 | 1.000 | 1.00 |\n固定切法里被切断的关键事实: ['15 分钟', '2 个工作日', '21 点']"},
    quiz: [
      {"code":"# 运行今天的代码，\"固定 16 字\"那一行的 recall@5 是？","opts":["1.00","0.60","0.50"],"ans":1,"explain":"10 题里有 3 个关键事实被切断，另有 1 题没检索到，6/10 = 0.60。"},
      {"code":"对比两种切片策略时，下面哪个做法是对的？","opts":["顺便把 Rerank 也换成新模型","只换切片，其他环节完全相同","两种策略用不同的评测集"],"ans":1,"explain":"一次只变一个因素，结论才能归因到切片策略上。"},
      {"code":"为什么今天代码里固定切法的忠实度（0.50）比 recall@5（0.60）还低？","opts":["评审有 bug","假模型只看前 3 个片段，关键事实排在第 4、5 名时模型开始编","忠实度总是比 recall 低"],"ans":1,"explain":"recall@5 只说明进了前 5，生成时真正被用上的是靠前的片段，所以排序（MRR）也要看。"},
    ],
    recall: [
      ["M14 评测报告包含哪些内容？","评测集版本与题型分布、两种策略的 recall@5 / MRR / 忠实度对比表、按题型拆分、没命中题清单与原因、结论与下一步。"],
      ["评测怎么接进开发流程？","一条命令可重跑；pytest 里设基线门禁，指标跌破基线就失败；依赖真实模型的评测单独每晚或手动跑，单测用假模型。"],
    ],
    task: `按上面 7 步完成 M14，提交到 YokeAgent 仓库。<b>验收标准</b>（和"项目"页一致）：① 评测集包含问题、标准答案、应命中的片段；② 输出 recall@5、MRR、忠实度三个数字；③ 有两种切片策略的对比表；④ 评测脚本一条命令可重跑。README 加一节"RAG 评测"贴上对比表。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M14 RAG 评测报告（粘贴报告全文和评测脚本）。请你扮演面试官做项目深挖：先让我用 1 分钟讲清这份报告的结论，然后针对评测集质量、指标选择、评审模型可信度、实验是否只变了一个因素四个方面各追问一个问题。一次只问一个，等我回答后再问下一个，最后指出报告里最站不住脚的一点，不要直接帮我改报告。",
  },

  98: {
    goal: "闭卷复盘第 14 周：评测集、检索指标、LLM-as-Judge、失败排查、GraphRAG 与 Agentic RAG",
    why: "\"你怎么证明 RAG 效果变好了\"是 AI 应用岗面试的分水岭问题；能用评测集 + 指标 + 排查流程回答，就和只会调包的候选人拉开了差距",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出"评测闭环"：评测集 → 跑检索算 recall@5 / MRR → 生成答案算忠实度 / 相关性 → 没命中的题按六个环节诊断 → 修 → 加进评测集回归。每个环节旁边写一个公式或判断条件。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 92～96 天内容，找出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>LLM 与 RAG</b> 模拟面试，重点练"怎么证明效果变好"；时间够再做一轮 <b>项目深挖</b>，让面试官追问 M14 报告。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M14 没做完的验收项。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>92 评测集</td><td>50～100 题起步；线上题优先；字段；题型覆盖；gold 存原文；稳定哈希切 dev / test</td><td>LLM 合成题不审；gold 存 chunk_id；没有无答案题</td></tr>
<tr><td>93 检索指标</td><td>Hit@k、Recall@k、MRR、nDCG 的算法；k 和线上一致；分召回和 Rerank 两段测</td><td>多跳题只看 Hit；题量少时小差异下结论；只报平均值</td></tr>
<tr><td>94 LLM-as-Judge</td><td>忠实度 = 支持数 / 结论数；相关性用反推问题；偏差和对策；一致率校准</td><td>1～10 打分；解析失败跳过；评审没和人工对齐</td></tr>
<tr><td>95 失败排查</td><td>六个环节从前往后查；Trace 字段；坏例进评测集</td><td>一上来改 Prompt；没记 Trace 只能猜</td></tr>
<tr><td>96 GraphRAG / Agentic</td><td>多跳为什么难；建图 + 社区摘要；检索做成工具 + 步数预算；按问题类型路由</td><td>没评测就上 GraphRAG；Agentic 不设步数上限</td></tr>
</table>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>给一个排序列表和 gold，30 秒内手算出 Recall@3 和 RR。</li>
<li>能说出 LLM 评审的 4 种偏差和各自对策。</li>
<li>听到一个线上投诉，能说出先看 Trace 的哪个字段。</li>
<li>能拿出 M14 的对比表，用一句话讲清结论和局限。</li>
<li>周测 6 题对 5 题以上，错的题能说清为什么。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>LLM 与 RAG</b>。这周的题面试官喜欢这样问："你说效果提升了 15%，怎么算的？评测集多大？谁标的？评审模型可信吗？"每一问都要有具体数字和做法。练习时先报结论数字，再说评测方法，最后主动说局限（比如"50 题偏少，差异小于 2 个点我不下结论"）。阶段 P2 还剩两周，M16 要上线 AI 全栈 v1，复盘时顺便列出 M13、M14 还欠的验收项。</p>`,
    quiz: [
      {"code":"评测集的 dev / test 切分最主要是为了？","opts":["让评测跑得更快","防止反复对着同一批题调参导致过拟合","减少标注工作量"],"ans":1,"explain":"日常调参只看 dev，test 留到发版前看，结果才能代表真实效果。"},
      {"code":"ranked = [\"c5\", \"c1\", \"c3\"]; gold = {\"c1\", \"c3\"}\n# Recall@3 和 RR 分别是？","opts":["1.0 和 0.5","0.5 和 1.0","1.0 和 1.0"],"ans":0,"explain":"两个 gold 都在前 3，Recall@3 = 1.0；第一个 gold 排第 2，RR = 0.5。"},
      {"code":"答案拆成 4 条结论，评审判定 3 条被支持，1 条评审输出无法解析。按本周做法忠实度是？","opts":["1.00","0.75","跳过这题"],"ans":1,"explain":"解析失败按不通过算，3/4 = 0.75。"},
      {"code":"用户投诉\"问到账时间总说不知道\"，Trace 显示 recall_top50 里就没有相关片段，但原文 PDF 里有。下一步查？","opts":["Prompt","解析和切片：看切片里有没有这段内容","Rerank 模型"],"ans":1,"explain":"从前往后查：原文有，先确认切片里有没有，有才去查召回。"},
      {"code":"评测显示多跳题 recall 明显偏低，单跳题正常，优先考虑？","opts":["换更大的生成模型","问题分解 / Agentic RAG 多轮检索，或者实体关系密集时用 GraphRAG","把 chunk_size 调到 2000"],"ans":1,"explain":"多跳题的中间环节一次检索拿不到，要多轮检索或者沿关系图走。"},
      {"code":"LLM 评审两两比较两个答案，总是偏向第一个，这叫？","opts":["长度偏差","位置偏差","自我偏好"],"ans":1,"explain":"交换顺序各评一次，两次一致才算数。"},
    ],
    recall: [
      ["怎么证明 RAG 优化有效？","固定评测集，一次只变一个因素，对比 recall@5、MRR、忠实度，按题型拆开看并逐题检查变化，题量少时小差异不下结论。"],
      ["本周最容易错的 3 个点？","gold 存 chunk_id 换切法失效；多跳题只看 Hit；LLM 评审解析失败被跳过导致分数虚高。（写出你自己的版本）"],
    ],
    task: `在 <code>yoke-agent/docs/review/week14.md</code> 写周复盘：① 画出（或文字描述）评测闭环，每个环节写一个公式或判断条件；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M14 验收标准完成情况，贴上对比表；④ 用 30 秒话术写出"我怎么证明 RAG 效果变好了"；⑤ 下周目标（多轮对话与上下文工程）。push 到 GitHub。`,
    ai: "你是一位 AI 应用方向的面试官，现在对我做\"LLM 与 RAG\"方向的模拟面试，时长 20 分钟，主题是\"RAG 评测与优化\"。从\"你怎么知道你的 RAG 效果好不好\"开始，范围包括评测集构建、Recall@k 和 MRR、忠实度与 LLM-as-Judge 的偏差、线上失败排查、GraphRAG 与 Agentic RAG 的取舍。规则：一次只问一个问题，根据我的回答连环追问 2～3 层，要求我给出具体数字和做法；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

});

Object.assign(window.VISUALS, {
  85: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">不管什么格式，都先变成<b>同一种块</b>：一段干净的文字 + 它<b>出自哪里</b></div></div>
<div class="meta"><div class="emo">📠</div><div class="txt">像把客户寄来的<b>传真、Word、手写便条</b>统一录进系统：每条记录都抄成标准格式，并注明"第几页、哪一节"，以后好查原件。</div></div>
<h4 class="vt">一个解析接口，多种实现</h4>
<div class="sock">
  <div class="sk-c">🔌 parse(file) → list[Block]<i>Block = source + loc + text</i></div>
  <div class="sk-p">
    <div class="sk">📄 PDF：pypdf 按页提取</div>
    <div class="sk">📝 Word：zip 里读 document.xml</div>
    <div class="sk">#️⃣ Markdown：按标题路径切</div>
    <div class="sk future">🖼 扫描件：OCR<i>以后加，调用方不用改</i></div>
  </div>
</div>
<h4 class="vt">PDF 最常见的 4 个坑</h4>
<div class="traps">
  <div class="trap"><code>ACME Handbook</code><b>页眉每页重复</b><span>每个切片都混进噪音</span></div>
  <div class="trap"><code>左栏 右栏</code><b>双栏顺序乱</b><span>左右两栏的句子交错</span></div>
  <div class="trap"><code>渠道 天数 微信 1</code><b>表格被拍平</b><span>行列关系丢失</span></div>
  <div class="trap"><code>extract_text() == ""</code><b>扫描件</b><span>没有文字层，要 OCR</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>把文件变成干净文字</td><td>文档解析 parsing</td><td>-</td></tr>
  <tr><td>只能看到在哪画了什么字</td><td>PDF 排版指令</td><td>canvas 截图</td></tr>
  <tr><td>结构都在的文档</td><td>docx（zip + XML）</td><td>DOM 树</td></tr>
  <tr><td>从图片里认字</td><td>OCR</td><td>-</td></tr>
  <tr><td>"产品手册 > 退款"</td><td>标题路径 heading path</td><td>面包屑导航</td></tr></table>`,

  86: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">切片是在<b>找得准</b>和<b>看得全</b>之间取舍：小块好找，大块好懂</div></div>
<div class="meta"><div class="emo">📚</div><div class="txt">像给一本书做<b>索引卡</b>：卡片写一句话，翻得快；找到卡片后，再翻回书里把<b>整段</b>读完。这就是父子块。</div></div>
<h4 class="vt">固定 20 字硬切：一刀切在句子中间</h4>
<div class="arr"><span class="al">块 2</span><i>无理由</i><i>退款。</i><i>VIP</i><i>30 天</i><i class="z">内可退</i></div>
<div class="arr"><span class="al">块 3</span><i class="z">天内可</i><i>退款。</i><i>发票</i><i>说明。</i><i class="z">在付</i></div>
<h4 class="vt">父子块：小块检索，大块喂给模型</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>文档</b>退款 / 发票 / 账号安全 三段<i>≈ 整个页面</i></div>
  <div class="nb n2"><div class="nl"><b>父块 P2</b>发票说明整段<i>命中后交给模型</i></div>
    <div class="nb n3"><div class="nl"><b>子块 P2-3</b>纸质发票需要联系财务，邮寄 5 个工作日。<i>用来做向量检索</i></div></div></div></div></div>
<div class="pair"><div class="box wrong"><b>❌ 参数拍脑袋</b>size=1000 一把梭<br>超过 Embedding 上限被截断</div>
  <div class="box right"><b>✅ 递归切 + 评测</b>300～500 字、重叠 10%～20%<br>用 recall@5 决定</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一段段切开</td><td>切片 chunk</td><td>分页 / 虚拟列表的分段</td></tr>
  <tr><td>相邻两段共享一点</td><td>overlap</td><td>-</td></tr>
  <tr><td>先按段落再按句子</td><td>递归切分</td><td>-</td></tr>
  <tr><td>小块找、大块看</td><td>父子块 small-to-big</td><td>列表项点开看详情</td></tr>
  <tr><td>切片前拼上标题</td><td>contextual chunk header</td><td>面包屑</td></tr></table>`,

  87: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">先按<b>租户和权限</b>圈出能看的，再在里面<b>比相似度</b>，顺序不能反</div></div>
<div class="meta"><div class="emo">🏬</div><div class="txt">像商场里找店：先确定<b>你有权限进的楼层</b>，再在这一层找最像的店。先全商场挑 3 家再筛楼层，可能一家都不剩。</div></div>
<h4 class="vt">一次检索要过三道筛子</h4>
<div class="gates">
  <div class="gt g-in"><b>租户</b>tenant_id = token.tid<span>别家的数据进不来</span></div>
  <div class="gt g-chk"><b>权限</b>allow_roles 包含 role<span>admin 专属文档 member 看不到</span></div>
  <div class="gt g-safe"><b>业务筛选</b>kb_id、部门、更新时间<span>可选，不能覆盖前两道</span></div>
</div>
<h4 class="vt">今天代码的真实结果（alice：acme / member）</h4>
<div class="pair"><div class="box wrong"><b>❌ 先检索再过滤</b>全库 top3 = a1、g3、a2<br>过滤后只剩 ['a1']</div>
  <div class="box right"><b>✅ 先过滤再检索</b>候选只有 a1、a3<br>结果 ['a1', 'a3']</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>切片身上的标签</td><td>元数据 metadata</td><td>data-* 属性</td></tr>
  <tr><td>先圈范围再排序</td><td>pre-filter</td><td>先 filter 再 sort</td></tr>
  <tr><td>先排序再圈范围</td><td>post-filter</td><td>先 slice(0,3) 再 filter</td></tr>
  <tr><td>谁能看这份文档</td><td>ACL</td><td>按钮权限</td></tr>
  <tr><td>数据库兜底过滤</td><td>RLS 行级安全</td><td>-</td></tr></table>`,

  88: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">先把用户的话<b>翻译成好搜的问题</b>，再<b>多条路</b>一起找，最后按名次合并</div></div>
<div class="meta"><div class="emo">🔎</div><div class="txt">像问图书管理员"那本书呢"：他先回想你刚才聊的是哪本（指代消解），再同时查<b>书名目录和主题分类</b>，两边都靠前的先拿给你。</div></div>
<h4 class="vt">一个口语问题，改写成三个好搜的查询</h4>
<div class="tree">
  <div class="tn top">🗣 那它能退吗，多久到账？<i>"它"检索不到任何东西</i></div>
  <div class="tk">
    <div class="tn">独立问题<i>YokePro 会员能退款吗，退款多久到账</i></div>
    <div class="tn">子查询 1<i>YokePro 会员退款政策</i></div>
    <div class="tn shared">子查询 2<i>退款到账时间</i></div>
  </div>
</div>
<h4 class="vt">3 个查询 × 2 路召回，RRF 合并后的分数（今天代码）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">d1 会员退款</span><i style="width:95%;--c:#3ecf8e"></i><em>0.0656 · 4 路都排第一</em></div>
  <div class="cup"><span class="cup-n">d3 会员价格</span><i style="width:93%;--c:#f5b94a"></i><em>0.0645 · 噪音，交给 Rerank</em></div>
  <div class="cup"><span class="cup-n">d4 到账时间</span><i style="width:48%;--c:#6c8cff"></i><em>0.0328 · 2 路排第一</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>把"它"换成具体东西</td><td>指代消解</td><td>-</td></tr>
  <tr><td>一个问题换几种问法</td><td>Multi-Query</td><td>-</td></tr>
  <tr><td>先编个答案再拿去搜</td><td>HyDE</td><td>-</td></tr>
  <tr><td>按名次合并</td><td>RRF</td><td>多个排序列表合并</td></tr>
  <tr><td>同时走几条路找</td><td>多路召回</td><td>Promise.all 并发请求</td></tr></table>`,

  89: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">模型给的引用<b>不能直接信</b>：编号、数字都要程序<b>再核对一遍</b></div></div>
<div class="meta"><div class="emo">📑</div><div class="txt">像写论文交给导师：每句话后面标参考文献，导师会翻原文核对，引了不存在的文献、数字抄错的，整句删掉。</div></div>
<h4 class="vt">从片段到可点击的来源</h4>
<div class="steps">
  <div class="st"><b>1</b><span>检索结果分数低于 0.5 的扔掉，一个不剩就直接回答"不知道"</span></div>
  <div class="st"><b>2</b><span>片段编号 [1] [2] 放进 Prompt，要求每句话标编号</span></div>
  <div class="st"><b>3</b><span>程序逐句校验：有没有引用、编号越没越界、数字对不对得上</span></div>
  <div class="st ok"><b>✓</b><span>编号映射回文件和页码，前端渲染成可点的来源卡片</span></div>
</div>
<h4 class="vt">今天代码的校验结果</h4>
<div class="traps">
  <div class="trap ok"><code>30 天内可以退款[1]</code><b>通过</b><span>原文就是 30 天</span></div>
  <div class="trap"><code>3 个工作日到账[2]</code><b>数字不符</b><span>原文是 5 个工作日</span></div>
  <div class="trap"><code>不收手续费[5]</code><b>引用越界</b><span>只给了 2 个片段</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>每句话标出处</td><td>引用 citation</td><td>脚注上标</td></tr>
  <tr><td>答案有据可查</td><td>溯源 grounding</td><td>-</td></tr>
  <tr><td>资料没有就说不知道</td><td>拒答</td><td>空状态 empty</td></tr>
  <tr><td>引用标记被拆成两块</td><td>流式半包</td><td>SSE 分块缓冲</td></tr></table>`,

  90: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M13：上传文档后<b>后台慢慢处理</b>，问答时<b>每句话都有出处</b>，查不到就说不知道</div></div>
<div class="meta"><div class="emo">🏭</div><div class="txt">像快递站收件：前台签收给你单号（202），后面分拣、打包、装车由仓库做，你随时扫单号看到了哪一步。</div></div>
<h4 class="vt">一份文档的状态变化（今天代码的真实进度）</h4>
<div class="arr"><span class="al">状态</span><i>queued</i><i>parsing</i><i>indexing</i><i>done</i></div>
<div class="arr"><span class="al">进度</span><i class="z">0</i><i class="z">30</i><i class="z">70</i><i>100</i></div>
<h4 class="vt">M13 的四层</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>上传接口</b>202 + doc_id</div><div class="fl-r">校验格式和大小，存原文件，按 sha256 去重<em>不支持的格式返回 415</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>Worker</b>解析 + 切片</div><div class="fl-r">PDF / Markdown → Block → 递归切片 → 批量 Embedding<em>失败改 failed 并记录原因</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>检索</b>混合 + Rerank</div><div class="fl-r">改写 → 向量 + BM25 → RRF → Rerank 前 5<em>自带租户过滤</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>回答</b>引用 + 拒答</div><div class="fl-r">低于阈值答"不知道"，编号 Prompt，校验后返回 sources<em>前端可点开原文</em></div></div>
  <div class="base"></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>收到了，正在处理</td><td>202 Accepted</td><td>乐观提交后轮询</td></tr>
  <tr><td>后台干活的进程</td><td>Worker</td><td>Web Worker</td></tr>
  <tr><td>重跑不会多出数据</td><td>幂等</td><td>-</td></tr>
  <tr><td>测试时换成假实现</td><td>dependency_overrides</td><td>jest.mock</td></tr></table>`,

  91: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 13 周：能把<b>上传到回答</b>的每一环和它的坑串起来讲，才算会做 RAG</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">像出门前<b>不看地图</b>先自己画一遍路线：画得出来的路是真记住了，画不出来的地方，就是今天要补的。</div></div>
<h4 class="vt">本周的一条 RAG 链路（白纸先画这张）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📄</div><b>解析</b><span>第 85 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">✂</div><b>切片</b><span>第 86 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🏢</div><b>过滤</b><span>第 87 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🔎</div><b>改写 + 召回</b><span>第 88 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📑</div><b>引用</b><span>第 89 天</span></div>
</div>
<h4 class="vt">每一环必须能说出的一个数字或规则</h4>
<div class="rec">
  <code>M13 = 上传 → Worker → 混合检索 → 引用校验</code>
  <div class="chips"><span>页眉页脚要去掉</span><span>300～500 字 + 10%～20% 重叠</span><span>tenant_id 只信 token</span><span>RRF k = 60</span><span>分数低于阈值就拒答</span><span class="lock">🔒 引用必须程序校验</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>检索 + 生成</td><td>RAG</td><td>-</td></tr>
  <tr><td>按名次合并</td><td>RRF</td><td>-</td></tr>
  <tr><td>精排</td><td>Rerank</td><td>-</td></tr>
  <tr><td>答不了就说不知道</td><td>拒答</td><td>空状态</td></tr></table>`,

  92: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">评测集就是 RAG 的<b>单元测试</b>：固定一批题，每次改完都重跑打分</div></div>
<div class="meta"><div class="emo">📝</div><div class="txt">像老师出<b>期末卷</b>：题要覆盖每一章，要有送分题也要有陷阱题，标准答案提前定好；平时练习用模拟卷，期末卷不能提前看。</div></div>
<h4 class="vt">一道评测题要存的东西</h4>
<div class="rec">
  <code>q3：VIP 退款后多久到账？</code>
  <div class="chips"><span>answer 标准答案</span><span>gold 应命中的原文</span><span>kind 多跳</span><span>source 人工</span><span>tenant / kb</span><span class="lock">🔒 gold 存原文，不存 chunk_id</span></div>
</div>
<h4 class="vt">题型建议占比</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">单跳事实</span><i style="width:80%;--c:#6c8cff"></i><em>40%</em></div>
  <div class="cup"><span class="cup-n">口语改写</span><i style="width:40%;--c:#b18cff"></i><em>20%</em></div>
  <div class="cup"><span class="cup-n">多跳</span><i style="width:30%;--c:#f5b94a"></i><em>15%</em></div>
  <div class="cup"><span class="cup-n">无答案</span><i style="width:30%;--c:#ff6b6b"></i><em>15% · 期望回答不知道</em></div>
  <div class="cup"><span class="cup-n">表格数字</span><i style="width:20%;--c:#3ecf8e"></i><em>10%</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ LLM 照抄原文出题</b>"密码输错 5 次锁定 15 分钟是真的吗？"<br>一搜就中，分数虚高</div>
  <div class="box right"><b>✅ 改成用户口吻</b>"账号怎么突然登不上了"<br>测得出改写和同义召回</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>固定的一批考题</td><td>评测集 eval set</td><td>测试用例集</td></tr>
  <tr><td>人确认过的正确答案</td><td>gold 标注</td><td>快照 snapshot</td></tr>
  <tr><td>练习卷 / 期末卷</td><td>dev / test</td><td>-</td></tr>
  <tr><td>每行一个 JSON</td><td>JSONL</td><td>-</td></tr>
  <tr><td>修好的 bug 加进用例</td><td>回归测试</td><td>回归测试</td></tr></table>`,

  93: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>Recall 看找没找到，MRR 看排得靠不靠前</b>，两个一起看才知道检索好不好</div></div>
<div class="meta"><div class="emo">🎯</div><div class="txt">像找钥匙：Recall 是钥匙在不在你翻过的前 5 个抽屉里，MRR 是第一次摸到钥匙是在第几个抽屉。</div></div>
<h4 class="vt">q3 多跳题：gold = c1、c3（亮色是命中）</h4>
<div class="arr"><span class="al">纯向量</span><i>c1</i><i class="z">c2</i><i class="z">c4</i></div>
<div class="arr"><span class="al">混合</span><i>c3</i><i>c1</i><i class="z">c2</i></div>
<h4 class="vt">同一道题，几个指标的值</h4>
<div class="traps">
  <div class="trap"><code>纯向量 Hit@1</code><b>1.0</b><span>第一名就对了</span></div>
  <div class="trap"><code>纯向量 Recall@3</code><b>0.5</b><span>只找到一半资料</span></div>
  <div class="trap ok"><code>混合 Recall@3</code><b>1.0</b><span>两份资料都找到了</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🔍 Recall@k</h4><div class="sr">|前 k ∩ gold| ÷ |gold|</div><div class="sr ok">多跳题必须看它</div><div class="sr">k 和线上喂给模型的数量一致</div></div>
  <div class="side b"><h4>🥇 MRR</h4><div class="sr">1 ÷ 第一个命中的名次，求平均</div><div class="sr ok">反映排序好不好</div><div class="sr bad">只看第一个命中，多跳题会被骗</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>前 k 个里有没有对的</td><td>Hit@k</td><td>-</td></tr>
  <tr><td>该找的找到了几成</td><td>Recall@k</td><td>-</td></tr>
  <tr><td>第一个对的排第几</td><td>MRR</td><td>-</td></tr>
  <tr><td>考虑所有命中位置的分</td><td>nDCG</td><td>-</td></tr>
  <tr><td>中间的内容容易被忽略</td><td>lost in the middle</td><td>首屏以下没人看</td></tr></table>`,

  94: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">让模型当评委：答案<b>拆成一条条结论</b>，逐条问"资料里有没有"，评委本身也要被校准</div></div>
<div class="meta"><div class="emo">⚖</div><div class="txt">像比赛请<b>裁判</b>：规则写清楚、只判对错不打印象分、交换出场顺序再判一次，还要定期和资深裁判对答案。</div></div>
<h4 class="vt">忠实度的三步（今天代码）</h4>
<div class="gates">
  <div class="gt g-in"><b>拆结论</b>3 条<span>按句拆，一句可能含两个结论</span></div>
  <div class="gt g-chk"><b>逐条评审</b>supported / unsupported<span>坏 JSON 重试，仍失败按不通过</span></div>
  <div class="gt g-safe"><b>算分</b>2 / 3 = 0.67<span>"赠送优惠券"资料里没有</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🧾 忠实度</h4><div class="sr">答案 + 资料</div><div class="sr">有没有编</div><div class="sr bad">资料过期时忠实也会错</div></div>
  <div class="side b"><h4>🎯 答案相关性</h4><div class="sr">问题 + 答案</div><div class="sr">有没有跑题</div><div class="sr ok">切题 0.623 · 跑题 0.141</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>模型当评委</td><td>LLM-as-Judge</td><td>-</td></tr>
  <tr><td>答案有没有编</td><td>忠实度 faithfulness</td><td>-</td></tr>
  <tr><td>答案切不切题</td><td>答案相关性</td><td>-</td></tr>
  <tr><td>打分标准</td><td>rubric</td><td>验收标准</td></tr>
  <tr><td>评委和人判得一样的比例</td><td>一致率</td><td>-</td></tr></table>`,

  95: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">RAG 答错别急着改 Prompt：<b>沿着链路从前往后查</b>，第一个断掉的地方就是根因</div></div>
<div class="meta"><div class="emo">🚰</div><div class="txt">像水龙头没水：先看总阀开没开，再看哪段水管漏了，最后才怀疑龙头。一上来就换龙头，换十个也没用。</div></div>
<h4 class="vt">排查顺序（今天代码的 diagnose）</h4>
<div class="steps">
  <div class="st"><b>1</b><span>原文里有没有？没有 → 知识缺失，补文档、加拒答约束</span></div>
  <div class="st"><b>2</b><span>切片里有没有？没有 → 解析 / 切片丢失，查表格和切法</span></div>
  <div class="st"><b>3</b><span>召回 top 50 有没有？没有 → 改写、加 BM25、换 Embedding</span></div>
  <div class="st"><b>4</b><span>Rerank top 5 有没有？没有 → 调 Rerank 和 k</span></div>
  <div class="st"><b>5</b><span>进 Prompt 了没有？没有 → 调 token 预算</span></div>
  <div class="st ok"><b>6</b><span>都有还答错 → 才是 Prompt 和模型的问题</span></div>
</div>
<h4 class="vt">今天的两个"看起来像生成问题"的例子</h4>
<div class="traps">
  <div class="trap"><code>q2 银行卡几天到账</code><b>解析丢失</b><span>表格在入库前就没了</span></div>
  <div class="trap"><code>q3 客服电话</code><b>知识缺失 + 编造</b><span>库里没有，模型自己编了号码</span></div>
  <div class="trap ok"><code>q8 年会地点</code><b>正确拒答</b><span>库里没有，回答不知道</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一次问答的完整记录</td><td>Trace</td><td>Performance 面板的调用栈</td></tr>
  <tr><td>答错的问题汇总</td><td>坏例 bad case</td><td>线上报错列表</td></tr>
  <tr><td>库里本来就没有</td><td>知识缺失</td><td>-</td></tr>
  <tr><td>长上下文中间被忽略</td><td>lost in the middle</td><td>-</td></tr></table>`,

  96: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">多跳问题一次搜不全：<b>GraphRAG 提前把关系连成图</b>，<b>Agentic RAG 让模型多搜几次</b></div></div>
<div class="meta"><div class="emo">🕵</div><div class="txt">像查"某项目负责人所在部门的报销标准"：要么翻公司的<b>组织架构图</b>顺着线找（图），要么一个个打电话问，问完一个再决定下一个问谁（Agent）。</div></div>
<h4 class="vt">图上三跳（今天代码的 graph_walk）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📦</div><b>YokePro</b><span>起点实体</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">👤</div><b>张三</b><span>负责人 · c1</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🏢</div><b>研发部</b><span>所属部门 · c2</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">💰</div><b>每晚 800 元</b><span>报销上限 · c3</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🕸 GraphRAG</h4><div class="sr">入库时抽实体关系建图</div><div class="sr ok">多跳 + 全局总结</div><div class="sr bad">入库很贵，图要维护</div></div>
  <div class="side b"><h4>🤖 Agentic RAG</h4><div class="sr">检索做成工具，模型多轮决定</div><div class="sr ok">复杂问题能追问</div><div class="sr bad">慢、贵，必须设步数上限</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 一次检索 top2</b>拿到 c1、c3，缺 c2<br>c3 只是同分碰巧排前面</div>
  <div class="box right"><b>✅ 三次检索</b>c1 → c2 → c3<br>引用都是自己搜到的</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>实体 - 关系 - 实体</td><td>三元组 / 知识图谱</td><td>-</td></tr>
  <tr><td>要走好几步才能答</td><td>多跳 multi-hop</td><td>链式请求</td></tr>
  <tr><td>一群关系紧密的实体</td><td>社区 community</td><td>-</td></tr>
  <tr><td>让模型决定搜几次</td><td>Agentic RAG</td><td>-</td></tr>
  <tr><td>最多搜几次</td><td>max_steps</td><td>重试上限</td></tr></table>`,

  97: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M14：用<b>同一份评测集</b>、<b>只换切片</b>，拿数字说话</div></div>
<div class="meta"><div class="emo">📊</div><div class="txt">像做 A/B 实验：两组只差一个变量，其他条件全一样，结果的差别才能算在这个变量头上。</div></div>
<h4 class="vt">今天代码的真实结果（10 题）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">固定 16 字 recall@5</span><i style="width:60%;--c:#ff6b6b"></i><em>0.60 · 3 个关键事实被切断</em></div>
  <div class="cup"><span class="cup-n">固定 16 字 忠实度</span><i style="width:50%;--c:#ff6b6b"></i><em>0.50 · 排得靠后时模型开始编</em></div>
  <div class="cup"><span class="cup-n">按句切 recall@5</span><i style="width:100%;--c:#3ecf8e"></i><em>1.00</em></div>
  <div class="cup"><span class="cup-n">按句切 忠实度</span><i style="width:100%;--c:#3ecf8e"></i><em>1.00</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 同时换了切片和 Rerank</b>分数涨了<br>说不清是谁的功劳</div>
  <div class="box right"><b>✅ 一次只变一个因素</b>chunker_version 区分两份索引<br>其他环节完全相同</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>只变一个条件对比</td><td>对照实验</td><td>A/B 测试</td></tr>
  <tr><td>指标跌了就报错</td><td>回归门禁</td><td>CI 里的覆盖率阈值</td></tr>
  <tr><td>切法的版本号</td><td>chunker_version</td><td>-</td></tr>
  <tr><td>一条命令重跑</td><td>可复现</td><td>npm run test</td></tr></table>`,

  98: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 14 周：<b>评测集 → 指标 → 诊断 → 修复 → 回归</b>，能用数字讲清"变好了多少"</div></div>
<div class="meta"><div class="emo">🔁</div><div class="txt">像体检：先有固定的检查项目（评测集），看指标哪项异常，再顺着查原因，治完下次体检复查同一项。</div></div>
<h4 class="vt">本周的指标从外到内</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>端到端</b>用户能不能拿到对的答案<i>正确性 · 拒答率</i></div>
  <div class="nb n2"><div class="nl"><b>生成</b>答案有没有编、有没有跑题<i>忠实度 · 答案相关性（第 94 天）</i></div>
    <div class="nb n3"><div class="nl"><b>检索</b>资料找没找到、排得靠不靠前<i>Recall@5 · MRR（第 93 天）</i></div></div></div></div></div>
<h4 class="vt">本周最容易踩的 3 个坑</h4>
<div class="traps">
  <div class="trap"><code>gold = ["c1"]</code><b>换切法就失效</b><span>改存文档 + 原文片段</span></div>
  <div class="trap"><code>只看 Hit@k</code><b>多跳题被骗</b><span>多跳要看 Recall</span></div>
  <div class="trap"><code>评审输出解析失败</code><b>跳过会虚高</b><span>按不通过算</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>固定的考题</td><td>评测集</td><td>测试用例</td></tr>
  <tr><td>找没找到</td><td>Recall@k</td><td>-</td></tr>
  <tr><td>有没有编</td><td>忠实度</td><td>-</td></tr>
  <tr><td>答错后顺着链路查</td><td>失败排查</td><td>看调用栈定位</td></tr></table>`,

});
