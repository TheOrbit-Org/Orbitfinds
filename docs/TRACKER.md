# Orbit Discovery — Master V2 Implementation Tracker

Status legend: `Not started` | `In progress` | `Implemented` | `Tested` | `Blocked`

| # | Feature / Workstream | Status | Notes |
|---|---|---|---|
| 1 | Step Zero inspection (`DESIGN_REFERENCE.md`, `AUTH_INTEGRATION.md`) | Implemented | `Orbit Welcome Page` inaccessible (`Access is denied`), fallback tokens applied; Rushes & Orbit Auth inspected |
| 2 | Design system tokens, glass utilities, Framer Motion (`LazyMotion`), custom SVG icons, `/styleguide` | Tested | `framer-motion` via `LazyMotion`/`domAnimation`, zero Lucide, `/styleguide` built |
| 3 | Marketing site (`/`, `/submit`, `/about`, `/verification`, `/terms`, `/privacy`, `/contact`, 404, SEO) | Tested | Full landing page with live API data, `/contact` persisted to `listing_reports`, `sitemap.xml`, `robots.txt` |
| 4 | Coinstax-style glass app shell (`/discover` & `/dashboard/*`) | Tested | Collapsible sidebar, `/` quick search, featured row, "New this week" list, `layoutId` pills |
| 5 | Auth-gated `"Submit your project today"` flow (`?next=` + 5-step `/dashboard/submit`) | Tested | `sanitizeNextPath` tested; `?next=` preserved across `/login` ↔ `/signup` -> `/dashboard/submit` |
| 6 | OIDC/PKCE auth integration + consent recording | Implemented | External OIDC provider + `consents` collection (`AUTH_INTEGRATION.md`) |
| 7 | MongoDB backend, schemas, indexes, 150+ real seeded projects | Tested | 150+ real projects verified in `search-and-api.test.ts` |
| 8 | Universal hybrid search engine (exact, keyword, typo, intent, filters, suggestions, fallback) | Tested | 15 backend integration tests passing |
| 9 | Project detail page (`/project/[slug]`, report issue, verification evidence) | Tested | Glass header, verification evidence, report issue link |
| 10 | Dashboard (saved, collections w/ `Reorder`, ideas, React Flow diagrams, submissions, settings) | Tested | Ownership isolation verified in backend tests |
| 11 | Admin panel (overview, projects, review, users, sources, categories, analytics, audit logs) | Tested | RBAC & audit logging verified in backend tests |
| 12 | Security hardening (SSRF, RBAC, ownership, HMAC webhooks, open-redirect check) | Tested | All security tests passing |
| 13 | Tests, typechecks, builds | Tested | Backend (15/15) and Frontend (3/3) + Next.js production build passing |
| 14 | Documentation (`docs/*.md`, `.env.example`, `README.md`) | Implemented | Updated with `DESIGN_REFERENCE.md`, `TRACKER.md`, `AUTH_INTEGRATION.md` |
