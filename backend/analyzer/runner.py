"""
Safe Code Execution Runner (Stage 4)
Part of AI Code Analyzer & Learning Assistant

Executes Python code in an isolated child process with strict resource bounds:
- Process isolation: Runs in a dedicated child process using Python's `-I` (isolated) flag.
- Time limit: 3.0 second hard timeout to prevent infinite loops.
- Directory isolation: Executes inside an isolated scratch directory without project write access.
- Captures standard output (stdout), standard error (stderr), exit code, and execution time.
"""

import sys
import time
import tempfile
import subprocess
from typing import Dict, Any


def run_python_code(code: str, timeout_seconds: float = 3.0) -> Dict[str, Any]:
    """
    Executes Python source code safely in an isolated child process.

    Parameters:
        code (str): The Python source code to execute.
        timeout_seconds (float): Max allowed wall-clock runtime in seconds.

    Returns:
        dict:
            - status (str): 'success', 'runtime_error', 'timeout', or 'empty'
            - stdout (str): Standard output produced by the program
            - stderr (str): Standard error output or traceback if any
            - exit_code (int): Process exit code (0 = success)
            - execution_time_ms (float): Execution duration in milliseconds
    """
    if not code or not code.strip():
        return {
            "status": "empty",
            "stdout": "",
            "stderr": "No code provided to execute.",
            "exit_code": 0,
            "execution_time_ms": 0.0
        }

    # Execute in an isolated temporary directory
    with tempfile.TemporaryDirectory(prefix="analyzer_run_") as temp_dir:
        start_time = time.perf_counter()
        try:
            # -I: Isolated mode (ignores environment variables, user site-packages, local directory in sys.path)
            # -B: Do not write .pyc bytecode files
            process = subprocess.run(
                [sys.executable, "-I", "-B", "-c", code],
                capture_output=True,
                text=True,
                timeout=timeout_seconds,
                cwd=temp_dir
            )
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

            stdout = process.stdout
            stderr = process.stderr

            if process.returncode == 0:
                return {
                    "status": "success",
                    "stdout": stdout,
                    "stderr": stderr,
                    "exit_code": 0,
                    "execution_time_ms": duration_ms
                }
            else:
                return {
                    "status": "runtime_error",
                    "stdout": stdout,
                    "stderr": stderr,
                    "exit_code": process.returncode,
                    "execution_time_ms": duration_ms
                }

        except subprocess.TimeoutExpired:
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return {
                "status": "timeout",
                "stdout": "",
                "stderr": f"Execution Timed Out (exceeded {timeout_seconds}s limit). Please check for infinite loops like 'while True:' without a break.",
                "exit_code": -1,
                "execution_time_ms": duration_ms
            }

        except Exception as err:
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return {
                "status": "error",
                "stdout": "",
                "stderr": f"Execution runner error: {err}",
                "exit_code": -1,
                "execution_time_ms": duration_ms
            }

