public class Day306Plan {
    static int nextReview(String result) {
        return switch (result) {
            case "self" -> 7;
            case "hint" -> 3;
            case "answer" -> 1;
            default -> throw new IllegalArgumentException("unknown result");
        };
    }

    public static void main(String[] args) {
        for (String result : new String[]{"self", "hint", "answer", "self"})
            System.out.println(result + " -> next review in " + nextReview(result) + " day(s)");
        System.out.println("mock: 45 min, 2 medium problems, 20 min each + 5 min review");
    }
}
