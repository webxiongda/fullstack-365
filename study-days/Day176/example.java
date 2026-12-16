import java.util.*;

public class Day176StreamProtocol {
    record Event(String type, String data) {}

    static String validate(String msg) {
        return msg == null || msg.isBlank() ? "VALIDATION_ERROR: message must not be blank" : null;
    }

    public static void main(String[] args) {
        String err = validate("");
        System.out.println("pre-stream: " + (err != null ? "422 " + err : "200"));
        System.out.println("stream started: 200 text/event-stream");

        List<Event> events = new ArrayList<>();
        events.add(new Event("meta", "{\"messageId\":\"msg_2\"}"));
        events.add(new Event("status", "{\"stage\":\"retrieving\"}"));
        StringBuilder content = new StringBuilder();
        String[] chunks = {"根据《报销制度》，", "发票需在 30 天内提交。"};
        for (String c : chunks) {
            content.append(c);
            events.add(new Event("delta", c));
        }
        // 模拟上游模型中途断开：状态码已经发出，只能发 error 事件
        events.add(new Event("error", "{\"code\":\"UPSTREAM_TIMEOUT\",\"message\":\"回答生成超时\"}"));
        String status = "failed";
        events.add(new Event("done", "{\"status\":\"" + status + "\"}"));
        for (Event e : events) System.out.println("event: " + e.type() + " data: " + e.data());
        System.out.println("msg_2 -> status=" + status + " content=" + content);
    }
}
