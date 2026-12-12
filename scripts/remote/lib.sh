# 服务器端公用函数。deploy.sh 发送前把"变量 + 本文件 + activate.sh / rollback.sh"拼成一个脚本，
# 通过阿里云 Cloud Assistant 在服务器上执行；tests/deploy.test.js 用假的 nginx / pm2 / curl 在本地跑同一份脚本。
# 需要的变量：APP SITE DATA PORT API_PORT CONF；可选：WORK（临时目录，默认 /tmp）HEALTH_TRIES（默认 10）
set -eo pipefail
export PATH=$PATH:/usr/local/bin
WORK=${WORK:-/tmp}
HEALTH_TRIES=${HEALTH_TRIES:-10}

# 启动 / 重启 Node 同步服务（进度数据在 DATA，站点目录换了也不受影响）
start_api() {
  pm2 delete "$APP" >/dev/null 2>&1 || true
  PORT=$API_PORT DATA_DIR=$DATA pm2 start "$SITE/server.js" --name "$APP" --max-memory-restart 120M >/dev/null
}

# 健康检查：Node 接口和 Nginx 首页都要通
healthy() {
  local i=0
  while [ "$i" -lt "$HEALTH_TRIES" ]; do
    if curl -fsS -o /dev/null "http://127.0.0.1:$API_PORT/api/health" && curl -fsS -o /dev/null "http://127.0.0.1:$PORT/"; then return 0; fi
    i=$((i + 1)); sleep 1
  done
  return 1
}

# 安装 Nginx 配置：先备份原配置，nginx -t 不通过就恢复原配置并返回失败（坏配置不会留在磁盘上）
install_conf() {  # install_conf <新配置文件>
  local prev=$WORK/$APP.conf.prev
  if [ -f "$CONF" ]; then cp -f "$CONF" "$prev"; else rm -f "$prev"; fi
  cp -f "$1" "$CONF"
  if ! nginx -t >"$WORK/$APP.nginx-t" 2>&1; then
    cat "$WORK/$APP.nginx-t"
    restore_conf
    return 1
  fi
}

# 恢复 install_conf 之前的配置
restore_conf() {
  local prev=$WORK/$APP.conf.prev
  if [ -f "$prev" ]; then cp -f "$prev" "$CONF"; else rm -f "$CONF"; fi
}
