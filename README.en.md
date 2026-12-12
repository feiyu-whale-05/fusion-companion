<p align="center">
  <img src="docs/assets/banner.svg" alt="共栖 Fusion Companion" width="100%">
</p>

<h1 align="center">共栖 (Gòngqī) · Fusion Companion</h1>

<p align="center">
  <strong>One her, waking across five worlds.</strong><br>
  <sub>A cross-host companion kernel for DSH / DSH Go, AstrBot, NapCat, SnowLuma and iOS.</sub>
</p>

<p align="center">
  <a href="https://github.com/feiyu-whale-05/fusion-companion/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/feiyu-whale-05/fusion-companion/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT + upstream" src="https://img.shields.io/badge/License-MIT%20%2B%20upstream-yellow.svg"></a>
  <a href="https://feiyu-whale-05.github.io/fusion-companion/"><img alt="Pages" src="https://img.shields.io/badge/Pages-online-5eead4.svg"></a>
</p>

<p align="center"><a href="README.md">中文</a></p>

**共栖** means symbiosis: different hosts, one continuous life. This project turns 12 companion plugins
from the DSH / AstrBot / QQ ecosystem into one host-agnostic kernel — body, memory, mood, persona,
appearance, voice, proactive reach and channel — with thin adapters for five hosts.

## Why

Companion plugins usually keep their own body, memory, mood and persona state. Move to another host
and she forgets; add a feature and every host needs a rewrite; tool names and prompt formats drift apart.

Fusion Companion does not add another plugin. It extracts a shared domain kernel and keeps each host
as a thin adapter: one tool table, one injection format, one local ledger.

## What is inside

| Domain | Capability |
|---|---|
| body | touch, temperature, fatigue, hunger, hormones, organs, 12 body zones |
| memory | append-only ledger, activation scoring, reflection chains, insight distillation |
| mood | per-turn model judge, eight dimensions, thoughts, promises, confidence floor |
| persona | name, pronouns, persona text, mode, voice |
| appearance | desktop pet / wallpaper / Live2D seams |
| voice | TTS / STT abstraction, text fallback |
| reach | proactive messages, wake pool, quiet hours, per-session consumption |
| channel | OneBot, QQ private whitelist, group @ window, catch-up |

14 unified tools (6 body + 5 memory + 3 mood), five hosts, optional shared state service.
The core is dependency-free Node ESM and does not import DSH symbols.

## Hosts

| Host | Form | Status |
|---|---|---|
| DSH / DSH Go | Cordis bundle; Android variant adds a native strip and panel | ✅ DSH install tested; DSH Go entry/panel tested |
| AstrBot | Python Star + HTTP bridge | ✅ API rewritten for 4.24.2+; device test pending |
| NapCat | standalone OneBot v11 process | ✅ starts; no injection echo by default |
| SnowLuma | TypeScript + MCP tool mirror | ⚠️ skeleton; SDK alignment pending |
| iOS (Fish Pocket) | pure JS plugin | ✅ install/import tested; device test pending |

## Bilibili live channel

`hosts/bilibili/` turns live-room `DANMU_MSG` into unified inbound messages. It is **read-only by default**: no auto-comments, no bulk @, no DMs. `--echo` is a debug flag with a 5-second + 3-per-minute limiter.

This restraint is deliberate: in October 2026, Bilibili comment sections were flooded by DSH-driven "big fat fish" accounts — the community called it **"鱼灾" (fish disaster)**. See [docs/BILIBILI.md](docs/BILIBILI.md) (Chinese) for the timeline, sources and setup.

## Shared state

```bash
FUSION_STATE_TOKEN='long-random-token' \
  node scripts/state-service.mjs --host 10.8.0.1 --port 12742 --allow 10.8.0.0/24
```

Point `stateService.client.serverUrl` at `10.8.0.1:12742`. The project **does not implement a VPN**;
bring WireGuard, Tailscale or your own tunnel. Non-loopback listeners require Bearer auth + CIDR.
See [docs/STATE-SERVICE.md](docs/STATE-SERVICE.md).

## Quick start

```bash
git clone https://github.com/feiyu-whale-05/fusion-companion.git
cd fusion-companion
bash scripts/install.sh
```

Choose `1` for DSH, then point **Plugins → Add plugin** at `<target>/hosts/dsh` and restart DSH.
Choose `6` for Android DSH Go, then run `dsh plugin --profile web add <target>/hosts/dshgo` in its terminal.
Choose `7` for Bilibili, enable `modules.channel.bilibili`, set `roomId`, and run the standalone bridge with `BILI_COOKIE`.
Choose `5` for iOS and merge `hosts/ios/ios.patch.yml` into `engine/ios.patch.yml`.

```bash
node --test test/smoke.test.mjs
node --test test/state-service.test.mjs
node --test test/core-fixes.test.mjs
node --test test/event-store.test.mjs
node --test test/hosts-client.test.mjs
```

## Status

Installable and runnable as an experimental kernel, not production-ready. Vendor engines are preserved
but not fully wired; the real Bilibili room/cookie, DSH Go/DSH panel slots, AstrBot/iOS real devices and Windows installer are unverified.
Licenses are mixed (MIT + AGPL/GPL/custom); read [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Docs

[HOSTS](docs/HOSTS.md) · [DSH Go](docs/DSHGO.md) · [STATE-SERVICE](docs/STATE-SERVICE.md) · [ARCHITECTURE](docs/ARCHITECTURE.md) ·
[CONFIG](docs/CONFIG.md) · [TROUBLESHOOTING](docs/TROUBLESHOOTING.md) · [STATUS](docs/STATUS.md) ·
[ROADMAP](ROADMAP.md)

## License

Own code is MIT. Upstream code under `vendor/`, `bundle/`, `hosts/astrbot/modules/` and
`services/memory-brain/` keeps its original license; do not present the whole combination as MIT-only.
