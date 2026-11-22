"""
AI Code Analyzer & Learning Assistant - Backend API
FastAPI application handling static code analysis, safe code execution, health checks, and AI explanations.
Stage 4: Syntax, Quality, Complexity, AI Explanations & Isolated Code Execution Runner
"""

from typing import Optional, Dict, Any
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Import analyzers, runner, and AI modules
try:
    from backend.analyzer.syntax import analyze_syntax
    from backend.analyzer.complexity import analyze_complexity
    from backend.analyzer.quality import analyze_quality
    from backend.analyzer.runner import run_python_code
    from backend.ai.client import AIClient
except ImportError:
    from analyzer.syntax import analyze_syntax
    from analyzer.complexity import analyze_complexity
    from analyzer.quality import analyze_quality
    from analyzer.runner import run_python_code
    from ai.client import AIClient


# Initialize the FastAPI application
app = FastAPI(
    title="AI Code Analyzer & Learning Assistant",
    description="Backend API for static code analysis, syntax verification, quality checks, AI explanations, and safe code execution",
    version="1.3.0"
)

# Initialize AI client instance
ai_client = AIClient()

# Configure CORS to permit local PC and local Wi-Fi LAN mobile devices
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


# Pydantic Schemas for API Requests
class AnalyzeRequest(BaseModel):
    code: str = Field(..., description="Source code submitted for static analysis")
    language: str = Field(default="python", description="Programming language (e.g. 'python')")
    mode: Optional[str] = Field(default="student", description="Analysis mode: 'student' or 'developer'")


class RunRequest(BaseModel):
    code: str = Field(..., description="Python source code to execute")
    language: str = Field(default="python", description="Programming language")


class ExplainRequest(BaseModel):
    code: str = Field(..., description="Source code context")
    issue: Dict[str, Any] = Field(..., description="Issue dictionary identified by analyzer")
    mode: Optional[str] = Field(default="student", description="Analysis mode: 'student' or 'developer'")


class SuggestRequest(BaseModel):
    code: str = Field(..., description="Source code to improve")
    issue: Optional[Dict[str, Any]] = Field(default=None, description="Target issue dictionary")


@app.get("/")
def root():
    """Root endpoint welcoming the user and pointing to docs and health checks."""
    return {
        "message": "AI Code Analyzer API is running.",
        "docs": "/docs",
        "health": "/health",
        "stage": "Stage 4 - Syntax, Quality, Complexity, AI Explanations & Safe Code Execution Active"
    }


@app.get("/health")
def health_check():
    """Health check endpoint to verify backend server status."""
    return {
        "status": "healthy",
        "service": "AI Code Analyzer Backend",
        "version": "1.3.0"
    }


