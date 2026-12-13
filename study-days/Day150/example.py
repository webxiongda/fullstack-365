# 记忆写入策略（值不值得记、去重、冲突覆盖）+ 遗忘（重要度 × 时间衰减 + 访问加分）
import re
from dataclasses import dataclass

DAY, NOW = 86400, 1_700_000_000  # 固定时钟，输出可复现


def fake_extract(msg: str) -> dict | None:
    # 假模型：把一句话抽取成 {key, value, importance}，抽不出稳定事实就返回 None
    rules = [
        (r"记住(.+)", "note", 0.9),
        (r"我(?:更)?喜欢用?(\w+)", "pref.lang", 0.8),
        (r"我在(\w+)工作", "profile.city", 0.7),
    ]
    for pattern, key, imp in rules:
        if m := re.search(pattern, msg):
            return {"key": key, "value": m.group(1), "importance": imp}
    return None


@dataclass
class Mem:
    key: str
    value: str
    importance: float
    created: int
    last_access: int
    hits: int = 0
    pinned: bool = False  # 用户明确说"记住"的，不参与自动遗忘


class MemoryStore:  # 半衰期 30 天，分数低于 0.3 就忘掉
    def __init__(self, half_life_days: float = 30, threshold: float = 0.3) -> None:
        self.items: dict[str, Mem] = {}
        self.half_life, self.threshold = half_life_days, threshold

    def write(self, msg: str, now: int) -> str:
        if re.search(r"\d{11}|密码", msg):  # 敏感信息不进长期记忆
            return "跳过：含敏感信息"
        fact = fake_extract(msg)
        if fact is None:
            return "跳过：闲聊，没有稳定事实"
        old = self.items.get(fact["key"])
        if old and old.value == fact["value"]:
            old.importance = min(1.0, old.importance + 0.1)  # 重复提到 = 更重要
            return f"去重：{fact['key']} 重要度升到 {old.importance:.1f}"
        self.items[fact["key"]] = Mem(fact["key"], fact["value"], fact["importance"], now, now, pinned=fact["key"] == "note")
        return f"{'覆盖' if old else '新增'}：{fact['key']} = {fact['value']}"

    def score(self, m: Mem, now: int) -> float:
        age_days = (now - m.last_access) / DAY
        return m.importance * 0.5 ** (age_days / self.half_life) + 0.05 * m.hits

    def recall(self, key: str, now: int) -> str | None:
        if m := self.items.get(key):
            m.hits, m.last_access = m.hits + 1, now  # 被用到就"续命"
            return m.value
        return None

    def forget(self, now: int) -> list[str]:
        dead = sorted(k for k, m in self.items.items() if not m.pinned and self.score(m, now) < self.threshold)
        for k in dead:
            del self.items[k]
        return dead


store = MemoryStore()
for msg in ["今天天气不错哈哈", "我喜欢用TypeScript", "我的手机号是13800138000", "我在武汉工作",
            "我喜欢用TypeScript", "记住周报每周五发", "我更喜欢用Python"]:
    print(msg, "->", store.write(msg, NOW))

store.recall("profile.city", NOW + 50 * DAY)  # 第 50 天用到了城市
later = NOW + 60 * DAY
for k, m in sorted(store.items.items()):
    print(f"60 天后 {k} score={store.score(m, later):.2f} pinned={m.pinned}")
print("遗忘:", store.forget(later))
print("剩下:", sorted(store.items))
