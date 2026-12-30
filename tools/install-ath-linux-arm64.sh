#!/usr/bin/env bash
# Athletic Standard 3.2 ships Linux x64 only. Run its bundled CLI under
# Ubuntu's static QEMU with an isolated x64 loader, without root or binfmt.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -sm)" == "Linux aarch64" ]] || exit 0
dir=.state/ath-linux-arm64
mkdir -p "$dir"
unpack() {
  local package="$1" digest="$2" file="$dir/${1##*/}"
  if ! echo "$digest  $file" | sha256sum --check --status 2>/dev/null; then
    curl --fail --silent --show-error --retry 3 --output "$file" "https://ports.ubuntu.com/ubuntu-ports/pool/universe/$package"
    echo "$digest  $file" | sha256sum --check
  fi
  dpkg-deb -x "$file" "$dir"
}
unpack q/qemu/qemu-user_10.2.1+ds-1ubuntu3_arm64.deb 92161a53740f6e18ad3aaee754ba06c80cc3c95ac09ccdcf2078ac547c8a61df
unpack c/cross-toolchain-base/libc6-amd64-cross_2.39-0ubuntu8cross1_all.deb db98738caedbc18b257f59c0d5485023ff6eee7232a7682f8ece02f277bb521a
unpack g/gcc-14-cross/libgcc-s1-amd64-cross_14-20240412-0ubuntu1cross1_all.deb ea5b6fe1424435eacc4ef8b775d32c9d86e5f24a364c17beffb1fc67afed622a
