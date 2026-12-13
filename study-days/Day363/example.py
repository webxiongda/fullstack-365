# M52 开源前检查：扫描仓库里的疑似密钥、未忽略的 .env、缺失的 LICENSE / README 章节和大文件（仓库内容为内存中的示例）
import re

FAKE_SK = "sk-" + "FAKE" * 6  # 假的占位符，运行时拼出来，源码里不出现完整的"像密钥"的字面量
FAKE_GH = "ghp_" + "FAKE" * 9
REPO = {  # 路径 -> 内容
    "README.md": "# YokeAgent\n## 快速开始\n## 架构\n## 演示视频\n",
    ".gitignore": ".venv/\n__pycache__/\n",
    ".env": f"OPENAI_API_KEY={FAKE_SK}\n",
    "app/config.py": "API_KEY = os.environ['OPENAI_API_KEY']  # 从环境变量读，正确\n",
    "scripts/seed.py": f"TOKEN = '{FAKE_GH}'\n",
    "data/demo.sqlite": "x" * 6_000_000,
}
SECRET_PATTERNS = {
    "OpenAI Key": re.compile(r"sk-[A-Za-z0-9]{20,}"),
    "GitHub Token": re.compile(r"ghp_[A-Za-z0-9]{30,}"),
    "私钥": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
}
README_NEED = ("快速开始", "架构", "演示视频", "License")
MAX_BYTES = 5_000_000

def ignored(path: str) -> bool:
    rules = [r.strip() for r in REPO.get(".gitignore", "").splitlines() if r.strip()]
    return any(path == r or path.startswith(r.rstrip("/") + "/") for r in rules)

problems: list[str] = []
for path in sorted(REPO):
    text = REPO[path]
    if ignored(path):
        continue
    for name, pat in SECRET_PATTERNS.items():
        for m in pat.finditer(text):
            problems.append(f"[阻断] {path} 疑似 {name}：{m.group()[:6]}***")
    if path == ".env" or path.endswith("/.env"):
        problems.append(f"[阻断] {path} 没有写进 .gitignore")
    if len(text) > MAX_BYTES:
        problems.append(f"[警告] {path} 有 {len(text) / 1e6:.1f} MB，改用 Release 附件或 Git LFS")
if "LICENSE" not in REPO:
    problems.append("[阻断] 缺少 LICENSE（个人项目常用 MIT 或 Apache-2.0）")
for sec in README_NEED:
    if f"## {sec}" not in REPO["README.md"]:
        problems.append(f"[警告] README 缺少章节：{sec}")

for p in problems:
    print(p)
blocked = sum(p.startswith("[阻断]") for p in problems)
print(f"共 {len(problems)} 个问题，其中阻断 {blocked} 个：{'不能公开' if blocked else '可以公开'}")
print("提醒：已经提交过的密钥要先轮换，再用 git filter-repo 清历史，只删文件不够")
