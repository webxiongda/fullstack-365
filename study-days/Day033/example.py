"""lifespan 管理启动和关闭、CORS 预检、OpenAPI 文档"""
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # yield 之前：启动时执行一次（建连接池、加载模型配置）
    print("[启动] 创建连接池")
    app.state.pool = {"size": 5, "in_use": 0}
    yield
    # yield 之后：关闭时执行一次（释放连接、等待任务收尾）
    print("[关闭] 释放连接池")


app = FastAPI(title="YokeAgent API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # 前端 Vite 开发地址，生产写真实域名
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/pool", tags=["system"], summary="连接池状态")
def pool_status(request: Request) -> dict:
    return request.app.state.pool


print("创建 TestClient 之前")
with TestClient(app) as client:  # with 才会触发 lifespan
    print("GET /pool", client.get("/pool").json())
    ok = client.options(
        "/pool",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"},
    )
    print("预检(允许的源)", ok.status_code, ok.headers.get("access-control-allow-origin"))
    bad = client.options(
        "/pool",
        headers={"Origin": "http://evil.com", "Access-Control-Request-Method": "GET"},
    )
    print("预检(陌生的源)", bad.status_code, bad.headers.get("access-control-allow-origin"))
    simple = client.get("/pool", headers={"Origin": "http://evil.com"})
    print("简单请求(陌生的源)", simple.status_code, simple.headers.get("access-control-allow-origin"))
    spec = app.openapi()
    op = spec["paths"]["/pool"]["get"]
    print("OpenAPI", spec["openapi"], spec["info"], op["tags"], op["summary"])
print("TestClient 已退出")
