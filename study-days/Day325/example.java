import java.util.*;

// 技术选型的"加权打分表"：把拍脑袋变成可讨论的数字
// 场景：AI 知识库的"文档入库异步任务"要选一个消息队列
public class TechPick {
    record Criterion(String name, int weight) {}

    public static void main(String[] args) {
        // 权重由业务决定：入库任务每秒只有百级，最看重重试 / 死信和运维成本
        List<Criterion> cs = List.of(
                new Criterion("吞吐上限", 20),
                new Criterion("延迟 / 重试 / 死信", 25),
                new Criterion("运维成本", 25),
                new Criterion("团队熟悉度", 20),
                new Criterion("社区与云托管", 10));
        // 每项 1～5 分，分数要能说出依据，不能凭感觉
        Map<String, int[]> scores = new LinkedHashMap<>();
        scores.put("Kafka", new int[]{5, 2, 2, 3, 5});
        scores.put("RocketMQ", new int[]{4, 5, 3, 3, 4});
        scores.put("RabbitMQ", new int[]{3, 4, 4, 4, 3});
        scores.put("Redis Stream", new int[]{3, 2, 5, 5, 4});

        int totalW = cs.stream().mapToInt(Criterion::weight).sum();
        System.out.println("权重合计：" + totalW);
        List<Map.Entry<String, Double>> result = new ArrayList<>();
        for (var e : scores.entrySet()) {
            double sum = 0;
            for (int i = 0; i < cs.size(); i++) sum += cs.get(i).weight() * e.getValue()[i];
            result.add(Map.entry(e.getKey(), sum / totalW)); // 加权平均，满分 5
        }
        result.sort(Map.Entry.<String, Double>comparingByValue().reversed());
        for (var r : result) System.out.printf("%-12s %.2f%n", r.getKey(), r.getValue());

        // 敏感性检查：如果业务变成"每秒十万级日志"，吞吐权重拉高，结论会不会变？
        int[] w2 = {50, 5, 15, 10, 20};
        String best = null;
        double bestScore = -1;
        for (var e : scores.entrySet()) {
            double sum = 0;
            for (int i = 0; i < w2.length; i++) sum += w2[i] * e.getValue()[i];
            if (sum / 100 > bestScore) { bestScore = sum / 100; best = e.getKey(); }
        }
        System.out.printf("换成日志场景后第一名：%s %.2f%n", best, bestScore);
    }
}
