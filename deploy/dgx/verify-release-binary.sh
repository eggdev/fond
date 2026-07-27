#!/usr/bin/env bash
set -euo pipefail

readonly EXPECTED_BUNDLE_ID='com.blockmengroup.fond'
readonly EXPECTED_TEAM_ID='KZ48KPF67V'

fail() {
  printf 'release-binary: %s\n' "$1" >&2
  exit 1
}

app_path=''
platform=''
while (( $# > 0 )); do
  case "$1" in
    --app)
      (( $# >= 2 )) || fail '--app requires a path'
      app_path="$2"
      shift 2
      ;;
    --platform)
      (( $# >= 2 )) || fail '--platform requires simulator or device'
      platform="$2"
      shift 2
      ;;
    *) fail "unknown argument: $1" ;;
  esac
done
[[ -n "$app_path" ]] || fail 'provide the Release app with --app'
[[ "$platform" == simulator || "$platform" == device ]] || \
  fail '--platform must be simulator or device'

for command in awk grep mktemp python3 rm shasum strings xcrun; do
  command -v "$command" >/dev/null 2>&1 || fail "missing required command: $command"
done
if [[ "$platform" == device ]]; then
  for command in codesign; do
    command -v "$command" >/dev/null 2>&1 || fail "missing required command: $command"
  done
fi

readonly app_binary="$app_path/Fond"
[[ -d "$app_path" && -x "$app_binary" ]] || fail 'Release app product is unavailable'
expected_macho_platform='IOSSIMULATOR'
[[ "$platform" == simulator ]] || expected_macho_platform='IOS'
build_metadata="$(xcrun vtool -show-build "$app_binary" 2>/dev/null)" || \
  fail "Mach-O platform does not match the expected $platform Release target"
architectures="$(xcrun lipo -archs "$app_binary" 2>/dev/null)" || \
  fail "Mach-O platform does not match the expected $platform Release target"
BUILD_METADATA="$build_metadata" \
ARCHITECTURES="$architectures" \
EXPECTED_MACHO_PLATFORM="$expected_macho_platform" \
RELEASE_PLATFORM="$platform" python3 - <<'PYTHON' || \
  fail "Mach-O platform does not match the expected $platform Release target"
import os
import re

metadata = os.environ['BUILD_METADATA']
architectures = os.environ['ARCHITECTURES'].split()
platforms = re.findall(r'^\s*platform\s+(\S+)\s*$', metadata, re.MULTILINE)
if not architectures or len(platforms) != len(architectures):
    raise SystemExit('missing Mach-O architecture or platform metadata')
if any(value != os.environ['EXPECTED_MACHO_PLATFORM'] for value in platforms):
    raise SystemExit('Mach-O platform does not match')
if os.environ['RELEASE_PLATFORM'] == 'simulator':
    if any(value not in {'arm64', 'x86_64'} for value in architectures):
        raise SystemExit('simulator architecture does not match')
elif any(value not in {'arm64', 'arm64e'} for value in architectures):
    raise SystemExit('device architecture does not match')
PYTHON
readonly temporary_directory="$(mktemp -d -t fond-release-binary.XXXXXX)"
trap 'rm -rf "$temporary_directory"' EXIT
readonly binary_strings_file="$temporary_directory/release-binary.strings"
readonly entitlements_plist="$temporary_directory/entitlements.plist"
readonly signature_details_file="$temporary_directory/signature-details.txt"
readonly designated_requirement_file="$temporary_directory/designated-requirement.txt"

if [[ "$platform" == device ]]; then
  [[ -f "$app_path/Info.plist" ]] || fail 'Release app Info.plist is unavailable'
  codesign --verify --deep --strict "$app_path" || fail 'Release app signature verification failed'
  codesign -d --verbose=4 "$app_path" >"$signature_details_file" 2>&1 || \
    fail 'could not read Release app signing identity'
  codesign -d -r- "$app_path" >"$designated_requirement_file" 2>&1 || \
    fail 'could not read Release app designated requirement'
  python3 - "$signature_details_file" "$designated_requirement_file" \
    "$EXPECTED_TEAM_ID" <<'PYTHON' || \
    fail 'Release app Apple signing identity is invalid'
from pathlib import Path
import sys

details = Path(sys.argv[1]).read_text(encoding='utf-8')
requirement = Path(sys.argv[2]).read_text(encoding='utf-8')
expected_team = sys.argv[3]
authorities = [
    line.removeprefix('Authority=')
    for line in details.splitlines()
    if line.startswith('Authority=')
]
if 'Signature=adhoc' in details:
    raise SystemExit('ad hoc signature is not allowed')
if not authorities or not any(
    authority.startswith(('Apple Development:', 'Apple Distribution:'))
    for authority in authorities
):
    raise SystemExit('Apple signing authority is missing')
if f'TeamIdentifier={expected_team}' not in details.splitlines():
    raise SystemExit('signing team identifier does not match')
if 'anchor apple generic' not in requirement:
    raise SystemExit('designated requirement is not anchored to Apple')
PYTHON
  codesign -d --entitlements :- "$app_path" >"$entitlements_plist" 2>/dev/null || \
    fail 'could not read Release app entitlements'
  python3 - "$app_path/Info.plist" "$entitlements_plist" \
    "$EXPECTED_BUNDLE_ID" "$EXPECTED_TEAM_ID" <<'PYTHON' || \
    fail 'Release app identity or App Attest entitlement is invalid'
import plistlib
from pathlib import Path
import sys

with Path(sys.argv[1]).open('rb') as file:
    info = plistlib.load(file)
with Path(sys.argv[2]).open('rb') as file:
    entitlements = plistlib.load(file)
expected_bundle = sys.argv[3]
expected_team = sys.argv[4]
expected_application = f'{expected_team}.{expected_bundle}'
if info.get('CFBundleIdentifier') != expected_bundle:
    raise SystemExit('Release bundle identifier does not match')
if entitlements.get('application-identifier') != expected_application:
    raise SystemExit('signed application identifier does not match')
if entitlements.get('com.apple.developer.team-identifier') != expected_team:
    raise SystemExit('signed team identifier does not match')
if entitlements.get('com.apple.developer.devicecheck.appattest-environment') != 'production':
    raise SystemExit('Release App Attest entitlement is not production')
PYTHON
fi

strings "$app_binary" >"$binary_strings_file" || fail 'could not inspect Release binary strings'
if grep -E \
  'UITestMealAnalyzer|UITestCaptureCamera|ui\.analysis\.offline\.failed|Chicken grain bowl' \
  "$binary_strings_file" >/dev/null; then
  fail 'fixture-backed analyzer or capture code is present in the Release binary'
fi
app_hash="$(shasum -a 256 "$app_binary" | awk '{ print $1 }')"
[[ "$app_hash" =~ ^[0-9a-f]{64}$ ]] || fail 'could not hash the Release app binary'
printf 'release_binary_sha256=%s\n' "$app_hash"
printf 'release_binary_verification=passed\n'
