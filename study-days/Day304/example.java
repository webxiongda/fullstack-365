import java.util.Arrays;

public class Day304DP {
    static int climb(int n) {
        int a = 1, b = 1;
        for (int i = 2; i <= n; i++) {
            int next = a + b;
            a = b;
            b = next;
        }
        return b;
    }

    static int coin(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);
        dp[0] = 0;
        for (int i = 1; i <= amount; i++)
            for (int c : coins)
                if (c <= i) dp[i] = Math.min(dp[i], dp[i - c] + 1);
        return dp[amount] > amount ? -1 : dp[amount];
    }

    public static void main(String[] args) {
        System.out.println("climb 5 -> " + climb(5));
        System.out.println("coins [1,2,5] amount 11 -> " + coin(new int[]{1, 2, 5}, 11));
        System.out.println("coins [2] amount 3 -> " + coin(new int[]{2}, 3));
    }
}
