# 成果数据化 + GitHub 作品集体检：把前后对比写成简历句子，再检查仓库是否"面试官 3 分钟能看懂"
def quantify(action: str, metric: str, before: float, after: float, unit: str, how: str) -> str:
    # 公式：动作 + 指标 + 从 A 到 B（变化百分比）+ 怎么做到的
    change = f"{(after - before) / before:+.0%}"
    if unit == "":  # 比率类指标（召回率、成功率）同时写百分点，避免把 +19 个点说成 +31%
        change += f"，{(after - before) * 100:+.0f} 个百分点"
    return f"{action}，{metric} {before:g}{unit} → {after:g}{unit}（{change}），方法：{how}"

# 示例数据：换成你压测报告和评测报告里的真实数字
print(quantify("优化模型路由与工具结果缓存", "单任务成本", 0.42, 0.25, " 元", "简单步骤走小模型 + 重复调用走缓存"))
print(quantify("拆解 Agent 执行时延", "P95 时延", 18.0, 11.5, " 秒", "并行工具调用 + 减少上下文长度"))
print(quantify("改进 RAG 切片策略", "recall@5", 0.62, 0.81, "", "按标题切片 + 混合检索 RRF 融合"))

# 仓库体检：模拟一个仓库的文件列表和 README 内容
repo_files = {"README.md", "docs/architecture.png", "docs/adr/0001-runtime.md", ".github/workflows/ci.yml",
              "tests/runtime/test_stop.py", "docker-compose.yml", ".env.example", "reports/loadtest.md"}
readme = "# YokeAgent\n## 架构\n## 本地运行\n## 核心设计\n## 评测与压测数据\n"
CHECKS = [
    ("README 有一句话介绍和架构图", lambda: "docs/architecture.png" in repo_files),
    ("README 有本地运行步骤", lambda: "## 本地运行" in readme),
    ("README 有演示视频或在线地址", lambda: "## 演示" in readme),
    ("有数据：评测 / 压测报告", lambda: any(f.startswith("reports/") for f in repo_files)),
    ("有设计决策记录 ADR", lambda: any(f.startswith("docs/adr/") for f in repo_files)),
    ("CI 自动跑测试", lambda: ".github/workflows/ci.yml" in repo_files),
    ("有测试目录", lambda: any(f.startswith("tests/") for f in repo_files)),
    ("一条命令起服务", lambda: "docker-compose.yml" in repo_files),
    ("没有提交真实 .env", lambda: ".env" not in repo_files),
]
passed = 0
for name, check in CHECKS:
    ok = check()
    passed += ok
    print(f"{'✅' if ok else '❌'} {name}")
print(f"作品集得分: {passed}/{len(CHECKS)}")
