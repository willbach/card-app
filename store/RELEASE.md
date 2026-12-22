# iOS release

The production Expo project is `@william.galebach/card-app`. Apple team `QA5Q4KR5J5` owns the bundle `com.williamgalebach.foldandkeep`. Use the production build profile. Check the latest build number in App Store Connect before updating `ios.buildNumber` in `app.config.js`. Expo uses local version numbers.

## Reproduce the checks

Use Node 22.12 or later and npm. Install both sets of dependencies. The client tests run a local Worker for the scan round trip.

```sh
npm ci
npm ci --prefix api
npm test
npm test --prefix api
npx tsc --noEmit
(cd api && npx tsc --noEmit)
npx expo-doctor
```

## Web and API

The web app needs the production Clerk publishable key and the HTTPS API origin. The EAS production environment contains both public values. Never bundle the Worker secret. The exported site includes the support and privacy pages.

```sh
eas env:pull --environment production --path .env.production.local
npm run release:web
cd api
npx wrangler d1 migrations list card-db --env production --remote
npx wrangler deploy --env production --dry-run
```

Review pending migrations before deploying. The development and production profiles point at the same remote database. Use local storage for tests. The production scheduled handler processes reminders, private scan cleanup and account deletion requests once a minute. Keep both image buckets private. The Worker checks ownership before it serves an image.

## Native build

Use a Mac with Xcode, CocoaPods and Fastlane. The prebuild plugin sets the minimum iOS version for older CocoaPods resource targets. The native project is generated from Expo configuration.

```sh
eas build --local --platform ios --profile production --freeze-credentials --non-interactive --output "$HOME/Downloads/FoldKeep-$(date +%Y%m%d-%H%M%S).ipa"
```

Verify the distribution certificate, production push entitlement, Apple sign-in entitlement, team, bundle ID and version before delivery. Sign-in uses Clerk email codes or a password, Google with the `card-app://home` callback, and native Apple authentication on iOS. The web app offers email and Google. Test the production flow on an iPhone. The app registers a device token when the user grants notification permission and enables reminders.

## Release notes and prompts

For every update, write the changes in the App Store version’s What’s New field. The iOS app reads the public listing for app 6849553481. It caches the notes by version and displays them on Home after an upgrade. It waits 31 days after offering an update before asking again. The native rating request requires 50 personal memory opens and runs at most once per version and once in 30 days. Apple controls whether the prompt appears. Demo opens do not count.

To lay out the store pages, supply the original iPhone and iPad captures named DEVICE-memories-TAB.png for cards, home, albums and people. Run the following command from the repo root with an existing output folder.

```sh
swift store/StorePages.swift "$HOME/Downloads/FoldKeep/screenshots" "$OUTPUT"
```
