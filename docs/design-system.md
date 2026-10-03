# AtriaFiles Design System (Underground Terminal & Crimson Red Accent)

**Underground Members-Only Terminal** — restricted, intimate, shadowy canvas with faint crimson haze, sharp hairline dark glass, Space Grotesk display typography, JetBrains Mono metadata, and an `#E5202F` crimson red accent.

---

## 1. Design Tokens

### Color Palette

| Token | Value | Description |
|---|---|---|
| Canvas Background | `#07070A` | Deep near-black canvas |
| Crimson Top Haze | `rgba(229, 32, 47, 0.08)` | Radial ambient glow at the top |
| Primary Text | `#ECECF1` | Highest contrast text (WCAG AA compliant) |
| Secondary Text | `#C4C4D0` | Subheadings and labels |
| Muted Text | `#8E8E9A` | Supporting copy, placeholders, captions (AA 4.5:1 compliant) |
| Faint Text | `#4E4E5A` | Subtle metadata |
| Accent Primary | `#E5202F` | Primary crimson red for interactive actions |
| Accent Hover | `#FF3B47` | Hover state for buttons and links |
| Accent Deep | `#A3001A` | Pressed / active background borders |
| Accent Text / Icons | `#FF5A66` | Accessible text/icon color on dark (#07070A) |
| Semantic Success | `#30D158` | Verified states, online indicators |
| Semantic Danger | `#E5202F` / `#FF5A66` | Destructive actions (outlined + trash icon + dialog) |
| Semantic Warning | `#FFD60A` | Rate limits, pending moderation |

### Spacing & Radius Scale

- **Grid Base**: 4px (`--space-1: 4px` to `--space-12: 48px`).
- **Corner Radii**:
  - `8px` (`--radius-sm`): Inputs, badges, small buttons, sub-cards.
  - `12px` (`--radius-md`): Glass cards, feed items, panels.
  - `20px` (`--radius-lg`): Popovers, bottom sheets, desktop modals, hero containers.
  - `9999px` (`--radius-full`): Chips, circular action buttons, avatar badges.

### Typography

- **Self-Hosted Fonts**: Space Grotesk (headings) + Inter (body / UI) + JetBrains Mono (metadata) via `@fontsource`. Zero third-party webfont network calls.
- **Monospace Usage**: Monospace is strictly reserved for small metadata (timestamps, online counts, status tags, confession numbers `#0412`, section labels). Room names, headings, and body copy remain in sans fonts.

---

## 2. 3-Tier Dark Glass Surfaces

| Level | Alpha Fill | Border | Blur | Intended Usage |
|---|---|---|---|---|
| **Elevation 1 (Cards)** | `rgba(255,255,255, 0.035)` | `rgba(255,255,255, 0.08)` (1px) | `12px` | Feed items, confession cards, collab listings |
| **Elevation 2 (Panels)** | `rgba(255,255,255, 0.055)` | `rgba(255,255,255, 0.11)` (1px) | `16px` | App shell sidebars, headers, floating input bars |
| **Elevation 3 (Overlays)** | `rgba(255,255,255, 0.075)` | `rgba(255,255,255, 0.14)` (1px) | `16px` | Modals, bottom sheets, dropdown popovers |

---

## 3. Motion Tokens & Physics

- **Duration Fast**: `120ms` (hover, clicks, micro-interactions).
- **Duration Base**: `180ms` (list reveals, sheet transitions).
- **Duration Slow**: `260ms` (page-level moves).
- **Easing**: Standard `cubic-bezier(0.16, 1, 0.3, 1)` for entrances; `cubic-bezier(0.7, 0, 0.84, 0)` for exits.
- **Physics**: Springs for press and pop (`stiffness: 450, damping: 30`).
- **Reduced Motion Support**: Fades only (`80ms`), no 3D tilt, no ambient loops, no entry typewriter.
