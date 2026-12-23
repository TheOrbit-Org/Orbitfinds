# Orbit Discovery — REST API Documentation

Base URL: `http://localhost:4001`

## Health
- `GET /health` — Verifies Fastify & MongoDB connectivity.

## Search & Catalog
- `GET /api/v1/search` — Universal hybrid search. Query params: `q`, `type`, `category`, `technology`, `language`, `licence`, `pricing`, `hosting`, `platform`, `maintenance`, `source`, `verification`, `sort`, `page`, `limit`.
- `GET /api/v1/search/suggestions?q=...` — Returns matching projects, categories, technologies, suggested queries, and popular searches.
- `GET /api/v1/projects` — Alias of search/browse directory.
- `GET /api/v1/projects/:slug` — Full project details, verification evidence, related projects, and alternatives.
- `GET /api/v1/categories` — All managed categories with project counts and top technologies.
- `GET /api/v1/trending` — Returns `dailyHot`, `weeklyHighlights`, `monthlyPopular`, `risingProjects`, and `editorsPicks`.
- `POST /api/v1/events` — Records `view`, `save`, `outbound_click`, or `search_hit` with bot filtering and 30-minute fingerprint deduplication.

## Discovery Webhook
- `POST /api/v1/discovery/webhook/trigger` — HMAC-SHA256 (`X-Orbit-Signature`, `X-Orbit-Timestamp`) protected trigger for scheduled discovery ingestion.

## Authenticated Workspace (`Authorization: Bearer <Orbit JWT>`)
- `GET /api/v1/me` — Current user profile, role, consent state, and workspace counts.
- `PATCH /api/v1/me/settings` — Update display name and discovery preferences.
- `POST /api/v1/auth/consent` — Record Terms & Conditions / Privacy Policy acceptance timestamp and version.
- `GET /api/v1/saved`, `POST /api/v1/saved/:slug`, `DELETE /api/v1/saved/:slug`
- `GET/POST /api/v1/collections`, `GET/PATCH/DELETE /api/v1/collections/:id`, `POST /api/v1/collections/:id/projects`, `DELETE /api/v1/collections/:id/projects/:slug`
- `GET/POST /api/v1/ideas`, `PATCH/DELETE /api/v1/ideas/:id`
- `GET/POST /api/v1/diagrams`, `GET/PATCH/DELETE /api/v1/diagrams/:id`
- `POST /api/v1/submissions`, `GET /api/v1/submissions/mine`, `GET /api/v1/submissions/:id`

## Administration (`role === "admin"` enforced server-side)
- `GET /api/v1/admin/overview`
- `GET /api/v1/admin/projects`, `PATCH/DELETE /api/v1/admin/projects/:slug`
- `GET /api/v1/admin/submissions`, `POST /api/v1/admin/submissions/:id/review`
- `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:userId/role`
- `GET/POST /api/v1/admin/categories`, `DELETE /api/v1/admin/categories/:slug`
- `GET/POST /api/v1/admin/sources`, `POST /api/v1/admin/sources/:id/run`
- `POST /api/v1/admin/discovery-records/:id/approve`, `POST /api/v1/admin/discovery-records/:id/reject`
- `GET /api/v1/admin/analytics`, `GET /api/v1/admin/audit-logs`
