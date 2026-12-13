# Reflection：生成 → 用外部信号（跑测试）找错 → 把错误写成反思 → 带着反思重写，最多 3 轮
DRAFTS = {  # 假模型：看到不同的反思，给出不同版本的代码（真实项目这里调 LLM）
    0: "def slugify(s):\n    return s.lower().replace(' ', '-')",
    1: "def slugify(s):\n    return '-'.join(s.lower().split())",
    2: "def slugify(s):\n    import re\n    return '-'.join(re.findall(r'\\w+', s.lower()))",
}
TESTS = [("Hello World", "hello-world"), ("  多个   空格 ", "多个-空格"), ("A&B Test!", "a-b-test")]


def fake_generate(reflections: list[str]) -> str:
    return DRAFTS[min(len(reflections), 2)]


def run_tests(code: str) -> list[str]:
    scope: dict = {}
    exec(code, scope)  # 演示用；真实项目要放进沙箱执行（第 29 周）
    fails = []
    for given, want in TESTS:
        got = scope["slugify"](given)
        if got != want:
            fails.append(f"slugify({given!r}) 得到 {got!r}，期望 {want!r}")
    return fails


def reflect(fails: list[str]) -> str:
    # 反思 = 把"哪里错了 + 下次怎么改"压缩成一句话，写进下一轮的提示词
    if any("空格" in f for f in fails):
        return "连续空格和首尾空格没处理，应该先按空白切分再拼接"
    return "标点没过滤，应该只保留字母、数字和中文，其余字符都当分隔符"


def self_critique(code: str) -> str:
    return "代码简洁，看起来没问题"   # 没有外部信号的"自我检查"，模型往往自我感觉良好


reflections: list[str] = []
for round_no in range(1, 4):
    code = fake_generate(reflections)
    fails = run_tests(code)
    print(f"第 {round_no} 轮：失败 {len(fails)}/{len(TESTS)}，自评：{self_critique(code)}")
    if not fails:
        print("通过，停止迭代")
        break
    for f in fails:
        print("  ✗", f)
    reflections.append(reflect(fails))
    print("  反思:", reflections[-1])
else:
    print("3 轮仍未通过，转人工，附上全部反思")

print("反思记录:", len(reflections), "条")
