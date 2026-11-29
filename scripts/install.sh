#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

echo "==> scratch-ir をビルドします..."
cd "${REPO_ROOT}"
npm run build

TARGET="/usr/local/bin/scratch-ir"

if [[ -e "${TARGET}" || -L "${TARGET}" ]]; then
  echo "==> 既存の ${TARGET} を削除します..."
  sudo rm -f "${TARGET}"
fi

echo "==> ${TARGET} へシンボリックリンクを作成します..."
sudo ln -s "${REPO_ROOT}/bin/scratch-ir.sh" "${TARGET}"
sudo chmod +x "${REPO_ROOT}/bin/scratch-ir.sh"

SR_TARGET="/usr/local/bin/sr"
if [[ -e "${SR_TARGET}" || -L "${SR_TARGET}" ]]; then
  echo "==> 既存の ${SR_TARGET} を削除します..."
  sudo rm -f "${SR_TARGET}"
fi

echo "==> ${SR_TARGET} へシンボリックリンクを作成します..."
sudo ln -s "${REPO_ROOT}/bin/scratch-ir.sh" "${SR_TARGET}"
sudo chmod +x "${REPO_ROOT}/bin/scratch-ir.sh"

echo "==> インストール完了: scratch-ir / sr コマンドが使用可能になりました"
echo "    使い方: scratch-ir import project.sb3 -o out.dsb"
echo "    短縮:   sr import project.sb3 -o out.dsb"
