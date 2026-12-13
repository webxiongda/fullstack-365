# 入职前准备：从"接受 Offer"倒推离职、交接、空窗期和入职日期，并检查 Offer 书面条款（日期为示例）
from datetime import date, timedelta

ACCEPT = date(2027, 12, 6)  # 示例：书面接受新 Offer 的日期
NOTICE_DAYS = 30  # 劳动合同法第 37 条：提前 30 日书面通知（试用期内是 3 日）
GAP_DAYS = 7  # 离职和入职之间留几天，办手续 + 休息

def next_workday(d: date) -> date:
    while d.weekday() >= 5:  # 5、6 是周六、周日
        d += timedelta(days=1)
    return d

resign = next_workday(ACCEPT + timedelta(days=1))  # 拿到书面 Offer 后的下一个工作日再提离职
last_day = resign + timedelta(days=NOTICE_DAYS)
start = next_workday(last_day + timedelta(days=GAP_DAYS))
plan = [
    (ACCEPT, "书面接受 Offer（之前已查清自己有没有竞业协议），确认入职日期和背调方式"),
    (resign, "向现公司提交书面离职申请（邮件 + 系统流程，留存记录）"),
    (resign + timedelta(days=7), "交接文档初稿：负责的系统、账号、进行中的事"),
    (last_day - timedelta(days=3), "交接确认签字，归还设备，注销个人在公司系统里的权限"),
    (last_day, "最后工作日：拿离职证明，确认社保公积金停缴月份"),
    (start, "新公司入职：带离职证明、学历证明、银行卡"),
]
WEEK = "一二三四五六日"
for d, what in plan:
    print(f"{d.isoformat()}（周{WEEK[d.weekday()]}）{what}")
print(f"离职通知期 {NOTICE_DAYS} 天，空窗 {(start - last_day).days - 1} 天")

# Offer 书面条款检查：口头说的不算，没写进 Offer / 合同的都要补
OFFER_LETTER = {
    "岗位和职级": "AI Agent 平台研发工程师 / P6（示例）",
    "月 base": "33,000",
    "年终奖": "",  # 只说了"一般 3 个月"，没写进去
    "试用期": "6 个月，薪资 100%",
    "社保公积金基数": "",
    "签字费": "30,000，入职满 1 年内离职需按比例退还",
    "工作地点": "武汉",
}
missing = [k for k, v in OFFER_LETTER.items() if not v]
print("Offer 缺的书面条款:", "、".join(missing) if missing else "无")
for k in missing:
    print(f"  → 邮件请 HR 书面确认「{k}」，回复邮件存档")
