import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;

// 迷你 OpenFeign：接口 + 注解 → 动态代理生成实现 → 负载均衡选实例 → 失败换下一台重试
public class MiniFeign {
    @Retention(RetentionPolicy.RUNTIME) @interface Client { String value(); }
    @Retention(RetentionPolicy.RUNTIME) @interface Get { String value(); }

    @Client("quota-service")
    interface QuotaClient { @Get("/quota/{uid}") String remain(String uid); }

    interface LoadBalancer { String choose(List<String> ins); }

    // 轮询：一个计数器对实例数取模
    static class RoundRobin implements LoadBalancer {
        int pos = 0;
        public String choose(List<String> ins) { return ins.get(pos++ % ins.size()); }
    }
    // 平滑加权轮询（Nginx 同款）：每轮 current += weight，选最大的，再减去总权重；不会连续扎堆打一台
    static class SmoothWeighted implements LoadBalancer {
        final Map<String, Integer> weight, current = new HashMap<>();
        SmoothWeighted(Map<String, Integer> w) { weight = w; }
        public String choose(List<String> ins) {
            int total = 0; String best = null;
            for (String i : ins) {
                int w = weight.get(i); total += w;
                current.merge(i, w, Integer::sum);
                if (best == null || current.get(i) > current.get(best)) best = i;
            }
            current.merge(best, -total, Integer::sum);
            return best;
        }
    }

    static final Set<String> DOWN = new HashSet<>(); // 模拟宕机实例

    // 动态代理：调用接口方法时，拼 URL、选实例、发请求（这里用字符串模拟 HTTP）
    @SuppressWarnings("unchecked")
    static <T> T create(Class<T> api, List<String> instances, LoadBalancer lb, int retries) {
        String svc = api.getAnnotation(Client.class).value();
        return (T) Proxy.newProxyInstance(api.getClassLoader(), new Class<?>[]{api}, (proxy, m, args) -> {
            String path = m.getAnnotation(Get.class).value().replace("{uid}", (String) args[0]);
            for (int attempt = 0; attempt <= retries; attempt++) {
                String ins = lb.choose(instances);
                if (DOWN.contains(ins)) { System.out.println("    " + ins + " 连接失败，换一台重试"); continue; }
                return "GET http://" + ins + path + " (" + svc + ")";
            }
            throw new IllegalStateException(svc + " 重试 " + retries + " 次后仍失败");
        });
    }

    public static void main(String[] args) {
        List<String> ins = List.of("10.0.0.1", "10.0.0.2", "10.0.0.3");
        QuotaClient rr = create(QuotaClient.class, ins, new RoundRobin(), 1);
        System.out.println("轮询：");
        for (int i = 0; i < 4; i++) System.out.println("  " + rr.remain("1001"));

        SmoothWeighted sw = new SmoothWeighted(Map.of("10.0.0.1", 5, "10.0.0.2", 1, "10.0.0.3", 1));
        StringBuilder seq = new StringBuilder();
        for (int i = 0; i < 7; i++) seq.append(sw.choose(ins).substring(7)).append(' ');
        System.out.println("加权 5:1:1，7 次选择（只看末位）：" + seq.toString().trim());

        DOWN.add("10.0.0.2");
        System.out.println("10.0.0.2 宕机后轮询：");
        for (int i = 0; i < 2; i++) System.out.println("  " + rr.remain("1002"));
        System.out.println("代理类是 JDK 动态生成的：" + Proxy.isProxyClass(rr.getClass()));
    }
}
