#!/usr/bin/env python3
"""
Fusion Companion installer — Python standard library only.

Usage:
  python3 scripts/install.py
  python3 scripts/install.py --platform dsh --target ~/.dsh/plugins/fusion-companion
  python3 scripts/install.py --platform bilibili --target ~/fusion-bilibili --yes

The script never deletes an existing target. It verifies SHA256SUMS.txt, runs the
smoke test, copies the complete package root where needed, and runs an entry-point
import check when Node is available. Errors are reported with an actionable next
step instead of a traceback.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NODE_BIN = os.environ.get("FUSION_NODE_BIN", "node")
SUMS = ROOT / "scripts" / "SHA256SUMS.txt"
PACKAGE_ITEMS = ["core", "config", "hosts", "scripts", "upstream", "package.json", "LICENSE", "README.md", "README.en.md"]
PLATFORMS = {
    "1": ("dsh", "DSH 主端"),
    "2": ("astrbot", "AstrBot 端"),
    "3": ("napcat", "NapCat 端"),
    "4": ("snowluma", "SnowLuma 端"),
    "5": ("ios", "iOS（Fish Pocket）端"),
    "6": ("dshgo", "Android DSH Go"),
    "7": ("bilibili", "Bilibili 直播通道"),
}
DEFAULTS = {
    "dsh": Path(os.environ.get("DSH_HOME", str(Path.home() / ".dsh"))) / "plugins" / "fusion-companion",
    "dshgo": Path(os.environ.get("DSH_GO_HOME", str(Path.home() / ".dsh" / "dsh-go"))) / "fusion-companion",
    "astrbot": Path(os.environ.get("ASTRBOT_DATA", str(Path.home() / "AstrBot" / "data"))) / "plugins" / "fusion-companion",
    "napcat": Path(os.environ.get("NAPCAT_HOME", str(Path.home() / "fusion-napcat"))),
    "ios": Path(os.environ.get("FISH_POCKET_ENGINE", str(Path.home() / "fish-pocket" / "engine"))) / "plugins" / "fusion-companion-ios",
    "bilibili": Path(os.environ.get("BILI_HOME", str(Path.home() / "fusion-bilibili"))),
}


def log(msg: str) -> None:
    print(f"\n[融合] {msg}")


def warn(msg: str) -> None:
    print(f"\n[注意] {msg}")


def err(msg: str) -> None:
    print(f"\n[失败] {msg}", file=sys.stderr)


def ask(prompt: str, default: str = "") -> str:
    try:
        value = input(prompt).strip()
    except EOFError:
        return default
    return value or default


def confirm(prompt: str, yes: bool = False) -> bool:
    if yes:
        return True
    return ask(f"{prompt} [y/N]: ").lower() in ("y", "yes", "1", "是")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_hashes(skip: bool) -> bool:
    if skip:
        warn("按参数跳过哈希校验。")
        return True
    if not SUMS.is_file():
        warn(f"缺少 {SUMS}，跳过哈希校验。")
        return True
    log("校验文件哈希（SHA-256）…")
    bad: list[str] = []
    checked = 0
    try:
        for line in SUMS.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split(None, 1)
            if len(parts) != 2:
                continue
            expected, rel = parts[0].lower(), parts[1].strip()
            target = ROOT / rel
            if not target.is_file():
                bad.append(f"缺少 {rel}")
                continue
            checked += 1
            if sha256(target) != expected:
                bad.append(f"哈希不符 {rel}")
    except OSError as exc:
        err(f"读取校验清单失败：{exc}")
        return False
    if not bad:
        log(f"哈希校验通过（{checked} 个文件）。")
        return True
    err(f"哈希校验失败（{len(bad)} 项）：")
    for item in bad[:20]:
        print(f"  - {item}")
    return confirm("仍然继续安装？（损坏风险自负）")


def run_smoke(skip: bool) -> bool:
    if skip:
        warn("按参数跳过冒烟测试。")
        return True
    node = shutil.which(NODE_BIN)
    if not node:
        err("未检测到 Node.js（>=20）。请先安装 Node，或加 --skip-smoke 只复制文件。")
        return False
    log("运行冒烟测试 test/smoke.test.mjs …")
    try:
        proc = subprocess.run([node, "test/smoke.test.mjs"], cwd=ROOT, text=True)
    except OSError as exc:
        err(f"无法启动 Node：{exc}")
        return False
    if proc.returncode == 0:
        log("冒烟测试通过。")
        return True
    err(f"冒烟测试退出码 {proc.returncode}。")
    return confirm("仍然继续安装？（建议先修好再装）")


def copy_tree(src: Path, dst: Path) -> None:
    dst.mkdir(parents=True, exist_ok=True)
    for item in src.iterdir():
        target = dst / item.name
        try:
            if item.is_dir():
                shutil.copytree(item, target, dirs_exist_ok=True)
            else:
                shutil.copy2(item, target)
        except OSError as exc:
            raise OSError(f"复制 {item} → {target} 失败：{exc}") from exc


def copy_package_root(dst: Path) -> None:
    dst.mkdir(parents=True, exist_ok=True)
    for name in PACKAGE_ITEMS:
        src = ROOT / name
        if not src.exists():
            warn(f"缺少 {name}，跳过。")
            continue
        if src.is_dir():
            copy_tree(src, dst / name)
        else:
            shutil.copy2(src, dst / name)
    log(f"已复制完整包根到 {dst}")


def node_import_check(entry: Path) -> bool:
    node = shutil.which(NODE_BIN)
    if not node:
        warn("未检测到 Node，跳过入口 import 冒烟；文件已复制。")
        return True
    log(f"入口 import 冒烟：{entry}")
    try:
        proc = subprocess.run([node, str(ROOT / "scripts/check-install.mjs"), str(entry)], cwd=ROOT, text=True)
    except OSError as exc:
        warn(f"无法启动 Node 检查：{exc}")
        return True
    if proc.returncode == 0:
        log("入口 import 通过。")
        return True
    err("入口 import 失败；请检查目标是否包含 core/ 与 config/。")
    return False


def npm_build() -> bool:
    npm = shutil.which("npm")
    if not npm:
        err("SnowLuma 构建需要 npm；未检测到。请安装 Node.js 后重新运行，或在 hosts/snowluma 里手动 npm install && npm run build。")
        return False
    target = ROOT / "hosts" / "snowluma"
    log("安装 SnowLuma 依赖并构建 …")
    try:
        subprocess.run([npm, "install"], cwd=target, check=True)
        subprocess.run([npm, "run", "build"], cwd=target, check=True)
    except subprocess.CalledProcessError as exc:
        err(f"SnowLuma 构建失败（退出码 {exc.returncode}）。")
        return False
    except OSError as exc:
        err(f"无法运行 npm：{exc}")
        return False
    log("SnowLuma 构建完成。")
    return True


def install(platform: str, target: Path) -> bool:
    target = target.expanduser().resolve()
    try:
        if platform == "astrbot":
            copy_tree(ROOT / "hosts" / "astrbot", target)
            log(f"AstrBot 插件已复制到 {target}；重载插件后发送 /fusion_state 验证。")
        elif platform == "snowluma":
            if not npm_build():
                return False
            warn("把 hosts/snowluma/dist 按 SnowLuma 插件目录加载，FUSION_BRIDGE_URL 指向内核服务。")
        else:
            copy_package_root(target)
            entry = {
                "dsh": target / "hosts" / "dsh" / "index.js",
                "dshgo": target / "hosts" / "dshgo" / "index.js",
                "ios": target / "hosts" / "ios" / "index.mjs",
                "bilibili": target / "hosts" / "bilibili" / "index.mjs",
            }.get(platform)
            if entry and not node_import_check(entry):
                return False
            if platform == "dsh":
                log(f"DSH 插件页 → 添加插件 → 指向 {target / 'hosts' / 'dsh'}；重启一次 DSH。")
            elif platform == "dshgo":
                log(f"在 DSH Go 终端执行：dsh plugin --profile web add {target / 'hosts' / 'dshgo'}")
            elif platform == "ios":
                log(f"把 {target / 'hosts' / 'ios' / 'ios.patch.yml'} 的条目并入 engine/ios.patch.yml；name 指向 ./plugins/fusion-companion-ios/hosts/ios/index.mjs")
            elif platform == "napcat":
                log(f"运行：node {target / 'hosts' / 'napcat' / 'standalone.mjs'} --napcat ws://127.0.0.1:3001 --token <accessToken>")
            elif platform == "bilibili":
                log(f"先改 modules.channel.bilibili.enabled=true、roomId；再运行：BILI_COOKIE='...' node {target / 'hosts' / 'bilibili' / 'standalone.mjs'} --room <id>")
    except OSError as exc:
        err(str(exc))
        return False
    log(f"{platform} 端安装完成。")
    return True


def choose() -> str:
    print("\n请选择安装目标：")
    for key, (_, label) in PLATFORMS.items():
        print(f"  {key}) {label}")
    print("  0) 退出")
    choice = ask("请选择编号: ")
    if choice == "0":
        raise SystemExit(0)
    if choice not in PLATFORMS:
        err("无效选择。")
        return choose()
    return PLATFORMS[choice][0]


def main() -> int:
    parser = argparse.ArgumentParser(description="共栖 · Fusion Companion 安装器")
    parser.add_argument("--platform", choices=[k for k, _ in PLATFORMS.values()], help="安装目标")
    parser.add_argument("--target", help="目标目录")
    parser.add_argument("--yes", action="store_true", help="非交互确认")
    parser.add_argument("--skip-hash", action="store_true", help="跳过 SHA-256 校验")
    parser.add_argument("--skip-smoke", action="store_true", help="跳过冒烟测试")
    args = parser.parse_args()

    try:
        if not verify_hashes(args.skip_hash):
            return 1
        if not run_smoke(args.skip_smoke):
            return 1

        platform = args.platform or choose()
        target = Path(args.target) if args.target else DEFAULTS[platform]
        if not args.target:
            raw = ask(f"目标目录（回车用 {target}）: ")
            if raw:
                target = Path(raw)
        if not args.yes and not confirm(f"安装到 {target}？"):
            log("已取消。")
            return 0
        return 0 if install(platform, target) else 1
    except KeyboardInterrupt:
        err("安装被中断，未删除任何已有文件。")
        return 130
    except SystemExit:
        raise
    except OSError as exc:
        err(f"安装失败：{exc}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
