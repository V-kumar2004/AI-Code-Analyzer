"""
AI Client and Educational Knowledge Engine (Stage 3.1)
Part of AI Code Analyzer & Learning Assistant

Provides modular AI explanations and code improvement recommendations.
- Connects to external LLM APIs (e.g. Gemini API) if an API key is provided.
- Includes a rich, deterministic Offline Pedagogical Knowledge Engine that fulfills
  SRS FR-14 (seamless functionality when AI is offline or key is omitted).
"""

import os
import json
import urllib.request
import urllib.error
from typing import Dict, Any, Optional

from .prompts import build_explanation_prompt, build_suggestion_prompt


# Curated offline educational knowledge base for common Python patterns
OFFLINE_KNOWLEDGE_BASE = {
    "nested-loop": {
        "concept": "Algorithmic Time Complexity & Redundant Nesting",
        "student_explanation": "In your code, the inner loop compares every element against all other elements. Because every element equals itself when i == j, the code was printing each number while doing 25 checks (5 x 5)! A single O(n) loop produces the exact same output in just 5 steps.",
        "developer_explanation": "The nested loop exhibits O(n²) quadratic complexity due to redundant self-comparison (i == j). For list traversal, a single O(n) iteration achieves the exact same output with O(1) space. If duplicate detection was intended, a hash set maintains O(n) time.",
        "student_hints": [
            "Hint 1: Notice that whenever i equals j, numbers[i] == numbers[j] is always True.",
            "Hint 2: Because of this, the nested loops end up printing each element of the list, but take 25 checks instead of 5!",
            "Hint 3: You can eliminate the inner loop completely and iterate directly: `for num in numbers: print(num)`."
        ],
        "developer_hints": [
            "Eliminate redundant inner loop: reduce O(n²) to O(n) linear time.",
            "If traversing items, use direct iteration: `for num in numbers: print(num)`.",
            "If checking duplicates across non-identical indices (i != j), utilize a hash set."
        ],
        "improved_code": """# Optimized Solution: O(n) Linear Time
# Produces the exact same output (1, 2, 3, 4, 5) without redundant O(n²) nested checks
numbers = [1, 2, 3, 4, 5]

for num in numbers:
    print(num)
""",
        "complexity_comparison": "Reduced from O(n²) quadratic time to O(n) linear time.",
        "fix_summary": "Replaced redundant O(n²) nested loop with direct O(n) iteration to produce the exact same output."
    },
    "mutable-default": {
        "concept": "Function Parameter Binding & Object Mutability",
        "student_explanation": "In Python, default arguments are created only once when the file is first loaded—not each time you call the function! If you mutate that list or dict, your changes linger inside the function for every future caller.",
        "developer_explanation": "Default argument expressions are evaluated at function definition time (PEP 3102). Using mutable defaults (list, dict, set) creates shared persistent state across invocations.",
        "student_hints": [
            "Hint 1: Avoid using mutable collections like `[]` or `{}` in the `def my_func(items=[]):` header.",
            "Hint 2: Use `None` as the sentinel default value instead.",
            "Hint 3: Inside the function body, initialize a new list: `if items is None: items = []`."
        ],
        "developer_hints": [
            "Bind default to None sentinel.",
            "Initialize container locally in function scope.",
            "Adheres to idiomatic PEP 8 practices."
        ],
        "improved_code": """# Corrected Solution: Safe Sentinel Default
def add_item(item, target_list=None):
    if target_list is None:
        target_list = []
    target_list.append(item)
    return target_list
""",
        "complexity_comparison": "Maintains O(1) append efficiency while eliminating unwanted state leaks.",
        "fix_summary": "Replaced mutable default list with None sentinel and local instantiation."
    },
    "bare-except": {
        "concept": "Defensive Exception Handling & Signal Trapping",
        "student_explanation": "A bare `except:` without an exception name catches absolutely everything—including `KeyboardInterrupt` when you press Ctrl+C to stop your program! It also catches variable typos, making debugging difficult.",
        "developer_explanation": "A bare `except:` catches `BaseException`, masking `SystemExit`, `KeyboardInterrupt`, and generator exits. It violates PEP 8 and impedes signal handling.",
        "student_hints": [
            "Hint 1: What specific error are you expecting? (e.g. `ValueError`, `ZeroDivisionError`, `KeyError`).",
            "Hint 2: Specify the exact exception: `except ValueError:`.",
            "Hint 3: If you need to catch all general runtime errors, use `except Exception:` instead."
        ],
        "developer_hints": [
            "Catch specific, targeted exceptions (e.g. ValueError, KeyError).",
            "At minimum, inherit from Exception rather than BaseException (`except Exception as err:`).",
            "Log exception stack traces for diagnostics."
        ],
        "improved_code": """# Corrected Solution: Specific Exception Handling
try:
    # Code that might fail
    result = 10 / 2
except ZeroDivisionError as err:
    print(f"Handled arithmetic error: {err}")
except Exception as err:
    print(f"Handled general unexpected error: {err}")
""",
        "complexity_comparison": "No performance impact; dramatically improves reliability and debuggability.",
        "fix_summary": "Replaced bare except with explicit, typed exception handlers."
    },
    "dangerous-eval-exec": {
        "concept": "Dynamic Code Evaluation & Injection Security",
        "student_explanation": "The `eval()` and `exec()` functions execute raw text strings as live code. If untrusted input gets into `eval()`, it could execute malicious commands on your computer.",
        "developer_explanation": "Calling eval() or exec() bypasses static safety guarantees and opens arbitrary remote code execution (RCE) vectors. In automated contexts, it poses severe security risks.",
        "student_hints": [
            "Hint 1: For converting strings to numbers, use `int()` or `float()` directly.",
            "Hint 2: For parsing JSON data, use Python's built-in `json.loads()`.",
            "Hint 3: For safely evaluating Python literals (lists, numbers, dicts), use `ast.literal_eval()`."
        ],
        "developer_hints": [
            "Remove eval/exec invocations.",
            "Use ast.literal_eval() for safe literal evaluation.",
            "Parse structured payloads using json or dedicated serialization libraries."
        ],
        "improved_code": """import ast

# Safe evaluation of Python literals without execution risks
raw_data = "[1, 2, 3, 4]"
parsed_list = ast.literal_eval(raw_data)
print(f"Safely parsed: {parsed_list}")
""",
        "complexity_comparison": "Safe O(n) literal parsing with zero arbitrary code execution risk.",
        "fix_summary": "Replaced dangerous eval() with ast.literal_eval()."
    },
    "unreachable-code": {
        "concept": "Control Flow & Dead Code Elimination",
        "student_explanation": "When Python hits a `return`, `break`, or `raise` statement, it immediately leaves that block. Any code written right below it will never run—it's like instructions placed after a finish line!",
        "developer_explanation": "Dead code following terminal jump statements indicates logic flaws or redundant statements that increase cognitive load and fail static linters.",
        "student_hints": [
            "Hint 1: Look at the line right above this warning—does it exit the function or loop?",
            "Hint 2: If the code needs to run, move it before the return/break statement.",
            "Hint 3: If it was leftover testing code, you can safely delete it."
        ],
        "developer_hints": [
            "Remove dead statements or reposition before terminal return/raise.",
            "Verify conditional branch logic."
        ],
        "improved_code": """# Corrected Solution: Proper Control Flow
def compute_score(points):
    total = points * 10
    print(f"Final Score: {total}")
    return total  # Return is the last action
""",
        "complexity_comparison": "Eliminates unreachable bytecode; improves clarity.",
        "fix_summary": "Repositioned logic before terminal return statement."
    }
}


