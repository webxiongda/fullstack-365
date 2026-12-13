# Prompt 版本管理：版本只追加不修改；"production" 这类标签像 npm 的 dist-tag，只是指向某个版本的指针
import hashlib
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE prompt_version (
  name TEXT NOT NULL, version INTEGER NOT NULL, template TEXT NOT NULL,
  sha TEXT NOT NULL, note TEXT NOT NULL, PRIMARY KEY (name, version));
CREATE TABLE prompt_label (name TEXT, label TEXT, version INTEGER, PRIMARY KEY (name, label));
CREATE TRIGGER pv_no_update BEFORE UPDATE ON prompt_version
BEGIN SELECT RAISE(ABORT, '版本不可变：请发布新版本'); END;
CREATE TRIGGER pv_no_delete BEFORE DELETE ON prompt_version
BEGIN SELECT RAISE(ABORT, '版本不可删除'); END;
""")


def publish(name: str, template: str, note: str) -> int:
    sha = hashlib.sha256(template.encode()).hexdigest()[:8]
    same = db.execute("SELECT version FROM prompt_version WHERE name=? AND sha=?", (name, sha)).fetchone()
    if same:
        return same[0]                      # 内容完全一样：不产生新版本，返回已有版本号
    v = db.execute("SELECT COALESCE(MAX(version), 0) + 1 FROM prompt_version WHERE name=?", (name,)).fetchone()[0]
    db.execute("INSERT INTO prompt_version VALUES (?, ?, ?, ?, ?)", (name, v, template, sha, note))
    return v


def set_label(name: str, label: str, version: int) -> None:
    db.execute("INSERT INTO prompt_label VALUES (?, ?, ?) ON CONFLICT(name, label) "
               "DO UPDATE SET version = excluded.version", (name, label, version))


def render(name: str, label: str, **variables: str) -> tuple[int, str, str]:
    # 业务代码只认"名字 + 标签"，不写死版本号；返回版本号和 sha，写进 Run 记录方便追溯
    v, tpl, sha = db.execute(
        "SELECT p.version, p.template, p.sha FROM prompt_label l JOIN prompt_version p "
        "ON p.name = l.name AND p.version = l.version WHERE l.name=? AND l.label=?", (name, label)).fetchone()
    return v, sha, tpl.format(**variables)


v1 = publish("support", "你是客服助手。用户问题：{q}", "初版")
v2 = publish("support", "你是{company}的客服助手，只回答售后问题。用户问题：{q}", "限定范围")
again = publish("support", "你是{company}的客服助手，只回答售后问题。用户问题：{q}", "重复提交")
print("发布:", v1, v2, "重复内容返回:", again)

set_label("support", "production", v1)
set_label("support", "staging", v2)
print("production ->", render("support", "production", q="怎么退货"))
print("staging    ->", render("support", "staging", company="Yoke", q="怎么退货"))

for sql in ["UPDATE prompt_version SET template='偷偷改' WHERE version=1",
            "DELETE FROM prompt_version WHERE version=1"]:
    try:
        db.execute(sql)
    except sqlite3.IntegrityError as e:
        print("被拦住:", e)

set_label("support", "production", v2)      # 上线 = 移动指针，回滚 = 指回 v1
print("上线后 production ->", render("support", "production", company="Yoke", q="怎么退货")[:2])
for row in db.execute("SELECT version, sha, note FROM prompt_version ORDER BY version"):
    print("历史:", row)
