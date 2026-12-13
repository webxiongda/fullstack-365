# 自我介绍体检：按每秒约 4 个字估算时长，检查四段是否齐全、有没有数字、"我"和"我们"的比例
import re

INTRO_1MIN = {
    "身份": "面试官好，我叫[名字]，做了 7 年前端和全栈，主栈是 React、TypeScript 和 Node。",
    "转型": "这一年我系统补了 Python 后端和 Agent 工程化，目标是做 Agent 平台研发。",
    "项目": "我从零做了企业级多 Agent 执行平台 YokeAgent：断点续跑、工具幂等、按租户公平调度、"
            "Docker 沙箱和全链路 Trace，评测集接进 CI，成功率下降超过 5% 就拦住合并；"
            "在它上面又做了 AI 研发 Agent YokeDev，10 个需求里 8 个能在 3 轮内测试全绿。",
    "匹配": "贵司这个岗位要的工具调用、调度和可观测我都有项目和数据，前端经验也能直接做好执行过程可视化。",
}
INTRO_BAD = {
    "身份": "面试官好，我是一个前端，我们公司主要做中后台。",
    "项目": "我们做了很多 AI 的东西，有知识库、有 Agent、有工作流，用了 LangChain、LangGraph、MCP、RAG、向量数据库。",
}
SECTIONS = ["身份", "转型", "项目", "匹配"]


def check(intro: dict[str, str], target_secs: int) -> None:
    text = "".join(intro.values())
    chars = len(re.findall(r"[\u4e00-\u9fffA-Za-z0-9]", text))
    secs = round(chars / 4)
    we, i = text.count("我们"), text.count("我") - text.count("我们")
    nums = re.findall(r"\d+(?:\.\d+)?\s*(?:%|年|个|轮|次|秒)", text)
    print(f"  时长约 {secs} 秒（目标 {target_secs} 秒以内）", "✅" if secs <= target_secs else "❌ 太长")
    miss = [s for s in SECTIONS if s not in intro]
    print("  四段齐全 ✅" if not miss else f"  缺少段落 ❌ {miss}")
    print(f"  数字 {len(nums)} 个 {nums}", "✅" if len(nums) >= 3 else "❌ 结果没有数字")
    print(f"  我={i} 我们={we}", "✅" if we == 0 or i / (i + we) >= 0.7 else "❌ 听不出你做了什么")
    longest = max(intro, key=lambda k: len(intro[k]))
    print(f"  最长的一段是「{longest}」", "✅" if longest == "项目" else "❌ 重点应该在项目")


print("1 分钟版：")
check(INTRO_1MIN, 60)
print("反例：")
check(INTRO_BAD, 60)
