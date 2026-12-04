# AGENTS.md

给接手这个仓库的 agent / 开发者看的实现说明。使用者文档见 [README](README.md)。

## 架构

```
src/
├─ main.js        Worker 入口：scheduled / render / event
├─ store.js       状态与四个状态机（fetch / mask / icons / alerts）
├─ alerts.js      阈值告警：基线快照 + 只在变化时发通知
├─ net.js         取数：ofetch + p-limit + ufo
├─ format.js      文本归一（纯函数，无状态）
├─ icons.js       lucide 内联图标 + Iconify 远程图标缓存
├─ constants.js   尺寸、阈值、探测目标
├─ i18n.js        中英文案（键名即中文原文）
├─ time.js        dayjs 格式化
└─ ui/
   ├─ theme.js    色板 + 原子组件（htm 模板）
   ├─ panel.js    看板（顶栏 / 两张卡片 / 两个服务卡 / 指标条）
   ├─ widget.js   系统小组件（small / medium / large）
   └─ notch.js    刘海（compact / minimal / expanded）
```

依赖方向单向：`ui/* → ui/theme → store / icons → net / format → constants`。`net.js` 不引用任何 UI，`format.js` 不引用状态。

## 数据来源与口径

- **出口信息**合并 ip-api、ipwho.is、ipapi.is、ipinfo 四家；评分、纯净度与风控规则照原 Scripting 脚本，不自己发挥。对不上的字段以能返回的那家为准。
- **服务可用性**：目标服务 HTTP 状态码 **< 500 记为可用**（3xx 也算，`redirect: "manual"`）。连不上记不可用，与「服务挂了」分开显示。
- **延迟**：HTTP 延迟之外单独测一次真实 **TLS 握手**；**DNS** 对比系统解析与 `1.1.1.1:53`，同时比较 A 记录是否一致——不一致可能是 CDN 调度，不能据此断言投毒。
- **QUIC / HTTP3**：HTTP/3 信号取自 `cdn-cgi/trace`；UDP 443 只能发未知版本长头包等回包，回包说明「未被封」，静默不代表被封（详解见下节）。
- **网关与 DNS 服务器地址**在 macOS 上读不到，卡片以内网 IP + 固定「系统」标签代替。

## 状态机

全部集中在 `store.js`，都是显式字段，不要新增隐式布尔。

| 机器 | 字段 | 状态 | 说明 |
| --- | --- | --- | --- |
| fetch | `status` | `idle` / `loading` / `ready` / `error` | `inflight` Promise 去重；失败保留 `snap` 并把 `status` 置 `error` |
| phase | 派生 | `ready` / `loading` / `problem` | 有 `snap` 就是 ready（错误降级为横幅），没有才整屏 loading / problem |
| mask | `masked` | `true` / `false` | 出口 IP 打码，localStorage 持久化；`inputs.maskIP` 只做初值 |
| icons | `icons` | 命中 / 未命中 | Iconify SVG 缓存，按图标集批量拉取 |
| alerts | localStorage `net.alert.v1` | 基线 / 当前 | 整轮成败、纯净分档位、HTTP/3 信号、服务可用性；只在变化时通知 |

## 依赖策略

第三方库**运行时**从 esm.sh 引入，不落库（`.bar` 里保持 `import` 语句，构建时 `external: ["https://*"]`）。当前用到：`htm`、`lucide`、`dayjs`、`p-limit`、`ofetch`、`destr`、`ufo`。

实测不可用的，别再加回来：

| 包 | 结果 |
| --- | --- |
| `es-toolkit` | 主包 15s 预算内加载不完；子路径 `es-toolkit/chunk` 返回 404 |
| `date-fns` | 冷启动 6.2s（按子路径导入 `formatDistanceToNow`），会吃掉整个 hook 预算 |

宿主的套接字模块（`cloudflare:sockets`、`node:dgram`）只能**用变量做 specifier 动态 import**：写成字面量时 esbuild 会因为解析不到而构建失败，所以 `net.js` 里统一走 `hostModule()` 包一层，拿到 null 就降级。

## 构建与校验

```sh
pnpm install
pnpm build      # src/ → net.bar
pnpm check      # XML、脚本语法、与 src/ 构建一致
```

- `pnpm-workspace.yaml` 的 `allowBuilds: esbuild` 是 pnpm 12 的构建脚本授权；`package.json` 里的 `pnpm.onlyBuiltDependencies` 在 pnpm 12 已被忽略（实测打 WARN），不要再往 package.json 里加。

