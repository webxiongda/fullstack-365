# YokeAgent 最终演示：检查演示脚本的时间轴（总时长、每段都有备用方案）和演示前预检清单（脚本内容为示例）
SCRIPT = [  # (段落, 秒数, 要展示的证据, 现场翻车时的备用方案)
    ("一句话 + 架构图", 60, "总架构图", "-"),
    ("创建任务，看执行过程流式展示", 120, "前端事件流", "录屏 A"),
    ("中途杀 Worker，任务从检查点续跑", 90, "检查点 + 幂等日志", "录屏 B"),
    ("危险工具触发审批，人点批准后继续", 60, "审批记录", "录屏 C"),
    ("YokeDev：需求到 PR", 150, "diff + 测试全绿", ""),
    ("Trace 和成本看板", 60, "一次 Run 的 Span 树", "截图"),
    ("评测回归：改坏 Prompt 被 CI 拦住", 45, "CI 失败截图", "截图"),
    ("结尾：数据 + 取舍 + 下一步", 15, "压测前后对比", "-"),
]
LIMIT_S = 600  # 10 分钟版
LIVE_RISK = ("流式", "续跑", "审批", "YokeDev")  # 这些段依赖现场环境，必须有备用方案

total = 0
print("开始    时长  段落")
for name, sec, proof, backup in SCRIPT:
    print(f"{total // 60:02d}:{total % 60:02d}  {sec:>4}s  {name}  ← {proof}")
    total += sec
print(f"总时长 {total // 60} 分 {total % 60} 秒（上限 {LIMIT_S // 60} 分钟）{'✅' if total <= LIMIT_S else '❌ 超时'}")

missing = [n for n, _, _, b in SCRIPT if any(k in n for k in LIVE_RISK) and not b]
for n in missing:
    print(f"❌ 现场依赖段没有备用方案：{n}")

PREFLIGHT = {  # 演示前 30 分钟逐项确认；值为示例检查结果
    "服务健康检查 /healthz 返回 200": True,
    "种子数据已重置（演示租户、3 个 Agent、知识库）": True,
    "模型切到假模型 / 固定回放模式，不依赖外网": True,
    "浏览器无痕窗口，关闭通知和书签栏": True,
    "录屏 A / B / C 本地可播放": False,
    "演示账号不含真实密钥和客户数据": True,
}
bad = [k for k, ok in PREFLIGHT.items() if not ok]
print(f"预检 {len(PREFLIGHT) - len(bad)}/{len(PREFLIGHT)} 通过")
for k in bad:
    print(f"❌ {k}")
