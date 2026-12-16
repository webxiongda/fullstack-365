import java.util.*;

// 模拟 Spring AI 的 MessageWindowChatMemory：按会话 ID 隔离，只保留最近 N 条，system 消息永远保留
public class ChatMemoryDemo {
    record Msg(String role, String content) {
        public String toString() { return role + ":" + content; }
    }

    static class WindowChatMemory {
        private final int maxMessages;
        private final Map<String, List<Msg>> store = new HashMap<>(); // 真实项目换成 Redis / JDBC

        WindowChatMemory(int maxMessages) { this.maxMessages = maxMessages; }

        void add(String conversationId, Msg m) {
            List<Msg> list = store.computeIfAbsent(conversationId, k -> new ArrayList<>());
            list.add(m);
            // 超出窗口：从最老的非 system 消息开始删
            while (list.size() > maxMessages) {
                int idx = list.get(0).role().equals("system") ? 1 : 0;
                list.remove(idx);
            }
            // 删完如果第一条非 system 消息是 assistant，说明问答被拆散了，一并删掉
            int first = list.get(0).role().equals("system") ? 1 : 0;
            if (list.size() > first && list.get(first).role().equals("assistant")) list.remove(first);
        }

        List<Msg> get(String conversationId) {
            return List.copyOf(store.getOrDefault(conversationId, List.of()));
        }
    }

    // 模拟一轮对话：先取历史拼进请求，再把本轮问答写回记忆
    static String chat(WindowChatMemory memory, String cid, String user) {
        List<Msg> request = new ArrayList<>(memory.get(cid));
        request.add(new Msg("user", user));
        String answer = "答" + user.substring(1);
        memory.add(cid, new Msg("user", user));
        memory.add(cid, new Msg("assistant", answer));
        return "发给模型 " + request.size() + " 条 → " + answer;
    }

    public static void main(String[] args) {
        WindowChatMemory memory = new WindowChatMemory(5);
        memory.add("alice", new Msg("system", "你是面试官"));

        System.out.println(chat(memory, "alice", "问1"));
        System.out.println(chat(memory, "alice", "问2"));
        System.out.println(chat(memory, "bob", "问1"));
        System.out.println(chat(memory, "alice", "问3"));

        // 会话隔离：alice 和 bob 各存各的
        System.out.println("alice = " + memory.get("alice"));
        System.out.println("bob   = " + memory.get("bob"));

        // 没有会话 ID 时直接拒绝，避免所有人共用一份记忆
        String cid = null;
        try {
            Objects.requireNonNull(cid, "conversationId 不能为空");
        } catch (NullPointerException e) {
            System.out.println("拒绝请求：" + e.getMessage());
        }
    }
}
