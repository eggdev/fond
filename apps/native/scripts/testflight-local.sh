#!/usr/bin/env bash
set -euo pipefail

export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"
export FASTLANE_SKIP_UPDATE_CHECK=1

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_IDENTIFIER="${APP_IDENTIFIER:-dev.eggdev.fond}"
PROFILE="${EAS_PROFILE:-production}"
OUT_DIR="${APP_DIR}/tmp"
IPA_PATH="${IPA_PATH:-${OUT_DIR}/fond-${PROFILE}.ipa}"
if [[ -n "${ASC_API_KEY_PATH:-}" ]]; then
  API_KEY_PATH="${ASC_API_KEY_PATH}"
elif [[ -f "${HOME}/.config/apple-signing/appstore-api-key.json" ]]; then
  API_KEY_PATH="${HOME}/.config/apple-signing/appstore-api-key.json"
elif [[ -f "${HOME}/.config/fond/appstore-api-key.json" ]]; then
  API_KEY_PATH="${HOME}/.config/fond/appstore-api-key.json"
elif [[ -f "${HOME}/.config/neighborhood/appstore-api-key.json" ]]; then
  API_KEY_PATH="${HOME}/.config/neighborhood/appstore-api-key.json"
else
  API_KEY_PATH="${HOME}/.appstoreconnect/api_key.json"
fi

usage() {
  cat <<EOF
Usage: $(basename "$0") <build|upload|all>

Commands:
  build   Build a local signed iOS archive (.ipa) via EAS CLI (--local)
  upload  Upload the built .ipa to TestFlight via Fastlane Pilot
  all     Run build followed by upload

Environment overrides:
  APP_IDENTIFIER          (default: dev.eggdev.fond)
  EAS_PROFILE             (default: production)
  EXPO_PUBLIC_API_ORIGIN  (default: https://dev-hub.taild8ff28.ts.net:8450)
  IPA_PATH                (default: apps/native/tmp/fond-production.ipa)
  ASC_API_KEY_PATH        (default: ~/.appstoreconnect/api_key.json)
EOF
}

TMP_BIN=""

cleanup_creds() {
  rm -f "${APP_DIR}/credentials.json"
  if [[ -n "${TMP_BIN}" && -d "${TMP_BIN}" ]]; then
    rm -rf "${TMP_BIN}"
  fi
}

do_build() {
  mkdir -p "$(dirname "${IPA_PATH}")"
  cd "${APP_DIR}"
  trap cleanup_creds EXIT
  # Ensure Xcode's exportArchive resolves Apple's /usr/bin/rsync (not Homebrew rsync 3.x, which rejects -E).
  TMP_BIN="$(mktemp -d)"
  ln -s /usr/bin/rsync "${TMP_BIN}/rsync"
  export PATH="${TMP_BIN}:${PATH}"
  if [[ -n "${EXPO_PUBLIC_API_ORIGIN:-}" ]]; then
    export FOND_API_ORIGIN="${EXPO_PUBLIC_API_ORIGIN}"
  fi
  export EXPO_PUBLIC_API_ORIGIN="${EXPO_PUBLIC_API_ORIGIN:-https://dev-hub.taild8ff28.ts.net:8450}"
  echo "==> Preparing Apple-ID-free local signing credentials (${APP_IDENTIFIER})"
  uv run --with pyjwt --with cryptography python3 "${APP_DIR}/scripts/ensure-ios-signing.py" \
    --app-dir "${APP_DIR}" \
    --bundle-id "${APP_IDENTIFIER}"
  echo "==> Building ${APP_IDENTIFIER} (${PROFILE}, api=${EXPO_PUBLIC_API_ORIGIN}) -> ${IPA_PATH}"
  bun x eas-cli build \
    --platform ios \
    --profile "${PROFILE}" \
    --local \
    --non-interactive \
    --output "${IPA_PATH}"
  cleanup_creds
  trap - EXIT
  echo "==> Built: ${IPA_PATH}"
}

do_upload() {
  if [[ ! -f "${IPA_PATH}" ]]; then
    echo "Error: IPA not found at ${IPA_PATH}. Run '$0 build' first." >&2
    exit 1
  fi
  if [[ ! -f "${API_KEY_PATH}" ]]; then
    echo "Error: App Store Connect API key JSON not found at ${API_KEY_PATH}." >&2
    echo "Set ASC_API_KEY_PATH=/path/to/api_key.json and retry." >&2
    exit 1
  fi
  echo "==> Uploading ${IPA_PATH} to TestFlight (${APP_IDENTIFIER})"
  fastlane pilot upload \
    --ipa "${IPA_PATH}" \
    --app_identifier "${APP_IDENTIFIER}" \
    --api_key_path "${API_KEY_PATH}" \
    --skip_waiting_for_build_processing true \
    --skip_submission true
  echo "==> Upload submitted to TestFlight."
}

cmd="${1:-}"
case "${cmd}" in
  build)
    do_build
    ;;
  upload)
    do_upload
    ;;
  all)
    do_build
    do_upload
    ;;
  *)
    usage
    exit 1
    ;;
esac
