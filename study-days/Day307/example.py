# M44 验收："Demo 连续 7 天可用"怎么证明：把每 5 分钟一次的探测结果汇总成可用率、最长中断和每日结论
from datetime import date, timedelta

START = date(2027, 10, 9)                     # 固定起始日，保证输出确定
PROBES_PER_DAY = 24 * 12                       # 每 5 分钟探测一次 /healthz 和演示账号登录
SLO = 0.995                                    # 每天可用率目标 99.5%（一天最多约 7 分钟不可用）

# 每天的故障：(第几次探测开始, 连续失败几次, 原因)。真实数据来自 uptime 监控导出的 CSV
INCIDENTS = {
    1: [(100, 1, "ECS 网络抖动")],
    3: [(200, 3, "发版重启，没做滚动更新")],
    5: [(30, 2, "HTTPS 证书续期后 Nginx 没 reload")],
}


def day_result(day: int) -> tuple[float, int, list[str]]:
    probes = [True] * PROBES_PER_DAY
    reasons = []
    for start, n, why in INCIDENTS.get(day, []):
        for i in range(start, start + n):
            probes[i] = False
        reasons.append(f"{why}（{n * 5} 分钟）")
    longest = cur = 0
    for ok in probes:                          # 最长连续失败次数
        cur = 0 if ok else cur + 1
        longest = max(longest, cur)
    return sum(probes) / len(probes), longest * 5, reasons


all_ok, total_up = True, 0.0
for d in range(7):
    ratio, longest_min, reasons = day_result(d)
    passed = ratio >= SLO
    all_ok &= passed
    total_up += ratio
    note = "；".join(reasons) if reasons else "无故障"
    print(f"{START + timedelta(days=d)} 可用率 {ratio:.2%} 最长中断 {longest_min} 分钟 {'✅' if passed else '❌'} {note}")
print(f"7 天平均可用率 {total_up / 7:.2%}，结论：{'通过' if all_ok else '不通过，修复后从第 1 天重新计数'}")
