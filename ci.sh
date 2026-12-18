#!/bin/bash
set -euo pipefail
if [[ -z "${IOS_SIMULATOR_ID:-}" ]]; then
  IOS_SIMULATOR_ID=$(xcrun simctl list devices available -j | python3 -c '
import sys, json
print(next(d["udid"] for k, devices in json.load(sys.stdin)["devices"].items()
           if "iOS-" in k for d in devices if d["name"].startswith("iPhone")))
')
fi
xcodebuild test -workspace ios/TrueShifts.xcworkspace -configuration Release -scheme TrueShifts \
  -destination "platform=iOS Simulator,id=$IOS_SIMULATOR_ID" \
  -parallel-testing-enabled NO -derivedDataPath build/DerivedData
