# Private scan drafts

## Local checks

With Node 22 or newer, run `npm ci`, `npx tsc --noEmit` and `npm test` from `card-app/api`. The draft tests run Hono with disposable Miniflare D1 and R2 bindings, bundled sample artwork and simulated post-Clerk identities. They cover interrupted uploads, retries, stale revisions, simultaneous writes, isolation between accounts and environments, retention and deletion. No production service is needed.

## Deployment prerequisites

1. Configure a **private** R2 bucket for the Worker binding `DRAFTS`. Production uses `foldkeep-private-scans` and development uses `foldkeep-private-scans-dev`. Keep public access disabled, including r2.dev and custom domains. Use a separate bucket from `IMAGES`, which has a public read route. Do not configure time-based deletion of saved scans.
2. Check the existing D1 migrations before applying `0003_drafts.sql`. The development and production configs point to the same remote database. Keep tests local or provision independent staging infrastructure.
3. Set the Worker secret `CLERK_SECRET_KEY` for the app's Clerk project. Set `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` and `EXPO_PUBLIC_API_URL` (HTTPS origin without /api) for the Expo build. The offline preview has no cloud connection.
4. Export the web app into `card-app/dist` for the current assets binding. Review pending migrations and [the scheduled reminder service](REMINDERS.md) before deploying the Worker, since both scheduled jobs run in production.

Production commands from `card-app/api` after confirming the target account and database, creating the bucket only if absent:

```sh
npx wrangler r2 bucket create foldkeep-private-scans
npx wrangler d1 migrations list card-db --env production --remote
npx wrangler d1 migrations apply card-db --env production --remote
npm run deploy:prod
```

Verify with two test accounts using nonpersonal scans. Save and reopen a draft after restarting the app. A second account must neither list the draft nor read its manifest or images. Check that unauthenticated requests return 401 and discarded drafts disappear.

## Storage and recovery

- All endpoints require a Clerk bearer token. Ownership comes from the authenticated user and Worker environment. Private R2 stores scan payloads and photos under random keys. D1 stores the account index, titles and summaries, revision numbers, timestamps, image IDs, checksums, storage pointers and cleanup queue.
- `GET /api/drafts` returns the account's summaries, including completed snapshots. `GET /api/drafts/:id` also returns the payload and image IDs. Clients use fresh opaque identifiers of 1–128 ASCII letters, digits, underscores or hyphens.
- PUT each photo first at `/api/drafts/:id/images/:image` as image/jpeg, up to 32 MiB. GET the same endpoint to restore it. Identical retries are safe. Changed bytes require a fresh image ID.
- `PUT /api/drafts/:id` takes JSON with version, summary, payload and unique imageIds. Send version zero for creation and the latest returned version for updates. Limit the whole request to 2 MiB, the serialized summary to 4,096 JavaScript string units and imageIds to 4,000 per snapshot. Each photo reference uses `{"uri":null,"$image":"imageId"}`. The server publishes the new revision atomically only if all images exist. On 409, reload and reconcile before retrying. Re-upload expired staging photos if needed.
- Saved and completed snapshots have no automatic expiry. `DELETE /api/drafts/:id?version=N` discards a snapshot or cancels an uncommitted upload with version zero. A minimal tombstone prevents delayed writes from restoring it. The production scheduled handler drains private object deletions in batches every minute. Uncommitted and replaced photos become eligible for removal after 24 hours. Previously committed snapshots remain usable after interrupted uploads.
