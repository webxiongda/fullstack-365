# 用标准库手写 HS256 JWT：签发 + 校验（pyjwt 帮你做的就是这些事）
import base64
import hashlib
import hmac
import json

SECRET = b"dev-only-secret-change-me-32-bytes!"  # 真实项目从环境变量读


def b64url(data: bytes) -> str:
    # JWT 用 base64url：+/ 换成 -_，去掉末尾的 =
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def b64url_decode(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def sign(payload: dict, now: int, ttl: int = 900) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    body = {**payload, "iat": now, "exp": now + ttl}
    seg = lambda d: b64url(json.dumps(d, separators=(",", ":")).encode())
    signing_input = f"{seg(header)}.{seg(body)}"
    sig = hmac.new(SECRET, signing_input.encode(), hashlib.sha256).digest()
    return f"{signing_input}.{b64url(sig)}"


def verify(token: str, now: int) -> dict:
    try:
        h, p, s = token.split(".")
    except ValueError:
        raise ValueError("格式错误：必须是三段")
    header = json.loads(b64url_decode(h))
    if header.get("alg") != "HS256":  # 只认服务端指定的算法，防 alg=none 攻击
        raise ValueError(f"不接受的算法 {header.get('alg')}")
    expected = hmac.new(SECRET, f"{h}.{p}".encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(expected, b64url_decode(s)):  # 常量时间比较，防时序攻击
        raise ValueError("签名不匹配")
    claims = json.loads(b64url_decode(p))
    if now >= claims["exp"]:
        raise ValueError("token 已过期")
    return claims


NOW = 1_700_000_000  # 注入固定时钟，输出可复现
token = sign({"sub": "u_1", "tid": "t_acme", "role": "member"}, now=NOW)
print("段数:", len(token.split(".")))
print("header:", b64url_decode(token.split(".")[0]).decode())
print("payload:", b64url_decode(token.split(".")[1]).decode())
print("校验通过:", verify(token, now=NOW + 60)["sub"])

# 1. 篡改 payload：把 member 改成 admin，签名对不上
h, p, s = token.split(".")
forged = json.loads(b64url_decode(p)) | {"role": "admin"}
fake = f"{h}.{b64url(json.dumps(forged, separators=(',', ':')).encode())}.{s}"
# 2. alg=none：去掉签名，假装不需要校验
none_h = b64url(json.dumps({"alg": "none", "typ": "JWT"}).encode())
cases = {
    "篡改角色": (fake, NOW + 60),
    "alg=none": (f"{none_h}.{p}.", NOW + 60),
    "过期 16 分钟后": (token, NOW + 960),
    "乱传字符串": ("abc", NOW),
}
for name, (t, at) in cases.items():
    try:
        verify(t, now=at)
        print(name, "-> 竟然通过了")
    except ValueError as e:
        print(name, "->", e)