@app.post("/analyze")
def analyze_code(request: AnalyzeRequest):
    """
    Analyzes submitted source code and safely runs valid code to produce program output.

    Pipeline:
    1. Validates language and non-empty code.
    2. Runs AST syntax verification.
    3. If valid, runs static quality and complexity checks.
    4. Executes the code inside an isolated sandbox child process to capture stdout/output.
    5. Returns structured JSON report containing analysis findings and program execution output.
    """
    selected_language = request.language.strip().lower() if request.language else "python"

    if selected_language != "python":
        return {
            "status": "unsupported_language",
            "language": request.language,
            "message": f"Language '{request.language}' is not supported yet. Only Python is supported.",
            "syntax": None,
            "complexity": None,
            "issues": [],
            "execution": None
        }

    # Handle empty or whitespace-only code gracefully
    if not request.code or not request.code.strip():
        return {
            "status": "empty_input",
            "language": "python",
            "message": "Please enter or paste some Python code to analyze.",
            "syntax": {
                "is_valid": False,
                "message": "Source code cannot be empty.",
                "line": None,
                "column": None,
                "error_type": "EmptyCodeError",
                "details": None
            },
            "complexity": None,
            "issues": [],
            "execution": None
        }

    # Step 1: Perform safe AST syntax analysis
    syntax_result = analyze_syntax(request.code)

    if not syntax_result["is_valid"]:
        return {
            "status": "syntax_error",
            "language": "python",
            "mode": request.mode,
            "syntax": syntax_result,
            "complexity": None,
            "issues": [],
            "execution": {
                "status": "syntax_error",
                "stdout": "",
                "stderr": f"Cannot execute: Syntax error at line {syntax_result['line']}: {syntax_result['message']}",
                "exit_code": 1,
                "execution_time_ms": 0.0
            },
            "summary": {
                "has_errors": True,
                "warnings_count": 0,
                "suggestions_count": 0,
                "total_issues": 1
            }
        }

    # Step 2: Compute algorithmic complexity
    complexity_result = analyze_complexity(request.code)

    # Step 3: Run static code quality checks
    quality_issues = analyze_quality(request.code)

    # Correlate nested loops if detected at depth >= 2
    if complexity_result["max_loop_depth"] >= 2:
        inner_line = None
        if len(complexity_result.get("loops", [])) > 1:
            inner_line = complexity_result["loops"][1].get("line")

        quality_issues.insert(0, {
            "id": "nested-loop",
            "severity": "warning",
            "line": inner_line,
            "title": f"Nested Loop Detected ({complexity_result['estimated_time']})",
            "message": f"Nested loops detected (depth {complexity_result['max_loop_depth']}). For every item in the outer loop, the inner loop processes all items again.",
            "student_hint": "You are doing the same type of checking many times! Can you use a set or dictionary to remember items you already saw?",
            "suggestion": "Consider replacing the inner loop with a set or dictionary lookup to reduce time complexity to O(n)."
        })

    # Step 4: Safely execute code in isolated child process to capture execution output
    execution_result = run_python_code(request.code)

    warnings_count = sum(1 for item in quality_issues if item.get("severity") in ("warning", "security"))
    suggestions_count = sum(1 for item in quality_issues if item.get("severity") == "suggestion")

    return {
        "status": "success",
        "language": "python",
        "mode": request.mode,
        "syntax": syntax_result,
        "complexity": complexity_result,
        "issues": quality_issues,
        "execution": execution_result,
        "summary": {
            "has_errors": False,
            "warnings_count": warnings_count,
            "suggestions_count": suggestions_count,
            "total_issues": len(quality_issues)
        }
    }


@app.post("/run")
def run_code_endpoint(request: RunRequest):
    """
    POST /run: Safely runs Python code in an isolated child process sandbox and returns stdout/stderr.
    """
    if not request.code or not request.code.strip():
        return {
            "status": "empty_input",
            "message": "Please enter or paste some Python code to run.",
            "execution": None
        }

    # Verify syntax first
    syntax = analyze_syntax(request.code)
    if not syntax["is_valid"]:
        return {
            "status": "syntax_error",
            "syntax": syntax,
            "execution": {
                "status": "syntax_error",
                "stdout": "",
                "stderr": f"SyntaxError at line {syntax['line']}: {syntax['message']}",
                "exit_code": 1,
                "execution_time_ms": 0.0
            }
        }

    execution = run_python_code(request.code)
    return {
        "status": "success",
        "syntax": syntax,
        "execution": execution
    }


@app.post("/explain")
def explain_issue(request: ExplainRequest):
    """
    POST /explain: Explains a selected finding in beginner-friendly or technical detail.
    """
    mode = request.mode if request.mode in ("student", "developer") else "student"
    explanation = ai_client.explain_finding(request.code, request.issue, mode=mode)

    return {
        "status": "success",
        "mode": mode,
        "result": explanation
    }


@app.post("/suggest")
def suggest_code(request: SuggestRequest):
    """
    POST /suggest: Generates an improved, idiomatic code solution with complexity comparison.
    """
    suggestion = ai_client.suggest_improvement(request.code, request.issue)

    return {
        "status": "success",
        "result": suggestion
    }
