import java.util.*;

public class Notify {
    interface Notifier {
        void send(String to, String msg);
        default void sendAll(List<String> users, String msg) {
            users.forEach(u -> send(u, msg));
        }
    }

    static class SmsNotifier implements Notifier {
        public void send(String to, String msg) { System.out.println("[短信] " + to + ": " + msg); }
    }

    static class EmailNotifier implements Notifier {
        public void send(String to, String msg) { System.out.println("[邮件] " + to + ": " + msg); }
    }

    record UserDTO(Long id, String name) {
        UserDTO {
            if (name == null || name.isBlank()) throw new IllegalArgumentException("name 不能为空");
        }
    }

    public static void main(String[] args) {
        Notifier n = new SmsNotifier();
        n.sendAll(List.of("bear", "panda"), "上线了");
        n = new EmailNotifier();
        n.send("boss", "日报");

        UserDTO u1 = new UserDTO(1L, "Bear");
        UserDTO u2 = new UserDTO(1L, "Bear");
        System.out.println(u1);
        System.out.println(u1.equals(u2) + " " + (u1 == u2));
        System.out.println(u1.name());
        Set<UserDTO> set = new HashSet<>(List.of(u1, u2));
        System.out.println(set.size());
        try {
            new UserDTO(2L, " ");
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}
