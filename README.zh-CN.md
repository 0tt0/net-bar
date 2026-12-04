# 网络诊断雷达 Net Bar

[English](README.md) · **简体中文**

出口 IP 纯净度、代理与直连延迟、QUIC，以及 12 个流媒体与 AI 服务是否可用——都在菜单栏、刘海和桌面小组件里。

<img src="docs/panel-zh-dark.webp" width="560" alt="看板：本机网络与代理两张卡、流媒体与 AI 服务网格、页脚的运营商与纯净度">

[Metrix.Bar](https://metrix.bar) 看板，从 Scripting 小组件「网络诊断雷达」改写：数据来源与评分规则不变，界面用 Metrix.Bar 的原生组件重新搭。

## 安装

打开下面的链接，再打开下载到的文件即可——Metrix.Bar 能直接导入 `.bar` 看板。

- [`net.bar`](net.bar)

## 三个表面

**看板**——页眉是策略；左边本机网络（公网 IP、内网 IP、直连延迟、IPv4/IPv6、DNS），右边代理（出口 IP、延迟、NAT、UDP/QUIC、协议），两张卡逐字段对齐、两个 IP 在同一行；下面是流媒体与 AI 服务网格；页脚是运营商、IP 类型、纯净度与风险。

**刘海**——岛里是雷达图标与纯净度分数，悬停或点击展开各项读数。

![刘海](docs/notch-expanded.webp)

**小组件**——小、中、大三档，大号会列出全部 12 个服务。

![小组件](docs/widget-medium.webp)

## 怎么用

- **点出口 IP 即可复制。** 旁边的隐藏/显示开关记住你的选择；内网 IP 也是点一下就复制。
- 每 15 分钟诊断一次；网络变化时、打开面板且数据过期时、以及从托盘菜单或 `⌘R` 手动触发时也会诊断。
- 某次诊断失败会保留上一次结果并明确提示。
- 变化通知只在真的发生变化时发（纯净度档位下降、HTTP/3 信号丢失、某服务不可用、诊断失败），恢复时也会说明。
- 页眉可以把面板导出成 PNG，或把整份诊断导出成 JSON。

## 设置

| 设置项 | 说明 |
| --- | --- |
| 外观 | 跟随宿主，或强制浅色 / 深色 |
| IP 打码 | 隐藏出口 IP 的默认值（面板里的开关优先） |
| 远程快照 URL | 可选。Surge 版雷达同步出来的 JSON，用分策略结果替代本机诊断 |
| Surge HTTP API + x-key | 可选。拿到实时出站模式、当前节点与协议 |

## 隐私

- **不向我们发送任何东西。** 看板只访问公开的 IP 信息源、它要检测的那些服务，以及你自己配置的 Surge 端点。
- **IP 只留在本机**，除非你手动关掉打码或自己导出诊断结果。
- **不用账号，没有埋点。**

## 注意事项

- QUIC 只是近似判断：UDP 443 发的是未知版本 QUIC 包，没有回包也可能只是服务器安静。另外，Metrix.Bar 走 HTTP/SOCKS 系统代理时 UDP 必然失败，需要 TUN/VPN 环境这个数字才有意义。
- macOS 上读不到网关与 DNS 服务器地址，卡片用内网 IP 加固定的「系统」DNS 标签代替。
- DNS 记录不一致可能是 CDN 调度而不是投毒——面板只报差异，不下结论。
- 每个数字背后的数据来源、评分规则与宿主限制都写在 [AGENTS.md](AGENTS.md) 里。

## 来源

诊断逻辑与布局移植自 [ByteValley/NetTool](https://github.com/ByteValley/NetTool)——即原 Scripting 小组件[「网络诊断雷达」](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FByteValley%2FNetTool%2Fraw%2Fmain%2FScripting%2FRelease%2F%E7%BD%91%E7%BB%9C%E8%AF%8A%E6%96%AD%E9%9B%B7%E8%BE%BE.scripting%22%5D)。与所列的任何服务均无关联。

[Apache-2.0](LICENSE)
