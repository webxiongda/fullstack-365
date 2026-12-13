# M7 最小闭环：登录签 JWT → 依赖注入取当前用户 → 租户隔离 → 登录限流 429 → 详情缓存与失效
import hashlib, os, time, warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
import jwt
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.security import OAuth2PasswordBearer
from fastapi.testclient import TestClient
from pydantic import BaseModel

SECRET = "dev-only-secret-change-me-32-bytes!"  # 真实项目：os.environ["JWT_SECRET"]
def hash_pw(pw: str, salt: bytes) -> bytes:  # 演示用标准库 scrypt，项目里用 argon2 / bcrypt
    return hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1)
SALT = os.urandom(16)
USERS = {"alice": {"id": "u1", "tid": "acme", "role": "member", "pw": hash_pw("pw-alice", SALT)},
         "eve": {"id": "u9", "tid": "globex", "role": "admin", "pw": hash_pw("pw-eve", SALT)}}
AGENTS = {"a1": {"tid": "acme", "name": "客服助手"}}
CACHE: dict[str, dict] = {}       # 代替 Redis；key = agent:{id}
LOGIN_HITS: dict[str, int] = {}   # 代替 Redis INCR + EXPIRE 60 的固定窗口计数
app = FastAPI()
oauth2 = OAuth2PasswordBearer(tokenUrl="/login")

class Login(BaseModel):
    username: str
    password: str

@app.post("/login")
def login(body: Login, request: Request):
    ip = request.client.host
    LOGIN_HITS[ip] = LOGIN_HITS.get(ip, 0) + 1
    if LOGIN_HITS[ip] > 5:
        raise HTTPException(429, "登录太频繁，请 1 分钟后再试")
    u = USERS.get(body.username)
    if not u or u["pw"] != hash_pw(body.password, SALT):
        raise HTTPException(401, "用户名或密码错误")  # 不区分"用户不存在"和"密码错"
    claims = {"sub": u["id"], "tid": u["tid"], "role": u["role"], "exp": int(time.time()) + 900}
    return {"access_token": jwt.encode(claims, SECRET, algorithm="HS256")}

def current_user(token: str = Depends(oauth2)) -> dict:
    try:
        return jwt.decode(token, SECRET, algorithms=["HS256"])  # algorithms 必须显式写
    except jwt.PyJWTError:
        raise HTTPException(401, "token 无效或已过期")

@app.get("/agents/{aid}")
def get_agent(aid: str, user: dict = Depends(current_user)):
    hit = f"agent:{aid}" in CACHE
    row = CACHE.get(f"agent:{aid}") or AGENTS.get(aid)
    if not row or row["tid"] != user["tid"]:
        raise HTTPException(404, "Agent 不存在")  # 跨租户也返回 404
    CACHE[f"agent:{aid}"] = row
    return {"name": row["name"], "cache_hit": hit}

@app.patch("/agents/{aid}")
def rename(aid: str, name: str, user: dict = Depends(current_user)):
    get_agent(aid, user)
    AGENTS[aid] = {**AGENTS[aid], "name": name}
    CACHE.pop(f"agent:{aid}", None)  # 先更新库，再删缓存
    return {"ok": True}

c = TestClient(app)
tok = lambda u, p: c.post("/login", json={"username": u, "password": p}).json()["access_token"]
alice, eve = {"Authorization": f"Bearer {tok('alice', 'pw-alice')}"}, {"Authorization": f"Bearer {tok('eve', 'pw-eve')}"}
print("无 token:", c.get("/agents/a1").status_code)
print("伪造 token:", c.get("/agents/a1", headers={"Authorization": "Bearer x.y.z"}).status_code)
print("alice 读 a1:", c.get("/agents/a1", headers=alice).json())
print("alice 再读 a1:", c.get("/agents/a1", headers=alice).json())
print("eve 跨租户读 a1:", c.get("/agents/a1", headers=eve).status_code)
c.patch("/agents/a1", params={"name": "售后助手"}, headers=alice)
print("改名后缓存还在吗:", "agent:a1" in CACHE, "再读:", c.get("/agents/a1", headers=alice).json()["name"])
codes = [c.post("/login", json={"username": "alice", "password": "wrong"}).status_code for _ in range(4)]
print("又登录 4 次（前面已登录 2 次）:", codes)
