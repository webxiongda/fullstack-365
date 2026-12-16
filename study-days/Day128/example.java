public class Day128Retry {
    static int calls = 0;

    static String call() {
        calls++;
        if (calls < 3) throw new RuntimeException("503");
        return "ok";
    }

    public static void main(String[] args) {
        int base = 100, maxAttempts = 3;
        for (int i = 0; i < maxAttempts; i++) {
            try {
                System.out.println("attempt " + (i + 1) + " -> " + call());
                break;
            } catch (RuntimeException e) {
                int wait = base * (1 << i);
                System.out.println("attempt " + (i + 1) + " -> " + e.getMessage() + ", backoff=" + wait + "ms");
            }
        }
        System.out.println("total attempts=" + calls);
    }
}
