import java.util.*;
import java.util.regex.*;

public class ProfileConfig {
    // 第 1 层：application.yml（所有环境共用的默认值）
    static final Map<String, String> BASE = new LinkedHashMap<>(Map.of(
            "server.port", "8080",
            "db.host", "localhost",
            "db.url", "jdbc:mysql://${db.host}:3306/app",
            "db.password", "${db.pwd:未配置}",
            "log.level", "INFO"));
    // 第 2 层：application-{profile}.yml，只写和默认值不一样的
    static final Map<String, Map<String, String>> PROFILES = Map.of(
            "dev", Map.of("log.level", "DEBUG"),
            "prod", Map.of("db.host", "10.0.0.8", "server.port", "80"));

    // 模拟 Spring Boot 加载顺序：后加载的覆盖先加载的
    static Map<String, String> load(String profile, Map<String, String> env, String... args) {
        Map<String, String> m = new TreeMap<>(BASE);
        m.putAll(PROFILES.getOrDefault(profile, Map.of()));
        // 第 3 层：环境变量，宽松绑定 DB_HOST → db.host
        env.forEach((k, v) -> m.put(k.toLowerCase().replace('_', '.'), v));
        // 第 4 层：命令行参数 --server.port=9000，优先级最高
        for (String a : args) {
            String[] kv = a.substring(2).split("=", 2);
            m.put(kv[0], kv[1]);
        }
        m.replaceAll((k, v) -> resolve(v, m)); // 最后统一解析占位符
        return m;
    }

    // 解析 ${key} 和 ${key:默认值}
    static String resolve(String v, Map<String, String> m) {
        Matcher mt = Pattern.compile("\\$\\{([^}:]+)(?::([^}]*))?}").matcher(v);
        StringBuilder sb = new StringBuilder();
        while (mt.find()) {
            String val = m.getOrDefault(mt.group(1), mt.group(2));
            if (val == null) throw new IllegalStateException("缺少配置项 " + mt.group(1));
            mt.appendReplacement(sb, Matcher.quoteReplacement(val));
        }
        mt.appendTail(sb);
        return sb.toString();
    }

    // 模拟 @ConfigurationProperties(prefix = "db")：按前缀绑定成一个对象
    record DbProps(String host, String url, String password) {}

    static DbProps bindDb(Map<String, String> m) {
        return new DbProps(m.get("db.host"), m.get("db.url"), m.get("db.password"));
    }

    public static void main(String[] args) {
        Map<String, String> dev = load("dev", Map.of());
        System.out.println("dev  : port=" + dev.get("server.port") + " log=" + dev.get("log.level"));
        System.out.println("       " + bindDb(dev));

        Map<String, String> prod = load("prod", Map.of());
        System.out.println("prod : port=" + prod.get("server.port") + " log=" + prod.get("log.level"));
        System.out.println("       url=" + prod.get("db.url"));

        // 线上真实做法：密码走环境变量，端口用命令行临时改
        Map<String, String> real = load("prod", Map.of("DB_HOST", "10.0.0.9", "DB_PWD", "***"), "--server.port=9000");
        System.out.println("prod+env+args : port=" + real.get("server.port"));
        System.out.println("       " + bindDb(real));

        try {
            resolve("jdbc:mysql://${db.port}/app", dev);
        } catch (IllegalStateException e) {
            System.out.println("启动失败：" + e.getMessage());
        }
    }
}
