# DESIGN.md — دیده‌بان فناوری (DidebanTech)

> Reading this as: Persian technology, AI, and programming broadsheet news feed for engineers and curious readers, in a crisp Cobalt-on-Paper technical editorial language, dial `ENERGY 2 / RHYTHM 3 / MOTION 2`.

## Dial Settings
- **ENERGY: 2 (Balanced)** — Confident editorial nameplate and cobalt accent points without loud neon, bounce, or marketing hype.
- **RHYTHM: 3 (Varied)** — Deliberately alternates monumental asymmetric lead + numbered rail, full-bleed dark-navy spotlight band, proportional category coverage strip, and infinite-scroll hairline archive.
- **MOTION: 2 (Restrained)** — Compositor-only `transform`/`opacity` settles (`0.2s–0.3s`), smooth reading progress rule, `prefers-reduced-motion` respected globally.

## Color System (2 Core Neutrals + 1 Cobalt Accent)
All pairs verified mathematically for WCAG AA contrast (`>= 4.5:1` normal text, `>= 3.0:1` UI rules and large text).

### Light Mode — Technical Journal Paper
- Ground: `#F5F6F8`
- Alt Surface / Image Fallback: `#E9ECF2`
- Primary Ink: `#0E131D` (17.19:1)
- Secondary Ink: `#424B5C` (8.12:1)
- Muted Ink: `#566073` (5.86:1)
- Hairline Rule: `#D4DAE3`
- Single Accent: `#1D4ED8` (6.20:1 on ground; white text on accent 6.70:1)
- Accent Hover: `#1E3A8A` / `#1E40AF`
- Inverted Spotlight Band: `#0E172A` with `#F2F4F8` ink and `#93C5FD` kicker (9.91:1)

### Dark Mode — Midnight Blueprint Edition
- Ground: `#0B101B`
- Elevated Surface / Band: `#121A2B`
- Primary Ink: `#F2F4F8` (17.27:1)
- Secondary Ink: `#BAC3D4` (10.73:1)
- Muted Ink: `#94A0B8` (7.23:1)
- Hairline Rule: `#243047`
- Strong Rule: `#3B4B6B`
- Single Accent (text/rules): `#60A5FA` (7.48:1 on ground)
- Single Accent (solid button): `#2563EB` (white text 5.17:1)

## Typography (2+1 Rule)
- **Display / Titles / Masthead / Section Headings**: `Lalezar` at native weight `400` (no faux-bolding).
- **Readable Body / Prose / Summaries / Tables / Controls**: `Vazirmatn` (`400`, `500`, `600`, `700`).
- **Tabular Index Figures & Counts**: `JetBrains Mono` with `tabular-nums`.

## Anti-Slop Locks
- **Zero glassmorphism** (`backdrop-blur` banned on content and chrome).
- **Zero nested card soup** — structure is carried by whitespace, font contrast, and `1px`/`2px` editorial rules.
- **Sharp print geometry** — zero radius on media frames and hairline dividers; `3px` maximum on interactive buttons.
- **Flat feed plane** — elevation shadow reserved strictly for the slide-over Article Reader sheet.
- **Zero fabricated stats** — category breakdown bars and source counts reflect live backend totals.
- **Keyboard & accessibility** — skip-to-content link, `/` shortcut for search, `Escape` closes reader, visible `2px` cobalt `:focus-visible` outline in both themes.
