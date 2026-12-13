# 用户画像：从多条记忆里汇总出结构化画像（带置信度和证据），再按画像个性化 system prompt
from collections import Counter
from dataclasses import dataclass


@dataclass(frozen=True)
class Observation:
    field: str
    value: str
    day: int  # 第几天观察到的
    explicit: bool  # 用户亲口说的（True）还是从行为推断的（False）


OBS = [
    Observation("lang", "TypeScript", 1, True),
    Observation("lang", "Python", 20, False),  # 最近在学 Python，推断
    Observation("lang", "Python", 25, False),
    Observation("lang", "Python", 28, False),
    Observation("level", "senior", 1, True),
    Observation("style", "先结论后细节", 3, True),
    Observation("style", "要详细推导", 9, False),
]


def build_profile(obs: list[Observation], today: int) -> dict[str, dict]:
    profile: dict[str, dict] = {}
    for f in sorted({o.field for o in obs}):
        votes: Counter[str] = Counter()
        for o in obs:
            if o.field != f:
                continue
            weight = 3.0 if o.explicit else 1.0  # 明说的权重是推断的 3 倍
            weight *= 0.5 ** ((today - o.day) / 30)  # 越近越可信，半衰期 30 天
            votes[o.value] += weight
        (best, w), total = votes.most_common(1)[0], sum(votes.values())
        evidence = sum(1 for o in obs if o.field == f and o.value == best)
        profile[f] = {"value": best, "confidence": round(w / total, 2), "evidence": evidence}
    return profile


def render_prompt(profile: dict[str, dict], min_conf: float = 0.6) -> str:
    lines = ["你是 YokeAgent 助手。"]
    templates = {"lang": "示例代码默认用 {}。", "level": "用户水平：{}，跳过入门解释。", "style": "回答风格：{}。"}
    for f, p in profile.items():
        if p["confidence"] >= min_conf:  # 拿不准的画像不写进 prompt，避免"自作多情"
            lines.append(templates[f].format(p["value"]))
    return "\n".join(lines)


profile = build_profile(OBS, today=30)
for f, p in profile.items():
    print(f, p)
print("--- 个性化 system prompt ---")
print(render_prompt(profile))
print("--- 用户纠正：'还是用 TS 写' ---")
OBS.append(Observation("lang", "TypeScript", 30, True))
print("lang ->", build_profile(OBS, today=30)["lang"])
print(render_prompt(build_profile(OBS, today=30)).splitlines()[1])
