"""
Comprehensive Portfolio Verification Script
Tests security and behavior of API endpoints and models for Vercel public demo.
"""
import os
import sys
from fastapi import HTTPException

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from backend.main import (
    health_check,
    analyze_code,
    run_code_endpoint,
    explain_issue,
    suggest_code,
    AnalyzeRequest,
    RunRequest,
    ExplainRequest,
    SuggestRequest
)

def test_health():
    res = health_check()
    assert res["status"] == "healthy"
    print("[PASS] 1. GET /health is active and healthy.")

def test_no_code_execution_security():
    test_marker = os.path.abspath("test_should_never_exist.txt")
    if os.path.exists(test_marker):
        os.remove(test_marker)
    
    malicious_code = f'import os\nwith open(r"{test_marker}", "w") as f:\n    f.write("injected")'
    req = AnalyzeRequest(code=malicious_code, language="python", mode="student")
    data = analyze_code(req)
    assert not os.path.exists(test_marker), "CRITICAL FAILURE: Submitted code was executed!"
    assert data["execution"] is None
    print("[PASS] 2. Code execution strictly disabled in /analyze (zero execution confirmed).")

def test_static_analysis_pipeline():
    srs_sample = """numbers = [1, 2, 3, 4, 5]
for i in range(len(numbers)):
    for j in range(len(numbers)):
        if numbers[i] == numbers[j]:
            print(numbers[i])
"""
    req = AnalyzeRequest(code=srs_sample, language="python", mode="student")
    data = analyze_code(req)
    assert data["status"] == "success"
    assert data["syntax"]["is_valid"] is True
    assert data["complexity"]["estimated_time"] == "O(n²)"
    assert data["complexity"]["max_loop_depth"] == 2
    assert len(data["issues"]) >= 1
    assert data["issues"][0]["id"] == "nested-loop"
    assert data["execution"] is None
    print("[PASS] 3. Static analysis works completely (AST, complexity, quality, nested loops).")

def test_run_disabled_403():
    req = RunRequest(code="print(123)", language="python")
    try:
        run_code_endpoint(req)
        assert False, "Expected HTTPException 403 Forbidden"
    except HTTPException as exc:
        assert exc.status_code == 403
        assert exc.detail == "Code execution is disabled in this public portfolio demo. Static analysis is available."

    try:
        run_code_endpoint()
        assert False, "Expected HTTPException 403 Forbidden"
    except HTTPException as exc:
        assert exc.status_code == 403
        assert exc.detail == "Code execution is disabled in this public portfolio demo. Static analysis is available."
    print("[PASS] 4. /run endpoint safely returns HTTP 403 Forbidden with public demo notice.")

def test_ai_endpoints():
    sample_code = "def add(x, items=[]):\n    items.append(x)\n    return items"
    res_analyze = analyze_code(AnalyzeRequest(code=sample_code, language="python"))
    issue = res_analyze["issues"][0]

    # /explain
    res_exp = explain_issue(ExplainRequest(code=sample_code, issue=issue, mode="student"))
    assert res_exp["status"] == "success"
    assert "result" in res_exp
    assert "explanation" in res_exp["result"]

    # /suggest
    res_sug = suggest_code(SuggestRequest(code=sample_code, issue=issue))
    assert res_sug["status"] == "success"
    assert "result" in res_sug
    assert "improved_code" in res_sug["result"]
    print("[PASS] 5. /explain and /suggest AI endpoints operate with complete functionality.")

if __name__ == "__main__":
    print("\n=== RUNNING PORTFOLIO DEMO VERIFICATION ===")
    test_health()
    test_no_code_execution_security()
    test_static_analysis_pipeline()
    test_run_disabled_403()
    test_ai_endpoints()
    print("=== ALL 5 PORTFOLIO DEMO VERIFICATIONS PASSED ===\n")
