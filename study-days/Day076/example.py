# M11 最小闭环：OpenAI 兼容入口 → 重试（指数退避 + 抖动）→ 主模型挂了切备用 → 记用量和费用 → 每日配额 429
import random, warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
import httpx
from fastapi import FastAPI, Header
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel

SCRIPT = {"primary": [], "backup": []}  # 假上游的剧本：每次调用弹出一个动作
PRICE = {"primary": (10, 40), "backup": (1, 4)}  # 示例价：元 / 百万 token
DAILY_LIMIT, USED, LEDGER, SLEPT = 3500, {}, [], []

def fake_upstream(request: httpx.Request) -> httpx.Response:
    name = request.url.host.split(".")[0]
    act = SCRIPT[name].pop(0) if SCRIPT[name] else "ok"
    if act == "timeout":
        raise httpx.ReadTimeout("上游超时", request=request)
    if isinstance(act, int):
        return httpx.Response(act, json={"error": {"message": f"{name} {act}"}})
    return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": f"{name} 回答"}}],
                                     "usage": {"prompt_tokens": 800, "completion_tokens": 200}})

client = httpx.Client(transport=httpx.MockTransport(fake_upstream), trust_env=False, timeout=10)
rng = random.Random(11)  # 固定种子让演示可复现；线上不固定

class ChatReq(BaseModel):
    model: str = "auto"
    messages: list[dict]
    max_tokens: int = 1000


def call(name: str, body: dict, attempts: int = 2) -> httpx.Response | None:
    for i in range(attempts):
        try:
            r = client.post(f"http://{name}.llm.local/v1/chat/completions", json=body)
            if r.status_code < 500 and r.status_code != 429:
                return r  # 成功或 4xx（参数错）都不重试
        except httpx.TimeoutException:
            pass
        if i < attempts - 1:
            SLEPT.append(round(rng.uniform(0, 0.5 * 2 ** i), 2))  # 真实代码这里 await asyncio.sleep
    return None  # 本模型重试用完，交给下一个


app = FastAPI()
@app.post("/v1/chat/completions")
def chat(req: ChatReq, x_user: str = Header()):
    need = sum(len(m["content"]) for m in req.messages) + req.max_tokens  # 粗估，项目里用 tokenizer
    if USED.get(x_user, 0) + need > DAILY_LIMIT:
        return JSONResponse({"error": {"type": "quota_exceeded", "message": "今日 token 配额已用完"}}, 429)
    for name in ["primary", "backup"]:
        r = call(name, req.model_dump())
        if r is None:
            continue
        if r.status_code != 200:
            return JSONResponse(r.json(), r.status_code)  # 4xx 是请求本身的问题，换模型也没用
        u = r.json()["usage"]
        pin, pout = PRICE[name]
        LEDGER.append((x_user, name, u["prompt_tokens"], u["completion_tokens"],
                       (pin * u["prompt_tokens"] + pout * u["completion_tokens"]) / 1e6))
        USED[x_user] = USED.get(x_user, 0) + u["prompt_tokens"] + u["completion_tokens"]
        return {**r.json(), "model": name}
    return JSONResponse({"error": {"type": "upstream_unavailable", "message": "所有模型暂不可用"}}, 503)


tc = TestClient(app)
ask = lambda mt=1000: tc.post("/v1/chat/completions", headers={"X-User": "u1"},
                              json={"messages": [{"role": "user", "content": "你好"}], "max_tokens": mt})
SCRIPT["primary"] = ["timeout", 503]
r = ask(); print("主模型超时+503:", r.status_code, r.json()["model"], "| 退避等待:", SLEPT)
r = ask(); print("主模型恢复:", r.status_code, r.json()["model"])
SCRIPT["primary"] = [400]
r = ask(); print("参数错误不切换:", r.status_code, r.json()["error"]["message"])
SCRIPT["primary"], SCRIPT["backup"] = [502, 502], ["timeout", "timeout"]
r = ask(); print("全部挂掉:", r.status_code, r.json()["error"]["type"])
r = ask(2000); print("max_tokens=2000 超配额:", r.status_code, r.json()["error"]["type"], "| u1 已用:", USED["u1"])
for row in LEDGER:
    print("用量记录:", row[:4], f"¥{row[4]:.4f}")
