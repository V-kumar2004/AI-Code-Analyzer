"""
Test Suite for Stage 2.1: Python Syntax Analyzer & API Endpoint
Tests the AST syntax analyzer and the FastAPI /analyze endpoint.
"""

import sys
import os

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.analyzer.syntax import analyze_syntax
from backend.main import app, health_check, analyze_code, AnalyzeRequest


def test_syntax_analyzer_valid():
    """Verify that syntactically valid code passes."""
    code = 'print("Hello World")'
    result = analyze_syntax(code)

    print("\n--- Test 1: Valid Code ---")
    print("Result:", result)
    assert result["is_valid"] is True
    assert result["line"] is None
    assert result["column"] is None
    assert result["error_type"] is None
    assert "valid" in result["message"].lower()
    print("PASSED: Valid code correctly identified.")


def test_syntax_analyzer_invalid_unclosed_paren():
    """Verify that unclosed parenthesis triggers SyntaxError with line/col."""
    code = 'print("Hello World"'
    result = analyze_syntax(code)

    print("\n--- Test 2: Invalid Code (Unclosed Parenthesis) ---")
    print("Result:", result)
    assert result["is_valid"] is False
    assert result["line"] == 1
    assert result["error_type"] == "SyntaxError"
    assert result["column"] is not None
    print("PASSED: Unclosed parenthesis correctly caught at line 1.")


def test_syntax_analyzer_invalid_missing_colon():
    """Verify that missing colon in if statement triggers SyntaxError."""
    code = "if True\n    print(\"Hello\")"
    result = analyze_syntax(code)

    print("\n--- Test 3: Invalid Code (Missing Colon) ---")
    print("Result:", result)
    assert result["is_valid"] is False
    assert result["line"] == 1
    assert result["error_type"] == "SyntaxError"
    print("PASSED: Missing colon caught correctly at line 1.")


def test_syntax_analyzer_empty_input():
    """Verify that empty code string is handled gracefully without crashing."""
    result_empty = analyze_syntax("")
    result_spaces = analyze_syntax("   \n\t   ")

    print("\n--- Test 4: Empty & Whitespace Input ---")
    assert result_empty["is_valid"] is False
    assert result_empty["error_type"] == "EmptyCodeError"
    assert result_spaces["is_valid"] is False
    assert result_spaces["error_type"] == "EmptyCodeError"
    print("PASSED: Empty input handled safely.")


def test_no_code_execution_guarantee():
    """
    CRITICAL SAFETY CHECK:
    Verify that source code submitted to the analyzer is NEVER executed.
    If executed, the code would set an environment variable or raise a runtime exception.
    """
    canary_key = "STAGE2_CANARY_TEST"
    if canary_key in os.environ:
        del os.environ[canary_key]

    dangerous_code = f"""
import os
os.environ['{canary_key}'] = 'EXECUTED_BREACH'
raise RuntimeError('Code was executed!')
"""
    result = analyze_syntax(dangerous_code)

    print("\n--- Test 5: Code Execution Safety Check ---")
    # The syntax of dangerous_code is valid Python syntax, so is_valid must be True
    assert result["is_valid"] is True
    # The environment variable must NOT have been set because code was only parsed, not executed!
    assert canary_key not in os.environ, "SECURITY BREACH: Submitted code was executed!"
    print("PASSED: Confirmed that code was parsed into AST with ZERO execution.")


def test_fastapi_endpoints():
    """Verify FastAPI /analyze and /health endpoints directly without external dependencies."""

    print("\n--- Test 6: FastAPI /health Endpoint ---")
    health_resp = health_check()
    assert health_resp["status"] == "healthy"
    print("PASSED: /health returned healthy status.")

    print("\n--- Test 7: FastAPI /analyze with Valid Python Code ---")
    valid_req = AnalyzeRequest(
        code='print("Hello World")',
        language="python",
        mode="student"
    )
    data = analyze_code(valid_req)
    assert data["status"] == "success"
    assert data["syntax"]["is_valid"] is True
    print("PASSED: /analyze correctly processed valid Python code.")

    print("\n--- Test 8: FastAPI /analyze with Invalid Python Code ---")
    invalid_req = AnalyzeRequest(
        code="if True\n    print('Hello')",
        language="python",
        mode="student"
    )
    data = analyze_code(invalid_req)
    assert data["status"] == "syntax_error"
    assert data["syntax"]["is_valid"] is False
    assert data["syntax"]["line"] == 1
    print("PASSED: /analyze correctly caught syntax error with line number.")

    print("\n--- Test 9: FastAPI /analyze with Empty Input ---")
    empty_req = AnalyzeRequest(
        code="   ",
        language="python",
        mode="developer"
    )
    data = analyze_code(empty_req)
    assert data["status"] == "empty_input"
    assert data["syntax"]["is_valid"] is False
    print("PASSED: /analyze handled empty input gracefully.")

    print("\n--- Test 10: FastAPI /analyze with Unsupported Language ---")
    unsupported_req = AnalyzeRequest(
        code="console.log('test');",
        language="javascript",
        mode="student"
    )
    data = analyze_code(unsupported_req)
    assert data["status"] == "unsupported_language"
    assert "not supported yet" in data["message"]
    print("PASSED: /analyze rejected unsupported language cleanly.")


if __name__ == "__main__":
    test_syntax_analyzer_valid()
    test_syntax_analyzer_invalid_unclosed_paren()
    test_syntax_analyzer_invalid_missing_colon()
    test_syntax_analyzer_empty_input()
    test_no_code_execution_guarantee()
    test_fastapi_endpoints()
    print("\n==============================================")
    print(" ALL 10 TESTS PASSED SUCCESSFULLY! ")
    print("==============================================\n")
