import java.util.*;

public class MiniMaven {
    // 一个依赖：坐标 groupId:artifactId:version + scope + 它自己的依赖（传递依赖）
    record Dep(String g, String a, String v, String scope, List<Dep> kids) {
        String key() { return g + ":" + a; } // 判断"是不是同一个包"只看 g:a，不看版本
        public String toString() { return a + ":" + v + " (" + scope + ")"; }
    }

    static Dep dep(String coord, String scope, Dep... kids) {
        String[] p = coord.split(":");
        return new Dep(p[0], p[1], p[2], scope, List.of(kids));
    }

    record Node(Dep dep, int depth, String scope) {}

    // 按层（BFS）解析：离项目近的先占坑 = 最短路径优先；同一层按声明顺序 = 先声明优先
    static Map<String, Node> resolve(List<Dep> direct, Set<String> exclusions) {
        Map<String, Node> chosen = new LinkedHashMap<>();
        Deque<Node> queue = new ArrayDeque<>();
        direct.forEach(d -> queue.add(new Node(d, 1, d.scope())));
        while (!queue.isEmpty()) {
            Node n = queue.poll();
            Dep d = n.dep();
            if (exclusions.contains(d.key())) {
                System.out.println("排除 " + d.key() + "（exclusions）");
                continue;
            }
            Node old = chosen.get(d.key());
            if (old != null) {
                if (!old.dep().v().equals(d.v()))
                    System.out.println("冲突 " + d.a() + "：保留 " + old.dep().v() + "（深度 " + old.depth()
                            + "），忽略 " + d.v() + "（深度 " + n.depth() + "）");
                continue;
            }
            chosen.put(d.key(), n);
            // test 依赖的传递依赖也只在测试时可见
            for (Dep k : d.kids()) queue.add(new Node(k, n.depth() + 1, n.scope().equals("test") ? "test" : k.scope()));
        }
        return chosen;
    }

    public static void main(String[] args) {
        Dep jcl = dep("org.springframework:spring-jcl:6.1.0", "compile");
        Dep core = dep("org.springframework:spring-core:6.1.0", "compile", jcl);
        Dep jackson215 = dep("com.fasterxml.jackson.core:jackson-databind:2.15.0", "compile");
        Dep web = dep("org.springframework:spring-web:6.1.0", "compile", core, jackson215);
        Dep jackson217 = dep("com.fasterxml.jackson.core:jackson-databind:2.17.0", "compile");
        Dep guava = dep("com.google.guava:guava:33.0.0", "compile", dep("com.google.guava:failureaccess:1.0.2", "compile"));
        Dep caffeine = dep("com.github.ben-manes:caffeine:3.1.8", "compile", dep("com.google.guava:failureaccess:1.0.1", "compile"));
        Dep lombok = dep("org.projectlombok:lombok:1.18.30", "provided");
        Dep junit = dep("org.junit.jupiter:junit-jupiter:5.10.0", "test", dep("org.opentest4j:opentest4j:1.3.0", "compile"));

        // 相当于 pom.xml 里 <dependencies> 的声明顺序
        List<Dep> pom = List.of(web, jackson217, guava, caffeine, lombok, junit);
        Map<String, Node> result = resolve(pom, Set.of("org.springframework:spring-jcl"));

        System.out.println("--- 最终依赖 ---");
        result.values().forEach(n -> System.out.println("深度 " + n.depth() + "  " + n.dep().a() + ":" + n.dep().v() + " (" + n.scope() + ")"));
        System.out.println("--- 打进 jar 的 ---");
        result.values().stream().filter(n -> n.scope().equals("compile"))
                .forEach(n -> System.out.print(n.dep().a() + " "));
        System.out.println();
    }
}
