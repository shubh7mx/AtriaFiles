# DESIGN LOCK & SPECIFICATION (SINGLE SOURCE OF TRUTH)

This document is the **immutable contract** for the AtriaFiles user interface, typography, color palette, responsive layout, copy, and visual tokens. No visual changes, copy updates, or token modifications are allowed without explicit instructions and an approved `design-change:` commit prefix.

---

## 1. Brand Tokens & Colors
- **Background Root**: `#07070A` (Deepest near-black)
- **Background Subtle / Cards**: `rgba(255, 255, 255, 0.03)` / `#121218`
- **Text Primary**: `#ECECF1` / `#FFFFFF`
- **Text Muted / Metadata**: `#8E8E9A`
- **Brand Accent**: `#E5202F` (Atria Crimson)
- **Brand Accent Hover**: `#FF3B47`
- **Accent Glow**: `rgba(229, 32, 47, 0.25)`
- **Success / Online**: `#30D158`
- **Warning / Notice**: `#FFD60A`

---

## 2. Typography Rules
- **Display & Headings**: `Space Grotesk`, sans-serif (`font-sans`, `font-bold`)
- **Body & UI Text**: `Inter`, `-apple-system`, BlinkMacSystemFont, sans-serif
- **Monospace Usage**: Monospace (`ui-monospace`, `font-mono`) is strictly restricted to **tiny metadata** (timestamps, `#0412` sequence numbers, keyboard shortcuts, code pills). It must NEVER be used for main body paragraphs or display headings.

---

## 3. Approved Navigation Structure
- **Navigation Items (Exact Order)**:
  1. `Home`
  2. `Rooms`
  3. `Confessions`
  4. `Collab`
  5. `Messages`
  6. Action Button: `+ New` (single horizontal line with plus icon and label)

---

## 4. Room Display Names (Everywhere)
- Never use raw database slugs in the UI. Always render exact display names:
  - `General Lounge` (never `#general`)
  - `Brutal Feedback` (never `#brutal`)
  - `Confessions` (never `#confessions`)
  - `Project Collab` (never `#collab`)

---

## 5. Sequential Confession Numbers
- Confessions must always be formatted with sequential numbers like **`#0412`**, never raw database UUIDs.

---

## 6. Dashboard (Home Page) Architecture (Exactly 4 Blocks)
1. **Greeting Block**: Pseudonym handle & current campus pulse.
2. **Daily Question Strip**: Active campus question with direct answer action.
3. **Hot Right Now**: Single trending confession with sequential `#0412` identifier.
4. **2x2 Room-Tile Grid**: Clean 4-room directory with member counts and display names.

---

## 7. The "NEVER" List
- **NEVER** rename navigation items or change their order.
- **NEVER** change headline or section copy outside `apps/web/src/content/copy.ts`.
- **NEVER** alter the core theme colors (`#07070A`, `#E5202F`, `#ECECF1`).
- **NEVER** use banned claims:
  - `untracked`
  - `untraceable`
  - `zero-knowledge`
  - `zero data`
  - `encrypted` (unless referring specifically to HTTPS / TLS in flight)
  - `cryptographic`
  - `100% anonymous`
  - `100% private`
  - `never stored` (when referencing raw email addresses; use "converted to salted hash")
  - `unhackable`
  - `unhinged`
  - `underground`
  - `vault` (use "Sign In" or "Enclave")
  - `.edu` in any public contact email address.
