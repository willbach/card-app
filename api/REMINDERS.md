# Remote sending reminders

The Expo app syncs an authenticated sending plan to the existing Cloudflare Worker. A production Cron Trigger runs every minute and uses Expo Push Service for delivery. The standalone HTML and offline Android preview do not register devices, schedule alarms or receive push alerts.

## Verify locally

From the repository root, run the following with Node 22 or newer.

```sh
cd api
npm ci
npx tsc --noEmit
npm test
```

The test uses disposable Miniflare D1 storage, the Expo planner serializer, Hono handlers, a simulated post-Clerk identity and a mocked provider. It does not send notifications. One simulated network timeout produces an expected warning.

## Production prerequisites

1. Confirm the production D1 binding and existing migrations before applying `0002_reminders.sql`. The current development and production bindings point to the same remote database. Keep tests local or provision a separate staging database.
2. Set the Worker secret `CLERK_SECRET_KEY` for the same Clerk project as the app. If Expo push security is enabled, set `EXPO_ACCESS_TOKEN` as a Worker secret. Keep both out of mobile builds and source control.
3. Configure the Expo build with `EXPO_PUBLIC_API_URL` (HTTPS origin without `/api`) and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`. Verify the EAS project ID. For Android, set the build file variable `GOOGLE_SERVICES_JSON` to the Firebase client configuration matching the package. Configure FCM v1 and APNs credentials in EAS for the relevant platforms. Build a native app with the notifications plugin.
4. Export the web app to `card-app/dist` before bundling this Worker because its existing assets binding uses that directory. Review pending migrations and confirm deployment authorization before running production commands.

```sh
# From card-app/api, production only
npx wrangler d1 migrations list card-db --env production --remote
npx wrangler d1 migrations apply card-db --env production --remote
npm run deploy:prod
```

## Delivery and verification

- The protected `GET` and `PUT /api/reminders` endpoints use the authenticated user ID. First write uses version zero. Later writes must carry the last returned version. HTTP 409 means refresh before editing. `PUT` and `DELETE /api/reminders/token` register and unregister one Expo token. Reassignment removes old queued work.
- D1 stores names, list titles, dates, birthdays, reminder choices, sent status, snoozes, zone and delivery records. The API rejects unknown fields such as notes, addresses and photos. The push contains generic text, a membership ID, an occurrence stamp and the scheduled instant. The app checks all three before handling an action.
- A dismissed push stays due in the app. Marking sent removes pending work for the occurrence. A snooze creates a new due instant. Annual dates roll over in the saved time zone. The app must sync changes before they affect queued work. An already dispatched alert cannot be recalled.
- Test with a signed-in test account on a physical development or release build. Enable notifications, set a reminder a few minutes ahead and close the app. Check the notification, snooze it, then mark the replacement sent. Repeat with dismiss and verify the item remains due. Check that opting out cancels pending work.
- Inspect counts with `SELECT state, COUNT(*) FROM reminder_push GROUP BY state`. The Worker processes up to 100 pushes and 100 receipt checks per minute, with 20 account rollovers per run. It checks tickets after 15 minutes and removes unregistered devices. Explicit rate limits back off. Timeouts after submission are marked unknown to avoid duplicates. A successful provider receipt does not prove that the user saw the alert.
