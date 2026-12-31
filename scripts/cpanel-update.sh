#!/bin/bash
# Run from cPanel Cron Jobs. A plain invocation only previews a release.
set -eo pipefail
mode=${1:---check}
case "$mode" in
  --check|--apply) ;;
  *) echo 'Usage: cpanel-update.sh [--check|--apply] [application-directory]' >&2; exit 2 ;;
esac
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
cd -- "${2:-$script_dir/..}"
app_root=$PWD
export PATH="/usr/local/cpanel/3rdparty/bin:$PATH"
if [[ ! -e .git || ! -f package.json || ! -f server.js ]]; then
  echo 'Expected a SmartTech Git checkout with .git, package.json and server.js. Check the application directory.' >&2
  exit 1
fi
if [[ "$(git symbolic-ref --quiet --short HEAD || true)" != main ]]; then
  echo 'SmartTech requires the main branch. The checkout is detached or on another branch. No files changed.' >&2
  exit 1
fi
if ! git remote get-url origin >/dev/null 2>&1; then
  echo 'No Git remote named origin. No files changed.' >&2
  exit 1
fi
command -v flock >/dev/null || { echo 'SmartTech requires flock.' >&2; exit 1; }
exec 9>"$(git rev-parse --git-path smarttech-update.lock)"
flock -n -E 75 9 || { status=$?; [[ $status == 75 ]] && exit 0; exit "$status"; }

# CloudLinux mirrors the application path under ~/nodevenv.
env_root="$HOME/nodevenv/${PWD#"$HOME"/}"
for version in 22 24; do
  if [[ -r "$env_root/$version/bin/activate" ]]; then
    source "$env_root/$version/bin/activate"
    break
  fi
done
node -e 'const n=Number(process.versions.node.split(".")[0]); if(n<22 || n>=25) process.exit(1)' || {
  echo 'Select the SmartTech Node.js environment (22 to 24) in cPanel.' >&2
  exit 1
}
cd -- "$app_root"
if [[ $mode == --apply ]]; then mode=--cron; fi
exec node "$script_dir/update-release.cjs" "$mode" --from-cwd
