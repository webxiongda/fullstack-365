import java.util.*;

public class Day131Quota {
    static Map<String, Integer> tokens = new HashMap<>();
    static int capacity = 3;

    static boolean allow(String user) {
        int left = tokens.getOrDefault(user, capacity);
        if (left <= 0) return false;
        tokens.put(user, left - 1);
        return true;
    }

    public static void main(String[] args) {
        for (int i = 1; i <= 5; i++) System.out.println("req " + i + " -> " + (allow("u1") ? "allowed" : "429"));
        tokens.put("u2", capacity);
        System.out.println("u2 -> " + (allow("u2") ? "allowed" : "429"));
    }
}
