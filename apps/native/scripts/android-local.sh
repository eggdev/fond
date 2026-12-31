#!/usr/bin/env bash
set -euo pipefail

export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROOT_DIR="$(cd "${APP_DIR}/../.." && pwd)"
OUT_DIR="${APP_DIR}/tmp"
APK_PATH="${APK_PATH:-${OUT_DIR}/fond-peloton.apk}"
DEFAULT_PELOTON_SERIAL="${PELOTON_ADB_SERIAL:-100.78.134.98:5555}"
API_ORIGIN="${EXPO_PUBLIC_API_ORIGIN:-https://fond.eggdev.workers.dev}"

# Ensure Homebrew, mise, and Android SDK tools are on PATH for non-interactive shells.
export PATH="/opt/homebrew/bin:${HOME}/.local/share/mise/shims:${HOME}/.local/bin:${PATH}"
if [[ -z "${ANDROID_HOME:-}" || ! -d "${ANDROID_HOME}/platforms" ]]; then
  if [[ -d "${HOME}/Library/Android/sdk/platforms" ]]; then
    export ANDROID_HOME="${HOME}/Library/Android/sdk"
  elif [[ -d "${HOME}/Android/Sdk/platforms" ]]; then
    export ANDROID_HOME="${HOME}/Android/Sdk"
  fi
fi
if [[ -n "${ANDROID_HOME:-}" ]]; then
  export ANDROID_SDK_ROOT="${ANDROID_HOME}"
  export PATH="${ANDROID_HOME}/platform-tools:${ANDROID_HOME}/cmdline-tools/latest/bin:${PATH}"
fi
if [[ -z "${JAVA_HOME:-}" ]] && [[ -x "/usr/libexec/java_home" ]]; then
  JAVA_HOME="$(/usr/libexec/java_home -v 21 2>/dev/null || /usr/libexec/java_home 2>/dev/null || true)"
  export JAVA_HOME
fi

read_app_meta() {
  bun -e '
    import fs from "node:fs";
    const json = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    const version = json.expo?.version ?? "0.0.0";
    const code = json.expo?.android?.versionCode ?? 1;
    const pkg = json.expo?.android?.package ?? "dev.eggdev.fond";
    console.log(`${version} ${code} ${pkg}`);
  ' "${APP_DIR}/app.json"
}

resolve_adb_serial() {
  local explicit="${1:-}"
  if [[ -n "${explicit}" ]]; then
    echo "${explicit}"
    return 0
  fi
  if ! command -v adb >/dev/null 2>&1; then
    echo "Error: adb not found. Set ANDROID_HOME or install Android platform-tools." >&2
    return 1
  fi
  if adb devices | awk '$2=="device"{print $1}' | grep -Fxq "${DEFAULT_PELOTON_SERIAL}"; then
    echo "${DEFAULT_PELOTON_SERIAL}"
    return 0
  fi
  local first
  first="$(adb devices | awk '$2=="device"{print $1; exit}')"
  if [[ -n "${first}" ]]; then
    echo "${first}"
    return 0
  fi
  echo "Error: no connected Android/Peloton ADB device found (checked ${DEFAULT_PELOTON_SERIAL})." >&2
  return 1
}

do_check() {
  echo "==> Android / Peloton preflight"
  echo "  APP_DIR=${APP_DIR}"
  echo "  ANDROID_HOME=${ANDROID_HOME:-<missing>}"
  echo "  JAVA_HOME=${JAVA_HOME:-<missing>}"
  command -v bun >/dev/null || { echo "Missing bun" >&2; exit 1; }
  command -v java >/dev/null || { echo "Missing java" >&2; exit 1; }
  [[ -n "${ANDROID_HOME:-}" && -d "${ANDROID_HOME}/platforms" ]] || {
    echo "Missing Android SDK platforms under ANDROID_HOME" >&2
    exit 1
  }
  command -v adb >/dev/null || { echo "Missing adb" >&2; exit 1; }
  read -r version code pkg <<<"$(read_app_meta)"
  echo "  App: ${pkg} v${version} (versionCode=${code})"
  local serial=""
  if serial="$(resolve_adb_serial "${1:-}" 2>/dev/null)"; then
    local model installed
    model="$(adb -s "${serial}" shell getprop ro.product.model 2>/dev/null | tr -d '\r' || true)"
    installed="$(adb -s "${serial}" shell dumpsys package "${pkg}" 2>/dev/null | grep -E 'versionCode=' | head -n 1 | xargs || true)"
    echo "  Device: ${serial} (${model:-unknown}) ${installed:-not-installed}"
  else
    echo "  Device: none connected (build still works; install requires ADB connection)"
  fi
}

