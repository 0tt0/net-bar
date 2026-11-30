# AGENTS.md

给接手这个仓库的 agent / 开发者看的实现说明。使用者文档见 [README](README.md)。

## 架构

```
src/
├─ main.js        Worker 入口：scheduled / render / event
├─ store.js       状态与三个状态机（fetch / mask / icons）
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

## 状态机

全部集中在 `store.js`，都是显式字段，不要新增隐式布尔。

| 机器 | 字段 | 状态 | 说明 |
| --- | --- | --- | --- |
| fetch | `status` | `idle` / `loading` / `ready` / `error` | `inflight` Promise 去重；失败保留 `snap` 并把 `status` 置 `error` |
| phase | 派生 | `ready` / `loading` / `problem` | 有 `snap` 就是 ready（错误降级为横幅），没有才整屏 loading / problem |
| mask | `masked` | `true` / `false` | 出口 IP 打码，localStorage 持久化；`inputs.maskIP` 只做初值 |
| icons | `icons` | 命中 / 未命中 | Iconify SVG 缓存，按图标集批量拉取 |

## 依赖策略

第三方库**运行时**从 esm.sh 引入，不落库（`.bar` 里保持 `import` 语句，构建时 `external: ["https://*"]`）。当前用到：`htm`、`lucide`、`dayjs`、`p-limit`、`ofetch`、`destr`、`ufo`。

实测不可用的，别再加回来：

| 包 | 结果 |
| --- | --- |
| `es-toolkit` | 主包 15s 预算内加载不完；子路径 `es-toolkit/chunk` 返回 404 |
| `date-fns` | 冷启动 6.2s（按子路径导入 `formatDistanceToNow`），会吃掉整个 hook 预算 |

## 构建与校验

```sh
pnpm install
pnpm build      # src/ → net.bar
pnpm check      # XML、脚本语法、与 src/ 构建一致
```

## 宿主能力边界（都是实测踩出来的）

- **没有 shell**：读不到 `/etc/resolv.conf`（macOS 上是空壳）和 DHCP 租约，网关与 DNS 服务器地址不可得。卡片显示内网 IP，DNS 固定显示「系统」。
- **`$metrix.dns` 在本版宿主不可用**：即使照官方 uping 的写法声明 `<dns>` 与 `apis="dns"`，`caniuse("dns")` 仍是 false。不要再尝试用它探测 DNS 出口。
- **Iconify 名会走宿主代理**（`api.unisvg.com`），偶发 403。所以品牌与国旗改成自己拉 `api.iconify.design` 的批量接口（单图端点会 429），缓存进 localStorage，用 `Image` + data URI 渲染。
- **自定义请求头会炸**：带 `User-Agent` / `Cache-Control` 的 fetch 直接抛错，只能传 `Accept`。
- **fetch 并发上限 4**：超出的排队，所以超时计时必须从拿到槽位后开始（`p-limit` 包住整个请求）。
- **`Progress` 用 `textColor` 着色**，`color` 是不存在的属性。
- **系统小组件只接受内联 SVG**：`Icon` 只认 `svg`，`Image` 用 `src` + data URI；不接受 `tw`、回调、`grow`、`height` 等面板属性。
- **htm 里 `undefined` 会被当成属性值**：条件属性用 `...${{ k: v }}` 展开，不要写 `: undefined`。
- **`redirect: "manual"`** 让 3xx 也算可达（与原脚本「状态码 < 500 即用」一致），同时避免跟随跨域重定向逐层消耗网络权限。

## 面板布局

两张卡片逐格对应，改一边记得改另一边：

| 行 | 本地网络 | 当前代理 |
| --- | --- | --- |
| 1 | 公网 IP（直连出口，可复制） | 出口 IP（可复制 + 隐藏/显示） |
| 1 | 直连延迟 | 延迟 |
| 2 | 内网 IP（可复制） | NAT |
| 2 | IPv4 / IPv6 | UDP / QUIC |
| 3 | DNS | 协议 |

## 截图

`screens/` 里的图都由本地 API 真实渲染产生，不是手绘：

```sh
# 面板（/v0/check，带 PNG）
POST /v0/check  {"source": "...", "scheduled": true, "screenshot": {"theme":"dark","width":528,"height":760,"scale":2}}

# 小组件 / 刘海：本地 API 截不到，把对应树注入 panel 再截
```

面板内容高度按需自适应，截图后要裁掉底部空白再进 README。
