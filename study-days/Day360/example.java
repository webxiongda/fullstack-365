import java.util.*;

// 年度技能雷达：把网站里的三类数据（周测正确率、模拟面试得分、项目有没有落地）合成一个分数
public class SkillRadar {
    // quiz：周测正确率；iv：该方向模拟面试均分；proj：项目里是否真做过（做过算 100）
    record Skill(String name, int quiz, int iv, boolean proj) {
        // 面试最看能不能讲出来，权重最高：周测 30%、面试 50%、项目 20%
        int score() { return (quiz * 3 + iv * 5 + (proj ? 100 : 0) * 2) / 10; }

        String level() {
            int s = score();
            if (s >= 85) return "精通（能讲给别人听）";
            if (s >= 70) return "熟练（能独立干活）";
            return "待补（列入明年计划）";
        }
    }

    public static void main(String[] args) {
        List<Skill> skills = List.of(
            new Skill("Java 基础", 92, 85, true),
            new Skill("Spring", 85, 78, true),
            new Skill("MySQL", 80, 72, true),
            new Skill("Redis", 88, 80, true),
            new Skill("并发", 70, 62, false),
            new Skill("JVM", 75, 58, false),
            new Skill("AI 应用", 90, 88, true),
            new Skill("系统设计", 72, 65, true),
            new Skill("前端", 95, 92, true));

        for (Skill s : skills) {
            String bar = "#".repeat(s.score() / 5); // 每个 # 代表 5 分，相当于雷达图的一根轴
            System.out.printf("%s：%d 分 %s %s%n", s.name(), s.score(), bar, s.level());
        }

        double avg = skills.stream().mapToInt(Skill::score).average().orElse(0);
        System.out.printf("平均分：%.1f%n", avg);

        // 最弱的 3 项就是明年的重点，按分数从低到高排
        List<Skill> weak = skills.stream().sorted(Comparator.comparingInt(Skill::score)).limit(3).toList();
        System.out.println("明年重点：" + String.join("、", weak.stream().map(Skill::name).toList()));

        // 面试分比周测低 10 分以上：知识点会做题但讲不出来，要多练表达
        skills.stream().filter(s -> s.quiz() - s.iv() >= 10)
            .forEach(s -> System.out.println("会做不会讲：" + s.name() + "（周测 " + s.quiz() + "，面试 " + s.iv() + "）"));
    }
}
