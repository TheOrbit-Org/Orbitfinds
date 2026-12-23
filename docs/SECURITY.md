# Orbit Discovery — Security Architecture

- **Authentication & RBAC**: Fastify validates Bearer JWTs against Orbit Central Auth JWKS (`ORBIT_AUTH_JWKS_URI`) and checks `iss`. Admin routes enforce `role === "admin"` server-side on every request.
- **Ownership Isolation**: Collections, saved items, personal ideas, diagrams, and non-admin submission reads enforce `userId === request.authUser.sub`.
- **SSRF Protection (`backend/src/utils/ssrf.ts`)**: All external URLs submitted or ingested are validated against `http`/`https`, blocked hostnames (`localhost`, `metadata.google.internal`, `169.254.169.254`), private/reserved CIDR ranges (`10.0.0.0/8`, `127.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, IPv6 link-local/ULA), DNS resolution checks, and manual redirect verification.
- **Untrusted External Data**: Automated GitHub/GitLab ingestion stores raw records in `raw_discovery_records` pending review, never executes downloaded code, and never renders raw external HTML.
- **Webhook Security**: `/api/v1/discovery/webhook/trigger` enforces HMAC-SHA256 signature verification (`timingSafeEqual`) and a 300-second replay window.
- **HTTP Hardening**: `@fastify/helmet`, strict CORS origin allow-listing, `@fastify/rate-limit`, and Zod input validation across every route.
