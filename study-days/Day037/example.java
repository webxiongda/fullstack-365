import java.util.*;
import java.util.function.Supplier;

public class Layered {
    record UserEntity(Long id, String name, String phone, String pwdHash) {} // 数据库里的一行
    record UserVO(Long id, String name, String phone) {}                     // 返回给前端的视图对象

    // 统一返回体：前端只认 code / msg / data
    record Result<T>(int code, String msg, T data) {
        static <T> Result<T> ok(T d) { return new Result<>(0, "ok", d); }
        static <T> Result<T> fail(int c, String m) { return new Result<>(c, m, null); }
    }

    static class BizException extends RuntimeException {
        final int code;
        BizException(int code, String msg) { super(msg); this.code = code; }
    }

    // Mapper 层：只管和数据库打交道，没有业务判断
    interface UserMapper { UserEntity selectById(Long id); }

    static class FakeUserMapper implements UserMapper {
        private final Map<Long, UserEntity> table = Map.of(
                1L, new UserEntity(1L, "Bear", "13812345678", "$2a$10$abc"));
        public UserEntity selectById(Long id) {
            System.out.println("    [Mapper] SELECT * FROM user WHERE id = " + id);
            return table.get(id);
        }
    }

    // Service 层：业务规则都在这里，依赖的是 Mapper 接口
    static class UserService {
        private final UserMapper mapper;
        UserService(UserMapper mapper) { this.mapper = mapper; } // 构造器注入
        UserVO getUser(long id) {
            System.out.println("  [Service] 查询用户并脱敏");
            UserEntity e = mapper.selectById(id);
            if (e == null) throw new BizException(404, "用户不存在");
            String masked = e.phone().substring(0, 3) + "****" + e.phone().substring(7);
            return new UserVO(e.id(), e.name(), masked); // Entity → VO，密码哈希不出 Service
        }
    }

    // Controller 层：只做参数解析和调用，不写业务
    static class UserController {
        private final UserService service;
        UserController(UserService service) { this.service = service; }
        Result<UserVO> get(String idParam) {
            System.out.println("[Controller] GET /users/" + idParam);
            if (!idParam.matches("\\d+")) throw new BizException(400, "id 必须是数字");
            return Result.ok(service.getUser(Long.parseLong(idParam)));
        }
    }

    // 模拟 @RestControllerAdvice：异常统一翻译成 Result，Controller 不用写 try-catch
    static Result<?> advice(Supplier<Result<?>> call) {
        try {
            return call.get();
        } catch (BizException e) {
            return Result.fail(e.code, e.getMessage());
        } catch (RuntimeException e) {
            return Result.fail(500, "系统繁忙"); // 未知异常不把堆栈暴露给前端
        }
    }

    public static void main(String[] args) {
        // 手动组装依赖，Spring 容器替你做的就是这件事
        UserController c = new UserController(new UserService(new FakeUserMapper()));
        System.out.println(advice(() -> c.get("1")));
        System.out.println(advice(() -> c.get("2")));
        System.out.println(advice(() -> c.get("abc")));
    }
}
