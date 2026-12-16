import java.util.*;
import java.util.stream.*;

public class PageDemo {
    record Row(long id, String title, int deleted) {}
    record Page(long current, long size, long total, long pages, List<Long> ids) {}

    static List<Row> table = new ArrayList<>();

    // 模拟逻辑删除插件：所有查询自动拼上 deleted = 0
    static String withLogicDelete(String sql) { return sql + " WHERE deleted = 0"; }

    // 模拟分页插件：一条 SQL 拆成 count 查询 + LIMIT 查询
    static Page selectPage(String sql, long current, long size) {
        String real = withLogicDelete(sql);
        String countSql = "SELECT COUNT(*) FROM (" + real + ") t";
        long offset = (current - 1) * size;                       // 第 3 页、每页 10 条 → 跳过 20 条
        String pageSql = real + " LIMIT " + offset + ", " + size;
        System.out.println(countSql);
        System.out.println(pageSql);
        List<Row> alive = table.stream().filter(r -> r.deleted() == 0).toList();
        long total = alive.size();
        List<Long> ids = alive.stream().skip(offset).limit(size).map(Row::id).toList();
        long pages = (total + size - 1) / size;                   // 向上取整
        return new Page(current, size, total, pages, ids);
    }

    // 模拟逻辑删除：deleteById 实际执行的是 UPDATE
    static void deleteById(long id) {
        System.out.println("UPDATE article SET deleted = 1 WHERE id = " + id + " AND deleted = 0");
        table.replaceAll(r -> r.id() == id ? new Row(r.id(), r.title(), 1) : r);
    }

    // 游标分页：记住上一页最后一条 id，用 WHERE id > ? 代替大 offset
    static List<Long> nextPage(long lastId, int size) {
        System.out.println("SELECT * FROM article WHERE deleted = 0 AND id > " + lastId + " ORDER BY id LIMIT " + size);
        return table.stream().filter(r -> r.deleted() == 0 && r.id() > lastId)
                .limit(size).map(Row::id).toList();
    }

    public static void main(String[] args) {
        IntStream.rangeClosed(1, 23).forEach(i -> table.add(new Row(i, "文章" + i, 0)));
        System.out.println(selectPage("SELECT * FROM article", 3, 10));
        deleteById(21);
        Page p = selectPage("SELECT * FROM article", 3, 10);
        System.out.println("删除后：total=" + p.total() + " 第 3 页=" + p.ids());
        System.out.println("数据库里还剩 " + table.size() + " 行（只是打了删除标记）");
        System.out.println(nextPage(20, 10));
    }
}
