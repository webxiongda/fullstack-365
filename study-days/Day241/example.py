# 用 difflib 生成 unified diff，再手写一个 apply：上下文对不上就报冲突位置，行号偏移时自动找附近位置
import difflib
import re

OLD = ["def retry(fn, times=3):", "    for i in range(times):", "        try:",
       "            return fn()", "        except Exception:", "            pass", "    return None"]
NEW = ["def retry(fn, times=3):", "    for i in range(times):", "        try:",
       "            return fn()", "        except TimeoutError as e:", "            last = e",
       "    raise last"]

patch = list(difflib.unified_diff(OLD, NEW, "a/retry.py", "b/retry.py", n=2, lineterm=""))
print("\n".join(patch))


def apply_patch(lines: list[str], patch: list[str], fuzz: int = 3) -> list[str]:
    out, i, hunks = list(lines), 0, []
    while i < len(patch):                           # 1. 把补丁拆成 hunk：(起始行, 旧块, 新块)
        m = re.match(r"@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@", patch[i])
        i += 1
        if not m:
            continue
        old, new = [], []
        while i < len(patch) and not patch[i].startswith("@@"):
            tag, text = patch[i][0], patch[i][1:]
            if tag in " -":
                old.append(text)
            if tag in " +":
                new.append(text)
            i += 1
        hunks.append((int(m.group(1)) - 1, old, new))
    shift = 0
    for start, old, new in hunks:                   # 2. 逐个 hunk 找位置：先原位，再前后 fuzz 行
        want = start + shift
        for pos in sorted(range(want - fuzz, want + fuzz + 1), key=lambda p: (abs(p - want), p)):
            if 0 <= pos and out[pos:pos + len(old)] == old:
                out[pos:pos + len(old)] = new
                shift += len(new) - len(old)
                break
        else:                                       # 3. 找不到：报冲突，给出期望和实际，不要硬改
            got = out[want:want + len(old)]
            bad = next(k for k in range(len(old)) if k >= len(got) or got[k] != old[k])
            raise ValueError(f"冲突 @ 第 {want + bad + 1} 行：期望 {old[bad]!r}，实际 {got[bad] if bad < len(got) else 'EOF'!r}")
    return out


print("--- 原样应用 ---")
print(apply_patch(OLD, patch) == NEW)
print("--- 文件顶部多了 2 行（行号偏移）---")
shifted = ["import time", ""] + OLD
print(apply_patch(shifted, patch)[2:] == NEW)
print("--- 别人先改了同一段（冲突）---")
edited = OLD[:4] + ["        except Exception:", "            log()"] + OLD[6:]
try:
    apply_patch(edited, patch)
except ValueError as e:
    print(e)
