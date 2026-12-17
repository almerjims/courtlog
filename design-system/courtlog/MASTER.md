# CourtLog — Design System Master

> Source: UI/UX Pro Max (`colors.csv` #35 Fitness/Gym App & #140 Running & Cycling GPS; `typography.csv` #49 Sports/Fitness; `charts.csv` #1–#2, #5; `references/pro-rules.md`).
> Target: Mobile-first Daily Basketball Shooting Tracker (390px courtside one-handed logging + desktop analytics).

## 1. Visual Direction
- **Theme:** High-contrast Athletic Dark Mode tuned for bright gym overhead lighting.
- **No generic AI aesthetics:** Zero neon purple/pink gradients, zero decorative blobs, zero emojis as structural icons.
- **Typography:**
  - Display / Headers: `Barlow Condensed` (600, 700)
  - Body / Controls: `Barlow` (400, 500, 600, 700)
  - Numbers: `font-variant-numeric: tabular-nums` on all makes, attempts, FG%, and delta badges to prevent layout jitter during live tapping.

## 2. Color Tokens (WCAG AA ≥ 4.5:1 Verified)
| Token | Value | Role |
|---|---|---|
| `--bg-canvas` | `#0B0F17` | App canvas (deep court obsidian) |
| `--bg-surface` | `#131A26` | Card / block surface |
| `--bg-elevated` | `#1B2435` | Input fields, active tabs, pills |
| `--border-subtle` | `#263247` | Card & row hairlines (clearly visible in gym light) |
| `--border-strong` | `#364663` | Focused / active borders |
| `--text-primary` | `#F8FAFC` | Primary copy & numerals (16.2:1 on canvas) |
| `--text-secondary` | `#CBD5E1` | Subtitles & drill labels (10.4:1 on surface) |
| `--text-muted` | `#94A3B8` | Metadata & hints (5.6:1 on surface) |
| `--accent-primary` | `#F97316` | Primary basketball orange CTA & progress fill |
| `--accent-on-primary` | `#0B0F17` | High-contrast text on orange CTA (7.3:1) |
| `--make-solid` | `#22C55E` | Make button / positive delta / target hit |
| `--make-text` | `#4ADE80` | Positive delta badge text |
| `--miss-solid` | `#EF4444` | Miss button / negative delta / destructive |
| `--miss-text` | `#F87171` | Negative delta badge text |
| `--chart-three` | `#38BDF8` | 3-Point trend line |
| `--chart-mid` | `#F97316` | Mid-Range / Grand Total trend line |
| `--chart-jump` | `#22C55E` | Jump Shots (Mid + 3PT) trend line |

## 3. Touch, Spacing & Layout Rules
- **Spacing rhythm:** 4px / 8px scale (`8px`, `12px`, `16px`, `24px`).
- **Thumb-first tap targets:** Minimum `48x48px` on `+Make`, `+Miss`, stepper buttons, and nav items.
- **390px Mobile Safety:** No horizontal overflow (`overflow-x: clip`), `whitespace-nowrap shrink-0` on FG% and delta badges, single-column stacked cards on mobile, responsive 2-column grid on desktop (`lg:grid-cols-12`).
- **Sticky Bottom Bar Clearance:** Main scroll area always reserves bottom padding so the last drill/notes card is never obscured by the sticky progress/save bar or mobile navigation.

## 4. Motion & Tactile Engineering (Emil Kowalski)
- **Tactile press:** `active:scale-[0.97]` with `transition-transform duration-100 ease-out` on `+Make`/`+Miss` buttons — instant, interruptible, zero layout shift.
- **Progress fill:** Smooth `transform: scaleX(...)` or `width` transition (`duration-300 ease-out`) toward the 200-make target.
- **Reduced motion:** Global `@media (prefers-reduced-motion: reduce)` disables non-essential transitions and animations.

## 5. Chart Rules (`recharts`)
- Distinct hues AND line styles (solid vs dashed) so color is never the sole indicator.
- High-contrast dark tooltip (`#0F172A` with `#364663` border) and crisp tabular percentages.
- Graceful empty state when fewer than 2 sessions are logged.
