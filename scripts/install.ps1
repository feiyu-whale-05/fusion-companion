# Fusion Companion 一键安装脚本（Windows PowerShell 5.1+ / pwsh）。
# 流程：哈希校验 → 冒烟测试门禁 → 平台选择 → 安装到对应宿主。
# 启动器 install.bat 会调用本脚本；其它平台见 install.sh / install.scpt / install.app。

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir   = Resolve-Path (Join-Path $ScriptDir '..')
Set-Location $RootDir

$SumsFile       = Join-Path $ScriptDir 'SHA256SUMS.txt'
$FixTemplate    = Join-Path $ScriptDir 'fix-prompt.md'
$IssueTemplate  = Join-Path $ScriptDir 'issue-template.md'

$Env:FUSION_REPO_URL = if ($Env:FUSION_REPO_URL) { $Env:FUSION_REPO_URL } else { '' }

$PlatformLabels = @('DSH 主端', 'AstrBot 端', 'NapCat 端', 'SnowLuma 端', 'iOS（Fish Pocket）端', 'Android DSH Go', 'Bilibili 直播通道')
$PlatformKeys   = @('dsh', 'astrbot', 'napcat', 'snowluma', 'ios', 'dshgo', 'bilibili')

function Write-Log($m)  { Write-Host "`n[Fusion] $m" -ForegroundColor Cyan }
function Write-Warn2($m){ Write-Host "`n[注意] $m" -ForegroundColor Yellow }
function Write-Err($m)  { Write-Host "`n[失败] $m" -ForegroundColor Red }
function Stop-Install($code = 1) { Write-Log "安装已停止。"; exit $code }

# ---- 1. 哈希校验 -----------------------------------------------------------
function Test-Hashes {
  if (-not (Test-Path $SumsFile)) { Write-Warn2 "缺少校验清单 $SumsFile，跳过哈希校验。"; return }
  Write-Log '校验文件哈希（SHA-256）…'
  $fail = @()
  foreach ($line in Get-Content $SumsFile) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $parts = $line -split '\s+', 2
    if ($parts.Count -lt 2) { continue }
    $expected = $parts[0].Trim().ToLower()
    $rel = $parts[1].Trim()
    $full = Join-Path $RootDir $rel
    if (-not (Test-Path $full)) { $fail += "缺失: $rel"; continue }
    $actual = (Get-FileHash -Algorithm SHA256 -Path $full).Hash.ToLower()
    if ($actual -ne $expected) { $fail += "哈希不符: $rel" }
  }
  if ($fail.Count -gt 0) {
    $fail | ForEach-Object { Write-Host "  $_" }
    Corrupt-Gate ($fail -join "`n")
  } else {
    Write-Log '哈希校验通过。'
  }
}

function Corrupt-Gate($detail) {
  Write-Err '文件有可能损坏（哈希未通过）。'
  Write-Host $detail
  Write-Host "`n是否继续安装？"
  Write-Host '  1) 是，继续安装'
  Write-Host '  2) 否，停止安装并重新下载 / 重新克隆仓库'
  Write-Host '  3) 否，停止安装'
  $choice = Read-Host '请选择 [1/2/3]'
  switch ($choice) {
    '1' { Write-Warn2 '按你的选择继续安装（损坏风险自负）。' }
    '2' { Reclone; Stop-Install 2 }
    default { Stop-Install 3 }
  }
}

# ---- 2. 重新克隆 -----------------------------------------------------------
function Reclone {
  if (-not $Env:FUSION_REPO_URL) {
    Write-Warn2 '未配置 FUSION_REPO_URL。请重新下载压缩包，或重新克隆仓库后再运行安装脚本。'
    return
  }
  $git = Get-Command git -ErrorAction SilentlyContinue
  if (-not $git) { Write-Warn2 '本机没有 git，无法自动克隆。请手动重新下载后重试。'; return }
  $stamp = Get-Date -Format 'yyyyMMddHHmmss'
  $target = Join-Path (Split-Path $RootDir) "fusion-companion-$stamp"
  Write-Log "从 $($Env:FUSION_REPO_URL) 克隆到 $target …"
  & git clone --depth 1 $Env:FUSION_REPO_URL $target
  if ($LASTEXITCODE -eq 0) { Write-Log "克隆完成。请在新目录 $target 内重新运行 scripts/install.ps1。" }
  else { Write-Err '克隆失败，请检查网络或仓库地址后手动重试。' }
}

# ---- 3. 冒烟测试门禁 -------------------------------------------------------
function Run-Smoke {
  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) {
    Write-Err '未检测到 Node.js（>=20）。请先安装 Node 后重试；也可选择停止安装。'
    Smoke-Failure 'node 未安装' 'command not found: node'
    return
  }
  Write-Log '运行冒烟测试 node test/smoke.test.mjs …'
  $output = & node test/smoke.test.mjs 2>&1 | Out-String
  Write-Host $output
  if ($LASTEXITCODE -eq 0) { Write-Log '冒烟测试通过。' }
  else { Smoke-Failure "冒烟测试退出码 $LASTEXITCODE" $output }
}

