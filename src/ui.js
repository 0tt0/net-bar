// 看板面板：按原 Scripting 大号小组件还原，不套着色图标块——图标就是图标。
// 组件树用 htm 模板书写；交互：出口 IP 点击复制、「隐藏 / 显示」切换打码；内网 IP 点击复制；⌘R 刷新。

import { PAD, TITLE, W } from "./constants.js";
import { NET_ICON } from "./icon.js";
import { html, Icon, Remote, TX, latencyColor, riskColor, scoreColor } from "./kit.js";
import { brandOf, brandTile } from "./icon.js";
import { flagIcon, maskIP, prettyName, shortArea, shortIsp } from "./api.js";
import { t } from "./i18n.js";
import { copyText, isMasked, launchRefresh, phase, state, toggleMask } from "./state.js";

/** 色板：[浅色, 深色]，与原脚本 adaptive() 一致 */
const P = {
  window: ["#FAFAFC", "#2F2F36"],
  card: ["#FFFFFF", "#35353A"],
  line: ["#3C3C4329", "#FFFFFF12"],
  text: ["#1C1C1E", "#F5F5F7"],
  sub: ["#5D5D66", "#A6A6AE"],
  dim: ["#82828A", "#7B7B84"],
  green: ["#16803C", "#32D74B"],
  amber: ["#A15C00", "#FF9F0A"],
  red: ["#D72638", "#FF453A"],
  blue: ["#0066CC", "#0A84FF"],
  purple: ["#7C3AED", "#BF5AF2"],
  teal: ["#007E8A", "#40CBE0"],
  subtle: ["#3C3C4312", "#FFFFFF14"],
  blueTint: ["#0066CC1A", "#0A84FF29"],
  greenTint: ["#16803C1A", "#32D74B29"],
  redTint: ["#D7263A1A", "#FF453A29"],
  ringTrack: ["#3C3C4329", "#FFFFFF24"],
  footer: ["#3C3C430A", "#00000029"],
};
const c = name => P[name][state.isDark ? 1 : 0];

// 原子组件 -------------------------------------------------------------

const Tag = (text, color, bg) => html`
  <Box padding=${[2, 6]} radius=${5} background=${bg || c("subtle")} shrink=${0}>
    ${TX(text, { fontSize: 9, fontWeight: 600, singleLine: true, textColor: color || c("sub")})}
  </Box>`;

const card = children => html`<Box background=${c("card")} border=${[1, c("line")]} radius=${12} padding=${12} gap=${6} grow=${1} basis=${0} minWidth=${0}>${children}</Box>`;

const cardTitle = (icon, color, text, tag, tagColor, tagBg) => html`
  <Row gap=${5} alignItems="center" fillWidth>
    ${Icon(icon, 11, color)}
    ${TX(text, { fontSize: 12, fontWeight: 600, singleLine: true })}
    <Spacer />
    ${Tag(tag, tagColor, tagBg)}
  </Row>`;

const Mini = (label, value, color) => html`
  <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
    ${TX(label, { fontSize: 9, textColor: c("dim"), singleLine: true })}
    ${TX(value, { fontSize: 10.5, fontWeight: 600, singleLine: true, textColor: color || c("text") })}
  </Column>`;

/** 国旗：Iconify 远程图标，外圈细描边让白底国旗（日本等）在浅色卡片上也可见 */
const Flag = (name, w = 13, h = 10) => html`<Box border=${[1, c("line")]} radius=${2} shrink=${0}>${Remote(name, w, h)}</Box>`;

/** 可点击复制的文本：悬停有底色，点一下复制 */
const Copyable = (text, props) => TX(text, {
  fontSize: 10.5, fontWeight: 600, fontFeatures: "tnum", singleLine: true, textColor: c("text"),
  padding: [1, 4], margin: [-1, -4], radius: 4, cursor: "pointer", tooltip: t("点击复制"),
  hover: { background: c("subtle") }, onClick: () => { void copyText(text); }, ...props,
});

