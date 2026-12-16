import java.util.HashMap;
import java.util.Map;

public class Day296Window {
    static int longest(String s) {
        Map<Character, Integer> last = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (last.containsKey(c)) left = Math.max(left, last.get(c) + 1);
            last.put(c, right);
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println("abcabcbb -> " + longest("abcabcbb"));
        System.out.println("pwwkew -> " + longest("pwwkew"));
        System.out.println("bbbbb -> " + longest("bbbbb"));
    }
}
