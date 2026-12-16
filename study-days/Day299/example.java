import java.util.ArrayList;
import java.util.List;

public class Day299Backtrack {
    static void permute(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> out) {
        if (path.size() == nums.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            used[i] = true;
            path.add(nums[i]);
            permute(nums, used, path, out);
            path.remove(path.size() - 1);
            used[i] = false;
        }
    }

    static void subsets(int[] nums, int index, List<Integer> path, List<List<Integer>> out) {
        if (index == nums.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        subsets(nums, index + 1, path, out);
        path.add(nums[index]);
        subsets(nums, index + 1, path, out);
        path.remove(path.size() - 1);
    }

    public static void main(String[] args) {
        var permutations = new ArrayList<List<Integer>>();
        permute(new int[]{1, 2, 3}, new boolean[3], new ArrayList<>(), permutations);
        var subsets = new ArrayList<List<Integer>>();
        subsets(new int[]{1, 2, 3}, 0, new ArrayList<>(), subsets);
        System.out.println("perm=" + permutations);
        System.out.println("subsets=" + subsets);
    }
}
