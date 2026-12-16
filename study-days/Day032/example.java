import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;
import java.util.regex.*;

public class MiniBinder {
    @Retention(RetentionPolicy.RUNTIME) @interface RequestParam { String value(); String defaultValue() default ""; }

    // DTO：前端传进来的数据（入参）；VO：返回给前端的数据（出参）；Entity：和数据库表一一对应
    record CreateUserDTO(String name, int age, boolean vip) {}
    record UserEntity(long id, String name, int age, boolean vip, String passwordHash) {}
    record UserVO(long id, String name, boolean vip) {} // 不含 passwordHash，敏感字段绝不出接口

    static class UserController {
        public String search(@RequestParam("keyword") String kw, @RequestParam(value = "page", defaultValue = "1") int page) {
            return "搜索 " + kw + " 第 " + page + " 页";
        }
    }

    // 字符串 → 目标类型（Spring 里由 ConversionService 负责）
    static Object convert(String raw, Class<?> type) {
        if (type == int.class) return Integer.parseInt(raw);
        if (type == boolean.class) return Boolean.parseBoolean(raw);
        return raw;
    }

    // 模拟 @RequestParam 绑定：?keyword=java&page=2
    static Object[] bindQuery(Method m, String query) {
        Map<String, String> q = new HashMap<>();
        for (String kv : query.split("&")) if (kv.contains("=")) q.put(kv.split("=")[0], kv.split("=")[1]);
        Parameter[] ps = m.getParameters();
        Object[] args = new Object[ps.length];
        for (int i = 0; i < ps.length; i++) {
            RequestParam rp = ps[i].getAnnotation(RequestParam.class);
            String raw = q.getOrDefault(rp.value(), rp.defaultValue());
            if (raw.isEmpty()) throw new IllegalArgumentException("400 缺少参数 " + rp.value());
            try { args[i] = convert(raw, ps[i].getType()); }
            catch (NumberFormatException e) { throw new IllegalArgumentException("400 参数 " + rp.value() + "=" + raw + " 类型不对"); }
        }
        return args;
    }

    // 模拟 @RequestBody：把扁平 JSON 按 record 的字段名和类型反序列化（Spring 里是 Jackson 干的）
    static <T extends Record> T bindBody(String json, Class<T> type) throws Exception {
        Map<String, String> kv = new HashMap<>();
        Matcher mt = Pattern.compile("\"(\\w+)\"\\s*:\\s*(\"([^\"]*)\"|[^,}\\s]+)").matcher(json);
        while (mt.find()) kv.put(mt.group(1), mt.group(3) != null ? mt.group(3) : mt.group(2));
        RecordComponent[] rcs = type.getRecordComponents();
        Object[] args = new Object[rcs.length];
        Class<?>[] types = new Class<?>[rcs.length];
        for (int i = 0; i < rcs.length; i++) {
            types[i] = rcs[i].getType();
            String raw = kv.get(rcs[i].getName()); // 多余的字段（如 passwordHash）直接忽略
            args[i] = raw == null ? (types[i] == int.class ? 0 : types[i] == boolean.class ? false : null) : convert(raw, types[i]);
        }
        return type.getDeclaredConstructor(types).newInstance(args);
    }

    public static void main(String[] args) throws Exception {
        UserController c = new UserController();
        Method search = UserController.class.getMethod("search", String.class, int.class);
        for (String q : List.of("keyword=java&page=2", "keyword=java", "keyword=java&page=x", "page=3")) {
            try { System.out.println(q + " → " + search.invoke(c, bindQuery(search, q))); }
            catch (IllegalArgumentException e) { System.out.println(q + " → " + e.getMessage()); }
        }

        String body = "{\"name\": \"Bear\", \"age\": 28, \"vip\": true, \"passwordHash\": \"hack\"}";
        CreateUserDTO dto = bindBody(body, CreateUserDTO.class);
        System.out.println("DTO: " + dto);
        UserEntity entity = new UserEntity(1001, dto.name(), dto.age(), dto.vip(), "bcrypt$xxx"); // Service 层转换
        UserVO vo = new UserVO(entity.id(), entity.name(), entity.vip());
        System.out.println("VO: " + vo);
    }
}