// 1. 顶栏
function Header() {
  const mode = (state.surge && state.surge.mode) || t("默认规则");
  return html`
    <Column fillWidth shrink=${0}>
      <Row gap=${10} alignItems="center" fillWidth padding=${[16, PAD, 14, PAD]}>
        ${Icon("activity", 20, c("blue"))}
        <Column gap=${3}>
          <Row gap=${6} alignItems="center">
            ${TX(t("标题"), { fontSize: 16, fontWeight: 700, singleLine: true })}
            ${Tag("PRO", c("blue"), c("blueTint"))}
          </Row>
          ${TX(t("托盘副标题"), { fontSize: 9, textColor: c("dim"), singleLine: true })}
        </Column>
        <Spacer />
        <Row gap=${8} alignItems="center">
          ${Icon("crosshair", 11, c("dim"))}
          <Column gap=${1}>
            ${TX(t("当前策略"), { fontSize: 9, textColor: c("dim"), singleLine: true })}
            ${TX(mode, { fontSize: 10.5, fontWeight: 600, singleLine: true, maxWidth: 100 })}
          </Column>
        </Row>
      </Row>
      <Box height=${1} background=${c("line")} fillWidth />
    </Column>`;
}

// 2. 本地网络
const netLabel = net => ({ WiFi: t("WiFi"), 以太网: t("以太网"), 蜂窝网络: t("蜂窝网络"), VPN: t("VPN"), 其他网络: t("其他网络") }[net] || t("未知网络"));

function LocalCard() {
  const s = state.snap, L = s.local, e = s.exit;
  const connected = !!(L.ip || L.pubIp || e.ip);
  const carrier = /^[\w.-]+\.[a-z]{2,}$/i.test(L.carrier || "") ? "" : L.carrier;
  const flag = /中国/.test(L.area || "") ? flagIcon("CN") : "";
  return card(html`
    ${cardTitle("wifi", c("blue"), t("本地网络"), connected ? t("已连接") : t("离线"), connected ? c("green") : c("red"), connected ? c("greenTint") : c("redTint"))}
    <Row gap=${8} alignItems="center" fillWidth padding=${[6, 0, 8, 0]}>
      ${Icon(L.vpn ? "waypoints" : "wifi", 18, c("blue"))}
      <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
        ${TX(carrier || netLabel(L.net), { fontSize: 13, fontWeight: 600, singleLine: true })}
        <Row gap=${4} alignItems="center">
          ${flag ? Flag(flag) : null}
          ${TX(shortArea(L.area), { fontSize: 9, textColor: c("sub"), singleLine: true })}
        </Row>
      </Column>
    </Row>
    <Row gap=${8} fillWidth>
      <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
        ${TX(t("内网IP"), { fontSize: 9, textColor: c("dim"), singleLine: true })}
        ${L.ip ? Copyable(L.ip) : TX("—", { fontSize: 10.5, fontWeight: 600, textColor: c("dim") })}
      </Column>
      ${Mini(t("直连延迟"), s.lat.local ? s.lat.local + "ms" : t("超时"), latencyColor(s.lat.local))}
    </Row>
    <Row gap=${8} fillWidth>
      ${Mini(t("IPv4/IPv6"), `${L.ip ? "✓" : "✕"} / ${L.v6 ? "✓" : "✕"}`, L.v6 ? c("green") : c("sub"))}
      ${Mini(t("DNS"), t("系统"))}
    </Row>`);
}

