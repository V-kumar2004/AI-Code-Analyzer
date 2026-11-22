"""
Code Quality and Static Warning Analyzer (Stage 2.2)
Part of AI Code Analyzer & Learning Assistant

Inspects Python Abstract Syntax Trees (AST) for common code smells, anti-patterns,
and security pitfalls without executing user code.
"""

import ast
from typing import Dict, Any, List


class QualityVisitor(ast.NodeVisitor):
    """
    Traverses the Python AST to collect code quality warnings and suggestions.
    """

    def __init__(self):
        self.issues: List[Dict[str, Any]] = []

    def visit_FunctionDef(self, node: ast.FunctionDef):
        # 1. Check for mutable default arguments (e.g. def fn(arg=[]))
        for default in node.args.defaults + node.args.kw_defaults:
            if default is not None and isinstance(default, (ast.List, ast.Dict, ast.Set)):
                self.issues.append({
                    "id": "mutable-default",
                    "severity": "warning",
                    "line": getattr(default, "lineno", node.lineno),
                    "title": "Mutable Default Argument",
                    "message": f"Function '{node.name}' uses a mutable default argument ({default.__class__.__name__.lower()}).",
                    "student_hint": "In Python, default arguments are created only once when the file is loaded. If you modify a default list or dict, that modification persists across every future call!",
                    "suggestion": "Set default to None (e.g. `def fn(items=None):`) and initialize inside: `if items is None: items = []`."
                })

        # Check for unreachable code in function body
        self._check_unreachable(node.body)
        self.generic_visit(node)

    def visit_AsyncFunctionDef(self, node: ast.AsyncFunctionDef):
        self.visit_FunctionDef(node)  # Share checks

    def visit_Try(self, node: ast.Try):
        # 2. Check for bare except: clauses
        for handler in node.handlers:
            if handler.type is None:
                self.issues.append({
                    "id": "bare-except",
                    "severity": "warning",
                    "line": handler.lineno,
                    "title": "Bare 'except:' Clause",
                    "message": "A bare 'except:' catches all exceptions, including KeyboardInterrupt and SystemExit.",
                    "student_hint": "Catching all exceptions silently can hide typos, variable name mistakes, or prevent you from stopping the program with Ctrl+C.",
                    "suggestion": "Specify the exact exception you expect (e.g. `except ValueError:`) or catch `except Exception:`."
                })
        self.generic_visit(node)

    def visit_Call(self, node: ast.Call):
        # 3. Check for dangerous built-ins: eval() and exec()
        if isinstance(node.func, ast.Name):
            func_name = node.func.id
            if func_name in ("eval", "exec"):
                self.issues.append({
                    "id": "dangerous-eval-exec",
                    "severity": "security",
                    "line": node.lineno,
                    "title": f"Insecure '{func_name}()' Invocation",
                    "message": f"Calling '{func_name}()' dynamically executes arbitrary code and introduces security vulnerabilities.",
                    "student_hint": f"Avoid '{func_name}()'. For parsing numbers or data, Python has safe built-in functions like `int()`, `float()`, or `ast.literal_eval()`.",
                    "suggestion": "Replace dynamic code execution with dedicated parsing or data structures."
                })

        # 4. Check for range(len(sequence)) anti-pattern in for loop targets
        # handled in visit_For
        self.generic_visit(node)

    def visit_For(self, node: ast.For):
        # Check for for i in range(len(...)):
        if isinstance(node.iter, ast.Call) and isinstance(node.iter.func, ast.Name):
            if node.iter.func.id == "range" and len(node.iter.args) == 1:
                inner_call = node.iter.args[0]
                if isinstance(inner_call, ast.Call) and isinstance(inner_call.func, ast.Name):
                    if inner_call.func.id == "len":
                        self.issues.append({
                            "id": "range-len",
                            "severity": "suggestion",
                            "line": node.lineno,
                            "title": "Unidiomatic Iteration (`range(len(...))`",
                            "message": "Iterating over `range(len(sequence))` is unidiomatic in Python.",
                            "student_hint": "In Python, you can loop directly over items (`for item in sequence:`) without looking up indices.",
                            "suggestion": "Iterate directly over the collection, or use `enumerate(sequence)` if you need the index."
                        })
        self.generic_visit(node)

    def visit_Compare(self, node: ast.Compare):
        # 5. Check for == None, == True, == False
        for op, comparator in zip(node.ops, node.comparators):
            if isinstance(op, (ast.Eq, ast.NotEq)):
                if isinstance(comparator, ast.Constant):
                    if comparator.value is None:
                        op_name = "==" if isinstance(op, ast.Eq) else "!="
                        better_op = "is None" if isinstance(op, ast.Eq) else "is not None"
                        self.issues.append({
                            "id": "comparison-none",
                            "severity": "suggestion",
                            "line": node.lineno,
                            "title": f"Comparison with None (`{op_name} None`)",
                            "message": f"Comparisons with `None` should use identity operators instead of `{op_name}`.",
                            "student_hint": "In Python, there is only one `None` object in memory. PEP 8 style recommends using `is None` or `is not None`.",
                            "suggestion": f"Use `{better_op}` instead of `{op_name} None`."
                        })
                    elif isinstance(comparator.value, bool):
                        self.issues.append({
                            "id": "comparison-bool",
                            "severity": "suggestion",
                            "line": node.lineno,
                            "title": f"Comparison with Boolean literal (`== {comparator.value}`)",
                            "message": f"Comparing directly against boolean literal `{comparator.value}` is redundant.",
                            "student_hint": "If a variable already holds True or False, you can test it directly: `if my_flag:` or `if not my_flag:`.",
                            "suggestion": f"Simplify expression without `== {comparator.value}`."
                        })
        self.generic_visit(node)

    def _check_unreachable(self, stmts: List[ast.stmt]):
        """Detect statements appearing after return, raise, break, continue in the same block."""
        terminal_seen = False
        for stmt in stmts:
            if terminal_seen:
                self.issues.append({
                    "id": "unreachable-code",
                    "severity": "warning",
                    "line": stmt.lineno,
                    "title": "Unreachable Code Detected",
                    "message": "This statement is positioned after a return/raise/break and will never execute.",
                    "student_hint": "Because the statement before this exits the function or loop, Python will never reach this line.",
                    "suggestion": "Remove or reposition this unreachable statement."
                })
                break
            if isinstance(stmt, (ast.Return, ast.Raise, ast.Break, ast.Continue)):
                terminal_seen = True


def analyze_quality(code: str) -> List[Dict[str, Any]]:
    """
    Analyzes code for common quality issues, warnings, and anti-patterns.

    Returns:
        list of dicts, each representing an identified issue or warning.
    """
    try:
        tree = ast.parse(code)
    except Exception:
        # If syntax is invalid, quality analysis cannot proceed
        return []

    visitor = QualityVisitor()
    visitor.visit(tree)
    return visitor.issues

