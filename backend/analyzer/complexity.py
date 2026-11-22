"""
Algorithmic Complexity Analyzer (Stage 2.2)
Part of AI Code Analyzer & Learning Assistant

Analyzes Python source code using Abstract Syntax Tree (AST) inspection
to estimate loop nesting depth, algorithmic time complexity, and recursion.

SAFETY GUARANTEE:
- Pure static AST analysis; ZERO code execution.
- Independent of external dependencies.
"""

import ast
from typing import Dict, Any, List


class ComplexityVisitor(ast.NodeVisitor):
    """
    AST visitor that traverses the syntax tree to detect:
    - Maximum loop nesting depth (For and While loops)
    - Total loop counts and locations
    - Recursive function calls
    """

    def __init__(self):
        self.current_depth = 0
        self.max_depth = 0
        self.loops: List[Dict[str, Any]] = []
        self.functions: Dict[str, bool] = {}  # func_name -> has_recursion
        self.current_function: str | None = None

    def visit_FunctionDef(self, node: ast.FunctionDef):
        prev_func = self.current_function
        self.current_function = node.name
        self.functions[node.name] = False
        self.generic_visit(node)
        self.current_function = prev_func

    def visit_AsyncFunctionDef(self, node: ast.AsyncFunctionDef):
        prev_func = self.current_function
        self.current_function = node.name
        self.functions[node.name] = False
        self.generic_visit(node)
        self.current_function = prev_func

    def visit_Call(self, node: ast.Call):
        # Check for recursive call within current function
        if self.current_function and isinstance(node.func, ast.Name):
            if node.func.id == self.current_function:
                self.functions[self.current_function] = True
        self.generic_visit(node)

    def visit_For(self, node: ast.For):
        self._record_loop(node, "for")

    def visit_AsyncFor(self, node: ast.AsyncFor):
        self._record_loop(node, "async for")

    def visit_While(self, node: ast.While):
        self._record_loop(node, "while")

    def _record_loop(self, node: ast.AST, loop_type: str):
        self.current_depth += 1
        if self.current_depth > self.max_depth:
            self.max_depth = self.current_depth

        line = getattr(node, "lineno", None)
        self.loops.append({
            "line": line,
            "type": loop_type,
            "depth": self.current_depth
        })

        # Continue traversing inner statements
        self.generic_visit(node)
        self.current_depth -= 1


def analyze_complexity(code: str) -> Dict[str, Any]:
    """
    Estimates the time complexity and detects loop nesting structures.

    Returns:
        dict:
            - estimated_time (str): Big-O notation, e.g., 'O(1)', 'O(n)', 'O(n²)', 'O(n³+)'.
            - max_loop_depth (int): Deepest level of nested loops.
            - total_loops (int): Total number of loop statements detected.
            - has_recursion (bool): Whether recursive function calls were detected.
            - summary (str): Overview of the complexity finding.
            - student_hint (str): Beginner-friendly explanation.
            - developer_note (str): Technical optimization guidance.
    """
    try:
        tree = ast.parse(code)
    except Exception:
        # If code has syntax errors, complexity cannot be calculated
        return {
            "estimated_time": "Unknown",
            "max_loop_depth": 0,
            "total_loops": 0,
            "has_recursion": False,
            "summary": "Cannot determine complexity because the code has syntax errors.",
            "student_hint": "Fix any syntax errors first so the analyzer can inspect the code's efficiency.",
            "developer_note": "AST parsing failed."
        }

    visitor = ComplexityVisitor()
    visitor.visit(tree)

    has_recursion = any(visitor.functions.values())
    depth = visitor.max_depth

    # Determine Big-O complexity estimation
    if has_recursion:
        if depth >= 1:
            estimated_time = f"O(branch^n + n^{depth})"
            summary = "Recursive function with nested iteration detected."
        else:
            estimated_time = "O(2ⁿ) or O(n)"
            summary = "Recursive function call detected. Complexity depends on recursion tree depth."
        student_hint = "Your function calls itself (recursion). Make sure it has a clear base case to avoid infinite calls!"
        developer_note = "Verify recursion stack limits and consider memoization (dynamic programming) if subproblems repeat."
    elif depth == 0:
        estimated_time = "O(1)"
        summary = "Constant time operations. No iterative loops detected."
        student_hint = "Your code runs in constant time without repeating tasks in loops. It executes directly from top to bottom."
        developer_note = "Algorithmic complexity is O(1). Execution time is largely independent of input scale."
    elif depth == 1:
        estimated_time = "O(n)"
        summary = "Linear time complexity. Contains a single level of iteration."
        student_hint = "Your code loops through data once. If your input doubles, the work roughly doubles."
        developer_note = "Single iteration detected. Ensure operations inside the loop body avoid hidden quadratic helper calls."
    elif depth == 2:
        estimated_time = "O(n²)"
        summary = "Quadratic time complexity. Nested loops detected (depth 2)."
        student_hint = "You are doing the same type of checking many times! For every item in the outer loop, the inner loop checks all items again."
        developer_note = "Nested loops detected at depth 2. For large datasets, quadratic time can cause noticeable latency. Consider hashing or a lookup set for O(1) checks."
    elif depth == 3:
        estimated_time = "O(n³)"
        summary = "Cubic time complexity. 3 levels of nested loops detected."
        student_hint = "You have 3 loops nested inside each other. As data grows, this will become very slow."
        developer_note = "Triple nested iteration O(n³). Strongly recommend refactoring using batch lookups, matrices, or indexing."
    else:
        estimated_time = f"O(n^{depth})"
        summary = f"High polynomial complexity. {depth} levels of nested loops detected."
        student_hint = f"Deeply nested loops ({depth} levels). This can take significant time even with small datasets."
        developer_note = f"Severe nesting depth ({depth}). Highly vulnerable to polynomial performance degradation."

    return {
        "estimated_time": estimated_time,
        "max_loop_depth": depth,
        "total_loops": len(visitor.loops),
        "loops": visitor.loops,
        "has_recursion": has_recursion,
        "summary": summary,
        "student_hint": student_hint,
        "developer_note": developer_note
    }

