// 第 43～56 天（第 7～8 周：鉴权与 Redis、异步任务与部署）。所有 verified: true 的代码都用 Python 3.12 实际运行过，output 为真实输出。
Object.assign(window.DAYS, {
  43: {
    goal: "能用标准库手写 HS256 JWT 的签发和校验，说清三段结构、过期和吊销怎么做",
    why: "登录鉴权是后端面试必考题；YokeAgent 的每个 API 请求都靠 JWT 识别\"你是谁、属于哪个租户、什么角色\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>JWT</td><td>JSON Web Token，一串用点分成三段的字符串，服务端签名后发给客户端，之后每次请求带上它证明身份</td></tr>
<tr><td>Claim 声明</td><td>payload 里的一个字段，比如 sub（用户 id）、exp（过期时间）、自定义的 tid（租户 id）</td></tr>
<tr><td>HMAC / HS256</td><td>用同一把密钥做"带钥匙的哈希"，签名和校验用同一个 secret</td></tr>
<tr><td>RS256</td><td>私钥签名、公钥校验的非对称算法，别的服务只拿公钥就能验</td></tr>
<tr><td>base64url</td><td>把 base64 里的 + / 换成 - _，并去掉末尾 =，适合放进 URL 和 Header</td></tr>
<tr><td>access / refresh token</td><td>短命的通行证（15 分钟）+ 长命的续期凭证（7 天），类似前端的"静默刷新登录态"</td></tr>
</table>
<p><b>结论</b>：JWT = <code>base64url(header).base64url(payload).base64url(签名)</code>。签名只保证<b>没被改过</b>，不保证<b>别人看不见</b>；服务端不存状态，所以天然好扩容，代价是<b>签出去就收不回</b>，要靠短过期 + 黑名单解决。</p>
<p><b>1. 三段长什么样</b></p>
<pre>eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9     ← header：{"alg":"HS256","typ":"JWT"}
.eyJzdWIiOiJ1XzEiLCJ0aWQiOiJ0X2FjbWUi...  ← payload：{"sub":"u_1","tid":"t_acme","exp":...}
.Xk3...                                    ← HMAC-SHA256(secret, "header.payload")</pre>
<ul>
<li>payload 只是<b>编码</b>，任何人 base64 解一下就能看到内容，所以<b>不要放密码、手机号、API Key</b>。</li>
<li>签名 = 用 secret 对前两段做 HMAC。攻击者改了 payload（比如 member 改成 admin），没有 secret 就算不出新签名，校验必然失败。</li>
</ul>
<p><b>2. 校验顺序（今天代码里的 verify 就是这个顺序）</b></p>
<ol>
<li>拆成三段，段数不对直接拒绝。</li>
<li><b>算法白名单</b>：只认服务端约定的 HS256。历史上出过 <code>alg: none</code> 漏洞：攻击者把 header 改成 none、删掉签名，糊涂的库就跳过校验了。</li>
<li>重新计算签名，用 <code>hmac.compare_digest</code> 做常量时间比较，防止按响应耗时逐字节猜签名（时序攻击）。</li>
<li>检查 <code>exp</code>（过期）、<code>nbf</code>（生效时间），需要时再查 <code>iss</code>（签发方）、<code>aud</code>（给谁用）。</li>
<li>业务检查：用户是否被禁用、token 是否在黑名单里。</li>
</ol>
<p><b>3. JWT 和 Session 怎么选</b></p>
<table>
<tr><th></th><th>Session + Cookie</th><th>JWT</th></tr>
<tr><td>状态存哪</td><td>服务端（Redis）存会话，客户端只拿 session_id</td><td>信息在 token 里，服务端不存</td></tr>
<tr><td>扩容</td><td>多台机器要共享 Session 存储</td><td>任何一台拿 secret 就能验</td></tr>
<tr><td>踢人下线</td><td>删掉 Session 立即生效</td><td>要等过期，或额外做黑名单</td></tr>
<tr><td>适合</td><td>传统 Web、强管控后台</td><td>前后端分离、多服务、移动端、给 Worker 回调用</td></tr>
</table>
<p><b>4. 过期和吊销的标准方案</b></p>
<ul>
<li><b>双 token</b>：access token 15 分钟，refresh token 7 天。access 过期后前端用 refresh 换新的（类似 axios 拦截器里 401 后静默刷新再重放请求）。</li>
<li><b>refresh 轮换</b>：每次刷新都发新 refresh、作废旧的；发现旧 refresh 被再次使用，说明被盗，直接作废这个用户的全部 token。</li>
<li><b>黑名单</b>：退出登录时把 token 的 <code>jti</code> 写进 Redis，TTL 设成 token 剩余有效期，到期自动清理。</li>
<li><b>token_version</b>：用户表存一个版本号并写进 token，改密码时版本号 +1，旧 token 全部失效。</li>
</ul>
<p><b>5. HS256 还是 RS256</b>：单体或少量服务共享一个 secret 用 HS256 最简单；签发方和校验方是不同团队、或者要给第三方验证时用 RS256，校验方只拿公钥，私钥不外泄。secret 至少 32 字节，放环境变量，不进 Git。</p>
<p><b>6. 前端存哪</b>：放 localStorage 怕 XSS 偷走；放 httpOnly + Secure + SameSite 的 Cookie，JS 读不到，但要防 CSRF（SameSite=Lax 能挡掉大部分）。管理后台推荐 httpOnly Cookie，API 给脚本调用时用 <code>Authorization: Bearer</code>。</p>
<p><b>7. 项目里用 pyjwt（今天的手写版只是为了看懂原理）</b></p>
<pre>import jwt  # pip 包名是 pyjwt
token = jwt.encode({"sub": "u_1", "tid": "t_acme", "exp": now + 900}, SECRET, algorithm="HS256")
claims = jwt.decode(token, SECRET, algorithms=["HS256"])   # algorithms 必须显式写，不写直接报 DecodeError
# 过期抛 jwt.ExpiredSignatureError，签名错抛 jwt.InvalidSignatureError，都是 jwt.PyJWTError 的子类

# FastAPI 里做成依赖，路由写 user = Depends(current_user) 就拿到当前用户
oauth2 = OAuth2PasswordBearer(tokenUrl="/login")
def current_user(token: str = Depends(oauth2)) -> dict:
    try:
        return jwt.decode(token, SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "token 无效或已过期")</pre>
<p><b>8. 顺带一句密码</b>：密码存 <b>argon2 / bcrypt</b> 哈希（库用 <code>pwdlib</code> 或 <code>bcrypt</code>），它们自带盐、故意算得慢，抗暴力破解。不要用 md5 / sha256 直接哈希。</p>
<p><b>在 YokeAgent 里</b>：payload 放 <code>sub</code>、<code>tid</code>、<code>role</code>，后面的 RBAC 和租户隔离都从这里取值；Worker 回调 API 时也带一个短期 token。</p>
<p><b>面试这样答：</b>JWT 由 header、payload、签名三段组成，签名是用密钥对前两段做 HMAC 或 RSA 签名，只防篡改不防查看，所以 payload 不放敏感信息。校验时先锁定算法白名单防 alg=none，再常量时间比对签名，最后检查 exp 等声明。它无状态、好扩容，缺点是无法主动失效，我用 15 分钟 access + 可轮换的 refresh token，退出登录把 jti 放进 Redis 黑名单，改密码靠 token_version 让旧 token 全部失效。</p>`,
    code: { file: "day43_jwt_hs256.py", verified: true, src: "# 用标准库手写 HS256 JWT：签发 + 校验（pyjwt 帮你做的就是这些事）\nimport base64\nimport hashlib\nimport hmac\nimport json\n\nSECRET = b\"dev-only-secret-change-me-32-bytes!\"  # 真实项目从环境变量读\n\n\ndef b64url(data: bytes) -> str:\n    # JWT 用 base64url：+/ 换成 -_，去掉末尾的 =\n    return base64.urlsafe_b64encode(data).rstrip(b\"=\").decode()\n\n\ndef b64url_decode(s: str) -> bytes:\n    return base64.urlsafe_b64decode(s + \"=\" * (-len(s) % 4))\n\n\ndef sign(payload: dict, now: int, ttl: int = 900) -> str:\n    header = {\"alg\": \"HS256\", \"typ\": \"JWT\"}\n    body = {**payload, \"iat\": now, \"exp\": now + ttl}\n    seg = lambda d: b64url(json.dumps(d, separators=(\",\", \":\")).encode())\n    signing_input = f\"{seg(header)}.{seg(body)}\"\n    sig = hmac.new(SECRET, signing_input.encode(), hashlib.sha256).digest()\n    return f\"{signing_input}.{b64url(sig)}\"\n\n\ndef verify(token: str, now: int) -> dict:\n    try:\n        h, p, s = token.split(\".\")\n    except ValueError:\n        raise ValueError(\"格式错误：必须是三段\")\n    header = json.loads(b64url_decode(h))\n    if header.get(\"alg\") != \"HS256\":  # 只认服务端指定的算法，防 alg=none 攻击\n        raise ValueError(f\"不接受的算法 {header.get('alg')}\")\n    expected = hmac.new(SECRET, f\"{h}.{p}\".encode(), hashlib.sha256).digest()\n    if not hmac.compare_digest(expected, b64url_decode(s)):  # 常量时间比较，防时序攻击\n        raise ValueError(\"签名不匹配\")\n    claims = json.loads(b64url_decode(p))\n    if now >= claims[\"exp\"]:\n        raise ValueError(\"token 已过期\")\n    return claims\n\n\nNOW = 1_700_000_000  # 注入固定时钟，输出可复现\ntoken = sign({\"sub\": \"u_1\", \"tid\": \"t_acme\", \"role\": \"member\"}, now=NOW)\nprint(\"段数:\", len(token.split(\".\")))\nprint(\"header:\", b64url_decode(token.split(\".\")[0]).decode())\nprint(\"payload:\", b64url_decode(token.split(\".\")[1]).decode())\nprint(\"校验通过:\", verify(token, now=NOW + 60)[\"sub\"])\n\n# 1. 篡改 payload：把 member 改成 admin，签名对不上\nh, p, s = token.split(\".\")\nforged = json.loads(b64url_decode(p)) | {\"role\": \"admin\"}\nfake = f\"{h}.{b64url(json.dumps(forged, separators=(',', ':')).encode())}.{s}\"\n# 2. alg=none：去掉签名，假装不需要校验\nnone_h = b64url(json.dumps({\"alg\": \"none\", \"typ\": \"JWT\"}).encode())\ncases = {\n    \"篡改角色\": (fake, NOW + 60),\n    \"alg=none\": (f\"{none_h}.{p}.\", NOW + 60),\n    \"过期 16 分钟后\": (token, NOW + 960),\n    \"乱传字符串\": (\"abc\", NOW),\n}\nfor name, (t, at) in cases.items():\n    try:\n        verify(t, now=at)\n        print(name, \"-> 竟然通过了\")\n    except ValueError as e:\n        print(name, \"->\", e)", run: "python day43_jwt_hs256.py", output: "段数: 3\nheader: {\"alg\":\"HS256\",\"typ\":\"JWT\"}\npayload: {\"sub\":\"u_1\",\"tid\":\"t_acme\",\"role\":\"member\",\"iat\":1700000000,\"exp\":1700000900}\n校验通过: u_1\n篡改角色 -> 签名不匹配\nalg=none -> 不接受的算法 none\n过期 16 分钟后 -> token 已过期\n乱传字符串 -> 格式错误：必须是三段" },
    quiz: [
      { code: "import base64\nprint(base64.urlsafe_b64encode(b\"\\xfb\\xff\").rstrip(b\"=\"))", opts: ["b'+/8='","b'-_8'","b'-_8='"], ans: 1, explain: "urlsafe 版把 + / 换成 - _，JWT 还会去掉末尾的 =，所以得到 -_8。" },
      { code: "拿到一个 JWT，不知道 secret，能看到 payload 里的内容吗？", opts: ["不能，内容是加密的","能，base64url 解码就能看到","只能看到 header"], ans: 1, explain: "JWT 默认只签名不加密，payload 谁都能解码，所以不能放敏感信息。" },
      { code: "token = jwt.encode({\"sub\": \"u1\"}, key, algorithm=\"HS256\")\njwt.decode(token, key)   # pyjwt 2.x，没写 algorithms", opts: ["正常返回 {'sub': 'u1'}","抛 DecodeError，要求必须传 algorithms","自动按 header 里的 alg 校验"], ans: 1, explain: "pyjwt 2 起强制显式指定 algorithms，就是为了防止按 token 自带的 alg 校验被绕过。" },
      { code: "用户改了密码，想让他之前签出的所有 JWT 立即失效，最省事的办法？", opts: ["换掉全站的 secret","用户表存 token_version 写进 token，改密码时 +1，校验时比对","什么都不做，等它自然过期"], ans: 1, explain: "换 secret 会把所有用户踢下线；token_version 只影响这一个用户，校验时多查一次用户表或缓存。" },
    ],
    recall: [
      ["JWT 的结构和签名原理？","header.payload.signature 三段 base64url；签名是用密钥对前两段做 HMAC（或 RSA 私钥签名），只防篡改不加密。"],
      ["JWT 签出去之后怎么让它失效？","短过期的 access + 可轮换的 refresh；退出时把 jti 写进 Redis 黑名单（TTL = 剩余有效期）；改密码用 token_version 让旧 token 全部失效。"],
      ["HS256 和 RS256 怎么选？","HS256 签名校验共用一个 secret，适合单体或内部服务；RS256 私钥签公钥验，校验方不需要私钥，适合多团队或第三方校验。"],
    ],
    task: `在 <code>yoke-agent/playground/day43/</code> 运行今天的代码，然后：① 给 <code>sign</code> 加一个 <code>jti</code>（用 <code>secrets.token_hex(8)</code>）；② 写一个 <code>revoke(jti, exp)</code> 把 jti 放进一个 dict 当黑名单，<code>verify</code> 里检查黑名单；③ 给 <code>verify</code> 加 <code>aud</code> 检查，aud 不等于 <code>"yoke-api"</code> 就拒绝。交付：代码 + 运行输出截图，输出里能看到"已吊销"和"aud 不匹配"两种失败。`,
    ai: "我今天用 Python 标准库手写了 JWT 的签发和校验，下面是代码（粘贴）。请你扮演安全方向的面试官：先让我解释每一步校验为什么要做、顺序能不能换；再问我 2 个攻击场景（比如 alg=none、密钥泄露）我该怎么应对。一次只问一个问题，等我回答后再点评，不要直接给出答案。",
  },

  44: {
    goal: "能用 RBAC 设计角色和权限，并在 repository 层统一做多租户隔离，杜绝越权",
    why: "企业级平台第一道红线就是\"A 公司看不到 B 公司的数据\"；越权漏洞（IDOR）是安全面试和 Code Review 的高频点",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>RBAC</td><td>基于角色的访问控制：用户 → 角色 → 权限，给人分角色，不直接给人分权限</td></tr>
<tr><td>ABAC</td><td>基于属性的访问控制：按"资源属于谁、几点钟、什么部门"等属性动态判断，更灵活也更复杂</td></tr>
<tr><td>租户 tenant</td><td>购买平台的一家公司或一个团队，所有数据都要挂一个 tenant_id</td></tr>
<tr><td>越权 / IDOR</td><td>把 URL 里的 id 改成别人的就能看到别人的数据，最常见的业务漏洞</td></tr>
<tr><td>RLS</td><td>PostgreSQL 行级安全策略，数据库层面强制只返回当前租户的行</td></tr>
<tr><td>contextvars</td><td>Python 的"请求级全局变量"，每个请求 / 协程各一份，类似 Node 的 AsyncLocalStorage</td></tr>
</table>
<p><b>结论</b>：鉴权分两件事。<b>认证</b>（你是谁）昨天用 JWT 解决；<b>授权</b>（你能干什么、能碰哪些数据）今天解决。授权又分两层：<b>功能权限</b>用 RBAC 在接口入口挡；<b>数据权限</b>（只能看本租户）在 repository 层统一加 <code>tenant_id</code> 条件，不能指望每个接口自己记得写。</p>
<p><b>1. RBAC 的表结构</b></p>
<pre>users(id, tenant_id, email, password_hash, role)        -- 简单场景：一个用户一个角色
roles(id, name)                                          -- 复杂场景：多对多
permissions(id, code)          -- 例如 agent:read、agent:delete、billing:view
role_permissions(role_id, permission_id)
user_roles(user_id, role_id, tenant_id)                  -- 同一个人在不同租户可以是不同角色</pre>
<ul>
<li>权限码用 <code>资源:动作</code> 命名，代码里检查<b>权限</b>而不是检查<b>角色名</b>：写 <code>require("agent:delete")</code>，别写 <code>if role == "admin"</code>。以后加一个"运营"角色，只改表不改代码。</li>
<li>前端类比：和路由守卫 + 按钮级权限指令（<code>v-permission="'agent:delete'"</code>）是一回事，但<b>前端隐藏按钮只是体验，后端校验才是安全</b>。</li>
</ul>
<p><b>2. 多租户的三种隔离方式</b></p>
<table>
<tr><th>方式</th><th>做法</th><th>优点</th><th>缺点</th></tr>
<tr><td>共享表 + tenant_id</td><td>所有表加 tenant_id 列，查询都带条件</td><td>成本最低，运维简单</td><td>漏写条件就泄露，要靠框架兜底</td></tr>
<tr><td>每租户一个 schema</td><td>PostgreSQL 的 schema 隔离，连接时 SET search_path</td><td>隔离更强</td><td>迁移要跑 N 遍，租户多了难管</td></tr>
<tr><td>每租户一个库</td><td>大客户单独部署</td><td>最强隔离，可单独备份</td><td>成本高，只给付费大客户</td></tr>
</table>
<p>YokeAgent 选<b>共享表 + tenant_id</b>，并做三道保险：</p>
<ol>
<li><b>tenant_id 只从 token 里取</b>，绝不信任请求体或 URL 里传上来的 tenant_id。</li>
<li><b>repository 的方法签名强制要求 tenant_id</b>（今天代码里的 <code>AgentRepo.get(tenant_id, agent_id)</code>），业务层拿不到"不带租户条件"的查询。SQLAlchemy 里可以用 <code>do_orm_execute</code> 事件给所有 SELECT 自动加条件。</li>
<li>数据库兜底：PostgreSQL 开 <b>RLS</b>，就算代码漏了条件，数据库也只返回本租户的行。</li>
</ol>
<pre>-- PostgreSQL 行级安全：每个请求开始时 SET app.tenant_id = 'acme'
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON agents
  USING (tenant_id = current_setting('app.tenant_id'));</pre>
<p><b>3. 403 还是 404</b>：有这个资源但你没权限操作（同租户成员删 Agent）返回 <b>403</b>；资源属于别的租户，返回 <b>404</b>，假装它不存在，不让攻击者通过状态码探测别人的 id。</p>
<p><b>4. FastAPI 里怎么写</b></p>
<pre>def require_perm(perm: str):
    def checker(user: User = Depends(current_user)) -> User:
        if perm not in ROLE_PERMS[user.role]:
            raise HTTPException(403, f"缺少权限 {perm}")
        return user
    return checker

@router.delete("/agents/{agent_id}")
async def delete_agent(agent_id: str, user: User = Depends(require_perm("agent:delete")),
                       repo: AgentRepo = Depends(get_repo)):
    await repo.delete(user.tenant_id, agent_id)   # tenant_id 来自 token</pre>
<p><code>require_perm</code> 是一个返回依赖的工厂函数，相当于前端的高阶函数。还可以用 <code>contextvars</code> 在中间件里存当前租户，repository 自动读取，效果类似 Node 的 AsyncLocalStorage。</p>
<p><b>5. 测试要证明隔离</b>：至少写三个用例：同租户能读、跨租户读返回 404、跨租户改 / 删返回 404 且数据没变。这是 M7 的验收标准之一。</p>
<p><b>面试这样答：</b>授权我分功能权限和数据权限两层。功能权限用 RBAC，用户关联角色、角色关联"资源:动作"格式的权限码，接口用依赖注入检查权限码而不是角色名。数据权限用共享表加 tenant_id，tenant_id 只从 JWT 取，repository 方法强制要求传 tenant_id，数据库再用 PostgreSQL RLS 兜底；跨租户访问统一返回 404，避免泄露资源是否存在，并且有测试证明 A 租户读不到 B 租户的数据。</p>`,
    code: { file: "day44_rbac_tenant.py", verified: true, src: "# RBAC + 多租户隔离：权限检查在入口，tenant_id 过滤在 repository 层统一加\nfrom dataclasses import dataclass\n\n# 角色 → 权限（RBAC 的核心就是这张表，用户只关联角色）\nROLE_PERMS: dict[str, set[str]] = {\n    \"admin\": {\"agent:read\", \"agent:write\", \"agent:delete\"},\n    \"member\": {\"agent:read\", \"agent:write\"},\n    \"viewer\": {\"agent:read\"},\n}\n\n\n@dataclass(frozen=True)\nclass User:\n    id: str\n    tenant_id: str\n    role: str\n\n\nclass Forbidden(Exception): ...  # 有这个资源，但你没权限 → 403\nclass NotFound(Exception): ...   # 资源不存在或不属于你的租户 → 404\n\n\ndef require(user: User, perm: str) -> None:\n    if perm not in ROLE_PERMS.get(user.role, set()):\n        raise Forbidden(f\"{user.role} 没有 {perm}\")\n\n\nclass AgentRepo:\n    \"\"\"所有查询都必须带 tenant_id，业务代码拿不到不带租户条件的方法\"\"\"\n\n    def __init__(self) -> None:\n        self._rows = [\n            {\"id\": \"a1\", \"tenant_id\": \"acme\", \"name\": \"客服助手\"},\n            {\"id\": \"a2\", \"tenant_id\": \"acme\", \"name\": \"周报助手\"},\n            {\"id\": \"b1\", \"tenant_id\": \"globex\", \"name\": \"合同审查\"}]\n\n    def list(self, tenant_id: str) -> list[str]:\n        return [r[\"name\"] for r in self._rows if r[\"tenant_id\"] == tenant_id]\n\n    def get(self, tenant_id: str, agent_id: str) -> dict:\n        for r in self._rows:\n            if r[\"id\"] == agent_id and r[\"tenant_id\"] == tenant_id:\n                return r\n        raise NotFound(agent_id)  # 别的租户的数据一律当\"不存在\"，不暴露它存在过\n\n    def delete(self, tenant_id: str, agent_id: str) -> None:\n        self._rows.remove(self.get(tenant_id, agent_id))\n\n\nrepo = AgentRepo()\n\n\ndef api(user: User, action: str, agent_id: str = \"\") -> str:\n    # 相当于 FastAPI 里的 Depends(require_perm(...)) + 路由函数\n    perm = {\"list\": \"agent:read\", \"get\": \"agent:read\", \"delete\": \"agent:delete\"}[action]\n    try:\n        require(user, perm)\n        if action == \"list\":\n            return f\"200 {repo.list(user.tenant_id)}\"\n        if action == \"get\":\n            return f\"200 {repo.get(user.tenant_id, agent_id)['name']}\"\n        repo.delete(user.tenant_id, agent_id)\n        return \"204 已删除\"\n    except Forbidden as e:\n        return f\"403 {e}\"\n    except NotFound as e:\n        return f\"404 找不到 {e}\"\n\n\nalice, boss = User(\"u1\", \"acme\", \"member\"), User(\"u0\", \"acme\", \"admin\")\neve = User(\"u9\", \"globex\", \"admin\")\n\nprint(\"alice 列表:\", api(alice, \"list\"))\nprint(\"eve 列表:\", api(eve, \"list\"))\nprint(\"alice 看 a2:\", api(alice, \"get\", \"a2\"))\nprint(\"alice 删 a2:\", api(alice, \"delete\", \"a2\"))\nprint(\"eve 看 a1（跨租户）:\", api(eve, \"get\", \"a1\"))\nprint(\"eve 删 a1（跨租户）:\", api(eve, \"delete\", \"a1\"))\nprint(\"boss 删 a2:\", api(boss, \"delete\", \"a2\"))\nprint(\"alice 再列表:\", api(alice, \"list\"))", run: "python day44_rbac_tenant.py", output: "alice 列表: 200 ['客服助手', '周报助手']\neve 列表: 200 ['合同审查']\nalice 看 a2: 200 周报助手\nalice 删 a2: 403 member 没有 agent:delete\neve 看 a1（跨租户）: 404 找不到 a1\neve 删 a1（跨租户）: 404 找不到 a1\nboss 删 a2: 204 已删除\nalice 再列表: 200 ['客服助手']" },
    quiz: [
      { code: "# alice 是 acme 租户的 member\napi(alice, \"delete\", \"a2\")   # a2 属于 acme", opts: ["204 已删除","403 member 没有 agent:delete","404 找不到 a2"], ans: 1, explain: "资源是本租户的，但 member 角色没有 agent:delete 权限，返回 403。" },
      { code: "# eve 是 globex 租户的 admin\napi(eve, \"get\", \"a1\")   # a1 属于 acme", opts: ["200 客服助手","403 没有权限","404 找不到 a1"], ans: 2, explain: "repository 按 eve 的 tenant_id 查不到 a1，跨租户一律当不存在处理，返回 404。" },
      { code: "前端请求体里带了 tenant_id 字段，后端应该怎么用？", opts: ["直接用它过滤数据","忽略它，只用 JWT 里的 tid","和 JWT 里的比对，不一致时以请求体为准"], ans: 1, explain: "请求体可以被随便改，租户身份只能来自服务端签名过的 token。" },
      { code: "代码里检查权限，哪种写法更好？", opts: ["if user.role == \"admin\"","require(user, \"agent:delete\")"], ans: 1, explain: "检查权限码，新增角色时只需要改角色和权限的映射，不用改业务代码。" },
    ],
    recall: [
      ["RBAC 是什么，代码里应该检查什么？","用户 → 角色 → 权限三层，用户只关联角色；代码检查\"资源:动作\"格式的权限码，不检查角色名。"],
      ["多租户数据隔离怎么防止漏写条件？","tenant_id 只从 token 取；repository 方法签名强制带 tenant_id 或 ORM 事件自动加条件；PostgreSQL RLS 兜底；写跨租户测试。"],
      ["跨租户访问为什么返回 404 而不是 403？","403 等于告诉攻击者\"这个 id 存在\"，404 不泄露资源是否存在，防止枚举探测。"],
    ],
    task: `在今天代码基础上：① 加一个 <code>viewer</code> 用户，验证他能 list 不能 delete；② 给 <code>AgentRepo</code> 加 <code>update(tenant_id, agent_id, name)</code>，并写一个跨租户改名返回 404、数据没变的检查；③ 用 3 行 <code>assert</code> 代替 print，做成最小测试。交付：代码 + 运行无报错的截图。`,
    ai: "我在设计一个多租户 Agent 平台的权限系统：RBAC 管功能权限，repository 层加 tenant_id 管数据权限。请你当架构评审，连续追问我：tenant_id 从哪来、漏写条件怎么兜底、一个用户属于多个租户怎么办、超级管理员跨租户运维怎么做。一次只问一个，听完我的回答再指出漏洞，不要直接给方案。",
  },

  45: {
    goal: "会选 Redis 的 5 种基本数据结构，能写出 Cache-Aside 读路径并设置合理的过期时间",
    why: "Redis 是后端面试必考中间件；YokeAgent 里的缓存、限流、分布式锁、任务队列都建在 Redis 上",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Redis</td><td>跑在内存里的键值数据库，单线程执行命令，读写一次通常不到 1 毫秒</td></tr>
<tr><td>TTL</td><td>Time To Live，key 的剩余寿命，到期自动删除</td></tr>
<tr><td>Cache-Aside 旁路缓存</td><td>读：先查缓存，没有再查库并回填；写：先改库再删缓存。最常用的缓存模式</td></tr>
<tr><td>命中率</td><td>命中次数 / 总读取次数，缓存有没有用就看这个数</td></tr>
<tr><td>惰性删除 + 定期删除</td><td>Redis 删过期 key 的两种方式：访问时发现过期就删 + 后台定期随机抽查</td></tr>
<tr><td>maxmemory-policy</td><td>内存满了淘汰谁，缓存场景常用 allkeys-lru</td></tr>
</table>
<p><b>结论</b>：Redis 快，是因为数据在内存、单线程没有锁竞争、用 IO 多路复用同时处理大量连接（和 Node 的事件循环是同一个思路）。选数据结构看<b>访问方式</b>：整体读写用 String，按字段读写用 Hash，排队用 List / Stream，去重用 Set，排行和按时间排序用 ZSet。</p>
<p><b>1. 5 种基本结构和 YokeAgent 里的用法</b></p>
<table>
<tr><th>结构</th><th>常用命令</th><th>YokeAgent 里用来干嘛</th><th>前端类比</th></tr>
<tr><td>String</td><td>SET k v EX 300 / GET / INCR</td><td>Agent 详情 JSON 缓存、限流计数器、分布式锁</td><td>localStorage 的一个 key</td></tr>
<tr><td>Hash</td><td>HSET / HGET / HGETALL</td><td>一次 Run 的实时状态（status、step、tokens），只改一个字段</td><td>一个对象 {}</td></tr>
<tr><td>List</td><td>LPUSH / RPOP / BRPOP</td><td>简单任务队列（arq 底层其实用 ZSet 按执行时间排队）</td><td>数组 push / shift</td></tr>
<tr><td>Set</td><td>SADD / SISMEMBER</td><td>已处理的幂等键、在线用户集合</td><td>new Set()</td></tr>
<tr><td>ZSet</td><td>ZADD / ZINCRBY / ZREVRANGE</td><td>Agent 调用排行、按时间排序的延迟任务、滑动窗口限流</td><td>带分数、自动排序的 Map</td></tr>
</table>
<p>还有 Stream（带消费组的消息队列）、Bitmap（签到）、HyperLogLog（UV 估算），知道用途即可。</p>
<p><b>2. Cache-Aside 的读写</b></p>
<pre>读：GET yoke:agent:a1 → 命中就返回
    → 没命中：查 PostgreSQL → SET yoke:agent:a1 &lt;json&gt; EX 300 → 返回
写：UPDATE agents ... → DEL yoke:agent:a1   （先改库，再删缓存，明天细讲为什么）</pre>
<ul>
<li><b>key 命名</b>：<code>项目:实体:id</code>，例如 <code>yoke:agent:a1</code>、<code>yoke:run:r1</code>。冒号分层，Redis 客户端会按层级展示，也方便按前缀排查。</li>
<li><b>一定要设 TTL</b>：没有过期时间的缓存只会越积越多，数据不一致时也没有自愈机会。详情类 5～30 分钟，配置类可以更长。</li>
<li><b>value 存什么</b>：JSON 字符串最通用；只改个别字段的用 Hash。不要存超大 value（超过 10KB 就要警惕，大 key 会阻塞单线程）。</li>
<li><b>TTL 返回值</b>：-2 表示 key 不存在，-1 表示存在但没设过期，正数是剩余秒数。今天的模拟代码按同样规则实现。</li>
</ul>
<p><b>3. 什么数据适合缓存</b>：读多写少（Agent 配置、模型列表）、算起来贵（统计报表）、能容忍短暂不一致。余额、库存这类强一致数据不要只靠缓存。</p>
<p><b>4. redis-py 异步写法（项目里用这个）</b></p>
<pre>import json
import redis.asyncio as redis

r = redis.from_url("redis://localhost:6379/0", decode_responses=True)  # 自带连接池，全局一个实例

async def get_agent(agent_id: str) -> dict:
    key = f"yoke:agent:{agent_id}"
    if (cached := await r.get(key)) is not None:
        return json.loads(cached)
    row = await agent_repo.get(agent_id)
    await r.set(key, json.dumps(row), ex=300)
    return row

await r.hset("yoke:run:r1", mapping={"status": "running", "step": 3})
await r.zincrby("yoke:rank:calls", 1, "a1")
top = await r.zrevrange("yoke:rank:calls", 0, 9, withscores=True)</pre>
<p>FastAPI 里在 lifespan 里创建客户端、关闭时 <code>await r.aclose()</code>，通过 Depends 注入，测试时换成假实现（就像今天的 MiniRedis）。</p>
<p><b>5. 持久化一句话</b>：RDB 是定时快照，AOF 是记录每条写命令；缓存场景丢一点无所谓，做锁、队列时建议开 AOF everysec。第 39 周再深入集群和持久化。</p>
<p><b>面试这样答：</b>Redis 基于内存、单线程执行命令、用 IO 多路复用处理连接，所以很快。常用结构有 String、Hash、List、Set、ZSet，我按访问方式选：整体缓存用 String，部分字段更新用 Hash，排行和延迟任务用 ZSet，去重用 Set。缓存用 Cache-Aside：读时未命中查库回填并设 TTL，写时先更新数据库再删除缓存；key 按"项目:实体:id"命名，所有缓存都设过期时间，并监控命中率和大 key。</p>`,
    code: { file: "day45_redis_sim.py", verified: true, src: "# 用 dict + 假时钟模拟 Redis 的常用结构和过期，再写一个 Cache-Aside 读路径\nimport json\n\n\nclass FakeClock:\n    now = 0.0  # 假时钟：测试里手动拨动，不用真的等 300 秒\n\n\nclass MiniRedis:\n    def __init__(self, clock: FakeClock) -> None:\n        self.clock, self.data, self.expire_at = clock, {}, {}\n\n    def _alive(self, key: str) -> bool:\n        exp = self.expire_at.get(key)\n        if exp is not None and self.clock.now >= exp:  # 惰性删除：访问时才发现过期\n            del self.data[key], self.expire_at[key]\n        return key in self.data\n\n    def set(self, key: str, val: str, ex: int | None = None) -> None:\n        self.data[key] = val\n        if ex: self.expire_at[key] = self.clock.now + ex\n        else: self.expire_at.pop(key, None)\n\n    def get(self, key: str) -> str | None:\n        return self.data[key] if self._alive(key) else None\n\n    def ttl(self, key: str) -> int:\n        if not self._alive(key): return -2           # 和 Redis 一样：不存在返回 -2\n        exp = self.expire_at.get(key)\n        return -1 if exp is None else int(exp - self.clock.now)\n\n    def hset(self, key: str, field: str, val: str) -> None:\n        self.data.setdefault(key, {})[field] = val\n\n    def lpush(self, key: str, *vals: str) -> None:\n        for v in vals: self.data.setdefault(key, []).insert(0, v)\n\n    def rpop(self, key: str) -> str | None:\n        lst = self.data.get(key) or []\n        return lst.pop() if lst else None\n\n    def zincrby(self, key: str, inc: float, member: str) -> None:\n        z = self.data.setdefault(key, {})\n        z[member] = z.get(member, 0) + inc\n\n    def zrevrange(self, key: str, n: int) -> list[tuple[str, float]]:\n        return sorted(self.data.get(key, {}).items(), key=lambda kv: (-kv[1], kv[0]))[:n]\n\n\nclock = FakeClock()\nr = MiniRedis(clock)\nDB = {\"a1\": {\"name\": \"客服助手\", \"model\": \"deepseek-chat\"}}\nstats = {\"hit\": 0, \"miss\": 0}\n\n\ndef get_agent(agent_id: str) -> dict:\n    key = f\"yoke:agent:{agent_id}\"           # key 命名：项目:实体:id\n    if (cached := r.get(key)) is not None:\n        stats[\"hit\"] += 1\n        return json.loads(cached)\n    stats[\"miss\"] += 1\n    row = DB[agent_id]                        # 缓存没有 → 查库 → 回填并设置过期\n    r.set(key, json.dumps(row, ensure_ascii=False), ex=300)\n    return row\n\n\nfor _ in range(3): get_agent(\"a1\")\nprint(\"3 次读取:\", stats, \"TTL:\", r.ttl(\"yoke:agent:a1\"))\nclock.now += 301\nprint(\"301 秒后 TTL:\", r.ttl(\"yoke:agent:a1\"))\nget_agent(\"a1\")\nprint(\"过期后再读:\", stats)\n\nr.hset(\"yoke:run:r1\", \"status\", \"running\"); r.hset(\"yoke:run:r1\", \"step\", \"3\")\nprint(\"Hash:\", r.data[\"yoke:run:r1\"])\nr.lpush(\"yoke:queue\", \"task1\", \"task2\", \"task3\")\nprint(\"List 队列先进先出:\", r.rpop(\"yoke:queue\"), r.rpop(\"yoke:queue\"))\nfor agent, calls in [(\"a1\", 5), (\"a2\", 9), (\"a3\", 5)]:\n    r.zincrby(\"yoke:rank:calls\", calls, agent)\nprint(\"ZSet 排行:\", r.zrevrange(\"yoke:rank:calls\", 2))", run: "python day45_redis_sim.py", output: "3 次读取: {'hit': 2, 'miss': 1} TTL: 300\n301 秒后 TTL: -2\n过期后再读: {'hit': 2, 'miss': 2}\nHash: {'status': 'running', 'step': '3'}\nList 队列先进先出: task1 task2\nZSet 排行: [('a2', 9), ('a1', 5)]" },
    quiz: [
      { code: "# 运行今天的代码\nfor _ in range(3): get_agent(\"a1\")\nprint(stats)", opts: ["{'hit': 3, 'miss': 0}","{'hit': 2, 'miss': 1}","{'hit': 0, 'miss': 3}"], ans: 1, explain: "第一次缓存里没有，查库回填（miss 1），后两次命中（hit 2）。" },
      { code: "Redis 里 TTL 某个 key 返回 -1，说明什么？", opts: ["key 不存在","key 存在但没有设置过期时间","key 已经过期"], ans: 1, explain: "-2 是不存在（含已过期被删），-1 是永不过期。缓存 key 出现 -1 往往是忘了设 EX。" },
      { code: "要实时更新一次 Run 的 status 和 step 两个字段，其他字段不动，用哪种结构？", opts: ["String 存整个 JSON","Hash","Set"], ans: 1, explain: "Hash 可以只改单个字段；String 存 JSON 要读出来改完再整体写回，并发时还会互相覆盖。" },
      { code: "ZINCRBY rank 5 a1\nZINCRBY rank 9 a2\nZINCRBY rank 5 a3\nZREVRANGE rank 0 0", opts: ["a1","a2","a3"], ans: 1, explain: "ZREVRANGE 按分数从高到低，取第 0 个，a2 分数最高。" },
    ],
    recall: [
      ["Redis 为什么快？","数据在内存；单线程执行命令没有锁竞争；IO 多路复用同时处理大量连接。"],
      ["Cache-Aside 怎么读、怎么写？","读：先查缓存，未命中查库并回填带 TTL；写：先更新数据库，再删除缓存。"],
      ["5 种基本结构各举一个用途？","String 缓存和计数；Hash 对象字段；List 简单队列；Set 去重；ZSet 排行和延迟任务。"],
    ],
    task: `在今天的 <code>MiniRedis</code> 上加两个命令：① <code>incr(key)</code>，key 不存在时从 0 开始；② <code>expire(key, sec)</code>。然后用它们实现"每个 IP 每分钟最多 5 次"的固定窗口计数：key 为 <code>yoke:rl:{ip}:{分钟数}</code>，第一次 INCR 时 EXPIRE 60。用假时钟验证第 6 次被拒、过了一分钟恢复。交付：代码 + 输出。`,
    ai: "我今天学了 Redis 的数据结构和 Cache-Aside。请你给我 5 个业务场景（比如\"展示每个 Agent 的调用排行\"\"记录一次运行的实时进度\"），让我说用哪种 Redis 结构、key 怎么命名、TTL 设多久。一次给一个场景，我回答后你再点评有没有更好的选择，不要提前给答案。",
  },

  46: {
    goal: "能区分缓存穿透、击穿、雪崩并给出对应方案，说清\"先更新库再删缓存\"为什么是默认选择",
    why: "缓存三兄弟和缓存一致性是 Redis 面试出现频率最高的题；Agent 详情、模型配置被高频读取，处理不好会把数据库打挂",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>穿透</td><td>查一个<b>根本不存在</b>的数据，缓存永远没有，每次都打到数据库</td></tr>
<tr><td>击穿</td><td>一个<b>热点 key 刚好过期</b>，瞬间大量请求同时去查库</td></tr>
<tr><td>雪崩</td><td><b>大批 key 同时过期</b>或 Redis 整个挂了，流量全部压到数据库</td></tr>
<tr><td>布隆过滤器</td><td>用很少内存判断"一定不存在 / 可能存在"的数据结构，挡掉非法 id</td></tr>
<tr><td>singleflight</td><td>同一个 key 的并发请求只放一个去执行，其他等它的结果，前端类比：缓存同一个进行中的 Promise</td></tr>
<tr><td>延迟双删</td><td>改库后删一次缓存，过几百毫秒再删一次，兜住并发读回填的旧值</td></tr>
</table>
<p><b>结论</b>：三个问题的共同点是"缓存没挡住，流量直接压到数据库"，区别在<b>没挡住的原因</b>：穿透是数据不存在，击穿是单个热点过期，雪崩是大面积失效。对应方案分别是：<b>空值缓存 + 布隆过滤器</b>、<b>互斥锁 / 逻辑过期</b>、<b>随机 TTL + 高可用 + 限流降级</b>。</p>
<p><b>1. 三个问题对照表</b></p>
<table>
<tr><th></th><th>现象</th><th>方案</th><th>今天代码里的效果</th></tr>
<tr><td>穿透</td><td>有人拿 id=-1、随机 UUID 刷接口</td><td>① 空值缓存（短 TTL，如 60 秒）② 布隆过滤器先判断 id 是否可能存在 ③ 参数校验 + 限流</td><td>100 次请求查库从 100 次降到 1 次</td></tr>
<tr><td>击穿</td><td>首页热门 Agent 的缓存过期那一刻</td><td>① 互斥锁：只放一个请求查库回填，其他等待后读缓存 ② 逻辑过期：value 里存过期时间，过期了先返回旧值，后台异步刷新 ③ 热点 key 不过期，靠主动更新</td><td>50 个并发查库从 50 次降到 1 次</td></tr>
<tr><td>雪崩</td><td>批量预热时 TTL 全是 300 秒；或 Redis 宕机</td><td>① TTL 加随机抖动 ② Redis 主从 + 哨兵 / 集群 ③ 本地缓存兜底 + 限流 + 降级</td><td>同一秒最多过期从 1000 个降到 25 个</td></tr>
</table>
<p><b>2. 互斥锁为什么要"双重检查"</b>：拿到锁之后先再查一次缓存。因为你在排队等锁的时候，前一个人已经查完库回填了，不检查就会再查一次库。单进程里用 <code>asyncio.Lock</code>（今天的代码）；多台机器时换成 Redis 分布式锁（明天讲）。这个模式在前端也有：并发请求同一个接口时，把进行中的 Promise 存进 Map，后来的直接 await 同一个 Promise。</p>
<p><b>3. 缓存和数据库的一致性</b>：更新数据时，缓存怎么办？四种组合里只有一种是默认推荐：</p>
<table>
<tr><th>做法</th><th>问题</th></tr>
<tr><td>先更新缓存，再更新库</td><td>库更新失败，缓存里是脏数据</td></tr>
<tr><td>先更新库，再更新缓存</td><td>两个并发写，可能后写的库值配上先写的缓存值；而且写了的缓存不一定有人读</td></tr>
<tr><td>先删缓存，再更新库</td><td>删完、改库之前，有读请求把<b>旧值</b>读出来又回填进缓存，脏数据一直留到过期</td></tr>
<tr><td><b>先更新库，再删缓存</b></td><td>出问题需要"读请求在改库前读到旧值，并且在删缓存之后才回填"，窗口非常小；再加 TTL 兜底</td></tr>
</table>
<ul>
<li>删缓存失败怎么办：重试；或者把删除动作发到消息队列；更稳的做法是订阅数据库变更日志（MySQL 用 Canal 读 binlog，PostgreSQL 用逻辑复制 / Debezium）统一删缓存。</li>
<li><b>延迟双删</b>：改库 → 删缓存 → 等 500ms → 再删一次，进一步缩小窗口，代价是多一次删除。</li>
<li>要强一致就别用缓存，或者读写都加锁，代价是性能。面试时要说出"最终一致 + TTL 兜底"这个取舍。</li>
</ul>
<p><b>4. 真实写法参考</b></p>
<pre># 空值缓存：查不到也写一个占位，TTL 短
await r.set(key, "__null__", ex=60)

# 互斥锁防击穿（多机版）：SET NX PX 抢锁，抢不到就短暂等待后重读缓存
if await r.set(f"lock:{key}", token, nx=True, px=3000):
    try:
        row = await repo.get(agent_id)
        await r.set(key, json.dumps(row), ex=300 + random.randint(0, 60))   # 顺带加随机 TTL
    finally:
        await release_lock(f"lock:{key}", token)                            # 明天讲安全释放
else:
    await asyncio.sleep(0.05)
    return await get_agent(agent_id)</pre>
<p><b>在 YokeAgent 里</b>：Agent 详情接口用空值缓存防止有人拿随机 id 刷；首页"热门 Agent"列表用逻辑过期，永远先返回旧值；修改 Agent 配置时先更新 PostgreSQL 再删缓存，删除失败写日志并重试。</p>
<p><b>面试这样答：</b>穿透是查不存在的数据，用空值缓存加布隆过滤器和参数校验；击穿是热点 key 过期瞬间并发查库，用互斥锁只放一个请求回源、拿锁后双重检查，或者用逻辑过期异步刷新；雪崩是大量 key 同时失效或 Redis 宕机，用随机 TTL、Redis 高可用、本地缓存和限流降级。一致性方面我默认先更新数据库再删除缓存，配合 TTL 兜底，删除失败走重试或订阅 binlog 异步删除，接受短暂的最终一致。</p>`,
    code: { file: "day46_cache_problems.py", verified: true, src: "# 缓存三大问题的模拟：穿透（空值缓存）、击穿（互斥锁 / singleflight）、雪崩（随机 TTL）\nimport asyncio\nimport random\n\nNULL = \"__null__\"  # 空值占位：数据库里也没有的 key，缓存一个特殊值\ndb_hits = {\"n\": 0}\nDB = {\"a1\": \"客服助手\"}\n\n\nasync def query_db(key: str) -> str | None:\n    db_hits[\"n\"] += 1\n    await asyncio.sleep(0.01)  # 模拟一次 10ms 的慢查询\n    return DB.get(key)\n\n\nasync def get_no_protect(cache: dict, key: str) -> str | None:\n    if key in cache:\n        return cache[key]\n    val = await query_db(key)\n    if val is not None:  # 查不到就不缓存 → 每次都打到库\n        cache[key] = val\n    return val\n\n\nasync def get_protected(cache: dict, locks: dict, key: str) -> str | None:\n    if key in cache:\n        return None if cache[key] == NULL else cache[key]\n    lock = locks.setdefault(key, asyncio.Lock())\n    async with lock:  # 同一个 key 只放一个请求去查库\n        if key in cache:  # 双重检查：排队进来时别人可能已经回填了\n            return None if cache[key] == NULL else cache[key]\n        val = await query_db(key)\n        cache[key] = NULL if val is None else val  # 真实项目里空值 TTL 要短，如 60 秒\n        return val\n\n\nasync def main() -> None:\n    # 1. 穿透：有人拿不存在的 id 刷接口 100 次\n    db_hits[\"n\"] = 0\n    cache: dict = {}\n    for _ in range(100):\n        await get_no_protect(cache, \"not-exist\")\n    print(\"穿透-无保护 查库次数:\", db_hits[\"n\"])\n    db_hits[\"n\"] = 0\n    cache, locks = {}, {}\n    for _ in range(100):\n        await get_protected(cache, locks, \"not-exist\")\n    print(\"穿透-空值缓存 查库次数:\", db_hits[\"n\"])\n\n    # 2. 击穿：热点 key 刚过期，50 个请求同时到达\n    db_hits[\"n\"] = 0\n    await asyncio.gather(*(get_no_protect({}, \"a1\") for _ in range(50)))\n    print(\"击穿-无保护 查库次数:\", db_hits[\"n\"])\n    db_hits[\"n\"] = 0\n    cache, locks = {}, {}\n    results = await asyncio.gather(*(get_protected(cache, locks, \"a1\") for _ in range(50)))\n    print(\"击穿-互斥锁 查库次数:\", db_hits[\"n\"], \"结果都一致:\", set(results) == {\"客服助手\"})\n\n    # 3. 雪崩：1000 个 key 在同一时刻写入缓存\n    rng = random.Random(42)  # 固定种子，输出可复现\n    same = [300 for _ in range(1000)]\n    jitter = [300 + rng.randint(0, 60) for _ in range(1000)]\n    worst = lambda ttls: max(ttls.count(t) for t in set(ttls))\n    print(\"雪崩-固定 TTL 同一秒最多过期:\", worst(same))\n    print(\"雪崩-随机 TTL 同一秒最多过期:\", worst(jitter), \"过期时间范围:\", min(jitter), \"~\", max(jitter))\n\n\nasyncio.run(main())", run: "python day46_cache_problems.py", output: "穿透-无保护 查库次数: 100\n穿透-空值缓存 查库次数: 1\n击穿-无保护 查库次数: 50\n击穿-互斥锁 查库次数: 1 结果都一致: True\n雪崩-固定 TTL 同一秒最多过期: 1000\n雪崩-随机 TTL 同一秒最多过期: 25 过期时间范围: 300 ~ 360" },
    quiz: [
      { code: "# 运行今天的代码\nfor _ in range(100):\n    await get_protected(cache, locks, \"not-exist\")\nprint(\"查库次数:\", db_hits[\"n\"])", opts: ["查库次数: 100","查库次数: 1","查库次数: 0"], ans: 1, explain: "第一次查库发现不存在，写入空值占位 __null__，后面 99 次都命中占位。" },
      { code: "热门 Agent 的缓存过期，同一瞬间来了 50 个请求，这属于？", opts: ["穿透","击穿","雪崩"], ans: 1, explain: "单个热点 key 过期导致的并发回源叫击穿。大量 key 一起失效才是雪崩。" },
      { code: "更新 Agent 名称时，哪种顺序最不容易出现长期脏数据？", opts: ["先删缓存，再更新数据库","先更新数据库，再删缓存","先更新数据库，再更新缓存"], ans: 1, explain: "先删缓存时，并发读会在改库前把旧值回填；先改库再删缓存，出问题的时间窗口最小，再用 TTL 兜底。" },
      { code: "rng = random.Random(42)\nttls = [300 + rng.randint(0, 60) for _ in range(1000)]\n给 TTL 加随机数主要防的是？", opts: ["穿透","击穿","雪崩"], ans: 2, explain: "随机 TTL 让同一批写入的 key 分散在一分钟内过期，避免同一时刻大面积失效。" },
    ],
    recall: [
      ["穿透、击穿、雪崩的区别和方案？","穿透：数据不存在，用空值缓存 + 布隆过滤器；击穿：热点 key 过期，用互斥锁或逻辑过期；雪崩：大量 key 同时失效或 Redis 挂，用随机 TTL + 高可用 + 限流降级。"],
      ["为什么是先更新数据库再删缓存？","先删缓存会被并发读回填旧值；先改库再删缓存的不一致窗口最小，配合 TTL 和删除重试做到最终一致。"],
      ["互斥锁防击穿为什么要双重检查？","排队等锁期间别人可能已经回填了缓存，拿到锁后再查一次缓存，避免重复查库。"],
    ],
    task: `把今天代码里的击穿方案改成<b>逻辑过期</b>：缓存 value 存 <code>{"data": ..., "expire_at": 时间}</code>，用假时钟，过期后第一个请求返回旧值并启动一个后台任务刷新（<code>asyncio.create_task</code>），其他请求也直接返回旧值。验证：50 个并发请求全部立即拿到数据，查库只有 1 次，刷新完成后再读拿到新值。交付：代码 + 输出。`,
    ai: "我在准备 Redis 缓存相关的面试。请你扮演面试官，用连环追问的方式考我：从\"缓存穿透怎么办\"开始，根据我的回答一路追问到布隆过滤器的误判、空值缓存的副作用、先更新库再删缓存仍然可能不一致的具体时序。每次只问一个问题，我答完你再指出不严谨的地方，不要直接给标准答案。",
  },

  47: {
    goal: "会用 SET NX PX 加锁、用 Lua 校验持有者再释放，能手写令牌桶并说清几种限流算法的差别",
    why: "分布式锁和限流是\"高并发\"面试的必考题；YokeAgent 要防止同一个 Run 被两个 Worker 同时执行，还要给登录和模型调用限流",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>分布式锁</td><td>多台机器、多个进程之间的互斥锁，同一时间只有一个能拿到</td></tr>
<tr><td>SET NX PX</td><td>key 不存在才写入（NX），并设置毫秒级过期（PX），一条命令完成，是原子的</td></tr>
<tr><td>Lua 脚本</td><td>Redis 会把整段脚本当一条命令执行，中间不会插入别的命令，用来实现"先判断再删除"</td></tr>
<tr><td>看门狗 watchdog</td><td>持有锁的进程定时给锁续期，任务没做完锁就不会过期（Redisson 的做法）</td></tr>
<tr><td>令牌桶</td><td>桶里按固定速度放令牌，请求拿到令牌才放行，允许一定突发</td></tr>
<tr><td>429</td><td>HTTP Too Many Requests，限流时返回，配合 Retry-After 头告诉客户端多久后再试</td></tr>
</table>
<p><b>结论</b>：加锁用 <code>SET key 随机token NX PX 30000</code> 一条命令；释放时<b>必须先确认锁还是自己的再删</b>，这个"判断 + 删除"要用 Lua 保证原子。限流按需求选：固定窗口最简单，滑动窗口更准，令牌桶允许突发且最常用于 API。</p>
<p><b>1. 加锁为什么要一条命令</b>：老写法 <code>SETNX key 1</code> 之后再 <code>EXPIRE key 30</code>，两条命令之间进程崩了，锁永远不过期，所有人都拿不到。<code>SET ... NX PX</code> 一步完成。</p>
<p><b>2. 释放为什么要校验 token</b>：今天代码演示的就是这个时序：</p>
<ol>
<li>A 加锁，过期时间 3 秒。</li>
<li>A 因为 GC、慢查询卡了 3.5 秒，锁自动过期。</li>
<li>B 加锁成功，开始干活。</li>
<li>A 醒来执行 <code>DEL</code>，删掉的其实是 <b>B 的锁</b>，C 又能进来，互斥失效。</li>
</ol>
<p>所以加锁时 value 存一个只有自己知道的随机 token，释放时比对：</p>
<pre>-- release.lua：KEYS[1] 是锁名，ARGV[1] 是自己的 token
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end</pre>
<pre>import secrets
token = secrets.token_hex(16)
if await r.set("lock:run:r1", token, nx=True, px=30_000):
    try:
        await execute_run("r1")
    finally:
        await r.eval(RELEASE_LUA, 1, "lock:run:r1", token)</pre>
<p>先 GET 再 DEL 分两条命令发，中间锁可能刚好过期又被别人拿走，所以必须放进 Lua。</p>
<p><b>3. 锁过期了任务还没做完怎么办</b></p>
<ul>
<li><b>续期</b>：起一个后台协程每 10 秒检查一次，锁还是自己的就 <code>PEXPIRE</code> 续到 30 秒（看门狗）。</li>
<li><b>fencing token</b>：每次加锁拿一个递增编号，写数据库时带上，数据库只接受比上次大的编号。这才是真正安全的做法，因为续期也挡不住长时间卡顿。</li>
<li><b>Redlock</b>：向 5 个独立 Redis 加锁，过半成功才算成功。争议很大（依赖时钟），面试知道这个争议即可。要求强一致的锁用 etcd / ZooKeeper，或者直接用数据库行锁和条件更新。</li>
</ul>
<p><b>4. 限流算法对照</b></p>
<table>
<tr><th>算法</th><th>做法</th><th>优点</th><th>缺点</th></tr>
<tr><td>固定窗口</td><td>INCR key:分钟数，第一次 EXPIRE 60</td><td>最简单</td><td>窗口边界可以放过 2 倍流量（59 秒 5 次 + 61 秒 5 次）</td></tr>
<tr><td>滑动窗口日志</td><td>ZSet 存每次请求的时间戳，ZREMRANGEBYSCORE 删掉一分钟前的，再 ZCARD</td><td>精确</td><td>每个请求存一条，内存大</td></tr>
<tr><td>令牌桶</td><td>按速度补令牌，有令牌才放行</td><td>允许短时突发，平均速率可控</td><td>要存"剩余令牌 + 上次时间"，需 Lua 保证原子</td></tr>
<tr><td>漏桶</td><td>请求进桶，按固定速度流出</td><td>输出最平滑</td><td>不允许突发，排队有延迟</td></tr>
</table>
<p>令牌桶在 Redis 里的实现：用 Hash 存 <code>tokens</code> 和 <code>ts</code>，Lua 脚本里读出来、按经过时间补令牌、判断并扣减、写回，整个过程原子执行。今天的 Python 版就是这段 Lua 的逻辑。</p>
<p><b>5. 限流维度</b>：登录按 IP + 用户名；API 按租户 + 接口；调大模型按租户的 Token 配额。超限返回 429 和 <code>Retry-After</code>，前端拿到后提示"请稍后再试"并禁用按钮。</p>
<p><b>在 YokeAgent 里</b>：同一个 Run 只能被一个 Worker 执行，用 <code>lock:run:{id}</code>；但最终防重靠数据库的条件更新（第 55 天），锁只是减少冲突。登录接口每分钟 5 次（M7 验收标准），第 28 周会用令牌桶给模型 API 做限流。</p>
<p><b>面试这样答：</b>Redis 分布式锁用 SET key token NX PX 一条命令加锁，token 是随机值；释放时用 Lua 脚本先比对 token 再删除，防止锁过期后误删别人的锁。任务可能超过锁的过期时间，我会用看门狗续期，关键写操作再配合 fencing token 或数据库条件更新兜底。限流我常用令牌桶，Redis 里用 Hash 存剩余令牌和上次时间，Lua 脚本原子地补充和扣减，超限返回 429 加 Retry-After。</p>`,
    code: { file: "day47_lock_ratelimit.py", verified: true, src: "# 分布式锁（SET NX PX + 校验 token 再删）与令牌桶限流，用假时钟模拟 Redis 语义\nclass FakeRedis:\n    def __init__(self) -> None:\n        self.now_ms = 0\n        self.kv: dict[str, tuple[str, int]] = {}  # key -> (value, 过期时间毫秒)\n\n    def _get(self, key: str) -> str | None:\n        item = self.kv.get(key)\n        if item and self.now_ms >= item[1]:\n            del self.kv[key]\n            return None\n        return item[0] if item else None\n\n    def set_nx_px(self, key: str, val: str, px: int) -> bool:\n        # 对应 SET key val NX PX 30000：不存在才写，并且一步带上过期时间\n        if self._get(key) is not None:\n            return False\n        self.kv[key] = (val, self.now_ms + px)\n        return True\n\n    def delete(self, key: str) -> None:\n        self.kv.pop(key, None)\n\n    def release_if_owner(self, key: str, token: str) -> bool:\n        # 对应 Lua：if get(key) == token then del(key)；Redis 单线程执行整段脚本，是原子的\n        if self._get(key) == token:\n            del self.kv[key]\n            return True\n        return False\n\n\nr = FakeRedis()\nKEY = \"lock:run:r1\"\nprint(\"A 加锁:\", r.set_nx_px(KEY, \"token-A\", px=3000))\nprint(\"B 加锁:\", r.set_nx_px(KEY, \"token-B\", px=3000))\nr.now_ms += 3500  # A 卡顿 3.5 秒（GC / 慢查询），锁已自动过期\nprint(\"A 卡顿后 B 再加锁:\", r.set_nx_px(KEY, \"token-B\", px=3000))\nprint(\"A 用 Lua 释放:\", r.release_if_owner(KEY, \"token-A\"), \"当前持有者:\", r._get(KEY))\nr.delete(KEY)  # 错误示范：A 直接 DEL，不看是谁的锁\nprint(\"A 直接 DEL 后当前持有者:\", r._get(KEY), \"← B 的锁被误删了\")\n\n\nclass TokenBucket:\n    \"\"\"容量 capacity，每秒补充 rate 个令牌；Redis 版用 Lua 把\"算余量 + 扣减\"做成原子操作\"\"\"\n\n    def __init__(self, capacity: int, rate: float) -> None:\n        self.capacity, self.rate = capacity, rate\n        self.buckets: dict[str, tuple[float, float]] = {}  # key -> (剩余令牌, 上次时间)\n\n    def allow(self, key: str, now: float) -> bool:\n        tokens, last = self.buckets.get(key, (self.capacity, now))\n        tokens = min(self.capacity, tokens + (now - last) * self.rate)  # 按经过的时间补令牌\n        ok = tokens >= 1\n        self.buckets[key] = (tokens - 1 if ok else tokens, now)\n        return ok\n\n\nlogin = TokenBucket(capacity=5, rate=5 / 60)  # 登录：每分钟 5 次\ncodes = [\"200\" if login.allow(\"login:1.2.3.4\", now=0) else \"429\" for _ in range(7)]\nprint(\"第 0 秒连发 7 次:\", \" \".join(codes))\nprint(\"第 6 秒:\", \"200\" if login.allow(\"login:1.2.3.4\", now=6) else \"429\")\nprint(\"第 12 秒:\", \"200\" if login.allow(\"login:1.2.3.4\", now=12) else \"429\")\nprint(\"另一个 IP:\", \"200\" if login.allow(\"login:5.6.7.8\", now=12) else \"429\")", run: "python day47_lock_ratelimit.py", output: "A 加锁: True\nB 加锁: False\nA 卡顿后 B 再加锁: True\nA 用 Lua 释放: False 当前持有者: token-B\nA 直接 DEL 后当前持有者: None ← B 的锁被误删了\n第 0 秒连发 7 次: 200 200 200 200 200 429 429\n第 6 秒: 429\n第 12 秒: 200\n另一个 IP: 200" },
    quiz: [
      { code: "# A 的锁已过期，B 刚拿到锁\nr.release_if_owner(KEY, \"token-A\")\nprint(r._get(KEY))", opts: ["None","token-A","token-B"], ans: 2, explain: "Lua 版释放先比对 token，A 的 token 对不上，不删，锁还是 B 的。" },
      { code: "# 容量 5、每秒补 5/60 个令牌，第 0 秒连发 7 次\n[\"200\" if login.allow(ip, now=0) else \"429\" for _ in range(7)]", opts: ["7 个 200","5 个 200，2 个 429","1 个 200，6 个 429"], ans: 1, explain: "桶一开始是满的，有 5 个令牌，允许突发 5 次，之后没有令牌就返回 429。" },
      { code: "下面哪种加锁写法有问题？", opts: ["SET lock token NX PX 30000","SETNX lock 1 后再 EXPIRE lock 30","SET lock token NX EX 30"], ans: 1, explain: "两条命令之间崩溃，锁就永远不会过期。另外两种都是一条命令原子完成。" },
      { code: "固定窗口限流\"每分钟 5 次\"，最坏情况下 2 秒内能放过多少次请求？", opts: ["5 次","10 次","无限次"], ans: 1, explain: "第 59 秒 5 次 + 下一分钟第 0 秒 5 次，窗口边界会放过 2 倍流量，这是固定窗口的缺陷。" },
    ],
    recall: [
      ["Redis 分布式锁怎么加、怎么释放？","加：SET key 随机token NX PX 毫秒，一条命令原子完成；释放：Lua 脚本先比对 token 再 DEL，防止误删别人的锁。"],
      ["锁过期了业务还没执行完怎么办？","看门狗定时续期；关键写操作用 fencing token 或数据库条件更新兜底；强一致需求用 etcd / ZooKeeper。"],
      ["令牌桶和固定窗口的区别？","固定窗口按时间段计数，边界可放过 2 倍流量；令牌桶按速率补令牌，允许有上限的突发，平均速率可控。"],
    ],
    task: `用 ZSet 的思路实现<b>滑动窗口日志</b>限流：用一个 list 存每次请求的时间戳（模拟 ZADD），每次请求先删掉 60 秒前的（模拟 ZREMRANGEBYSCORE），再看数量是否小于 5。用假时钟跑这组时间点：0、10、20、30、40、50、59、61、71，打印每次是 200 还是 429，并和固定窗口的结果对比，写一句话说明差别。交付：代码 + 两种算法的输出对比。`,
    ai: "我今天学了 Redis 分布式锁和限流。请你出 3 道场景题考我：1) 一个定时任务部署了 3 个实例，怎么保证只执行一次；2) 锁的过期时间设多少、设短设长各有什么问题；3) 给大模型 API 按租户限流该用哪种算法。一次只问一题，我回答后你指出漏洞并追问一层，不要直接给答案。",
  },

  48: {
    goal: "项目日 M7：给 YokeAgent 加上注册登录、JWT 鉴权、管理员 / 成员角色、多租户隔离，用 Redis 做缓存和登录限流",
    why: "从这周起 YokeAgent 不再是\"谁都能调\"的接口，鉴权 + 租户隔离 + 限流是企业级平台的门槛，也是简历上\"企业级\"三个字的底气",
    theory: `
<p>今天是<b>项目日（3 小时）</b>。目标是 <b>M7：用户、JWT 与 RBAC</b>。技术栈：FastAPI + pyjwt + argon2 / bcrypt + Redis。下面 7 步按顺序做，每步都能单独提交一次。</p>
<p><b>第 1 步：建表和迁移（25 分钟）</b></p>
<pre>tenants(id, name, created_at)
users(id, tenant_id FK, email UNIQUE, password_hash, role CHECK (role IN ('admin','member')), created_at)
-- agents / tasks / runs 表都已经有 tenant_id，没有就补一个迁移，并建 (tenant_id, id) 联合索引</pre>
<p>用 Alembic 生成迁移并 upgrade / downgrade 各跑一遍。<b>坑</b>：给已有数据的表加 NOT NULL 的 tenant_id，要先加可空列、回填默认租户、再改成 NOT NULL。</p>
<p><b>第 2 步：密码哈希（20 分钟）</b></p>
<pre>from pwdlib import PasswordHash          # uv add "pwdlib[argon2]"
password_hash = PasswordHash.recommended()  # 默认 argon2
hashed = password_hash.hash("明文密码")
ok = password_hash.verify("明文密码", hashed)</pre>
<p><b>验收点</b>：数据库里看不到明文。<b>坑</b>：登录失败统一返回"用户名或密码错误"，不要分别提示"用户不存在"和"密码错误"，否则可以被用来枚举账号。</p>
<p><b>第 3 步：签发和校验 JWT（30 分钟）</b></p>
<ul>
<li><code>POST /auth/register</code>：创建租户和第一个 admin 用户；<code>POST /auth/login</code>：校验密码，返回 access token（15 分钟），payload 放 <code>sub / tid / role / exp</code>。</li>
<li><code>current_user</code> 依赖：<code>jwt.decode(token, SECRET, algorithms=["HS256"])</code>，捕获 <code>jwt.PyJWTError</code> 返回 401。</li>
<li>secret 从环境变量 <code>JWT_SECRET</code> 读，启动时长度不足 32 字节就报错退出。</li>
</ul>
<p><b>第 4 步：RBAC（20 分钟）</b>：写 <code>require_perm("agent:delete")</code> 依赖工厂，admin 有全部权限，member 只能读写自己租户的 Agent、不能删除、不能管理用户。</p>
<p><b>第 5 步：租户隔离放在 repository 层（30 分钟）</b></p>
<pre>class AgentRepo:
    def __init__(self, session: AsyncSession, tenant_id: str):
        self.s, self.tid = session, tenant_id
    async def get(self, agent_id: str) -> Agent | None:
        stmt = select(Agent).where(Agent.id == agent_id, Agent.tenant_id == self.tid)
        return await self.s.scalar(stmt)

def get_agent_repo(user = Depends(current_user), session = Depends(get_session)) -> AgentRepo:
    return AgentRepo(session, user["tid"])      # 路由拿到的 repo 已经绑定了租户</pre>
<p>这就是 M7 面试讲法里说的"统一加 tenant_id 条件，避免某个接口漏写"。跨租户访问返回 404。</p>
<p><b>第 6 步：Redis 缓存 Agent 详情（25 分钟）</b>：docker compose 加一个 <code>redis:7-alpine</code> 服务。详情接口走 Cache-Aside，key 为 <code>yoke:agent:{tenant_id}:{id}</code>（<b>key 里带租户</b>，防止缓存层串数据），TTL 300 秒加随机抖动；修改和删除接口<b>先提交事务再删缓存</b>。</p>
<p><b>第 7 步：登录限流 + 测试（30 分钟）</b></p>
<ul>
<li>登录接口按 IP（加上用户名更好）每分钟 5 次：<code>INCR yoke:rl:login:{ip}</code>，返回值为 1 时 <code>EXPIRE 60</code>，大于 5 返回 429 和 <code>Retry-After</code>。</li>
<li>测试至少覆盖：无 token 401、伪造 token 401、member 删除 403、跨租户读 404、修改后缓存失效、第 6 次登录 429。测试里 Redis 用 fakeredis 或依赖覆盖（<code>app.dependency_overrides</code>）换成内存实现。</li>
</ul>
<p>下面的代码是整个闭环的<b>最小可运行版本</b>（内存代替 PostgreSQL 和 Redis），先跑通它理解流程，再搬进你的分层结构里。</p>
<p><b>常见坑汇总</b>：algorithms 参数没写；把 tenant_id 从请求体里取；缓存 key 不带租户；改库后删缓存写在事务提交之前（事务回滚了缓存却删了，问题不大；反过来先删缓存再提交，期间的读会回填旧值）；限流 key 忘了设过期，用户被永久锁死。</p>`,
    code: { file: "day48_m7_auth.py", verified: true, deps: ["fastapi==0.167.0","httpx==0.29.0","pyjwt==2.15.1","pydantic==2.14.4"], src: "# M7 最小闭环：登录签 JWT → 依赖注入取当前用户 → 租户隔离 → 登录限流 429 → 详情缓存与失效\nimport hashlib, os, time, warnings\nwarnings.filterwarnings(\"ignore\", message=\".*httpx2\")  # 屏蔽 TestClient 的弃用提示\nimport jwt\nfrom fastapi import Depends, FastAPI, HTTPException, Request\nfrom fastapi.security import OAuth2PasswordBearer\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel\n\nSECRET = \"dev-only-secret-change-me-32-bytes!\"  # 真实项目：os.environ[\"JWT_SECRET\"]\ndef hash_pw(pw: str, salt: bytes) -> bytes:  # 演示用标准库 scrypt，项目里用 argon2 / bcrypt\n    return hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1)\nSALT = os.urandom(16)\nUSERS = {\"alice\": {\"id\": \"u1\", \"tid\": \"acme\", \"role\": \"member\", \"pw\": hash_pw(\"pw-alice\", SALT)},\n         \"eve\": {\"id\": \"u9\", \"tid\": \"globex\", \"role\": \"admin\", \"pw\": hash_pw(\"pw-eve\", SALT)}}\nAGENTS = {\"a1\": {\"tid\": \"acme\", \"name\": \"客服助手\"}}\nCACHE: dict[str, dict] = {}       # 代替 Redis；key = agent:{id}\nLOGIN_HITS: dict[str, int] = {}   # 代替 Redis INCR + EXPIRE 60 的固定窗口计数\napp = FastAPI()\noauth2 = OAuth2PasswordBearer(tokenUrl=\"/login\")\n\nclass Login(BaseModel):\n    username: str\n    password: str\n\n@app.post(\"/login\")\ndef login(body: Login, request: Request):\n    ip = request.client.host\n    LOGIN_HITS[ip] = LOGIN_HITS.get(ip, 0) + 1\n    if LOGIN_HITS[ip] > 5:\n        raise HTTPException(429, \"登录太频繁，请 1 分钟后再试\")\n    u = USERS.get(body.username)\n    if not u or u[\"pw\"] != hash_pw(body.password, SALT):\n        raise HTTPException(401, \"用户名或密码错误\")  # 不区分\"用户不存在\"和\"密码错\"\n    claims = {\"sub\": u[\"id\"], \"tid\": u[\"tid\"], \"role\": u[\"role\"], \"exp\": int(time.time()) + 900}\n    return {\"access_token\": jwt.encode(claims, SECRET, algorithm=\"HS256\")}\n\ndef current_user(token: str = Depends(oauth2)) -> dict:\n    try:\n        return jwt.decode(token, SECRET, algorithms=[\"HS256\"])  # algorithms 必须显式写\n    except jwt.PyJWTError:\n        raise HTTPException(401, \"token 无效或已过期\")\n\n@app.get(\"/agents/{aid}\")\ndef get_agent(aid: str, user: dict = Depends(current_user)):\n    hit = f\"agent:{aid}\" in CACHE\n    row = CACHE.get(f\"agent:{aid}\") or AGENTS.get(aid)\n    if not row or row[\"tid\"] != user[\"tid\"]:\n        raise HTTPException(404, \"Agent 不存在\")  # 跨租户也返回 404\n    CACHE[f\"agent:{aid}\"] = row\n    return {\"name\": row[\"name\"], \"cache_hit\": hit}\n\n@app.patch(\"/agents/{aid}\")\ndef rename(aid: str, name: str, user: dict = Depends(current_user)):\n    get_agent(aid, user)\n    AGENTS[aid] = {**AGENTS[aid], \"name\": name}\n    CACHE.pop(f\"agent:{aid}\", None)  # 先更新库，再删缓存\n    return {\"ok\": True}\n\nc = TestClient(app)\ntok = lambda u, p: c.post(\"/login\", json={\"username\": u, \"password\": p}).json()[\"access_token\"]\nalice, eve = {\"Authorization\": f\"Bearer {tok('alice', 'pw-alice')}\"}, {\"Authorization\": f\"Bearer {tok('eve', 'pw-eve')}\"}\nprint(\"无 token:\", c.get(\"/agents/a1\").status_code)\nprint(\"伪造 token:\", c.get(\"/agents/a1\", headers={\"Authorization\": \"Bearer x.y.z\"}).status_code)\nprint(\"alice 读 a1:\", c.get(\"/agents/a1\", headers=alice).json())\nprint(\"alice 再读 a1:\", c.get(\"/agents/a1\", headers=alice).json())\nprint(\"eve 跨租户读 a1:\", c.get(\"/agents/a1\", headers=eve).status_code)\nc.patch(\"/agents/a1\", params={\"name\": \"售后助手\"}, headers=alice)\nprint(\"改名后缓存还在吗:\", \"agent:a1\" in CACHE, \"再读:\", c.get(\"/agents/a1\", headers=alice).json()[\"name\"])\ncodes = [c.post(\"/login\", json={\"username\": \"alice\", \"password\": \"wrong\"}).status_code for _ in range(4)]\nprint(\"又登录 4 次（前面已登录 2 次）:\", codes)", run: "uv run --with fastapi==0.167.0 --with httpx==0.29.0 --with pyjwt==2.15.1 --with pydantic==2.14.4 python day48_m7_auth.py", output: "无 token: 401\n伪造 token: 401\nalice 读 a1: {'name': '客服助手', 'cache_hit': False}\nalice 再读 a1: {'name': '客服助手', 'cache_hit': True}\neve 跨租户读 a1: 404\n改名后缓存还在吗: False 再读: 售后助手\n又登录 4 次（前面已登录 2 次）: [401, 401, 401, 429]" },
    quiz: [
      { code: "# 运行今天的代码，eve 属于 globex，a1 属于 acme\nc.get(\"/agents/a1\", headers=eve).status_code", opts: ["200","403","404"], ans: 2, explain: "租户不匹配时按\"不存在\"处理，返回 404，不暴露 a1 存在。" },
      { code: "同一个 IP 已经登录过 2 次，又连续登录 4 次（密码错误），返回码依次是？", opts: ["[401, 401, 401, 401]","[401, 401, 401, 429]","[429, 429, 429, 429]"], ans: 1, explain: "每分钟限 5 次，前面 2 次 + 这 3 次 = 5 次都放行（密码错返回 401），第 6 次触发 429。" },
      { code: "Agent 详情的缓存 key 应该怎么设计？", opts: ["yoke:agent:{id}","yoke:agent:{tenant_id}:{id}","agent"], ans: 1, explain: "key 带上租户，缓存层也做隔离；即使 id 撞了或者校验漏了，也不会把别家的数据返回出去。" },
    ],
    recall: [
      ["M7 里多租户隔离放在哪一层，为什么？","repository 层：依赖注入时把 token 里的 tenant_id 绑定进 repo，所有查询自动带条件，避免某个接口漏写导致越权。"],
      ["登录限流怎么实现？","Redis INCR 计数，第一次时 EXPIRE 60，超过 5 次返回 429 和 Retry-After；key 按 IP + 用户名。"],
    ],
    task: `按上面 7 步完成 M7，提交到 YokeAgent 仓库，并在 README 加一节"鉴权与租户隔离"说明设计。<b>验收标准</b>（和"项目"页一致）：① 密码用 bcrypt / argon2 哈希存储；② 成员只能看到自己租户的数据（有测试证明）；③ 登录接口每分钟限 5 次，超过返回 429；④ Agent 详情走 Redis 缓存，修改后缓存失效。跑一遍 <code>uv run pytest -q</code> 截图。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 的 M7：JWT 鉴权、RBAC、多租户隔离、Redis 缓存和登录限流。下面是我的关键代码（粘贴 current_user、require_perm、AgentRepo 和限流部分）。请按大厂安全 Code Review 的标准，列出你发现的问题和风险等级，只说问题和原因，让我自己改，不要直接给改好的代码。",
  },

  49: {
    goal: "闭卷复盘第 7 周：JWT、RBAC 与多租户、Redis 结构与缓存问题、分布式锁与限流",
    why: "鉴权和 Redis 是后端面试\"数据库与中间件\"环节的主菜；能把 M7 讲清楚，项目深挖时就能接住安全和并发相关的追问",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先闭卷，再看笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出一个请求从带 token 进来到拿到数据的全过程：校验 JWT → 权限检查 → 带 tenant_id 查 repository → 先查 Redis 再查库。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 43～47 天内容，找出白纸上漏掉的点和做错的题。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>数据库与中间件</b> 模拟面试（重点 Redis），时间够再做一轮 <b>Python 后端</b>（重点鉴权）。</li>
<li><b>10 分钟</b>：错题写进错题本，补完 M7 没做完的验收项。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>43 JWT</td><td>三段结构；签名防篡改不加密；校验顺序；双 token + 黑名单 + token_version</td><td>payload 放敏感信息；decode 不写 algorithms；以为 JWT 能主动失效</td></tr>
<tr><td>44 RBAC 与多租户</td><td>用户 → 角色 → 权限；检查权限码；tenant_id 只从 token 取；repository 统一加条件；RLS 兜底</td><td>信任请求体里的 tenant_id；跨租户返回 403 暴露资源存在</td></tr>
<tr><td>45 Redis 结构</td><td>单线程 + 内存 + IO 多路复用；5 种结构的用途；Cache-Aside；key 命名和 TTL</td><td>缓存不设过期；用 String 存要频繁改字段的对象；大 key</td></tr>
<tr><td>46 缓存问题</td><td>穿透 / 击穿 / 雪崩的原因和方案；先更新库再删缓存；延迟双删</td><td>把击穿和雪崩混为一谈；先删缓存再改库</td></tr>
<tr><td>47 锁与限流</td><td>SET NX PX；Lua 校验 token 再删；看门狗与 fencing token；四种限流算法</td><td>SETNX + EXPIRE 分两步；直接 DEL 误删别人的锁；固定窗口的边界问题</td></tr>
</table>
<h4>怎么判断自己掌握了</h4>
<ul>
<li>能不看资料写出 HS256 签名的三行核心代码（拼接 → HMAC → base64url）。</li>
<li>能画出"锁过期后误删别人的锁"的时序图，并说出 Lua 释放脚本的 4 行。</li>
<li>能用 30 秒讲清穿透、击穿、雪崩，每个给一个方案，不卡壳。</li>
<li>周测 6 题对 5 题以上，错的题能说清为什么。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>数据库与中间件</b>。Redis 题面试官喜欢连环追问，例如"分布式锁 → 过期了怎么办 → 续期还不够怎么办 → Redlock 靠谱吗"。练习时每题先给一句结论，再说方案，最后主动说一个局限，比如"这个方案依赖 TTL，极端情况还是要靠数据库条件更新兜底"。</p>`,
    quiz: [
      { code: "下面哪个字段最不应该放进 JWT 的 payload？", opts: ["sub 用户 id","tid 租户 id","用户的手机号和身份证号"], ans: 2, explain: "payload 只是 base64url 编码，任何拿到 token 的人都能解开看到。" },
      { code: "# 第 43 天代码：把 member 改成 admin 后保留原签名\nverify(fake, now=NOW + 60)", opts: ["返回 claims，role 变成 admin","抛出\"签名不匹配\"","抛出\"token 已过期\""], ans: 1, explain: "签名是对 header.payload 计算的，payload 变了，没有 secret 就算不出匹配的签名。" },
      { code: "成员 A 请求 GET /agents/b1，b1 属于另一个租户，最佳返回？", opts: ["200 并返回数据","403 Forbidden","404 Not Found"], ans: 2, explain: "跨租户按不存在处理，不泄露资源是否存在。" },
      { code: "mini = MiniRedis(clock)\nmini.set(\"k\", \"v\", ex=300)\nclock.now += 301\nprint(mini.ttl(\"k\"))", opts: ["-1","-2","0"], ans: 1, explain: "过期后访问时被惰性删除，key 不存在返回 -2。" },
      { code: "有人用随机 UUID 疯狂请求 /agents/{id}，数据库 CPU 飙高，这是？", opts: ["缓存穿透","缓存击穿","缓存雪崩"], ans: 0, explain: "查询的数据根本不存在，缓存永远挡不住，叫穿透；用空值缓存、布隆过滤器和参数校验。" },
      { code: "释放分布式锁时为什么要用 Lua 脚本？", opts: ["Lua 比 Python 快","让\"比对 token + 删除\"原子执行，中间不会被别的命令插入","Redis 不支持 DEL 命令"], ans: 1, explain: "GET 和 DEL 分两条命令时，中间锁可能过期并被别人拿走，就会误删。" },
    ],
    recall: [
      ["一个带 token 的请求在 YokeAgent 里经过哪些检查？","校验 JWT（算法白名单、签名、exp）→ 权限码检查 → repository 带 tenant_id 查询 → Cache-Aside 先查 Redis 再查库。"],
      ["本周最容易错的 3 个点？","JWT 不加密且难以主动失效；先删缓存再改库会回填旧值；释放锁不校验 token 会误删别人的锁。（写出你自己的版本）"],
    ],
    task: `在 <code>yoke-agent/docs/review/week07.md</code> 写周复盘：① 用自己的话画出（或用文字描述）鉴权 + 缓存的请求链路；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M7 验收标准完成情况，没完成的写原因和补做时间；④ 下周目标（异步任务与部署）。push 到 GitHub。`,
    ai: "你是一位后端面试官，现在对我做\"数据库与中间件 + 鉴权\"方向的模拟面试，时长 20 分钟。范围：JWT 原理与吊销、RBAC 与多租户隔离、Redis 数据结构、缓存穿透/击穿/雪崩与一致性、分布式锁与限流。规则：一次只问一个问题，根据我的回答连环追问 2～3 层；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。",
  },

  50: {
    goal: "能说清为什么要用任务队列，看懂 Broker / Worker / 结果后端的分工，并在 Celery 和 arq 之间做出有理由的选择",
    why: "Agent 一次运行动辄几十秒到几分钟，不能放在 HTTP 请求里同步跑；\"API 只投递、Worker 执行\"是 YokeAgent 的核心架构，也是面试必问的选型题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>任务队列</td><td>把"要做的事"先存起来，由后台进程慢慢做，接口立刻返回</td></tr>
<tr><td>Broker 消息中间人</td><td>存放待执行任务的地方，常用 Redis 或 RabbitMQ</td></tr>
<tr><td>Worker</td><td>常驻的后台进程，从 Broker 取任务执行，可以开多个横向扩展</td></tr>
<tr><td>Result Backend 结果后端</td><td>存任务状态和结果的地方，前端靠它查进度</td></tr>
<tr><td>ack 确认</td><td>Worker 告诉 Broker"这条处理完了，可以删了"；没 ack 的消息会被重新投递</td></tr>
<tr><td>prefetch 预取</td><td>Worker 一次从 Broker 拿几条，拿多了会让长任务排在一个 Worker 上干等</td></tr>
</table>
<p><b>结论</b>：任务队列把"接收请求"和"执行任务"拆开：API 只负责<b>落库 + 投递 + 返回 task_id</b>，执行交给 Worker。这样长任务不阻塞请求、Worker 可以单独扩容、失败可以重试。前端类比：就像把重计算丢给 Web Worker，主线程立刻响应，结果通过 postMessage 回来，只不过这里的"消息通道"是 Redis。</p>
<p><b>1. 什么时候必须上队列</b></p>
<ul>
<li>耗时超过 1～2 秒：调大模型、解析 PDF、跑一次 Agent、生成报告。</li>
<li>可以失败重试的：发邮件、调第三方 Webhook。</li>
<li>要削峰的：瞬间来了 1000 个任务，Worker 按自己的能力慢慢消化。</li>
<li>定时任务：每天凌晨清理过期数据（Celery beat / arq cron）。</li>
</ul>
<p><b>2. 一个任务的完整链路</b></p>
<pre>POST /tasks  →  INSERT tasks(status='pending')  →  投递 task_id 到 Broker  →  返回 202 {task_id}
Worker:  从 Broker 取 task_id → UPDATE status='running' → 执行 → status='succeeded' / 'failed' → ack
前端:    轮询 GET /tasks/{id}，或者订阅 SSE / WebSocket 推送（第 32 周）</pre>
<ul>
<li><b>队列里只放 id</b>，任务详情放数据库。消息越小越好，而且数据库是唯一可信的状态来源。</li>
<li>先落库再投递：投递失败时数据库里有一条 pending 记录，可以用定时任务补投。反过来先投递再落库，Worker 可能取到任务却查不到记录。</li>
<li>接口返回 <b>202 Accepted</b>，表示"收到了，在处理"，比 200 更准确。</li>
</ul>
<p><b>3. 选型对比</b></p>
<table>
<tr><th></th><th>Celery</th><th>arq</th><th>taskiq / Dramatiq</th></tr>
<tr><td>编程模型</td><td>同步为主，async 支持弱</td><td>原生 asyncio</td><td>taskiq 原生 async；Dramatiq 同步</td></tr>
<tr><td>Broker</td><td>RabbitMQ、Redis、SQS 等</td><td>只支持 Redis</td><td>多种</td></tr>
<tr><td>功能</td><td>最全：重试、定时、任务编排（chain / group / chord）、监控 Flower</td><td>精简：重试、延迟、定时、job_id 去重</td><td>介于两者之间</td></tr>
<tr><td>上手成本</td><td>配置项多，坑也多</td><td>一个文件就能跑</td><td>中等</td></tr>
<tr><td>维护状态</td><td>社区大，长期维护</td><td>官方仓库标注为<b>只做维护</b>（maintenance only）</td><td>活跃</td></tr>
</table>
<p><b>YokeAgent 的选择</b>：代码全是 async（FastAPI + SQLAlchemy async + httpx），M8 用 <b>arq</b>，API 最简单、和 asyncio 一致，学习成本最低；但它只做维护，所以把队列调用封装在 <code>TaskQueue</code> 接口后面，以后换 taskiq 或 Celery 只改一个文件。第 27 周做长任务持久化执行时，再对比 Temporal 这类工作流引擎。面试时说清"为什么选、有什么风险、怎么留退路"，比选哪个更重要。</p>
<p><b>4. arq 写法</b></p>
<pre># yoke/worker.py
from arq.connections import RedisSettings

async def run_agent(ctx: dict, task_id: str) -> str:
    db = ctx["db"]                       # on_startup 里创建的连接池
    ...                                  # 状态改 running → 执行 → 改 succeeded
    return "ok"

async def startup(ctx: dict) -> None:
    ctx["db"] = await create_db_pool()

class WorkerSettings:
    functions = [run_agent]
    on_startup = startup
    redis_settings = RedisSettings(host="redis")
    max_jobs = 10          # 单个 Worker 同时跑的任务数
    job_timeout = 600      # 单个任务最长 10 分钟

# API 里投递：_job_id 相同的任务不会重复入队
pool = await create_pool(RedisSettings(host="redis"))
await pool.enqueue_job("run_agent", task_id, _job_id=f"task:{task_id}")
# 启动 Worker：arq yoke.worker.WorkerSettings</pre>
<p><b>5. Celery 写法（对照着看）</b></p>
<pre>app = Celery("yoke", broker="redis://redis:6379/0", backend="redis://redis:6379/1")
app.conf.update(task_acks_late=True, worker_prefetch_multiplier=1)   # 执行完才 ack，一次只取一条

@app.task(bind=True, max_retries=3)
def parse_pdf(self, file_id: str) -> None: ...

parse_pdf.delay("f1")
# 启动：celery -A yoke.celery_app worker -l info --concurrency 4</pre>
<p><b>几个高频坑</b>：① Celery 默认"取到就 ack"，Worker 崩了任务就丢了，要开 <code>acks_late</code>；② 预取太多导致长任务堆在一个 Worker 上，长任务设 prefetch=1；③ Redis 做 Broker 时，未 ack 的消息超过 <code>visibility_timeout</code> 会被重新投递，任务比它长就会被执行两次，所以<b>任务必须幂等</b>（明天讲）。</p>
<p><b>面试这样答：</b>耗时任务我不放在请求里同步执行，而是 API 先落库再投递 task_id，返回 202，Worker 从 Broker 取任务执行并更新状态，前端轮询或订阅推送。选型上 Celery 功能最全、生态大但偏同步、配置复杂；arq 原生 asyncio、只依赖 Redis、非常轻，适合全 async 的 FastAPI 项目，缺点是只做维护。YokeAgent 用 arq，并把队列封装在接口后面方便替换。另外要注意 ack 时机和可见性超时，消息至少投递一次，所以任务必须幂等。</p>`,
    code: { file: "day50_task_queue.py", verified: true, src: "# 用 asyncio.Queue 模拟\"API 投递 → Broker → Worker 执行 → 结果后端\"，看清任务队列的分工\nimport asyncio\nfrom dataclasses import dataclass, field\n\n\n@dataclass\nclass Task:\n    id: str\n    name: str\n    cost: float  # 模拟执行耗时（秒）\n    status: str = \"pending\"\n    result: str | None = None\n    worker: str | None = None\n    log: list[str] = field(default_factory=list)\n\n\nRESULTS: dict[str, Task] = {}  # 结果后端：真实项目里是 Redis / PostgreSQL\n\n\ndef submit(broker: asyncio.Queue, name: str, cost: float) -> dict:\n    \"\"\"API 层只做两件事：落库（这里是 RESULTS）+ 投递，然后立刻返回 task_id\"\"\"\n    task = Task(id=f\"t{len(RESULTS) + 1}\", name=name, cost=cost)\n    RESULTS[task.id] = task\n    broker.put_nowait(task.id)  # 队列里只放 id，任务详情从结果后端读\n    return {\"task_id\": task.id, \"status\": task.status}\n\n\nasync def worker(name: str, broker: asyncio.Queue, done_order: list[str]) -> None:\n    while True:\n        task_id = await broker.get()\n        task = RESULTS[task_id]\n        task.status, task.worker = \"running\", name\n        await asyncio.sleep(task.cost)  # 真实场景：调大模型、解析文档、跑 Agent\n        task.status, task.result = \"succeeded\", f\"{task.name} 完成\"\n        done_order.append(task_id)\n        broker.task_done()  # 相当于 ack：告诉 Broker 这条处理完了\n\n\nasync def main() -> None:\n    broker: asyncio.Queue[str] = asyncio.Queue()\n    print(\"API 返回:\", submit(broker, \"解析 PDF\", 0.06))\n    print(\"API 返回:\", submit(broker, \"生成周报\", 0.02))\n    print(\"API 返回:\", submit(broker, \"跑 Agent\", 0.10))\n    print(\"API 返回:\", submit(broker, \"发通知\", 0.02))\n    print(\"投递后队列长度:\", broker.qsize(), \"t1 状态:\", RESULTS[\"t1\"].status)\n\n    done_order: list[str] = []\n    workers = [asyncio.create_task(worker(f\"w{i}\", broker, done_order)) for i in (1, 2)]\n    await broker.join()  # 等队列里所有任务都 task_done\n    for w in workers:\n        w.cancel()  # Worker 是常驻循环，结束演示时取消\n    await asyncio.gather(*workers, return_exceptions=True)\n\n    print(\"完成顺序:\", done_order)\n    for t in RESULTS.values():\n        print(f\"{t.id} {t.name} {t.status} by {t.worker}\")\n\n\nasyncio.run(main())", run: "python day50_task_queue.py", output: "API 返回: {'task_id': 't1', 'status': 'pending'}\nAPI 返回: {'task_id': 't2', 'status': 'pending'}\nAPI 返回: {'task_id': 't3', 'status': 'pending'}\nAPI 返回: {'task_id': 't4', 'status': 'pending'}\n投递后队列长度: 4 t1 状态: pending\n完成顺序: ['t2', 't1', 't4', 't3']\nt1 解析 PDF succeeded by w1\nt2 生成周报 succeeded by w2\nt3 跑 Agent succeeded by w2\nt4 发通知 succeeded by w1" },
    quiz: [
      { code: "# 运行今天的代码\nprint(submit(broker, \"解析 PDF\", 0.06))\nprint(RESULTS[\"t1\"].status)   # Worker 还没启动", opts: ["running","pending","succeeded"], ans: 1, explain: "API 只落库和投递，立刻返回；Worker 还没取走任务，状态是 pending。" },
      { code: "# 2 个 Worker，任务耗时：t1=0.06 t2=0.02 t3=0.10 t4=0.02\nprint(\"完成顺序:\", done_order)", opts: ["['t1', 't2', 't3', 't4']","['t2', 't1', 't4', 't3']","['t2', 't4', 't1', 't3']"], ans: 1, explain: "w1 拿 t1、w2 拿 t2；w2 在 0.02 做完 t2 后拿 t3（到 0.12 结束）；w1 在 0.06 做完 t1 后拿 t4（到 0.08 结束）。" },
      { code: "项目全部是 async 代码（FastAPI + SQLAlchemy async），只想要重试和延迟任务，又想少写配置，优先考虑？", opts: ["Celery","arq 或 taskiq","自己用 threading 写"], ans: 1, explain: "arq / taskiq 原生 asyncio，配置少；Celery 功能全但偏同步、配置多。" },
      { code: "为什么投递到队列里的通常只是 task_id？", opts: ["Redis 存不下 JSON","消息越小越好，任务详情和状态以数据库为准","为了加密"], ans: 1, explain: "数据库是唯一可信的状态来源；消息只带 id，重投、补投时也不会出现两份数据不一致。" },
    ],
    recall: [
      ["为什么要用任务队列？","把接收请求和执行任务解耦：接口不被长任务阻塞、Worker 可单独扩容、失败可重试、能削峰和做定时任务。"],
      ["Celery 和 arq 怎么选？","Celery 功能最全、Broker 多、生态大，但偏同步、配置复杂；arq 原生 asyncio、只依赖 Redis、轻量，但只做维护。全 async 小团队选 arq 并封装接口留退路。"],
      ["Celery 的 acks_late 是干什么的？","任务执行完才 ack；默认取到就 ack，Worker 崩溃会丢任务。开了 acks_late 后可能重复执行，所以任务要幂等。"],
    ],
    task: `改今天的代码：① 加一个 <code>max_concurrency</code> 参数，启动 3 个 Worker，投递 6 个任务，打印每个任务被哪个 Worker 执行；② 加 <code>GET</code> 风格的查询函数 <code>query(task_id)</code> 返回状态和结果；③ 让"跑 Agent"任务在执行中抛异常，Worker 把状态记为 <code>failed</code> 并记录错误，且其他任务不受影响（提示：try / except 包住执行，别忘了 <code>task_done</code>）。交付：代码 + 输出。`,
    ai: "我在给一个全 async 的 FastAPI 项目选任务队列，候选是 Celery、arq、taskiq。请你扮演技术负责人，先问我 3 个能决定选型的问题（比如任务时长、是否需要编排、团队熟悉度），根据我的回答再追问风险和退路。不要直接告诉我选哪个，让我自己得出结论后你再点评。",
  },

  51: {
    goal: "能设计任务的重试策略（指数退避 + 抖动 + 上限），用幂等键防重复执行，失败超过上限进死信",
    why: "消息队列只能保证\"至少投递一次\"，不做幂等就会重复扣费、重复发邮件；M8 的验收标准就是\"失败按指数退避重试 3 次，超过进入死信\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>指数退避</td><td>每次重试的等待时间翻倍：2s、4s、8s……给下游恢复的时间</td></tr>
<tr><td>抖动 jitter</td><td>在等待时间上加随机数，避免一大批失败任务在同一时刻一起重试</td></tr>
<tr><td>幂等</td><td>同一个操作执行 1 次和执行 N 次，结果一样</td></tr>
<tr><td>幂等键</td><td>标识"同一次业务操作"的唯一 key，比如 Idempotency-Key 请求头、订单号</td></tr>
<tr><td>死信队列 DLQ</td><td>重试多次仍失败的任务放进去，不再自动重试，等人工排查后重放</td></tr>
<tr><td>至少一次 at-least-once</td><td>消息不会丢，但可能重复到达；大多数队列默认是这个语义</td></tr>
</table>
<p><b>结论</b>：重试解决"临时失败"，幂等解决"重复执行"，死信兜住"永久失败"。三者缺一不可：只重试不幂等会重复扣钱；只幂等不重试会丢任务；只重试没上限会让坏任务无限循环占满 Worker。</p>
<p><b>1. 哪些错误该重试</b></p>
<table>
<tr><th>错误</th><th>重试吗</th><th>原因</th></tr>
<tr><td>超时、连接断开、HTTP 502 / 503 / 504</td><td>重试</td><td>临时故障，过一会儿可能就好了</td></tr>
<tr><td>HTTP 429 限流</td><td>重试，按 Retry-After 等</td><td>上游让你慢一点</td></tr>
<tr><td>HTTP 400 / 401 / 403 / 422、参数校验失败</td><td>不重试，直接失败</td><td>重试一万次结果都一样</td></tr>
<tr><td>代码 bug（KeyError 等）</td><td>不重试，进死信</td><td>要改代码</td></tr>
</table>
<p><b>2. 退避公式</b>：<code>delay = min(上限, 基数 × 2^(第几次 - 1))</code>，再加抖动。AWS 推荐的 full jitter 是 <code>random.uniform(0, delay)</code>。今天代码为了输出确定没加抖动，真实项目一定要加。重试<b>不要在 Worker 里 sleep</b>，而是带延迟重新投递（arq 的 <code>Retry(defer=...)</code>、Celery 的 <code>countdown</code>），Worker 可以先去做别的任务，今天的代码用延迟队列 + 假时钟模拟了这一点。</p>
<p><b>3. 幂等的三个层面</b></p>
<ul>
<li><b>接口层</b>：客户端提交时带 <code>Idempotency-Key</code> 请求头（前端生成 UUID，重复点击、网络重发都带同一个），服务端用唯一索引或 <code>SET key NX EX 86400</code> 记录，重复请求直接返回第一次的结果。前端类比：按钮防抖只是体验，后端幂等才是保证。</li>
<li><b>投递层</b>：arq 的 <code>_job_id</code> 相同时不会重复入队。</li>
<li><b>消费层</b>：Worker 执行前检查"这件事是不是已经做过"。最稳的做法是把<b>业务结果和幂等记录在同一个数据库事务里写</b>，例如 <code>INSERT INTO processed(key) ...</code> 碰到唯一约束冲突就说明做过了。今天代码里 charge 任务"执行完但 ack 前崩溃"被重新投递，就是靠这一步只扣了一次钱。</li>
</ul>
<pre>-- 消费端幂等：同一事务里写结果和幂等键
BEGIN;
INSERT INTO processed_keys(key) VALUES ('pay-1');   -- 重复时唯一约束报错 → 回滚 → 直接 ack
UPDATE wallets SET balance = balance - 100 WHERE user_id = 'u1';
COMMIT;</pre>
<p><b>4. 死信之后做什么</b>：记录任务参数、错误、重试次数、最后一次的堆栈；发告警；提供"重放"按钮（修复后重新投递），重放时依然走幂等检查。YokeAgent 里死信就是一张 <code>dead_letters</code> 表，加一个管理接口查看和重放。</p>
<p><b>5. 框架写法</b></p>
<pre># arq：抛 Retry 表示"稍后重试"，job_try 从 1 开始
from arq import Retry
async def call_llm(ctx: dict, task_id: str) -> None:
    try:
        await llm.chat(...)
    except httpx.TransportError as e:
        if ctx["job_try"] > 3:
            await move_to_dead_letter(task_id, str(e))
            return
        raise Retry(defer=2 ** ctx["job_try"])        # 2、4、8 秒

# Celery：声明式重试
@app.task(bind=True, autoretry_for=(httpx.TransportError,), retry_backoff=2,
          retry_backoff_max=60, retry_jitter=True, max_retries=3, acks_late=True)
def call_llm_task(self, task_id: str) -> None: ...</pre>
<p><b>在 YokeAgent 里</b>：调大模型、调工具都会遇到临时失败。第 11 周的模型网关、第 27 周的断点续跑都会复用今天的重试、幂等和死信设计，Agent 的每一步（Step）也会有自己的幂等键，防止重放时重复调用有副作用的工具。</p>
<p><b>面试这样答：</b>消息队列一般是至少一次投递，所以我把重试、幂等、死信一起设计。重试只针对超时、5xx、429 这类临时错误，用指数退避加抖动，并通过延迟重新投递而不是在 Worker 里 sleep；超过 3 次进死信表并告警，支持修复后重放。幂等分三层：接口用 Idempotency-Key 去重，投递用 job_id 去重，消费端把业务结果和幂等记录放在同一个事务里，靠唯一约束保证同一件事只做一次。</p>`,
    code: { file: "day51_retry_dlq.py", verified: true, src: "# 重试 + 指数退避 + 幂等 + 死信：asyncio.Queue 当 Broker，假时钟代替真实等待\nimport asyncio\nimport heapq\nimport itertools\n\nMAX_RETRIES, BASE, CAP = 3, 2, 30  # 最多重试 3 次；退避 2s、4s、8s…，封顶 30s\nnow = 0                              # 假时钟（秒）\ndone_keys: set[str] = set()          # 幂等表：真实项目用唯一索引或 Redis SET NX\ndead_letters: list[dict] = []        # 死信队列：人工排查 / 修复后重放\nside_effects: list[str] = []         # 真正产生的副作用（扣费、发邮件……）\nfail_plan = {\"call_llm\": 2, \"bad_pdf\": 99}  # 前 N 次执行会失败\ncrash_once = {\"charge\"}              # 执行成功但 ack 前 Worker 崩了 → 消息会被重新投递\ndelayed: list[tuple[int, int, dict]] = []  # 延迟队列 (到期时间, 序号, 任务)，对应 arq 的 _defer_by\nseq = itertools.count()                    # 到期时间相同时按入队顺序出队\n\n\ndef submit(q: asyncio.Queue, name: str, key: str) -> str:\n    if key in done_keys:\n        return f\"{key} 已处理过，直接返回\"     # 接口层幂等：重复提交不再入队\n    q.put_nowait({\"name\": name, \"key\": key, \"attempt\": 1})\n    return f\"{key} 已入队\"\n\n\ndef run(task: dict) -> None:\n    if fail_plan.get(task[\"name\"], 0) >= task[\"attempt\"]:\n        raise RuntimeError(\"上游 503\")\n    side_effects.append(task[\"key\"])\n\n\nasync def worker(q: asyncio.Queue) -> None:\n    global now\n    while not q.empty() or delayed:\n        if q.empty():                          # 没有就绪任务：时钟跳到最近一个重试的到期时间\n            now = delayed[0][0]\n            while delayed and delayed[0][0] <= now:\n                q.put_nowait(heapq.heappop(delayed)[2])\n        task = q.get_nowait()\n        tag = f\"t={now:>2}s {task['name']}#{task['attempt']}\"\n        if task[\"key\"] in done_keys:           # 消费端幂等：重复投递的消息直接丢弃\n            print(tag, \"重复消息，跳过\")\n            continue\n        try:\n            run(task)\n        except RuntimeError as e:\n            if task[\"attempt\"] > MAX_RETRIES:\n                dead_letters.append(task | {\"error\": str(e)})\n                print(tag, \"失败，超过重试次数 → 死信\")\n                continue\n            delay = min(CAP, BASE * 2 ** (task[\"attempt\"] - 1))\n            print(tag, f\"失败：{e}，{delay}s 后重试\")\n            retry = task | {\"attempt\": task[\"attempt\"] + 1}\n            heapq.heappush(delayed, (now + delay, next(seq), retry))\n            continue\n        if task[\"name\"] in crash_once:\n            crash_once.discard(task[\"name\"])\n            print(tag, \"执行完但 ack 前崩溃 → 消息重新投递\")\n            done_keys.add(task[\"key\"])         # 业务结果和幂等键在同一个事务里写入\n            q.put_nowait(task)\n            continue\n        done_keys.add(task[\"key\"])\n        print(tag, \"成功\")\n        await asyncio.sleep(0)\n\n\nasync def main() -> None:\n    q: asyncio.Queue[dict] = asyncio.Queue()\n    for name, key in [(\"send_email\", \"mail-1\"), (\"call_llm\", \"llm-1\"), (\"charge\", \"pay-1\"), (\"bad_pdf\", \"pdf-1\")]:\n        print(\"提交:\", submit(q, name, key))\n    await worker(q)\n    print(\"提交:\", submit(q, \"send_email\", \"mail-1\"))\n    print(\"副作用:\", side_effects)\n    print(\"死信:\", [(d[\"key\"], d[\"attempt\"], d[\"error\"]) for d in dead_letters])\n\n\nasyncio.run(main())", run: "python day51_retry_dlq.py", output: "提交: mail-1 已入队\n提交: llm-1 已入队\n提交: pay-1 已入队\n提交: pdf-1 已入队\nt= 0s send_email#1 成功\nt= 0s call_llm#1 失败：上游 503，2s 后重试\nt= 0s charge#1 执行完但 ack 前崩溃 → 消息重新投递\nt= 0s bad_pdf#1 失败：上游 503，2s 后重试\nt= 0s charge#1 重复消息，跳过\nt= 2s call_llm#2 失败：上游 503，4s 后重试\nt= 2s bad_pdf#2 失败：上游 503，4s 后重试\nt= 6s call_llm#3 成功\nt= 6s bad_pdf#3 失败：上游 503，8s 后重试\nt=14s bad_pdf#4 失败，超过重试次数 → 死信\n提交: mail-1 已处理过，直接返回\n副作用: ['mail-1', 'pay-1', 'llm-1']\n死信: [('pdf-1', 4, '上游 503')]" },
    quiz: [
      { code: "MAX_RETRIES, BASE, CAP = 3, 2, 30\n# 第 1、2、3 次失败后分别等多久再重试？\ndelay = min(CAP, BASE * 2 ** (attempt - 1))", opts: ["2s、2s、2s","2s、4s、8s","1s、2s、4s"], ans: 1, explain: "attempt=1 时 2×2^0=2，attempt=2 时 4，attempt=3 时 8，都没超过上限 30。" },
      { code: "# charge 执行完、ack 前 Worker 崩溃，消息被重新投递\nprint(\"副作用:\", side_effects)", opts: ["['mail-1', 'pay-1', 'pay-1', 'llm-1']","['mail-1', 'pay-1', 'llm-1']","['mail-1', 'llm-1']"], ans: 1, explain: "第一次执行已经产生了副作用并写入幂等键，重新投递时消费端发现 pay-1 已处理，直接跳过，所以只扣一次。" },
      { code: "调用上游返回 HTTP 422（参数校验失败），任务应该？", opts: ["指数退避重试 3 次","直接标记失败 / 进死信，不重试","无限重试直到成功"], ans: 1, explain: "422 是请求本身有问题，重试多少次结果都一样，浪费资源。" },
      { code: "1000 个任务因为上游故障同时失败，都按 2s、4s、8s 重试，会出现什么问题？怎么解决？", opts: ["没问题","它们会在同一时刻一起重试，再次压垮上游，要加随机抖动","应该立刻重试"], ans: 1, explain: "没有抖动时重试会形成同步的\"脉冲\"，加 jitter 把重试时间打散。" },
    ],
    recall: [
      ["重试策略怎么设计？","只重试临时错误（超时、5xx、429）；指数退避加抖动、设上限；通过延迟重新投递而不是 sleep；超过次数进死信。"],
      ["消费端幂等最稳的做法？","业务结果和幂等记录在同一个数据库事务里写，用唯一约束判断是否处理过，重复消息直接 ack。"],
      ["死信队列的作用？","收集重试多次仍失败的任务，停止自动重试，记录参数和错误并告警，修复后可以重放。"],
    ],
    task: `改今天的代码：① 给退避加上 full jitter（用 <code>random.Random(7)</code> 保证输出可复现），打印每次的实际等待时间；② 区分错误类型：抛 <code>ValueError</code> 的任务不重试直接进死信，抛 <code>RuntimeError</code> 的才重试；③ 写一个 <code>replay(dead_letter)</code> 函数，把死信重新投递一次，并验证重放已成功的任务会被幂等跳过。交付：代码 + 输出。`,
    ai: "我在设计 Agent 平台的任务重试和幂等方案。请你出一个场景：\"Agent 执行到第 5 步调用了发邮件工具，然后 Worker 被 OOM 杀掉，任务被重新投递\"。让我说明怎么保证邮件只发一次、Agent 从哪一步继续、哪些错误不该重试。一次只问一个问题，根据我的回答追问漏洞，不要直接给答案。",
  },

  52: {
    goal: "能写出用 uv 的多阶段 Dockerfile 和包含 api、worker、postgres、redis 的 docker compose，说清镜像层缓存和服务之间怎么通信",
    why: "容器化是上线的前提，M8 要求用 docker compose 一键部署；\"容器里的 localhost 是谁\"、\"镜像为什么这么大\"是部署环节最常见的坑和面试题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>镜像 image</td><td>打包好的只读模板：系统 + Python + 依赖 + 代码，类似一个 build 好的产物</td></tr>
<tr><td>容器 container</td><td>镜像跑起来的实例，一个镜像可以起多个容器，类似"类和对象"</td></tr>
<tr><td>层 layer</td><td>Dockerfile 每条指令生成一层，没变的层直接用缓存</td></tr>
<tr><td>多阶段构建</td><td>先在"构建镜像"里装依赖、编译，再只把产物复制到干净的"运行镜像"里</td></tr>
<tr><td>docker compose</td><td>用一个 YAML 文件定义多个服务、网络和数据卷，一条命令全部启动</td></tr>
<tr><td>volume 数据卷</td><td>容器外持久化的存储，容器删了数据还在</td></tr>
</table>
<p><b>结论</b>：Dockerfile 的指令顺序决定缓存效率：<b>变得少的放前面</b>（基础镜像、依赖清单），<b>变得多的放后面</b>（源码）。compose 里的服务通过<b>服务名</b>互相访问（<code>postgres:5432</code>），不是 localhost。前端类比：<code>package.json</code> 和 lock 文件不变时 <code>pnpm install</code> 那层就走缓存，只有改了源码才重新 build。</p>
<p><b>1. YokeAgent 的 Dockerfile（uv 官方推荐写法）</b></p>
<pre>FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.0 /uv /uvx /bin/
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1
WORKDIR /app

# 第一步只复制依赖清单：pyproject / uv.lock 不变，这层就命中缓存
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev --no-install-project

# 第二步再复制源码，改代码只会让下面几层重建
COPY src ./src
COPY alembic.ini ./
COPY migrations ./migrations
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev

RUN useradd -m app
USER app
ENV PATH="/app/.venv/bin:$PATH"
EXPOSE 8000
CMD ["uvicorn", "yoke.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]</pre>
<ul>
<li>用 <code>slim</code> 不用 <code>alpine</code>：alpine 用 musl，很多 Python 包没有现成的 wheel，要现场编译，反而更慢更大。</li>
<li>uvicorn 必须监听 <code>0.0.0.0</code>，监听 127.0.0.1 时只有容器内部能访问。</li>
<li>CMD 用 <b>exec 格式</b>（JSON 数组），进程是 PID 1，能收到 <code>docker stop</code> 发的 SIGTERM 并优雅退出；写成字符串会被 shell 包一层，信号传不进去，10 秒后被强杀。</li>
<li><code>.dockerignore</code> 一定要写：<code>.venv</code>、<code>.git</code>、<code>.env</code>、<code>__pycache__</code>、<code>tests</code>，否则镜像大且可能把密钥打进去。</li>
<li>依赖需要编译（如 psycopg 源码包）时用多阶段：第一阶段带 gcc 装好 <code>.venv</code>，第二阶段只 <code>COPY --from=builder /app/.venv /app/.venv</code>。</li>
</ul>
<p><b>2. docker-compose.yml</b></p>
<pre>services:
  api:
    build: .
    env_file: .env                       # DATABASE_URL、REDIS_URL、JWT_SECRET 都在这里，.env 不进 Git
    ports: ["127.0.0.1:8000:8000"]       # 只绑本机，外网统一走 Nginx
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"]
      interval: 10s
      retries: 5
    restart: unless-stopped
  worker:
    build: .
    command: ["arq", "yoke.worker.WorkerSettings"]   # 同一个镜像，换个启动命令
    env_file: .env
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }
    restart: unless-stopped
  postgres:
    image: postgres:16
    env_file: .env.postgres              # POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U yoke -d yoke"]
      interval: 5s
      retries: 10
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes"]
    volumes: ["redisdata:/data"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
volumes:
  pgdata:
  redisdata:</pre>
<ul>
<li>compose 会建一个默认网络，<b>服务名就是主机名</b>：<code>DATABASE_URL=postgresql+asyncpg://yoke:密码@postgres:5432/yoke</code>。写 localhost 会连到容器自己。</li>
<li><code>depends_on</code> 只写服务名时只保证<b>启动顺序</b>，不保证对方<b>已就绪</b>；加 <code>condition: service_healthy</code> 配合 healthcheck 才会等数据库真正能连。今天的代码按依赖关系算出了启动批次。</li>
<li>slim 镜像里没有 curl，api 的 healthcheck 用 Python 自带的 urllib。</li>
<li>数据库和 Redis <b>不映射端口到公网</b>，只在 compose 网络里访问。</li>
<li>迁移单独跑：<code>docker compose run --rm api alembic upgrade head</code>，再 <code>docker compose up -d</code>。</li>
</ul>
<p><b>3. 常用命令</b></p>
<pre>docker compose up -d --build        # 构建并后台启动
docker compose ps                   # 看状态和健康检查
docker compose logs -f --tail 100 api
docker compose exec api sh          # 进容器排查
docker compose down                 # 停止并删除容器（数据卷保留；加 -v 会删数据，慎用）
docker image ls / docker system df  # 看镜像和磁盘占用</pre>
<p><b>面试这样答：</b>Dockerfile 我按变化频率排指令：先固定版本的 slim 基础镜像，再只复制 pyproject 和 uv.lock 装依赖，最后复制源码，这样改代码不会重装依赖；用非 root 用户，CMD 用 exec 格式保证能收到 SIGTERM 优雅退出，.dockerignore 排除 .env 和 .venv。compose 里 api 和 worker 用同一个镜像不同命令，postgres 和 redis 挂数据卷，服务之间用服务名通信，depends_on 配合 healthcheck 等依赖真正就绪，数据库端口不暴露到公网，密钥通过 env_file 注入不进镜像。</p>`,
    code: { file: "day52_docker_check.py", verified: true, src: "# 部署前自检：① 用规则检查 Dockerfile 常见坑 ② 按 depends_on 算出 compose 的启动顺序\nfrom graphlib import TopologicalSorter\n\nBAD_DOCKERFILE = \"\"\"\\\nFROM python:latest\nENV OPENAI_API_KEY=sk-xxxx\nCOPY . /app\nRUN pip install -r /app/requirements.txt\nCMD python main.py\n\"\"\"\n\nGOOD_DOCKERFILE = \"\"\"\\\nFROM python:3.12-slim AS base\nCOPY --from=ghcr.io/astral-sh/uv:0.13.0 /uv /bin/uv\nWORKDIR /app\nCOPY pyproject.toml uv.lock ./\nRUN uv sync --frozen --no-dev\nCOPY src ./src\nRUN useradd -m app\nUSER app\nCMD [\"/app/.venv/bin/uvicorn\", \"yoke.main:app\", \"--host\", \"0.0.0.0\", \"--port\", \"8000\"]\n\"\"\"\n\n\ndef lint(dockerfile: str) -> list[str]:\n    lines = [l.strip() for l in dockerfile.splitlines() if l.strip()]\n    issues: list[str] = []\n    first_from = next(l for l in lines if l.startswith(\"FROM\"))\n    if \":latest\" in first_from or \":\" not in first_from.split()[1]:\n        issues.append(\"基础镜像要固定版本，别用 latest\")\n    if any(l.startswith((\"ENV\", \"ARG\")) and (\"KEY\" in l or \"SECRET\" in l or \"PASSWORD\" in l) for l in lines):\n        issues.append(\"密钥不能写进镜像，运行时用环境变量 / secrets 注入\")\n    copy_all = next((i for i, l in enumerate(lines) if l.startswith(\"COPY . \")), None)\n    install = next((i for i, l in enumerate(lines) if \"install\" in l or \"uv sync\" in l), None)\n    if copy_all is not None and install is not None and copy_all < install:\n        issues.append(\"先 COPY 依赖清单再装依赖，最后 COPY 源码，才能命中层缓存\")\n    if not any(l.startswith(\"USER\") for l in lines):\n        issues.append(\"没有 USER，容器会以 root 运行\")\n    cmd = next((l for l in lines if l.startswith(\"CMD\")), \"\")\n    if cmd and not cmd.startswith('CMD [\"'):\n        issues.append(\"CMD 用 exec 格式 [...]，否则进程收不到 SIGTERM，无法优雅退出\")\n    return issues\n\n\nfor name, df in [(\"坏例子\", BAD_DOCKERFILE), (\"好例子\", GOOD_DOCKERFILE)]:\n    found = lint(df)\n    print(f\"{name}: {len(found)} 个问题\")\n    for i in found:\n        print(\"  -\", i)\n\n# compose 里的 depends_on：key 依赖 value 里的服务（condition: service_healthy）\ncompose = {\n    \"nginx\": {\"depends_on\": [\"api\"]},\n    \"api\": {\"depends_on\": [\"postgres\", \"redis\"], \"healthcheck\": \"GET /health\"},\n    \"worker\": {\"depends_on\": [\"postgres\", \"redis\"]},\n    \"postgres\": {\"depends_on\": [], \"healthcheck\": \"pg_isready -U yoke\"},\n    \"redis\": {\"depends_on\": [], \"healthcheck\": \"redis-cli ping\"},\n}\nts = TopologicalSorter({k: v[\"depends_on\"] for k, v in compose.items()})\nts.prepare()\nbatch_no = 1\nwhile ts.is_active():\n    ready = sorted(ts.get_ready())  # 同一批可以并行启动\n    print(f\"第 {batch_no} 批启动:\", \", \".join(ready))\n    ts.done(*ready)\n    batch_no += 1\nneed_hc = {d for v in compose.values() for d in v[\"depends_on\"]}\nprint(\"被依赖但没写 healthcheck:\", sorted(s for s in need_hc if \"healthcheck\" not in compose[s]) or \"无\")", run: "python day52_docker_check.py", output: "坏例子: 5 个问题\n  - 基础镜像要固定版本，别用 latest\n  - 密钥不能写进镜像，运行时用环境变量 / secrets 注入\n  - 先 COPY 依赖清单再装依赖，最后 COPY 源码，才能命中层缓存\n  - 没有 USER，容器会以 root 运行\n  - CMD 用 exec 格式 [...]，否则进程收不到 SIGTERM，无法优雅退出\n好例子: 0 个问题\n第 1 批启动: postgres, redis\n第 2 批启动: api, worker\n第 3 批启动: nginx\n被依赖但没写 healthcheck: 无" },
    quiz: [
      { code: "# compose 里 api 容器连数据库，DATABASE_URL 写成\npostgresql+asyncpg://yoke:pw@localhost:5432/yoke\n会怎样？", opts: ["正常连上","连不上，localhost 指的是 api 容器自己","自动转发到 postgres 服务"], ans: 1, explain: "每个容器有自己的网络命名空间，要用服务名 postgres 作为主机名。" },
      { code: "COPY . /app\nRUN uv sync --frozen\n只改了一行业务代码，重新 build 会？", opts: ["只重建最后一层，很快","依赖层缓存失效，重新安装全部依赖","完全不重建"], ans: 1, explain: "COPY . 这层因为源码变了而失效，它后面的所有层都要重建。应该先 COPY 依赖清单装依赖，再 COPY 源码。" },
      { code: "# 运行今天的代码，compose 的启动批次是？", opts: ["postgres, redis → api, worker → nginx","nginx → api → postgres","全部同时启动"], ans: 0, explain: "拓扑排序：没有依赖的 postgres、redis 先起；依赖它们的 api、worker 第二批；依赖 api 的 nginx 最后。" },
      { code: "CMD python main.py（字符串格式）的问题是？", opts: ["语法错误","进程不是 PID 1，收不到 SIGTERM，docker stop 时无法优雅退出","镜像变大"], ans: 1, explain: "字符串格式会用 /bin/sh -c 启动，信号发给 shell 而不是 Python 进程。" },
    ],
    recall: [
      ["Dockerfile 怎么写才能用好层缓存？","变化少的在前：固定版本基础镜像 → 复制依赖清单 → 安装依赖 → 最后复制源码；配合 .dockerignore。"],
      ["compose 里 depends_on 能保证数据库可用吗？","只写服务名只保证启动顺序；要加 condition: service_healthy 并给数据库配 healthcheck，才会等它真正就绪。"],
      ["容器里的服务怎么互相访问？","同一个 compose 网络里用服务名当主机名，比如 postgres:5432；容器里的 localhost 是容器自己。"],
    ],
    task: `给你的 YokeAgent 仓库加上 <code>Dockerfile</code>、<code>.dockerignore</code>、<code>docker-compose.yml</code>（先只有 api、postgres、redis 三个服务）。① <code>docker compose up -d --build</code> 后 <code>docker compose ps</code> 三个服务都是 healthy；② 改一行业务代码再 build，确认依赖那层显示 CACHED；③ 用今天的 <code>lint()</code> 检查你的 Dockerfile，问题数为 0。交付：三份文件 + <code>docker compose ps</code> 截图 + <code>docker image ls</code> 里镜像大小。`,
    ai: "我给 FastAPI 项目写了 Dockerfile 和 docker-compose.yml（粘贴）。请你按生产环境标准 Review：镜像大小、层缓存、安全（root、密钥）、信号处理、健康检查、数据持久化、端口暴露。只列出问题和原因，按严重程度排序，不要直接给改好的文件。",
  },

  53: {
    goal: "能用常用 Linux 命令在服务器上排查问题，写出支持 HTTPS 和 SSE 的 Nginx 反向代理配置，分清 502 和 504",
    why: "上线后出问题第一反应是上服务器看进程、端口、日志；Nginx 是所有流量的入口，SSE 流式输出被 Nginx 缓冲住是 AI 应用最常见的部署坑",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>反向代理</td><td>用户只访问 Nginx，Nginx 再把请求转给后面的应用，用户不知道后面有谁</td></tr>
<tr><td>upstream</td><td>Nginx 里定义的一组后端地址，可以做负载均衡</td></tr>
<tr><td>location</td><td>按 URL 路径匹配规则，决定这个请求怎么处理</td></tr>
<tr><td>proxy_buffering</td><td>Nginx 是否先把后端响应攒起来再发给客户端，流式输出必须关掉</td></tr>
<tr><td>502 / 504</td><td>502 是后端连不上或挂了；504 是后端太慢、超过了等待时间</td></tr>
<tr><td>systemd / journalctl</td><td>Linux 管理常驻服务的工具和看它日志的命令，类似 pm2 和 pm2 logs</td></tr>
</table>
<p><b>结论</b>：线上排查按"<b>进程在不在 → 端口通不通 → 日志说了什么 → 资源够不够</b>"的顺序。Nginx 负责 HTTPS、静态文件、反向代理和限流；配置 AI 接口时记住三件事：<b>传真实 IP、关缓冲、调大超时</b>。</p>
<p><b>1. 排查必备命令</b></p>
<table>
<tr><th>想知道什么</th><th>命令</th></tr>
<tr><td>进程在不在</td><td><code>ps aux | grep uvicorn</code>、<code>docker compose ps</code>、<code>systemctl status nginx</code></td></tr>
<tr><td>端口谁在监听</td><td><code>ss -lntp | grep 8000</code>、<code>lsof -i :8000</code></td></tr>
<tr><td>接口通不通</td><td><code>curl -i http://127.0.0.1:8000/health</code>（先在服务器本机测，再从外网测）</td></tr>
<tr><td>看日志</td><td><code>tail -f /var/log/nginx/error.log</code>、<code>docker compose logs -f --tail 100 api</code>、<code>journalctl -u nginx -f</code></td></tr>
<tr><td>资源够不够</td><td><code>top</code> / <code>htop</code>（CPU）、<code>free -h</code>（内存）、<code>df -h</code>（磁盘）、<code>du -sh /var/lib/docker</code></td></tr>
<tr><td>日志统计</td><td><code>awk '{print $9}' access.log | sort | uniq -c | sort -rn</code>（按状态码计数，今天的 Python 代码做的就是这件事）</td></tr>
<tr><td>搜关键字</td><td><code>grep -n "Traceback" app.log | tail</code>、<code>grep -c " 502 " access.log</code></td></tr>
<tr><td>权限</td><td><code>chmod 600 .env</code>（只有自己能读写）、<code>chown -R app:app /opt/yoke</code></td></tr>
</table>
<p>磁盘满是最隐蔽的故障：日志写不进去、数据库起不来。Docker 日志默认不轮转，要在 compose 里给服务配 <code>logging: { options: { max-size: "10m", max-file: "3" } }</code>。</p>
<p><b>2. YokeAgent 的 Nginx 配置</b></p>
<pre>upstream yoke_api {
    server 127.0.0.1:8000;          # compose 里 Nginx 也是容器时写 api:8000
    keepalive 32;
}
server {
    listen 80;
    server_name yoke.example.com;
    return 301 https://$host$request_uri;          # HTTP 全部跳 HTTPS
}
server {
    listen 443 ssl;
    http2 on;
    server_name yoke.example.com;
    ssl_certificate     /etc/nginx/certs/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/privkey.pem;
    client_max_body_size 20m;                      # 允许上传 20MB 的文档

    location = /health { proxy_pass http://yoke_api; access_log off; }

    location /api/ {
        proxy_pass http://yoke_api;                # 不带结尾斜杠：/api/agents 原样转发
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;   # 不传的话，应用里看到的 IP 全是 Nginx 的
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
    location /api/runs/ {                          # SSE 流式事件
        proxy_pass http://yoke_api;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_buffering off;                       # 关缓冲，否则前端要等全部生成完才一次性收到
        proxy_cache off;
        proxy_read_timeout 3600s;                  # 长连接，默认 60 秒会被断开 → 504
    }
    location / { root /var/www/yoke; try_files $uri /index.html; }   # 前端 SPA
}</pre>
<p>改完先 <code>nginx -t</code> 检查语法，再 <code>nginx -s reload</code> 平滑重载。后端也可以在响应头里加 <code>X-Accel-Buffering: no</code>，单独关掉某个响应的缓冲。证书用 certbot / acme.sh 申请 Let's Encrypt，或者阿里云免费证书。</p>
<p><b>3. location 匹配规则（面试常考）</b>：<code>=</code> 精确匹配优先级最高；然后找最长的前缀，如果它带 <code>^~</code> 就直接用；否则按书写顺序试正则 <code>~</code> / <code>~*</code>，第一个命中的胜出；都不命中才用最长前缀。今天代码第二部分模拟了这套规则。</p>
<p><b>4. proxy_pass 结尾斜杠</b>：<code>location /api/ { proxy_pass http://up; }</code> 转发 <code>/api/agents</code>；写成 <code>proxy_pass http://up/;</code> 会把 <code>/api/</code> 替换成 <code>/</code>，后端收到 <code>/agents</code>。很多 404 都是这个斜杠造成的。</p>
<p><b>5. 502 和 504 怎么查</b></p>
<table>
<tr><th>状态码</th><th>意思</th><th>先查什么</th></tr>
<tr><td>502 Bad Gateway</td><td>Nginx 连不上后端，或后端连接被重置</td><td>后端进程挂了没有、端口对不对、容器是不是在重启（<code>docker compose ps</code>）</td></tr>
<tr><td>504 Gateway Timeout</td><td>后端连上了但超过 proxy_read_timeout 还没响应</td><td>慢查询、调大模型太久、SSE 没调大超时</td></tr>
<tr><td>499</td><td>客户端自己先断开了（Nginx 特有）</td><td>前端超时太短、用户点了停止</td></tr>
</table>
<p>FastAPI 在 Nginx 后面时，用 <code>uvicorn --proxy-headers --forwarded-allow-ips="*"</code>（或只填 Nginx 的 IP），<code>request.client.host</code> 才是用户真实 IP，否则 M7 的登录限流会把所有人当成同一个 IP。</p>
<p><b>面试这样答：</b>线上排查我按进程、端口、日志、资源的顺序：ps 或 docker compose ps 看进程，ss -lntp 看端口，curl 在本机测接口，tail 和 docker logs 看日志，top、free、df 看资源。Nginx 做 HTTPS 终止和反向代理，要传 X-Real-IP 和 X-Forwarded-For，SSE 接口关掉 proxy_buffering 并调大 proxy_read_timeout。502 是后端连不上，先看进程和端口；504 是后端超时，先看慢请求和超时配置。</p>`,
    code: { file: "day53_nginx_log.py", verified: true, src: "# ① 分析 Nginx access.log（等价于 awk / sort / uniq 那套命令）② 模拟 location 匹配规则\nimport re\nfrom collections import Counter\n\n# log_format 里加了 $request_time（秒），排查慢请求必备\nLOG = \"\"\"\\\n1.2.3.4 - - [12/Dec/2026:10:00:01 +0800] \"GET /api/agents HTTP/1.1\" 200 512 0.031\n1.2.3.4 - - [12/Dec/2026:10:00:02 +0800] \"POST /api/login HTTP/1.1\" 401 64 0.120\n5.6.7.8 - - [12/Dec/2026:10:00:02 +0800] \"GET /api/agents/a1 HTTP/1.1\" 200 256 0.012\n1.2.3.4 - - [12/Dec/2026:10:00:03 +0800] \"POST /api/login HTTP/1.1\" 429 48 0.002\n9.9.9.9 - - [12/Dec/2026:10:00:04 +0800] \"POST /api/runs HTTP/1.1\" 502 157 0.001\n5.6.7.8 - - [12/Dec/2026:10:00:05 +0800] \"GET /api/runs/r1/events HTTP/1.1\" 504 157 60.002\n1.2.3.4 - - [12/Dec/2026:10:00:06 +0800] \"GET /health HTTP/1.1\" 200 15 0.001\n5.6.7.8 - - [12/Dec/2026:10:00:07 +0800] \"GET /api/agents HTTP/1.1\" 200 512 0.045\n\"\"\"\nPAT = re.compile(r'(\\S+) .*?\"(\\w+) (\\S+) [^\"]+\" (\\d{3}) \\d+ ([\\d.]+)')\nrows = [PAT.match(line).groups() for line in LOG.splitlines()]\n\nstatus = Counter(r[3] for r in rows)\nprint(\"状态码:\", dict(sorted(status.items())))\nprint(\"请求最多的 IP:\", Counter(r[0] for r in rows).most_common(1))\nprint(\"5xx:\", [(r[2], r[3]) for r in rows if r[3].startswith(\"5\")])\ntimes = sorted(float(r[4]) for r in rows)\np95 = times[min(len(times) - 1, int(len(times) * 0.95))]\nprint(\"最慢请求:\", max(rows, key=lambda r: float(r[4]))[2], \"p95 耗时:\", p95)\n\n\n# Nginx location 选择规则：= 精确 > ^~ 最长前缀 > 正则（按书写顺序）> 普通最长前缀\nLOCATIONS = [\n    (\"=\", \"/health\"),\n    (\"^~\", \"/static/\"),\n    (\"~\", r\"\\.(png|jpg)$\"),\n    (\"\", \"/api/\"),\n    (\"\", \"/api/runs/\"),\n    (\"\", \"/\"),\n]\n\n\ndef match(uri: str) -> str:\n    for mod, p in LOCATIONS:\n        if mod == \"=\" and uri == p:\n            return f\"= {p}\"\n    prefixes = [(mod, p) for mod, p in LOCATIONS if mod in (\"\", \"^~\") and uri.startswith(p)]\n    longest = max(prefixes, key=lambda x: len(x[1]))\n    if longest[0] == \"^~\":\n        return f\"^~ {longest[1]}\"  # 命中 ^~ 就不再看正则\n    for mod, p in LOCATIONS:\n        if mod == \"~\" and re.search(p, uri):\n            return f\"~ {p}\"\n    return longest[1]\n\n\nfor uri in [\"/health\", \"/static/logo.png\", \"/api/avatar.png\", \"/api/runs/r1/events\", \"/api/agents\", \"/about\"]:\n    print(f\"{uri:<22} -> location {match(uri)}\")", run: "python day53_nginx_log.py", output: "状态码: {'200': 4, '401': 1, '429': 1, '502': 1, '504': 1}\n请求最多的 IP: [('1.2.3.4', 4)]\n5xx: [('/api/runs', '502'), ('/api/runs/r1/events', '504')]\n最慢请求: /api/runs/r1/events p95 耗时: 60.002\n/health                -> location = /health\n/static/logo.png       -> location ^~ /static/\n/api/avatar.png        -> location ~ \\.(png|jpg)$\n/api/runs/r1/events    -> location /api/runs/\n/api/agents            -> location /api/\n/about                 -> location /" },
    quiz: [
      { code: "# 按今天代码里的 location 配置\nmatch(\"/api/avatar.png\")", opts: ["location /api/","location ~ \\.(png|jpg)$","location /"], ans: 1, explain: "最长前缀 /api/ 不带 ^~，所以还要试正则，正则命中就用正则。" },
      { code: "前端 SSE 流式输出，本地正常，部署到 Nginx 后变成等很久一次性全部出现，最可能的原因？", opts: ["后端代码有 bug","Nginx 默认开着 proxy_buffering，把响应攒起来了","浏览器不支持 SSE"], ans: 1, explain: "要在 SSE 的 location 里关掉 proxy_buffering，或后端返回 X-Accel-Buffering: no。" },
      { code: "访问日志里一条 SSE 请求耗时 60.002 秒、状态码 504，原因是？", opts: ["后端进程挂了","超过了默认 60 秒的 proxy_read_timeout","客户端主动断开"], ans: 1, explain: "504 是后端在超时时间内没有响应；SSE 长连接要把 proxy_read_timeout 调大。后端挂了是 502。" },
      { code: "location /api/ { proxy_pass http://up/; }\n请求 /api/agents，后端收到的路径是？", opts: ["/api/agents","/agents","/api/"], ans: 1, explain: "proxy_pass 带了 URI（结尾斜杠），匹配到的 /api/ 会被替换成 /。" },
    ],
    recall: [
      ["线上接口不通，排查顺序？","进程在不在（ps / docker compose ps）→ 端口有没有监听（ss -lntp）→ 本机 curl → 看日志 → 看 CPU、内存、磁盘。"],
      ["Nginx 代理 SSE 要注意什么？","关 proxy_buffering 和 proxy_cache，HTTP/1.1 + 清空 Connection 头，proxy_read_timeout 调大，传真实 IP。"],
      ["502 和 504 的区别？","502 是 Nginx 连不上后端或连接被重置，先查进程和端口；504 是后端超过超时时间没响应，先查慢请求和超时配置。"],
    ],
    task: `① 在本机或 ECS 上用 <code>ss -lntp</code>、<code>lsof -i</code> 找出你的 FastAPI 和 Redis 监听在哪个端口，截图；② 给今天的日志分析脚本加两个统计：每个路径的平均耗时、耗时超过 1 秒的请求列表；③ 在 <code>LOCATIONS</code> 里加一条 <code>("~*", r"\\.(css|js)$")</code>（不区分大小写），让 <code>/static/APP.JS</code> 和 <code>/assets/APP.JS</code> 分别匹配到正确的 location，写出你的判断依据。交付：截图 + 代码 + 输出。`,
    ai: "我刚学了 Linux 排查命令和 Nginx 反向代理。请你模拟一次线上故障演练：你描述现象（比如\"用户反馈页面打开报 502\"），我说我会执行什么命令，你告诉我命令的输出，我再决定下一步，直到我找到根因。一次只给一步信息，不要提前透露根因。演练结束后点评我的排查顺序。",
  },

  54: {
    goal: "能写出 GitHub Actions 工作流：push 到 main 自动跑 ruff + pytest，通过后构建镜像并部署到 ECS，最后做冒烟检查和失败回滚",
    why: "CI/CD 是 M8 的验收标准之一，也是\"工程化能力\"的直接证据；面试官常问\"你们怎么上线、上线出问题怎么回滚\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>CI 持续集成</td><td>每次提交自动跑检查和测试，保证主干随时是好的</td></tr>
<tr><td>CD 持续部署</td><td>检查通过后自动发布到服务器</td></tr>
<tr><td>workflow / job / step</td><td>工作流 / 任务 / 步骤，一个 workflow 有多个 job，job 之间用 needs 串起来</td></tr>
<tr><td>runner</td><td>执行 job 的机器，常用 GitHub 提供的 ubuntu-latest</td></tr>
<tr><td>secrets</td><td>仓库设置里加密保存的密钥，在 workflow 里引用，日志里自动打码</td></tr>
<tr><td>冒烟检查 smoke check</td><td>部署后马上调几个关键接口，确认服务真的起来了</td></tr>
</table>
<p><b>结论</b>：一条完整的流水线是 <b>检查（ruff）→ 测试（pytest + 真实 PostgreSQL / Redis）→ 构建镜像（用 commit sha 打 tag）→ 推镜像仓库 → SSH 到 ECS 拉镜像重启 → 冒烟检查 → 失败回滚到上一个 tag</b>。前端类比：和 Vercel 的"push 即部署 + Preview + 一键回滚"一样，只是这里每一步都要自己写。</p>
<p><b>1. .github/workflows/ci.yml</b></p>
<pre>name: ci
on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    services:                                   # 测试用的真实数据库，job 结束自动销毁
      postgres:
        image: postgres:16
        env: { POSTGRES_USER: yoke, POSTGRES_PASSWORD: yoke, POSTGRES_DB: yoke_test }
        ports: ["5432:5432"]
        options: --health-cmd "pg_isready -U yoke" --health-interval 5s --health-retries 10
      redis:
        image: redis:7-alpine
        ports: ["6379:6379"]
    env:
      DATABASE_URL: postgresql+asyncpg://yoke:yoke@localhost:5432/yoke_test
      REDIS_URL: redis://localhost:6379/0
      JWT_SECRET: ci-only-not-a-real-secret-0123456789
    steps:
      - uses: actions/checkout@v5
      - uses: astral-sh/setup-uv@v6
        with: { enable-cache: true }
      - run: uv sync --frozen
      - run: uv run ruff check . && uv run ruff format --check .
      - run: uv run alembic upgrade head
      - run: uv run pytest -q

  deploy:
    needs: test                                 # test 通过才会执行
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: docker/login-action@v3
        with:
          registry: registry.cn-hangzhou.aliyuncs.com
          username: &#36;{{ secrets.ACR_USERNAME }}
          password: &#36;{{ secrets.ACR_PASSWORD }}
      - uses: docker/build-push-action@v6
        with:
          push: true
          tags: registry.cn-hangzhou.aliyuncs.com/yoke/api:&#36;{{ github.sha }}
      - uses: appleboy/ssh-action@v1
        with:
          host: &#36;{{ secrets.ECS_HOST }}
          username: deploy
          key: &#36;{{ secrets.ECS_SSH_KEY }}          # 用 SSH 私钥，不用密码
          script: cd /opt/yoke && ./deploy.sh &#36;{{ github.sha }}</pre>
<p>Action 的版本号以各自仓库最新的 release 为准。</p>
<p><b>2. 服务器上的 deploy.sh</b></p>
<pre>#!/usr/bin/env bash
set -euo pipefail                                   # 任何一步失败就退出
NEW=$1
OLD=$(cat .current_tag 2>/dev/null || echo "")
export IMAGE_TAG=$NEW                               # compose 里 image: .../api:&#36;{IMAGE_TAG}
docker compose pull api worker
docker compose run --rm api alembic upgrade head    # 迁移先跑，失败就不切换
docker compose up -d api worker
if python3 smoke_check.py "$NEW"; then              # 今天的代码就是这一步的原型
  echo "$NEW" > .current_tag
else
  echo "冒烟失败，回滚到 $OLD"
  export IMAGE_TAG=$OLD && docker compose up -d api worker
  exit 1                                            # 让 Actions 显示红色，通知你
fi</pre>
<p><b>3. 关键点和常见坑</b></p>
<ul>
<li><b>镜像 tag 用 commit sha</b>，不要只用 latest：回滚就是"把 tag 换回上一个"，而且线上跑的是哪个版本一目了然。<code>/health</code> 返回 version，冒烟检查要核对版本号，防止旧容器还在响应被误判成功（今天代码的第二个场景）。</li>
<li><b>secrets 不进仓库</b>：ECS 地址、SSH 私钥、镜像仓库密码都放 Settings → Secrets。部署用一个<b>专门的 deploy 用户</b>，只给它 docker 权限，不用 root。</li>
<li><b>迁移要向前兼容</b>：先加列、代码兼容新旧两种结构，下一个版本再删旧列。否则回滚代码时数据库已经变了，旧代码跑不起来。</li>
<li>测试用 <code>services</code> 起真实 PostgreSQL，SQLite 测不出 JSONB、并发锁这些差异。</li>
<li>国内 ECS 拉 Docker Hub 慢：用阿里云容器镜像服务（ACR）或配置镜像加速器。</li>
<li>单机部署 <code>up -d</code> 会有几秒中断；要零停机就起两个 api 实例轮流重启，或用蓝绿部署（第 33 周讲灰度发布）。</li>
</ul>
<p><b>4. 冒烟检查查什么</b>：<code>/health</code> 里检查数据库（<code>SELECT 1</code>）、Redis（<code>PING</code>）都通，返回版本号；外网再测一次 <code>curl https://域名/health</code>，确认 Nginx、证书、安全组都没问题。轮询要带超时和指数退避，有次数上限。</p>
<p><b>面试这样答：</b>我们的流水线是 push 到 main 触发：先跑 ruff 和 pytest，测试用 GitHub Actions 的 services 起真实 PostgreSQL 和 Redis；通过后用 commit sha 打 tag 构建镜像推到阿里云 ACR，再用 SSH 私钥登录 ECS 执行部署脚本：拉镜像、先跑迁移、重启 api 和 worker、轮询 /health 并核对版本号。冒烟失败就把镜像 tag 切回上一个版本并让流水线失败。密钥全部放 GitHub Secrets，迁移保持向前兼容，保证随时能回滚。</p>`,
    code: { file: "day54_smoke_check.py", verified: true, src: "# CI 部署最后一步：冒烟检查。新版本起来后轮询 /health，连续失败就判定部署失败、触发回滚\nimport json\nimport threading\nimport time\nimport urllib.error\nimport urllib.request\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\n\n\nclass Health(BaseHTTPRequestHandler):\n    calls = 0\n    warmup = 2  # 前 2 次返回 503：模拟容器刚启动，数据库连接池还没就绪\n\n    def do_GET(self) -> None:\n        Health.calls += 1\n        ok = Health.calls > Health.warmup\n        body = {\"status\": \"ok\" if ok else \"starting\", \"db\": ok, \"redis\": ok, \"version\": \"v1.4.2\"}\n        data = json.dumps(body).encode()\n        self.send_response(200 if ok else 503)\n        self.send_header(\"Content-Type\", \"application/json\")\n        self.end_headers()\n        self.wfile.write(data)\n\n    def log_message(self, *args) -> None:  # 关掉默认访问日志，保持输出干净\n        pass\n\n\nNO_PROXY = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # 本机检查不走代理\n\n\ndef wait_healthy(url: str, expect_version: str, attempts: int = 5, base: float = 0.05) -> bool:\n    for i in range(1, attempts + 1):\n        try:\n            with NO_PROXY.open(url, timeout=2) as resp:\n                body = json.loads(resp.read())\n            if body[\"version\"] != expect_version:  # 防止旧容器还在响应，误判成功\n                print(f\"第 {i} 次: 版本不对 {body['version']}\")\n            else:\n                print(f\"第 {i} 次: 200 {body}\")\n                return True\n        except urllib.error.HTTPError as e:\n            print(f\"第 {i} 次: {e.code} {json.loads(e.read())['status']}\")\n        except urllib.error.URLError as e:\n            print(f\"第 {i} 次: 连不上 {e.reason}\")\n        time.sleep(base * 2 ** (i - 1))  # 指数退避，避免把刚起来的服务打爆\n    return False\n\n\nserver = ThreadingHTTPServer((\"127.0.0.1\", 0), Health)  # 端口 0：让系统分配空闲端口\nthreading.Thread(target=server.serve_forever, daemon=True).start()\nurl = f\"http://127.0.0.1:{server.server_address[1]}/health\"\n\nprint(\"== 部署 v1.4.2 ==\")\nprint(\"结果:\", \"部署成功\" if wait_healthy(url, \"v1.4.2\") else \"部署失败，回滚到上一个镜像\")\n\nprint(\"== 部署 v1.5.0（新容器没起来，旧版本还在跑）==\")\nprint(\"结果:\", \"部署成功\" if wait_healthy(url, \"v1.5.0\", attempts=3) else \"部署失败，回滚到上一个镜像\")\nserver.shutdown()", run: "python day54_smoke_check.py", output: "== 部署 v1.4.2 ==\n第 1 次: 503 starting\n第 2 次: 503 starting\n第 3 次: 200 {'status': 'ok', 'db': True, 'redis': True, 'version': 'v1.4.2'}\n结果: 部署成功\n== 部署 v1.5.0（新容器没起来，旧版本还在跑）==\n第 1 次: 版本不对 v1.4.2\n第 2 次: 版本不对 v1.4.2\n第 3 次: 版本不对 v1.4.2\n结果: 部署失败，回滚到上一个镜像" },
    quiz: [
      { code: "# 运行今天的代码：服务前 2 次返回 503\nwait_healthy(url, \"v1.4.2\")   # 最多 5 次", opts: ["第 1 次就成功","第 3 次成功，部署成功","5 次都失败，回滚"], ans: 1, explain: "前两次 503 被捕获并退避等待，第三次返回 200 且版本号匹配。" },
      { code: "/health 返回 200，但 version 还是旧的 v1.4.2，冒烟检查应该判定？", opts: ["成功，200 就行","失败：新版本没起来，旧容器还在响应","忽略版本"], ans: 1, explain: "只看状态码会把\"新容器启动失败、旧容器还活着\"误判为成功，所以要核对版本号。" },
      { code: "jobs:\n  test: ...\n  deploy:\n    needs: test\n如果 test 里 pytest 失败了，deploy 会？", opts: ["照常执行","不执行","执行但跳过 SSH"], ans: 1, explain: "needs 表示依赖，前置 job 失败时后面的 job 默认不会运行。" },
      { code: "ECS 的 SSH 私钥应该放在哪？", opts: ["写在 ci.yml 里","仓库的 Settings → Secrets，用 secrets.ECS_SSH_KEY 引用","放进 Docker 镜像"], ans: 1, explain: "Secrets 加密存储、日志自动打码；写进仓库或镜像等于公开。" },
    ],
    recall: [
      ["一条完整的 CI/CD 流水线有哪些步骤？","ruff 检查 → pytest（真实 PG / Redis）→ 用 commit sha 构建并推镜像 → SSH 到服务器拉镜像、跑迁移、重启 → 冒烟检查 → 失败回滚。"],
      ["怎么保证上线出问题能快速回滚？","镜像用 commit sha 打 tag 并记录当前版本；冒烟检查核对版本号；失败时切回上一个 tag；数据库迁移保持向前兼容。"],
    ],
    task: `给 YokeAgent 仓库加 <code>.github/workflows/ci.yml</code>，先只做 test job：ruff check + ruff format --check + pytest。① 故意提交一个 ruff 报错的改动，确认 Actions 变红；② 修好后变绿，截图；③ 把今天的 <code>wait_healthy</code> 改成命令行脚本 <code>scripts/smoke_check.py</code>：参数是 URL 和期望版本，成功退出码 0，失败退出码 1。交付：workflow 链接 + 红绿两张截图 + 脚本。`,
    ai: "我写了一个 GitHub Actions 工作流和部署脚本，把 FastAPI 服务部署到阿里云 ECS（粘贴 ci.yml 和 deploy.sh）。请你按 SRE 的视角 Review：密钥安全、失败时会发生什么、能不能回滚、数据库迁移的风险、部署期间是否中断。只指出问题和可能的后果，让我自己想怎么改，不要直接给改好的文件。",
  },

  55: {
    goal: "项目日 M8：提交任务后由 Worker 执行并自动重试，整套服务用 docker compose 部署到 ECS，CI 自动跑测试，阶段一收官",
    why: "这是阶段一的收官里程碑：做完你就有了一个\"带鉴权、数据库、缓存、异步任务、CI、公网可访问\"的后端骨架，后面 LLM 和 Agent 的功能都往这个骨架上加",
    theory: `
<p>今天是<b>项目日（3 小时，可以拆成两次）</b>。目标是 <b>M8：异步任务 + 部署上线</b>。技术栈：arq + Docker + Nginx + GitHub Actions。按下面 8 步做，<b>每一步都在本地验证通过再进行下一步</b>。</p>
<p><b>第 1 步：任务表和状态机（20 分钟）</b></p>
<pre>tasks(id, tenant_id, agent_id, status, attempts INT DEFAULT 0, next_run_at, error TEXT,
      idempotency_key TEXT, created_at, updated_at,
      UNIQUE (tenant_id, idempotency_key))
dead_letters(task_id PK, error, payload JSONB, created_at)</pre>
<p>状态只允许 <code>pending → running → succeeded / retrying / failed</code>、<code>retrying → running</code>。每次改状态都用<b>条件更新</b>：<code>UPDATE tasks SET status='running' WHERE id=:id AND status='pending'</code>，影响行数为 0 说明别人抢走了。今天的代码用 SQLite 演示了这一步。</p>
<p><b>第 2 步：提交接口（20 分钟）</b>：<code>POST /tasks</code> 读 <code>Idempotency-Key</code> 请求头，同一个 key 重复提交返回已有的 task；否则<b>先插入 pending 记录、提交事务，再投递</b> <code>enqueue_job("run_task", task_id, _job_id=f"task:{task_id}")</code>，返回 202。<code>GET /tasks/{id}</code> 查状态（带租户隔离）。</p>
<p><b>第 3 步：Worker、重试和死信（35 分钟）</b></p>
<pre>async def run_task(ctx: dict, task_id: str) -> None:
    repo = ctx["repo"]
    if not await repo.move(task_id, ("pending", "retrying"), "running"):
        return                                         # 已被别的 Worker 处理，幂等退出
    try:
        await execute(task_id)                         # 现在先模拟，阶段二换成调大模型
        await repo.move(task_id, ("running",), "succeeded")
    except TemporaryError as e:
        attempts = await repo.incr_attempts(task_id)
        if attempts > 3:
            await repo.fail_to_dead_letter(task_id, str(e))
            return
        await repo.move(task_id, ("running",), "retrying", error=str(e))
        raise Retry(defer=2 ** attempts + random.uniform(0, 1))   # 2、4、8 秒 + 抖动</pre>
<p><b>坑</b>：arq 默认 <code>max_tries=5</code>，要和你自己的 attempts 计数保持一致；<code>job_timeout</code> 要大于任务最长耗时。</p>
<p><b>第 4 步：健康检查接口（10 分钟）</b>：<code>GET /health</code> 执行 <code>SELECT 1</code> 和 Redis <code>PING</code>，返回 <code>{"status":"ok","db":true,"redis":true,"version":"git sha"}</code>，任何一个失败返回 503。版本号通过构建参数或环境变量 <code>APP_VERSION</code> 注入。</p>
<p><b>第 5 步：Dockerfile + compose 五个服务（30 分钟）</b>：按第 52 天的写法，compose 里放 <b>api、worker、postgres、redis、nginx</b>。nginx 用 <code>nginx:1.27-alpine</code> 镜像，挂载 <code>./deploy/nginx.conf</code>，upstream 写 <code>api:8000</code>。本地 <code>docker compose up -d --build</code>，<code>curl localhost/health</code> 通了再上服务器。</p>
<p><b>第 6 步：GitHub Actions（20 分钟）</b>：按第 54 天的 test job，push 到 main 时跑 ruff + pytest。测试里覆盖：提交任务 → Worker 执行成功；失败 3 次后进入死信；重复 Idempotency-Key 只创建一个任务。</p>
<p><b>第 7 步：部署到 ECS（35 分钟）</b></p>
<ol>
<li>服务器装 Docker 和 compose 插件，建 <code>deploy</code> 用户并加入 docker 组，用 SSH 密钥登录。</li>
<li><code>/opt/yoke</code> 下放 <code>docker-compose.yml</code>、<code>.env</code>（<code>chmod 600</code>，内容在服务器上手动写，不经过 Git）。</li>
<li>阿里云安全组只开 80 / 443（和 22，最好限制来源 IP），<b>5432 和 6379 绝不对公网开放</b>。</li>
<li>如果服务器上已经有宝塔等面板的 Nginx 占了 80 / 443，compose 里的 nginx 改成 <code>127.0.0.1:8080:80</code>，在面板的站点里反代到 8080，避免端口冲突。</li>
<li><code>docker compose run --rm api alembic upgrade head</code>，再 <code>docker compose up -d</code>。</li>
</ol>
<p><b>第 8 步：外网验收（10 分钟）</b>：在<b>你自己的电脑</b>上执行 <code>curl -i https://你的域名/health</code>（没有域名先用 <code>http://公网IP/health</code>），返回 200 且版本号正确。再提交一个任务，<code>docker compose logs -f worker</code> 看到它被执行。</p>
<p><b>常见坑汇总</b>：worker 容器忘了配 env_file；api 的 healthcheck 用了 slim 镜像里没有的 curl；没跑迁移就启动；.env 被 commit；服务器时区导致定时任务偏 8 小时（容器里设 <code>TZ=Asia/Shanghai</code>，数据库统一存 UTC）。</p>
<p><b>做完之后面试怎么讲</b>：API 只负责落库和投递，执行交给 Worker，这样长任务不会阻塞请求，也为后面的 Agent 长任务打基础。状态流转用条件更新保证同一个任务只被一个 Worker 执行，失败按指数退避重试 3 次后进死信；整套服务 docker compose 部署在 ECS，push 到 main 自动跑 ruff 和 pytest。</p>`,
    code: { file: "day55_task_state.py", verified: true, src: "# M8 任务状态机：用 SQLite 演示\"条件更新抢任务 + 状态流转校验 + 重试计数 + 死信表\"\n# PostgreSQL 写法一样，只是把 ? 换成 $1 / :name\nimport sqlite3\n\nALLOWED = {  # 合法流转；其他一律拒绝，防止 succeeded 被改回 running 这类脏写\n    \"pending\": {\"running\"},\n    \"running\": {\"succeeded\", \"retrying\", \"failed\"},\n    \"retrying\": {\"running\"},\n}\nMAX_RETRIES = 3\n\ndb = sqlite3.connect(\":memory:\")\ndb.executescript(\"\"\"\nCREATE TABLE tasks (id TEXT PRIMARY KEY, status TEXT NOT NULL, attempts INT NOT NULL DEFAULT 0,\n                    next_run_at INT NOT NULL DEFAULT 0, error TEXT);\nCREATE TABLE dead_letters (task_id TEXT PRIMARY KEY, error TEXT);\nINSERT INTO tasks (id, status) VALUES ('t_ok', 'pending'), ('t_bad', 'pending');\n\"\"\")\n\n\ndef move(task_id: str, src: str, dst: str, **cols) -> bool:\n    if dst not in ALLOWED.get(src, set()):\n        raise ValueError(f\"非法流转 {src} -> {dst}\")\n    sets = \", \".join([\"status = ?\"] + [f\"{k} = ?\" for k in cols])\n    # WHERE 带上旧状态：两个 Worker 同时抢，只有一个 rowcount == 1\n    cur = db.execute(f\"UPDATE tasks SET {sets} WHERE id = ? AND status = ?\", (dst, *cols.values(), task_id, src))\n    return cur.rowcount == 1\n\n\ndef status(task_id: str) -> tuple:\n    return db.execute(\"SELECT status, attempts, next_run_at FROM tasks WHERE id = ?\", (task_id,)).fetchone()\n\n\nprint(\"worker-1 抢 t_ok:\", move(\"t_ok\", \"pending\", \"running\"))\nprint(\"worker-2 抢 t_ok:\", move(\"t_ok\", \"pending\", \"running\"))\nmove(\"t_ok\", \"running\", \"succeeded\")\nprint(\"t_ok:\", status(\"t_ok\"))\ntry:\n    move(\"t_ok\", \"succeeded\", \"running\")\nexcept ValueError as e:\n    print(\"重放已完成任务:\", e)\n\nnow, src = 0, \"pending\"\nwhile True:\n    move(\"t_bad\", src, \"running\")\n    attempts = status(\"t_bad\")[1] + 1\n    error = \"LLM 超时\"\n    if attempts > MAX_RETRIES:\n        move(\"t_bad\", \"running\", \"failed\", attempts=attempts, error=error)\n        db.execute(\"INSERT INTO dead_letters VALUES (?, ?)\", (\"t_bad\", error))\n        break\n    delay = 2 ** attempts  # 2、4、8 秒\n    move(\"t_bad\", \"running\", \"retrying\", attempts=attempts, next_run_at=now + delay, error=error)\n    print(f\"t={now:>2} 第 {attempts} 次失败，{delay}s 后重试 ->\", status(\"t_bad\"))\n    now, src = now + delay, \"retrying\"\ndb.commit()\nprint(f\"t={now:>2} 超过重试次数 ->\", status(\"t_bad\"))\nprint(\"死信表:\", db.execute(\"SELECT * FROM dead_letters\").fetchall())", run: "python day55_task_state.py", output: "worker-1 抢 t_ok: True\nworker-2 抢 t_ok: False\nt_ok: ('succeeded', 0, 0)\n重放已完成任务: 非法流转 succeeded -> running\nt= 0 第 1 次失败，2s 后重试 -> ('retrying', 1, 2)\nt= 2 第 2 次失败，4s 后重试 -> ('retrying', 2, 6)\nt= 6 第 3 次失败，8s 后重试 -> ('retrying', 3, 14)\nt=14 超过重试次数 -> ('failed', 4, 14)\n死信表: [('t_bad', 'LLM 超时')]" },
    quiz: [
      { code: "# 运行今天的代码\nprint(\"worker-1 抢 t_ok:\", move(\"t_ok\", \"pending\", \"running\"))\nprint(\"worker-2 抢 t_ok:\", move(\"t_ok\", \"pending\", \"running\"))", opts: ["True / True","True / False","False / True"], ans: 1, explain: "UPDATE 的 WHERE 里带了 status = pending，第一个更新后状态变成 running，第二个影响 0 行，返回 False。" },
      { code: "# t_bad 一直失败，MAX_RETRIES = 3\n最终 status 和 attempts 是？", opts: ["('retrying', 3)","('failed', 4)","('failed', 3)"], ans: 1, explain: "第 1～3 次失败后分别重试（retrying），第 4 次执行仍失败，超过重试次数，标记 failed 并写入死信表。" },
      { code: "M8 部署时，阿里云安全组应该对公网开放哪些端口？", opts: ["80、443、5432、6379","80、443（22 限制来源 IP）","全部端口"], ans: 1, explain: "数据库和 Redis 只在 compose 内网访问；对公网开放等于把数据交给扫描器。" },
    ],
    recall: [
      ["M8 里怎么保证同一个任务不会被两个 Worker 同时执行？","状态流转用条件更新：UPDATE ... WHERE id = ? AND status = 旧状态，影响行数为 1 才算抢到；arq 的 job_id 去重是第一道防线。"],
      ["M8 的部署架构？","docker compose 跑 api、worker、postgres、redis、nginx；Nginx 对外提供 80/443，数据库和 Redis 不暴露公网；push 到 main 由 GitHub Actions 跑 ruff + pytest。"],
    ],
    task: `按上面 8 步完成 M8，README 里加"架构图 + 本地启动 + 部署步骤"。<b>验收标准</b>（和"项目"页一致）：① 任务状态 pending → running → succeeded / failed；② 失败按指数退避重试 3 次，超过进入死信；③ docker compose 部署 api、worker、postgres、redis、nginx；④ push 到 main 时 GitHub Actions 跑 ruff + pytest；⑤ 外网能访问健康检查接口。交付：仓库链接、Actions 绿色截图、外网 <code>curl /health</code> 截图。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我完成了 YokeAgent 阶段一的收官里程碑 M8：arq 异步任务（重试、死信、幂等）+ docker compose 部署到阿里云 ECS + GitHub Actions CI。请你扮演面试官做 15 分钟项目深挖：先让我用 1 分钟介绍整体架构，然后针对任务可靠性、部署安全、回滚方案连环追问。一次只问一个问题，不要替我回答，最后指出我讲得最含糊的 3 个地方。",
  },

  56: {
    goal: "闭卷复盘第 8 周，并做阶段一总复盘：确认自己能独立写出并上线一个带鉴权、数据库、缓存、异步任务的 FastAPI 服务",
    why: "阶段一的目标是\"保底能当 Python 后端干活\"；把 8 周的知识串成一条请求链路讲清楚，阶段二加上 LLM 之后才不会地基不稳",
    theory: `
<p>今天是<b>复盘日（约 2.5 小时）</b>，比平时多 30 分钟，用来做阶段一总复盘。<b>全程先闭卷</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出 M8 的部署架构：用户 → Nginx → api → PostgreSQL / Redis → 队列 → worker，标出每个箭头上用的协议和端口。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页过本周回忆卡。</li>
<li><b>20 分钟</b>：<b>阶段一总复盘</b>：对着下面的"阶段一知识地图"，每周用一句话说出最核心的点，说不出来的标红。</li>
<li><b>40 分钟</b>：到"面试"页先做一轮 <b>项目深挖</b>（讲 YokeAgent 后端骨架），再做一轮 <b>Python 后端</b>。</li>
<li><b>15 分钟</b>：写阶段一总结，标红的知识点加进复习卡，补完 M8 没做完的验收项。</li>
</ol>
<h4>第 8 周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>50 任务队列</td><td>API 落库 + 投递 + 202，Worker 执行；Broker / Worker / 结果后端；Celery vs arq 选型理由</td><td>长任务放在请求里同步跑；先投递再落库</td></tr>
<tr><td>51 重试与幂等</td><td>只重试临时错误；指数退避 + 抖动 + 上限；三层幂等；死信与重放</td><td>422 也重试；Worker 里 sleep 等重试；以为消息只会到一次</td></tr>
<tr><td>52 Docker</td><td>层缓存顺序；slim + 非 root + exec 格式 CMD；compose 服务名通信；healthcheck + service_healthy</td><td>容器里连 localhost；COPY . 放在装依赖前；.env 打进镜像</td></tr>
<tr><td>53 Linux 与 Nginx</td><td>进程 → 端口 → 日志 → 资源；反代传真实 IP；SSE 关缓冲调超时；502 vs 504；location 匹配</td><td>proxy_pass 结尾斜杠；SSE 被缓冲；限流拿到的全是 Nginx 的 IP</td></tr>
<tr><td>54 CI/CD</td><td>ruff → pytest → 构建（sha tag）→ 部署 → 冒烟 → 回滚；Secrets；迁移向前兼容</td><td>只用 latest 无法回滚；冒烟只看状态码不看版本</td></tr>
</table>
<h4>阶段一知识地图（第 1～8 周）</h4>
<table>
<tr><th>周</th><th>主题</th><th>一句话核心</th><th>里程碑</th></tr>
<tr><td>1</td><td>Python 速通</td><td>uv 管理环境；真假值、可变默认参数、作用域和 import 与 JS 的差异</td><td>M1 仓库初始化</td></tr>
<tr><td>2</td><td>Python 进阶语法</td><td>dataclass、魔术方法、生成器 yield、装饰器、with 与异常</td><td>M2 领域模型 Agent / Task / Run / Step</td></tr>
<tr><td>3</td><td>类型系统与工程化</td><td>类型注解 + Protocol；Pydantic 在边界校验；pytest fixture / 参数化；ruff</td><td>M3 Agent 配置 Schema</td></tr>
<tr><td>4</td><td>并发与 asyncio</td><td>GIL 下 IO 密集用 asyncio；gather / TaskGroup；超时与取消；Semaphore 限并发</td><td>M4 异步执行器原型</td></tr>
<tr><td>5</td><td>FastAPI</td><td>路由 + Pydantic 模型；Depends 依赖注入；统一异常；lifespan</td><td>M5 Agent / Task 接口</td></tr>
<tr><td>6</td><td>PostgreSQL 与 ORM</td><td>约束与 JSONB；索引与 EXPLAIN；SQLAlchemy 2.0 async；Alembic 迁移与事务</td><td>M6 接入 PostgreSQL</td></tr>
<tr><td>7</td><td>鉴权与 Redis</td><td>JWT、RBAC、租户隔离；缓存三问题与一致性；分布式锁与限流</td><td>M7 用户、JWT 与 RBAC</td></tr>
<tr><td>8</td><td>异步任务与部署</td><td>队列 + 重试 + 幂等 + 死信；Docker、Nginx、CI/CD 上线</td><td>M8 异步任务 + 部署上线</td></tr>
</table>
<h4>阶段一达标自测（对照阶段目标"能独立写出带鉴权、数据库、缓存、异步任务的 FastAPI 服务，并部署上线"）</h4>
<ul>
<li>不看资料，能用 30 分钟从零搭一个有登录、一张业务表、一个缓存接口的 FastAPI 项目。</li>
<li>能把"一个请求从浏览器到数据库再返回"的全链路讲 3 分钟：Nginx → uvicorn → 中间件 → Depends 鉴权 → repository 带 tenant_id → Redis / PostgreSQL → 响应模型。</li>
<li>YokeAgent 公网健康检查能访问，CI 是绿的，M1～M8 的验收标准都勾上了。</li>
<li>做不到的项写进下周计划，阶段二第 1 周每天抽 20 分钟补。</li>
</ul>
<h4>模拟面试建议</h4>
<p>第一轮选 <b>项目深挖</b>：准备一段 1 分钟的 YokeAgent 后端骨架介绍，结构是"做了什么 → 架构怎么分层 → 一个难点和取舍 → 结果（可以访问的地址、测试覆盖）"。第二轮选 <b>Python 后端</b>，重点会被问到 asyncio、FastAPI 依赖注入、事务、幂等。时间够再做一轮 <b>数据库与中间件</b>，把第 7 周的 Redis 再过一遍。</p>`,
    quiz: [
      { code: "用户点击\"生成报告\"，生成需要 40 秒，接口应该怎么设计？", opts: ["同步执行完再返回 200","先落库再投递任务，返回 202 和 task_id，前端轮询或订阅进度","前端把超时调到 60 秒"], ans: 1, explain: "长任务放在请求里会占住连接、容易超时，也无法重试。API 只投递，Worker 执行。" },
      { code: "消息队列是\"至少一次投递\"，发邮件任务怎么防止重复发送？", opts: ["把队列设置成只投递一次","消费端做幂等：业务结果和幂等键同一事务写入，重复消息直接跳过","减少 Worker 数量"], ans: 1, explain: "绝大多数队列做不到恰好一次，可靠的做法是让消费端幂等。" },
      { code: "下面哪个 Dockerfile 写法能让\"只改源码\"时不重装依赖？", opts: ["COPY . . 然后 RUN uv sync","COPY pyproject.toml uv.lock ./ → RUN uv sync → COPY src ./src","RUN uv sync 写在 FROM 之前"], ans: 1, explain: "依赖清单不变时，安装依赖那层命中缓存；源码在后面复制，只影响后面的层。" },
      { code: "部署后 SSE 接口每次正好 60 秒断开，Nginx 日志是 504，改哪里？", opts: ["proxy_read_timeout 调大","client_max_body_size 调大","把 listen 改成 8080"], ans: 0, explain: "proxy_read_timeout 默认 60 秒，长连接要调大，同时关掉 proxy_buffering。" },
      { code: "冒烟检查时 /health 返回 200，但 version 是上一个版本，应该？", opts: ["判定部署成功","判定失败并回滚，说明新容器没有起来","再等一天"], ans: 1, explain: "旧容器还在响应会让只看状态码的检查误判成功，必须核对版本号。" },
      { code: "# 第 55 天代码\nmove(\"t_ok\", \"succeeded\", \"running\")", opts: ["返回 True","返回 False","抛 ValueError：非法流转 succeeded -> running"], ans: 2, explain: "状态机里 succeeded 没有合法的下一状态，直接拒绝，防止已完成的任务被重放。" },
      { code: "阶段一回顾：FastAPI 里\"测试时把真实数据库换成内存实现\"靠的是？", opts: ["全局变量","Depends 依赖注入 + app.dependency_overrides","改源码"], ans: 1, explain: "依赖注入让存储层可替换，这是 M5 起就定下的分层设计。" },
    ],
    recall: [
      ["用 1 分钟介绍 YokeAgent 阶段一的后端骨架","FastAPI 分 router / service / repository 三层，PostgreSQL + Alembic 管数据，JWT + RBAC + tenant_id 做鉴权和隔离，Redis 做缓存和限流，arq Worker 执行任务并带重试、死信和幂等，docker compose 部署在 ECS，GitHub Actions 跑 ruff + pytest。"],
      ["本周最容易错的 3 个点？","消息至少投递一次所以任务必须幂等；容器里的 localhost 是容器自己；SSE 经过 Nginx 要关缓冲调超时。（写出你自己的版本）"],
      ["阶段一你最薄弱的一块是什么，打算怎么补？","（写出你自己的答案：哪一周、哪个知识点、阶段二第 1 周哪天补）"],
    ],
    task: `在 <code>yoke-agent/docs/review/</code> 下写两份文档并 push：① <code>week08.md</code>：本周周测和模拟面试的错题（错在哪 + 正确说法）、M8 验收完成情况；② <code>phase1.md</code> 阶段一总结：一张架构图（可以用 Mermaid）、8 个里程碑完成情况表、1 分钟项目介绍稿、最薄弱的 3 个知识点和补强计划、阶段二（LLM 应用）的目标。`,
    ai: "你是一位武汉 AI 应用公司的后端面试官，现在对我做 25 分钟的综合模拟面试，背景是我刚完成一个 FastAPI 后端骨架（JWT + RBAC + 多租户、PostgreSQL + Alembic、Redis 缓存和限流、arq 异步任务带重试和死信、docker compose 部署到 ECS、GitHub Actions CI）。前 5 分钟让我做项目介绍，然后围绕异步任务可靠性、部署与回滚、缓存一致性、asyncio 原理连环追问，每个话题追问 2～3 层。一次只问一个问题，不要替我回答，最后按\"技术深度 / 表达结构 / 项目真实感\"三项各打 10 分并给出改进建议。",
  },
});

Object.assign(window.VISUALS, {
  43: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">JWT 是一张<b>盖了章</b>的通行证：内容谁都能看，但<b>改一个字章就对不上</b></div></div>
<div class="meta"><div class="emo">🎫</div><div class="txt">像演唱会的<b>纸质门票</b>：座位号写在明面上谁都能看，防伪钢印只有主办方能盖。涂改座位号，检票机一扫就知道是假的。</div></div>
<h4 class="vt">一个 JWT 的一生</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🔑</div><b>登录</b><span>校验密码</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">✍</div><b>签发</b><span>HMAC(secret, 头.体)</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">📨</div><b>携带</b><span>Authorization: Bearer</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✅</div><b>校验</b><span>算法 → 签名 → exp</span></div>
</div>
<h4 class="vt">校验时挡下来的 4 种假票</h4>
<div class="traps">
  <div class="trap"><code>role 改成 admin</code><b>签名不匹配</b><span>没有 secret 算不出新签名</span></div>
  <div class="trap"><code>alg: none</code><b>不接受的算法</b><span>只认服务端约定的 HS256</span></div>
  <div class="trap"><code>16 分钟后再用</code><b>已过期</b><span>access token 只活 15 分钟</span></div>
  <div class="trap ok"><code>原样使用</code><b>通过</b><span>拿到 sub / tid / role</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ payload 放手机号</b>base64 一解就看到<br>签名只防改，不防看</div>
  <div class="box right"><b>✅ 只放 id 和角色</b>sub、tid、role、exp<br>敏感信息查库</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>盖了章的通行证</td><td>JWT</td><td>带签名的 localStorage token</td></tr>
  <tr><td>防伪钢印</td><td>签名 HMAC-SHA256</td><td>-</td></tr>
  <tr><td>票上写的信息</td><td>Claim（sub、exp）</td><td>解码后的对象</td></tr>
  <tr><td>短期票 + 续票凭证</td><td>access / refresh token</td><td>401 后静默刷新</td></tr>
  <tr><td>作废名单</td><td>jti 黑名单</td><td>-</td></tr></table>`,

  44: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>角色</b>决定你能按哪些按钮，<b>租户</b>决定你能看到哪些数据</div></div>
<div class="meta"><div class="emo">🏢</div><div class="txt">像写字楼的<b>门禁卡</b>：卡的等级决定能进会议室还是机房（角色），但不管什么等级，都只能刷开<b>自己公司那层</b>的门（租户）。</div></div>
<div class="tree">
  <div class="tn top">👤 用户 alice<i>JWT 里：tid=acme，role=member</i></div>
  <div class="tk">
    <div class="tn">🎭 角色 member<i>agent:read、agent:write</i></div>
    <div class="tn shared">🏢 租户 acme<i>只能看到 acme 的 Agent</i></div>
  </div>
</div>
<h4 class="vt">一个请求要过三道门</h4>
<div class="gates">
  <div class="gt g-in"><b>认证</b>JWT 校验通过<span>你是谁：alice@acme</span></div>
  <div class="gt g-chk"><b>功能权限</b>require("agent:delete")<span>member 没有 → 403</span></div>
  <div class="gt g-safe"><b>数据权限</b>WHERE tenant_id = 'acme'<span>别家的数据 → 404</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 信任请求体</b>body.tenant_id = 'globex'<br>改个参数就越权</div>
  <div class="box right"><b>✅ 只信 token</b>tenant_id 来自签过名的 JWT<br>repository 统一加条件</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按角色分权限</td><td>RBAC</td><td>路由守卫 + 按钮权限指令</td></tr>
  <tr><td>一家客户公司</td><td>租户 tenant</td><td>-</td></tr>
  <tr><td>改 id 看别人数据</td><td>越权 IDOR</td><td>-</td></tr>
  <tr><td>数据库兜底过滤</td><td>RLS 行级安全</td><td>-</td></tr>
  <tr><td>请求级全局变量</td><td>contextvars</td><td>AsyncLocalStorage</td></tr></table>`,

  45: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Redis 是放在<b>内存</b>里的超快字典，先查它，查不到再去<b>数据库</b></div></div>
<div class="meta"><div class="emo">🗄</div><div class="txt">像办公桌上的<b>便签</b>和档案室：常用的信息抄在便签上（缓存），伸手就拿到；便签上没有才跑去档案室翻（数据库），回来顺手再抄一张。</div></div>
<h4 class="vt">一次读取要花多久（示意）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">本地变量</span><i style="width:3%;--c:#3ecf8e"></i><em>纳秒级</em></div>
  <div class="cup"><span class="cup-n">Redis</span><i style="width:15%;--c:#6c8cff"></i><em>通常不到 1 毫秒</em></div>
  <div class="cup"><span class="cup-n">PostgreSQL</span><i style="width:45%;--c:#f5b94a"></i><em>简单查询几毫秒，复杂查询更久</em></div>
  <div class="cup"><span class="cup-n">调大模型</span><i style="width:95%;--c:#ff6b6b"></i><em>秒级</em></div>
</div>
<h4 class="vt">5 种结构，按用法挑</h4>
<div class="rec">
  <code>key = yoke:agent:a1   TTL = 300</code>
  <div class="chips"><span>String 缓存 / 计数</span><span>Hash 对象字段</span><span>List 队列</span><span>Set 去重</span><span>ZSet 排行 / 延迟任务</span><span class="lock">⏱ 一定要设过期</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 缓存永不过期</b>越积越多<br>数据错了也不会自愈</div>
  <div class="box right"><b>✅ Cache-Aside + TTL</b>没命中查库回填，设 EX 300<br>改库后删缓存</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>便签</td><td>缓存 cache</td><td>SWR / React Query 缓存</td></tr>
  <tr><td>剩余寿命</td><td>TTL</td><td>staleTime</td></tr>
  <tr><td>先查便签再查档案</td><td>Cache-Aside</td><td>-</td></tr>
  <tr><td>便签上有没有</td><td>命中 / 未命中</td><td>cache hit / miss</td></tr>
  <tr><td>带分数的排行榜</td><td>ZSet</td><td>自动排序的 Map</td></tr></table>`,

  46: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">缓存三兄弟都是<b>缓存没挡住</b>，流量<b>全压到数据库</b>，只是没挡住的原因不同</div></div>
<div class="meta"><div class="emo">🛡</div><div class="txt">缓存是数据库门口的<b>保安</b>：有人一直问不存在的人（穿透），保安换班那一秒挤进一群人（击穿），全体保安同时下班（雪崩）。</div></div>
<h4 class="vt">三种问题，三种解法（今天代码的真实结果）</h4>
<div class="traps">
  <div class="trap"><code>穿透：查不存在的 id</code><b>100 → 1 次查库</b><span>空值缓存 + 布隆过滤器</span></div>
  <div class="trap"><code>击穿：热点 key 过期</code><b>50 → 1 次查库</b><span>互斥锁 + 双重检查 / 逻辑过期</span></div>
  <div class="trap"><code>雪崩：同时过期</code><b>1000 → 25 个/秒</b><span>随机 TTL + 高可用 + 限流</span></div>
</div>
<h4 class="vt">改数据时，缓存怎么处理</h4>
<div class="pair"><div class="box wrong"><b>❌ 先删缓存，再改库</b>中间有人读到旧值<br>又把旧值写回缓存</div>
  <div class="box right"><b>✅ 先改库，再删缓存</b>不一致窗口最小<br>TTL 兜底，删失败要重试</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一直问不存在的</td><td>缓存穿透</td><td>-</td></tr>
  <tr><td>热点刚好过期</td><td>缓存击穿</td><td>-</td></tr>
  <tr><td>大面积同时失效</td><td>缓存雪崩</td><td>-</td></tr>
  <tr><td>只放一个人去查</td><td>互斥锁 / singleflight</td><td>复用进行中的 Promise</td></tr>
  <tr><td>快速判断一定没有</td><td>布隆过滤器</td><td>-</td></tr></table>`,

  47: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">加锁<b>一条命令带过期</b>，解锁<b>先认人再删</b>；限流就是按速度<b>发令牌</b></div></div>
<div class="meta"><div class="emo">🚻</div><div class="txt">像商场<b>洗手间的门牌</b>：进去翻成"有人"并定个最长时间，出来时得确认牌子上还是自己的名字再翻回去，别把后来的人的牌子翻掉。</div></div>
<h4 class="vt">不认人就解锁，会出什么事</h4>
<div class="steps">
  <div class="st"><b>1</b><span>A：SET lock token-A NX PX 3000 → 加锁成功</span></div>
  <div class="st"><b>2</b><span>A 卡顿 3.5 秒，锁自动过期</span></div>
  <div class="st"><b>3</b><span>B：SET lock token-B NX PX 3000 → 加锁成功</span></div>
  <div class="st"><b>4</b><span>A 醒来直接 DEL → 删掉的是 B 的锁 ❌</span></div>
  <div class="st ok"><b>✓</b><span>改用 Lua：GET 等于 token-A 才 DEL → 不删，锁还是 B 的</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🪟 固定窗口</h4><div class="sr">INCR + EXPIRE 60</div><div class="sr">实现最简单</div><div class="sr bad">窗口边界放过 2 倍流量</div></div>
  <div class="side b"><h4>🪙 令牌桶</h4><div class="sr">按速度补令牌</div><div class="sr ok">允许有上限的突发</div><div class="sr">Lua 原子地补充 + 扣减</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>多台机器共用的锁</td><td>分布式锁</td><td>-</td></tr>
  <tr><td>不存在才写 + 带过期</td><td>SET NX PX</td><td>-</td></tr>
  <tr><td>打包成一步执行</td><td>Lua 脚本</td><td>-</td></tr>
  <tr><td>自动续期</td><td>看门狗 watchdog</td><td>setInterval 心跳</td></tr>
  <tr><td>太快了请稍后</td><td>429 + Retry-After</td><td>节流 throttle</td></tr></table>`,

  48: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M7：YokeAgent 从"谁都能调"变成<b>要登录、分角色、按公司隔离</b>的平台</div></div>
<div class="meta"><div class="emo">🔐</div><div class="txt">像给办公楼装<b>门禁系统</b>：前台发卡（登录签 JWT），闸机认卡（依赖注入），每层只刷开自己公司（租户隔离），狂刷卡的人被暂时拦下（限流）。</div></div>
<h4 class="vt">M7 的四层</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>登录</b>/auth/login</div><div class="fl-r">argon2 校验密码，签发 15 分钟的 JWT<em>每分钟 5 次，超过返回 429</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>依赖注入</b>Depends</div><div class="fl-r">current_user 解 token，require_perm 查权限码<em>algorithms 必须显式写</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>Repository</b>数据访问层</div><div class="fl-r">注入时绑定 token 里的 tenant_id，所有查询自动带条件<em>跨租户一律 404</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>Redis</b>缓存 + 计数</div><div class="fl-r">yoke:agent:{tid}:{id} 走 Cache-Aside<em>先提交事务再删缓存</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">测试要证明的 6 件事</h4>
<div class="traps">
  <div class="trap"><code>无 token / 伪造</code><b>401</b><span>认证失败</span></div>
  <div class="trap"><code>member 删除</code><b>403</b><span>没有权限码</span></div>
  <div class="trap"><code>跨租户读</code><b>404</b><span>不暴露存在</span></div>
  <div class="trap ok"><code>改名后再读</code><b>新名字</b><span>缓存已失效</span></div>
  <div class="trap"><code>第 6 次登录</code><b>429</b><span>限流生效</span></div>
  <div class="trap ok"><code>数据库里的密码</code><b>哈希</b><span>看不到明文</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>慢且加盐的密码哈希</td><td>argon2 / bcrypt</td><td>-</td></tr>
  <tr><td>从请求头拿 token</td><td>OAuth2PasswordBearer</td><td>axios 拦截器加 Header</td></tr>
  <tr><td>测试时替换依赖</td><td>dependency_overrides</td><td>jest.mock</td></tr>
  <tr><td>按公司隔离数据</td><td>多租户 tenant_id</td><td>-</td></tr></table>`,

  49: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘第 7 周：能把<b>鉴权 + 缓存</b>串成一条请求链路讲清楚，才算真的会</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">像出门前<b>不看地图</b>先自己画一遍路线：画得出来的路是真记住了，画不出来的地方，就是今天要补的。</div></div>
<h4 class="vt">本周的一条请求链路（白纸先画这张）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🎫</div><b>校验 JWT</b><span>第 43 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🎭</div><b>权限 + 租户</b><span>第 44 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⚡</div><b>先查 Redis</b><span>第 45～46 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔒</div><b>锁与限流</b><span>第 47 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🏗</div><b>M7 落地</b><span>第 48 天</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🔐 鉴权这半边</h4><div class="sr">JWT 只防改不防看</div><div class="sr">检查权限码不查角色名</div><div class="sr">tenant_id 只信 token</div><div class="sr bad">跨租户返回 403 会泄露存在</div></div>
  <div class="side b"><h4>⚡ Redis 这半边</h4><div class="sr">所有缓存都设 TTL</div><div class="sr">先改库再删缓存</div><div class="sr">解锁先比对 token</div><div class="sr bad">SETNX + EXPIRE 分两步会死锁</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己写</td><td>检索练习</td></tr>
  <tr><td>追问到底</td><td>连环追问</td></tr>
  <tr><td>先结论再细节最后说局限</td><td>结构化表达</td></tr></table>`,

  50: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">API 只负责<b>收单</b>，真正的活交给后台的 <b>Worker</b> 慢慢做</div></div>
<div class="meta"><div class="emo">🍜</div><div class="txt">像面馆：服务员<b>下单</b>后马上给你号码牌（task_id），单子挂到厨房（队列），厨师（Worker）按顺序做，做好了叫号。服务员不用站在锅边等。</div></div>
<h4 class="vt">任务队列的三个角色</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📝</div><b>API 收单</b><span>落库 + 投递 → 202</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">📋</div><b>Broker</b><span>Redis 里排队</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">👨‍🍳</div><b>Worker</b><span>取任务执行</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📦</div><b>结果后端</b><span>status / result</span></div>
</div>
<h4 class="vt">接口统一，实现可换</h4>
<div class="sock">
  <div class="sk-c">🔌 TaskQueue 接口<i>enqueue(name, task_id)</i></div>
  <div class="sk-p">
    <div class="sk">⚡ arq<i>M8 先用它</i></div>
    <div class="sk">🌿 Celery<i>功能最全</i></div>
    <div class="sk future">🧩 taskiq / Temporal<i>以后可换，业务不改</i></div>
  </div>
</div>
<div class="duo">
  <div class="side a"><h4>🌿 Celery</h4><div class="sr">Broker 多、编排强</div><div class="sr">偏同步、配置多</div><div class="sr">记得开 acks_late</div></div>
  <div class="side b"><h4>⚡ arq</h4><div class="sr">原生 asyncio</div><div class="sr">只依赖 Redis，很轻</div><div class="sr bad">官方只做维护</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>挂单的地方</td><td>Broker</td><td>消息通道</td></tr>
  <tr><td>后台干活的进程</td><td>Worker</td><td>Web Worker</td></tr>
  <tr><td>号码牌</td><td>task_id</td><td>请求 id</td></tr>
  <tr><td>告诉厨房做完了</td><td>ack 确认</td><td>-</td></tr>
  <tr><td>收到了在处理</td><td>202 Accepted</td><td>-</td></tr></table>`,

  51: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">失败了<b>等一会儿再试</b>，做过的<b>不做第二遍</b>，实在不行<b>放进死信</b>等人处理</div></div>
<div class="meta"><div class="emo">📮</div><div class="txt">像快递<b>派件</b>：没人在家，隔一天、两天、四天再送；同一个包裹签收过就不再送；送了 4 次都失败，退回网点等人联系。</div></div>
<h4 class="vt">bad_pdf 的一生（今天代码的真实时间线）</h4>
<div class="steps">
  <div class="st"><b>0s</b><span>第 1 次执行：上游 503 → 2 秒后重试</span></div>
  <div class="st"><b>2s</b><span>第 2 次执行：上游 503 → 4 秒后重试</span></div>
  <div class="st"><b>6s</b><span>第 3 次执行：上游 503 → 8 秒后重试</span></div>
  <div class="st"><b>14s</b><span>第 4 次执行仍失败 → 超过 3 次重试，进死信</span></div>
</div>
<h4 class="vt">每条消息进 Worker 都要过三关</h4>
<div class="gates">
  <div class="gt g-in"><b>幂等检查</b>key 已处理过？<span>是 → 直接跳过，不扣第二次钱</span></div>
  <div class="gt g-chk"><b>执行 + 重试</b>临时错误才重试<span>2s → 4s → 8s，加抖动</span></div>
  <div class="gt g-safe"><b>死信兜底</b>超过上限<span>记录错误、告警、等待重放</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>等待时间翻倍</td><td>指数退避</td><td>重连时的 backoff</td></tr>
  <tr><td>加点随机</td><td>抖动 jitter</td><td>-</td></tr>
  <tr><td>做 N 次和做 1 次一样</td><td>幂等</td><td>按钮防重复提交（后端版）</td></tr>
  <tr><td>退回网点</td><td>死信队列 DLQ</td><td>-</td></tr>
  <tr><td>可能送到两次</td><td>至少一次投递</td><td>-</td></tr></table>`,

  52: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>镜像</b>是打包好的模板，<b>容器</b>是跑起来的实例，compose 用一个文件<b>一次拉起整套服务</b></div></div>
<div class="meta"><div class="emo">📦</div><div class="txt">像<b>预制菜</b>：工厂按配方一层层装好（镜像），到哪家店加热都是一个味（容器）。配方前几层不变，工厂就直接复用，不用重做（层缓存）。</div></div>
<h4 class="vt">Dockerfile 一层一层往上盖，越往上变得越频繁</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#ff6b6b"><b>CMD</b>启动命令</div><div class="fl-r">exec 格式 ["uvicorn", ...]，监听 0.0.0.0<em>能收到 SIGTERM，优雅退出</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>COPY src</b>源码</div><div class="fl-r">每次改代码只重建这几层<em>.dockerignore 排除 .env、.venv</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>uv sync</b>依赖</div><div class="fl-r">只复制 pyproject + uv.lock 再安装<em>lock 不变就是 CACHED</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>FROM</b>基础镜像</div><div class="fl-r">python:3.12-slim，固定版本<em>不用 latest，不用 alpine</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">compose 的启动批次（今天代码算出来的）</h4>
<div class="arr"><span class="al">第 1 批</span><i>pg</i><i>redis</i><i class="z">-</i></div>
<div class="arr"><span class="al">第 2 批</span><i>api</i><i>worker</i><i class="z">-</i></div>
<div class="arr"><span class="al">第 3 批</span><i>nginx</i><i class="z">-</i><i class="z">-</i></div>
<div class="pair"><div class="box wrong"><b>❌ 连 localhost:5432</b>容器里的 localhost<br>是容器自己</div>
  <div class="box right"><b>✅ 连 postgres:5432</b>compose 网络里<br>服务名就是主机名</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>打包好的模板</td><td>镜像 image</td><td>build 产物</td></tr>
  <tr><td>跑起来的实例</td><td>容器 container</td><td>运行中的进程</td></tr>
  <tr><td>没变就复用</td><td>层缓存</td><td>lock 不变跳过 install</td></tr>
  <tr><td>容器外的硬盘</td><td>volume 数据卷</td><td>-</td></tr>
  <tr><td>等它真的能用</td><td>healthcheck + service_healthy</td><td>-</td></tr></table>`,

  53: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Nginx 是所有流量的<b>前台</b>；线上出事按<b>进程 → 端口 → 日志 → 资源</b>的顺序查</div></div>
<div class="meta"><div class="emo">🛎</div><div class="txt">像酒店<b>前台</b>：客人只跟前台说话，前台再转给对应部门。前台得记下客人的真实房号（真实 IP），送外卖这种一直在说话的电话不能挂（SSE 长连接）。</div></div>
<h4 class="vt">一个请求从浏览器到应用</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🌐</div><b>浏览器</b><span>https://域名</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🛡</div><b>安全组</b><span>只开 80 / 443</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🛎</div><b>Nginx</b><span>HTTPS + location</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🐍</div><b>uvicorn</b><span>api:8000</span></div>
</div>
<h4 class="vt">最常见的三种报错</h4>
<div class="traps">
  <div class="trap"><code>502 Bad Gateway</code><b>后端连不上</b><span>查进程和端口：docker compose ps</span></div>
  <div class="trap"><code>504 Gateway Timeout</code><b>后端太慢</b><span>查慢请求，SSE 调大 proxy_read_timeout</span></div>
  <div class="trap"><code>SSE 一次性出现</code><b>被缓冲了</b><span>proxy_buffering off</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 不传真实 IP</b>应用看到的全是 Nginx<br>登录限流把所有人当一个人</div>
  <div class="box right"><b>✅ 传 X-Real-IP</b>X-Forwarded-For<br>uvicorn 开 --proxy-headers</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>前台转接</td><td>反向代理</td><td>Vite 的 server.proxy</td></tr>
  <tr><td>按路径分流</td><td>location</td><td>路由匹配</td></tr>
  <tr><td>攒着再发</td><td>proxy_buffering</td><td>-</td></tr>
  <tr><td>谁在占端口</td><td>ss -lntp / lsof -i</td><td>-</td></tr>
  <tr><td>常驻服务管理</td><td>systemd</td><td>pm2</td></tr></table>`,

  54: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">push 到 main，机器人<b>自动检查、测试、打包、上线</b>，上线不健康就<b>自动退回</b>上一版</div></div>
<div class="meta"><div class="emo">🏭</div><div class="txt">像工厂的<b>流水线</b>：每个零件先过质检（ruff、pytest），合格才装箱贴批次号（镜像 tag），出厂后抽检（冒烟检查），不合格整批召回（回滚）。</div></div>
<h4 class="vt">一次 push 触发的流水线</h4>
<div class="steps">
  <div class="st"><b>1</b><span>ruff check + ruff format --check：代码规范</span></div>
  <div class="st"><b>2</b><span>pytest：services 起真实 PostgreSQL 和 Redis</span></div>
  <div class="st"><b>3</b><span>构建镜像，tag = commit sha，推到阿里云 ACR</span></div>
  <div class="st"><b>4</b><span>SSH 到 ECS：拉镜像 → 跑迁移 → 重启 api、worker</span></div>
  <div class="st ok"><b>✓</b><span>冒烟检查 /health 并核对版本号，失败就切回上一个 tag</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🏷 只用 latest</h4><div class="sr bad">不知道线上是哪一版</div><div class="sr bad">回滚无处可退</div><div class="sr">冒烟分不清新旧</div></div>
  <div class="side b"><h4>🔖 用 commit sha</h4><div class="sr ok">版本一目了然</div><div class="sr ok">回滚 = 换回上一个 tag</div><div class="sr">/health 返回 version 可核对</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>每次提交自动检查</td><td>CI</td><td>Vercel 的构建检查</td></tr>
  <tr><td>检查通过自动上线</td><td>CD</td><td>Vercel 自动部署</td></tr>
  <tr><td>加密保存的密钥</td><td>GitHub Secrets</td><td>Vercel 环境变量</td></tr>
  <tr><td>上线后马上抽检</td><td>冒烟检查</td><td>-</td></tr>
  <tr><td>退回上一版</td><td>回滚 rollback</td><td>Instant Rollback</td></tr></table>`,

  55: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M8：任务交给 <b>Worker</b> 跑，整套服务<b>部署到 ECS</b>，阶段一的后端骨架正式上线</div></div>
<div class="meta"><div class="emo">🚀</div><div class="txt">像新店<b>开业</b>：后厨能接单并处理失败订单（Worker 与重试），整套设备搬进门店（compose 上 ECS），门口挂上营业牌（外网能访问 /health）。</div></div>
<h4 class="vt">M8 的部署是套娃结构</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>阿里云 ECS</b>安全组只开 80 / 443，22 限制来源<i>≈ 一台云服务器</i></div>
  <div class="nb n2"><div class="nl"><b>docker compose</b>一个内网，服务名互相访问<i>≈ 一个 monorepo 的 dev 命令</i></div>
    <div class="nb n3"><div class="nl"><b>5 个容器</b>nginx · api · worker · postgres · redis<i>只有 nginx 对外</i></div></div></div></div></div>
<h4 class="vt">一个任务的状态只能这样走</h4>
<div class="gates">
  <div class="gt g-in"><b>pending → running</b>UPDATE ... WHERE status = 'pending'<span>两个 Worker 抢，只有一个成功</span></div>
  <div class="gt g-chk"><b>running → retrying</b>失败 3 次以内<span>2s、4s、8s 后再执行</span></div>
  <div class="gt g-safe"><b>succeeded / failed</b>终态，不能再改<span>failed 写进死信表</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>只能按规定路线变</td><td>状态机</td><td>XState / reducer</td></tr>
  <tr><td>带旧值的更新</td><td>条件更新</td><td>乐观锁</td></tr>
  <tr><td>云上防火墙</td><td>安全组</td><td>-</td></tr>
  <tr><td>挂营业牌</td><td>健康检查 /health</td><td>-</td></tr></table>`,

  56: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">阶段一收官：8 周、8 个里程碑，拼成一个<b>能上线的 Python 后端</b></div></div>
<div class="meta"><div class="emo">🏁</div><div class="txt">像盖房子封顶后的<b>验房</b>：从地基到屋顶每一层都敲一敲，空响的地方记下来，搬家具（LLM、Agent）之前先补好。</div></div>
<div class="tree">
  <div class="tn top">🏠 YokeAgent 后端骨架<i>阶段一成果</i></div>
  <div class="tk">
    <div class="tn">🐍 语言<i>第 1～4 周：语法、类型、asyncio</i></div>
    <div class="tn">🌐 Web 与数据<i>第 5～6 周：FastAPI、PostgreSQL</i></div>
    <div class="tn">🔐 安全与缓存<i>第 7 周：JWT、RBAC、Redis</i></div>
    <div class="tn shared">🚀 交付<i>第 8 周：队列、Docker、CI</i></div>
  </div>
</div>
<h4 class="vt">今天约 2.5 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>画部署图</b><span>不看资料</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>第 50～55 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">20'</div><b>阶段总复盘</b><span>每周一句话</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>两轮面试</b><span>项目深挖 + Python 后端</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">15'</div><b>写总结</b><span>phase1.md</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>8 周的成果</td><td>后端骨架 M1～M8</td></tr>
  <tr><td>敲一敲哪里空</td><td>阶段复盘</td></tr>
  <tr><td>一分钟讲清项目</td><td>项目电梯演讲</td></tr></table>`,
});
