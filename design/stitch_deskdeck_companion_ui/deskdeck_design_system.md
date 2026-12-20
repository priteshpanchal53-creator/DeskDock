---
name: "DeskDeck — Solid Glass Companion"
description: "Dark-mode landscape desk companion UI combining a flat charcoal ground, solid amber and teal backdrop shapes, and physically bevelled frosted glass panels."
---

## Overview

DeskDeck is a full-screen landscape (2400x1080, 20:9) companion interface designed for a dedicated Android phone resting on a desk beside a PC. It is read at arm's length and operated with quick, deliberate taps. The aesthetic pairs a calm, flat deep-charcoal canvas with solid geometric accent shapes and physically believable frosted glass panels—delivering high-contrast legibility without neon glows, gradients, or visual clutter.

## Colors

The palette is strictly dark-mode and flat-solid. No gradients are used anywhere in backgrounds, buttons, or charts.

- **charcoal-bg (`#14161A`):** The single flat background colour across all screens.
- **soft-teal (`#4FD1C5`):** Primary flat solid accent for normal states, active indicators, and "Allow" actions.
- **warm-amber (`#FFB547`):** Secondary flat solid accent for warm states, highlights, and backdrop shapes.
- **warning-red (`#FF5C5C`):** Strictly reserved for hot temperatures, warnings, and "Deny" actions.

```yaml
colors:
  charcoal-bg: "#14161A"
  soft-teal: "#4FD1C5"
  on-soft-teal: "#00201D"
  warm-amber: "#FFB547"
  on-warm-amber: "#291800"
  warning-red: "#FF5C5C"
  on-warning-red: "#14161A"
  dark:
    surface: "#14161A"
    on-surface: "#F0F0F6"
    on-surface-muted: "#AAABB0"
    on-surface-subtle: "#8F9096"
    surface-elevated: "#1E2127"
    on-surface-elevated: "#F0F0F6"
```

## Typography

A single geometric sans-serif family (**Inter**) is used across all screens. Large numerals carry `tabular-nums` for rock-steady telemetry alignment, paired with small uppercase labels for arm's-length scannability.

Icons: Inline SVG (2px stroke, round caps and joins, no fill). Do not load Material Symbols or icon fonts, and never use emojis.

```yaml
typography:
  display-xl:
    fontFamily: "Inter"
    fontSize: 72px
    fontWeight: 700
    lineHeight: 76px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  display-lg:
    fontFamily: "Inter"
    fontSize: 52px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.8px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 1px
```

## Layout & Spacing

Every screen targets a **2400x1080 landscape** viewport with a shared app shell:
- **Left Navigation Rail:** Fixed `108px` slim vertical rail with 4 tabs (`Home`, `System`, `Shortcuts`, `AI`). Active tab uses a filled glass pill, never a glow.
- **Top-Right Status Strip:** `56px` height strip displaying the live clock and a `"Connected to PC"` indicator.
- **Touch Targets:** Minimum `56px` in both dimensions for all interactive controls.
- **Main Grid:** 12-column fluid grid inside the content area with `24px` gutters and `32px` outer padding.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 32px
```

## Elevation & Depth

Depth is achieved through **real physical glass** layered over flat solid colour shapes (`#4FD1C5` and `#FFB547` circles and rounded blocks) on `#14161A`:
- **Glass Fill:** Translucent white at 8–12% opacity (`rgba(255, 255, 255, 0.09)`).
- **Backdrop Blur:** `backdrop-filter: blur(24px) saturate(135%)` on default panels; tightens to `blur(12px)` when a button is pressed.
- **Bevelled 1px Inner Border:** Brighter on top and left edges (`rgba(255, 255, 255, 0.26)`) and fainter on bottom and right edges (`rgba(255, 255, 255, 0.06)`), paired with a faint top-edge specular highlight (`inset 0 1px 0 rgba(255, 255, 255, 0.22)`).
- **Drop Shadow:** Soft, realistic shadow beneath each panel (`0 20px 44px -12px rgba(0, 0, 0, 0.55)`) to separate layers cleanly without neon glow.

## Shapes

Large panels use a `24px` corner radius (`rounded-xl`), while small cards, buttons, and navigation pills use a `16px` corner radius (`rounded-lg`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel crisp and physical, like hardware switches under glass. State changes resolve in `100ms`, while pressed tactile buttons depress immediately (`scale(0.97)`) and tighten their backdrop blur.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  pet-breathe:
    duration: 2400ms
    delay: 0ms
    timingFunction: ease-in-out
```

## Voice & Content Strategy

- **Tone:** Calm, direct, and glanceable. No marketing fluff, no emojis, no decorative buzzwords.
- **Capitalisation:** Sentence case for descriptions and actions (`"Run command: npm install"`, `"Connected to PC"`); uppercase for micro-labels (`CPU`, `GPU`, `RAM`, `STORAGE`, `BURN RATE`).
- **Numbers & Units:** Always use `tabular-nums`, explicit units (`%`, `°C`, `GHz`, `GB`, `MB/s`, `Mbps`), and consistent 24-hour or 12-hour time across all 4 screens (`10:45 AM`, `Sat, Dec 19`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

- **DO** place flat solid `#4FD1C5` or `#FFB547` geometric shapes behind glass panels so the blur and translucency are clearly visible.
- **DO** keep all touch targets at least `56px` high/wide.
- **DO** use 2px-stroke inline SVG icons consistently across all 4 screens.
- **DON'T** use any CSS gradients (`linear-gradient`, `radial-gradient`), neon glows, glossy 3D blobs, emojis, or stock sparkle icons.
- **DON'T** use Material Symbols or external icon fonts.
