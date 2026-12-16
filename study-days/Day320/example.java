import java.util.*;

// 行为面"故事库"覆盖检查：每道常见行为题至少有 1 个故事能接，每个故事 STAR 四段要齐
public class StoryMatrix {
    record Story(String name, String s, String t, String a, String r, Set<String> fits) {
        // 缺哪一段就列出来；R（结果）里没有数字也算不合格
        List<String> missing() {
            List<String> m = new ArrayList<>();
            if (s.isBlank()) m.add("S");
            if (t.isBlank()) m.add("T");
            if (a.isBlank()) m.add("A");
            if (r.isBlank() || !r.matches(".*\\d.*")) m.add("R(缺数字)");
            return m;
        }
    }

    public static void main(String[] args) {
        List<String> questions = List.of("最有挑战的项目", "和同事冲突", "失败经历", "主动推动改进", "为什么转全栈");
        List<Story> stories = List.of(
            new Story("首屏优化", "活动页首屏 4.2 秒，转化掉 15%", "两周内降到 2 秒以内",
                    "拆包 + SSR + 图片懒加载，并加性能监控", "首屏 1.6 秒，转化回升 9%",
                    Set.of("最有挑战的项目", "主动推动改进")),
            new Story("接口联调争执", "后端坚持返回全量字段", "我要保证移动端流量", "拉数据做对比，提议 BFF 裁剪",
                    "包体积少 40%，后来成为团队规范", Set.of("和同事冲突")),
            new Story("AI 后端重写", "前端改个字段要等后端排期", "自己补齐后端能力", "一年学 Java，重写知识库后端",
                    "需求交付周期从 5 天到 2 天", Set.of("为什么转全栈", "最有挑战的项目")),
            new Story("灰度事故", "新版本全量后白屏", "", "回滚并补灰度开关", "以后再也没出过",
                    Set.of("失败经历")));

        System.out.println("== 故事体检 ==");
        for (Story st : stories) {
            List<String> m = st.missing();
            System.out.println(st.name() + "：" + (m.isEmpty() ? "STAR 完整" : "缺 " + m));
        }

        System.out.println("== 题目覆盖 ==");
        for (String q : questions) {
            List<String> hit = stories.stream().filter(s -> s.fits().contains(q) && s.missing().isEmpty())
                    .map(Story::name).toList();
            System.out.println(q + " -> " + (hit.isEmpty() ? "⚠ 没有合格故事" : hit));
        }
    }
}
