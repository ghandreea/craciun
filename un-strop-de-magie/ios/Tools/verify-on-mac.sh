#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if ! command -v xcodebuild >/dev/null 2>&1; then
  echo "Install Xcode on a Mac and select it in Xcode > Settings > Locations."
  exit 1
fi
xcrun swift test
magie_derived_dir=$(mktemp -d "${TMPDIR:-/tmp}/magie-ios-check.XXXXXX")
echo "Simulator build output: $magie_derived_dir"
xcodebuild \
  -project UnStropDeMagie.xcodeproj \
  -scheme UnStropDeMagie \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$magie_derived_dir" \
  CODE_SIGNING_ALLOWED=NO \
  build
