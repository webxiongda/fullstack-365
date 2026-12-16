import java.util.*;
import static java.util.stream.Collectors.*;

public class GroupDemo {
    record Order(String user, String city, long amount) {}
    record User(String name, String email) {}

    // 模拟查库：查不到返回 Optional.empty()，而不是 null
    static Optional<User> findUser(String name) {
        if ("bear".equals(name)) return Optional.of(new User("bear", "bear@x.com"));
        if ("ghost".equals(name)) return Optional.of(new User("ghost", null));
        return Optional.empty();
    }

    static String queryDb() {
        System.out.println("  （查了一次库）");
        return "db";
    }

    public static void main(String[] args) {
        List<Order> orders = List.of(new Order("bear", "深圳", 129), new Order("panda", "北京", 59),
                new Order("cat", "深圳", 399), new Order("bear", "深圳", 20), new Order("dog", "上海", 8));

        // 1. 分组计数；传 TreeMap::new 让结果按 key 有序（默认是 HashMap，顺序不确定）
        Map<String, Long> cnt = orders.stream().collect(groupingBy(Order::city, TreeMap::new, counting()));
        System.out.println(cnt);
        // 2. 分组求和
        Map<String, Long> sum = orders.stream().collect(groupingBy(Order::city, TreeMap::new, summingLong(Order::amount)));
        System.out.println(sum);
        // 3. 分组后只要用户名，并去重排序（下游收集器 mapping）
        Map<String, Set<String>> users = orders.stream()
                .collect(groupingBy(Order::city, TreeMap::new, mapping(Order::user, toCollection(TreeSet::new))));
        System.out.println(users);
        // 4. partitioningBy：按条件一分为二，false 组和 true 组
        Map<Boolean, List<Long>> parts = orders.stream().collect(partitioningBy(o -> o.amount() >= 100, mapping(Order::amount, toList())));
        System.out.println(parts);

        // 5. toMap 遇到重复 key 直接抛异常，要传合并函数
        try {
            orders.stream().collect(toMap(Order::user, Order::amount));
        } catch (IllegalStateException e) {
            System.out.println("toMap 报错: " + e.getMessage().split(" \\(")[0]);
        }
        Map<String, Long> byUser = orders.stream().collect(toMap(Order::user, Order::amount, Long::sum, TreeMap::new));
        System.out.println(byUser);

        // 6. max 返回 Optional：集合可能为空
        orders.stream().max(Comparator.comparingLong(Order::amount))
                .ifPresent(o -> System.out.println("最大单 " + o.user() + " " + o.amount()));

        // 7. Optional 链式取值：代替一层层判 null
        for (String n : List.of("bear", "ghost", "nobody")) {
            String email = findUser(n).map(User::email).map(String::toUpperCase).orElse("无邮箱");
            System.out.println(n + " -> " + email);
        }

        // 8. orElse 的参数一定会先算出来；orElseGet 只在为空时才调用
        System.out.println("orElse: " + Optional.of("cache").orElse(queryDb()));
        System.out.println("orElseGet: " + Optional.of("cache").orElseGet(GroupDemo::queryDb));

        // 9. 必须有值的场景用 orElseThrow，抛出明确的业务异常
        try {
            findUser("nobody").orElseThrow(() -> new NoSuchElementException("用户 nobody 不存在"));
        } catch (NoSuchElementException e) {
            System.out.println(e.getMessage());
        }
    }
}