class AIClient:
    """
    Modular AI Client that supports both live LLM APIs and the offline knowledge engine.
    """

    def __init__(self):
        # Look for API keys in environment
        self.api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("AI_API_KEY")
        self.model_name = os.environ.get("GEMINI_MODEL", "gemini-1.5-flash")

    def explain_finding(self, code: str, issue: Dict[str, Any], mode: str = "student") -> Dict[str, Any]:
        """
        Generates an educational explanation for a detected issue.
        """
        issue_id = issue.get("id", "")

        # Try live LLM if key is configured
        if self.api_key:
            live_result = self._call_live_gemini(build_explanation_prompt(code, issue, mode))
            if live_result:
                return {
                    "source": "live_ai",
                    "mode": mode,
                    "concept": live_result.get("concept", "Code Analysis"),
                    "explanation": live_result.get("explanation", ""),
                    "hints": live_result.get("hints", []),
                    "summary": live_result.get("summary", "")
                }

        # Offline Pedagogical Knowledge Engine Fallback (Guaranteed to work 100% offline)
        kb_entry = OFFLINE_KNOWLEDGE_BASE.get(issue_id)
        if kb_entry:
            explanation = kb_entry["student_explanation"] if mode == "student" else kb_entry["developer_explanation"]
            hints = kb_entry["student_hints"] if mode == "student" else kb_entry["developer_hints"]

            return {
                "source": "offline_engine",
                "mode": mode,
                "concept": kb_entry["concept"],
                "explanation": explanation,
                "hints": hints,
                "summary": kb_entry["fix_summary"]
            }

        # Generic fallback for issues not in curated table
        title = issue.get("title", "Code Issue")
        message = issue.get("message", "An issue was detected in your code.")

        if mode == "student":
            generic_hints = [
                f"Review the line indicated ({issue.get('line', 'specified')}).",
                "Check for Python conventions and idiomatic patterns.",
                "Ensure variables and functions are defined before use."
            ]
        else:
            generic_hints = [
                f"Address static warning '{title}' per PEP 8 guidelines.",
                "Ensure clean exception handling and variable scopes."
            ]

        return {
            "source": "offline_engine",
            "mode": mode,
            "concept": title,
            "explanation": f"{message} Addressing this improves code maintainability and execution reliability.",
            "hints": generic_hints,
            "summary": f"Resolve {title} to follow Python best practices."
        }

    def suggest_improvement(self, code: str, issue: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Generates improved replacement code and an explanation of improvements.
        """
        issue_id = issue.get("id", "") if issue else ""

        # Try live LLM if key is configured
        if self.api_key:
            live_result = self._call_live_gemini(build_suggestion_prompt(code, issue))
            if live_result and "improved_code" in live_result:
                return {
                    "source": "live_ai",
                    "improved_code": live_result.get("improved_code", code),
                    "explanation": live_result.get("explanation", "Improved code based on static findings."),
                    "complexity_comparison": live_result.get("complexity_comparison", "Optimized performance.")
                }

        # Offline Pedagogical Knowledge Engine Fallback
        kb_entry = OFFLINE_KNOWLEDGE_BASE.get(issue_id)
        if kb_entry:
            return {
                "source": "offline_engine",
                "improved_code": kb_entry["improved_code"].strip(),
                "explanation": kb_entry["student_explanation"],
                "complexity_comparison": kb_entry["complexity_comparison"]
            }

        # Fallback for general code
        return {
            "source": "offline_engine",
            "improved_code": code.strip(),
            "explanation": "Ensure all functions have clear single responsibilities and descriptive variable names.",
            "complexity_comparison": "Maintains current complexity."
        }

    def _call_live_gemini(self, prompt: str) -> Optional[Dict[str, Any]]:
        """
        Invokes Google Gemini REST API using built-in urllib (no external dependencies).
        """
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model_name}:generateContent?key={self.api_key}"
            payload = json.dumps({
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}
            }).encode("utf-8")

            req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=10) as response:
                if response.status == 200:
                    data = json.loads(response.read().decode("utf-8"))
                    candidates = data.get("candidates", [])
                    if candidates:
                        text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                        return json.loads(text)
        except Exception:
            # On any network or API error, seamlessly fall back to offline engine
            return None
        return None

