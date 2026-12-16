import java.util.*;

public class IndexDemo {
    record User(int id, String city, int age, String name) {}

    // 模拟 EXPLAIN：联合索引 idx(city, age, name)，按最左前缀规则判断能用上几列
    static final List<String> IDX = List.of("city", "age", "name");

    static String explain(String sql, Set<String> eq, String range, boolean funcOnCol, Set<String> selectCols) {
        if (funcOnCol) return String.format("%-40s type=ALL  key=NULL  （列上用了函数，索引失效）", sql);
        List<String> used = new ArrayList<>();
        for (String col : IDX) {
            if (eq.contains(col)) used.add(col);                  // 等值条件：用上这一列，继续往右
            else if (col.equals(range)) { used.add(col); break; } // 范围条件：用上这一列，右边的列失效
            else break;                                           // 中间断了：右边全部用不上
        }
        if (used.isEmpty()) return String.format("%-40s type=ALL  key=NULL  （没有命中最左列）", sql);
        // 要查的列都在索引里（加上主键 id），就不用回表，Extra 显示 Using index
        Set<String> inIndex = new HashSet<>(IDX);
        inIndex.add("id");
        String extra = inIndex.containsAll(selectCols) ? "Using index（覆盖索引）" : "需要回表";
        String type = range != null && used.contains(range) ? "range" : "ref";
        return String.format("%-40s type=%-5s key=idx 用到%s  %s", sql, type, used, extra);
    }

    public static void main(String[] args) {
        // 造 10 万行数据，city 循环取 5 个值，age 在 18～67 之间
        String[] cities = {"北京", "上海", "深圳", "杭州", "成都"};
        List<User> table = new ArrayList<>();
        for (int i = 1; i <= 100_000; i++) table.add(new User(i, cities[i % 5], 18 + i % 50, "u" + i));

        // 没索引：全表扫描，每一行都要看
        int scanned = 0, found = 0;
        for (User u : table) { scanned++; if (u.id() == 99_999) found++; }
        System.out.println("全表扫描找 id=99999：检查 " + scanned + " 行，找到 " + found + " 行");

        // 有索引：B+ 树是有序的，这里用 TreeMap（红黑树）模拟，按 key 直接定位
        TreeMap<Integer, User> pk = new TreeMap<>();
        table.forEach(u -> pk.put(u.id(), u));
        int depth = (int) Math.ceil(Math.log(table.size()) / Math.log(2));
        System.out.println("主键索引找 id=99999：找到 " + pk.get(99_999).name() + "，二叉树约比较 " + depth + " 次，B+ 树只要 3 层");
        System.out.println("范围查询 id BETWEEN 100 AND 104：" + pk.subMap(100, true, 104, true).keySet());

        System.out.println("---- 联合索引 idx(city, age, name) ----");
        Set<String> all = Set.of("*", "id", "city", "age", "name", "phone");
        System.out.println(explain("WHERE city=? AND age=? AND name=?", Set.of("city", "age", "name"), null, false, all));
        System.out.println(explain("WHERE city=? AND age>? AND name=?", Set.of("city", "name"), "age", false, all));
        System.out.println(explain("WHERE age=? AND name=?", Set.of("age", "name"), null, false, all));
        System.out.println(explain("WHERE city=? AND name=?", Set.of("city", "name"), null, false, all));
        System.out.println(explain("SELECT id,age WHERE city=?", Set.of("city"), null, false, Set.of("id", "age")));
        System.out.println(explain("WHERE LEFT(city,1)='北'", Set.of(), null, true, all));
    }
}
