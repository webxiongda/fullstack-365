import java.util.*;

public class DynamicSql {
    // 查询条件：null 表示前端没传，对应 MyBatis 的 <if test="name != null">
    record UserQuery(String name, Integer minAge, List<Long> ids) {}

    // 拼好的 SQL + 按顺序排好的参数，相当于 MyBatis 的 BoundSql
    record BoundSql(String sql, List<Object> params) {}

    // ✅ 模拟 #{}：值不进 SQL 文本，只放占位符 ?，交给 PreparedStatement 绑定
    static BoundSql build(UserQuery q) {
        StringBuilder sql = new StringBuilder("SELECT id, name, age FROM user");
        List<String> where = new ArrayList<>();
        List<Object> params = new ArrayList<>();
        if (q.name() != null) { where.add("name = ?"); params.add(q.name()); }
        if (q.minAge() != null) { where.add("age >= ?"); params.add(q.minAge()); }
        if (q.ids() != null && !q.ids().isEmpty()) {              // <foreach> 生成 IN (?, ?, ?)
            where.add("id IN (" + String.join(", ", Collections.nCopies(q.ids().size(), "?")) + ")");
            params.addAll(q.ids());
        }
        // <where> 标签的作用：有条件才加 WHERE，并自动去掉多余的 AND
        if (!where.isEmpty()) sql.append(" WHERE ").append(String.join(" AND ", where));
        return new BoundSql(sql.toString(), params);
    }

    // ❌ 模拟 ${}：直接把用户输入拼进 SQL 文本
    static String concat(String name) {
        return "SELECT id, name, age FROM user WHERE name = '" + name + "'";
    }

    public static void main(String[] args) {
        System.out.println(build(new UserQuery(null, null, null)));
        System.out.println(build(new UserQuery("bear", 18, null)));
        System.out.println(build(new UserQuery(null, 20, List.of(1L, 2L, 3L))));

        String evil = "x' OR '1'='1";                              // 攻击者在搜索框输入的内容
        System.out.println("拼接：" + concat(evil));                // 条件恒为真，整表被查出
        BoundSql safe = build(new UserQuery(evil, null, null));
        System.out.println("参数化：" + safe.sql() + "  参数=" + safe.params());

        // 排序字段只能用 ${}，必须用白名单兜底
        Set<String> allowed = Set.of("id", "age", "created_at");
        for (String sort : List.of("age", "age; DROP TABLE user")) {
            String col = allowed.contains(sort) ? sort : "id";
            System.out.println("ORDER BY " + col);
        }
    }
}
