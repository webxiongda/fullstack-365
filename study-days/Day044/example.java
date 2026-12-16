import java.util.*;
import java.util.function.Predicate;

public class SqlWhere {
    // 用 List 模拟一张 user 表；age 可以是 NULL，所以用 Integer
    record User(int id, String name, Integer age, String city, boolean deleted) {}

    static List<User> table = new ArrayList<>(List.of(
            new User(1, "熊大", 28, "北京", false),
            new User(2, "熊二", 35, "上海", false),
            new User(3, "小熊", null, "上海", false),
            new User(4, "熊猫", 42, "深圳", false),
            new User(5, "白熊", 19, "北京", true)));

    // SELECT id FROM user WHERE ...
    static List<Integer> select(Predicate<User> where) {
        return table.stream().filter(where).map(User::id).toList();
    }

    // SQL 的 LIKE 转成正则：% 任意多个字符，_ 一个字符
    static boolean like(String v, String pattern) {
        return v.matches(pattern.replace("%", ".*").replace("_", "."));
    }

    // SQL 的三值逻辑：和 NULL 比较结果是 UNKNOWN，WHERE 只保留 TRUE 的行
    static Boolean eq(Integer a, Integer b) {
        if (a == null || b == null) return null; // UNKNOWN
        return a.equals(b);
    }

    // UPDATE user SET city = ? WHERE ...，返回受影响行数
    static int update(Predicate<User> where, String city) {
        int affected = 0;
        for (int i = 0; i < table.size(); i++) {
            User u = table.get(i);
            if (where.test(u)) {
                table.set(i, new User(u.id(), u.name(), u.age(), city, u.deleted()));
                affected++;
            }
        }
        return affected;
    }

    public static void main(String[] args) {
        Predicate<User> alive = u -> !u.deleted(); // 逻辑删除：deleted = 0 才算存在
        System.out.println("age > 30                   → " + select(u -> u.age() != null && u.age() > 30));
        System.out.println("age BETWEEN 19 AND 35      → " + select(u -> u.age() != null && u.age() >= 19 && u.age() <= 35));
        System.out.println("city IN ('北京','深圳')     → " + select(u -> List.of("北京", "深圳").contains(u.city())));
        System.out.println("name LIKE '熊%'            → " + select(u -> like(u.name(), "熊%")));
        System.out.println("name LIKE '%熊'            → " + select(u -> like(u.name(), "%熊")));
        System.out.println("age = NULL                 → " + select(u -> Boolean.TRUE.equals(eq(u.age(), null))));
        System.out.println("age IS NULL                → " + select(u -> u.age() == null));
        System.out.println("age != 28（NULL 行会丢）   → " + select(u -> Boolean.FALSE.equals(eq(u.age(), 28))));

        // AND 优先级高于 OR：不加括号等于 city='北京' OR (city='上海' AND age>30)
        Predicate<User> sh30 = u -> u.city().equals("上海") && u.age() != null && u.age() > 30;
        System.out.println("北京 OR 上海 AND age>30     → " + select(u -> u.city().equals("北京") || sh30.test(u)));
        System.out.println("(北京 OR 上海) AND age>30   → " + select(u -> (u.city().equals("北京") || u.city().equals("上海")) && u.age() != null && u.age() > 30));
        System.out.println("北京 AND deleted = 0       → " + select(alive.and(u -> u.city().equals("北京"))));

        System.out.println("UPDATE ... WHERE id = 3    → 影响 " + update(u -> u.id() == 3, "杭州") + " 行");
        System.out.println("UPDATE 忘写 WHERE          → 影响 " + update(u -> true, "广州") + " 行");
    }
}