function Smoke-Failure($errmsg, $output) {
  Write-Err "冒烟测试未通过：$errmsg"
  $os = [System.Environment]::OSVersion.VersionString
  $nodever = (node -v) 2>$null
  $commit = 'unknown'
  if (Test-Path .git) {
    $head = (git rev-parse --short HEAD 2>$null)
    if ($head) { $commit = $head }
  }

  Write-Host "`n接下来怎么处理？"
  Write-Host '  1) 给出提示词，让 Agent 修复'
  Write-Host '  2) 提 Issue（生成填好错误信息的 Issue 模板）'
  Write-Host '  3) 重新下载 / 重新克隆仓库'
  Write-Host '  4) 停止安装'
  $choice = Read-Host '请选择 [1/2/3/4]'
  switch ($choice) {
    '1' { Emit-FixPrompt $errmsg $output $os $nodever $commit; Stop-Install 4 }
    '2' { Emit-Issue $errmsg $output $os $nodever $commit; Stop-Install 4 }
    '3' { Reclone; Stop-Install 2 }
    default { Stop-Install 3 }
  }
}

function Fill-Template($tpl, $errmsg, $output, $os, $nodever, $commit, $script) {
  $body = Get-Content $tpl -Raw
  $fresh = if (Test-Path .git) { '否' } else { '未知' }
  $map = @{
    '{{ERROR}}'       = $errmsg
    '{{TEST_OUTPUT}}' = $output
    '{{PLATFORM}}'    = $os
    '{{OS}}'          = $os
    '{{NODE}}'        = $nodever
    '{{COMMIT}}'      = $commit
    '{{SCRIPT}}'      = $script
    '{{SHORT_ERROR}}' = ($errmsg.Substring(0, [Math]::Min(60, $errmsg.Length)))
    '{{FRESH_CLONE}}' = $fresh
    '{{CONFIG}}'      = '（脱敏后粘贴）'
  }
  foreach ($k in $map.Keys) { $body = $body.Replace($k, [string]$map[$k]) }
  return $body
}

function Emit-FixPrompt($errmsg, $output, $os, $nodever, $commit) {
  $body = Fill-Template $FixTemplate $errmsg $output $os $nodever $commit 'scripts/install.ps1'
  Write-Log '下面是可直接粘贴给 Agent 的修复提示词：'
  Write-Host '------------------------------------------------------------'
  Write-Host $body
  Write-Host '------------------------------------------------------------'
}

function Emit-Issue($errmsg, $output, $os, $nodever, $commit) {
  $body = Fill-Template $IssueTemplate $errmsg $output $os $nodever $commit 'scripts/install.ps1'
  $out = Join-Path $ScriptDir 'issue-report.md'
  Set-Content -Path $out -Value $body -Encoding UTF8
  Write-Log "已生成 Issue 模板：$out"
  Write-Host '------------------------------------------------------------'
  Write-Host $body
  Write-Host '------------------------------------------------------------'
}

# ---- 4. 平台选择与安装 -----------------------------------------------------
function Choose-Platform {
  Write-Host "`n冒烟测试通过。请选择要安装到的平台："
  for ($i = 0; $i -lt $PlatformLabels.Count; $i++) {
    Write-Host ("  {0}) {1}" -f ($i + 1), $PlatformLabels[$i])
  }
  Write-Host '  0) 退出（不安装）'
  $choice = Read-Host '请选择编号'
  switch ($choice) {
    '0' { Stop-Install 0 }
    { $_ -in '1','2','3','4','5','6','7' } { Install-Platform $PlatformKeys[[int]$choice - 1] }
    default { Write-Err '无效选择。'; Choose-Platform }
  }
}

function Copy-Tree($src, $dst) {
  New-Item -ItemType Directory -Force -Path $dst | Out-Null
  Copy-Item -Recurse -Force (Join-Path $src '*') $dst
  Write-Log "已复制到 $dst"
}

function Copy-PackageRoot($dst) {
  New-Item -ItemType Directory -Force -Path $dst | Out-Null
  foreach ($item in @('core','config','hosts','scripts','upstream','package.json','LICENSE','README.md')) {
    $src = Join-Path $RootDir $item
    if (-not (Test-Path $src)) { continue }
    if ((Get-Item $src).PSIsContainer) {
      Copy-Tree $src (Join-Path $dst $item)
    } else {
      Copy-Item -Force $src (Join-Path $dst $item)
    }
  }
}

