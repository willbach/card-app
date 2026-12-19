# Administrator checks and Pixel approval

## Production configuration

The main production Worker serves the web app, Clerk account checks and the Pixel approval page. Its private Clerk secret and administrator list belong in Cloudflare Worker secrets. The only Clerk key in the browser page is the production publishable key.

| Secret | Where it belongs | Value |
| --- | --- | --- |
| `CLERK_SECRET_KEY` | Main production Worker | Existing production Clerk instance secret |
| `ADMIN_EMAILS` | Main production Worker | Comma-separated approved addresses. Comparison ignores case and surrounding spaces. |
| `ADMIN_RECHECK_SECRET` | Main production and Pixel Workers | The same 32 random bytes encoded as 64 lowercase hexadecimal characters |

Use Cloudflare secret inputs or Wrangler’s interactive prompt. Keep the actual addresses and secret values out of the repo, command arguments, screenshots and logs. A missing list grants nobody access. Rotating the shared key temporarily interrupts verification until both Workers use the same value.

The Pixel Worker binds `ADMIN_API` to `card-api-production` in `wrangler.pixel.toml`. Its separate database requires `preview/accounts.sql`. Keep the main Worker’s production name and the two public hostnames consistent with the approval page, Clerk configuration and Pixel origin check.

## How verification works

- `GET /api/me/admin` requires a Clerk bearer token. The Worker uses the verified subject and session ID to load the current Clerk user and session. The session must be active, unexpired, non-impersonated and owned by the same user. The user must have a verified primary address on the private list and cannot be locked or banned. A positive response includes the user ID and session ID. Any error denies access.
- `GET /api/me/link` opens the sign-in and approval page. The five-minute challenge travels in the URL fragment. The page removes it before loading Clerk, retaining it in that browser tab for sign-in redirects. Compare the displayed code with the Pixel before approving. The page submits the challenge and a fresh Clerk session token only after explicit approval.
- The Pixel Worker verifies the token through the main Worker. To recheck a link, it calls `POST /api/me/recheck` with the dedicated service secret and the bound user and session IDs. Only the boolean decision is returned. The Pixel Worker never receives the Clerk backend secret or email list.

## Release checklist

1. Merge the API changes, including `src/routes/admin.ts`, `src/lib/adminApproval.ts`, the middleware and environment types, into the current release source. The main entrypoint mounts these routes before the general JWT middleware so the service credential stays isolated. A deployment from older source will remove the routes.
2. Run `npm test` and `npx tsc --noEmit` in `api`. Run the app’s production web build with its normal public configuration before a combined release. The main Wrangler config serves `../dist`. Avoid publishing missing or stale assets.
3. Coordinate with other release owners. Check the current deployment and newest uploaded version immediately before switching traffic. Keep existing secret bindings, service bindings, static assets and scheduled tasks. Ordinary Wrangler code deployments retain Worker secrets unless explicitly overridden. Verify secret **names** in each environment afterward.
4. Verify the home page and its script asset, API health and protected endpoints. Anonymous admin checks and rechecks without the service secret should return HTTP 401. The browser link without a fresh challenge should show an expired request. A valid challenge should show the Clerk form or approval screen. Test cancellation, verified access and revocation using approved test accounts.
5. For a rollback, first confirm no newer release has taken traffic. Reassign traffic to the last known good version. A version predating these endpoints will leave administrator access disabled.
