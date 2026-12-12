# 服务器端：线上版本和上一个版本互换（再执行一次就换回来）
BAK=$SITE-bak
[ -d "$BAK" ] || { echo "❌ 没有可回滚的版本（$BAK 不存在）"; exit 1; }

swap() { rm -rf "$SITE-rb"; mv "$SITE" "$SITE-rb"; mv "$BAK" "$SITE"; mv "$SITE-rb" "$BAK"; }
swap
# 新格式的版本自带 nginx.conf；老版本没有，就继续用当前配置（目录结构相同，兼容）
if [ -f "$SITE/nginx.conf" ] && ! install_conf "$SITE/nginx.conf"; then
  swap; echo "❌ 回滚版本的 Nginx 配置测试失败，已换回，线上未改动"; exit 1
fi
nginx -s reload
start_api
if ! healthy; then echo "❌ 回滚后健康检查失败，请人工检查（可以再执行一次 --rollback 换回）"; exit 1; fi
pm2 save --force >/dev/null
echo "✅ 已回滚，线上首页 sha256：$(sha256sum "$SITE/index.html" | cut -c1-12)"
