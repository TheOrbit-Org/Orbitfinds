# Orbit Finds

**Orbit Finds** is an open-source software discovery platform for finding verified open-source tools, local AI runtimes, self-hosted apps, public APIs, and genuinely free developer services—searchable by **plain-language intent** instead of popularity alone.

> **Live Domain:** `https://orbitfinds.theorbit.in`  
> **License:** [GNU AGPL-3.0](LICENSE) · **Trademarks:** [TRADEMARKS.md](TRADEMARKS.md) · **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md)

---

## Key Features

- **Hybrid Intent Search Engine** — Built **100% in pure TypeScript** (Node.js) specifically to be **Vercel-friendly** with zero Python, PyTorch, ONNX, or GPU runtime overhead. Combines typo/slang normalization, rule-based intent parsing (`alternative to X`, free, open source, self-hosted), field-weighted **BM25**, **Reciprocal Rank Fusion (RRF)**, and a lightweight custom TF-IDF micro-model (`orbit-discovery-slm-v1`, **~483 KB** JSON weights, **~0.15 ms** avg inference).
  - **Held-out benchmark (204 queries):** `hit@1 = 83.8%` · `hit@5 = 98.5%` · `MRR = 0.906`
- **Honest Verification & Licensing** — Distinguishes **OSI-approved open source**, **open core**, **source-available**, and **free services**. Missing or ambiguous licences and newly created repositories are transparently flagged (`CAUTION` / `UNDER_REVIEW`) rather than silently approved.
- **Automated Daily Discovery** — GitHub Actions (`.github/workflows/discovery-sync.yml`) runs daily ingestion (`job:discover`) and GitHub Trending sync (`job:trending`) at `03:00 UTC`.
- **Daily-Rotating Homepage Picks** — The `"Useful things, found."` showcase rotates 4 category-diverse projects daily using a deterministic UTC date seed.
- **Interactive Living Cityscape** — Custom SVG cityscape driven by real local time-of-day and live weather (Open-Meteo), with day/evening/night lighting shades, animated rain/snow, umbrella-carrying residents, and forward-driving street traffic.
- **User Dashboard & Architecture Studio** — Saved tools, collections, ideas, submissions, security/account settings, and a lazy-loaded **React Flow** diagram studio featuring freehand-to-box drawing, double-click inline rename, and **PNG / SVG / JSON** export.
- **Admin Console** — Server-side RBAC dashboard for reviewing submissions, managing projects, categories, sources, users, analytics, and audit logs.
- **SEO Ready** — Dynamic paginated `sitemap.xml`, `robots.txt`, `WebSite` + `SearchAction`, `Organization`, `SoftwareApplication`, and `BreadcrumbList` JSON-LD structured data.

---

## System Architecture

```mermaid
flowchart TB
  User["User / Browser"] --> FE["Frontend (Next.js 16 + React 19 + TS)\nVercel · orbitfinds.theorbit.in"]

  FE -->|"REST API + Bearer JWT"| BE["Backend API (Fastify 5 + TS + Zod)\nMongoDB Official Driver"]
  FE -->|"OIDC Auth Code + PKCE (S256)"| AUTH["External Identity Provider\n(OIDC / OAuth2 · Private)"]
  FE -->|"Live Weather"| METEO["Open-Meteo API"]

  BE -->|"JWKS RS256 Verify (jose)"| AUTH
  BE --> DB[("MongoDB Atlas\norbit_catalog")]
  BE --> SEARCH["Hybrid Search Engine\nBM25 + Intent + RRF + SLM"]
  BE --> GH["GitHub / GitLab APIs"]

  GHA["GitHub Actions\nDaily 03:00 UTC Cron"] -->|"job:discover + job:trending"| BE
```

### Hybrid Smart Search Pipeline

```mermaid
flowchart LR
  Q["User Query\n(e.g. 'alrtenet for google photos')"] --> NORM["1. Normalize\nlowercase · typos · slang"]
  NORM --> INTENT["2. Intent Parser\nalternative to · free · oss · self-hosted"]
  INTENT --> BM25["3a. Field-Weighted BM25\nname > aliases > tags > description"]
  INTENT --> SLM["3b. Custom TF-IDF SLM\nCategory & semantic match"]
  BM25 --> RRF["4. Reciprocal Rank Fusion\n+ quality/verified boost"]
  SLM --> RRF
  RRF --> RES["Ranked Results\n+ matched-reason chips"]
```

### Repository Structure

