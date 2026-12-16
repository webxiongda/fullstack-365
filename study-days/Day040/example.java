import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;

public class ApiDoc {
    // 自己定义几个注解，模拟 Swagger 的 @Tag / @Operation / @Parameter / @Schema
    @Retention(RetentionPolicy.RUNTIME) @interface Tag { String value(); }
    @Retention(RetentionPolicy.RUNTIME) @interface Op { String method(); String path(); String summary(); }
    @Retention(RetentionPolicy.RUNTIME) @interface Param { String value(); boolean required() default true; }
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT) @interface Schema { String value(); }

    record UserCreateReq(@Schema("用户名，2～20 个字") String name, @Schema("年龄") int age) {}
    record UserVO(@Schema("用户 ID") Long id, @Schema("用户名") String name) {}

    @Tag("用户管理")
    static class UserController {
        @Op(method = "GET", path = "/users/{id}", summary = "查询用户详情")
        public UserVO get(@Param("用户 ID") Long id) { return null; }

        @Op(method = "POST", path = "/users", summary = "创建用户")
        public UserVO create(UserCreateReq body) { return null; }

        @Op(method = "GET", path = "/users", summary = "分页查询用户")
        public List<UserVO> page(@Param("页码") int page, @Param(value = "关键词", required = false) String kw) { return null; }
    }

    // 扫描 Controller，靠反射读注解生成文档。springdoc 启动时做的就是这件事
    static void generate(Class<?> c) {
        System.out.println("## " + c.getAnnotation(Tag.class).value());
        Method[] ms = c.getDeclaredMethods();
        Arrays.sort(ms, Comparator.comparing(Method::getName)); // 反射返回的顺序不固定，先排序
        for (Method m : ms) {
            Op op = m.getAnnotation(Op.class);
            if (op == null) continue;
            System.out.println(op.method() + " " + op.path() + "  " + op.summary());
            for (Parameter p : m.getParameters()) {
                Param pa = p.getAnnotation(Param.class);
                if (pa != null) {
                    System.out.println("  query/path  " + p.getType().getSimpleName() + "  " + pa.value() + (pa.required() ? "（必填）" : "（选填）"));
                } else if (p.getType().isRecord()) {
                    System.out.println("  body " + p.getType().getSimpleName());
                    printSchema(p.getType());
                }
            }
            // 泛型返回值 java.util.List<ApiDoc$UserVO> → List<UserVO>
            System.out.println("  返回 " + m.getGenericReturnType().getTypeName().replaceAll("[\\w.]*[.$]", ""));
        }
    }

    // record 的字段顺序是固定的，直接按声明顺序输出字段说明
    static void printSchema(Class<?> rec) {
        for (RecordComponent rc : rec.getRecordComponents()) {
            Schema s = rc.getAnnotation(Schema.class);
            System.out.println("    " + rc.getName() + ": " + rc.getType().getSimpleName() + "  " + (s == null ? "-" : s.value()));
        }
    }

    public static void main(String[] args) {
        String profile = args.length > 0 ? args[0] : "dev";
        if (profile.equals("prod")) {
            System.out.println("prod 环境：接口文档已关闭");
            return;
        }
        generate(UserController.class);
        System.out.println("UserVO 结构：");
        printSchema(UserVO.class);
    }
}
