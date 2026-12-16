import java.util.*;

public class Day178Degrade {
    record Err(String type, int status) {}

    static String classify(Err e) {
        return switch (e.type()) {
            case "timeout", "rate_limit", "5xx" -> "retryable";
            case "content_filter", "context_too_long", "bad_request" -> "not_retryable";
            case "auth" -> "alert_and_switch";
            default -> "unknown";
        };
    }

    static String message(Err e) {
        return switch (e.type()) {
            case "auth" -> "服务暂时不可用，我们已收到告警";
            case "content_filter" -> "这个问题暂时无法回答";
            case "context_too_long" -> "已开启新会话并带上摘要";
            default -> "回答生成超时了，请重试";
        };
    }

    public static void main(String[] args) {
        List<String> trail = new ArrayList<>();
        trail.add("gpt-main:rate_limit");
        trail.add("qwen-backup:rate_limit");
        trail.add("cache:hit");
        System.out.println("trail=" + trail);

        Err filter = new Err("content_filter", 200);
        System.out.println("content_filter -> " + classify(filter) + "，不切备用模型，直接返回：" + message(filter));
        Err auth = new Err("auth", 401);
        System.out.println("auth -> " + classify(auth) + "，用户看到：" + message(auth));
        System.out.println("all failed, no cache -> 返回最相关原文 + 出处，并说明模型繁忙");
    }
}