```text
Orbitfinds/
├── frontend/                   # Next.js 16 App Router, React 19, TypeScript, Tailwind CSS
│   ├── app/                    # Public, auth, /dashboard, /admin, sitemap.ts, robots.ts
│   ├── components/
│   │   ├── auth/               # CentralSsoPanel, PasswordField (eye toggle, strength meter)
│   │   ├── diagrams/           # LazyDiagramCanvas (React Flow + freehand draw + export)
│   │   ├── discovery/          # Directory, filters, ProjectCard, BentoShowcase
│   │   ├── layout/             # AppShell, MarketingNavbar, AuthProvider, ThemeProvider
│   │   ├── marketing/          # LandingPage, TechCityscapeDoodle, CityCharacters
│   │   └── ui/                 # Custom inline SVG iconography (no Lucide)
│   ├── hooks/                  # useLocalEnvironment (time phase + Open-Meteo weather)
│   └── lib/                    # API client (auto-refresh), OIDC/PKCE helper, config
├── backend/                    # Fastify 5 API, TypeScript, MongoDB, Zod, jose JWKS
│   ├── src/
│   │   ├── config/             # Environment validation
│   │   ├── database/           # MongoDB client, schemas, indexes, seeds
│   │   ├── integrations/       # GitHub, GitLab, external search, intent expansion
│   │   ├── intelligence/       # BM25 engine, SLM model, classification, verification
│   │   ├── jobs/               # Discovery, trending sync, import/promote, train, eval
│   │   ├── middleware/         # JWKS auth verification, ownership & admin RBAC
│   │   ├── modules/            # REST routes (search, projects, saved, diagrams, admin...)
│   │   └── utils/              # SSRF protection, pagination, errors, IP logging
│   └── tests/                  # Vitest integration & search benchmark tests
├── eval/                       # Held-out 204-query evaluation dataset (queries.jsonl)
├── docs/                       # Architecture, API, schema, security, deployment guides
└── .github/workflows/          # Daily discovery & GitHub Trending cron workflow
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS, `@xyflow/react`, Framer Motion |
| **Backend** | Node.js 22, Fastify 5, TypeScript, Zod, `jose` (RS256 JWKS) |
| **Database** | MongoDB Atlas (official Node.js driver) |
| **Search & ML** | **Pure TypeScript** micro-model (`orbit-discovery-slm-v1`, ~483 KB JSON weights, ~0.15 ms inference) — Vercel-friendly with zero Python/PyTorch/ONNX/GPU; field-weighted BM25, fuzzy edit-distance normalization, Reciprocal Rank Fusion |
| **Auth** | External OIDC / OAuth 2.0 Identity Provider (PKCE S256, `jose` JWKS) |
| **Automation** | GitHub Actions (`03:00 UTC` daily crawl + GitHub Trending sync) |

---

## Security Architecture

- **Sole Identity Provider:** No duplicate password storage or second auth system in Orbit Finds; all tokens are RS256-verified against the IdP's remote JWKS endpoint with `issuer`, `audience`, and `clockTolerance` checks.
- **Strict Authorization:** Every user-owned route (`saved`, `collections`, `diagrams`, `ideas`, `submissions`) enforces server-side ownership checks (`userId === auth.sub`); admin routes enforce server-side RBAC.
- **Zero Untrusted Execution:** Never executes discovered repository code and never renders arbitrary external HTML.
- **SSRF & Rate Limiting:** External URL fetches enforce SSRF validation; search, suggestions, click feedback, and auth endpoints enforce rate limits.
- **HTTP Hardening:** `poweredByHeader: false`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`.
- **Zero Secret/Token Logging:** OTPs, verification tokens, reset tokens, and SMTP credentials are never echoed in responses or logged by Orbit Finds.

---

## Local Development & Self-Hosting

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run job:seed
npm run dev
```

Required backend env variables (see `backend/.env.example`):
- `MONGODB_URI`, `MONGODB_DB_NAME`
- `ORBIT_AUTH_ISSUER`, `ORBIT_AUTH_JWKS_URI`, `ORBIT_AUTH_AUDIENCE`
- `CORS_ALLOWED_ORIGINS`
- `GITHUB_TOKEN` (optional read-only token for higher API rate limits)

### 2. Frontend
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Required frontend env variables (see `frontend/.env.example`):
- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_ORBIT_AUTH_ISSUER`
- `NEXT_PUBLIC_ORBIT_AUTH_CLIENT_ID`

### 3. Verification & Tests
```bash
cd backend && npm run typecheck && npm run build && npm test
cd frontend && npm run typecheck && npm run build
```

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Search Engine](docs/SEARCH_ENGINE.md)
- [Discovery Pipeline](docs/DISCOVERY_PIPELINE.md)
- [Intelligence Engine](docs/INTELLIGENCE_ENGINE.md)
- [Authentication Integration](docs/AUTH_INTEGRATION.md)
- [Security](docs/SECURITY.md)
- [Deployment](docs/DEPLOYMENT.md)
- [User Guide](docs/USER_GUIDE.md)
- [Contributing](CONTRIBUTING.md)

---

## License & Trademarks

- **Source code:** Licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [LICENSE](LICENSE). If you modify and run Orbit Finds as a network service, you must make your modified source code available under AGPL-3.0.
- **Trademarks:** The **Orbit Finds** / **Orbit Discovery** names, logos, and **theorbit.in** domain are **not** licensed under AGPL-3.0 — see [TRADEMARKS.md](TRADEMARKS.md).
- **Private infrastructure:** Hosted identity and internal infrastructure services are maintained separately and are not part of this repository. To self-host, configure your own MongoDB instance and OIDC-compatible identity provider using `.env.example` templates.
