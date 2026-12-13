import asyncio
import os

# 本机有 SOCKS 代理变量，SDK 初始化 Trace 导出器时会建 httpx 客户端而报错；今天不联网，先清掉
for k in [k for k in os.environ if k.lower().endswith("_proxy")]:
    del os.environ[k]

from openai.types.responses import ResponseFunctionToolCall, ResponseOutputMessage, ResponseOutputText
from agents import (Agent, GuardrailFunctionOutput, InputGuardrailTripwireTriggered, Model,
                    ModelResponse, Runner, Usage, function_tool, input_guardrail, set_tracing_disabled)

set_tracing_disabled(True)  # 不联网：关闭上报到 OpenAI 的 Trace


def text(t: str) -> ResponseOutputMessage:
    return ResponseOutputMessage(id="msg", type="message", role="assistant", status="completed",
                                 content=[ResponseOutputText(type="output_text", text=t, annotations=[])])


def call(name: str, args: str, cid: str) -> ResponseFunctionToolCall:
    return ResponseFunctionToolCall(id=cid, call_id=cid, type="function_call", name=name, arguments=args)


class FakeModel(Model):
    """实现 Model 接口：按剧本依次返回固定输出，同时打印 SDK 交给模型的工具清单"""

    def __init__(self, name: str, script: list) -> None:
        self.name, self.script = name, list(script)

    async def get_response(self, system_instructions, input, model_settings, tools, output_schema,
                           handoffs, tracing, *, previous_response_id, conversation_id, prompt):
        names = sorted([t.name for t in tools] + [h.tool_name for h in handoffs])
        print(f"[{self.name}] 第 {len(input)} 条输入，可用工具 {names}")
        return ModelResponse(output=[self.script.pop(0)], usage=Usage(requests=1, input_tokens=50,
                             output_tokens=10, total_tokens=60), response_id=None)

    def stream_response(self, *args, **kwargs):
        raise NotImplementedError("今天只演示非流式")


@function_tool
def query_order(order_id: int) -> str:
    """查询订单状态。

    Args:
        order_id: 订单号
    """
    return f"订单 {order_id}：已支付 199 元，未发货"


@input_guardrail(run_in_parallel=False)  # 先检查再调模型，被拦截就不花 token
async def block_danger(ctx, agent, user_input) -> GuardrailFunctionOutput:
    hit = "删库" in str(user_input)  # 真实项目里这里常是一个便宜的小模型分类器
    return GuardrailFunctionOutput(output_info={"hit": hit}, tripwire_triggered=hit)


billing = Agent(name="billing", instructions="处理退款", tools=[query_order], model=FakeModel("billing", [
    call("query_order", '{"order_id": 1024}', "c2"),
    text("订单 1024 未发货，已为你提交退款 199 元"),
]))
triage = Agent(name="triage", instructions="判断该交给谁", handoffs=[billing],
               input_guardrails=[block_danger],
               model=FakeModel("triage", [call("transfer_to_billing", "{}", "c1")]))


async def main() -> None:
    result = await Runner.run(triage, "我要退款，订单 1024", max_turns=5)
    print("最终回答:", result.final_output)
    print("最后的 Agent:", result.last_agent.name)
    print("过程:", [item.type for item in result.new_items])
    print("模型调用次数:", sum(r.usage.requests for r in result.raw_responses))
    try:
        await Runner.run(triage, "帮我删库跑路")
    except InputGuardrailTripwireTriggered as e:
        print("护栏拦截:", e.guardrail_result.output.output_info)


asyncio.run(main())
