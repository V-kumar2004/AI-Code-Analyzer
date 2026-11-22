"""
AI Prompts and Template Generator (Stage 3.1)
Part of AI Code Analyzer & Learning Assistant

Generates structured prompts for LLM explanations and optimization suggestions.
Tailored for:
- Student Mode: Progressive hints, concept teaching, encouraging pedagogical tone.
- Developer Mode: Root-cause diagnosis, architectural impact, Big-O trade-offs.
"""

from typing import Dict, Any, Optional


def build_explanation_prompt(code: str, issue: Dict[str, Any], mode: str = "student") -> str:
    """
    Constructs a prompt for explaining a static code analysis issue.
    """
    title = issue.get("title", "Code Issue")
    message = issue.get("message", "")
    line = issue.get("line", "Unknown")
    severity = issue.get("severity", "warning")

    if mode == "student":
        return f"""You are an encouraging and patient computer science tutor helping a beginner student.
The student submitted this Python code:
```python
{code}
```

The static analyzer identified an issue at Line {line}:
- Title: {title}
- Severity: {severity}
- Diagnostic: {message}

Please provide an educational response in JSON format with the following keys:
1. "concept": Name of the core programming concept (e.g. "Time Complexity", "Function Scoping", "Error Handling").
2. "explanation": A clear, friendly explanation of WHY this issue happens without making the student feel bad. Use an intuitive real-world analogy if helpful.
3. "hints": A list of 2 or 3 progressive hints that nudge the student toward solving it themselves before seeing the code fix.
4. "summary": A one-sentence takeaway.

Output ONLY valid JSON.
"""
    else:  # developer mode
        return f"""You are a senior software architect conducting a technical code review.
Code snippet:
```python
{code}
```

Issue detected at Line {line}:
- Title: {title}
- Severity: {severity}
- Message: {message}

Provide a concise technical analysis in JSON format with keys:
1. "concept": Architectural or algorithmic categorization.
2. "explanation": Technical root cause, memory/CPU performance implications, and risk assessment.
3. "hints": Refactoring recommendations and best practices (PEP 8, standard library alternatives).
4. "summary": Executive technical summary.

Output ONLY valid JSON.
"""


def build_suggestion_prompt(code: str, issue: Optional[Dict[str, Any]] = None) -> str:
    """
    Constructs a prompt asking the AI to suggest refactored, idiomatic Python code.
    """
    issue_desc = ""
    if issue:
        issue_desc = f"Address this specific finding: {issue.get('title', '')} - {issue.get('message', '')} at Line {issue.get('line', '')}."

    return f"""You are an expert Python engineer.
Review this code:
```python
{code}
```
{issue_desc}

Provide an improved, idiomatic Python solution in JSON format with keys:
1. "improved_code": The complete, corrected Python code without Markdown backticks.
2. "explanation": What specific changes were made and why they improve correctness or efficiency.
3. "complexity_comparison": How the time or space complexity changes (e.g., "From O(n²) to O(n)").

Output ONLY valid JSON.
"""

