import java.util.*;

public class Day130Cache {
    static Map<String, String> cache = new HashMap<>();
    static int hits = 0, misses = 0;

    static String normalize(String q) {
        return q.toLowerCase().replaceAll("[\\s\\p{Punct}，。？！]", "");
    }

    static String answer(String q) {
        String key = normalize(q);
        if (cache.containsKey(key)) {
            hits++;
            return "hit:" + cache.get(key);
        }
        misses++;
        cache.put(key, "answer-" + key.length());
        return "miss:" + cache.get(key);
    }

    public static void main(String[] args) {
        for (String q : new String[]{"怎么退款？", " 怎么退款 ", "HOW TO REFUND"})
            System.out.println(q + " -> " + answer(q));
        System.out.println("hits=" + hits + ", misses=" + misses);
    }
}
