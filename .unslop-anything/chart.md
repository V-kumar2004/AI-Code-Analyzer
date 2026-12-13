# Chart

Stack: HTML5, CSS3, Vanilla JavaScript frontend; Python FastAPI static AST analyzer backend
Platforms: Web (desktop 1280-1920, tablet 768, mobile 375), Light and Dark themes
Visits: on

## Top tasks
1. Paste or upload Python code, run static AST syntax/complexity/quality analysis, and inspect line-linked findings on the main workbench screen.
2. Reveal step-by-step concept hints (`Explain concept`) or review and apply a refactored fix (`View suggested fix`).

## Users and context
Beginner and college students (`Student` mode: progressive hints first) and intermediate developers (`Developer` mode: concise technical diagnostics) working primarily at a desk in 15-45 minute study or review sessions, plus quick mobile inspections.

## Brand
- Color: Light Warm Paper (`#F7F6F2` page, `#FFFFFF` surface, `#EFEDE6` subtle) and Dark Warm Graphite (`#121316` page, `#191B1F` surface, `#21242A` subtle) with single Prussian Teal accent (`#0F5257` light / `#3AA090` & `#62C7B7` dark)
- Type: IBM Plex Sans (400, 500, 600) for UI and prose explanations; IBM Plex Mono (400, 500, 600) with tabular figures for code, line numbers, and Big-O formulas
- Keep: AST branching node logo mark, synchronized line-number gutter with click-to-jump line linking, zero-account in-memory privacy model
- Style: none (custom Editorial Paper & Compiler Workbench treatment)

## Accepted
- `btn-run` (`Run (Demo Off)`): Kept on screen per SRS / existing wiring; displays honest demo notice and offers one-click static analysis fallback (2026-12-13).
- `language-select`: Kept for SRS FR-02 compatibility with planned languages disabled (2026-12-13).
- `Source: Offline knowledge engine` / `Source: Live AI`: Kept per SRS NFR-08 to distinguish deterministic rule findings from AI explanations (2026-12-13).
