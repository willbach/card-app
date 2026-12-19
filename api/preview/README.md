# Single-device Android scan preview

The isolated preview uses only the Worker in `src/pixel.ts` with `wrangler.pixel.toml`, the D1 database `foldkeep-pixel-drafts` and a private R2 bucket of the same name. The Worker has no public photo routes, web frontend or reminder endpoints. The production API, its database and its buckets are independent. Never use the default Wrangler configuration for a preview operation.

The Android app's private key stays in Android Keystore. Each request carries the public key (base64 DER SPKI), signature (base64 DER ECDSA P-256 with SHA-256), Unix seconds and a fresh random 16-byte nonce (lowercase hex), in the respective `X-Device-Public-Key`, `X-Device-Signature`, `X-Device-Timestamp` and `X-Device-Nonce` headers. The signed message joins uppercase method, path including query string, timestamp, lowercase SHA-256 hex of the exact HTTP body, and nonce with one LF between fields. The Worker permits up to five minutes of clock skew and rejects replayed nonces. Send exact Content-Length on PUT.

The Worker fails closed without an enrolled public-key fingerprint. To enroll the intended phone, check the installed app's SHA-256 SPKI fingerprint on that device, then use the command below from `card-app/api`. Enter just the 64 lowercase hex characters at the prompt. No private key is exported.

```sh
npx wrangler secret put DEVICE_FINGERPRINT --config wrangler.pixel.toml
```

Only one fingerprint is accepted at a time. Replacing it revokes the previous installation and starts an independent collection. A reinstall or clearing app data can invalidate the phone's key. Existing snapshots remain stored but the new installation cannot read them. This preview offers no account recovery. Do not rely on it as the sole copy of personal cards. To disable access without deleting data use `npx wrangler secret delete DEVICE_FINGERPRINT --config wrangler.pixel.toml`.

## Verification

Run `npm test` from `card-app/api`. The Pixel test starts a disposable local Worker and generates temporary test keys. To test a separate local client only, run `node tests/pixel-local.mjs <test-public-key-fingerprint>` on loopback. Never register test keys on the live Worker.

Live access checks should return 401 and private, no-store without a valid device signature. Check `wrangler r2 bucket dev-url get foldkeep-pixel-drafts --config wrangler.pixel.toml` and `wrangler r2 bucket domain list foldkeep-pixel-drafts --config wrangler.pixel.toml` for disabled public access and no custom domains. Use a disposable sample scan on the enrolled device to check save, reopen, and discard.

[Draft lifecycle and payload limits](../DRAFTS.md) also apply to this preview, except device authentication replaces Clerk. Scheduled cleanup runs every 15 minutes. On a new isolated database only, initialize `migrations/0003_drafts.sql` and `preview/nonces.sql` with `wrangler d1 execute` targeting that database and the explicit Pixel configuration. Review binding names and IDs before using `wrangler deploy --config wrangler.pixel.toml`.

## Optional two-page scanner testing

Before deploying this version, run `wrangler d1 execute foldkeep-pixel-drafts --remote --config wrangler.pixel.toml --file preview/benchmarks.sql`. New installations have no testing rights. Only for a device explicitly approved for testing, insert its current 64-character fingerprint into `spread_access(owner)` using INSERT OR IGNORE. A subsequent migration preserves the user's off setting.

The signed Pixel endpoint `/api/benchmarks` exposes settings and counts. Only a confirmed **Use both pages** selection sends a separate test copy to `/api/benchmarks/images/:id`. There is no image download route. An authorized private evaluation harness should query `spread_examples` for the approved owner with `expires > current Unix milliseconds` and use private R2 access for each corresponding `object_key`. Do not export photos into fixtures, builds, logs or source control. Limit outputs to aggregated results.

Each JPEG has EXIF orientation baked into its pixels and metadata removed. Geometry schema 1 records the unrotated JPEG dimensions. Apply `turn` clockwise quarter-turns, then compare the detector's normalized coordinates against `pages`. Each page is TL, TR, BR, BL with origin top left. The first page is left for folded cards or upper for top folds. Its right or lower edge is the shared crease. The optional `auto` field has the pre-edit pages and detector name. Empty predictions represent manual-only cases.

Settings can disable collection or independently purge copies. Only the newest 50 per device are kept for up to 30 days. The scheduled job removes expired records and drains a separate R2 cleanup queue every 15 minutes. Unclaimed upload keys become eligible for removal after one hour. All cleanup is restricted to the benchmark prefix. The ordinary card and draft retention policies are unchanged.
