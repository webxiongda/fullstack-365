import com.sun.net.httpserver.HttpServer;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

public class LlmHttpClient {
    public static void main(String[] args) throws Exception {
        // 1. 本地起一个假的大模型服务：校验 Key，再用 SSE 一段一段推送
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", ex -> {
            String auth = ex.getRequestHeaders().getFirst("Authorization");
            if (auth == null || !auth.startsWith("Bearer ")) {
                byte[] err = "{\"error\":\"invalid api key\"}".getBytes(StandardCharsets.UTF_8);
                ex.sendResponseHeaders(401, err.length);
                ex.getResponseBody().write(err);
                ex.close();
                return;
            }
            ex.getRequestBody().readAllBytes();
            ex.getResponseHeaders().add("Content-Type", "text/event-stream");
            ex.sendResponseHeaders(200, 0); // 长度传 0 = 分块传输，边生成边发
            // 故意把第二行切成两半发送，模拟网络分包
            List<String> parts = List.of(
                "data: {\"choices\":[{\"delta\":{\"content\":\"JVM 是\"}}]}\n\n",
                "data: {\"choices\":[{\"delta\":{\"con",
                "tent\":\"执行字节码的\"}}]}\n\n",
                "data: {\"choices\":[{\"delta\":{\"content\":\"虚拟机。\"}}]}\n\n",
                "data: [DONE]\n\n");
            try (OutputStream out = ex.getResponseBody()) {
                for (String p : parts) { out.write(p.getBytes(StandardCharsets.UTF_8)); out.flush(); }
            }
        });
        server.start();
        String base = "http://127.0.0.1:" + server.getAddress().getPort();

        // 2. 客户端：Key 只从环境变量读，本地演示时给一个假值
        String key = System.getenv().getOrDefault("LLM_API_KEY", "sk-local-demo");
        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        String body = """
            {"model":"deepseek-flash","stream":true,"messages":[{"role":"user","content":"一句话解释 JVM"}]}""";

        // 3. 不带 Key：拿到 401，按状态码处理而不是直接解析
        HttpRequest bad = HttpRequest.newBuilder(URI.create(base + "/v1/chat/completions"))
            .POST(HttpRequest.BodyPublishers.ofString(body)).build();
        HttpResponse<String> r1 = client.send(bad, HttpResponse.BodyHandlers.ofString());
        System.out.println("无 Key → HTTP " + r1.statusCode() + " " + r1.body());

        // 4. 带 Key + 流式：ofLines() 按行交付，被切开的半行会自动拼好
        HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/v1/chat/completions"))
            .timeout(Duration.ofSeconds(60))   // 管到收到响应头，给模型排队和首包留够时间
            .header("Content-Type", "application/json")
            .header("Authorization", "Bearer " + key)
            .POST(HttpRequest.BodyPublishers.ofString(body)).build();
        HttpResponse<java.util.stream.Stream<String>> r2 = client.send(req, HttpResponse.BodyHandlers.ofLines());
        System.out.println("带 Key → HTTP " + r2.statusCode());
        StringBuilder answer = new StringBuilder();
        r2.body().filter(l -> l.startsWith("data:")).map(l -> l.substring(5).trim())
            .takeWhile(d -> !d.equals("[DONE]"))
            .forEach(d -> {
                // 演示用：截取 content 字段；真实项目用 Jackson 解析 JSON
                int i = d.indexOf("\"content\":\"") + 11;
                String delta = d.substring(i, d.indexOf('"', i));
                System.out.println("收到片段：" + delta);
                answer.append(delta);
            });
        System.out.println("完整回答：" + answer + "（" + answer.length() + " 个字符）");
        server.stop(0);
    }
}
