import java.util.*;

// Offer 总包对比：按归属计划算出每年真实到手的总包，再算前 4 年年化（平均每年）
public class OfferCompare {
    // monthly 月 base；months 固定月数；bonus 年终期望月数；stock 股票授予总价值；vest 每年归属比例；signOn 签字费
    record Offer(String name, int monthly, int months, double bonus, int stock, int[] vest, int signOn) {
        long year(int y) {   // 第 y 年（1～4）的总包
            long cash = (long) monthly * months + Math.round(monthly * bonus);
            long stockPart = (long) stock * vest[y - 1] / 100;
            return cash + stockPart + (y == 1 ? signOn : 0);
        }
    }

    static String w(long yuan) { return String.format("%.1f", yuan / 10_000.0); }

    public static void main(String[] args) {
        // 示例数字，不代表任何公司；股价按授予时不变估算，调薪按 0 估算
        List<Offer> offers = List.of(
            new Offer("A 均匀归属+签字费", 40_000, 13, 3, 400_000, new int[]{25, 25, 25, 25}, 80_000),
            new Offer("B 后置归属", 45_000, 13, 2, 600_000, new int[]{10, 20, 30, 40}, 0),
            new Offer("C 纯现金", 52_000, 14, 1, 0, new int[]{0, 0, 0, 0}, 0));

        System.out.println("单位：万元 | 第1年 | 第2年 | 第3年 | 第4年 | 前2年均 | 前4年均");
        for (Offer o : offers) {
            long sum2 = o.year(1) + o.year(2);
            long sum4 = sum2 + o.year(3) + o.year(4);
            System.out.println(o.name() + " | " + w(o.year(1)) + " | " + w(o.year(2)) + " | "
                + w(o.year(3)) + " | " + w(o.year(4)) + " | " + w(sum2 / 2) + " | " + w(sum4 / 4));
        }

        // 年终打折的敏感性：年终只拿到期望的一半时，4 年年化会掉多少
        System.out.println("年终只发一半时的前 4 年年化：");
        for (Offer o : offers) {
            Offer half = new Offer(o.name(), o.monthly(), o.months(), o.bonus() / 2, o.stock(), o.vest(), o.signOn());
            long sum4 = 0, base4 = 0;
            for (int y = 1; y <= 4; y++) { sum4 += half.year(y); base4 += o.year(y); }
            System.out.println("  " + o.name() + " " + w(sum4 / 4) + "（少 " + w((base4 - sum4) / 4) + "）");
        }
    }
}
