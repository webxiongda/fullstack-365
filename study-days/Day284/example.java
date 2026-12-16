import java.util.*;

// IM 核心：每个会话一个递增序号 seq；客户端按 msgId 去重、按 seq 发现缺口补拉；未读数 = 最大 seq - 已读 seq
public class ImDemo {
    record Msg(long seq, String msgId, String from, String text) {}

    static class Conversation {                       // 服务端：会话消息存储（生产上 seq 用 Redis INCR 生成）
        long maxSeq = 0;
        final List<Msg> store = new ArrayList<>();
        final Map<String, Long> dedup = new HashMap<>(); // 客户端重发同一 msgId，不重复入库
        final Map<String, Long> readSeq = new HashMap<>();

        Msg send(String msgId, String from, String text) {
            Long old = dedup.get(msgId);
            if (old != null) return store.get((int) (old - 1)); // 幂等：返回第一次的结果
            Msg m = new Msg(++maxSeq, msgId, from, text);
            store.add(m); dedup.put(msgId, m.seq());
            return m;
        }
        List<Msg> pull(long afterSeq) { return store.subList((int) afterSeq, (int) maxSeq); } // 拉取 seq > afterSeq
        void markRead(String user, long seq) { readSeq.merge(user, seq, Math::max); } // 已读只能前进
        long unread(String user) { return maxSeq - readSeq.getOrDefault(user, 0L); }
    }

    static class Client {                              // 客户端：本地按 seq 排好的消息
        final TreeMap<Long, Msg> local = new TreeMap<>();
        void receive(Msg m) { local.put(m.seq(), m); }
        long continuousSeq() {                         // 从 1 开始连续收到的最大 seq
            long s = 0;
            while (local.containsKey(s + 1)) s++;
            return s;
        }
    }

    public static void main(String[] args) {
        Conversation conv = new Conversation();
        Client bob = new Client();
        Msg m1 = conv.send("a-001", "alice", "在吗");
        Msg m2 = conv.send("a-002", "alice", "下午开会");
        Msg retry = conv.send("a-002", "alice", "下午开会");  // 网络超时后客户端重发
        Msg m3 = conv.send("a-003", "alice", "3 点 A 会议室");
        Msg m4 = conv.send("a-004", "alice", "带电脑");
        System.out.println("重发后 seq 仍是 " + retry.seq() + "，服务端共 " + conv.maxSeq + " 条");

        bob.receive(m1); bob.receive(m2); bob.receive(m4);   // 长连接推送时 m3 丢了
        long cont = bob.continuousSeq();
        System.out.println("bob 本地 seq：" + bob.local.keySet() + "，连续到 " + cont + "，发现缺口");
        for (Msg m : conv.pull(cont)) bob.receive(m);        // 按 seq 补拉，重复的直接覆盖
        System.out.println("补拉后：" + bob.local.keySet());
        bob.local.values().forEach(m -> System.out.println("  #" + m.seq() + " " + m.from() + "：" + m.text()));

        System.out.println("bob 未读：" + conv.unread("bob"));
        conv.markRead("bob", 3);
        conv.markRead("bob", 2);                             // 乱序的旧已读回执不能让进度倒退
        System.out.println("bob 读到 #3 后未读：" + conv.unread("bob"));
    }
}
