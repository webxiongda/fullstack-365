# Day 141 · 文档解析：PDF、Word、Markdown

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-10（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把 PDF、Word、Markdown 解析成统一的 Block 列表（文本 + 来源位置），说清每种格式的坑和工具选型

**为什么值得学**：RAG 答得好不好，上限由解析决定：解析丢了的内容，后面检索和模型都救不回来；YokeAgent 知识库上传后的第一步就是解析

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. PDF 解析最常见的坑有哪些？
2. 为什么每个 Block 都要带位置元数据？
3. 表格内容怎么入库？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 文档解析 parsing | 把各种格式的文件变成"干净的文本 + 结构信息"，后面才能切片、向量化 |
| 文字型 / 扫描型 PDF | 文字型里存着字符，能直接提取；扫描型只是一张张图片，必须先 OCR |
| OCR | 从图片里识别文字，常用 PaddleOCR、Tesseract，或者多模态大模型 |
| 版面分析 layout | 识别页面里哪块是标题、正文、表格、页眉页脚、双栏，决定阅读顺序 |
| run | Word 里一段连续同格式的文字；一句话改过格式就会被拆成好几个 run |
| Block 块 | 我们自己定义的统一结构：来源文件 + 位置（页码 / 标题路径）+ 文本 |

**结论**：解析的目标是把不同格式统一成 `list[Block]`，每个 Block 都带**位置元数据**。文本决定能不能检索到，位置决定第 145 天能不能给出"出自第几页"的引用。PDF 最难，Word 次之，Markdown 最友好。

**1. 三种格式的本质区别**

| 格式 | 里面存的是什么 | 主要的坑 |
| --- | --- | --- |
| PDF | **排版指令**：在坐标 (x, y) 处画某个字形。没有"段落""标题"的概念 | 页眉页脚和页码每页重复；双栏顺序错乱；表格变成散字；扫描件没有文字层；字体缺 ToUnicode 映射时中文变乱码 |
| Word（docx） | 一个 zip 包，正文在 `word/document.xml`，有段落 `w:p`、样式 `Heading1`、表格 `w:tbl` | 一句话被拆成多个 run，要拼起来；页眉页脚在单独的 xml 里；老的 .doc 是二进制，要先转换 |
| Markdown | 纯文本 + 标记，`#` 就是标题层级 | 代码块里的 `#` 不是标题；表格和图片链接要单独处理 |

前端类比：PDF 像一张 canvas 截图，你只能拿到"在哪画了什么字"；docx 像一棵 DOM 树，结构都在；Markdown 像 MDX 源码，最好解析。

**2. 今天代码做了什么**

- **PDF**：在脚本里手写了一个两页的最小 PDF（不依赖外部文件），用 pypdf 提取每页文本，再把**每一页都出现的行**（页眉）和 `- 1 -` 这样的页码去掉。不去掉的话，每个切片都会混进"ACME Handbook"，检索时所有切片都和"ACME"相关，噪音很大。
- **Word**：直接用 `zipfile` + `ElementTree` 读 `document.xml`，把同一段落里的多个 `w:t` 拼起来，用 `pStyle` 判断是不是标题。真实项目用 python-docx，原理就是这个。
- **Markdown**：按标题切段，同时维护**标题路径**（"产品手册 > 退款"）。这个路径后面要拼到切片前面，让"7 天无理由"这种短句也知道自己属于"退款"。

**3. 工具选型（以 pypdf 7.3.1 为准）**

| 场景 | 工具 | 说明 |
| --- | --- | --- |
| 文字型 PDF，要轻 | pypdf | 纯 Python，没有系统依赖；`extract_text(extraction_mode="layout")` 能尽量保留版面 |
| PDF 里有表格 | pdfplumber | 能拿到每个字的坐标，`extract_tables()` 抽表格 |
| 要快 | PyMuPDF | C 实现，速度快；**AGPL 许可**，商用闭源要买授权 |
| 复杂版面、扫描件、论文 | docling、MinerU、unstructured | 带版面分析、表格识别和 OCR，效果好但重，适合放在独立 Worker 里 |
| Word | python-docx | 读段落、样式、表格 |
| Markdown | markdown-it-py | 解析成 token 流，能正确跳过代码块 |

```
from pypdf import PdfReader
reader = PdfReader("handbook.pdf")
for i, page in enumerate(reader.pages, 1):
    text = page.extract_text()          # 扫描件这里几乎是空字符串，要走 OCR
    if len(text.strip()) < 20:
        text = ocr(page)                # 按页判断，混合型 PDF 很常见

from docx import Document               # uv add python-docx
doc = Document("policy.docx")
for p in doc.paragraphs:
    print(p.style.name, p.text)         # p.text 已经帮你把多个 run 拼好了
```

**4. 表格怎么办**：不要把表格拍平成一串文字（"渠道 天数 微信 1 银行卡 5"），模型看不出哪个数字对应哪一行。转成 Markdown 表格，或者每行转成一句话"渠道：银行卡，到账天数：5"，再入库。

