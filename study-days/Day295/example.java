import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

public class Day295Array {
    static void moveZeroes(int[] a) {
        int write = 0;
        for (int x : a) if (x != 0) a[write++] = x;
        while (write < a.length) a[write++] = 0;
    }

    static int[] twoSum(int[] a, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < a.length; i++) {
            int need = target - a[i];
            if (seen.containsKey(need)) return new int[]{seen.get(need), i};
            seen.put(a[i], i);
        }
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] a = {0, 1, 0, 3, 12};
        moveZeroes(a);
        System.out.println("moveZeroes=" + Arrays.toString(a));
        System.out.println("twoSum=" + Arrays.toString(twoSum(new int[]{2, 7, 11, 15}, 9)));
        System.out.println("complexity: O(n) time, O(1)/O(n) space");
    }
}
