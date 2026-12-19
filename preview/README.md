# Fold & Keep previews

The Pixel preview uses the HTML app in [work/demo](work/demo), packaged by [work/embed.py](work/embed.py). This snapshot includes the Android shell, download page templates, offline OpenCV runtime, bundled example art and selected browser tests for v0.45. For the other previews see the [iOS shell](work/ios/README.md) and [Expo Go adapter](work/iphone58/README.md). Run those two from their checked-in locations.

## Open the web preview

From the repository root, with Python 3, Node 22 and Google Chrome installed, run

```sh
cd preview
mkdir -p outputs
npm ci --prefix work/qa
python3 work/embed.py
node work/qa/offlineCV.cjs outputs/Fold-and-Keep.html
python3 -m http.server 8734 --bind 127.0.0.1 --directory work/demo
```

Open [the local app](http://127.0.0.1:8734/), or open the generated HTML file directly. Outside the enrolled Android shell, scans stay in the current session. Closing or refreshing the page can discard them. The OpenCV check uses the generated file with networking disabled. The pinned runtime, integrity details and licenses are in [work/demo/vendor](work/demo/vendor).

For browser regression checks, keep the local server running. In a separate shell from the repository root run

```sh
cd preview/work/qa
node setup43.cjs
node settings43.cjs
node recipient42.cjs
node ratio40.cjs
node bow39.cjs
node outline39.cjs
node back41.cjs
```

The tests use bundled art and synthetic images. Some checks write local screenshots to ignored paths.

## Restore the Android workspace

The release script and cloud integration tests expect a workspace containing sibling directories named `work`, `outputs` and `card-app`. From the repository root, make a clean temporary workspace outside the repository. This keeps local signing files and build tools out of the checkout.

```sh
repo="$PWD"
npm ci --prefix "$repo/api"
workspace="$(mktemp -d)"
ln -s "$repo" "$workspace/card-app"
mkdir -p "$workspace/work" "$workspace/outputs"
cp -R preview/work/demo preview/work/android preview/work/embed.py "$workspace/work/"
mkdir "$workspace/work/qa"
cp preview/work/qa/*.cjs preview/work/qa/package*.json "$workspace/work/qa/"
cd "$workspace"
npm ci --prefix work/qa
python3 work/embed.py
```

The symlink resolves `card-app/api/tests/pixel-local.mjs` and `card-app/api/node_modules/.bin/wrangler`. With the local server still running, run `node work/qa/admin45.cjs`, `node work/qa/setupCloud43.cjs`, `node work/qa/recipientCloud42.cjs` and `node work/qa/benchmark39.cjs` from this workspace. They generate temporary test identities and run Miniflare locally with disposable storage. The benchmark checks a synthetic spread, deferred upload, retry, deletion and isolation from demo cards.

The Android scripts target macOS and expect the following inputs under the **temporary workspace** in `work/android`.

- Android SDK Build Tools 36.0.0 in `android-16/`, including `aapt2`, `apksigner`, `d8` and `zipalign`
- Android platform 36 in `android-36/`, including `android.jar`
- One macOS JDK 17 bundle matching `jdk-*/Contents/Home`
- For an authorized update, the existing private signing files `preview.p12` and `pass.txt` supplied separately by the release owner

See [RELEASE.md](work/android/RELEASE.md) for validation and release procedures. Run the release script from the restored workspace. It checks the public signing certificate fingerprint. Running the lower-level build script alone without the key generates a different signing identity. Such a build cannot update the existing preview. The release script modifies the temporary manifest on publication, so carry the updated manifest back to the source snapshot afterward. Keep signed archives and private credentials outside version control.
