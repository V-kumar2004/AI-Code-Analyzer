"""
Test Suite for Stage 4: Safe Execution Runner & Program Output
Tests subprocess isolation, stdout capture, timeout handling, and /run API endpoint.
"""

import sys
import os

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.analyzer.runner import run_python_code
from backend.main import run_code_endpoint, analyze_code, RunRequest, AnalyzeRequest


def test_runner_successful_execution():
    """Verify that valid code executes and stdout is captured cleanly."""
    code = 'print("Hello from Sandbox")'
    result = run_python_code(code)

    print("\n--- Test 1: Successful Execution & Stdout ---")
    print("Stdout:", repr(result["stdout"]))
    print("Exit code:", result["exit_code"])
    print("Runtime:", result["execution_time_ms"], "ms")
    assert result["status"] == "success"
    assert result["exit_code"] == 0
    assert "Hello from Sandbox" in result["stdout"]
    print("PASSED: Stdout captured successfully.")


def test_runner_srs_sample_output():
    """Verify output of the SRS Section 24 sample code."""
    code = """
numbers = [1, 2, 3, 4, 5]
for i in range(len(numbers)):
    for j in range(len(numbers)):
        if numbers[i] == numbers[j]:
            print(numbers[i])
"""
    result = run_python_code(code)
    print("\n--- Test 2: SRS Section 24 Nested Loop Output ---")
    output_lines = [line.strip() for line in result["stdout"].strip().split("\n") if line.strip()]
    print("Output lines:", output_lines)
    assert result["status"] == "success"
    assert output_lines == ["1", "2", "3", "4", "5"]
    print("PASSED: Correct 5 duplicate values printed.")


def test_runner_runtime_error():
    """Verify that runtime exceptions (ZeroDivisionError) are caught and reported."""
    code = "x = 10 / 0"
    result = run_python_code(code)

    print("\n--- Test 3: Runtime Error Handling ---")
    print("Status:", result["status"])
    print("Stderr:", result["stderr"].strip().split("\n")[-1])
    assert result["status"] == "runtime_error"
    assert result["exit_code"] != 0
    assert "ZeroDivisionError" in result["stderr"]
    print("PASSED: Runtime error caught and exit code captured.")


def test_runner_timeout_safety():
    """Verify that infinite loops are killed safely within timeout."""
    code = "while True: pass"
    result = run_python_code(code, timeout_seconds=1.0)

    print("\n--- Test 4: Execution Timeout Safety ---")
    print("Status:", result["status"])
    assert result["status"] == "timeout"
    assert "Timed Out" in result["stderr"]
    print("PASSED: Infinite loop safely killed by timeout.")


def test_api_run_endpoint():
    """Verify the POST /run endpoint directly."""
    req = RunRequest(code='print("Direct /run test")', language="python")
    resp = run_code_endpoint(req)

    print("\n--- Test 5: POST /run Endpoint ---")
    assert resp["status"] == "success"
    assert "Direct /run test" in resp["execution"]["stdout"]
    print("PASSED: /run endpoint returned successful execution.")


def test_api_analyze_with_execution_output():
    """Verify that POST /analyze executes valid code and returns output."""
    req = AnalyzeRequest(code='print("Analyze and Run")', language="python", mode="student")
    resp = analyze_code(req)

    print("\n--- Test 6: POST /analyze with Output Section ---")
    assert resp["status"] == "success"
    assert "execution" in resp
    assert resp["execution"]["status"] == "success"
    assert "Analyze and Run" in resp["execution"]["stdout"]
    print("PASSED: /analyze includes program execution output.")


if __name__ == "__main__":
    test_runner_successful_execution()
    test_runner_srs_sample_output()
    test_runner_runtime_error()
    test_runner_timeout_safety()
    test_api_run_endpoint()
    test_api_analyze_with_execution_output()
    print("\n==============================================")
    print(" ALL 6 STAGE 4 RUNNER TESTS PASSED! ")
    print("==============================================\n")

