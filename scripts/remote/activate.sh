# 服务器端：组装上传的分片 → 以线上版本为底还原出完整新版本 → 按清单逐个校验 → 换 Nginx 配置 → 切换 → 重启 → 健康检查
# 任何一步失败都不动线上版本；切换后健康检查不通过自动回滚。额外变量：SUM（变更包的 sha256）
NEW=$SITE-new
BAK=$SITE-bak
TGZ=$WORK/$APP.tgz

cat "$WORK/$APP.parts"/* > "$WORK/$APP.b64"
rm -rf "$WORK/$APP.parts"
base64 -d < "$WORK/$APP.b64" > "$TGZ"
rm -f "$WORK/$APP.b64"
echo "$SUM  $TGZ" | sha256sum -c --quiet - || { echo "❌ 变更包校验失败（上传不完整），线上版本未改动"; exit 1; }

rm -rf "$NEW"
mkdir -p "$NEW" "$DATA"
if [ -d "$SITE" ]; then cp -a "$SITE/." "$NEW/"; fi      # 没变的文件直接沿用线上的
tar -xzf "$TGZ" -C "$NEW"
rm -f "$TGZ"
cd "$NEW"
# 清单里没有的旧文件删掉，再逐个校验：底版本被改过、变更包缺文件，都会在这里失败
find . -type f ! -name MANIFEST.sha256 | LC_ALL=C sort > "$WORK/$APP.have"
awk '{print $2}' MANIFEST.sha256 | LC_ALL=C sort > "$WORK/$APP.want"
comm -23 "$WORK/$APP.have" "$WORK/$APP.want" | while read -r f; do rm -f "$f"; done
find . -mindepth 1 -type d -empty -delete
if ! sha256sum -c --quiet MANIFEST.sha256; then cd /; rm -rf "$NEW"; echo "❌ 文件校验失败，线上版本未改动"; exit 1; fi
cd /

if ! install_conf "$NEW/nginx.conf"; then rm -rf "$NEW"; echo "❌ Nginx 配置测试失败，已恢复原配置，线上版本未改动"; exit 1; fi

# 切换：旧版本留在 $BAK，可以 bash deploy.sh --rollback 切回
rm -rf "$BAK"
if [ -d "$SITE" ]; then mv "$SITE" "$BAK"; fi
mv "$NEW" "$SITE"
nginx -s reload
start_api

if ! healthy; then
  echo "❌ 健康检查失败，自动回滚到上一个版本。服务日志："
  pm2 logs "$APP" --lines 20 --nostream 2>&1 | tail -20 || true
  rm -rf "$SITE-failed"
  mv "$SITE" "$SITE-failed"
  if [ -d "$BAK" ]; then mv "$BAK" "$SITE"; fi
  restore_conf
  nginx -s reload
  start_api
  if healthy; then echo "已回滚，线上是上一个版本；失败的版本留在 $SITE-failed"; else echo "⚠️ 回滚后仍不健康，请人工检查"; fi
  exit 1
fi

pm2 save --force >/dev/null
(firewall-cmd --query-port="$PORT/tcp" >/dev/null 2>&1 || { firewall-cmd --add-port="$PORT/tcp" --permanent && firewall-cmd --reload; }) >/dev/null 2>&1 || true
echo "✅ 已切换到新版本"
