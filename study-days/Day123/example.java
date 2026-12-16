public class Day123Retry {
    record Args(String orderId, int amountFen) {}

    static Args fakeLlm(int attempt) {
        if (attempt == 1) throw new IllegalArgumentException("amountFen must be > 0");
        return new Args("A1024", 12900);
    }

    public static void main(String[] args) {
        for (int attempt = 1; attempt <= 3; attempt++) {
            try {
                Args parsed = fakeLlm(attempt);
                System.out.println("attempt " + attempt + " -> OK " + parsed);
                break;
            } catch (IllegalArgumentException e) {
                System.out.println("attempt " + attempt + " -> INVALID: " + e.getMessage());
            }
        }
    }
}
