import java.util.*;

public class Day120Schema {
    record Order(String id, String currency, int amountFen) {}

    static List<String> validate(Map<String, String> raw) {
        List<String> errs = new ArrayList<>();
        if (!raw.getOrDefault("id", "").matches("[A-Z]\\d{4}")) errs.add("id must match [A-Z]\\d{4}");
        if (!Set.of("CNY", "USD").contains(raw.get("currency"))) errs.add("currency must be CNY or USD");
        try {
            int amount = Integer.parseInt(raw.getOrDefault("amountFen", "-1"));
            if (amount <= 0) errs.add("amountFen must be > 0");
        } catch (NumberFormatException e) {
            errs.add("amountFen must be integer");
        }
        return errs;
    }

    public static void main(String[] args) {
        var good = Map.of("id", "A1024", "currency", "CNY", "amountFen", "12900");
        var bad = Map.of("id", "x1", "currency", "EUR", "amountFen", "12.5");
        System.out.println("good -> " + validate(good));
        System.out.println("bad -> " + validate(bad));
        System.out.println("retry: 把 schema 错误回传模型，最多重试 2 次");
    }
}
