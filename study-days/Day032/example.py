"""统一异常处理 {code, message} 与中间件的洋葱模型"""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from starlette.exceptions import HTTPException as StarletteHTTPException


class AppError(Exception):
    """业务异常：service 层抛出，router 不用写 try/except"""

    def __init__(self, code: str, message: str, status: int = 400) -> None:
        self.code, self.message, self.status = code, message, status


app = FastAPI()


def fail(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"code": code, "message": message})


@app.exception_handler(AppError)
async def on_app_error(request: Request, exc: AppError) -> JSONResponse:
    return fail(exc.status, exc.code, exc.message)


@app.exception_handler(StarletteHTTPException)  # 404 / 405 也走这里
async def on_http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    return fail(exc.status_code, f"HTTP_{exc.status_code}", str(exc.detail))


@app.exception_handler(RequestValidationError)
async def on_validation(request: Request, exc: RequestValidationError) -> JSONResponse:
    msgs = [".".join(map(str, e["loc"])) + ": " + e["type"] for e in exc.errors()]
    return fail(422, "VALIDATION_ERROR", "; ".join(msgs))


@app.exception_handler(Exception)  # 兜底：不把堆栈暴露给前端
async def on_unknown(request: Request, exc: Exception) -> JSONResponse:
    return fail(500, "INTERNAL_ERROR", "服务器内部错误")


@app.middleware("http")
async def inner(request: Request, call_next):
    print("    → 进入 inner")
    response = await call_next(request)
    print("    ← 离开 inner")
    return response


@app.middleware("http")  # 后注册的在外层，相当于 Koa 洋葱的最外圈
async def request_id(request: Request, call_next):
    print("  → 进入 request_id", request.url.path)
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.headers.get("X-Request-ID", "req-001")
    print("  ← 离开 request_id", response.status_code)
    return response


@app.get("/agents/{agent_id}")
def get_agent(agent_id: int) -> dict:
    if agent_id == 404:
        raise AppError("AGENT_NOT_FOUND", "agent 不存在", 404)
    if agent_id == 500:
        raise RuntimeError("数据库连接断了")
    return {"id": agent_id}


client = TestClient(app, raise_server_exceptions=False)
for path in ["/agents/1", "/agents/404", "/agents/abc", "/nope", "/agents/500"]:
    print("GET", path)
    r = client.get(path)
    print(" ", r.status_code, r.json(), r.headers.get("x-request-id"))
