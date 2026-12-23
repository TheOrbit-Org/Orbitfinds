# Orbit Discovery — Design Reference & Extraction Log

> **Step Zero Inspection Status:**
> - **`C:\Users\parup\Downloads\Orbit Welcome Page`**: **Inaccessible** from workspace sandbox (`Access is denied`). Per Section 4 rule 3, fallback tokens from Section 6 (`#0A0A0A`, `#111111`, `#171717`, `#262626`, `#F5F5F5`, `#929292`, `#FF7A18 → #8B5CF6`) are used for the marketing site rather than guessing unseen brand assets.
> - **`C:\movie-finder-v2 - Copy (2)` (Rushes)**: **Inspected** (`tailwind.config.js`, `components/Navbar.jsx`, `components/SectionRow.jsx`, `components/BentoGrid.jsx`, `components/MovieCard.jsx`, `components/cards/HoverCard.jsx`, `components/ui/GlassContainer.jsx`).
> - **Coinstax Reference Screenshot**: **Inspected** from user upload (`media_1797515344206_53cc8bc1.png`).

---

## 1. Extracted Visual Language

### Color Tokens (Section 6 + Rushes Surface System)
| Token | Value | Usage |
|---|---|---|
| `--bg` | `#0A0A0A` | Outer frame & base dark surface (Rushes `surface.1`) |
| `--surface` | `#111111` | Main recessed app canvas & cards (Rushes `surface.2`) |
| `--surface-2` | `#171717` | Elevated card headers, active pills & hover surfaces |
| `--border` | `#262626` | Crisp 1px structural borders |
| `--text` | `#F5F5F5` | Primary headings & titles |
| `--text-2` | `#929292` | Subtitles, metadata, inactive nav items |
| `--text-3` | `#5C5C5C` | Muted labels, shortcut hints |
| `--accent-from` | `#FF7A18` | Primary gradient start (Orbit warm orange) |
| `--accent-to` | `#8B5CF6` | Primary gradient end (Orbit electric violet) |
| `--success` | `#3DDC84` | Status chips ("Daily Hot", verified badges) |

### Glassmorphism Treatments (Extracted from Rushes `GlassContainer` + `Navbar`)
- `.glass`: `background: rgba(255, 255, 255, 0.03); backdrop-filter: blur(16px) saturate(140%); border: 1px solid rgba(255, 255, 255, 0.08); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 8px 30px rgba(0, 0, 0, 0.35);`
- `.glass-strong`: `background: rgba(255, 255, 255, 0.06); backdrop-filter: blur(24px);`
- `@supports not (backdrop-filter: blur(1px))` fallback to opaque `#141418`.
- Ambient soft orange/violet radial glow blobs positioned behind glass panels on hero and auth split views.

### Framer Motion Patterns (Extracted from Rushes `Navbar`, `SectionRow`, `BentoGrid`, `HoverCard`)
- **Easing**: `cubic-bezier(0.16, 1, 0.3, 1)` (`out-expo` from Rushes `tailwind.config.js`).
- **Performance Guard**: Wrapped globally in `<LazyMotion features={domAnimation}>` + `<MotionConfig reducedMotion="user">` using `m.*` primitives.
- **Navbar / Sidebar Active Pill**: `layoutId="nav-pill"` / `layoutId="sidebar-pill"` with `transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}` (from `Navbar.jsx`).
- **Staggered Grids & Rows**: `staggerChildren: 0.06` (`SectionRow.jsx`), subtle `y: 16 -> 0` opacity fade.
- **Card Hover & Tap**: `whileHover={{ y: -4 }}` + `whileTap={{ scale: 0.98 }}`, border brighten & inner stage scale.
- **Scroll Reveals**: `whileInView={{ opacity: 1, y: 0 }}` with `viewport={{ once: true, margin: "-80px" }}`.

### Coinstax Reference App Shell Mapping
- **Left Sidebar (~240px)**: Rounded outer frame, logo tile + `PRODUCT_NAME`, sidebar collapse toggle (`SidebarGlyph`), `Search` trigger with `/` badge, nav items (`Discover`, `Saved`, `Collections`, `Ideas`, `Diagrams`, accented `Submit project`, `My submissions`, `Settings`, and `Admin` for admins).
- **Main Panel**: Large page heading + muted 1-line subtitle, horizontal scrolling Featured Cards row (visual stage + top-left status chip + top-right metric + bottom title/meta), `"New this week"` compact list rows with square bullet indicators, and Explore grid/list directory.

### Reusable Visual Components Ported (No Auth/Backend Code Copied)
- `GlassContainer` → `.glass` / `.glass-strong` surface cards
- `HoverCard` → `ProjectCard` (`featured`, `compact`, and `list-row` variants)
- `SectionRow` → `HorizontalRow` with left/right scroll chevrons on hover
- `BentoGrid` → `FeaturedBento` grid for showcase sections
- `Navbar` → `MarketingNavbar` (glass top bar with `layoutId` pill)
