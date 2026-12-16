import java.util.*;

public class Boxing {
    public static void main(String[] args) {
        Long a = 127L, b = 127L;
        Long c = 1000L, d = 1000L;
        System.out.println(a == b);
        System.out.println(c == d);
        System.out.println(c.equals(d));
        System.out.println(c.equals(1000));

        List<Integer> list = new ArrayList<>(List.of(10, 20, 30));
        list.remove(1);
        System.out.println(list);
        list.remove(Integer.valueOf(10));
        System.out.println(list);

        Map<String, Integer> stock = new HashMap<>();
        try {
            int n = stock.get("apple");
        } catch (NullPointerException e) {
            System.out.println("NPE: 拆箱 null");
        }
        int safe = stock.getOrDefault("apple", 0);
        System.out.println(safe);
    }
}
