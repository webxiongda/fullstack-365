public class Basics {
    public static void main(String[] args) {
        System.out.println(5 / 2);
        System.out.println(5 / 2.0);
        int max = Integer.MAX_VALUE;
        System.out.println(max + 1);
        long big = 3_000_000_000L;
        System.out.println(big);
        System.out.println(0.1 + 0.2);
        char c = 'A';
        System.out.println(c + 1);
        System.out.println((char) (c + 1));
        var name = "Bear";
        var age = 28;
        System.out.println(name + " " + age);
    }
}
