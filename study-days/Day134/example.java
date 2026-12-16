public class Day134Embedding {
    static double dot(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }

    static double norm(double[] a) { return Math.sqrt(dot(a, a)); }

    static double cos(double[] a, double[] b) { return dot(a, b) / (norm(a) * norm(b)); }

    static double l2(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) { double d = a[i] - b[i]; s += d * d; }
        return Math.sqrt(s);
    }

    static double[] normalize(double[] a) {
        double n = norm(a);
        double[] r = new double[a.length];
        for (int i = 0; i < a.length; i++) r[i] = a[i] / n;
        return r;
    }

    public static void main(String[] args) {
        // 4 维手写向量：宠物、金钱、情绪、时间
        double[] cat = {0.9, 0.1, 0.2, 0.0};
        double[] dog = {0.8, 0.1, 0.2, 0.1};
        double[] refund = {0.0, 0.9, 0.3, 0.4};
        double[] bigDog = {8.0, 1.0, 2.0, 1.0};
        System.out.printf("cos(猫,狗)=%.3f dot=%.3f l2=%.3f%n", cos(cat, dog), dot(cat, dog), l2(cat, dog));
        System.out.printf("cos(猫,退款)=%.3f%n", cos(cat, refund));
        System.out.printf("cos(猫,狗x10)=%.3f%n", cos(cat, bigDog));
        double[] nc = normalize(cat), nd = normalize(dog);
        System.out.printf("归一化后 dot=%.3f l2=%.3f%n", dot(nc, nd), l2(nc, nd));
        System.out.printf("dot 与 cos 差=%.3f%n", Math.abs(dot(nc, nd) - cos(cat, dog)));
    }
}
