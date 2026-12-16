import java.util.*;

// Hot 100 最常挂的两类：动态规划（背包 / 子序列）和回溯（排列 / 组合）
public class DpBacktrack {
    // 416 分割等和子集：0-1 背包，每个数只能用一次，所以容量要倒序遍历
    static boolean canPartition(int[] nums) {
        int sum = Arrays.stream(nums).sum();
        if (sum % 2 == 1) return false;
        boolean[] dp = new boolean[sum / 2 + 1];
        dp[0] = true;
        for (int x : nums)
            for (int j = sum / 2; j >= x; j--) dp[j] = dp[j] || dp[j - x];
        return dp[sum / 2];
    }

    // 322 零钱兑换：完全背包，硬币可重复用，容量正序遍历
    static int coinChange(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);   // 用一个不可能的大数表示"凑不出"
        dp[0] = 0;
        for (int c : coins)
            for (int j = c; j <= amount; j++) dp[j] = Math.min(dp[j], dp[j - c] + 1);
        return dp[amount] > amount ? -1 : dp[amount];
    }

    // 300 最长递增子序列：dp[i] = 以 nums[i] 结尾的最长长度
    static int lis(int[] nums) {
        int[] dp = new int[nums.length];
        int best = 0;
        for (int i = 0; i < nums.length; i++) {
            dp[i] = 1;
            for (int j = 0; j < i; j++) if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
            best = Math.max(best, dp[i]);
        }
        return best;
    }

    // 46 全排列：used 数组标记用过的数，做选择 → 递归 → 撤销选择
    static void permute(int[] nums, boolean[] used, Deque<Integer> path, List<List<Integer>> res) {
        if (path.size() == nums.length) { res.add(new ArrayList<>(path)); return; }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            used[i] = true; path.addLast(nums[i]);
            permute(nums, used, path, res);
            used[i] = false; path.removeLast();
        }
    }

    // 39 组合总和：start 防止 [2,3] 和 [3,2] 重复；可重复选，所以递归传 i 而不是 i + 1
    static void combine(int[] cand, int start, int remain, Deque<Integer> path, List<List<Integer>> res) {
        if (remain == 0) { res.add(new ArrayList<>(path)); return; }
        for (int i = start; i < cand.length; i++) {
            if (cand[i] > remain) break;   // 剪枝：先排序，后面的只会更大
            path.addLast(cand[i]);
            combine(cand, i, remain - cand[i], path, res);
            path.removeLast();
        }
    }

    public static void main(String[] args) {
        System.out.println("416 " + canPartition(new int[]{1, 5, 11, 5}) + " " + canPartition(new int[]{1, 2, 3, 5}));
        System.out.println("322 " + coinChange(new int[]{1, 2, 5}, 11) + " " + coinChange(new int[]{2}, 3));
        System.out.println("300 " + lis(new int[]{10, 9, 2, 5, 3, 7, 101, 18}));
        List<List<Integer>> perms = new ArrayList<>();
        permute(new int[]{1, 2, 3}, new boolean[3], new ArrayDeque<>(), perms);
        System.out.println("46  " + perms);
        int[] cand = {2, 3, 6, 7};
        Arrays.sort(cand);
        List<List<Integer>> combos = new ArrayList<>();
        combine(cand, 0, 7, new ArrayDeque<>(), combos);
        System.out.println("39  " + combos);
    }
}
