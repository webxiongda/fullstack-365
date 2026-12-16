import java.util.List;

public class Day89Review {
    record Skill(String name, int score, int target) {}

    public static void main(String[] args) {
        List<Skill> skills = List.of(
            new Skill("Java 语法", 75, 80),
            new Skill("Spring Boot", 70, 80),
            new Skill("MySQL", 65, 80),
            new Skill("Redis", 60, 80),
            new Skill("并发", 55, 75),
            new Skill("线上排障", 50, 75));
        int gap = 0;
        for (Skill s : skills) {
            gap += Math.max(0, s.target() - s.score());
            System.out.printf("%-10s %3d / %3d%n", s.name(), s.score(), s.target());
        }
        System.out.println("总差距: " + gap);
        System.out.println("下季度优先补: 并发、线上排障、MySQL");
    }
}
