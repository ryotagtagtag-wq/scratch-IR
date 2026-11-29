#!/usr/bin/env bash
set -euo pipefail

# スクリプト自身の場所からリポジトリルートを解決
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
CLI_JS="${REPO_ROOT}/dist/cli/index.js"

if [[ ! -f "${CLI_JS}" ]]; then
  echo "scratch-ir: dist がビルドされていません。まず 'npm run build' を実行してください。" >&2
  exit 1
fi

exec node "${CLI_JS}" "$@"
