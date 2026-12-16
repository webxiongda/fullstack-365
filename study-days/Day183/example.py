# 第 1 天：第一个 Python 脚本，顺便读懂 pyproject.toml
import json
import sys
import tomllib  # 3.11+ 标准库自带，只能读不能写

# 一份最小的 pyproject.toml（相当于 package.json）
PYPROJECT = """
[project]
name = "yoke-agent"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = ["httpx>=0.29"]

[project.scripts]
yoke = "yoke_agent.cli:main"

[dependency-groups]
dev = ["pytest>=9.2", "ruff>=0.17"]
"""

# 同样的信息，用 package.json 的写法表达
PACKAGE_JSON = """
{
  "name": "yoke-agent",
  "version": "0.1.0",
  "engines": {"node": ">=24"},
  "dependencies": {"httpx": "^0.29"},
  "bin": {"yoke": "./dist/cli.js"},
  "devDependencies": {"pytest": "^9.2", "ruff": "^0.17"}
}
"""


def summarize(py: dict, pkg: dict) -> list[str]:
    """把两份配置的同一个概念摆在一起对照"""
    project = py["project"]
    return [
        f"名字      {project['name']:<20} | {pkg['name']}",
        f"运行时    {project['requires-python']:<20} | node {pkg['engines']['node']}",
        f"依赖      {project['dependencies'][0]:<20} | httpx {pkg['dependencies']['httpx']}",
        f"命令入口  {project['scripts']['yoke']:<20} | {pkg['bin']['yoke']}",
        f"开发依赖  {len(py['dependency-groups']['dev'])} 个{'':<17}| {len(pkg['devDependencies'])} 个",
    ]


def main() -> None:
    print("Python 版本够新吗？", sys.version_info >= (3, 12))
    py = tomllib.loads(PYPROJECT)  # TOML 字符串 -> dict
    pkg = json.loads(PACKAGE_JSON)  # JSON 字符串 -> dict
    print("两边解析出来都是：", type(py).__name__, type(pkg).__name__)
    for line in summarize(py, pkg):
        print(line)


# 只有直接运行这个文件时才执行 main()，被 import 时不执行
if __name__ == "__main__":
    main()
