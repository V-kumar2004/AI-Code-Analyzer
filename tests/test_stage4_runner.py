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
    """Verify that POST /run returns HTTP 403 Forbidden for public demo safety."""
    from fastapi import HTTPException
    req = RunRequest(code='print("Direct /run test")', language="python")
    print("\n--- Test 5: POST /run Endpoint (403 Forbidden) ---")
    try:
        run_code_endpoint(req)
        assert False, "Expected HTTPException 403 Forbidden"
    except HTTPException as exc:
        assert exc.status_code == 403
        assert "Code execution is disabled in this public portfolio demo" in exc.detail
        print("PASSED: /run endpoint safely returns HTTP 403 Forbidden.")


def test_api_analyze_with_execution_output():
    """Verify that POST /analyze performs static analysis and never executes code."""
    req = AnalyzeRequest(code='print("Analyze and Run")', language="python", mode="student")
    resp = analyze_code(req)

    print("\n--- Test 6: POST /analyze Static Analysis Safety ---")
    assert resp["status"] == "success"
    assert resp.get("execution") is None
    assert resp["syntax"]["is_valid"] is True
    assert "complexity" in resp
    print("PASSED: /analyze performs static analysis with execution disabled.")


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

