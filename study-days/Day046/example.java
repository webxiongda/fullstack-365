import java.util.*;
import java.util.stream.*;

public class JoinDemo {
    record User(int id, String name) {}
    record Order(int id, int userId, int amount) {}

    static final List<User> USERS = List.of(new User(1, "bear"), new User(2, "panda"), new User(3, "koala"));
    static final List<Order> ORDERS = List.of(
            new Order(101, 1, 120), new Order(102, 1, 50), new Order(103, 2, 300), new Order(104, 9, 70));

    static int compares = 0;

    // INNER JOIN：嵌套循环，左表每一行去右表找匹配，找不到就丢掉
    static List<String> innerJoin() {
        List<String> out = new ArrayList<>();
        for (User u : USERS)
            for (Order o : ORDERS) {
                compares++;
                if (u.id() == o.userId()) out.add(u.name() + "-" + o.id());
            }
        return out;
    }

    // LEFT JOIN：左表一行都不丢，右边没匹配就补 NULL。minAmount 是写在 ON 里的额外条件（o.amount >= ?）
    static List<String> leftJoin(int minAmount) {
        List<String> out = new ArrayList<>();
        for (User u : USERS) {
            boolean matched = false;
            for (Order o : ORDERS)
                if (u.id() == o.userId() && o.amount() >= minAmount) { out.add(u.name() + "-" + o.amount()); matched = true; }
            if (!matched) out.add(u.name() + "-NULL");
        }
        return out;
    }

    public static void main(String[] args) {
        System.out.println("INNER JOIN        → " + innerJoin() + "，比较 " + compares + " 次");

        // 被驱动表的关联字段有索引时，相当于用 Map 直接定位，不用每行都比
        Map<Integer, List<Order>> idx = ORDERS.stream().collect(Collectors.groupingBy(Order::userId));
        List<String> fast = USERS.stream()
                .flatMap(u -> idx.getOrDefault(u.id(), List.of()).stream().map(o -> u.name() + "-" + o.id())).toList();
        System.out.println("走索引的 JOIN     → " + fast + "，查找 " + USERS.size() + " 次");

        System.out.println("LEFT JOIN         → " + leftJoin(0));

        // 坑：右表条件写在 WHERE 里，NULL 行被过滤，LEFT JOIN 退化成 INNER JOIN
        List<String> inWhere = leftJoin(0).stream()
                .filter(s -> !s.endsWith("NULL") && Integer.parseInt(s.split("-")[1]) >= 100).toList();
        System.out.println("条件写 WHERE      → " + inWhere);
        System.out.println("条件写 ON         → " + leftJoin(100));

        // 子查询：WHERE id IN (SELECT user_id FROM orders)
        Set<Integer> buyerIds = ORDERS.stream().map(Order::userId).collect(Collectors.toSet());
        System.out.println("IN 子查询         → " + USERS.stream().filter(u -> buyerIds.contains(u.id())).map(User::name).toList());
        // NOT EXISTS：没下过单的用户
        System.out.println("NOT EXISTS        → " + USERS.stream()
                .filter(u -> ORDERS.stream().noneMatch(o -> o.userId() == u.id())).map(User::name).toList());
        // 标量子查询：比平均金额高的订单
        double avg = ORDERS.stream().mapToInt(Order::amount).average().orElse(0);
        System.out.println("amount > (AVG=" + avg + ") → " + ORDERS.stream().filter(o -> o.amount() > avg).map(Order::id).toList());
    }
}
