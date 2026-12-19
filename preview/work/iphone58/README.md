# Expo Go SDK 58 experiment

This is a separate, session-only React Native preview for Expo Go SDK 58. The main project remains on SDK 54. The generator copies the shared `src/fold` code and `assets/fold` artwork, applies the React Native compatibility patch, and uses local substitutes for account tokens and push notifications. The app opens directly into Fold & Keep. There is no sign-in, cloud recovery, Pixel device bridge or remote notification service.

The generated source passed TypeScript checks and Metro produced an iOS bundle. Launching the bundle inside Expo Go, camera capture, gallery import and real-device interaction remain unverified. No device installer or running server is supplied.

## Recreate the preview

Use Python 3, `patch`, Node.js and npm. From this folder, run the following commands on a trusted local network.

```sh
preview="$(mktemp -d)/foldkeep"
python3 prepare.py "$preview"
cd "$preview"
npm ci --ignore-scripts
./node_modules/.bin/tsc --noEmit
EXPO_NO_DOTENV=1 ./node_modules/.bin/expo start --go --lan --no-dev --minify
```

Open the CLI’s QR code using a phone on the same network with compatible Expo Go. Stop the development server with Control-C when done. Keep credentials, private photos and account configuration out of the generated directory. Regenerate in a new directory when the shared source changes. If a patch fails, review the corresponding changes in the main project before updating the patch.
