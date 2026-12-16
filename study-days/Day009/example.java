import java.util.List;

public class Shapes {
    static abstract class Shape {
        String name = "shape";
        abstract double area();
        String describe() { return name + " 面积 " + String.format("%.2f", area()); }
    }

    static class Circle extends Shape {
        String name = "circle";
        private final double r;
        Circle(double r) { this.r = r; }
        @Override double area() { return Math.PI * r * r; }
    }

    static class Rect extends Shape {
        private final double w, h;
        Rect(double w, double h) { this.w = w; this.h = h; }
        @Override double area() { return w * h; }
        @Override String describe() { return "矩形 → " + super.describe(); }
    }

    public static void main(String[] args) {
        List<Shape> shapes = List.of(new Circle(1), new Rect(2, 3));
        for (Shape s : shapes) {
            System.out.println(s.describe());
        }
        Shape s = new Circle(2);
        Circle c = (Circle) s;
        System.out.println(s.name + " " + c.name);
        System.out.println(s instanceof Circle);
        System.out.println(s instanceof Rect);
    }
}
