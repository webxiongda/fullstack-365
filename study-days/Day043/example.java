import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class ColumnTypes {
    // 模拟 MySQL 严格模式（STRICT_TRANS_TABLES）下，INSERT 时对每一列的检查
    record Column(String name, String type, int len, int scale, String charset) {}

    static String check(Column c, Object v) {
        switch (c.type()) {
            case "TINYINT_UNSIGNED", "INT" -> {
                long n = ((Number) v).longValue();
                long min = c.type().equals("INT") ? Integer.MIN_VALUE : 0;
                long max = c.type().equals("INT") ? Integer.MAX_VALUE : 255;
                if (n < min || n > max) return "ERROR 1264 Out of range value for column '" + c.name() + "'";
                return "OK " + n;
            }
            case "VARCHAR" -> {
                String s = (String) v;
                int chars = s.codePointCount(0, s.length()); // VARCHAR(n) 的 n 是字符数，不是字节数
                if (chars > c.len()) return "ERROR 1406 Data too long for column '" + c.name() + "'";
                // utf8（utf8mb3）每个字符最多 3 字节，存不下 4 字节的 emoji
                boolean has4Byte = s.codePoints().anyMatch(cp -> cp > 0xFFFF);
                if (c.charset().equals("utf8") && has4Byte) return "ERROR 1366 Incorrect string value for column '" + c.name() + "'";
                return "OK " + chars + " 个字符 / " + s.getBytes(StandardCharsets.UTF_8).length + " 字节";
            }
            case "DECIMAL" -> {
                // DECIMAL(10,2)：总共 10 位，小数 2 位，多出的小数四舍五入，精确存储
                BigDecimal d = new BigDecimal(v.toString()).setScale(c.scale(), RoundingMode.HALF_UP);
                if (d.precision() - d.scale() > c.len() - c.scale()) return "ERROR 1264 Out of range value for column '" + c.name() + "'";
                return "OK " + d.toPlainString();
            }
            default -> { return "未知类型"; }
        }
    }

    public static void main(String[] args) {
        Column age = new Column("age", "TINYINT_UNSIGNED", 0, 0, "");
        Column nick = new Column("nickname", "VARCHAR", 4, 0, "utf8mb4");
        Column oldNick = new Column("nickname", "VARCHAR", 4, 0, "utf8");
        Column price = new Column("price", "DECIMAL", 10, 2, "");
        Column views = new Column("views", "INT", 0, 0, "");

        System.out.println("age 18          → " + check(age, 18));
        System.out.println("age 300         → " + check(age, 300));
        System.out.println("age -1          → " + check(age, -1));
        System.out.println("nickname 张小明  → " + check(nick, "张小明"));
        System.out.println("nickname 小熊😀  → " + check(nick, "小熊😀"));
        System.out.println("utf8 表存 😀     → " + check(oldNick, "小熊😀"));
        System.out.println("nickname 太长了啊啊 → " + check(nick, "太长了啊啊"));
        System.out.println("price 19.995    → " + check(price, 19.995));
        System.out.println("price 123456789 → " + check(price, 123456789));
        System.out.println("views 30 亿     → " + check(views, 3_000_000_000L));
        System.out.println("对比 DOUBLE     → " + (0.1 + 0.2));
    }
}
