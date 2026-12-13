# 项目短板自查：每个里程碑要有"代码、测试、数据、讲法"四类证据，缺哪类就补哪类（数据为示例）
EVIDENCE = ("代码", "测试", "数据", "讲法")

# 示例：从"项目"页导出的部分里程碑记录；数据 = 有前后对比的数字，讲法 = 30 秒讲稿写好并练过
MILESTONES = {
    "M8 后端骨架上线": {"代码": True, "测试": True, "数据": False, "讲法": True},
    "M16 RAG 知识库": {"代码": True, "测试": True, "数据": True, "讲法": True},
    "M21 Checkpoint 恢复": {"代码": True, "测试": False, "数据": False, "讲法": True},
    "M29 Docker 沙箱": {"代码": True, "测试": True, "数据": False, "讲法": False},
    "M31 评测流水线": {"代码": True, "测试": True, "数据": True, "讲法": True},
    "M36 压测报告": {"代码": True, "测试": True, "数据": True, "讲法": False},
    "M40 YokeDev 端到端": {"代码": True, "测试": False, "数据": False, "讲法": True},
}
# 面试最常被深挖的里程碑，缺证据时优先补
HOT = {"M21 Checkpoint 恢复", "M29 Docker 沙箱", "M40 YokeDev 端到端"}
# 每类证据的补法，写进补强计划
FIX = {
    "测试": "补 1 个失败场景测试（崩溃恢复 / 越权 / 改测试被拦）",
    "数据": "跑一次前后对比，记下 1 个数字（成功率、P95、成本）",
    "讲法": "写 30 秒讲稿：问题 → 方案 → 数字 → 取舍",
}

total = len(MILESTONES) * len(EVIDENCE)
have = sum(v for m in MILESTONES.values() for v in m.values())
print(f"证据覆盖率：{have}/{total} = {have / total:.0%}")

gaps = []  # (优先级, 里程碑, 缺的证据)
for name, ev in MILESTONES.items():
    missing = [k for k in EVIDENCE if not ev[k]]
    if not missing:
        continue
    # 优先级：高频被问 +2，每缺一类 +1；"数据"最难临场编，再 +1
    score = (2 if name in HOT else 0) + len(missing) + ("数据" in missing)
    gaps.append((score, name, missing))

gaps.sort(key=lambda g: (-g[0], g[1]))
print("== 补强顺序 ==")
for score, name, missing in gaps:
    print(f"[{score}] {name} 缺：{'、'.join(missing)}")
print("== 本周先补前 2 个 ==")
for _, name, missing in gaps[:2]:
    for k in missing:
        print(f"- {name} / {k}：{FIX[k]}")
