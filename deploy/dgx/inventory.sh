#!/usr/bin/env bash
set -euo pipefail

die() {
  printf 'inventory: %s\n' "$1" >&2
  exit 1
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || die "missing required command: $1"
}

require_value() {
  local key="$1"
  local value="$2"
  [[ -n "$value" && "$value" != *$'\n'* && "$value" != *$'\r'* ]] || \
    die "$key value is unavailable"
}

reject_personal_path() {
  local key="$1"
  local value="$2"
  local account_name

  if [[ -n "${HOME:-}" && "$value" == *"$HOME"* ]]; then
    die "$key value contains a personal path"
  fi
  for account_name in "${USER:-}" "${LOGNAME:-}"; do
    if [[ -n "$account_name" && "$value" == *"/$account_name/"* ]]; then
      die "$key value contains a personal path"
    fi
  done
}

for dependency in date uname docker tailscale nvidia-smi awk findmnt; do
  require_command "$dependency"
done

timestamp="$(date -u +%FT%TZ 2>/dev/null)" || die 'timestamp capability query failed'
kernel="$(uname -srvmo 2>/dev/null)" || die 'kernel capability query failed'
arch="$(uname -m 2>/dev/null)" || die 'architecture capability query failed'
docker_version="$(docker version --format '{{.Server.Version}}' 2>/dev/null)" || die 'docker capability query failed'
compose_version="$(docker compose version --short 2>/dev/null)" || die 'compose capability query failed'
tailscale_version="$(tailscale version 2>/dev/null)" || die 'tailscale capability query failed'
tailscale_version="${tailscale_version%%$'\n'*}"
cuda_version="$(nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>/dev/null)" || die 'CUDA capability query failed'
cuda_version="${cuda_version%%$'\n'*}"
memory_bytes="$(awk '/MemTotal/ {printf "%.0f\n", $2 * 1024; found=1; exit} END {exit !found}' /proc/meminfo 2>/dev/null)" || die 'memory capability query failed'
swap_bytes="$(awk '/SwapTotal/ {printf "%.0f\n", $2 * 1024; found=1; exit} END {exit !found}' /proc/meminfo 2>/dev/null)" || die 'swap capability query failed'
root_fs="$(findmnt -no FSTYPE,SOURCE / 2>/dev/null)" || die 'root filesystem capability query failed'
docker_root="$(docker info --format '{{.DockerRootDir}}' 2>/dev/null)" || die 'docker root capability query failed'

require_value timestamp "$timestamp"
require_value kernel "$kernel"
require_value arch "$arch"
require_value docker "$docker_version"
require_value compose "$compose_version"
require_value tailscale "$tailscale_version"
require_value cuda "$cuda_version"
require_value memory_bytes "$memory_bytes"
require_value swap_bytes "$swap_bytes"
require_value root_fs "$root_fs"
require_value docker_root "$docker_root"
reject_personal_path root_fs "$root_fs"
reject_personal_path docker_root "$docker_root"

printf 'timestamp=%s\n' "$timestamp"
printf 'kernel=%s\n' "$kernel"
printf 'arch=%s\n' "$arch"
printf 'docker=%s\n' "$docker_version"
printf 'compose=%s\n' "$compose_version"
printf 'tailscale=%s\n' "$tailscale_version"
printf 'cuda=%s\n' "$cuda_version"
printf 'memory_bytes=%s\n' "$memory_bytes"
printf 'swap_bytes=%s\n' "$swap_bytes"
printf 'root_fs=%s\n' "$root_fs"
printf 'docker_root=%s\n' "$docker_root"