// 3. 当前代理（出口）
function ProxyCard(env) {
  const s = state.snap, e = s.exit, L = s.local;
  const ok = !!e.ip;
  const score = Math.max(0, Math.min(100, e.purity || 0));
  const node = prettyName((state.surge && state.surge.node) || e.city || e.country) || t("未识别");
  const flag = flagIcon(e.cc || e.country);
  const protocol = (state.surge && state.surge.protocol) || "";
  const col = scoreColor(score), p = score / 100;
  const masked = isMasked(env);
  const ip = e.ip ? (masked ? maskIP(e.ip) : e.ip) : "";
  // 评分环：conicGradient 从 12 点顺时针铺 score%，中心用卡片底色挖洞（同心圆不是嵌套卡片）
  // deslop-ignore-next-line 31
  const ring = html`
    <Box width=${44} height=${44} radius=${9999} center shrink=${0}
         conicGradient=${{ stops: [{ color: col, at: 0 }, { color: col, at: p }, { color: c("ringTrack"), at: p }, { color: c("ringTrack"), at: 1 }] }}>
      <Box width=${34} height=${34} radius=${9999} center background=${c("card")}>
        <Column gap=${0} center>
          ${TX(String(score), { fontSize: 13, fontWeight: 700, singleLine: true, textColor: col })}
          ${TX(t("纯净"), { fontSize: 7, textColor: c("dim"), singleLine: true })}
        </Column>
      </Box>
    </Box>`;
  return card(html`
    ${cardTitle("waypoints", c("purple"), t("当前代理"), ok ? t("连接正常") : t("无出口"), ok ? c("green") : c("red"), ok ? c("greenTint") : c("redTint"))}
    <Row gap=${8} alignItems="center" fillWidth padding=${[6, 0, 8, 0]}>
      ${Icon("waypoints", 18, c("purple"))}
      <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
        <Row gap=${4} alignItems="center">
          ${flag ? Flag(flag) : null}
          ${TX(node, { fontSize: 13, fontWeight: 600, singleLine: true })}
        </Row>
        ${TX(shortIsp(e.isp), { fontSize: 9, textColor: c("sub"), singleLine: true })}
      </Column>
      <Spacer />
      ${ring}
    </Row>
    <Row gap=${8} fillWidth>
      ${Mini(t("延迟"), s.lat.proxy ? s.lat.proxy + "ms" : t("超时"), latencyColor(s.lat.proxy))}
      ${Mini("NAT", L.nat ? t(L.nat) : "—", L.nat === "Open" ? c("green") : c("amber"))}
    </Row>
    <Row gap=${8} fillWidth>
      ${Mini(t("UDP/QUIC"), s.quic.ok ? "✓ / ✓" : "✕ / ✕", s.quic.ok ? c("green") : c("amber"))}
      ${Mini(t("协议"), protocol ? protocol.slice(0, 8) : "—", protocol ? c("teal") : c("dim"))}
    </Row>
    <Row gap=${6} alignItems="center" fillWidth padding=${[4, 0, 0, 0]}>
      ${TX(t("IP"), { fontSize: 9, textColor: c("dim"), singleLine: true })}
      ${ip ? Copyable(ip) : TX("—", { fontSize: 10.5, fontWeight: 600, textColor: c("dim") })}
      <Spacer />
      ${ip ? TX(masked ? t("显示") : t("隐藏"), {
        fontSize: 9, textColor: c("dim"), singleLine: true, cursor: "pointer", shrink: 0,
        padding: [1, 4], margin: [-1, -4], radius: 4, hover: { background: c("subtle"), textColor: c("text") },
        onClick: toggleMask,
      }) : null}
    </Row>`);
}

// 4. 服务卡：流媒体 / AI，2 列 × 3 行
const ServiceItem = svc => {
  const color = svc.ok ? c("green") : c("red");
  const tile = brandTile(svc.id);
  return html`
    <Row gap=${8} alignItems="center" grow=${1} basis=${0} minWidth=${0}>
      <Column width=${tile ? 22 : 16} height=${tile ? 22 : 16} center shrink=${0} radius=${tile ? 4 : 0} background=${tile || c("card")}>
        ${Remote(brandOf(svc.id), 16, 16, { key: "brand-" + svc.id })}
      </Column>
      <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
        ${TX(svc.name, { fontSize: 12, fontWeight: 600, singleLine: true })}
        <Row gap=${3} alignItems="center">
          ${TX(svc.ok ? "✓" : "✕", { fontSize: 9, fontWeight: 700, textColor: color })}
          ${TX(`${svc.cc || "--"} ${svc.ok ? t("可用") : t("失败")}`, { fontSize: 9, textColor: svc.ok ? c("sub") : color, singleLine: true })}
        </Row>
      </Column>
    </Row>`;
};

const ServiceCard = (title, icon, color, items) => {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  const okCount = items.filter(i => i.ok).length;
  return card(html`
    ${cardTitle(icon, color, title, `${okCount}/${items.length}`, okCount === items.length ? c("green") : c("amber"))}
    <Column gap=${6} fillWidth padding=${[8, 0, 4, 0]}>
      ${rows.map((row, i) => html`<Row key=${"r" + i} gap=${10} fillWidth height=${36}>${row.map(ServiceItem)}</Row>`)}
    </Column>`);
};

