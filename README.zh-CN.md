# Net Bar（网络诊断雷达）

[English](README.md) · **简体中文**

出口 IP 的纯净度、代理与直连延迟、QUIC、12 个流媒体与 AI 服务的可用性，一眼看完。装在你的菜单栏、刘海和桌面小组件里。

数据来源与判定规则移植自 Scripting 小组件「网络诊断雷达」，界面按 Metrix.Bar 的原生组件重做。

## 安装

下载后双击，Metrix.Bar 会直接导入。

- [`net.bar`](net.bar)

## 三套界面

**看板**：顶栏给出当前策略；左卡是本地网络（公网 IP、内网 IP、直连延迟、IPv4/IPv6、DNS），右卡是当前代理（出口 IP、延迟、NAT、UDP/QUIC、协议）；两张卡的字段逐格对应，两个 IP 在同一行；下面是流媒体与 AI 两个服务网格，底部一条 ISP / 属性类型 / 纯净评分 / 风险等级。

![看板](screens/panel-zh-dark.webp)

**刘海**：岛内是雷达图标 + 纯净分，悬停或点击展开为带进度条的明细。

![刘海](screens/notch-expanded.webp)

**系统小组件**：小 / 中 / 大三档，大号带 12 个服务的完整列表。

![小组件](screens/widget-medium.webp)

## 用起来

- **点出口 IP 复制**，右侧「隐藏 / 显示」切换打码，选择会记住。
- 内网 IP 同样点击复制。
- 每 15 分钟自动诊断；换网络、打开面板时数据过期、或点托盘菜单「立即诊断」（⌘R）都会重测。
- 诊断失败时保留上一次结果，并提示是旧数据。

## 设置

| 项 | 说明 |
| --- | --- |
| 配色 | 跟随宿主，或强制浅色 / 深色 |
| IP 打码 | 出口 IP 默认是否打码（面板上的切换优先） |
| 远程快照地址 | 可选。填 Surge 版脚本 SYNC 出来的 JSON，优先读它（可按策略组分别打点） |
| Surge HTTP API + x-key | 可选。读出站模式、当前节点与协议 |

## 数据与限制

- 出口信息合并 ip-api、ipwho.is、ipapi.is、ipinfo 四源，评分与风险算法与原脚本一致。
- 服务可用性沿用原脚本规则：HTTP 状态码 < 500 即算可用。
- macOS 上读不到网关和 DNS 服务器地址，卡片显示内网 IP，DNS 显示「系统」。
- Metrix.Bar 自己走 HTTP/SOCKS 系统代理时，QUIC 必然不通（显示 ✕）；只有 TUN / VPN 类接管时才有意义。

## 致谢

诊断逻辑与排版移植自 [ByteValley/NetTool](https://github.com/ByteValley/NetTool) 的 Scripting 小组件[「网络诊断雷达」](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FByteValley%2FNetTool%2Fraw%2Fmain%2FScripting%2FRelease%2F%E7%BD%91%E7%BB%9C%E8%AF%8A%E6%96%AD%E9%9B%B7%E8%BE%BE.scripting%22%5D)。与所列任何服务均无关联。

[Apache-2.0](LICENSE)
