# Authentication Integration

Orbit Finds uses an external **OIDC 1.0 / OAuth 2.0 (Authorization Code + PKCE S256)** identity provider as the sole authentication source.

- **Frontend:** Redirects through standard OIDC/PKCE flows (`frontend/lib/orbit-auth.ts`).
- **Backend:** Verifies bearer JWT signatures server-side via the provider's remote JWKS endpoint using `jose` (`backend/src/middleware/auth.ts`), validating `issuer`, `audience`, and expiration.
- **No duplicate auth:** Orbit Finds does not store user passwords or operate a separate identity system.

## Self-Hosting Configuration

Configure any OIDC-compatible identity provider using the template environment variables:

- **Backend:** `ORBIT_AUTH_ISSUER`, `ORBIT_AUTH_JWKS_URI`, `ORBIT_AUTH_AUDIENCE`
- **Frontend:** `NEXT_PUBLIC_ORBIT_AUTH_ISSUER`, `NEXT_PUBLIC_ORBIT_AUTH_CLIENT_ID`

*(The hosted Orbit identity service and transactional mail infrastructure are maintained privately outside this repository.)*
