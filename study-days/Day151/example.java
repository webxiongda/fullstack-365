public class Day151Diagnose {
    record Trace(boolean inDoc, boolean inChunks, boolean inRecall50, boolean inRerank5, boolean inPrompt, boolean answerOk) {}

    static String diagnose(Trace t) {
        if (!t.inDoc()) return "① 知识缺失";
        if (!t.inChunks()) return "② 解析 / 切片丢失";
        if (!t.inRecall50()) return "③ 召回失败";
        if (!t.inRerank5()) return "④ 排序失败";
        if (!t.inPrompt()) return "⑤ 上下文被裁";
        if (!t.answerOk()) return "⑥ 生成出错";
        return "OK";
    }

    public static void main(String[] args) {
        Trace[] qs = {
            new Trace(true, true, true, true, true, true),
            new Trace(true, false, false, false, false, false),
            new Trace(false, false, false, false, false, false),
            new Trace(true, true, false, false, false, false),
            new Trace(true, true, true, false, false, false),
            new Trace(true, true, true, true, false, false),
            new Trace(true, true, true, true, true, false)
        };
        for (int i = 0; i < qs.length; i++) System.out.println("q" + (i + 1) + " -> " + diagnose(qs[i]));
    }
}
