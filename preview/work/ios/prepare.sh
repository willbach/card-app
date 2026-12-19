#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p Resources
(
  cd ../..
  mkdir -p outputs
  python3 work/embed.py
)
cp ../../outputs/Fold-and-Keep.html Resources/index.html
for scale in 2 3; do
  sips -z "$((60 * scale))" "$((60 * scale))" ../../../assets/fold/app-icon.png \
    --out "Resources/AppIcon60x60@${scale}x.png"
done