function Install-Platform($key) {
  switch ($key) {
    'dsh' {
      $target = if ($Env:DSH_HOME) { Join-Path $Env:DSH_HOME 'plugins/fusion-companion' } else { Join-Path $HOME '.dsh/plugins/fusion-companion' }
      $userInput = Read-Host "DSH 插件目录（回车用 $target）"
      if ($userInput) { $target = $userInput }
      Copy-PackageRoot $target
      node (Join-Path $RootDir 'scripts/check-install.mjs') (Join-Path $target 'hosts/dsh/index.js')
      if ($LASTEXITCODE -ne 0) { Write-Warn2 'DSH 入口 import 冒烟失败，请检查 target 是否包含 core/ 与 config/。' }
      Write-Warn2 "DSH 插件页 → 添加插件 → 指向 $target/hosts/dsh；重启一次 DSH。"
    }
    'dshgo' {
      $target = if ($Env:DSH_GO_HOME) { Join-Path $Env:DSH_GO_HOME 'fusion-companion' } else { Join-Path $HOME '.dsh/dsh-go/fusion-companion' }
      $userInput = Read-Host "Android DSH Go 包目录（回车用 $target）"
      if ($userInput) { $target = $userInput }
      Copy-PackageRoot $target
      node (Join-Path $RootDir 'scripts/check-install.mjs') (Join-Path $target 'hosts/dshgo/index.js')
      if ($LASTEXITCODE -ne 0) { Write-Warn2 'DSH Go 入口 import 冒烟失败，请检查 target 是否包含 core/、config/、hosts/dsh。' }
      Write-Warn2 "在 DSH Go 的终端执行：dsh plugin --profile web add $target/hosts/dshgo；然后在 App 插件页启用。"
    }
    'bilibili' {
      $target = if ($Env:BILI_HOME) { $Env:BILI_HOME } else { Join-Path $HOME 'fusion-bilibili' }
      $userInput = Read-Host "Bilibili 通道包目录（回车用 $target）"
      if ($userInput) { $target = $userInput }
      Copy-PackageRoot $target
      node (Join-Path $RootDir 'scripts/check-install.mjs') (Join-Path $target 'hosts/bilibili/index.mjs')
      if ($LASTEXITCODE -ne 0) { Write-Warn2 'Bilibili 入口 import 冒烟失败，请检查 target 是否包含 core/。' }
      Write-Warn2 "先改 modules.channel.bilibili.enabled=true、roomId；再运行：BILI_COOKIE='...' node $target/hosts/bilibili/standalone.mjs --room <id>"
    }
    'astrbot' {
      $target = if ($Env:ASTRBOT_DATA) { Join-Path $Env:ASTRBOT_DATA 'plugins/fusion-companion' } else { Join-Path $HOME 'AstrBot/data/plugins/fusion-companion' }
      $userInput = Read-Host "AstrBot data/plugins 目录（回车用 $target）"
      if ($userInput) { $target = $userInput }
      Copy-Tree (Join-Path $RootDir 'hosts/astrbot') $target
      Write-Warn2 '重载 AstrBot 插件后，在目标会话发送 /fusion_state 验证。'
    }
    'napcat' {
      $target = if ($Env:NAPCAT_HOME) { $Env:NAPCAT_HOME } else { Join-Path $HOME 'fusion-napcat' }
      $userInput = Read-Host "NapCat 桥接目录（回车用 $target）"
      if ($userInput) { $target = $userInput }
      Copy-PackageRoot $target
      Write-Log "运行：node $target/hosts/napcat/standalone.mjs --napcat ws://127.0.0.1:3001 --token <accessToken>"
    }
    'snowluma' {
      $target = Join-Path $RootDir 'hosts/snowluma'
      Write-Log '安装 SnowLuma 依赖并构建 …'
      Push-Location $target
      npm install
      npm run build
      Pop-Location
      if ($LASTEXITCODE -ne 0) { Write-Err 'SnowLuma 构建失败。'; return }
      Write-Warn2 '把 dist/ 按 SnowLuma 插件目录加载，FUSION_BRIDGE_URL 指向内核服务。'
    }
    'ios' {
      $target = if ($Env:FISH_POCKET_ENGINE) { Join-Path $Env:FISH_POCKET_ENGINE 'plugins/fusion-companion-ios' } else { Join-Path $HOME 'fish-pocket/engine/plugins/fusion-companion-ios' }
      $userInput = Read-Host "Fish Pocket engine/plugins 目录（回车用 $target）"
      if ($userInput) { $target = $userInput }
      Copy-PackageRoot $target
      node (Join-Path $RootDir 'scripts/check-install.mjs') (Join-Path $target 'hosts/ios/index.mjs')
      if ($LASTEXITCODE -ne 0) { Write-Warn2 'iOS 入口 import 冒烟失败，请检查 target 是否包含 core/ 与 config/。' }
      Write-Warn2 '把 hosts/ios/ios.patch.yml 的 insert 条目并入 engine/ios.patch.yml（name 指向 ./plugins/fusion-companion-ios/hosts/ios/index.mjs）后重新构建引擎。'
    }
  }
  Write-Log "$key 端安装完成。"
}

# ---- 主流程 ----------------------------------------------------------------
try {
  Test-Hashes
  Run-Smoke
  Choose-Platform
} catch {
  Write-Err "安装中断：$($_.Exception.Message)"
  Write-Warn2 '已有文件未删除；检查权限、磁盘空间与 Node.js 后重试。'
  exit 1
}
