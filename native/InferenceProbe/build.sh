#!/bin/bash
set -euo pipefail
probe_dir="$(cd "$(dirname "$0")" && pwd)"
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
probe_sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
probe_signing=(CODE_SIGNING_ALLOWED=NO)
if [[ -n "${RAMU_SIGNING_TEAM:-}" ]]; then
    probe_signing=("DEVELOPMENT_TEAM=$RAMU_SIGNING_TEAM" -allowProvisioningUpdates -allowProvisioningDeviceRegistration)
fi
for probe_asset in Probe.gguf FixtureAdapter.gguf probe.json llama.xcframework; do
    test -e "$probe_dir/Artifacts/$probe_asset" || { echo "Missing Artifacts/$probe_asset" >&2; exit 1; }
done
# Direct target builds use the installed device SDK without requiring a
# simulator runtime or Xcode's scheme destination enumeration.
xcodebuild -project "$probe_dir/InferenceProbe.xcodeproj" -target InferenceProbe \
    -configuration Release -sdk "$probe_sdk" \
    "SYMROOT=$probe_dir/Artifacts/TargetBuild" "${probe_signing[@]}" build
