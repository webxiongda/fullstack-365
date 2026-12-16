# AI 应用的错误分类 + 降级阶梯：主模型 → 备用模型 → 缓存 → 只给检索结果 → 友好报错
import asyncio
from dataclasses import dataclass


class LLMError(Exception):
    def __init__(self, kind: str, status: int = 0, retry_after: int = 0) -> None:
        super().__init__(kind)
        self.kind, self.status, self.retry_after = kind, status, retry_after


@dataclass
class UserError:  # 返回给前端的统一错误结构：code 给程序判断，message 给人看，action 决定按钮
    code: str
    message: str
    action: str
    retryable: bool


def classify(e: LLMError) -> UserError:
    table = {
        "timeout": UserError("LLM_TIMEOUT", "回答生成超时了", "retry", True),
        "rate_limit": UserError("RATE_LIMITED", f"请求太多，请 {e.retry_after} 秒后再试", "countdown", True),
        "context_too_long": UserError("CONTEXT_TOO_LONG", "对话太长了，已为你开启新会话并带上摘要", "new_chat", False),
        "content_filter": UserError("CONTENT_BLOCKED", "这个问题暂时无法回答", "none", False),
        "auth": UserError("SERVICE_UNAVAILABLE", "服务暂时不可用，我们已收到告警", "none", False),  # 不把"Key 失效"暴露给用户
    }
    return table.get(e.kind, UserError("UNKNOWN", "出了点问题，请稍后再试", "retry", True))


def provider(name: str, script: dict[str, str]):
    async def call(question: str) -> str:
        await asyncio.sleep(0)
        outcome = script.get(name, "ok")
        if outcome != "ok":
            raise LLMError(outcome, retry_after=8 if outcome == "rate_limit" else 0)
        return f"[{name}] 发票 30 天内提交"
    return call


CACHE = {"发票多久内报销？": "[缓存] 发票 30 天内提交"}
DOCS = ["《报销制度》第 3 条：发票应在开具后 30 天内提交"]


async def answer(question: str, script: dict[str, str]) -> dict:
    trail: list[str] = []  # 记录走过的降级路径，写进日志和 Trace
    for name in ("gpt-main", "qwen-backup"):
        try:
            return {"text": await provider(name, script)(question), "degraded": bool(trail), "trail": trail}
        except LLMError as e:
            err = classify(e)
            trail.append(f"{name}:{e.kind}")
            if not err.retryable:  # 内容拦截、上下文超长换模型也没用，直接告诉用户
                return {"error": err.__dict__, "trail": trail}
    if question in CACHE:
        return {"text": CACHE[question], "degraded": True, "trail": trail + ["cache:hit"]}
    if DOCS:
        return {"text": "模型繁忙，先给你相关原文：" + DOCS[0], "degraded": True, "trail": trail + ["retrieval_only"]}
    return {"error": classify(LLMError("timeout")).__dict__, "trail": trail}


SCENARIOS = {
    "一切正常": ("发票多久内报销？", {}),
    "主模型超时": ("发票多久内报销？", {"gpt-main": "timeout"}),
    "两家都限流，命中缓存": ("发票多久内报销？", {"gpt-main": "rate_limit", "qwen-backup": "rate_limit"}),
    "两家都挂，没有缓存": ("丢了发票怎么办？", {"gpt-main": "timeout", "qwen-backup": "timeout"}),
    "内容被拦截": ("发票多久内报销？", {"gpt-main": "content_filter"}),
}


async def main() -> None:
    for label, (q, script) in SCENARIOS.items():
        r = await answer(q, script)
        shown = r.get("text") or f"{r['error']['code']} / {r['error']['message']} / 按钮={r['error']['action']}"
        print(f"{label}：{shown}\n  降级={r.get('degraded', False)} 路径={r['trail']}")
    print("限流提示:", classify(LLMError("rate_limit", 429, retry_after=8)).message)
    print("Key 失效时用户看到:", classify(LLMError("auth", 401)).message)


asyncio.run(main())
