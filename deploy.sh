#!/usr/bin/env bash
# 部署 Fullstack 365 到阿里云 ECS（走 Cloud Assistant，不依赖 SSH）
#   bash deploy.sh             检查 → 出发布包 → 只上传有变化的文件 → 服务器按清单逐个校验 → 切换 → 健康检查（失败自动回滚）→ 外网核对
#   bash deploy.sh --rollback  线上和上一个版本互换（再执行一次换回来）
# 前置：aliyun CLI 已配置 default profile；服务器参数放在 deploy.env（不进 Git），模板见 deploy.env.example
# 服务器上执行的脚本在 scripts/remote/，tests/deploy.test.js 用假的 nginx / pm2 / curl 在本地跑过同一份
set -euo pipefail
cd "$(dirname "$0")"
[ -f deploy.env ] && . ./deploy.env
: "${ECS_INSTANCE:?请在 deploy.env 里设置 ECS_INSTANCE（阿里云实例 ID）}"
: "${ECS_HOST:?请在 deploy.env 里设置 ECS_HOST（服务器公网 IP 或域名）}"
INSTANCE=$ECS_INSTANCE
REGION=${ECS_REGION:-cn-beijing}
SG=${ECS_SG:-}
APP=fullstack365
PORT=8090          # 外网端口（Nginx）
API_PORT=3005      # 内网端口（Node 同步服务）
SITE=/www/wwwroot/$APP
DATA=/www/wwwroot/$APP-data   # 进度数据，放在站点目录外，重部署不受影响
CONF=/www/server/panel/vhost/nginx/$APP.conf
URL=http://$ECS_HOST:$PORT
TMP=$(mktemp -d "/tmp/$APP-deploy.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

api() {  # 调阿里云 API；返回的不是正常 JSON（限流 / 连接中断 / 错误码）时退避重试
  local o i
  for i in 1 2 3 4 5 6; do
    o=$(aliyun "$@" 2>&1)
    if printf '%s' "$o" | python3 -c 'import sys,json; d=json.load(sys.stdin); sys.exit(1 if "Code" in d else 0)' 2>/dev/null; then printf '%s' "$o"; return 0; fi
    sleep $((i * 2))
  done
  echo "阿里云 API 连续失败：$(printf '%s' "$o" | head -c 200)" >&2; return 1
}

run() {  # run <超时秒数> <脚本内容>：在服务器上执行，打印输出，失败返回非 0
  local iid s out
  iid=$(api ecs RunCommand --region "$REGION" --Type RunShellScript --Timeout "$1" \
    --InstanceId.1 "$INSTANCE" --CommandContent "$2" \
    | python3 -c "import sys,json; print(json.load(sys.stdin)['InvokeId'])") || return 1
  [ -n "$iid" ] || return 1
  while :; do
    out=$(api ecs DescribeInvocationResults --region "$REGION" --InvokeId "$iid") || return 1
    s=$(printf '%s' "$out" | python3 -c "import sys,json; print(json.load(sys.stdin)['Invocation']['InvocationResults']['InvocationResult'][0]['InvocationStatus'])")
    case "$s" in Running|Pending) sleep 3;; *) break;; esac
  done
  printf '%s' "$out" | python3 -c "import sys,json,base64; print(base64.b64decode(json.load(sys.stdin)['Invocation']['InvocationResults']['InvocationResult'][0].get('Output','')).decode())"
  [ "$s" = "Success" ] || { echo "❌ 远程命令失败：$s"; return 1; }
}

remote() {  # remote <超时秒数> <scripts/remote 下的脚本> [额外变量赋值...]：拼上变量和公用函数后在服务器上执行
  local t=$1 f=$2; shift 2
  run "$t" "$(printf '#!/bin/bash\nAPP=%s SITE=%s DATA=%s PORT=%s API_PORT=%s CONF=%s\n' "$APP" "$SITE" "$DATA" "$PORT" "$API_PORT" "$CONF"; [ $# -gt 0 ] && printf '%s\n' "$@"; cat scripts/remote/lib.sh "scripts/remote/$f")"
}

