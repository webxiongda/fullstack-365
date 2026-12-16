import java.util.*;

// 用状态机模拟 TCP 三次握手、数据传输、四次挥手（客户端主动关闭）
public class TcpState {
    enum S { CLOSED, LISTEN, SYN_SENT, SYN_RCVD, ESTABLISHED, FIN_WAIT_1, FIN_WAIT_2, CLOSE_WAIT, LAST_ACK, TIME_WAIT }

    static class Peer {
        final String name;
        S state;
        long seq; // 自己的序号，真实 TCP 是随机 ISN，这里固定方便看
        Peer(String name, S init, long isn) { this.name = name; this.state = init; this.seq = isn; }
        void to(S next) {
            System.out.printf("  %-6s %-11s -> %s%n", name, state, next);
            state = next;
        }
    }

    static void send(Peer from, String flags, long seq, long ack) {
        System.out.printf("%s 发送 [%s] seq=%d ack=%d%n", from.name, flags, seq, ack);
    }

    public static void main(String[] args) {
        Peer c = new Peer("客户端", S.CLOSED, 100);
        Peer s = new Peer("服务端", S.LISTEN, 300); // 服务端已 listen()

        System.out.println("== 三次握手 ==");
        send(c, "SYN", c.seq, 0);            c.to(S.SYN_SENT);
        send(s, "SYN,ACK", s.seq, c.seq + 1); s.to(S.SYN_RCVD); // SYN 消耗 1 个序号
        send(c, "ACK", c.seq + 1, s.seq + 1); c.to(S.ESTABLISHED); s.to(S.ESTABLISHED);
        c.seq++; s.seq++;

        System.out.println("== 传输 5 字节 ==");
        send(c, "PSH,ACK", c.seq, s.seq);    // 数据 "hello"
        c.seq += 5;
        send(s, "ACK", s.seq, c.seq);        // 确认号 = 对方下一个要发的字节

        System.out.println("== 四次挥手 ==");
        send(c, "FIN", c.seq, s.seq);         c.to(S.FIN_WAIT_1);
        send(s, "ACK", s.seq, c.seq + 1);     s.to(S.CLOSE_WAIT); c.to(S.FIN_WAIT_2);
        System.out.println("  （服务端还能继续发剩余数据，发完才关）");
        send(s, "FIN", s.seq, c.seq + 1);     s.to(S.LAST_ACK);
        send(c, "ACK", c.seq + 1, s.seq + 1); c.to(S.TIME_WAIT); s.to(S.CLOSED);
        System.out.println("  客户端等待 2MSL，防止最后的 ACK 丢失");
        c.to(S.CLOSED);

        // 非法事件：ESTABLISHED 之前不能发数据
        Map<S, Set<String>> allowed = Map.of(S.SYN_SENT, Set.of("SYN,ACK"), S.ESTABLISHED, Set.of("PSH", "FIN", "ACK"));
        System.out.println("SYN_SENT 收到 PSH 合法吗：" + allowed.get(S.SYN_SENT).contains("PSH"));
    }
}
