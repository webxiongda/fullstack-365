# 人工审批接口：乐观锁防并发、幂等键防重复点击、过期、高风险二次确认，结果作为事件推给所有页面
from typing import Literal

from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel

NOW = 100                                               # 固定的"当前时间"，保证输出确定
APPROVALS = {
    "a1": {"status": "pending", "version": 1, "risk": "high", "action": "退款 4999 元", "expires_at": 200},
    "a2": {"status": "pending", "version": 1, "risk": "low", "action": "发送邮件", "expires_at": 90},
}
IDEMPOTENT: dict[str, dict] = {}                        # 幂等键 -> 第一次的响应（真实项目放 Redis，设 TTL）
EVENTS: list[dict] = []                                 # 要通过 SSE 推出去的事件

class Decision(BaseModel):
    decision: Literal["approve", "reject"]
    version: int                                        # 前端看到的版本号，用来做乐观锁
    confirm_text: str = ""                              # 高风险操作要手输确认文字

app = FastAPI()

@app.post("/approvals/{aid}/decision")
def decide(aid: str, body: Decision, idempotency_key: str = Header()) -> dict:
    if idempotency_key in IDEMPOTENT:
        return IDEMPOTENT[idempotency_key]              # 同一次点击重放：返回第一次的结果，不重复执行
    a = APPROVALS[aid]
    if a["status"] == "pending" and a["expires_at"] < NOW:
        a["status"] = "expired"
    if a["status"] == "expired":
        raise HTTPException(410, "审批已过期，Agent 已按超时策略处理")
    if a["version"] != body.version or a["status"] != "pending":
        raise HTTPException(409, f"已被处理：{a['status']}（v{a['version']}），请刷新")
    if a["risk"] == "high" and body.decision == "approve" and body.confirm_text != a["action"]:
        raise HTTPException(422, f"高风险操作请输入「{a['action']}」确认")
    a.update(status="approved" if body.decision == "approve" else "rejected", version=a["version"] + 1)
    EVENTS.append({"type": "approval.resolved", "approval_id": aid, "status": a["status"]})
    IDEMPOTENT[idempotency_key] = resp = {"approval_id": aid, "status": a["status"], "version": a["version"]}
    return resp

client = TestClient(app)
def call(label: str, aid: str, key: str, **body) -> None:
    r = client.post(f"/approvals/{aid}/decision", json=body, headers={"Idempotency-Key": key})
    print(f"{label}: {r.status_code} {r.json()}")

call("① 没输确认文字", "a1", "k0", decision="approve", version=1)
call("② 输对确认文字", "a1", "k1", decision="approve", version=1, confirm_text="退款 4999 元")
call("③ 连点两次（同一幂等键）", "a1", "k1", decision="approve", version=1, confirm_text="退款 4999 元")
call("④ 另一个标签页点了拒绝", "a1", "k2", decision="reject", version=1)
call("⑤ 处理已过期的审批", "a2", "k3", decision="approve", version=1)
print("推给前端的事件:", EVENTS)
