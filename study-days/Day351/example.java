import java.util.*;

// 本地消息表（Outbox）+ 重试投递 + 幂等消费：最终一致性最常用的落地方案
public class OutboxDemo {
    record Msg(String id, String orderId, int points) {}

    // 订单库：订单表和消息表在同一个库，同一个本地事务里写
    static final Map<String, String> orders = new LinkedHashMap<>();
    static final Map<String, String> outbox = new LinkedHashMap<>();   // msgId -> NEW / SENT
    static final Map<String, Msg> outboxBody = new HashMap<>();
    // 积分服务：processed 表记录处理过的消息 id，用来去重
    static final Set<String> processed = new HashSet<>();
    static int userPoints = 0;
    static int brokerCalls = 0;

    static void createOrder(String orderId, int points) {
        // 模拟一个本地事务：两张表要么都写成功，要么都不写
        orders.put(orderId, "PAID");
        String msgId = "m-" + orderId;
        outbox.put(msgId, "NEW");
        outboxBody.put(msgId, new Msg(msgId, orderId, points));
    }

    // MQ 投递：第 1 次网络超时；第 2 次其实送达了，但 ack 丢了，生产者以为失败
    static boolean send(Msg m) {
        brokerCalls++;
        if (brokerCalls == 1) return false;
        consume(m);
        return brokerCalls != 2;
    }

    static void consume(Msg m) {
        if (!processed.add(m.id())) {   // 幂等：同一条消息只加一次积分
            System.out.println("  消费端：" + m.id() + " 重复，跳过");
            return;
        }
        userPoints += m.points();
        System.out.println("  消费端：" + m.id() + " 加积分 " + m.points());
    }

    // 定时任务扫描 NEW 状态的消息，失败就等下一轮重试（至少一次投递）
    static void relay(int round) {
        System.out.println("第 " + round + " 轮扫描");
        for (var e : outbox.entrySet()) {
            if (!e.getValue().equals("NEW")) continue;
            boolean ok = send(outboxBody.get(e.getKey()));
            System.out.println("  投递 " + e.getKey() + (ok ? " 成功，标记 SENT" : " 失败，保持 NEW"));
            if (ok) e.setValue("SENT");
        }
    }

    public static void main(String[] args) {
        createOrder("o1", 100);
        for (int round = 1; round <= 3; round++) relay(round);
        System.out.println("订单 " + orders + "，消息 " + outbox);
        System.out.println("MQ 调用 " + brokerCalls + " 次，用户积分 " + userPoints);
    }
}