## 宿主能力边界（都是实测踩出来的）

- **没有 shell**：读不到 `/etc/resolv.conf`（macOS 上是空壳）和 DHCP 租约，网关与 DNS 服务器地址不可得。卡片显示内网 IP，DNS 固定显示「系统」。
- **DNS 要声明三样才有**：`apis="dns"` + `<dns name="域名" />`（系统解析）+ `<dns name="域名" server="1.1.1.1:53" />`（指定服务器）。`$metrix.dns.lookup / resolve / reverse` 都按 (name, server) 授权；宿主没有时 `net.js` 返回 null，面板显示「不可用」，不要当成失败。
- **套接字只按清单放行**：`<network origin="tls://host:443" />` / `udp://host:port` 与 `src/constants.js` 的 `TLS_TARGETS` / `UDP_TARGETS` 一一对应，由 `build.mjs` 生成并审计，不许通配。拨号 10s、每 Worker 4 连接，`udp://` 只走 DIRECT（代理下宿主直接报 UDP unavailable）。QUIC 握手做不了（crypto 只有 digest/HMAC），UDP 443 只能发未知版本长头包等回包，属于**近似**。
- **Iconify 名会走宿主代理**（`api.unisvg.com`），偶发 403。所以品牌与国旗改成自己拉 `api.iconify.design` 的批量接口（单图端点会 429），缓存进 localStorage，用 `Image` + data URI 渲染。
- **自定义请求头会炸**：带 `User-Agent` / `Cache-Control` 的 fetch 直接抛错，只能传 `Accept`。
- **fetch 并发上限 4**：超出的排队，所以超时计时必须从拿到槽位后开始（`p-limit` 包住整个请求）。
- **`Progress` 用 `textColor` 着色**，`color` 是不存在的属性。
- **系统小组件只接受内联 SVG**：`Icon` 只认 `svg`，`Image` 用 `src` + data URI；不接受 `tw`、回调、`grow`、`height` 等面板属性。
- **htm 里 `undefined` 会被当成属性值**：条件属性用 `...${{ k: v }}` 展开，不要写 `: undefined`。
- **通知要 tag + group**：`new Notification(title, { tag, group: "net-radar" })`，同 tag 会互相替换，正好用来去重。
- **`panel.screenshot` 默认给 Blob**（`output:"file"` 才给路径）；另存走 `showSaveDialog` → `writeFile` → `showItemInFolder`，路径必须由对话框授权。
- **`redirect: "manual"`** 让 3xx 也算可达（与原脚本「状态码 < 500 即用」一致），同时避免跟随跨域重定向逐层消耗网络权限。

## 面板布局

两张卡片逐格对应，改一边记得改另一边：

| 行 | 本地网络 | 当前代理 |
| --- | --- | --- |
| 1 | 公网 IP（直连出口，可复制） | 出口 IP（可复制 + 隐藏/显示） |
| 1 | 直连延迟 | 延迟 |
| 2 | 内网 IP（可复制） | TLS 握手 |
| 2 | IPv4 / IPv6 | NAT |
| 3 | DNS（系统 / 公共） | UDP 443（近似） |
| 3 | A 记录是否一致 | HTTP/3 信号 |
| 4 | 一致/不一致的说明文案 | 协议 |

## 截图

`docs/` 里的图都由本地 API 真实渲染产生，不是手绘：

```sh
# 面板（/v0/check，带 PNG）
POST /v0/check  {"source": "...", "scheduled": true, "screenshot": {"theme":"dark","width":528,"height":760,"scale":2}}

# 小组件 / 刘海：本地 API 截不到，把对应树注入 panel 再截
```

面板内容高度按需自适应，截图后要裁掉底部空白再进 README。

## 配色

`src/ui/theme.js` 的 PALETTE 是浅/深两列，深色列按 WCAG AA 校过（面板里大量 9pt 标签）：

- 小字用 `dim`：深色 #9A9AA3（卡片上 4.55:1）、浅色 #6E6E76（5.05:1）
- 状态色深色列取红 #FF6B60 / 蓝 #4C9FFF / 紫 #CE87FF，均在卡片上 ≥4.5:1
- `window` 深色 #26262C 比卡片 #32323A 更暗，卡片与底靠 1.18:1 的明度差 + 12% 白描边分层
- 改色板后请重算对比度，不要低于上述数值