do_build() {
  if [[ -z "${ANDROID_HOME:-}" || ! -d "${ANDROID_HOME}" ]]; then
    echo "Error: ANDROID_HOME is not set or does not exist." >&2
    exit 1
  fi
  read -r version code pkg <<<"$(read_app_meta)"
  mkdir -p "${OUT_DIR}" "${OUT_DIR}/releases/${version}-${code}"
  cd "${ROOT_DIR}"
  bun install --frozen-lockfile
  cd "${APP_DIR}"
  export NODE_ENV=production
  export EAS_BUILD_PROFILE="production"
  export EXPO_PUBLIC_API_ORIGIN="${API_ORIGIN}"
  export FOND_API_ORIGIN="${API_ORIGIN}"
  export EXPO_PUBLIC_BUILD_COMMIT="${EXPO_PUBLIC_BUILD_COMMIT:-$(git -C "${ROOT_DIR}" rev-parse HEAD)}"
  echo "==> Prebuilding Android native project (${pkg} v${version} code ${code}, api=${API_ORIGIN})"
  bun x expo prebuild --platform android --clean --non-interactive
  echo "==> Compiling release APK with Gradle"
  cd "${APP_DIR}/android"
  ./gradlew --no-daemon assembleRelease
  local built_apk="${APP_DIR}/android/app/build/outputs/apk/release/app-release.apk"
  if [[ ! -f "${built_apk}" ]]; then
    echo "Error: expected APK at ${built_apk} was not produced." >&2
    exit 1
  fi
  cp -f "${built_apk}" "${APK_PATH}"
  cp -f "${built_apk}" "${OUT_DIR}/releases/${version}-${code}/fond-peloton.apk"
  local apksigner_bin
  apksigner_bin="$(ls -1 "${ANDROID_HOME}"/build-tools/*/apksigner 2>/dev/null | tail -n 1 || true)"
  if [[ -n "${apksigner_bin}" ]]; then
    "${apksigner_bin}" verify --print-certs "${APK_PATH}" | head -n 4
  fi
  echo "==> Built APK: ${APK_PATH} ($(du -h "${APK_PATH}" | awk '{print $1}'))"
}

do_install() {
  if [[ ! -f "${APK_PATH}" ]]; then
    echo "Error: APK not found at ${APK_PATH}. Run '$0 build' first." >&2
    exit 1
  fi
  read -r _version expected_code pkg <<<"$(read_app_meta)"
  local serial
  serial="$(resolve_adb_serial "${1:-}")"
  echo "==> Installing ${APK_PATH} onto ${serial}"
  adb -s "${serial}" install -r "${APK_PATH}"
  local installed
  installed="$(adb -s "${serial}" shell dumpsys package "${pkg}" | grep -E 'versionCode=' | head -n 1 | xargs || true)"
  echo "==> Verified on ${serial}: ${installed}"
  if [[ "${installed}" != *"versionCode=${expected_code}"* ]]; then
    echo "Warning: expected versionCode=${expected_code}, got: ${installed}" >&2
  fi
}

cmd="${1:-}"
shift || true
case "${cmd}" in
  check) do_check "${1:-}" ;;
  build) do_build ;;
  install) do_install "${1:-}" ;;
  all) do_build && do_install "${1:-}" ;;
  *)
    echo "Usage: $(basename "$0") <check|build|install|all> [adb-serial]" >&2
    exit 1
    ;;
esac