// 5. 底部指标条
const FooterCell = (icon, color, label, value, valueColor) => html`
  <Row gap=${7} alignItems="center" grow=${1} basis=${0} minWidth=${0}>
    ${Icon(icon, 12, color)}
    <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
      ${TX(label, { fontSize: 9, textColor: c("dim"), singleLine: true })}
      ${TX(value, { fontSize: 10.5, fontWeight: 600, singleLine: true, textColor: valueColor || c("text") })}
    </Column>
  </Row>`;

function Footer() {
  const e = state.snap.exit;
  const kindKey = { "住宅 IP": "住宅IP", "商业机房": "商业机房", "移动网络": "移动网络" }[e.kind] || "未知";
  return html`
    <Row gap=${12} padding=${[12, PAD]} fillWidth background=${c("footer")}>
      ${FooterCell("server", c("blue"), t("ISP/厂商"), shortIsp(e.isp || e.org))}
      ${FooterCell("building-2", c("amber"), t("属性类型"), t(kindKey))}
      ${FooterCell("shield-check", scoreColor(e.purity), t("纯净评分"), t("评分值", e.purity))}
      ${FooterCell("shield-alert", riskColor(e.risk), t("风险等级"), e.risk ? t(e.risk) : t("未知"), riskColor(e.risk))}
    </Row>`;
}

function Problem() {
  return html`
    <Column gap=${10} center padding=${[40, 24]} fillWidth>
      ${Icon("triangle-alert", 24, c("red"))}
      ${TX(t("加载失败"), { fontSize: 14, fontWeight: 600 })}
      ${TX(state.error, { fontSize: 11, textColor: c("sub"), textAlign: "center", maxWidth: 420 })}
      <Button onClick=${launchRefresh}>${t("重试")}</Button>
    </Column>`;
}

function Loading() {
  return html`<Column gap=${10} center padding=${[80, 24]} fillWidth><Spinner />${TX(t("加载中"), { fontSize: 12, textColor: c("sub") })}</Column>`;
}

function Body(env) {
  const p = phase();
  if (p === "problem") return Problem();
  if (p === "loading") return html`<Column gap=${0} fillWidth>${Header()}${Loading()}</Column>`;
  return html`
    <Column gap=${0} fillWidth>
      ${Header()}
      ${state.error ? html`
        <Row gap=${6} padding=${[8, PAD, 0, PAD]} fillWidth alignItems="center">
          ${Icon("triangle-alert", 11, c("red"))}
          ${TX(t("上次失败"), { fontSize: 10, textColor: c("sub"), grow: 1 })}
          <Button onClick=${launchRefresh} padding=${[2, 8]} fontSize=${10}>${t("重试")}</Button>
        </Row>` : null}
      <Column gap=${11} padding=${[13, PAD]} fillWidth shrink=${0}>
        <Row gap=${10} fillWidth alignItems="stretch">${LocalCard()}${ProxyCard(env)}</Row>
        <Row gap=${10} fillWidth alignItems="stretch">
          ${ServiceCard(t("流媒体解锁"), "monitor-play", c("blue"), state.snap.media)}
          ${ServiceCard(t("AI解锁检测"), "sparkles", c("purple"), state.snap.ai)}
        </Row>
      </Column>
      <Box height=${1} background=${c("line")} fillWidth />
      ${Footer()}
    </Column>`;
}

function panelTree(env) {
  return html`<Column width=${W} fontSize=${12} textColor=${c("text")} background=${c("window")} shortcuts=${{ "CmdOrCtrl+R": launchRefresh }}>${Body(env)}</Column>`;
}

// 托盘：雷达图标 + 「出口国 纯净分」
function trayTree() {
  const s = state.snap, e = s && s.exit;
  const title = e && (e.cc || e.purity) ? `${e.cc || "--"} ${e.purity}` : state.error ? "!" : "…";
  const tip = e
    ? `${TITLE} · ${e.cc || ""} ${e.city || e.country} · ${t("延迟")} ${s.lat.proxy || t("超时")} · ${t("媒体")} ${s.media.filter(i => i.ok).length}/${s.media.length} · ${t("AI")} ${s.ai.filter(i => i.ok).length}/${s.ai.length}`
    : TITLE;
  const tray = { icon: NET_ICON, iconTemplate: true, title, tooltip: tip, menu: [{ label: t("刷新按钮"), onClick: launchRefresh }] };
  if (!state.snap && state.error) tray.error = state.error;
  return tray;
}

export { trayTree, panelTree };
