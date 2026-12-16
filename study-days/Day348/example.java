import java.time.*;
import java.time.temporal.ChronoUnit;

// 入职前倒排计划：从"接 offer"到"入职"，算清楚通知期、空窗、社保会不会断
public class OnboardPlan {
    static void line(String what, LocalDate d, LocalDate base) {
        System.out.println(d + " (" + d.getDayOfWeek().toString().substring(0, 3) + ") 第 "
            + ChronoUnit.DAYS.between(base, d) + " 天  " + what);
    }

    public static void main(String[] args) {
        // 示例日期
        LocalDate writtenOffer = LocalDate.of(2027, 3, 1);   // 收到书面 offer（邮件 + 系统确认）
        LocalDate start = LocalDate.of(2027, 4, 12);         // 新公司约定入职日
        int noticeDays = 30;                                 // 劳动合同约定的通知期

        LocalDate resign = writtenOffer.plusDays(1);         // 书面 offer 到手后再提离职
        while (resign.getDayOfWeek().getValue() > 5) resign = resign.plusDays(1);
        LocalDate lastDay = resign.plusDays(noticeDays - 1); // 最后工作日（含提离职当天）

        line("收到书面 offer，确认入职日期、试用期、薪资结构", writtenOffer, writtenOffer);
        line("提交离职申请，约交接清单", resign, writtenOffer);
        // 背调通常在入职前进行，最晚在最后工作日前 7 天把材料备好（离职证明扫描件、前司 HR 联系人）
        line("背调材料最晚准备好", lastDay.minusDays(7), writtenOffer);
        line("最后工作日，拿离职证明", lastDay, writtenOffer);
        line("新公司入职", start, writtenOffer);

        long gap = ChronoUnit.DAYS.between(lastDay, start) - 1;
        System.out.println("空窗期 " + gap + " 天");
        if (gap < 0) System.out.println("⚠ 通知期还没结束就要入职，和新公司改入职日或和老公司协商提前离职");
        // 社保按月缴：最后工作日和入职日跨了一个完整自然月，中间那个月就可能断缴
        long monthsBetween = ChronoUnit.MONTHS.between(YearMonth.from(lastDay), YearMonth.from(start));
        if (monthsBetween >= 2) System.out.println("⚠ 中间隔了整月，社保可能断缴，影响买房 / 落户资格");
        else System.out.println("✅ 社保月份可以衔接");
    }
}
