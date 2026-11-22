"""
Test Suite for Stage 3.1: Modular AI Explanations & Pedagogical Learning Assistant
Tests prompt generation, knowledge engine fallbacks, and /explain & /suggest endpoints.
"""

import sys
import os

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.ai.prompts import build_explanation_prompt, build_suggestion_prompt
from backend.ai.client import AIClient
from backend.main import explain_issue, suggest_code, ExplainRequest, SuggestRequest


def test_prompts_generation():
    """Verify prompt formatting for Student and Developer modes."""
    issue = {
        "id": "nested-loop",
        "title": "Nested Loop Detected",
        "message": "Quadratic time complexity O(n²)",
        "line": 4,
        "severity": "warning"
    }
    code = "for i in items:\n    for j in items: pass"

    prompt_student = build_explanation_prompt(code, issue, mode="student")
    assert "patient computer science tutor" in prompt_student
    assert "hints" in prompt_student

    prompt_dev = build_explanation_prompt(code, issue, mode="developer")
    assert "senior software architect" in prompt_dev
    assert "risk assessment" in prompt_dev

    prompt_sug = build_suggestion_prompt(code, issue)
    assert "improved, idiomatic Python" in prompt_sug
    print("\n--- Test 1: AI Prompt Templates ---")
    print("PASSED: Prompt templates constructed properly.")


def test_offline_ai_explain_nested_loop():
    """Verify concept explanation and hints for nested loops (FR-14)."""
    client = AIClient()
    issue = {
        "id": "nested-loop",
        "title": "Nested Loop Detected",
        "message": "O(n²)",
        "line": 5
    }
    code = "for i in range(len(nums)): for j in range(len(nums)): pass"

    result_student = client.explain_finding(code, issue, mode="student")
    print("\n--- Test 2: Student Mode Explanation ---")
    print("Concept:", result_student["concept"])
    print("Hints Count:", len(result_student["hints"]))
    assert "Time Complexity" in result_student["concept"]
    assert len(result_student["hints"]) >= 2
    assert result_student["source"] in ("offline_engine", "live_ai")
    print("PASSED: Student explanation returned with progressive hints.")

    result_dev = client.explain_finding(code, issue, mode="developer")
    print("\n--- Test 3: Developer Mode Explanation ---")
    assert "quadratic" in result_dev["explanation"].lower() or "o(n²)" in result_dev["explanation"].lower()
    print("PASSED: Developer explanation returned with technical analysis.")


def test_offline_ai_suggest_nested_loop():
    """Verify improved code generation and complexity reduction comparison."""
    client = AIClient()
    issue = {
        "id": "nested-loop",
        "title": "Nested Loop Detected",
        "line": 5
    }
    code = "numbers = [1, 2, 3]\nfor i in range(len(numbers)):\n    for j in range(len(numbers)): pass"

    result = client.suggest_improvement(code, issue)
    print("\n--- Test 4: Suggested Code Improvement ---")
    print("Complexity Comparison:", result["complexity_comparison"])
    assert "improved_code" in result
    assert "for" in result["improved_code"].lower()
    assert "O(n)" in result["complexity_comparison"]
    print("PASSED: Suggested fix correctly optimizes to linear O(n).")


def test_offline_ai_mutable_default():
    """Verify explanation and fix for mutable default arguments."""
    client = AIClient()
    issue = {
        "id": "mutable-default",
        "title": "Mutable Default Argument",
        "line": 1
    }
    code = "def append(item, lst=[]): pass"

    explanation = client.explain_finding(code, issue, mode="student")
    suggestion = client.suggest_improvement(code, issue)

    print("\n--- Test 5: Mutable Default Knowledge ---")
    assert "Mutability" in explanation["concept"]
    assert "None" in suggestion["improved_code"]
    print("PASSED: Mutable default explained with sentinel None recommendation.")


def test_api_explain_endpoint():
    """Verify FastAPI POST /explain endpoint directly."""
    req = ExplainRequest(
        code="try: pass\nexcept: pass",
        issue={"id": "bare-except", "title": "Bare except", "line": 2},
        mode="student"
    )
    resp = explain_issue(req)
    print("\n--- Test 6: POST /explain Endpoint ---")
    assert resp["status"] == "success"
    assert "Exception" in resp["result"]["concept"]
    print("PASSED: /explain endpoint returned 200 OK with concept details.")


def test_api_suggest_endpoint():
    """Verify FastAPI POST /suggest endpoint directly."""
    req = SuggestRequest(
        code="eval('2 + 2')",
        issue={"id": "dangerous-eval-exec", "title": "eval invocation", "line": 1}
    )
    resp = suggest_code(req)
    print("\n--- Test 7: POST /suggest Endpoint ---")
    assert resp["status"] == "success"
    assert "ast.literal_eval" in resp["result"]["improved_code"]
    print("PASSED: /suggest endpoint returned safe ast.literal_eval replacement.")


def test_graceful_generic_issue_fallback():
    """Verify that unlisted issues still receive helpful pedagogical guidance."""
    client = AIClient()
    issue = {
        "id": "custom-unknown-rule",
        "title": "Variable Naming Style",
        "message": "Variable name is too short",
        "line": 1
    }
    resp = client.explain_finding("x = 10", issue, mode="student")
    print("\n--- Test 8: Generic Fallback Engine ---")
    assert "Variable Naming Style" in resp["concept"]
    assert len(resp["hints"]) > 0
    print("PASSED: Fallback safely handled unknown issue.")


if __name__ == "__main__":
    test_prompts_generation()
    test_offline_ai_explain_nested_loop()
    test_offline_ai_explain_nested_loop()
    test_offline_ai_suggest_nested_loop()
    test_offline_ai_mutable_default()
    test_api_explain_endpoint()
    test_api_suggest_endpoint()
    test_graceful_generic_issue_fallback()
    print("\n==============================================")
    print(" ALL 8 STAGE 3.1 TESTS PASSED! ")
    print("==============================================\n")

