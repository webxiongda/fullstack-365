// 总监面常见的"估算题"：给你 DAU，现场估 QPS、存储和机器数
// 重点不是算得准，而是假设说清楚、数量级对、知道瓶颈在哪
public class CapacityEstimate {
    public static void main(String[] args) {
        long dau = 5_000_000L;           // 假设 1：日活 500 万
        int questionsPerUser = 6;        // 假设 2：每人每天问 6 个问题
        int peakFactor = 5;              // 假设 3：高峰是平均的 5 倍（午休、上班前后）
        int secondsPerDay = 86_400;

        long daily = dau * questionsPerUser;
        long avgQps = daily / secondsPerDay;
        long peakQps = avgQps * peakFactor;
        System.out.println("每天提问数：" + daily);
        System.out.println("平均 QPS：" + avgQps + "，峰值 QPS：" + peakQps);

        // 大模型调用是长连接：每次回答平均 8 秒，同时在流式输出的连接数 = 峰值 QPS × 时长
        int answerSeconds = 8;
        long concurrent = peakQps * answerSeconds;
        System.out.println("峰值同时在线流式连接：" + concurrent);

        // 存储：每条问答（问题 + 回答 + 引用）约 4 KB，保存 1 年
        long bytesPerRecord = 4 * 1024;
        double tbPerYear = daily * 365.0 * bytesPerRecord / Math.pow(1024, 4);
        System.out.printf("一年问答记录：约 %.1f TB（要考虑分库分表或冷热分离）%n", tbPerYear);

        // 机器：假设单机能扛 2000 个流式连接（瓶颈是连接和内存，不是 CPU）
        int connPerMachine = 2000;
        long machines = (concurrent + connPerMachine - 1) / connPerMachine;
        System.out.println("对话服务机器数：" + machines + " 台，按 1.5 倍冗余部署 " + (long) Math.ceil(machines * 1.5) + " 台");

        // Token 成本：每次约 1500 Token，假设每百万 Token 2 元
        double costPerDay = daily * 1500 / 1_000_000.0 * 2;
        System.out.printf("每天模型费用：约 %.0f 元 -> 这才是总监最关心的数字%n", costPerDay);
    }
}
