#!/usr/bin/env bash
# Fusion Companion 一键安装脚本（Linux / macOS 参考实现）。
# 流程：哈希校验 → 冒烟测试门禁 → 平台选择 → 安装到对应宿主。
# 其它启动器：install.ps1（PowerShell）、install.bat（cmd 转 PowerShell）、
# install.scpt / install.app（macOS 双击）。
set -u

# ---- 可调环境变量 ----------------------------------------------------------
FUSION_REPO_URL="${FUSION_REPO_URL:-}"          # 重新克隆用；留空则只提示手动重下
FUSION_NODE_BIN="${FUSION_NODE_BIN:-node}"

if [ -n "${BASH_SOURCE[0]:-}" ]; then SELF="${BASH_SOURCE[0]}"; else SELF="$0"; fi
SCRIPT_DIR="$(cd "$(dirname "$SELF")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR" || exit 1

SUMS_FILE="$SCRIPT_DIR/SHA256SUMS.txt"
FIX_TEMPLATE="$SCRIPT_DIR/fix-prompt.md"
ISSUE_TEMPLATE="$SCRIPT_DIR/issue-template.md"

# ---- 工具探测 --------------------------------------------------------------
sha_cmd=""
if command -v sha256sum >/dev/null 2>&1; then sha_cmd="sha256sum"
elif command -v shasum >/dev/null 2>&1; then sha_cmd="shasum -a 256"
fi

have_node=0
if command -v "$FUSION_NODE_BIN" >/dev/null 2>&1; then have_node=1; fi

log()  { printf '\n\033[1m[Fusion]\033[0m %s\n' "$*"; }
warn() { printf '\n\033[33m[注意]\033[0m %s\n' "$*"; }
err()  { printf '\n\033[31m[失败]\033[0m %s\n' "$*"; }

pause_exit() { log "安装已停止。"; exit "${1:-1}"; }

# ---- 1. 哈希校验 -----------------------------------------------------------
verify_hashes() {
  if [ -z "$sha_cmd" ]; then
    warn "未找到 sha256sum / shasum，跳过哈希校验。"
    return 0
  fi
  if [ ! -f "$SUMS_FILE" ]; then
    warn "缺少校验清单 $SUMS_FILE，跳过哈希校验。"
    return 0
  fi
  log "校验文件哈希（SHA-256）…"
  local out
  out="$(cd "$ROOT_DIR" && $sha_cmd -c "$SUMS_FILE" 2>&1)"
  if echo "$out" | grep -qE 'FAILED|No such file|一字段|FAILED open'; then
    echo "$out" | grep -E 'FAILED|No such file' || true
    corrupt_gate "$out"
  else
    log "哈希校验通过。"
  fi
}

corrupt_gate() {
  local detail="$1"
  err "文件有可能损坏（哈希未通过）。"
  echo "$detail" | sed 's/^/  /'
  echo
  printf '是否继续安装？\n'
  printf '  1) 是，继续安装\n  2) 否，停止安装并重新下载 / 重新克隆仓库\n  3) 否，停止安装\n'
  local choice
  read -r -p "请选择 [1/2/3]: " choice
  case "$choice" in
    1) warn "按你的选择继续安装（损坏风险自负）。" ;;
    2) reclone; pause_exit 2 ;;
    *) pause_exit 3 ;;
  esac
}

# ---- 2. 重新克隆 -----------------------------------------------------------
reclone() {
  if [ -z "$FUSION_REPO_URL" ]; then
    warn "未配置 FUSION_REPO_URL。请重新下载压缩包，或重新克隆仓库后再运行安装脚本。"
    return
  fi
  if ! command -v git >/dev/null 2>&1; then
    warn "本机没有 git，无法自动克隆。请手动重新下载 $FUSION_REPO_URL 后重试。"
    return
  fi
  local target="$ROOT_DIR-$(date +%Y%m%d%H%M%S)"
  log "从 $FUSION_REPO_URL 克隆到 $target …"
  if git clone --depth 1 "$FUSION_REPO_URL" "$target"; then
    log "克隆完成。请在新目录 $target 内重新运行 scripts/install.sh。"
  else
    err "克隆失败，请检查网络或仓库地址后手动重试。"
  fi
}

# ---- 3. 冒烟测试门禁 -------------------------------------------------------
run_smoke() {
  if [ "$have_node" -ne 1 ]; then
    err "未检测到 Node.js（>=20）。请先安装 Node 后重试；也可选择停止安装。"
    smoke_failure "node 未安装" "command not found: $FUSION_NODE_BIN"
    return 1
  fi
  log "运行冒烟测试 node test/smoke.test.mjs …"
  local tmp
  tmp="$(mktemp 2>/dev/null || echo "/tmp/fusion-smoke-$$.log")"
  local code=0
  "$FUSION_NODE_BIN" test/smoke.test.mjs >"$tmp" 2>&1 || code=$?
  local output; output="$(cat "$tmp")"
  echo "$output"
  if [ "$code" -eq 0 ]; then
    log "冒烟测试通过。"
    return 0
  fi
  smoke_failure "冒烟测试退出码 $code" "$output"
  return 1
}

