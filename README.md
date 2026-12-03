# Net Bar

**English** · [简体中文](README.zh-CN.md)

Exit IP purity, proxy and direct latency, QUIC, and the availability of 12 streaming and AI services — in your menu bar, notch and desktop widget.

The data sources and scoring rules come from the Scripting widget "网络诊断雷达"; the interface is rebuilt with Metrix.Bar's native components.

## Install

Open the link, then open the downloaded file — Metrix.Bar imports `.bar` files directly.

- [`net.bar`](net.bar)

## Three surfaces

**Panel** — policy in the header; local network (public IP, LAN IP, direct latency, IPv4/IPv6, DNS) on the left, proxy (exit IP, latency, NAT, UDP/QUIC, protocol) on the right; the two cards line up field by field, with both IPs on the same row; streaming and AI service grids below; ISP / IP type / purity / risk in the footer.

![Panel](screens/panel-en-light.webp)

**Notch** — radar icon and purity score in the island; hover or click for the meters.

![Notch](screens/notch-expanded.webp)

**Widget** — small, medium and large; the large size lists all 12 services.

![Widget](screens/widget-medium.webp)

## Using it

- **Click the exit IP to copy it.** The Hide / Show control next to it toggles masking and remembers your choice.
- The LAN IP copies on click too.
- Diagnoses every 15 minutes, plus on network changes, when the panel opens with stale data, or via the tray menu / ⌘R.
- A failed run keeps the previous result and says so.

## Settings

| Setting | |
| --- | --- |
| Appearance | Follow the host, or force light / dark |
| Mask IP | Default for hiding the exit IP (the panel toggle wins) |
| Remote snapshot URL | Optional. JSON synced by the Surge edition of the radar; replaces the local diagnosis with per-policy results |
| Surge HTTP API + x-key | Optional. Live outbound mode, current node and protocol |

## Data and limits

- Exit info merges ip-api, ipwho.is, ipapi.is and ipinfo; the scoring and risk rules match the original.
- A service counts as available when its HTTP status is below 500.
- Gateway and DNS server addresses are not readable on macOS, so the card shows the LAN IP and a fixed "System" DNS label.
- QUIC cannot pass while Metrix.Bar itself goes through an HTTP/SOCKS system proxy; it shows ✕ unless a TUN/VPN setup takes over.

## Credits

Diagnosis logic and layout are ported from [ByteValley/NetTool](https://github.com/ByteValley/NetTool) — the original Scripting widget ["网络诊断雷达"](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FByteValley%2FNetTool%2Fraw%2Fmain%2FScripting%2FRelease%2F%E7%BD%91%E7%BB%9C%E8%AF%8A%E6%96%AD%E9%9B%B7%E8%BE%BE.scripting%22%5D). Not affiliated with any of the listed services.

[Apache-2.0](LICENSE)
