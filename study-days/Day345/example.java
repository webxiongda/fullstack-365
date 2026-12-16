// 薪资结构拆解：同样叫"总包"，固定现金、浮动现金、股票的比例差很多
public class CompBreakdown {
    // 示例数字，不代表任何公司
    static final int MONTHLY = 40_000;        // 月 base
    static final int FIXED_MONTHS = 13;        // 固定发的月数（12 + 年底双薪）
    static final double BONUS_MONTHS = 3.0;    // 年终：按绩效浮动，HR 说的是"期望值"
    static final int SIGN_ON = 50_000;         // 签字费：只发一次，通常有服务期
    static final int RSU_SHARES = 2_000;       // RSU 授予股数，4 年均匀归属
    static final int OPTIONS = 8_000;          // 期权份数
    static final double STRIKE = 60.0;         // 期权行权价

    static String w(double yuan) { return String.format("%.1f 万", yuan / 10_000); }

    public static void main(String[] args) {
        double fixed = MONTHLY * FIXED_MONTHS;
        double bonus = MONTHLY * BONUS_MONTHS;
        double rsuYear = RSU_SHARES / 4.0 * 100;   // 按授予时股价 100 估算
        double first = fixed + bonus + rsuYear + SIGN_ON;
        System.out.println("第一年总包 " + w(first));
        System.out.println("  固定现金 " + w(fixed) + "  占 " + Math.round(fixed * 100 / first) + "%");
        System.out.println("  年终期望 " + w(bonus) + "  占 " + Math.round(bonus * 100 / first) + "%");
        System.out.println("  股票当年 " + w(rsuYear) + "  占 " + Math.round(rsuYear * 100 / first) + "%");
        System.out.println("  签字费   " + w(SIGN_ON) + "  占 " + Math.round(SIGN_ON * 100.0 / first) + "%（第二年没有）");

        // RSU 和期权在不同股价下的价值：RSU = 股价 × 股数；期权 = max(股价 - 行权价, 0) × 份数
        System.out.println("股价 | RSU 总价值 | 期权内在价值");
        for (double price : new double[]{50, 100, 150}) {
            double rsu = price * RSU_SHARES;
            double opt = Math.max(price - STRIKE, 0) * OPTIONS;
            System.out.println((int) price + " | " + w(rsu) + " | " + w(opt));
        }
    }
}
