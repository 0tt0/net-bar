# Net Bar（网络诊断雷达）

Your exit IP, purity score, proxy / direct latency, QUIC and 12 streaming + AI service checks, as a native [Metrix.Bar](https://metrix.bar) menu bar dashboard — panel, system widget and notch. A desktop port of the Scripting widget [「网络诊断雷达」 by ByteValley/NetTool](https://github.com/ByteValley/NetTool), rebuilt natively for Metrix.Bar's component tree. [中文说明](README.zh-CN.md)

## Install

Open the link, then open the downloaded file — Metrix.Bar imports `.bar` files directly.

- [`net.bar`](net.bar)

## What you get

- **Panel** (menu bar flyout, 640 DIP): header with policy and clock; **Local Network** card (carrier, region, LAN IP, direct latency, IPv4/IPv6, DNS); **Proxy** card (exit node or city, ISP, purity ring, latency, NAT, UDP/QUIC, protocol, exit IP on hover); **Streaming** and **AI** grids with brand favicons; footer with ISP · IP type · purity · risk. Light and dark palettes follow the original widget.
- **System widget** in small / medium / large: score, risk, IP, latencies, service counts, full 12-service list on large.
- **Notch**: radar icon + purity score in the island; hover or click for the expanded view with meters.
- **Tray**: `JP 70` style title (exit country + purity), tooltip with the summary.
- Click the exit IP to copy it; *Hide / Show* toggles masking and is remembered. The LAN IP copies on click too.
- Re-diagnoses every 15 minutes, on network changes, when the panel opens with stale data, or via the tray menu / ⌘R. Failed runs keep the last snapshot; the last snapshot also survives restarts.

![The Net Bar panel in dark mode](screenshot.webp)

## Settings

| Input | Purpose |
| --- | --- |
| Appearance | Follow the host theme, or force light / dark |
| Mask IP | Default for hiding the middle octets of the exit IP; the panel toggle overrides it |
| Remote snapshot URL | Optional. The JSON synced by the Surge edition of the radar; replaces the local diagnosis (per-policy results) |
| Surge HTTP API + x-key | Optional. Live outbound mode, current node and protocol |

## How it works

- Exit info merges ip-api, ipwho.is, ipapi.is and ipinfo into the same purity score and risk level as the original; `myip.ipip.net` / `ip.3322.net` give the mainland carrier and region.
- Service availability follows the original rule: any HTTP status below 500 counts (3xx included, redirects are not followed so no extra permissions are needed).
- The LAN IP comes from `metrics.net.interfaces` (`en0` is treated as Wi‑Fi). Gateway and DNS server addresses are not readable on macOS, so the card shows the LAN IP and a fixed *System* DNS label — same as the original Scripting widget.
- QUIC shows ✕ whenever Metrix.Bar itself goes through an HTTP/SOCKS system proxy; it is only meaningful with a TUN/VPN-style setup.

## Development

The `.bar` file is a build artifact — the source lives in `src/` and is bundled with esbuild. Third-party libraries are imported at runtime from [esm.sh](https://esm.sh) instead of being vendored: `htm` for the component tree, `lucide` for UI icons, `dayjs` for time formatting, `p-limit` for the fetch pool. The Worker therefore needs the `https://esm.sh` network grant declared in the `.bar`.

Brand favicons and country flags are remote Iconify icons fetched from `api.iconify.design` in one batched request per icon set, then cached in `localStorage` and rendered as data URIs (so the system widget, which only accepts inline SVG, shows the same artwork).

```sh
pnpm install  # esbuild (dev dependency)
pnpm build    # bundle src/ into net.bar
pnpm check    # validate the committed .bar: XML, script syntax, build freshness
```

## Credits & license

Diagnosis logic and layout are ported from [ByteValley/NetTool](https://github.com/ByteValley/NetTool) — the original Scripting widget [「网络诊断雷达」](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FByteValley%2FNetTool%2Fraw%2Fmain%2FScripting%2FRelease%2F%E7%BD%91%E7%BB%9C%E8%AF%8A%E6%96%AD%E9%9B%B7%E8%BE%BE.scripting%22%5D). Not affiliated with any of the listed services.

[Apache-2.0](LICENSE)
