#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
tools=/Library/Developer/CommandLineTools/usr/bin
if [[ ! -x "$tools/clang" ]]; then tools="$DEVELOPER_DIR/Toolchains/XcodeDefault.xctoolchain/usr/bin"; fi
platform="${1:-iPhoneOS}"
case "$platform" in
 iPhoneOS) suffix= ;;
 iPhoneSimulator) suffix=-simulator ;;
 *) exit 2 ;;
esac
sdk="$DEVELOPER_DIR/Platforms/$platform.platform/Developer/SDKs/$platform.sdk"
bundle="build/$platform/FoldKeep.app"
mkdir -p "$bundle"
cp Resources/index.html Resources/AppIcon60x60@2x.png Resources/AppIcon60x60@3x.png "$bundle/"
"$tools/clang" -fobjc-arc -fblocks -O2 -Wall -Werror -target "arm64-apple-ios16.2$suffix" \
 -isysroot "$sdk" -framework CoreGraphics -framework UIKit -framework Foundation -framework WebKit \
 -Wl,-no_adhoc_codesign -o "$bundle/FoldKeep" main.m
env -u DEVELOPER_DIR python3 - "$platform" "$bundle" <<'PY'
import plistlib,sys,pathlib
platform,folder=sys.argv[1:]
with open('Info.plist','rb') as f: info=plistlib.load(f)
info.update(CFBundleExecutable='FoldKeep',CFBundleIdentifier='app.foldandkeep.iphonepreview',
            MinimumOSVersion='16.2',UIDeviceFamily=[1],CFBundleSupportedPlatforms=[platform])
(pathlib.Path(folder)/'Info.plist').write_bytes(plistlib.dumps(info,fmt=plistlib.FMT_BINARY))
PY
plutil -lint "$bundle/Info.plist"
file "$bundle/FoldKeep"
cmp Resources/index.html "$bundle/index.html"
