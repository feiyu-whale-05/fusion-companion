#!/usr/bin/env bash
# 生成 scripts/SHA256SUMS.txt：列出仓内待校验源码文件及其 SHA-256。
# 打包 / 发版前在仓库根目录运行：bash scripts/build-sums.sh
set -u
if [ -n "${BASH_SOURCE[0]:-}" ]; then SELF="${BASH_SOURCE[0]}"; else SELF="$0"; fi
SCRIPT_DIR="$(cd "$(dirname "$SELF")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR" || exit 1

sha_cmd=""
if command -v sha256sum >/dev/null 2>&1; then sha_cmd="sha256sum"
elif command -v shasum >/dev/null 2>&1; then sha_cmd="shasum -a 256"
else echo "需要 sha256sum 或 shasum"; exit 1; fi

OUT="$SCRIPT_DIR/SHA256SUMS.txt"

find . -type f \
  ! -path './.git/*' \
  ! -path './node_modules/*' \
  ! -path './dist/*' \
  ! -path '*/__pycache__/*' \
  ! -path './.venv/*' \
  ! -name '*.pyc' \
  ! -name 'SHA256SUMS.txt' \
  ! -name 'issue-report.md' \
  | sed 's|^\./||' | sort \
  | while read -r rel; do $sha_cmd "$rel"; done > "$OUT"

echo "已写出 $OUT（$(wc -l < "$OUT") 条）"
