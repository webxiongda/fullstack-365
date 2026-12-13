# M43 技术文章发布前体检：章节齐不齐、有没有数据和代码链接、按每分钟 400 字估算阅读和讲述时长
import re

ARTICLE = """# Agent 任务跑到一半崩了，怎么接着跑？
## 问题背景
YokeAgent 的任务平均 14 步、最长 40 分钟，发版重启时正在跑的任务会从头再来，还会重复发邮件。
## 方案
状态机 + 租约领任务，每步写检查点，副作用工具带幂等键 run_id:step_id。
```python
cur = db.execute("UPDATE runs SET status='running', version=version+1 WHERE id=? AND version=?", (rid, ver))
```
## 数据
故障注入测试 20 个场景：恢复成功 20/20，重复副作用 0 次；恢复耗时 P95 1.8 秒。
## 踩坑
幂等键一开始用 uuid4，重试时变成新键，等于没做幂等。
## 总结
代码：https://github.com/yourname/yoke-agent/tree/main/docs/durable
"""
REQUIRED = ["问题背景", "方案", "数据", "踩坑"]


def check(md: str) -> list[tuple[str, bool, str]]:
    heads = re.findall(r"^## (.+)$", md, flags=re.M)
    body = re.sub(r"```.*?```", "", md, flags=re.S)       # 代码块不计入字数
    cn = len(re.findall(r"[\u4e00-\u9fff]", body))
    nums = re.findall(r"\d+(?:\.\d+)?\s*(?:%|秒|次|步|分钟|/\d+)", body)
    results = [(f"章节：{h}", h in heads, "") for h in REQUIRED]
    results.append(("有可复现的数据", len(nums) >= 3, "、".join(nums[:4])))
    results.append(("附 GitHub 代码链接", "github.com" in md, ""))
    results.append(("有代码片段", "```" in md, ""))
    results.append(("没有密钥", not re.search(r"sk-[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{12,}", md), ""))
    results.append((f"正文 {cn} 字，约 {max(1, round(cn / 400))} 分钟读完", cn >= 80, ""))
    return results


DRAFT = """# Agent 断点续跑
## 方案
我们用了 LangGraph 的 checkpoint，效果很好，性能大幅提升。
"""
for label, md in [("初稿", DRAFT), ("终稿", ARTICLE)]:
    res = check(md)
    ok = sum(p for _, p, _ in res)
    print(f"== {label}：通过 {ok}/{len(res)}")
    for name, passed, note in res:
        if label == "终稿" or not passed:          # 初稿只列没过的项
            print(("  ✅ " if passed else "  ❌ ") + name + (f"（{note}）" if note else ""))
