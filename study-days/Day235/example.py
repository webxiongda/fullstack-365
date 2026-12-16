# ① 分析 Nginx access.log（等价于 awk / sort / uniq 那套命令）② 模拟 location 匹配规则
import re
from collections import Counter

# log_format 里加了 $request_time（秒），排查慢请求必备
LOG = """\
1.2.3.4 - - [12/Dec/2026:10:00:01 +0800] "GET /api/agents HTTP/1.1" 200 512 0.031
1.2.3.4 - - [12/Dec/2026:10:00:02 +0800] "POST /api/login HTTP/1.1" 401 64 0.120
5.6.7.8 - - [12/Dec/2026:10:00:02 +0800] "GET /api/agents/a1 HTTP/1.1" 200 256 0.012
1.2.3.4 - - [12/Dec/2026:10:00:03 +0800] "POST /api/login HTTP/1.1" 429 48 0.002
9.9.9.9 - - [12/Dec/2026:10:00:04 +0800] "POST /api/runs HTTP/1.1" 502 157 0.001
5.6.7.8 - - [12/Dec/2026:10:00:05 +0800] "GET /api/runs/r1/events HTTP/1.1" 504 157 60.002
1.2.3.4 - - [12/Dec/2026:10:00:06 +0800] "GET /health HTTP/1.1" 200 15 0.001
5.6.7.8 - - [12/Dec/2026:10:00:07 +0800] "GET /api/agents HTTP/1.1" 200 512 0.045
"""
PAT = re.compile(r'(\S+) .*?"(\w+) (\S+) [^"]+" (\d{3}) \d+ ([\d.]+)')
rows = [PAT.match(line).groups() for line in LOG.splitlines()]

status = Counter(r[3] for r in rows)
print("状态码:", dict(sorted(status.items())))
print("请求最多的 IP:", Counter(r[0] for r in rows).most_common(1))
print("5xx:", [(r[2], r[3]) for r in rows if r[3].startswith("5")])
times = sorted(float(r[4]) for r in rows)
p95 = times[min(len(times) - 1, int(len(times) * 0.95))]
print("最慢请求:", max(rows, key=lambda r: float(r[4]))[2], "p95 耗时:", p95)


# Nginx location 选择规则：= 精确 > ^~ 最长前缀 > 正则（按书写顺序）> 普通最长前缀
LOCATIONS = [
    ("=", "/health"),
    ("^~", "/static/"),
    ("~", r"\.(png|jpg)$"),
    ("", "/api/"),
    ("", "/api/runs/"),
    ("", "/"),
]


def match(uri: str) -> str:
    for mod, p in LOCATIONS:
        if mod == "=" and uri == p:
            return f"= {p}"
    prefixes = [(mod, p) for mod, p in LOCATIONS if mod in ("", "^~") and uri.startswith(p)]
    longest = max(prefixes, key=lambda x: len(x[1]))
    if longest[0] == "^~":
        return f"^~ {longest[1]}"  # 命中 ^~ 就不再看正则
    for mod, p in LOCATIONS:
        if mod == "~" and re.search(p, uri):
            return f"~ {p}"
    return longest[1]


for uri in ["/health", "/static/logo.png", "/api/avatar.png", "/api/runs/r1/events", "/api/agents", "/about"]:
    print(f"{uri:<22} -> location {match(uri)}")