smoke_failure() {
  local errmsg="$1" output="$2"
  err "冒烟测试未通过：$errmsg"
  local os; os="$(uname -a 2>/dev/null || echo unknown)"
  local nodever="unknown"; [ "$have_node" -eq 1 ] && nodever="$($FUSION_NODE_BIN -v 2>/dev/null)"
  local commit="unknown"
  if [ -d .git ] && command -v git >/dev/null 2>&1; then
    commit="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
  fi

  echo
  printf '接下来怎么处理？\n'
  printf '  1) 给出提示词，让 Agent 修复\n'
  printf '  2) 提 Issue（生成填好错误信息的 Issue 模板）\n'
  printf '  3) 重新下载 / 重新克隆仓库\n'
  printf '  4) 停止安装\n'
  local choice
  read -r -p "请选择 [1/2/3/4]: " choice
  case "$choice" in
    1) emit_fix_prompt "$errmsg" "$output" "$os" "$nodever" "$commit"; pause_exit 4 ;;
    2) emit_issue "$errmsg" "$output" "$os" "$nodever" "$commit"; pause_exit 4 ;;
    3) reclone; pause_exit 2 ;;
    *) pause_exit 3 ;;
  esac
}

fill_template() {
  local tpl="$1" errmsg="$2" output="$3" os="$4" nodever="$5" commit="$6" script="$7"
  local body fresh
  body="$(cat "$tpl")"
  fresh="未知"; [ -d .git ] && fresh="否"
  local short="${errmsg:0:60}"
  body="${body//\{\{ERROR\}\}/$errmsg}"
  body="${body//\{\{TEST_OUTPUT\}\}/$output}"
  body="${body//\{\{PLATFORM\}\}/$os}"
  body="${body//\{\{OS\}\}/$os}"
  body="${body//\{\{NODE\}\}/$nodever}"
  body="${body//\{\{COMMIT\}\}/$commit}"
  body="${body//\{\{SCRIPT\}\}/$script}"
  body="${body//\{\{SHORT_ERROR\}\}/$short}"
  body="${body//\{\{FRESH_CLONE\}\}/$fresh}"
  body="${body//\{\{CONFIG\}\}/（脱敏后粘贴）}"
  printf '%s' "$body"
}

emit_fix_prompt() {
  local body; body="$(fill_template "$FIX_TEMPLATE" "$1" "$2" "$3" "$4" "$5" "scripts/install.sh")"
  log "下面是可直接粘贴给 Agent 的修复提示词："
  echo "------------------------------------------------------------"
  echo "$body"
  echo "------------------------------------------------------------"
}

emit_issue() {
  local body; body="$(fill_template "$ISSUE_TEMPLATE" "$1" "$2" "$3" "$4" "$5" "scripts/install.sh")"
  local out="$SCRIPT_DIR/issue-report.md"
  printf '%s\n' "$body" >"$out"
  log "已生成 Issue 模板：$out"
  echo "------------------------------------------------------------"
  echo "$body"
  echo "------------------------------------------------------------"
}

# ---- 4. 平台选择与安装 -----------------------------------------------------
choose_platform() {
  echo
  log "冒烟测试通过。请选择要安装到的平台："
  printf '  1) DSH 主端\n  2) AstrBot 端\n  3) NapCat 端\n  4) SnowLuma 端\n  5) iOS（Fish Pocket）端\n  6) Android DSH Go\n  7) Bilibili 直播通道\n  0) 退出（不安装）\n'
  local choice
  read -r -p "请选择编号: " choice
  case "$choice" in
    0) pause_exit 0 ;;
    1) install_platform dsh || { err "DSH 安装失败"; pause_exit 1; } ;;
    2) install_platform astrbot || { err "AstrBot 安装失败"; pause_exit 1; } ;;
    3) install_platform napcat || { err "NapCat 安装失败"; pause_exit 1; } ;;
    4) install_platform snowluma || { err "SnowLuma 安装失败"; pause_exit 1; } ;;
    5) install_platform ios || { err "iOS 安装失败"; pause_exit 1; } ;;
    6) install_platform dshgo || { err "DSH Go 安装失败"; pause_exit 1; } ;;
    7) install_platform bilibili || { err "Bilibili 安装失败"; pause_exit 1; } ;;
    *) err "无效选择。"; choose_platform ;;
  esac
}

copy_tree() { # src dst
  local src="$1" dst="$2"
  if ! mkdir -p "$dst"; then
    err "创建目录失败：$dst（检查权限 / 磁盘空间）"
    return 1
  fi
  if ! cp -R "$src/." "$dst/"; then
    err "复制失败：$src → $dst（检查权限 / 磁盘空间）"
    return 1
  fi
  log "已复制到 $dst"
}

