# 三种文档解析成统一的 Block 结构：PDF（pypdf）、Word（docx 本质是 zip + XML）、Markdown
import io, re, zipfile
from collections import Counter
from dataclasses import dataclass
from xml.etree import ElementTree as ET
from pypdf import PdfReader

@dataclass
class Block:
    source: str
    loc: str      # 页码 / 段落号 / 标题路径，后面做引用溯源要用
    text: str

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
        out += f"{n} 0 obj\n{body}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    out += "".join(f"{o:010d} 00000 n \n" for o in offsets).encode()
    return out + f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()

def parse_pdf(data: bytes, name: str) -> list[Block]:
    pages = [p.extract_text().splitlines() for p in PdfReader(io.BytesIO(data)).pages]
    # 每页都出现的行是页眉页脚，去掉，否则每个切片都混进噪音
    common = Counter(line for lines in pages for line in set(lines))
    noise = {line for line, c in common.items() if c == len(pages) and len(pages) > 1}
    return [Block(name, f"p{i}", " ".join(l for l in lines if l not in noise and not re.fullmatch(r"- \d+ -", l)))
            for i, lines in enumerate(pages, 1)]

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

def parse_md(text: str, name: str) -> list[Block]:
    blocks, path = [], []
    for part in re.split(r"\n(?=#)", text.strip()):
        head, _, body = part.partition("\n")
        level = len(head) - len(head.lstrip("#"))
        path = path[: level - 1] + [head.lstrip("# ")]   # 维护标题路径，切片时带上
        blocks.append(Block(name, " > ".join(path), body.strip().replace("\n", " ")))
    return blocks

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
