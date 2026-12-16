# 部署前自检：① 用规则检查 Dockerfile 常见坑 ② 按 depends_on 算出 compose 的启动顺序
from graphlib import TopologicalSorter

BAD_DOCKERFILE = """\
FROM python:latest
ENV OPENAI_API_KEY=sk-xxxx
COPY . /app
RUN pip install -r /app/requirements.txt
CMD python main.py
"""

GOOD_DOCKERFILE = """\
FROM python:3.12-slim AS base
COPY --from=ghcr.io/astral-sh/uv:0.13.0 /uv /bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY src ./src
RUN useradd -m app
USER app
CMD ["/app/.venv/bin/uvicorn", "yoke.main:app", "--host", "0.0.0.0", "--port", "8000"]
"""


def lint(dockerfile: str) -> list[str]:
    lines = [l.strip() for l in dockerfile.splitlines() if l.strip()]
    issues: list[str] = []
    first_from = next(l for l in lines if l.startswith("FROM"))
    if ":latest" in first_from or ":" not in first_from.split()[1]:
        issues.append("基础镜像要固定版本，别用 latest")
    if any(l.startswith(("ENV", "ARG")) and ("KEY" in l or "SECRET" in l or "PASSWORD" in l) for l in lines):
        issues.append("密钥不能写进镜像，运行时用环境变量 / secrets 注入")
    copy_all = next((i for i, l in enumerate(lines) if l.startswith("COPY . ")), None)
    install = next((i for i, l in enumerate(lines) if "install" in l or "uv sync" in l), None)
    if copy_all is not None and install is not None and copy_all < install:
        issues.append("先 COPY 依赖清单再装依赖，最后 COPY 源码，才能命中层缓存")
    if not any(l.startswith("USER") for l in lines):
        issues.append("没有 USER，容器会以 root 运行")
    cmd = next((l for l in lines if l.startswith("CMD")), "")
    if cmd and not cmd.startswith('CMD ["'):
        issues.append("CMD 用 exec 格式 [...]，否则进程收不到 SIGTERM，无法优雅退出")
    return issues


for name, df in [("坏例子", BAD_DOCKERFILE), ("好例子", GOOD_DOCKERFILE)]:
    found = lint(df)
    print(f"{name}: {len(found)} 个问题")
    for i in found:
        print("  -", i)

# compose 里的 depends_on：key 依赖 value 里的服务（condition: service_healthy）
compose = {
    "nginx": {"depends_on": ["api"]},
    "api": {"depends_on": ["postgres", "redis"], "healthcheck": "GET /health"},
    "worker": {"depends_on": ["postgres", "redis"]},
    "postgres": {"depends_on": [], "healthcheck": "pg_isready -U yoke"},
    "redis": {"depends_on": [], "healthcheck": "redis-cli ping"},
}
ts = TopologicalSorter({k: v["depends_on"] for k, v in compose.items()})
ts.prepare()
batch_no = 1
while ts.is_active():
    ready = sorted(ts.get_ready())  # 同一批可以并行启动
    print(f"第 {batch_no} 批启动:", ", ".join(ready))
    ts.done(*ready)
    batch_no += 1
need_hc = {d for v in compose.values() for d in v["depends_on"]}
print("被依赖但没写 healthcheck:", sorted(s for s in need_hc if "healthcheck" not in compose[s]) or "无")