# 复制完整包根：core/config/hosts/scripts/upstream + 根清单。
# 这样 hosts/dsh、hosts/napcat、hosts/ios 里的 ../../core 才能解析。
copy_package_root() { # dst
  local dst="$1" item
  mkdir -p "$dst"
  for item in core config hosts scripts upstream package.json LICENSE README.md; do
    [ -e "$ROOT_DIR/$item" ] || continue
    if [ -d "$ROOT_DIR/$item" ]; then
      copy_tree "$ROOT_DIR/$item" "$dst/$item" || return 1
    else
      cp "$ROOT_DIR/$item" "$dst/$item" || { err "复制失败：$ROOT_DIR/$item → $dst/$item"; return 1; }
    fi
  done
}

install_platform() {
  local key="$1"
  case "$key" in
    dsh)
      local target="${DSH_HOME:-$HOME/.dsh}/plugins/fusion-companion"
      read -r -p "DSH 包目录（回车用 $target）: " input
      [ -n "$input" ] && target="$input"
      copy_package_root "$target" || return 1
      node "$ROOT_DIR/scripts/check-install.mjs" "$target/hosts/dsh/index.js" || warn "DSH 入口 import 冒烟失败，请检查 target 是否包含 core/ 与 config/。"
      warn "DSH 插件页 → 添加插件 → 指向 $target/hosts/dsh；重启一次 DSH。"
      ;;
    dshgo)
      local target="${DSH_GO_HOME:-$HOME/.dsh/dsh-go}/fusion-companion"
      read -r -p "Android DSH Go 包目录（回车用 $target）: " input
      [ -n "$input" ] && target="$input"
      copy_package_root "$target" || return 1
      node "$ROOT_DIR/scripts/check-install.mjs" "$target/hosts/dshgo/index.js" || warn "DSH Go 入口 import 冒烟失败，请检查 target 是否包含 core/、config/、hosts/dsh。"
      warn "在 DSH Go 的终端执行：dsh plugin --profile web add $target/hosts/dshgo；然后在 App 插件页启用。"
      ;;
    bilibili)
      local target="${BILI_HOME:-$HOME/fusion-bilibili}"
      read -r -p "Bilibili 通道包目录（回车用 $target）: " input
      [ -n "$input" ] && target="$input"
      copy_package_root "$target" || return 1
      node "$ROOT_DIR/scripts/check-install.mjs" "$target/hosts/bilibili/index.mjs" || warn "Bilibili 入口 import 冒烟失败，请检查 target 是否包含 core/。"
      warn "先改 modules.channel.bilibili.enabled=true、roomId；再运行：BILI_COOKIE='...' node $target/hosts/bilibili/standalone.mjs --room <id>"
      ;;
    astrbot)
      local target="${ASTRBOT_DATA:-$HOME/AstrBot/data}/plugins/fusion-companion"
      read -r -p "AstrBot data/plugins 目录（回车用 $target）: " input
      [ -n "$input" ] && target="$input"
      copy_tree "$ROOT_DIR/hosts/astrbot" "$target" || return 1
      warn "重载 AstrBot 插件后，在目标会话发送 /fusion_state 验证。"
      ;;
    napcat)
      local target="${NAPCAT_HOME:-$HOME/fusion-napcat}"
      read -r -p "NapCat 包目录（回车用 $target）: " input
      [ -n "$input" ] && target="$input"
      copy_package_root "$target" || return 1
      log "运行：node $target/hosts/napcat/standalone.mjs --napcat ws://127.0.0.1:3001 --token <accessToken>"
      ;;
    snowluma)
      local target="$ROOT_DIR/hosts/snowluma"
      log "安装 SnowLuma 依赖并构建 …"
      (cd "$target" && npm install && npm run build) || { err "SnowLuma 构建失败。"; return 1; }
      warn "把 dist/ 按 SnowLuma 插件目录加载，FUSION_BRIDGE_URL 指向内核服务。"
      ;;
    ios)
      local target="${FISH_POCKET_ENGINE:-$HOME/fish-pocket/engine}/plugins/fusion-companion-ios"
      read -r -p "Fish Pocket engine/plugins 目录（回车用 $target）: " input
      [ -n "$input" ] && target="$input"
      copy_package_root "$target" || return 1
      node "$ROOT_DIR/scripts/check-install.mjs" "$target/hosts/ios/index.mjs" || warn "iOS 入口 import 冒烟失败，请检查 target 是否包含 core/ 与 config/。"
      warn "把 $target/hosts/ios/ios.patch.yml 的 insert 条目并入 engine/ios.patch.yml（name 指向 ./plugins/fusion-companion-ios/hosts/ios/index.mjs）后重新构建引擎。"
      ;;
  esac
  log "${key} 端安装完成。"
}

# ---- 主流程 ----------------------------------------------------------------
if [ "$SELF" = "$0" ]; then
  verify_hashes || pause_exit 1
  run_smoke || exit 1
  choose_platform
fi
