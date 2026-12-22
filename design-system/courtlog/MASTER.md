# CourtLog — Design System Master

> Synced with live implementation tokens in `design-system/courtlog/tokens.css` and `src/index.css`.
> Target: Mobile-first Daily Basketball Shooting Tracker (390px courtside one-handed logging + desktop analytics + live MediaPipe Form Check).

## 1. Visual Direction
- **Theme:** High-contrast Warm Charcoal Athletic Dark Mode tuned for bright overhead gym lighting.
- **No generic AI aesthetics:** Zero neon purple/pink gradients, zero decorative blobs, zero emojis as structural icons. Consistent Lucide SVG iconography + custom `RecordRingIcon`.
- **Typography:**
  - Display / Scoreboards: `Oswald` (500, 600, 700)
  - Body / Controls: `Space Grotesk` (400, 500, 600, 700)
  - Code / Monospace: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
  - Numbers: `font-variant-numeric: tabular-nums` (`.tabular`) on all makes, attempts, FG%, clocks, and delta badges.

## 2. Color Tokens (WCAG AA >= 4.5:1 Verified)
| Token | Value | Role |
|---|---|---|
| `--bg-canvas` | `#0e0f13` | App canvas (warm obsidian) |
| `--bg-surface` | `#171920` | Card / block surface |
| `--bg-elevated` | `#21242e` | Elevated surfaces & hover layers |
| `--bg-well` | `#12141a` | Input wells, nested pills, chart frames |
| `--nav-glass-bg` | `rgba(18, 19, 24, 0.84)` | Desktop & mobile liquid glass pill nav |
| `--border-subtle` | `rgba(255, 255, 255, 0.08)` | Card & row hairlines |
| `--border-strong` | `rgba(255, 255, 255, 0.16)` | Focused / active borders |
| `--text-primary` | `#f7f8fa` | Primary copy & numerals (18.0:1 on canvas) |
| `--text-secondary` | `#c4c8d4` | Subtitles & drill labels (10.5:1 on surface) |
| `--text-muted` | `#9399ab` | Metadata & hints (>= 5.5:1 on surface/well, >= 5.1:1 on elevated) |
| `--accent-primary` | `#ff6b2b` | Basketball orange accent & progress highlights (6.2:1 on surface) |
| `--accent-nav` | `#ff8a54` | Active navigation pill text/icon (5.25:1 on nav pill) |
| `--accent-on-primary` | `#0e0f13` | High-contrast text on solid `#ff6b2b` |
| `.bball-surface` | `#b84208 -> #8f2f04` pebbled leather + `#ffffff` | Primary athletic CTA (5.5:1–8.1:1 WCAG AA) |
| `--make-solid` / `--make-text` | `#22c55e` / `#4ade80` | Make controls, positive deltas, target hit (10.1:1) |
| `--warn-solid` / `--warn-text` | `#f59e0b` / `#fbbf24` | Paused timer / tweak status |
| `--miss-solid` / `--miss-text` | `#f43f5e` / `#fb7185` | Miss indicators & borders (6.5:1 text) |
| `--miss-solid-btn` | `#be123c` | Solid destructive button fill with `#ffffff` text (6.29:1) |
| `--chart-grand` / `--chart-jump` / `--chart-three` / `--chart-mid` | `#ff6b2b` / `#22c55e` / `#38bdf8` / `#f59e0b` | Distinct chart series colors |

## 3. Touch, Spacing & Layout Rules
- **Spacing rhythm:** 4px / 8px scale (`gap-2` = 8px minimum between adjacent icon buttons).
- **Touch targets:** Minimum `44x44px` (`min-h-[44px]`) on interactive controls, `+Make`/`+Miss` courtside quick taps, and `>= 24x24px` WCAG 2.2 AA minimum on dense calendar cells.
- **390px Mobile Safety:** `min-h-dvh`, `overflow-x: clip`, `text-base sm:text-sm` (16px) on mobile inputs to prevent iOS auto-zoom, wrapping toasts (`max-w-[calc(100vw-2rem)]`).
- **Safe-area Chrome Clearance:** Floating Save Bar derives its bottom offset from `--mobile-savebar-bottom: calc(var(--mobile-nav-bottom) + 4.75rem)` so it never collides with the mobile pill nav on notched iPhones.
- **Focus Visibility:** Global `:focus-visible` `2px solid var(--accent-primary)` outline with `scroll-padding-top: 84px` and `scroll-padding-bottom: 184px`.

## 4. Motion & Tactile Engineering
- **Tactile press:** `.btn-tactile` (`cursor: pointer`, `active:scale-[0.96]`, `90ms` ease-out).
- **Progress fill:** GPU-only `transform: scaleX(...)` with `transform-origin: left` (no layout-property animation).
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` disables transforms, pulse animations, modal slide-ins, and Recharts animations while keeping color/opacity state feedback intact.

## 5. Chart & Data Rules (`recharts`)
- Distinct hues AND stroke dash patterns, interactive legend toggles, accessible data table / `sr-only` summaries, and court-zone status tiers (`55%+ Hot`, `40–54% Solid`, `<40% Practice`).
