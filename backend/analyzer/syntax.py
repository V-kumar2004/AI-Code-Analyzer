"""
Syntax Analyzer Module (Stage 2.1)
Part of AI Code Analyzer & Learning Assistant

This module provides deterministic, static syntax analysis for Python source code
using Python's built-in Abstract Syntax Tree (`ast`) module.

SAFETY GUARANTEE:
- This module strictly parses code into an AST without execution.
- It NEVER invokes `eval()`, `exec()`, or sub-processes.
- It is completely independent of FastAPI and can be imported and tested anywhere.
"""

import ast
from typing import Dict, Any, Optional


def analyze_syntax(code: str) -> Dict[str, Any]:
    """
    Parses and verifies the syntax of a Python source code string.

    Parameters:
        code (str): The raw Python source code to analyze.

    Returns:
        dict: A structured dictionary containing:
            - is_valid (bool): True if syntax is 100% valid, False otherwise.
            - message (str): Beginner-friendly explanation or error description.
            - line (int | None): 1-based line number where the syntax error occurred.
            - column (int | None): 1-based character position on the line where error was detected.
            - error_type (str | None): Class name of the error (e.g. 'SyntaxError', 'IndentationError').
            - details (str | None): Code snippet of the offending line, if provided by the parser.
    """
    # Check for empty or whitespace-only input
    if not code or not code.strip():
        return {
            "is_valid": False,
            "message": "Source code cannot be empty. Please provide Python code to analyze.",
            "line": None,
            "column": None,
            "error_type": "EmptyCodeError",
            "details": None
        }

    try:
        # ast.parse parses the source code into an AST node tree.
        # It detects syntax and indentation errors during parsing, but NEVER executes the code.
        ast.parse(code, filename="<user_code>", mode="exec")

        return {
            "is_valid": True,
            "message": "Python syntax is valid! No syntax errors detected.",
            "line": None,
            "column": None,
            "error_type": None,
            "details": None
        }

    except SyntaxError as err:
        # SyntaxError and its subclass IndentationError contain line, column, and line text
        line_num = err.lineno
        col_offset = err.offset
        error_msg = err.msg or "Syntax error encountered."
        error_class = err.__class__.__name__
        snippet = err.text.strip() if err.text else None

        return {
            "is_valid": False,
            "message": error_msg,
            "line": line_num,
            "column": col_offset,
            "error_type": error_class,
            "details": snippet
        }

    except ValueError as err:
        # Catches edge cases such as source code strings containing null bytes
        return {
            "is_valid": False,
            "message": f"Invalid source code content: {err}",
            "line": None,
            "column": None,
            "error_type": "ValueError",
            "details": None
        }

    except Exception as err:
        # Safety catch for unexpected parsing errors
        return {
            "is_valid": False,
            "message": f"Unexpected parsing error: {err}",
            "line": None,
            "column": None,
            "error_type": err.__class__.__name__,
            "details": None
        }