**5. 工程上要注意的**

- 解析放在 **Worker** 里异步执行（第 232 天的任务队列），大 PDF 解析几十秒，不能卡住上传接口。
- 用文件内容的 sha256 去重，同一个文件重复上传不重复解析。
- 记录 `parser_version`，以后换了更好的解析器，可以只重建旧版本解析的文档。
- 解析结果先人工抽查几份：打印 Block 列表看一眼，比调一周 Prompt 有用。

**在 YokeAgent 里**：知识库模块定义 `PARSERS = {".pdf": parse_pdf, ".docx": parse_docx, ".md": parse_md}`，Worker 按扩展名分发，统一产出 Block 交给切片。M21 项目日直接用。

**面试这样答：**RAG 的第一步是把不同格式解析成统一的块结构，每块带来源和位置。PDF 存的是排版指令，要处理页眉页脚、双栏顺序、表格和扫描件 OCR；docx 是 zip 加 XML，结构信息全，但要拼接被拆开的 run；Markdown 按标题切并保留标题路径。工具上文字型 PDF 用 pypdf，表格用 pdfplumber，复杂版面用 docling 或 MinerU。解析放在异步 Worker 里，按文件哈希去重，记录解析器版本方便重建。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day85_parse_docs.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 141        # 打开这一天
node study-days/day.js 141 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pypdf==7.3.1 python day85_parse_docs.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `class Block` |
| 14 | `def make_pdf()` |
| 36 | `def parse_pdf()` |
| 45 | `def parse_docx()` |
| 55 | `def parse_md()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# 三种文档解析成统一的 Block 结构：PDF（pypdf）、Word（docx 本质是 zip + XML）、Markdown
import io, re, zipfile
from collections import Counter
from dataclasses import dataclass
from xml.etree import ElementTree as ET
from pypdf import PdfReader
```

#### 第 2 段 · 原文件第 8～12 行

```python
@dataclass
class Block:
    source: str
    loc: str      # 页码 / 段落号 / 标题路径，后面做引用溯源要用
    text: str
```

#### 第 3 段 · 原文件第 14～29 行

```python
def make_pdf(pages: list[list[str]]) -> bytes:
    # 脚本内手写一个最小 PDF，不依赖外部文件；每页一个文本流
    objs = ["<< /Type /Catalog /Pages 2 0 R >>", ""]
    font_id, kids = 3 + 2 * len(pages), []
    for i, lines in enumerate(pages):
        page_id, stream_id = 3 + 2 * i, 4 + 2 * i
        kids.append(f"{page_id} 0 R")
        ops = "".join(f"BT /F1 12 Tf 72 {720 - 20 * j} Td ({t}) Tj ET\n" for j, t in enumerate(lines))
        objs.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents {stream_id} 0 R "
                    f"/Resources << /Font << /F1 {font_id} 0 R >> >> >>")
        objs.append(f"<< /Length {len(ops)} >>\nstream\n{ops}endstream")
    objs[1] = f"<< /Type /Pages /Kids [{' '.join(kids)}] /Count {len(pages)} >>"
    objs.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    out, offsets = b"%PDF-1.4\n", []
    for n, body in enumerate(objs, 1):
        offsets.append(len(out))
```

#### 第 4 段 · 原文件第 30～34 行

```python
        out += f"{n} 0 obj\n{body}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    out += "".join(f"{o:010d} 00000 n \n" for o in offsets).encode()
    return out + f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
```

#### 第 5 段 · 原文件第 36～42 行

```python
def parse_pdf(data: bytes, name: str) -> list[Block]:
    pages = [p.extract_text().splitlines() for p in PdfReader(io.BytesIO(data)).pages]
    # 每页都出现的行是页眉页脚，去掉，否则每个切片都混进噪音
    common = Counter(line for lines in pages for line in set(lines))
    noise = {line for line, c in common.items() if c == len(pages) and len(pages) > 1}
    return [Block(name, f"p{i}", " ".join(l for l in lines if l not in noise and not re.fullmatch(r"- \d+ -", l)))
            for i, lines in enumerate(pages, 1)]
```

#### 第 6 段 · 原文件第 44～53 行

```python
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
def parse_docx(data: bytes, name: str) -> list[Block]:
    root = ET.fromstring(zipfile.ZipFile(io.BytesIO(data)).read("word/document.xml"))
    blocks = []
    for i, p in enumerate(root.iter(W + "p"), 1):
        style = p.find(f"{W}pPr/{W}pStyle")
        text = "".join(t.text or "" for t in p.iter(W + "t"))
        kind = "标题" if style is not None and style.get(W + "val", "").startswith("Heading") else "正文"
        blocks.append(Block(name, f"段{i}/{kind}", text))
    return blocks
```

#### 第 7 段 · 原文件第 55～62 行

```python
def parse_md(text: str, name: str) -> list[Block]:
    blocks, path = [], []
    for part in re.split(r"\n(?=#)", text.strip()):
        head, _, body = part.partition("\n")
        level = len(head) - len(head.lstrip("#"))
        path = path[: level - 1] + [head.lstrip("# ")]   # 维护标题路径，切片时带上
        blocks.append(Block(name, " > ".join(path), body.strip().replace("\n", " ")))
    return blocks
```

