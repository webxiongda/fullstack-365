public class Day124Cost {
    record Usage(String model, int inTok, int outTok, double inPrice, double outPrice) {}

    static double cost(Usage u) {
        return (u.inTok() * u.inPrice() + u.outTok() * u.outPrice()) / 1000.0;
    }

    public static void main(String[] args) {
        var cheap = new Usage("cheap", 800, 400, 0.5, 1.5);
        var flagship = new Usage("flagship", 800, 400, 4.0, 12.0);
        System.out.printf("cheap cost: %.4f%n", cost(cheap));
        System.out.printf("flagship cost: %.4f%n", cost(flagship));
        System.out.printf("saving: %.0f%%%n", (1 - cost(cheap) / cost(flagship)) * 100);
    }
}
