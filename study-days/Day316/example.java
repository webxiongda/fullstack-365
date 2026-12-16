import java.util.*;
import java.util.regex.*;

// 自我介绍体检器：估算口播时长、检查有没有忘记替换的占位符、有没有量化数字
public class IntroCheck {
    // 正常面试语速约每分钟 220 个汉字（紧张时会更快，所以宁可写短）
    static final int CHARS_PER_MIN = 220;

    record Report(int chars, int seconds, List<String> placeholders, int numbers) {}

    static Report check(String text) {
        // 汉字每个算 1 字；连续的英文字母 / 数字（React、7、800ms）整体算 1 个词，口播时长更接近真实
        int chars = 0;
        Matcher w = Pattern.compile("[A-Za-z0-9.%]+|\\p{IsHan}").matcher(text);
        while (w.find()) chars++;
        int seconds = chars * 60 / CHARS_PER_MIN;
        // 【xxx】是模板里的占位符，没替换就去面试等于自爆
        List<String> ph = new ArrayList<>();
        Matcher m = Pattern.compile("【[^】]+】").matcher(text);
        while (m.find()) ph.add(m.group());
        // 统计真实数字（百分比、毫秒、人数等），面试官只记得住数字
        int nums = 0;
        Matcher n = Pattern.compile("\\d+(\\.\\d+)?(%|ms|万|人|倍|秒)").matcher(text);
        while (n.find()) nums++;
        return new Report(chars, seconds, ph, nums);
    }

    static void print(String name, String text, int limitSec) {
        Report r = check(text);
        System.out.println("== " + name + " ==");
        System.out.println("有效字数（英文单词算 1 个） " + r.chars() + "，约 " + r.seconds() + " 秒（上限 " + limitSec + " 秒）");
        System.out.println("未替换占位符：" + (r.placeholders().isEmpty() ? "无" : r.placeholders()));
        System.out.println("量化数字个数：" + r.numbers());
        List<String> tips = new ArrayList<>();
        if (r.seconds() > limitSec) tips.add("超时，删掉技术栈罗列");
        if (!r.placeholders().isEmpty()) tips.add("把占位符换成真实数据");
        if (r.numbers() < 2) tips.add("至少放 2 个量化结果");
        System.out.println("结论：" + (tips.isEmpty() ? "可以上场" : String.join("；", tips)));
    }

    public static void main(String[] args) {
        String draft = "面试官您好，我是【姓名】，做了【N】年前端，主栈 React 和 TypeScript。"
                + "最近一年我用 Spring Boot 重写了 AI 知识库平台的后端，负责 RAG 检索和模型网关。"
                + "检索命中率从【X】%提升到【Y】%。";
        // 下面的数字只是示例，务必换成你项目里真实测出来的数据
        String filled = "面试官您好，我是张小明，做了 7 年前端，主栈 React 和 TypeScript。"
                + "最近一年我用 Spring Boot 重写了 AI 知识库平台的后端，负责 RAG 检索和模型网关。"
                + "检索命中率从 62% 提升到 85%，首字延迟降到 800ms。"
                + "我想找的是能同时做前端体验和 AI 后端的全栈岗位。";
        print("草稿", draft, 60);
        print("替换后（数字是示例）", filled, 60);
    }
}
