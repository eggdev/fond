#!/usr/bin/env bash
# Starts the container Docker daemon, ensures sticky cache dirs are owned by
# runner without unconditional recursive chown, and starts one JIT GitHub runner.
set -euo pipefail

IFS= read -r jitconfig
if [ -z "$jitconfig" ]; then
  echo "No runner config on stdin." >&2
  exit 1
fi

for dir in /home/runner/.bun/install/cache /home/runner/.local/share/mise /home/runner/.cache/ms-playwright /home/runner/.cache/dafny /home/runner/.cache/proofs; do
  if [ -d "$dir" ] && [ "$(stat -c %u "$dir")" != "1001" ]; then
    chown -R runner:runner "$dir"
  fi
done

dockerd > /tmp/dockerd.log 2>&1 &
for _ in $(seq 1 60); do
  [ -S /var/run/docker.sock ] && break
  sleep 1
done
if [ ! -S /var/run/docker.sock ]; then
  echo "The container's Docker daemon did not start:" >&2
  tail -n 40 /tmp/dockerd.log >&2
  exit 1
fi

if [ -n "${NX_SELF_HOSTED_REMOTE_CACHE_SERVER:-}" ] && ! curl -fsS --max-time 2 "${NX_SELF_HOSTED_REMOTE_CACHE_SERVER%/}/health" >/dev/null 2>&1; then
  echo "Warning: Nx remote cache unreachable at ${NX_SELF_HOSTED_REMOTE_CACHE_SERVER}; using local cache only." >&2
  unset NX_SELF_HOSTED_REMOTE_CACHE_SERVER NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN
fi

cd /home/runner/actions-runner
exec runuser -u runner --whitelist-environment=NX_SELF_HOSTED_REMOTE_CACHE_SERVER,NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN,BUN_INSTALL_CACHE_DIR,MISE_DATA_DIR,PLAYWRIGHT_BROWSERS_PATH,DAFNY_TOOLCHAIN_DIR,CLUTCH_PROOF_CACHE_DIR -- ./run.sh --jitconfig "$jitconfig"
