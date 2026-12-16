import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

// 开放平台 API 签名：参数按 key 排序拼接 → HMAC-SHA256；网关校验 AppKey、时间窗口、nonce 防重放、签名
public class ApiSign {
    static final Map<String, String> SECRETS = Map.of("app_1001", "demo-secret-only-for-test"); // 生产存 KMS，不进代码
    static final Set<String> usedNonce = new HashSet<>();      // 生产上是 Redis SET nonce NX EX 300
    static final long WINDOW = 300;                            // 时间戳允许误差 5 分钟

    static String sign(TreeMap<String, String> params, String secret) throws Exception {
        StringJoiner sj = new StringJoiner("&");
        params.forEach((k, v) -> { if (!k.equals("sign")) sj.add(k + "=" + v); }); // TreeMap 已按 key 排序
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(sj.toString().getBytes(StandardCharsets.UTF_8)));
    }

    static String verify(TreeMap<String, String> p, long now) throws Exception {
        String secret = SECRETS.get(p.get("app_key"));
        if (secret == null) return "401 AppKey 不存在";
        long ts = Long.parseLong(p.get("timestamp"));
        if (Math.abs(now - ts) > WINDOW) return "401 请求已过期";
        String expect = sign(p, secret);
        // 用常量时间比较，防止按"第几个字符开始不同"的耗时差猜出签名
        if (!MessageDigest.isEqual(expect.getBytes(), p.get("sign").getBytes())) return "401 签名错误";
        if (!usedNonce.add(p.get("nonce"))) return "401 重放请求";   // 验签通过后再占用 nonce
        return "200 OK";
    }

    public static void main(String[] args) throws Exception {
        long now = 1_767_225_600L;                               // 固定"当前时间"，保证输出确定
        TreeMap<String, String> req = new TreeMap<>(Map.of(
                "app_key", "app_1001", "timestamp", String.valueOf(now - 10),
                "nonce", "n-8f3a", "order_id", "A20260001", "amount", "9900"));
        req.put("sign", sign(req, SECRETS.get("app_1001")));
        System.out.println("待签名串：amount=9900&app_key=app_1001&nonce=n-8f3a&order_id=A20260001&timestamp=" + (now - 10));
        System.out.println("签名前 16 位：" + req.get("sign").substring(0, 16));

        System.out.println("① 正常请求：" + verify(new TreeMap<>(req), now));
        System.out.println("② 原样重放：" + verify(new TreeMap<>(req), now));

        TreeMap<String, String> tampered = new TreeMap<>(req);
        tampered.put("amount", "1"); tampered.put("nonce", "n-9b2c"); // 中间人把金额改成 1 分
        System.out.println("③ 篡改金额：" + verify(tampered, now));

        TreeMap<String, String> old = new TreeMap<>(req);
        old.put("timestamp", String.valueOf(now - 600)); old.put("nonce", "n-0001");
        old.put("sign", sign(old, SECRETS.get("app_1001")));
        System.out.println("④ 10 分钟前的请求：" + verify(old, now));

        TreeMap<String, String> fake = new TreeMap<>(req);
        fake.put("app_key", "app_9999");
        System.out.println("⑤ 伪造 AppKey：" + verify(fake, now));
    }
}
