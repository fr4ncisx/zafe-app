# DESIGN.md

Visual direction and interface contract for Zafé. Complements `AGENTS.md` §7.

## Identity

- **Product:** Neighborhood utility for lost and found objects and pets in Santa Fe and Paraná.
- **Personality:** Calm, direct, trustworthy, human. Zero corporate or administrative jargon; Argentine Spanish user copy.
- **Container:** Mobile-first centered layout: `max-w-2xl` (672px) for `<main>` and `SiteFooter`, full-width (`w-full`) for `SiteHeader`.

## Palette

Measured against `#f9fbf9` (`background`) and `#ffffff` (surface):

| Token | Hex | Contrast | Role |
|---|---|---|---|
| `--color-background` | `#f9fbf9` | base | Page background |
| `--color-foreground` | `#1b281d` | 14.76:1 (AAA) | Primary text |
| `--color-primary` | `#247a1c` | 5.21:1 on `background`, 5.42:1 on white (AA) | Primary actions, found status (lightest navbar green) |
| `--color-primary-dark` / `--color-leaf-dark` | `#1c6419` | 7.00:1 on `background`, 7.28:1 on white (AAA) | Hover/active primary actions |
| `--color-lost` / `--color-lost-dark` | `#8d1b13` | 8.79:1 / 9.14:1 (AAA) | Lost status, destructive actions |
| `--color-found-soft` | `#edf7ef` | 14.00:1 with `foreground` | Found surface tint |
| `--color-lost-soft` | `#fef3f2` | 14.12:1 with `foreground` | Lost surface tint |
| `--color-border` | `#e1eae2` | structural | Subtle non-interactive dividers only |
| `--color-border-control` | `#768b7a` | 3.66:1 on white, 3.52:1 on `background` | Interactive control borders (WCAG 1.4.11) |
| `--color-clover-accent` | `#4ade80` | graphics / selection / subtle hover tint | Clover accent token |
| `--color-found-map` | `#15803d` | map overlay stroke | Map polygon and circle outline |
| `--background-image-zafe-banner` | `#247a1c -> #1e7a24 -> #15803d` | 5.02:1 to 5.43:1 (AA) on white | Clover-aligned navbar gradient |

## Typography

- **UI & body:** `Figtree` (`--font-sans`) using native Tailwind scale tokens only (`text-xs` to `text-3xl`). Zero arbitrary bracket font sizes.
- **Brand wordmark:** `Pacifico` (`--font-brand`) reserved exclusively for the `zafé` wordmark.

## Radii & Elevation

- **Cards and dialogs:** `rounded-card` (`1rem`)
- **Inputs, textareas, secondary buttons:** `rounded-xl`
- **Primary pill CTAs, tabs, filter chips, status badges:** `rounded-full`
- **Elevation:** Exclusively `shadow-card` and `shadow-float`. No bare `shadow-2xl`, `shadow-lg`, `shadow-sm`, `shadow-xs`, or `shadow-2xs`.

## Antislop Dials

- **ENERGY:** `1` (calm utility, zero decorative hype)
- **RHYTHM:** `1` (predictable vertical rhythm within `max-w-2xl`)
- **MOTION:** `1` (functional confirmation and orientation only, 150–200ms `ease-out`, `prefers-reduced-motion: reduce` disables all animation)

## Brand Exception

- `<Sparkle>` is retained exclusively inside `Wordmark` (`src/components/brand/Wordmark.tsx`) as part of the established `zafé` lockup. Decorative sparkles are forbidden everywhere else (`R-04`).

## Expressive Techniques Policy

- **Rejected:** Bento Grid, Parallax, Neumorphism, 3D Coverflow, Gradient Mesh/Orbs/Glows, Image Sequences.
- **Allowed with strict dose cap:** Glassmorphism (`backdrop-blur-sm`) limited exclusively to floating controls over photography in `PostStory` (max 1–2 elements, paired with dark scrim meeting WCAG AA/AAA) and the backdrop scrim of destructive confirmation (`alertdialog`) and private-link modals.
- **Allowed when functional:** Fixed two-state header (`SiteHeader`) with static height spacer (`CLS = 0`) and scroll hysteresis: expanded on `/` at `scrollY = 0` with centered brand lockup only; compact full-width (`w-full`) on scroll and inner routes with centered logo (`md+`, left on mobile) and actions pinned to the right margin.
