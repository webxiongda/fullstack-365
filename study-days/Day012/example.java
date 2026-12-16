import java.util.*;

public class ObjectDemo {
    // ① 什么都不重写：equals 比地址，toString 是"类名@哈希"
    static class RawUser {
        final long id; final String name;
        RawUser(long id, String name) { this.id = id; this.name = name; }
    }

    // ② 只重写 equals，忘了 hashCode：HashSet / HashMap 会出错
    static class HalfUser {
        final long id;
        HalfUser(long id) { this.id = id; }
        @Override public boolean equals(Object o) {
            return o instanceof HalfUser h && h.id == id;
        }
    }

    // ③ 正确写法：equals + hashCode + toString 一起重写，用同一组字段
    static class User {
        final long id; final String name;
        User(long id, String name) { this.id = id; this.name = name; }
        @Override public boolean equals(Object o) {
            if (this == o) return true;                       // 同一个对象，直接相等
            if (o == null || getClass() != o.getClass()) return false;
            User u = (User) o;
            return id == u.id && Objects.equals(name, u.name); // name 可能为 null，用 Objects.equals
        }
        @Override public int hashCode() { return Objects.hash(id, name); }
        @Override public String toString() { return "User{id=" + id + ", name=" + name + "}"; }
    }

    public static void main(String[] args) {
        RawUser r1 = new RawUser(1, "Bear"), r2 = new RawUser(1, "Bear");
        String s = r1.toString();
        System.out.println(s.substring(0, s.indexOf('@')) + "@...");  // 哈希值每次不同，只打印前缀
        System.out.println(r1.equals(r2));

        Set<HalfUser> half = new HashSet<>(List.of(new HalfUser(1)));
        System.out.println(new HalfUser(1).equals(new HalfUser(1)));
        System.out.println(half.contains(new HalfUser(1)));          // hashCode 不同，找错了桶

        User u1 = new User(1, "Bear"), u2 = new User(1, "Bear");
        System.out.println(u1.equals(u2) + " " + (u1.hashCode() == u2.hashCode()));
        Set<User> set = new HashSet<>(List.of(u1));
        set.add(u2);
        System.out.println(set.size() + " " + set);

        Map<User, String> roles = new HashMap<>();
        roles.put(u1, "admin");
        System.out.println(roles.get(new User(1, "Bear")));
        System.out.println(u1.equals(null) + " " + Objects.equals(null, null));
    }
}
