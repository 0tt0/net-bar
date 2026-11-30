# Net Bar（网络诊断雷达）

把 Scripting 小组件 [ByteValley/NetTool「网络诊断雷达」](https://github.com/ByteValley/NetTool) 搬到 [Metrix.Bar](https://metrix.bar) 菜单栏：出口 IP 纯净度、代理 / 直连延迟、QUIC、12 个流媒体与 AI 服务可用性，一张图看完。看板 / 系统小组件 / 刘海三个界面全部原生组件实现。[English](README.md)

## 安装

打开链接下载后双击文件，Metrix.Bar 会直接导入 `.bar`。

- [`net.bar`](net.bar)

## 你会得到

- **看板**（菜单栏弹出，640 DIP）：顶栏「当前策略 · 时间」；**本地网络**卡（运营商、归属地、内网 IP、直连延迟、IPv4/IPv6、DNS）；**当前代理**卡（出口节点或城市、ISP、纯净评分环、延迟、NAT、UDP/QUIC、协议，悬停显示出口 IP）；**流媒体解锁** / **AI 解锁检测** 双网格（品牌 favicon）；底部 ISP · 属性类型 · 纯净评分 · 风险等级。配色沿用原版深浅两套色板。
- **系统小组件** 小 / 中 / 大三种尺寸：评分、风险、IP、双延迟、服务计数，大号含 12 个服务完整列表。
- **刘海**：岛内雷达图标 + 纯净分；悬停 / 点击展开为带进度条的详情。
- **托盘**：`JP 70`（出口国 + 纯净分），悬停显示摘要。
- 点击出口 IP 复制；「隐藏 / 显示」切换打码并记住；内网 IP 同样点击复制。
- 每 15 分钟自动诊断；网络切换、面板打开且数据过期、托盘菜单「立即诊断」或 ⌘R 都会重测。失败保留上次结果，上次结果也会跨重启保留。

![深色模式下的 Net Bar 看板](screenshot.webp)

## 设置项

| 设置 | 说明 |
| --- | --- |
| 配色 | 跟随宿主深浅色，或强制浅色 / 深色 |
| IP 打码 | 出口 IP 默认打码的开关；面板上的「隐藏 / 显示」会覆盖它 |
| 远程快照地址 | 可选。Surge 版「网络诊断雷达」脚本 SYNC 出去的 JSON，填了优先读它（可按策略组分别打点） |
| Surge HTTP API + x-key | 可选。实时读取出站模式、当前节点与协议 |

## 工作原理

- 出口信息合并 ip-api / ipwho.is / ipapi.is / ipinfo 四源，评分与风险算法与原脚本一致；`myip.ipip.net` / `ip.3322.net` 判断国内运营商与归属地。
- 服务可用性沿用原脚本规则：HTTP 状态码 < 500 即可用（含 3xx；不跟随重定向，因此无需额外权限）。
- 内网 IP 来自 `metrics.net.interfaces`（`en0` 视为 Wi‑Fi）。macOS 上读不到网关与 DNS 服务器地址，因此显示内网 IP，DNS 固定显示「系统」——与原 Scripting 版一致。
- 当 Metrix.Bar 本身走 HTTP/SOCKS 系统代理时 QUIC 必然为 ✕，只有 TUN / VPN 类接管时才有意义。

## 开发

`.bar` 是构建产物——源码在 `src/`，用 esbuild 打包。第三方库不落库，运行时从 [esm.sh](https://esm.sh) 引入：`htm` 写组件树、`lucide` 出 UI 图标、`dayjs` 做时间格式化、`p-limit` 管并发池。因此 Worker 需要 `.bar` 里声明的 `https://esm.sh` 网络授权。

品牌 favicon 与国家旗帜是远程 Iconify 图标：按图标集批量请求一次 `api.iconify.design`，缓存到 `localStorage`，再以 data URI 渲染——这样只接受内联 SVG 的系统小组件也能显示同一套图标。

```sh
pnpm install  # esbuild（开发依赖）
pnpm build    # 把 src/ 打包成 net.bar
pnpm check    # 校验仓库内的 .bar：XML、脚本语法、构建新鲜度
```

## 来源与许可

诊断逻辑与排版移植自 [ByteValley/NetTool](https://github.com/ByteValley/NetTool)，即 Scripting 小组件[「网络诊断雷达」](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FByteValley%2FNetTool%2Fraw%2Fmain%2FScripting%2FRelease%2F%E7%BD%91%E7%BB%9C%E8%AF%8A%E6%96%AD%E9%9B%B7%E8%BE%BE.scripting%22%5D)。与所列任何服务均无关联。

[Apache-2.0](LICENSE)
