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
else
  API_KEY_PATH="${HOME}/.appstoreconnect/api_key.json"
fi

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
  TMP_BIN="$(mktemp -d)"
  ln -s /usr/bin/rsync "${TMP_BIN}/rsync"
  export PATH="${TMP_BIN}:${PATH}"
  export NODE_ENV=production
  export EAS_BUILD_PROFILE="${PROFILE}"
  export EXPO_PUBLIC_API_ORIGIN="${EXPO_PUBLIC_API_ORIGIN:-https://fond.eggdev.workers.dev}"
  export FOND_API_ORIGIN="${EXPO_PUBLIC_API_ORIGIN}"
  echo "==> Preparing Apple-ID-free local signing credentials (${APP_IDENTIFIER})"
  uv run --with pyjwt --with cryptography --with requests python3 "${APP_DIR}/scripts/ensure-ios-signing.py" \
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
    exit 1
  fi
  echo "==> Uploading ${IPA_PATH} to TestFlight (${APP_IDENTIFIER})"
  fastlane pilot upload \
    --ipa "${IPA_PATH}" \
    --app_identifier "${APP_IDENTIFIER}" \
    --api_key_path "${API_KEY_PATH}" \
    --skip_waiting_for_build_processing false \
    --skip_submission true
  echo "==> Upload processed on TestFlight."
}

cmd="${1:-}"
case "${cmd}" in
  build) do_build ;;
  upload) do_upload ;;
  all) do_build && do_upload ;;
  *) echo "Usage: $(basename "$0") <build|upload|all>" >&2; exit 1 ;;
esac
