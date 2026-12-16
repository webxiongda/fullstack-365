import java.util.*;

// 重复消费与幂等：同一笔订单的"加积分"消息被投递了 3 次，看三种消费者的结果
public class IdempotentConsumer {
    record Msg(String msgId, String orderId, int points) {}

    // 模拟数据库唯一索引：插入重复的 key 会失败（真实场景是 DuplicateKeyException）
    static class UniqueIndex {
        private final Set<String> keys = new HashSet<>();
        boolean insert(String key) { return keys.add(key); }
    }

    static int consume(List<Msg> msgs, String dedupBy) {
        UniqueIndex idx = new UniqueIndex();
        int total = 0;
        for (Msg m : msgs) {
            if (dedupBy != null) {
                String key = dedupBy.equals("msgId") ? m.msgId() : m.orderId();
                if (!idx.insert(key)) continue; // 插入去重表失败 = 处理过了，直接确认消息
            }
            total += m.points();                // 真正的业务：加积分
        }
        return total;
    }

    // 状态机幂等：UPDATE orders SET status='SHIPPED' WHERE id=? AND status='PAID'
    static Map<String, String> status = new HashMap<>(Map.of("o1", "PAID"));
    static int ship(String orderId) {
        if (!"PAID".equals(status.get(orderId))) return 0; // 影响行数 0：已经发过货
        status.put(orderId, "SHIPPED");
        return 1;
    }

    public static void main(String[] args) {
        List<Msg> msgs = List.of(
                new Msg("m1", "o1", 10),  // 第一次投递
                new Msg("m1", "o1", 10),  // 消费超时，Broker 重新投递，msgId 相同
                new Msg("m9", "o1", 10),  // 生产者没收到 ack 重发，msgId 变了
                new Msg("m2", "o2", 20));
        System.out.println("不去重          → 积分 " + consume(msgs, null));
        System.out.println("按 msgId 去重   → 积分 " + consume(msgs, "msgId") + "（重发换了 msgId，没挡住）");
        System.out.println("按订单号去重    → 积分 " + consume(msgs, "orderId") + "（正确）");

        System.out.println("发货消息第 1 次 → 影响行数 " + ship("o1") + "，状态 " + status.get("o1"));
        System.out.println("发货消息第 2 次 → 影响行数 " + ship("o1") + "，状态 " + status.get("o1"));
    }
}
