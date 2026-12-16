// 系统设计第 2 步：容量估算。以"短链系统"为例，把 DAU 换算成 QPS、存储、带宽、缓存
public class CapacityEstimate {
    static final long DAY = 86_400;          // 一天的秒数，口算时按 10^5 取整

    static String human(double bytes) {      // 字节数换算成 GB / TB，方便口头报数
        String[] u = {"B", "KB", "MB", "GB", "TB", "PB"};
        int i = 0;
        while (bytes >= 1024 && i < u.length - 1) { bytes /= 1024; i++; }
        return String.format("%.1f %s", bytes, u[i]);
    }

    public static void main(String[] args) {
        long dau = 100_000_000L;              // 日活 1 亿
        double writePerUser = 0.1;            // 每 10 个用户每天生成 1 条短链
        double readWriteRatio = 100;          // 读写比 100:1，短链是典型读多写少
        int peakFactor = 3;                   // 峰值 ≈ 平均值 × 3（晚高峰、热点事件）

        long writesPerDay = (long) (dau * writePerUser);
        long readsPerDay = (long) (writesPerDay * readWriteRatio);
        long writeQps = writesPerDay / DAY, readQps = readsPerDay / DAY;
        System.out.println("每天新增短链：" + writesPerDay + " 条");
        System.out.println("写 QPS：平均 " + writeQps + "，峰值 " + writeQps * peakFactor);
        System.out.println("读 QPS：平均 " + readQps + "，峰值 " + readQps * peakFactor);
        // 口算版：1000 万 / 10^5 秒 = 100，误差在一个数量级以内就够用
        System.out.println("口算写 QPS ≈ " + writesPerDay / 100_000);

        int recordBytes = 500;                // 一条记录：短码 + 长链 + 创建人 + 时间 + 索引开销
        int years = 5;
        double storage = (double) writesPerDay * 365 * years * recordBytes;
        System.out.println(years + " 年存储：" + human(storage) + "（不含副本）");
        System.out.println("总条数：" + writesPerDay * 365 * years + "，6 位 Base62 够用（62^6 ≈ 568 亿），留余量用 7 位");

        // 带宽：每次跳转返回约 500 字节的 302 响应
        double bandwidth = readQps * peakFactor * 500.0 * 8 / 1_000_000;
        System.out.println(String.format("峰值出口带宽：%.0f Mbps", bandwidth));

        // 缓存：二八定律，20% 的热门短链承担 80% 的访问，缓存一天内的热门数据
        double cache = writesPerDay * 0.2 * recordBytes;
        System.out.println("热点缓存：" + human(cache) + " → 单个 Redis 就能放下");
    }
}
