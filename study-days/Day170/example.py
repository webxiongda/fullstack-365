# 用纯 Python 模拟 Claude Agent Skills 的"渐进式加载"：启动只读元数据，命中才读正文，正文里提到的文件再按需读
import re
import tempfile
from pathlib import Path

SKILLS = {
    "pdf-report": ("把数据整理成 PDF 周报。用户说'生成周报''导出 PDF'时使用",
                   "# PDF 周报\n1. 先读 reference/layout.md 了解版式\n2. 运行 scripts/make_pdf.py\n" + "细节说明。" * 300),
    "sql-review": ("审查 SQL 的性能和安全问题。用户贴 SQL 或说'帮我看下这条 SQL'时使用",
                   "# SQL 审查\n检查索引、注入、全表扫描\n" + "细节说明。" * 400),
    "release-note": ("根据 git log 写发版说明。用户说'写 release note'时使用",
                     "# 发版说明\n按 feat / fix 分组\n" + "细节说明。" * 250),
}
EXTRA = {"pdf-report/reference/layout.md": "版式：A4，标题 18 号" + "。" * 500}


def write_skills(root: Path) -> None:
    for name, (desc, body) in SKILLS.items():
        d = root / name
        d.mkdir(parents=True)
        (d / "SKILL.md").write_text(f"---\nname: {name}\ndescription: {desc}\n---\n{body}", encoding="utf-8")
    for rel, text in EXTRA.items():
        p = root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")


def parse(path: Path) -> tuple[dict, str]:
    _, head, body = path.read_text(encoding="utf-8").split("---\n", 2)
    meta = dict(line.split(": ", 1) for line in head.strip().splitlines())
    return meta, body


class SkillLoader:
    def __init__(self, root: Path) -> None:
        self.root, self.loaded_chars = root, 0
        # 第 1 层：启动时只把 name + description 放进系统提示词
        self.index = {m["name"]: m["description"] for m, _ in (parse(p) for p in sorted(root.glob("*/SKILL.md")))}
        self.loaded_chars += sum(len(k) + len(v) for k, v in self.index.items())

    def pick(self, user_msg: str) -> str | None:
        # 真实场景是模型读 description 自己决定；这里用"引号里的触发词"模拟
        for name, desc in self.index.items():
            if any(w in user_msg for w in re.findall(r"'(.+?)'", desc)):
                return name
        return None

    def read(self, rel: str) -> str:  # 第 2、3 层：用到才读
        text = (self.root / rel).read_text(encoding="utf-8")
        self.loaded_chars += len(text)
        print(f"  读取 {rel}（{len(text)} 字）")
        return text


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    write_skills(root)
    full = sum(len(p.read_text(encoding="utf-8")) for p in root.rglob("*.md"))
    for msg in ["今天天气怎么样", "帮我生成周报，导出 PDF"]:
        loader = SkillLoader(root)
        print(f"用户：{msg}  启动时已加载 {loader.loaded_chars} 字元数据（{len(loader.index)} 个 Skill）")
        name = loader.pick(msg)
        if name:
            body = loader.read(f"{name}/SKILL.md")
            for ref in re.findall(r"reference/\S+\.md", body):  # 正文提到的参考文件，执行到这步才读
                loader.read(f"{name}/{ref}")
            for script in re.findall(r"scripts/\S+\.py", body):  # 脚本只执行，只有运行结果进上下文
                print(f"  执行 {script}（源码不进上下文）")
        print(f"  命中 {name or '无'}，本次共加载 {loader.loaded_chars} 字；全部塞进上下文要 {full} 字")
