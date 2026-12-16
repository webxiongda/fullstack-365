import java.util.*;
import java.util.stream.*;

public class StreamDemo {
    record Order(String user, String city, long cents, List<String> items) {}

    public static void main(String[] args) {
        List<Order> orders = List.of(
                new Order("bear", "深圳", 12900, List.of("键盘", "鼠标")),
                new Order("panda", "北京", 5900, List.of("鼠标")),
                new Order("cat", "深圳", 39900, List.of("显示器", "键盘")),
                new Order("dog", "上海", 800, List.of("贴纸")));

        // 1. filter + sorted + map + toList：金额 >= 50 元的用户，按金额从高到低
        List<String> big = orders.stream()
                .filter(o -> o.cents() >= 5000)
                .sorted(Comparator.comparingLong(Order::cents).reversed())
                .map(Order::user)
                .toList();
        System.out.println(big);

        // 2. mapToLong：数值流，直接 sum / average / max
        LongSummaryStatistics st = orders.stream().mapToLong(Order::cents).summaryStatistics();
        System.out.println("总额 " + st.getSum() + " 分，平均 " + st.getAverage() + "，最大 " + st.getMax());

        // 3. flatMap：把每个订单的商品列表"拍平"成一条流，再去重排序
        List<String> items = orders.stream().flatMap(o -> o.items().stream()).distinct().sorted().toList();
        System.out.println(items);

        // 4. Collectors.joining：拼字符串
        System.out.println(orders.stream().map(Order::city).distinct().collect(Collectors.joining("、", "城市：", "")));

        // 5. 匹配：anyMatch / allMatch / noneMatch
        System.out.println(orders.stream().anyMatch(o -> o.cents() > 30000) + " " + orders.stream().allMatch(o -> o.cents() > 1000));

        // 6. 惰性求值：没有终止操作，中间操作一行都不执行
        Stream<Integer> s = Stream.of(1, 2, 3).map(x -> {
            System.out.println("map " + x);
            return x * 10;
        });
        System.out.println("还没执行");
        System.out.println(s.toList());

        // 7. 流只能消费一次
        try {
            s.toList();
        } catch (IllegalStateException e) {
            System.out.println("第二次使用: " + e.getMessage());
        }

        // 8. 短路 + 逐个处理：每个元素走完整条流水线，找到第一个偶数就停
        List<Integer> firstEven = Stream.of(1, 3, 4, 5, 6)
                .peek(x -> System.out.println("处理 " + x))
                .filter(x -> x % 2 == 0)
                .limit(1)
                .toList();
        System.out.println(firstEven);

        // 9. Stream.toList() 返回不可变列表；要可变用 Collectors.toList() 或 new ArrayList<>(...)
        try {
            big.add("x");
        } catch (UnsupportedOperationException e) {
            System.out.println("toList() 结果不可修改");
        }
    }
}
