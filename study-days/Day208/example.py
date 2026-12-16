"""Semaphore 限制并发 + httpx 异步请求。用 MockTransport 模拟上游，不依赖网络。"""
import asyncio

import httpx

running = 0  # 当前有多少请求正在"上游"处理
peak = 0  # 观察到的最大并发数


async def fake_upstream(request: httpx.Request) -> httpx.Response:
    """模拟模型 API：每个请求耗时 50ms；/slow 很慢；/boom 返回 500。"""
    global running, peak
    running += 1
    peak = max(peak, running)
    try:
        path = request.url.path
        await asyncio.sleep(1.0 if path == "/slow" else 0.05)
        if path == "/boom":
            return httpx.Response(500, json={"error": "upstream down"})
        return httpx.Response(200, json={"id": path.strip("/"), "q": request.url.params.get("q")})
    finally:
        running -= 1


async def fetch(client: httpx.AsyncClient, sem: asyncio.Semaphore, path: str) -> str:
    async with sem:  # 拿到"许可证"才发请求，最多 3 个同时在路上
        try:
            r = await client.get(path, params={"q": "hi"})
            r.raise_for_status()  # 4xx / 5xx 变成异常，对照 fetch 要自己判断 res.ok
            return f"{path} -> {r.json()}"
        except httpx.TimeoutException:
            return f"{path} -> 超时"
        except httpx.HTTPStatusError as e:
            return f"{path} -> HTTP {e.response.status_code}"


async def main() -> None:
    sem = asyncio.Semaphore(3)
    transport = httpx.MockTransport(fake_upstream)
    # 一个 AsyncClient 复用连接池，别在循环里每次新建（对照复用同一个 axios 实例）
    async with httpx.AsyncClient(
        transport=transport, base_url="https://llm.local", timeout=httpx.Timeout(0.5)
    ) as client:
        paths = [f"/r{i}" for i in range(8)] + ["/boom"]
        results = await asyncio.gather(*(fetch(client, sem, p) for p in paths))
        for line in results:
            print(line)
        print("最大并发:", peak)

        # MockTransport 不会真的触发网络超时，这里用 asyncio.timeout 演示"慢请求被掐掉"
        try:
            async with asyncio.timeout(0.2):
                await client.get("/slow")
        except TimeoutError:
            print("/slow -> 0.2 秒超时，已取消")
        print("取消后正在处理的请求数:", running)


asyncio.run(main())
