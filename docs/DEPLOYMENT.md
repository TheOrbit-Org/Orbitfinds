# Orbit Discovery — Deployment Guide

## 1. MongoDB
Provision MongoDB 7+ (Atlas or self-hosted) and set `MONGODB_URI` and `MONGODB_DB_NAME`. Run `npm run job:seed` once from `backend/` to create indexes and baseline categories/projects.

## 2. Fastify Backend (`backend/`)
Deploy as a standalone Node.js 20/22 service:
```bash
npm ci
npm run build
npm start
```
Configure `ORBIT_AUTH_ISSUER`, `ORBIT_AUTH_JWKS_URI`, `CORS_ALLOWED_ORIGINS`, `ADMIN_USER_SUBS` / `ADMIN_EMAILS`, and optional `GITHUB_TOKEN`, `GITLAB_TOKEN`, `LLM_PROVIDER_URL`, `LLM_API_KEY`.

## 3. Next.js Frontend (`frontend/`)
Deploy on Vercel or Node.js (`npm run build && npm start`) with:
- `NEXT_PUBLIC_API_URL` pointing to your Fastify API
- `NEXT_PUBLIC_ORBIT_AUTH_ISSUER` pointing to Orbit Central Auth
- `NEXT_PUBLIC_ORBIT_AUTH_CLIENT_ID=orbit-web-spa`
- `NEXT_PUBLIC_APP_URL` set to the deployed frontend URL (and register `<APP_URL>/auth/callback`, `/login`, `/verify`, `/reset-password` on the Central Auth OIDC client).

## 4. Scheduled Discovery
Enable `.github/workflows/discovery-sync.yml` with repository secrets `MONGODB_URI`, `MONGODB_DB_NAME`, `GITHUB_TOKEN`, and `GITLAB_TOKEN`.
