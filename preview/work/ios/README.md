# Fold & Keep iOS preview

This experimental Objective-C shell opens the offline card app in a nonpersistent WKWebView. It has no Pixel authentication bridge, cloud sync or account recovery. Scans are session-only. Use sample images and keep originals.

The shell targets arm64 and iOS 16.2 or newer. The scripts assemble unsigned app bundles. Device signing, provisioning, an Xcode project and an end-to-end iPhone test are still outstanding. No installer is included. The [Expo Go experiment](../iphone58/README.md) runs separate React Native code.

## Regenerate and check

Use macOS with Python 3, Xcode, the iOS SDKs and Command Line Tools. From this folder, run the following commands.

```sh
./prepare.sh
./unsigned.sh iPhoneOS
./unsigned.sh iPhoneSimulator
./Tests/run.sh
```

Preparation runs `preview/work/embed.py` from `preview`, including bundled fonts, card art and OpenCV. It copies `preview/outputs/Fold-and-Keep.html` to `Resources/index.html` and creates icons from the repository’s shared app icon. Rerun it after changes to the demo. The build script accepts an optional `DEVELOPER_DIR` for another Xcode location.

The smoke test loads the bundled HTML in **macOS WebKit**, chooses a synthetic photo, checks the retake arrow and loads OpenCV. It does not launch iOS or exercise a physical camera. The generated Resources and build directories are excluded from source control.
