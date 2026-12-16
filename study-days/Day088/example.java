public class Day88Gray {
    static boolean on(String userId, int percent) {
        int bucket = Math.floorMod(userId.hashCode(), 100);
        return bucket < percent;
    }

    public static void main(String[] args) {
        for (String user : new String[]{"alice", "bob", "carol", "dave", "erin"}) {
            System.out.println(user + " -> " + (on(user, 20) ? "new" : "old"));
        }
        System.out.println("rollback: percent=0，全量回旧版");
        System.out.println("guard: errorRate>1% 或 RT99>800ms -> 自动回滚");
    }
}
