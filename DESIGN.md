# DESIGN.md — CourtLog Visual System

> Authoritative design specification synced from `design-system/courtlog/tokens.css`, `src/index.css`, and `src/components/*`.

- **Surface Mode:** Operate (mobile-first courtside workout logger + analytics console).
- **Aesthetic World:** Warm Charcoal Athletic Dark Mode (`#0e0f13` canvas, `#171920` cards, `#12141a` recessed wells) accented by composite pebbled basketball leather (`.bball-surface`) and high-visibility scoreboard typography (`Oswald` display + `Space Grotesk` body + `tabular-nums`).
- **Source of Truth:**
  - Tokens: [tokens.css](design-system/courtlog/tokens.css)
  - Global utilities & focus/motion rules: [index.css](src/index.css)
  - Detailed spec: [MASTER.md](design-system/courtlog/MASTER.md)
- **Non-Negotiable Floors:**
  - WCAG AA contrast `>= 4.5:1` on all text, CTAs (`.bball-surface` 5.5–8.1:1, `--miss-solid-btn` 6.29:1, `--accent-nav` 5.25:1).
  - Global `:focus-visible` ring + `scroll-padding` for sticky/fixed chrome; modal focus trapping & restoration.
  - `>= 44x44px` touch targets on action controls (`>= 24x24px` on heatmap grid), `8px` min gap between icon buttons, `16px` mobile inputs.
  - GPU-only `transform: scaleX()` progress fills; intentional `prefers-reduced-motion` handling.
