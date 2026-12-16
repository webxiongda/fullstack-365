public class Day171Retry {
    static int calls = 0;

    static String flaky() {
        calls++;
        if (calls < 3) throw new RuntimeException("timeout");
        return "ok";
    }

    public static void main(String[] args) {
        int maxAttempts = 4, budget = 100, used = 0;
        String result = "failed";
        for (int i = 1; i <= maxAttempts; i++) {
            used += 10;
            try {
                result = flaky();
                System.out.println("attempt " + i + " -> " + result);
                break;
            } catch (RuntimeException e) {
                System.out.println("attempt " + i + " -> " + e.getMessage() + ", used=" + used);
            }
            if (used >= budget) {
                System.out.println("budget exhausted");
                break;
            }
        }
        System.out.println("final=" + result + ", attempts=" + calls);
    }
}
