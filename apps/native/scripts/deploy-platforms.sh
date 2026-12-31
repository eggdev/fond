#!/usr/bin/env bash
set -euo pipefail

# Unified cross-platform deploy and preflight helper for Fond:
#   - web:     Cloudflare Worker + Durable Object + static web assets
#   - ios:     Signed TestFlight IPA via dev-hub (apps/native/scripts/testflight-local.sh)
#   - android: Signed Peloton Bike+ APK via dev-hub (apps/native/scripts/android-local.sh)
#
# Usage:
#   bash apps/native/scripts/deploy-platforms.sh check
#   bash apps/native/scripts/deploy-platforms.sh web
#   bash apps/native/scripts/deploy-platforms.sh ios [build|upload|all]
#   bash apps/native/scripts/deploy-platforms.sh android [build|install|all] [adb-serial]
#   bash apps/native/scripts/deploy-platforms.sh all

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
NATIVE_HOST="${FOND_NATIVE_HOST:-dev-hub}"
REMOTE_REPO="${FOND_REMOTE_REPO:-~/dev/fond}"
PROD_URL="${FOND_PROD_URL:-https://fond.sh}"

is_macos() {
  [[ "$(uname -s)" == "Darwin" ]]
}

run_on_native_host() {
  local script_cmd="$1"
  if is_macos; then
    bash -lc "${script_cmd}"
  else
    ssh -o BatchMode=yes -o ConnectTimeout=10 "${NATIVE_HOST}" "${script_cmd}"
  fi
}

check_web() {
  echo "==> [Web / Worker] Checking ${PROD_URL}/health"
  local health
  health="$(curl -fsS --max-time 10 "${PROD_URL}/health")"
  echo "  Live: ${health}"
  local head_sha
  head_sha="$(git -C "${ROOT_DIR}" rev-parse HEAD)"
  echo "  Local HEAD: ${head_sha}"
}

check_ios() {
  echo "==> [iOS / TestFlight] Checking signing & toolchain on $(is_macos && echo local || echo "${NATIVE_HOST}")"
  run_on_native_host '
    export PATH="/opt/homebrew/bin:$HOME/.local/share/mise/shims:$HOME/.local/bin:$PATH"
    xcodebuild -version | head -n 1
    command -v fastlane >/dev/null && echo "  fastlane: $(command -v fastlane)"
    command -v uv >/dev/null && echo "  uv: $(command -v uv)"
    if [ -f "$HOME/.config/apple-signing/appstore-api-key.json" ]; then
      echo "  ASC API key: present"
    else
      echo "  ASC API key: MISSING" >&2
      exit 1
    fi
    if ls "$HOME/.config/apple-signing"/ios-distribution-*.p12 >/dev/null 2>&1; then
      echo "  iOS distribution p12: present"
    else
      echo "  iOS distribution p12: MISSING" >&2
      exit 1
    fi
  '
}

check_android() {
  echo "==> [Android / Peloton] Checking Android SDK & ADB on $(is_macos && echo local || echo "${NATIVE_HOST}")"
  if is_macos; then
    bash "${ROOT_DIR}/apps/native/scripts/android-local.sh" check
  else
    run_on_native_host "if [ -f ${REMOTE_REPO}/apps/native/scripts/android-local.sh ]; then bash ${REMOTE_REPO}/apps/native/scripts/android-local.sh check; else export PATH=\"/opt/homebrew/bin:\$HOME/.local/share/mise/shims:\$HOME/.local/bin:\$HOME/Library/Android/sdk/platform-tools:\$PATH\"; echo \"  ANDROID_HOME=\${ANDROID_HOME:-\$HOME/Library/Android/sdk}\"; java -version 2>&1 | head -n 1; adb devices; fi"
  fi
}

deploy_web() {
  echo "==> [Web / Worker] Building and deploying to Cloudflare Workers"
  cd "${ROOT_DIR}"
  local sha
  sha="$(git rev-parse HEAD)"
  (cd apps/web && bun run build:web)
  bunx --yes wrangler@4 deploy --config infra/cloudflare-do-sync/wrangler.jsonc --var "BUILD_COMMIT:${sha}"
  check_web
}

deploy_ios() {
  local action="${1:-all}"
  echo "==> [iOS / TestFlight] Running testflight-local.sh ${action}"
  if is_macos; then
    bash "${ROOT_DIR}/apps/native/scripts/testflight-local.sh" "${action}"
  else
    run_on_native_host "export PATH=\"/opt/homebrew/bin:\$HOME/.local/share/mise/shims:\$HOME/.local/bin:\$PATH\"; export MISE_TRUSTED_CONFIG_PATHS=\"/Volumes/Dev/fond:\$HOME/dev/fond\"; cd ${REMOTE_REPO} && git fetch origin && git checkout main && git pull --ff-only && bash apps/native/scripts/testflight-local.sh ${action}"
  fi
}

deploy_android() {
  local action="${1:-all}"
  local serial="${2:-}"
  echo "==> [Android / Peloton] Running android-local.sh ${action} ${serial}"
  if is_macos; then
    bash "${ROOT_DIR}/apps/native/scripts/android-local.sh" "${action}" "${serial}"
  else
    run_on_native_host "export PATH=\"/opt/homebrew/bin:\$HOME/.local/share/mise/shims:\$HOME/.local/bin:\$PATH\"; export MISE_TRUSTED_CONFIG_PATHS=\"/Volumes/Dev/fond:\$HOME/dev/fond\"; cd ${REMOTE_REPO} && git fetch origin && git checkout main && git pull --ff-only && bash apps/native/scripts/android-local.sh ${action} ${serial}"
  fi
}

target="${1:-}"
shift || true
case "${target}" in
  check)
    check_web
    check_ios
    check_android
    ;;
  web)
    deploy_web
    ;;
  ios)
    deploy_ios "${1:-all}"
    ;;
  android|peloton)
    deploy_android "${1:-all}" "${2:-}"
    ;;
  all)
    deploy_web
    deploy_ios all
    deploy_android all "${1:-}"
    ;;
  *)
    echo "Usage: $(basename "$0") <check|web|ios|android|peloton|all> [args...]" >&2
    exit 1
    ;;
esac
