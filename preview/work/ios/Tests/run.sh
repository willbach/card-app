#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
/Library/Developer/CommandLineTools/usr/bin/clang -fobjc-arc -fblocks -isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX.sdk -framework Foundation -framework AppKit -framework WebKit -framework CoreGraphics Tests/Smoke.m -o build/smoke
build/smoke
