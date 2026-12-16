import java.util.*;
import java.util.stream.*;

public class GroupBy {
    // orders 表：coupon 可以是 NULL（没用优惠券）
    record Order(int id, String user, String status, int amount, String coupon) {}

    static final List<Order> ORDERS = List.of(
            new Order(1, "bear", "PAID", 120, "C10"),
            new Order(2, "bear", "PAID", 80, null),
            new Order(3, "panda", "PAID", 300, null),
            new Order(4, "panda", "CANCEL", 999, "C20"),
            new Order(5, "koala", "PAID", 60, "C10"),
            new Order(6, "koala", "PAID", 30, null),
            new Order(7, "tiger", "PAID", 150, null));

    record Row(String user, long cnt, int total) {}

    // 聚合函数 SUM(amount)：分组时就能对每组算出来
    static int sum(List<Order> group) { return group.stream().mapToInt(Order::amount).sum(); }

    public static void main(String[] args) {
        // COUNT(*) 数行数；COUNT(coupon) 只数非 NULL；COUNT(DISTINCT coupon) 去重
        System.out.println("COUNT(*)=" + ORDERS.size()
                + " COUNT(coupon)=" + ORDERS.stream().filter(o -> o.coupon() != null).count()
                + " COUNT(DISTINCT coupon)=" + ORDERS.stream().map(Order::coupon).filter(Objects::nonNull).distinct().count());

        // SELECT user, COUNT(*) cnt, SUM(amount) total FROM orders
        // WHERE status = 'PAID' GROUP BY user HAVING SUM(amount) >= 100
        // ORDER BY total DESC LIMIT 2
        // 按标准执行顺序一步步模拟：FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT
        Stream<Order> from = ORDERS.stream();                                          // ① FROM 取表
        Stream<Order> where = from.filter(o -> o.status().equals("PAID"));           // ② WHERE 先过滤行
        Map<String, List<Order>> groups = where.collect(Collectors.groupingBy(Order::user, TreeMap::new, Collectors.toList()));
        System.out.println("GROUP BY 后分成 " + groups.size() + " 组：" + groups.keySet()); // ③ 分组
        List<Row> rows = groups.entrySet().stream()
                .filter(e -> sum(e.getValue()) >= 100)                                // ④ HAVING：按组过滤，此时还没有别名 total
                .map(e -> new Row(e.getKey(), e.getValue().size(), sum(e.getValue()))) // ⑤ SELECT：组装输出列，起别名 cnt、total
                .sorted(Comparator.comparingInt(Row::total).reversed())               // ⑥ ORDER BY：在 SELECT 之后，能用别名
                .limit(2)                                                             // ⑦ LIMIT
                .toList();
        rows.forEach(r -> System.out.println("  " + r.user() + " cnt=" + r.cnt() + " total=" + r.total()));

        // 分页：LIMIT offset, size，offset = (页码 - 1) × 每页条数
        List<Integer> ids = IntStream.rangeClosed(1, 23).boxed().toList();
        for (int page : new int[]{1, 3, 4}) {
            int size = 10, offset = (page - 1) * size;
            List<Integer> data = ids.stream().skip(offset).limit(size).toList();
            System.out.println("第 " + page + " 页 LIMIT " + offset + ", " + size + " → " + data);
        }

        // 深分页的代价：MySQL 要先读出 offset + size 行，再丢掉前 offset 行
        for (int offset : new int[]{0, 10_000, 1_000_000}) {
            System.out.println("LIMIT " + offset + ", 10 需要扫描 " + (offset + 10) + " 行");
        }
        // 游标分页：记住上一页最后一个 id，下一页 WHERE id > lastId LIMIT 10，只扫 10 行
        int lastId = 20;
        System.out.println("WHERE id > " + lastId + " LIMIT 10 → " + ids.stream().filter(i -> i > lastId).limit(10).toList());
    }
}
