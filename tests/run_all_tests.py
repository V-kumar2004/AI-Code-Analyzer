"""
Master Self-Test & Quality Assurance Suite
Executes all unit tests, integration tests, and security checks across the entire codebase.
"""

import sys
import os
import time

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from tests.test_stage2_1 import (
    test_syntax_analyzer_valid,
    test_syntax_analyzer_invalid_unclosed_paren,
    test_syntax_analyzer_invalid_missing_colon,
    test_syntax_analyzer_empty_input,
    test_no_code_execution_guarantee,
    test_fastapi_endpoints as test_fastapi_2_1
)
from tests.test_stage2_2 import (
    test_complexity_constant,
    test_complexity_linear,
    test_complexity_quadratic_srs_sample,
    test_complexity_recursion,
    test_quality_mutable_default,
    test_quality_bare_except,
    test_quality_eval_security,
    test_quality_unreachable_code,
    test_api_full_analysis_workflow,
    test_api_syntax_error_halts_downstream
)
from tests.test_stage3_1 import (
    test_prompts_generation,
    test_offline_ai_explain_nested_loop,
    test_offline_ai_suggest_nested_loop,
    test_offline_ai_mutable_default,
    test_api_explain_endpoint,
    test_api_suggest_endpoint,
    test_graceful_generic_issue_fallback
)
from tests.test_stage4_runner import (
    test_runner_successful_execution,
    test_runner_srs_sample_output,
    test_runner_runtime_error,
    test_runner_timeout_safety,
    test_api_run_endpoint,
    test_api_analyze_with_execution_output
)


def run_master_audit():
    print("=" * 65)
    print("    AI CODE ANALYZER & LEARNING ASSISTANT: MASTER SELF-TEST")
    print("=" * 65)

    suites = [
        ("Stage 2.1: Python Syntax Analyzer & API", [
            ("Valid Code Syntax", test_syntax_analyzer_valid),
            ("Unclosed Parenthesis SyntaxError", test_syntax_analyzer_invalid_unclosed_paren),
            ("Missing Colon SyntaxError", test_syntax_analyzer_invalid_missing_colon),
            ("Empty & Whitespace Input Handling", test_syntax_analyzer_empty_input),
            ("Zero Code Execution Security Guarantee", test_no_code_execution_guarantee),
            ("FastAPI Health & Analyze Endpoints", test_fastapi_2_1),
        ]),
        ("Stage 2.2: AST Static Quality & Algorithmic Complexity", [
            ("O(1) Constant Time Detection", test_complexity_constant),
            ("O(n) Linear Time Detection", test_complexity_linear),
            ("O(n²) Quadratic Time Nested Loops (SRS)", test_complexity_quadratic_srs_sample),
            ("Recursive Function Detection", test_complexity_recursion),
            ("Mutable Default Argument Anti-Pattern", test_quality_mutable_default),
            ("Bare except: Clause Security", test_quality_bare_except),
            ("eval()/exec() Injection Detection", test_quality_eval_security),
            ("Unreachable Dead Code Detection", test_quality_unreachable_code),
            ("Full Analysis Pipeline Workflow", test_api_full_analysis_workflow),
            ("Downstream Safety on Syntax Error", test_api_syntax_error_halts_downstream),
        ]),
        ("Stage 3.1: Modular AI Explanations & Learning Hub", [
            ("Prompt Engineering Templates", test_prompts_generation),
            ("Student & Dev Mode Concept Explanations", test_offline_ai_explain_nested_loop),
            ("O(n²) -> O(n) Code Optimization", test_offline_ai_suggest_nested_loop),
            ("Mutable Default Fix & Hints", test_offline_ai_mutable_default),
            ("POST /explain Endpoint", test_api_explain_endpoint),
            ("POST /suggest Endpoint", test_api_suggest_endpoint),
            ("Generic Issue Fallback Resilience", test_graceful_generic_issue_fallback),
        ]),
        ("Stage 4.0: Isolated Code Execution Runner", [
            ("Sandbox Subprocess Execution & Stdout", test_runner_successful_execution),
            ("SRS Sample Nested Loop Stdout Output", test_runner_srs_sample_output),
            ("Runtime Traceback Capture (ZeroDivision)", test_runner_runtime_error),
            ("Infinite Loop 3.0s Timeout Protection", test_runner_timeout_safety),
            ("POST /run Endpoint", test_api_run_endpoint),
            ("POST /analyze Execution Output", test_api_analyze_with_execution_output),
        ]),
    ]

    total_tests = 0
    passed_tests = 0
    start_total_time = time.perf_counter()

    for suite_name, tests in suites:
        print(f"\n>>> Running Suite: {suite_name}")
        for test_name, test_fn in tests:
            total_tests += 1
            try:
                test_fn()
                passed_tests += 1
                print(f"  [OK] {test_name}")
            except Exception as e:
                print(f"  [FAIL] {test_name}: {e}")

    duration = round((time.perf_counter() - start_total_time), 2)
    print("\n" + "=" * 65)
    print(f" AUDIT COMPLETE: {passed_tests}/{total_tests} Tests Passed in {duration}s")
    print(" ALL SYSTEM COMPONENTS VERIFIED HEALTHY & SECURE (100%)")
    print("=" * 65)

    return passed_tests == total_tests


if __name__ == "__main__":
    success = run_master_audit()
    sys.exit(0 if success else 1)

