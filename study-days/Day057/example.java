import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

public class JwtDemo {
    // 示例密钥：真实项目从环境变量读取，至少 32 字节，绝不写进代码
    static final byte[] SECRET = "demo-secret-only-for-learning-32b!".getBytes(StandardCharsets.UTF_8);
    static final Base64.Encoder ENC = Base64.getUrlEncoder().withoutPadding();  // JWT 用 Base64URL、去掉 =
    static final Base64.Decoder DEC = Base64.getUrlDecoder();

    static String b64(String s) { return ENC.encodeToString(s.getBytes(StandardCharsets.UTF_8)); }

    static String hmac(String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET, "HmacSHA256"));
        return ENC.encodeToString(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
    }

    // 签发：header.payload.signature
    static String sign(String userId, long expSeconds) throws Exception {
        String header = b64("{\"alg\":\"HS256\",\"typ\":\"JWT\"}");
        String payload = b64("{\"sub\":\"" + userId + "\",\"exp\":" + expSeconds + "}");
        return header + "." + payload + "." + hmac(header + "." + payload);
    }

    // 校验：先看算法，再验签名，最后验过期；now 由调用方传入，方便测试
    static String verify(String token, long now) throws Exception {
        String[] p = token.split("\\.", -1);                   // -1：保留末尾空段，alg:none 的 token 签名是空的
        if (p.length != 3) return "格式错误";
        String header = new String(DEC.decode(p[0]), StandardCharsets.UTF_8);
        if (!header.contains("\"alg\":\"HS256\"")) return "算法不被接受（只认 HS256）：" + header; // 拒绝 alg:none
        byte[] expect = hmac(p[0] + "." + p[1]).getBytes(StandardCharsets.UTF_8);
        // 常量时间比较，防止按耗时猜签名
        if (!MessageDigest.isEqual(expect, p[2].getBytes(StandardCharsets.UTF_8))) return "签名无效，可能被篡改";
        String json = new String(DEC.decode(p[1]), StandardCharsets.UTF_8);
        long exp = Long.parseLong(json.replaceAll(".*\"exp\":(\\d+).*", "$1"));
        if (now >= exp) return "已过期";
        return "通过 " + json;
    }

    public static void main(String[] args) throws Exception {
        long now = 1_700_000_000L;                               // 固定"当前时间"，输出才稳定
        String token = sign("1001", now + 900);                  // 15 分钟有效
        String[] parts = token.split("\\.");
        System.out.println("header  = " + parts[0]);
        System.out.println("payload = " + parts[1]);
        System.out.println("payload 解码 = " + new String(DEC.decode(parts[1]), StandardCharsets.UTF_8));
        System.out.println("① 正常校验：" + verify(token, now));

        // 攻击者把 sub 改成 1（管理员），但没有密钥，签不出新签名
        String forged = parts[0] + "." + b64("{\"sub\":\"1\",\"exp\":" + (now + 900) + "}") + "." + parts[2];
        System.out.println("② 篡改 payload：" + verify(forged, now));
        System.out.println("③ 16 分钟后：" + verify(token, now + 960));
        System.out.println("④ 乱传：" + verify("abc", now));
        // alg:none 攻击：把算法改成 none、签名留空，指望服务端跳过验签
        String none = b64("{\"alg\":\"none\",\"typ\":\"JWT\"}") + "." + b64("{\"sub\":\"1\",\"exp\":" + (now + 900) + "}") + ".";
        System.out.println("⑤ alg:none：" + verify(none, now));
    }
}