check_public() {  # check_public [本地首页]：从外网核对首页、缓存头、安全头、接口，server.js 不能外露
  local bad=0 h asset
  h=$(curl -fsS --max-time 15 -D - -o "$TMP/live.html" "$URL/") || { echo "❌ 外网打不开 $URL/"; return 1; }
  grep -qi '^content-security-policy:' <<<"$h" || { echo "❌ 首页缺少安全响应头"; bad=1; }
  grep -qi '^cache-control: no-cache' <<<"$h" || { echo "❌ 首页应该是 no-cache"; bad=1; }
  if [ -n "${1:-}" ]; then cmp -s "$TMP/live.html" "$1" || { echo "❌ 线上首页和发布包不一致"; bad=1; }; fi
  asset=$(grep -o 'app\.js?v=[0-9a-f]*' "$TMP/live.html" | head -1 || true)
  if [ -n "$asset" ]; then curl -fsSI --max-time 15 "$URL/$asset" | grep -qi '^cache-control:.*immutable' || { echo "❌ $asset 没有长期缓存"; bad=1; }; fi
  curl -fsS --max-time 15 "$URL/api/health" | grep -q '"ok":true' || { echo "❌ /api/health 不通"; bad=1; }
  [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$URL/server.js")" = 404 ] || { echo "❌ server.js 能从外网访问"; bad=1; }
  [ $bad = 0 ] && echo "外网核对通过：首页、缓存、安全头、接口都正常"
  return $bad
}

if [ "${1:-}" = "--rollback" ]; then
  remote 120 rollback.sh
  check_public
  exit
fi

# 1. 部署前检查：重建课程索引 → 结构校验 → 全部测试 → 内容审计，任何一步失败都不部署
node scripts/build-index.js
node tests/validate-days.js --no-run > "$TMP/validate.log" || { tail -20 "$TMP/validate.log"; echo "❌ 课程校验失败"; exit 1; }
node --test tests/*.test.js > "$TMP/test.log" 2>&1 || { tail -30 "$TMP/test.log"; echo "❌ 测试失败"; exit 1; }
node tests/audit-content.js > "$TMP/audit.log" || { cat "$TMP/audit.log"; echo "❌ 内容审计失败"; exit 1; }
echo "部署前检查通过"

# 2. 发布包；和服务器上现有文件逐个比哈希，只把有变化的打进变更包
node scripts/release.js build "$TMP/rel" --site "$SITE" --port "$PORT" --api-port "$API_PORT" --app "$APP"
run 60 "cd $SITE 2>/dev/null && find . -type f | LC_ALL=C sort | xargs -r sha256sum; true" > "$TMP/remote.sums"
CHANGED=$(node scripts/release.js delta "$TMP/rel" "$TMP/remote.sums" "$TMP/delta.tgz")
SUM=$(node -e 'process.stdout.write(require("crypto").createHash("sha256").update(require("fs").readFileSync(process.argv[1])).digest("hex"))' "$TMP/delta.tgz")
base64 < "$TMP/delta.tgz" > "$TMP/delta.b64"
echo "$CHANGED 个文件有变化，变更包 $(du -h "$TMP/delta.tgz" | cut -f1)"

# 3. 分片并行上传（Cloud Assistant 单条命令约 16KB 上限；每片 12KB，5 路并行，失败重试 3 次）
upload_part() {  # upload_part <本地分片> <序号>
  local f="$1" i="$2" try
  for try in 1 2 3; do
    if run 60 "mkdir -p /tmp/$APP.parts && printf '%s' '$(cat "$f")' > /tmp/$APP.parts/$i" > "$TMP/up.$i.log" 2>&1; then return 0; fi
    sleep $((try * 2))
  done
  echo "❌ 分片 $i 上传失败：$(tail -3 "$TMP/up.$i.log" | tr '\n' ' ')"; return 1
}
split -b 12000 -a 4 "$TMP/delta.b64" "$TMP/part."
run 30 "rm -rf /tmp/$APP.parts && mkdir -p /tmp/$APP.parts" >/dev/null
TOTAL=$(ls "$TMP"/part.* | wc -l | tr -d ' ')
echo "共 $TOTAL 个分片，开始上传"
i=0; failed=0; pids=()
for f in "$TMP"/part.*; do
  upload_part "$f" "$(printf '%04d' $i)" & pids+=($!)
  i=$((i + 1))
  if [ ${#pids[@]} -ge 5 ]; then for p in "${pids[@]}"; do wait "$p" || failed=1; done; pids=(); printf '.'; fi
done
for p in ${pids[@]+"${pids[@]}"}; do wait "$p" || failed=1; done
echo
[ $failed = 0 ] || { echo "❌ 有分片上传失败，已中止（线上版本未改动）"; exit 1; }

# 4. 服务器：组装、逐个校验、换 Nginx 配置、切换、重启、健康检查（失败自动回滚）
remote 300 activate.sh "SUM=$SUM"

# 5. 安全组（已存在会报错，忽略）
if [ -n "$SG" ]; then
  aliyun ecs AuthorizeSecurityGroup --region "$REGION" --SecurityGroupId "$SG" --IpProtocol tcp \
    --PortRange "$PORT/$PORT" --SourceCidrIp 0.0.0.0/0 --Description "$APP" >/dev/null 2>&1 || true
fi

# 6. 外网核对：线上首页必须和这次的发布包一字不差
check_public "$TMP/rel/index.html"
echo "✅ 部署完成：$URL/"
