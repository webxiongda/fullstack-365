# 第 8 天：类、继承与 dataclass
from dataclasses import asdict, dataclass, field


# 1. 普通类：self 必须显式写，__init__ 相当于 constructor
class Tool:
    registry: list[str] = []  # 类属性：所有实例共享（小心可变对象）

    def __init__(self, name: str, timeout: float = 10.0) -> None:
        self.name = name  # 实例属性
        self._timeout = timeout  # 单下划线 = 约定私有，不是真私有
        Tool.registry.append(name)

    @property
    def timeout(self) -> float:  # 像 TS 的 get 访问器
        return self._timeout

    @classmethod
    def from_dict(cls, data: dict) -> "Tool":  # 备用构造器，cls 是类本身
        return cls(data["name"], data.get("timeout", 10.0))

    def run(self, query: str) -> str:
        return f"[{self.name}] {query}"


# 2. 继承：super() 调父类，方法覆盖不需要关键字
class ShellTool(Tool):
    def run(self, query: str) -> str:
        return "需审批 " + super().run(query)


search = Tool("search")
shell = ShellTool.from_dict({"name": "shell", "timeout": 3})
print(search.run("uv"), "|", shell.run("ls"))
print(type(shell).__name__, isinstance(shell, Tool), shell.timeout)
print(Tool.registry, [c.__name__ for c in ShellTool.__mro__])


# 3. dataclass：自动生成 __init__ / __repr__ / __eq__，类似 TS 的类型 + 构造器
@dataclass
class Step:
    index: int
    action: str
    output: str = ""
    tags: list[str] = field(default_factory=list)  # 可变默认值必须用工厂


s1 = Step(1, "search")
s2 = Step(1, "search")
s1.tags.append("slow")
print(s1)
print(s1 == s2, s2.tags, asdict(s2))


# 4. frozen=True：创建后不能改，可以做 dict 的键（类似 Readonly）
@dataclass(frozen=True, slots=True)
class ModelConfig:
    name: str
    temperature: float = 0.2


cfg = ModelConfig("deepseek-chat")
try:
    cfg.temperature = 1.0  # type: ignore[misc]
except AttributeError as e:
    print(type(e).__name__, "->", e)
print({cfg: "默认模型"}[ModelConfig("deepseek-chat")])
