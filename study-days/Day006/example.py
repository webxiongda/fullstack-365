# src/yoke_agent/cli.py：YokeAgent 的命令行入口
# pyproject.toml 里配置 [project.scripts] yoke = "yoke_agent.cli:main"
# uv sync 之后就能在终端敲 uv run yoke hello
import argparse


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="yoke", description="YokeAgent 命令行")
    sub = parser.add_subparsers(dest="command", required=True)
    hello = sub.add_parser("hello", help="打个招呼，确认安装成功")
    hello.add_argument("--name", default="YokeAgent")
    return parser


def main(argv: list[str] | None = None) -> int:
    # argv 为 None 时 argparse 读 sys.argv[1:]；测试时直接传列表
    args = build_parser().parse_args(argv)
    if args.command == "hello":
        print(f"hello, {args.name}")
    return 0  # 返回值就是进程退出码，0 表示成功


if __name__ == "__main__":
    # 本地演示：模拟两次命令行调用（真实使用走 uv run yoke hello）
    main(["hello"])
    main(["hello", "--name", "polarBear"])
