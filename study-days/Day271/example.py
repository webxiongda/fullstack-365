# TCP 状态机模拟：三次握手、数据传输、四次挥手、TIME_WAIT；再对比 HTTP/1.1 和 HTTP/2 的请求排队
# (当前状态, 事件) -> (新状态, 要发出的报文)
FSM = {
    ("CLOSED", "connect"): ("SYN_SENT", "SYN"),
    ("LISTEN", "SYN"): ("SYN_RCVD", "SYN+ACK"),
    ("SYN_SENT", "SYN+ACK"): ("ESTABLISHED", "ACK"),
    ("SYN_RCVD", "ACK"): ("ESTABLISHED", None),
    ("ESTABLISHED", "close"): ("FIN_WAIT_1", "FIN"),
    ("ESTABLISHED", "FIN"): ("CLOSE_WAIT", "ACK"),
    ("FIN_WAIT_1", "ACK"): ("FIN_WAIT_2", None),
    ("CLOSE_WAIT", "close"): ("LAST_ACK", "FIN"),
    ("FIN_WAIT_2", "FIN"): ("TIME_WAIT", "ACK"),
    ("LAST_ACK", "ACK"): ("CLOSED", None),
    ("TIME_WAIT", "2MSL"): ("CLOSED", None),
}

class Peer:
    def __init__(self, name: str, state: str, isn: int) -> None:
        self.name, self.state, self.seq, self.ack = name, state, isn, 0

    def on(self, event: str, peer_seq: int | None = None) -> str | None:
        if (self.state, event) not in FSM:
            raise ValueError(f"{self.name} 在 {self.state} 收到 {event}：非法")
        old = self.state
        self.state, out = FSM[(old, event)]
        if peer_seq is not None:
            self.ack = peer_seq + 1  # SYN 和 FIN 都要占一个序号
        detail = ""
        if out:
            detail = f" 发 {out}(seq={self.seq}" + (f", ack={self.ack})" if "ACK" in out else ")")
            if "SYN" in out or "FIN" in out:
                self.seq += 1
        print(f"{self.name:<6} {old:<12} --{event:^9}--> {self.state:<12}{detail}")
        return out

client, server = Peer("client", "CLOSED", 1000), Peer("server", "LISTEN", 5000)
print("== 三次握手 ==")
client.on("connect")
server.on("SYN", peer_seq=1000)
client.on("SYN+ACK", peer_seq=5000)
server.on("ACK")
print("== 四次挥手（客户端先关）==")
client.on("close")
server.on("FIN", peer_seq=client.seq - 1)
client.on("ACK")
server.on("close")
client.on("FIN", peer_seq=server.seq - 1)
server.on("ACK")
client.on("2MSL")
try:
    client.on("ACK")
except ValueError as e:
    print("异常:", e)

print("== 同一个连接上发 3 个请求，每个响应要 3 个时间片 ==")
reqs = {"A": 3, "B": 3, "C": 3}
http1 = [name for name, n in reqs.items() for _ in range(n)]  # HTTP/1.1：一个接一个，排在后面的要等
http2 = [name for i in range(3) for name in reqs]  # HTTP/2：帧按 stream 交错发送
print("HTTP/1.1:", "".join(http1), "C 首字节在第", http1.index("C") + 1, "片")
print("HTTP/2  :", "".join(http2), "C 首字节在第", http2.index("C") + 1, "片")
