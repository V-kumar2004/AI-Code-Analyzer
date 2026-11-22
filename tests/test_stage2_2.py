"""
Test Suite for Stage 2.2: AST Static Quality, Complexity & Warning Analyzers
Tests algorithmic complexity estimation, code smell detection, and API integration.
"""

import sys
import os

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.analyzer.syntax import analyze_syntax
from backend.analyzer.complexity import analyze_complexity
from backend.analyzer.quality import analyze_quality
from backend.main import analyze_code, AnalyzeRequest


def test_complexity_constant():
    """Verify O(1) detection for straight-line code."""
    code = """
a = 10
b = 20
total = a + b
print(total)
"""
    result = analyze_complexity(code)
    print("\n--- Test 1: O(1) Constant Time ---")
    print("Complexity Result:", result["estimated_time"])
    assert result["estimated_time"] == "O(1)"
    assert result["max_loop_depth"] == 0
    assert result["has_recursion"] is False
    print("PASSED: O(1) detected correctly.")


def test_complexity_linear():
    """Verify O(n) detection for a single loop."""
    code = """
items = [1, 2, 3, 4]
for x in items:
    print(x)
"""
    result = analyze_complexity(code)
    print("\n--- Test 2: O(n) Linear Time ---")
    print("Complexity Result:", result["estimated_time"])
    assert result["estimated_time"] == "O(n)"
    assert result["max_loop_depth"] == 1
    print("PASSED: O(n) detected correctly.")


def test_complexity_quadratic_srs_sample():
    """Verify O(n²) detection for the SRS Section 24 nested-loop sample code."""
    code = """
numbers = [1, 2, 3, 4, 5]

for i in range(len(numbers)):
    for j in range(len(numbers)):
        if numbers[i] == numbers[j]:
            print(numbers[i])
"""
    result = analyze_complexity(code)
    print("\n--- Test 3: O(n²) Quadratic Time (SRS Section 24 Sample) ---")
    print("Complexity Result:", result["estimated_time"])
    print("Loops Count:", result["total_loops"])
    assert result["estimated_time"] == "O(n²)"
    assert result["max_loop_depth"] == 2
    assert result["total_loops"] == 2
    print("PASSED: Nested loop O(n²) detected correctly.")


def test_complexity_recursion():
    """Verify recursion detection."""
    code = """
def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)
"""
    result = analyze_complexity(code)
    print("\n--- Test 4: Recursion Detection ---")
    assert result["has_recursion"] is True
    assert "2ⁿ" in result["estimated_time"] or "O(n)" in result["estimated_time"]
    print("PASSED: Recursion detected correctly.")


def test_quality_mutable_default():
    """Verify mutable default argument detection."""
    code = """
def add_item(item, basket=[]):
    basket.append(item)
    return basket
"""
    issues = analyze_quality(code)
    print("\n--- Test 5: Mutable Default Argument ---")
    mutable_issues = [i for i in issues if i["id"] == "mutable-default"]
    assert len(mutable_issues) == 1
    assert mutable_issues[0]["severity"] == "warning"
    print("PASSED: Mutable default detected at line", mutable_issues[0]["line"])


def test_quality_bare_except():
    """Verify bare except clause detection."""
    code = """
try:
    x = 1 / 0
except:
    pass
"""
    issues = analyze_quality(code)
    print("\n--- Test 6: Bare except: Clause ---")
    bare_issues = [i for i in issues if i["id"] == "bare-except"]
    assert len(bare_issues) == 1
    assert bare_issues[0]["severity"] == "warning"
    print("PASSED: Bare except caught at line", bare_issues[0]["line"])


def test_quality_eval_security():
    """Verify eval() / exec() security warning detection."""
    code = "user_input = '__import__(\"os\").system(\"ls\")'\neval(user_input)"
    issues = analyze_quality(code)
    print("\n--- Test 7: eval() Security Warning ---")
    sec_issues = [i for i in issues if i["id"] == "dangerous-eval-exec"]
    assert len(sec_issues) == 1
    assert sec_issues[0]["severity"] == "security"
    print("PASSED: eval() flagged as security warning at line", sec_issues[0]["line"])


def test_quality_unreachable_code():
    """Verify unreachable code detection."""
    code = """
def compute():
    return 42
    print("This will never print")
"""
    issues = analyze_quality(code)
    print("\n--- Test 8: Unreachable Code Detection ---")
    unreachable = [i for i in issues if i["id"] == "unreachable-code"]
    assert len(unreachable) == 1
    assert unreachable[0]["line"] == 4
    print("PASSED: Unreachable code detected at line 4.")


def test_api_full_analysis_workflow():
    """Verify POST /analyze end-to-end integration for the SRS Section 24 sample."""
    sample_code = """
numbers = [1, 2, 3, 4, 5]

for i in range(len(numbers)):
    for j in range(len(numbers)):
        if numbers[i] == numbers[j]:
            print(numbers[i])
"""
    req = AnalyzeRequest(code=sample_code, language="python", mode="student")
    data = analyze_code(req)

    print("\n--- Test 9: Complete API Analysis (SRS Section 24) ---")
    assert data["status"] == "success"
    assert data["syntax"]["is_valid"] is True
    assert data["complexity"]["estimated_time"] == "O(n²)"
    assert data["summary"]["warnings_count"] >= 1
    # Check that nested loop warning is present
    nested_warning = [i for i in data["issues"] if i["id"] == "nested-loop"]
    assert len(nested_warning) == 1
    assert "student_hint" in nested_warning[0]
    print("PASSED: Full analysis returned syntax valid, O(n²) complexity, and nested-loop warning.")


def test_api_syntax_error_halts_downstream():
    """Verify that syntax errors halt downstream analyzers."""
    invalid_code = "for i in range(10)\n    print(i)"
    req = AnalyzeRequest(code=invalid_code, language="python", mode="developer")
    data = analyze_code(req)

    print("\n--- Test 10: Syntax Error Halts Downstream ---")
    assert data["status"] == "syntax_error"
    assert data["syntax"]["is_valid"] is False
    assert data["complexity"] is None
    assert len(data["issues"]) == 0
    print("PASSED: Downstream analysis safely skipped when syntax error exists.")


if __name__ == "__main__":
    test_complexity_constant()
    test_complexity_linear()
    test_complexity_quadratic_srs_sample()
    test_complexity_recursion()
    test_quality_mutable_default()
    test_quality_bare_except()
    test_quality_eval_security()
    test_quality_unreachable_code()
    test_api_full_analysis_workflow()
    test_api_syntax_error_halts_downstream()
    print("\n==============================================")
    print(" ALL 10 STAGE 2.2 TESTS PASSED! ")
    print("==============================================\n")

