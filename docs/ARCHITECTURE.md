# Orbit Discovery — System Architecture

## Overview
Orbit Finds separates presentation (`frontend/`), domain APIs and search (`backend/`), and an external OIDC/PKCE identity provider.

```
Browser (Next.js App Router :3000)
  ├── OIDC PKCE + Auth Transactions ──▶ Orbit Central Auth (:9000)
  └── REST API + Bearer JWT ──────────▶ Fastify Discovery API (:4001) ──▶ MongoDB
```

## Module Responsibilities
- **Public Discovery (`frontend/app/page.tsx`, `/discover`, `/project/[slug]`)**: Editorial dark UI, universal search bar, ⌘K quick-search overlay, category rail, 11-facet filter drawer, trending tabs, and project detail pages.
- **User Workspace (`/dashboard/*`)**: Saved projects, collections, personal architecture ideas, lazy-loaded React Flow diagrams, submission tracker, and Orbit account/session settings.
- **Moderation & Operations (`/admin/*`)**: Role-protected catalog management, verification evidence updates, submission moderation, category management, discovery source ingestion, ranking analytics, and audit logs.
- **Background Workers (`backend/src/jobs/scheduled-discovery.ts`)**: Independently runnable discovery pipeline executed via GitHub Actions or CLI.
