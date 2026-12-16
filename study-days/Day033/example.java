import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;

public class MiniValidator {
    // 模拟 jakarta.validation 的约束注解，贴在 record 字段上
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT)
    @interface NotBlank { String message() default "不能为空"; }
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT)
    @interface Size { int min() default 0; int max() default Integer.MAX_VALUE; String message(); }
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT)
    @interface Min { long value(); String message(); }
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT)
    @interface Email { String message() default "邮箱格式不正确"; }

    record RegisterDTO(
            @NotBlank(message = "用户名不能为空") @Size(min = 3, max = 16, message = "用户名长度 3～16") String username,
            @NotBlank @Size(min = 8, message = "密码至少 8 位") String password,
            @Min(value = 18, message = "年龄不能小于 18") int age,
            @Email String email) {}

    // 校验器：遍历每个字段的每个注解，把所有错误一次收集齐（不是遇到第一个就停）
    static List<String> validate(Record obj) throws Exception {
        List<String> errors = new ArrayList<>();
        for (RecordComponent rc : obj.getClass().getRecordComponents()) {
            Object v = rc.getAccessor().invoke(obj);
            String name = rc.getName();
            if (rc.getAnnotation(NotBlank.class) instanceof NotBlank nb && (v == null || v.toString().isBlank())) {
                errors.add(name + ": " + nb.message());
                continue; // 已经是空的，后面的长度、格式校验就不必再报
            }
            if (rc.getAnnotation(Size.class) instanceof Size s && v instanceof String str
                    && (str.length() < s.min() || str.length() > s.max())) errors.add(name + ": " + s.message());
            if (rc.getAnnotation(Min.class) instanceof Min m && ((Number) v).longValue() < m.value())
                errors.add(name + ": " + m.message());
            if (rc.getAnnotation(Email.class) instanceof Email e && v != null
                    && !v.toString().matches("^[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+$")) errors.add(name + ": " + e.message());
        }
        return errors;
    }

    // 模拟 Controller 方法参数上的 @Valid：校验不过直接返回 400，根本进不了业务代码
    static String register(RegisterDTO dto) throws Exception {
        List<String> errors = validate(dto);
        if (!errors.isEmpty()) return "{\"code\":40000,\"msg\":\"参数校验失败\",\"errors\":" + errors + "}";
        return "{\"code\":0,\"msg\":\"注册成功 " + dto.username() + "\"}";
    }

    public static void main(String[] args) throws Exception {
        System.out.println(register(new RegisterDTO("bear", "12345678", 28, "bear@qq.com")));
        System.out.println(register(new RegisterDTO("  ", "123", 16, "bear#qq.com")));
        System.out.println(register(new RegisterDTO("bearbearbearbearbear", null, 20, null)));
    }
}