#### 第 8 段 · 原文件第 64～74 行

```python
pdf = make_pdf([["ACME Handbook", "Refund within 7 days.", "- 1 -"],
                ["ACME Handbook", "VIP refund within 30 days.", "- 2 -"]])
xml = (f'<w:document xmlns:w="{W[1:-1]}"><w:body>'
       '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>报销制度</w:t></w:r></w:p>'
       '<w:p><w:r><w:t>差旅住宿每晚上限 </w:t></w:r><w:r><w:t>500 元</w:t></w:r></w:p></w:body></w:document>')
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as z:
    z.writestr("word/document.xml", xml)
md = "# 产品手册\n简介\n## 退款\n7 天无理由\n## 发票\n联系财务"
for b in parse_pdf(pdf, "handbook.pdf") + parse_docx(buf.getvalue(), "policy.docx") + parse_md(md, "guide.md"):
    print(f"{b.source} | {b.loc} | {b.text}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
handbook.pdf | p1 | Refund within 7 days.
handbook.pdf | p2 | VIP refund within 30 days.
policy.docx | 段1/标题 | 报销制度
policy.docx | 段2/正文 | 差旅住宿每晚上限 500 元
guide.md | 产品手册 | 简介
guide.md | 产品手册 > 退款 | 7 天无理由
guide.md | 产品手册 > 发票 | 联系财务
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码里 docx 的一段：
# <w:r><w:t>差旅住宿每晚上限 </w:t></w:r><w:r><w:t>500 元</w:t></w:r>
print(parse_docx(...)[1].text)
```

- A. 差旅住宿每晚上限
- B. 差旅住宿每晚上限 500 元
- C. 500 元

<details><summary>答案与解析</summary>

**正确答案：B**。一个段落 w:p 里有两个 run，代码把段落里所有 w:t 拼起来，所以得到完整的一句。只取第一个 run 就会丢掉数字。

</details>

### 2. 看代码，猜输出

```python
# 今天代码里的 Markdown 片段：
# # 产品手册 / ## 退款 / ## 发票
# 第三个 Block（发票）的 loc 是？
```

- A. 发票
- B. 产品手册 &gt; 发票
- C. 产品手册 &gt; 退款 &gt; 发票

<details><summary>答案与解析</summary>

**正确答案：B**。遇到二级标题时，路径保留前 1 级再加上自己，同级的"退款"被替换掉，所以是"产品手册 &gt; 发票"。

</details>

### 3. 先作答

一份扫描版的合同 PDF，用 pypdf 的 extract_text() 提取，最可能得到？

- A. 完整的合同文字
- B. 空字符串或几乎为空
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。扫描件每页只是一张图片，没有文字层，extract_text 拿不到字，要先判断再走 OCR。

</details>

### 4. 先作答

为什么要去掉每页都出现的页眉"ACME Handbook"？

- A. 为了让文件变小
- B. 否则每个切片都带着同一段噪音，检索时干扰相似度
- C. pypdf 要求必须去掉

<details><summary>答案与解析</summary>

**正确答案：B**。页眉页脚重复出现在每个切片里，会让所有切片都和这几个词相关，挤占真正有区分度的内容。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. PDF 解析最常见的坑有哪些？</summary>

页眉页脚页码重复、双栏阅读顺序错乱、表格被拍平、扫描件没有文字层要 OCR、字体缺映射导致中文乱码。

</details>

<details><summary>2. 为什么每个 Block 都要带位置元数据？</summary>

检索结果要能回答"出自哪个文件第几页 / 哪个标题下"，这是引用溯源的基础，也方便排查解析问题。

</details>

<details><summary>3. 表格内容怎么入库？</summary>

不要拍平成一串字，转成 Markdown 表格或者每行转成一句"列名：值"，保留行列对应关系。

</details>

## 动手任务

运行今天的代码，然后改 3 处：① `make_pdf` 第 2 页加一行 `Contact: finance@acme.com`，确认它没有被当成页眉删掉；② 给 `parse_md` 加规则：```` ``` ```` 代码块里以 `#` 开头的行不算标题；③ 给 `Block` 加一个 `kind` 字段（标题 / 正文 / 表格）。交付：代码 + 运行输出，输出里能看到新加的那行和 kind 字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 RAG 的文档解析：用 pypdf 解析 PDF、用 zipfile 读 docx 的 XML、按标题路径切 Markdown，统一成带位置的 Block。代码如下（粘贴）。请你扮演做过企业知识库的工程师，先问我：如果客户上传的是双栏论文、带合并单元格的表格、扫描件混合文字页，我分别怎么处理？一次只问一个场景，等我回答后指出遗漏，不要直接给方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 141 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day140](../Day140/README.md) ｜ [总目录](../INDEX.md) ｜ [Day142 →](../Day142/README.md)
