# 沙箱原理模拟：子进程 + 资源限制 + 超时 + 干净环境变量 + 临时工作目录（真实项目换成 docker run）
import os
import resource
import signal
import subprocess
import sys
import tempfile
import threading

LIMITS = {"cpu_s": 1, "mem_mb": 128, "file_mb": 1}


def set_limits() -> None:
    # fork 之后、exec 之前在子进程里执行，只限制子进程，不影响父进程
    resource.setrlimit(resource.RLIMIT_CPU, (LIMITS["cpu_s"], LIMITS["cpu_s"]))
    resource.setrlimit(resource.RLIMIT_FSIZE, (LIMITS["file_mb"] << 20,) * 2)
    try:  # Linux 上生效；macOS 不支持 RLIMIT_AS，靠下面的峰值内存检查兜底
        resource.setrlimit(resource.RLIMIT_AS, (LIMITS["mem_mb"] << 20,) * 2)
    except (ValueError, OSError):
        pass


def run_untrusted(code: str, wall_s: float, clean_env: bool = True) -> str:
    env = {"PATH": "/usr/bin:/bin"} if clean_env else dict(os.environ)
    with tempfile.TemporaryDirectory() as work:  # 每次一个新目录，跑完整个删掉
        p = subprocess.Popen([sys.executable, "-I", "-c", code], cwd=work, env=env, text=True,
                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT, preexec_fn=set_limits)
        timer = threading.Timer(wall_s, p.kill)  # 墙钟超时：sleep 不占 CPU，RLIMIT_CPU 管不到
        timer.start()
        out = p.stdout.read()
        _, status, usage = os.wait4(p.pid, 0)    # 拿到这个子进程自己的资源用量
        timer.cancel()
        p.stdout.close()
        p.returncode = rc = os.waitstatus_to_exitcode(status)
    peak_mb = usage.ru_maxrss / (1 << 20 if sys.platform == "darwin" else 1 << 10)
    if rc == -signal.SIGKILL:
        return "超时被杀（墙钟超时）"
    if rc == -signal.SIGXCPU:
        return "CPU 超限被杀（SIGXCPU）"
    if "MemoryError" in out or peak_mb > LIMITS["mem_mb"]:
        return "内存超限"
    if "File too large" in out:
        return "写文件超限（EFBIG）"
    return f"退出码 {rc}，输出 {out.strip()}"


os.environ["OPENAI_API_KEY"] = "sk-demo-not-real"  # 模拟宿主机上的真实密钥
CASES = [
    ("正常代码", "print(sum(range(10)))", 20, True),
    ("继承环境变量", "import os; print('OPENAI_API_KEY' in os.environ)", 20, False),
    ("清空环境变量", "import os; print('OPENAI_API_KEY' in os.environ)", 20, True),
    ("死循环", "while True: pass", 60, True),
    ("sleep 100 秒", "import time; time.sleep(100)", 1, True),
    ("吃 400MB 内存", "x = b'a' * (400 << 20); print('分配成功')", 60, True),
    ("写 5MB 文件", "open('big.bin', 'wb').write(b'0' * (5 << 20))", 20, True),
]
for name, code, wall_s, clean in CASES:
    print(f"[{name}] {run_untrusted(code, wall_s, clean)}")
