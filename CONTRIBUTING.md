# Contributing to Orbit Finds

Thank you for helping make open-source discovery cleaner, more accurate, and safer!

## Before Opening a Pull Request

1. **Fork & branch** from `main` with a descriptive branch name.
2. **Follow repo conventions** (`AGENTS.md`):
   - **Frontend (`frontend/`):** Next.js App Router, React, TypeScript, Tailwind CSS. Use custom inline SVG or CSS icons (do not add Lucide).
   - **Backend (`backend/`):** Fastify, TypeScript, MongoDB official driver, Zod validation, `jose` JWKS verification.
   - **Auth:** Orbit Central Auth is the sole identity provider. Do not add a second auth system or duplicate credentials.
   - **Security:** Never execute discovered repository code, never render arbitrary external HTML, enforce SSRF checks on all external URL fetches, verify JWT signatures via JWKS, and enforce ownership/admin RBAC server-side.
3. **Never commit secrets or local databases:**
   - Do not commit `.env`, `.env.local`, API keys, tokens, `backend/.mongo-data/`, or `frontend/backups/`.
4. **Verify your changes locally:**
   ```bash
   cd backend && npm run typecheck && npm run build && npm test
   cd frontend && npm run typecheck && npm run build
   ```

## License for Contributions

By submitting a pull request, you agree that your contribution will be licensed under the project's **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [LICENSE](LICENSE).

## Security Issues

If you discover a security vulnerability, please do **not** open a public issue with exploit details. Report it privately via the contact channel listed on **theorbit.in**.
