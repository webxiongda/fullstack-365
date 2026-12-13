"""pytest：fixture、参数化与 mock。直接 python 运行，脚本内部调用 pytest.main。"""
import contextlib
import io
import os
import sys
from unittest.mock import Mock

import pytest


# ---------- 被测代码 ----------
class Agent:
    def __init__(self, llm: Mock) -> None:
        self.llm = llm

    def ask(self, question: str) -> str:
        return self.llm.chat(question).strip()


def parse_budget(text: str) -> float:  # "$2" -> 2.0
    value = float(text.removeprefix("$"))
    if value <= 0:
        raise ValueError("预算必须大于 0")
    return value


# ---------- 测试 ----------
@pytest.fixture
def fake_llm() -> Mock:
    llm = Mock()  # 假的 LLM 客户端，对照 vi.fn() / jest.fn()
    llm.chat.return_value = "  42  "
    return llm


@pytest.fixture
def agent(fake_llm: Mock) -> Agent:  # fixture 可以依赖另一个 fixture
    return Agent(fake_llm)


def test_ask_strips_answer(agent: Agent, fake_llm: Mock) -> None:
    assert agent.ask("1+1?") == "42"
    fake_llm.chat.assert_called_once_with("1+1?")


def test_llm_error_bubbles(agent: Agent, fake_llm: Mock) -> None:
    fake_llm.chat.side_effect = TimeoutError("上游超时")
    with pytest.raises(TimeoutError, match="超时"):
        agent.ask("hi")


@pytest.mark.parametrize(("text", "expected"), [("1.5", 1.5), ("$2", 2.0), ("10", 10.0)])
def test_parse_budget_ok(text: str, expected: float) -> None:
    assert parse_budget(text) == expected


@pytest.mark.parametrize("text", ["0", "-1", "abc"])
def test_parse_budget_bad(text: str) -> None:
    with pytest.raises(ValueError):
        parse_budget(text)


def test_monkeypatch_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_MODEL", "fake-model")  # 测试结束后自动还原
    assert os.environ["LLM_MODEL"] == "fake-model"


if __name__ == "__main__":
    lines: list[str] = []

    class Collector:  # 收集用例结果自己打印，避开 pytest 输出里的耗时
        def pytest_runtest_logreport(self, report: pytest.TestReport) -> None:
            if report.when == "call":
                lines.append(f"{report.outcome.upper()} {report.nodeid.split('::')[1]}")

    with contextlib.redirect_stdout(io.StringIO()):
        code = pytest.main([__file__, "-q", "-p", "no:cacheprovider"], plugins=[Collector()])
    print("\n".join(lines))
    print(f"共 {len(lines)} 个用例，退出码 {int(code)}")
    sys.exit(int(code))
