# M48：新能力先走 Feature Flag + 按租户稳定灰度，能力不满足时自动回退旧路径
import hashlib

MODELS = {  # 能力表：接入前按官方文档核对后填写（这里是示例）
    "model-a": {"tool_calls": True, "parallel_tools": False, "image_input": False},
    "model-new": {"tool_calls": True, "parallel_tools": True, "image_input": True},
}
FLAG = {"name": "use_model_new", "enabled": True, "percent": 20, "allow": {"t-internal"}, "deny": {"t-bank"}}


def bucket(tenant: str) -> int:
    """同一个租户永远落在同一个桶（0-99），灰度比例调大时老用户不会来回切"""
    return int(hashlib.sha256(f"{FLAG['name']}:{tenant}".encode()).hexdigest(), 16) % 100


def pick_model(tenant: str, need: set[str]) -> tuple[str, str]:
    if not FLAG["enabled"]:
        return "model-a", "开关已关闭（一键回滚）"
    if tenant in FLAG["deny"]:
        return "model-a", "名单排除（合规要求先不切）"
    if tenant not in FLAG["allow"] and bucket(tenant) >= FLAG["percent"]:
        return "model-a", f"桶 {bucket(tenant)} 不在灰度 {FLAG['percent']}% 内"
    missing = sorted(c for c in need if not MODELS["model-new"].get(c))
    if missing:
        return "model-a", f"新模型缺能力 {missing}，回退"
    return "model-new", "命中灰度" + ("（内部白名单）" if tenant in FLAG["allow"] else f"（桶 {bucket(tenant)}）")


tenants = ["t-internal", "t-bank"] + [f"t-{i:03d}" for i in range(1, 11)]
hit = 0
for t in tenants:
    model, why = pick_model(t, need={"tool_calls", "parallel_tools"})
    hit += model == "model-new"
    print(f"{t:<11} -> {model:<9} {why}")
print(f"切到新模型的租户：{hit}/{len(tenants)}")
print("需要音频输入时：", pick_model("t-internal", {"tool_calls", "audio_input"}))
FLAG["enabled"] = False  # 评测或线上指标变差：关开关就是回滚，不用发版
print("回滚后：", pick_model("t-internal", {"tool_calls"}), pick_model("t-005", {"tool_calls"})[0])
