import java.util.Arrays;

public class FlowDemo {
    static int add(int a, int b) { return a + b; }
    static double add(double a, double b) { return a + b; }
    static String add(String a, String b) { return a + b; }

    static String level(int score) {
        return switch (score / 10) {
            case 10, 9 -> "A";
            case 8 -> "B";
            case 7, 6 -> "C";
            default -> "D";
        };
    }

    static void change(int num, int[] arr) {
        num = 100;
        arr[0] = 100;
    }

    public static void main(String[] args) {
        System.out.println(add(1, 2));
        System.out.println(add(1.5, 2.5));
        System.out.println(add("1", "2"));

        int[] scores = {95, 82, 67, 40};
        for (int s : scores) {
            System.out.print(level(s) + " ");
        }
        System.out.println();

        int num = 1;
        int[] arr = {1, 2, 3};
        change(num, arr);
        System.out.println(num + " " + Arrays.toString(arr));

        Object obj = "I am a String";
        if (obj instanceof String str && str.length() > 5) {
            System.out.println(str.toUpperCase());
        }
    }
}
