# Net Bar

**English** · [简体中文](README.zh-CN.md)

Exit IP purity, proxy and direct latency, QUIC, and the availability of 12 streaming and AI services — in your menu bar, notch and desktop widget.

<img src="docs/panel-en-light.webp" width="560" alt="The panel: local network and proxy cards, streaming and AI service grids, ISP and purity in the footer">

A [Metrix.Bar](https://metrix.bar) dashboard rebuilt from the Scripting widget「网络诊断雷达」: same data sources and scoring rules, with the interface rebuilt out of Metrix.Bar's native components.

## Install

Open the link, then open the downloaded file — Metrix.Bar imports `.bar` dashboards directly.

- [`net.bar`](net.bar)

## Three surfaces

**Panel** — policy in the header; local network (public IP, LAN IP, direct latency, IPv4/IPv6, DNS) on the left, proxy (exit IP, latency, NAT, UDP/QUIC, protocol) on the right, the two cards lining up field by field with both IPs on the same row; streaming and AI service grids below; ISP, IP type, purity and risk in the footer.

**Notch** — radar icon and purity score in the island; hover or click for the meters.

![Notch](docs/notch-expanded.webp)

**Widget** — small, medium and large; the large size lists all 12 services.

![Widget](docs/widget-medium.webp)

## Using it

- **Click the exit IP to copy it.** The Hide / Show control next to it toggles masking and remembers your choice; the LAN IP copies on click too.
- It diagnoses every 15 minutes, on network changes, when you open the panel with stale data, and on demand from the tray menu or `⌘R`.
- A failed run keeps the previous result and says so.
- Change notifications fire only on real state changes (purity band drop, HTTP/3 signal lost, a service going down, a failed run) and say it when things recover.
- The header exports the panel as a PNG or the whole diagnosis as JSON.

## Settings

| Setting | |
| --- | --- |
| Appearance | Follow the host, or force light / dark |
| Mask IP | Default for hiding the exit IP (the panel toggle wins) |
| Remote snapshot URL | Optional. JSON synced by the Surge edition of the radar; replaces the local diagnosis with per-policy results |
| Surge HTTP API + x-key | Optional. Live outbound mode, current node and protocol |

## Privacy

- **Nothing is sent to us.** The dashboard talks only to the public IP-info providers, the services it checks, and (if you configure it) your own Surge endpoint.
- **Your IPs stay on your machine** unless you turn masking off or export a diagnosis yourself.
- **No account, no telemetry.** There is nothing to sign in to.

## Good to know

- QUIC is an approximation: UDP 443 is probed with an unknown-version QUIC packet, and silence may just be a quiet server. UDP also always fails while Metrix.Bar itself goes through an HTTP/SOCKS system proxy — a TUN/VPN setup is needed for it to mean anything.
- Gateway and DNS server addresses are not readable on macOS, so the card shows the LAN IP and a fixed "System" DNS label.
- A DNS record mismatch can be CDN steering rather than poisoning — the panel reports the difference, not a verdict.
- Data sources, scoring rules and the host limits behind each number are documented in [AGENTS.md](AGENTS.md).

## Credits

Diagnosis logic and layout are ported from [ByteValley/NetTool](https://github.com/ByteValley/NetTool) — the original Scripting widget ["网络诊断雷达"](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FByteValley%2FNetTool%2Fraw%2Fmain%2FScripting%2FRelease%2F%E7%BD%91%E7%BB%9C%E8%AF%8A%E6%96%AD%E9%9B%B7%E8%BE%BE.scripting%22%5D). Not affiliated with any of the listed services.

[Apache-2.0](LICENSE)
