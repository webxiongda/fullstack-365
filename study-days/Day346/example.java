// 谈薪前先把三个数算清楚：锚点（第一次开口）、目标（真正想要）、底线（低于就走）
public class NegotiationRange {
    // 示例数字，单位：万元 / 年总包
    static final double CURRENT = 60;           // 当前年包（含年终、股票当年归属）
    static final double MARKET_P50 = 75;        // 同级别市场中位数（来自朋友、猎头、公开渠道的区间）
    static final double MARKET_P75 = 85;
    static final double COMPETING = 78;         // 手上另一个书面 offer

    static double round(double x) { return Math.round(x * 10) / 10.0; }

    public static void main(String[] args) {
        double floor = round(Math.max(CURRENT * 1.15, COMPETING * 0.95));   // 底线：至少涨 15%，且不明显低于竞品
        double target = round(Math.max(MARKET_P50, COMPETING * 1.05));      // 目标：市场中位，或比竞品高一点
        double anchor = round(Math.min(target * 1.1, MARKET_P75));          // 锚点：比目标高约 10%，但不超出市场 P75
        System.out.println("锚点 " + anchor + " 万 / 目标 " + target + " 万 / 底线 " + floor + " 万");

        // HR 的几轮报价，按区间决定下一句话怎么说
        double[] offers = {66, 76, 80, 84};
        for (double hr : offers) {
            String reply;
            if (hr < floor) reply = "低于底线：说明竞品数字和期望，请 HR 再争取，否则礼貌放弃";
            else if (hr < target) reply = "差 " + round(target - hr) + " 万：base 动不了就谈签字费或股票补齐";
            else if (hr < anchor) reply = "达到目标：确认结构（年终是否保底、股票归属），可以接受";
            else reply = "高于锚点：直接接受，别再拉扯";
            System.out.println("HR 报 " + hr + " 万 → " + reply);
        }
    }
}
