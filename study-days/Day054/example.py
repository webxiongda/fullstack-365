# CI 部署最后一步：冒烟检查。新版本起来后轮询 /health，连续失败就判定部署失败、触发回滚
import json
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Health(BaseHTTPRequestHandler):
    calls = 0
    warmup = 2  # 前 2 次返回 503：模拟容器刚启动，数据库连接池还没就绪

    def do_GET(self) -> None:
        Health.calls += 1
        ok = Health.calls > Health.warmup
        body = {"status": "ok" if ok else "starting", "db": ok, "redis": ok, "version": "v1.4.2"}
        data = json.dumps(body).encode()
        self.send_response(200 if ok else 503)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args) -> None:  # 关掉默认访问日志，保持输出干净
        pass


NO_PROXY = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # 本机检查不走代理


def wait_healthy(url: str, expect_version: str, attempts: int = 5, base: float = 0.05) -> bool:
    for i in range(1, attempts + 1):
        try:
            with NO_PROXY.open(url, timeout=2) as resp:
                body = json.loads(resp.read())
            if body["version"] != expect_version:  # 防止旧容器还在响应，误判成功
                print(f"第 {i} 次: 版本不对 {body['version']}")
            else:
                print(f"第 {i} 次: 200 {body}")
                return True
        except urllib.error.HTTPError as e:
            print(f"第 {i} 次: {e.code} {json.loads(e.read())['status']}")
        except urllib.error.URLError as e:
            print(f"第 {i} 次: 连不上 {e.reason}")
        time.sleep(base * 2 ** (i - 1))  # 指数退避，避免把刚起来的服务打爆
    return False


server = ThreadingHTTPServer(("127.0.0.1", 0), Health)  # 端口 0：让系统分配空闲端口
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_address[1]}/health"

print("== 部署 v1.4.2 ==")
print("结果:", "部署成功" if wait_healthy(url, "v1.4.2") else "部署失败，回滚到上一个镜像")

print("== 部署 v1.5.0（新容器没起来，旧版本还在跑）==")
print("结果:", "部署成功" if wait_healthy(url, "v1.5.0", attempts=3) else "部署失败，回滚到上一个镜像")
server.shutdown()
