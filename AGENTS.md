# Orbit Discovery — Agent & Architecture Guidelines

- **Frontend**: `frontend/` (Next.js App Router, React, TypeScript, Tailwind CSS). No Lucide icons; use custom inline SVG or CSS iconography.
- **Backend**: `backend/` (Fastify, TypeScript, MongoDB official driver, Zod validation, `jose` JWKS verification).
- **Authentication**: Orbit Central Auth (`C:\Orbitcloudauthback`) is the sole identity provider. Never create a second auth system or duplicate user credentials.
- **Security**: Never execute discovered repository code, never render arbitrary external HTML, enforce SSRF checks on all external URL fetches, verify JWT signatures via JWKS, and enforce ownership and admin RBAC server-side.
