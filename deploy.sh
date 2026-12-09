#!/usr/bin/env bash
# 部署 Fullstack 365 到阿里云 ECS（走 Cloud Assistant，不依赖 SSH）
# 用法：bash deploy.sh
# 前置：aliyun CLI 已配置 default profile（cn-beijing）
set -euo pipefail

# 服务器参数放在 deploy.env（不进 Git），模板见 deploy.env.example
[ -f "$(dirname "$0")/deploy.env" ] && . "$(dirname "$0")/deploy.env"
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

cd "$(dirname "$0")"
# 部署前检查：重建课程索引 → 结构校验 → 单元测试 → 内容审计，任何一步失败都不部署
node scripts/build-index.js
node tests/validate-days.js --no-run > /tmp/$APP-validate.log || { tail -20 /tmp/$APP-validate.log; echo "❌ 课程校验失败"; exit 1; }
node --test tests/*.test.js > /tmp/$APP-test.log 2>&1 || { tail -30 /tmp/$APP-test.log; echo "❌ 测试失败"; exit 1; }
node tests/audit-content.js > /tmp/$APP-audit.log || { cat /tmp/$APP-audit.log; echo "❌ 内容审计失败"; exit 1; }
echo "部署前检查通过"
cd web
tar --exclude='data/days/SPEC.md' -czf /tmp/$APP.tgz index.html app.css app.js server.js data
base64 -i /tmp/$APP.tgz > /tmp/$APP.b64
echo "打包完成：$(du -h /tmp/$APP.tgz | cut -f1)"

api() {  # 调阿里云 API；返回的不是 JSON（限流 / 连接中断）时退避重试
  local o i
  for i in 1 2 3 4 5 6; do
    o=$(aliyun "$@" 2>&1)
    # 只有正常结果才返回；限流、网络断开、错误码（返回里带 Code 字段）都退避重试
    if printf '%s' "$o" | python3 -c 'import sys,json; d=json.load(sys.stdin); sys.exit(1 if "Code" in d else 0)' 2>/dev/null; then printf '%s' "$o"; return 0; fi
    sleep $((i * 2))
  done
  echo "阿里云 API 连续失败：$(printf '%s' "$o" | head -c 200)" >&2; return 1
}

run() {  # run <timeout> <script>
  local iid s out
  iid=$(api ecs RunCommand --region $REGION --Type RunShellScript --Timeout "$1" \
    --InstanceId.1 $INSTANCE --CommandContent "$2" \
    | python3 -c "import sys,json; print(json.load(sys.stdin)['InvokeId'])") || return 1
  [ -n "$iid" ] || return 1
  while :; do
    out=$(api ecs DescribeInvocationResults --region $REGION --InvokeId "$iid") || return 1
    s=$(printf '%s' "$out" | python3 -c "import sys,json; print(json.load(sys.stdin)['Invocation']['InvocationResults']['InvocationResult'][0]['InvocationStatus'])")
    case "$s" in Running|Pending) sleep 3;; *) break;; esac
  done
  printf '%s' "$out" | python3 -c "import sys,json,base64; print(base64.b64decode(json.load(sys.stdin)['Invocation']['InvocationResults']['InvocationResult'][0].get('Output','')).decode())"
  [ "$s" = "Success" ] || { echo "❌ 远程命令失败：$s"; return 1; }
}

# 1. 分片并行上传（Cloud Assistant 单条命令约 16KB 上限；每片 12KB，5 路并行，失败重试 3 次）
upload_part() {  # upload_part <本地分片> <序号>
  local f="$1" i="$2" try
  for try in 1 2 3; do
    if run 60 "mkdir -p /tmp/$APP.parts && printf '%s' '$(cat "$f")' > /tmp/$APP.parts/$i" > /tmp/$APP.up.$i.log 2>&1; then rm -f /tmp/$APP.up.$i.log; return 0; fi
    sleep $((try * 2))
  done
  echo "❌ 分片 $i 上传失败：$(tail -3 /tmp/$APP.up.$i.log | tr '\n' ' ')"; return 1
}
rm -f /tmp/$APP.part.*
split -b 12000 -a 3 /tmp/$APP.b64 /tmp/$APP.part.
run 30 "rm -rf /tmp/$APP.parts && mkdir -p /tmp/$APP.parts" >/dev/null
TOTAL=$(ls /tmp/$APP.part.* | wc -l | tr -d ' ')
echo "共 $TOTAL 个分片，开始并行上传"
i=0; failed=0; pids=()
for f in /tmp/$APP.part.*; do
  upload_part "$f" "$(printf '%04d' $i)" & pids+=($!)
  i=$((i + 1))
  if [ ${#pids[@]} -ge 5 ]; then for p in "${pids[@]}"; do wait "$p" || failed=1; done; pids=(); printf '.'; fi
done
for p in "${pids[@]}"; do wait "$p" || failed=1; done
echo
[ $failed = 0 ] || { echo "❌ 有分片上传失败，已中止（线上版本未改动）"; exit 1; }
run 60 "cat /tmp/$APP.parts/* > /tmp/$APP.b64 && rm -rf /tmp/$APP.parts && ls /tmp/$APP.parts 2>/dev/null; wc -c < /tmp/$APP.b64" >/dev/null
rm -f /tmp/$APP.part.* /tmp/$APP.b64
LOCAL_SUM=$(shasum -a 256 /tmp/$APP.tgz | cut -d' ' -f1)

# 2. 服务器：校验、备份、解压、PM2、Nginx、防火墙
run 180 "$(cat <<EOF
set -eo pipefail
export PATH=\$PATH:/usr/local/bin
base64 -d /tmp/$APP.b64 > /tmp/$APP.tgz
echo "$LOCAL_SUM  /tmp/$APP.tgz" | sha256sum -c -
[ -d $SITE ] && rm -rf $SITE-bak && mv $SITE $SITE-bak
mkdir -p $SITE $DATA && tar -xzf /tmp/$APP.tgz -C $SITE && rm -f /tmp/$APP.tgz /tmp/$APP.b64
pm2 delete $APP >/dev/null 2>&1 || true
PORT=$API_PORT DATA_DIR=$DATA pm2 start $SITE/server.js --name $APP --max-memory-restart 120M >/dev/null
pm2 save --force >/dev/null
cat > /www/server/panel/vhost/nginx/$APP.conf <<'NG'
server {
    listen $PORT;
    server_name _;
    root $SITE;
    index index.html;
    access_log /www/wwwlogs/$APP.access.log;
    error_log  /www/wwwlogs/$APP.error.log;
    location = /server.js { return 404; }
    location /api/ai/ {
        proxy_pass http://127.0.0.1:$API_PORT;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 150s;
        client_max_body_size 128k;
    }
    location /api/ {
        proxy_pass http://127.0.0.1:$API_PORT;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        client_max_body_size 3m;
    }
    location ~* \.(js|css)\$ { add_header Cache-Control "no-cache"; }
}
NG
nginx -t 2>&1 | tail -1 && nginx -s reload
(firewall-cmd --query-port=$PORT/tcp >/dev/null 2>&1 || { firewall-cmd --add-port=$PORT/tcp --permanent && firewall-cmd --reload; }) >/dev/null 2>&1 || true
sleep 1
curl -fsS http://127.0.0.1:$API_PORT/api/health && echo
curl -fsS -o /dev/null -w 'nginx %{http_code}\n' http://127.0.0.1:$PORT/
EOF
)"

# 3. 安全组（已存在会报错，忽略）
[ -n "$SG" ] && aliyun ecs AuthorizeSecurityGroup --region $REGION --SecurityGroupId $SG --IpProtocol tcp \
  --PortRange "$PORT/$PORT" --SourceCidrIp 0.0.0.0/0 --Description "$APP" >/dev/null 2>&1 || true

echo "✅ 部署完成：http://$ECS_HOST:$PORT/"
