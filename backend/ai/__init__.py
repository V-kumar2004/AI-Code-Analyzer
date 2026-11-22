"""
AI package initialization.
Exports AIClient and prompt builders.
"""

from .client import AIClient
from .prompts import build_explanation_prompt, build_suggestion_prompt

__all__ = ["AIClient", "build_explanation_prompt", "build_suggestion_prompt"]

