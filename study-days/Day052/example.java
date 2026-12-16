import java.util.*;
import java.util.function.*;

public class MiniWrapper {
    record User(long id, String name, int age, String city) {}

    // 模拟 MyBatis-Plus 的 QueryWrapper：链式调用，同时生成 SQL 片段和内存过滤条件
    static class Query {
        final List<String> sql = new ArrayList<>();
        final List<Object> params = new ArrayList<>();
        Predicate<User> filter = u -> true;
        Comparator<User> order = null;
        String orderSql = "";

        // condition 为 false 时整条忽略，对应 MP 的 eq(boolean condition, column, val)
        Query eq(boolean condition, String col, Function<User, Object> getter, Object val) {
            if (!condition) return this;
            sql.add(col + " = ?"); params.add(val);
            filter = filter.and(u -> Objects.equals(getter.apply(u), val));
            return this;
        }
        Query ge(String col, ToIntFunction<User> getter, int val) {
            sql.add(col + " >= ?"); params.add(val);
            filter = filter.and(u -> getter.applyAsInt(u) >= val);
            return this;
        }
        Query like(boolean condition, String col, Function<User, String> getter, String val) {
            if (!condition) return this;
            sql.add(col + " LIKE ?"); params.add("%" + val + "%");   // MP 会自动帮你加 %
            filter = filter.and(u -> getter.apply(u).contains(val));
            return this;
        }
        Query orderByDesc(String col, ToIntFunction<User> getter) {
            orderSql = " ORDER BY " + col + " DESC";
            order = Comparator.comparingInt(getter).reversed();
            return this;
        }
        String toSql() {
            String where = sql.isEmpty() ? "" : " WHERE " + String.join(" AND ", sql);
            return "SELECT * FROM user" + where + orderSql + "  " + params;
        }
        List<User> run(List<User> table) {                         // 模拟 userMapper.selectList(wrapper)
            var s = table.stream().filter(filter);
            return (order == null ? s : s.sorted(order)).toList();
        }
    }

    public static void main(String[] args) {
        List<User> table = List.of(
                new User(1, "bear", 30, "深圳"), new User(2, "panda", 25, "北京"),
                new User(3, "bearkid", 19, "深圳"), new User(4, "fox", 35, "深圳"));

        String city = "深圳", keyword = "bear";
        String emptyName = "";                                     // 前端没填的搜索框
        Query q = new Query()
                .eq(city != null, "city", User::city, city)
                .like(!emptyName.isEmpty(), "name", User::name, emptyName) // 条件不成立，被跳过
                .ge("age", User::age, 20)
                .orderByDesc("age", User::age);
        System.out.println(q.toSql());
        q.run(table).forEach(u -> System.out.println("  " + u.name() + " " + u.age()));

        Query q2 = new Query().like(!keyword.isEmpty(), "name", User::name, keyword);
        System.out.println(q2.toSql());
        System.out.println("  命中 " + q2.run(table).size() + " 条");
    }
}
