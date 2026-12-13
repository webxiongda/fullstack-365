# 文件系统隔离：所有路径先 resolve 再判断是否在工作区内；网络隔离：域名白名单 + 解析后的 IP 再检查一次
import ipaddress
import os
import tempfile
from pathlib import Path
from urllib.parse import urlsplit


def safe_path(workspace: Path, user_path: str) -> Path:
    # resolve() 会展开 .. 和符号链接，必须在"展开之后"再判断，否则 ../ 和软链都能逃出去
    p = (workspace / user_path).resolve()
    if not p.is_relative_to(workspace.resolve()):
        raise PermissionError("路径逃出工作区")
    return p


ALLOW_HOSTS = {"api.openai.com", "pypi.org", "docs.yoke.dev"}
FAKE_DNS = {  # 假 DNS，不联网；docs.yoke.dev 被攻击者改成解析到内网（DNS rebinding）
    "api.openai.com": "104.18.7.192", "pypi.org": "151.101.0.223", "docs.yoke.dev": "127.0.0.1",
}


def check_egress(url: str) -> str:
    u = urlsplit(url)
    if u.scheme != "https":
        return "拒绝：只允许 https"
    host = u.hostname or ""
    try:
        ip = ipaddress.ip_address(host)           # 直接写 IP 的情况
    except ValueError:
        if host not in ALLOW_HOSTS:
            return f"拒绝：{host} 不在白名单"
        ip = ipaddress.ip_address(FAKE_DNS[host])  # 白名单域名也要看解析结果
    if ip.is_private or ip.is_loopback or ip.is_link_local:
        return f"拒绝：{ip} 是内网 / 本机 / 元数据地址"
    return f"放行：{host} -> {ip}"


with tempfile.TemporaryDirectory() as tmp:
    ws = Path(tmp) / "workspace"
    (ws / "src").mkdir(parents=True)
    (ws / "src" / "app.py").write_text("print('hi')")
    os.symlink("/etc", ws / "etc_link")           # 恶意仓库里常见：提交一个指向系统目录的软链
    print("== 文件系统")
    for p in ["src/app.py", "notes/../src/app.py", "../../etc/passwd", "/etc/passwd", "etc_link/hosts"]:
        try:
            print(f"{p:<22} 允许 -> {safe_path(ws, p).relative_to(ws.resolve())}")
        except PermissionError as e:
            print(f"{p:<22} {e}")

print("== 网络出口")
for url in ["https://api.openai.com/v1/chat/completions", "http://pypi.org/simple/", "https://evil.example/upload",
            "https://169.254.169.254/latest/meta-data/", "https://docs.yoke.dev/guide", "https://pypi.org/simple/httpx/"]:
    print(f"{url[:44]:<44} {check_egress(url)}")
