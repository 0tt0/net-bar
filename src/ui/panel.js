// 看板面板：顶栏 + 本地网络 + 当前代理 + 流媒体 / AI + 底部指标条。
// 只做渲染；取数、状态与交互在 store.js。

import { PAD, TITLE, W } from "../constants.js";
import { area, flag, prettyName } from "../format.js";
import { brand, brandIds, needsTile } from "../icons.js";
import { copy, exitIP, exportJson, exportShot, loading, masked, phase, reload, state, toggleMask } from "../store.js";
import { Card, CardTitle, Copyable, Field, Flag, Icon, Remote, Tag, TX, c, dnsColor, html, latColor, riskColor, scoreColor } from "./theme.js";
import { t } from "../i18n.js";

/** IP 字段：标签 + 可点击复制的值；mask 时右侧给「隐藏 / 显示」 */
function IPField(label, value, options = {}) {
  const shown = value || "";
  return html`
    <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
      ${TX(label, { fontSize: 9, textColor: c("dim"), singleLine: true })}
      <Row gap=${4} alignItems="center">
        ${shown
          ? Copyable(shown, () => copy(options.copy || shown), { tooltip: t("点击复制") })
          : TX("—", { fontSize: 10.5, fontWeight: 600, textColor: c("dim") })}
        ${options.mask && shown ? TX(masked() ? t("显示") : t("隐藏"), {
          fontSize: 9, textColor: c("dim"), singleLine: true, cursor: "pointer", shrink: 0,
          padding: [1, 3], margin: [-1, -3], radius: 3,
          hover: { background: c("subtle"), textColor: c("text") }, onClick: toggleMask,
        }) : null}
      </Row>
    </Column>`;
}

const NET_LABEL = net => t(net === "WiFi" ? "WiFi" : net === "以太网" ? "以太网" : net === "VPN" ? "VPN" : net);

/** 顶栏小动作（分享图 / 诊断 JSON） */
const HeaderAction = (icon, label, onClick) => html`
  <Row gap=${4} alignItems="center" shrink=${0} padding=${[2, 5]} radius=${4} cursor="pointer"
       hover=${{ background: c("subtle") }} onClick=${onClick}>
    ${Icon(icon, 11, c("blue"))}
    ${TX(label, { fontSize: 9.5, fontWeight: 600, textColor: c("blue"), singleLine: true })}
  </Row>`;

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
          ${TX(t("副标题"), { fontSize: 9, textColor: c("dim"), singleLine: true })}
        </Column>
        <Spacer />
        <Row gap=${8} alignItems="center" shrink=${0}>
          ${Icon("crosshair", 11, c("dim"))}
          <Column gap=${1}>
            ${TX(t("当前策略"), { fontSize: 9, textColor: c("dim"), singleLine: true })}
            ${state.surgeHint
              ? TX(t("端口被占用", state.surgeHint.pid), { fontSize: 10.5, fontWeight: 600, singleLine: true, maxWidth: 140, textColor: c("red") })
              : TX(mode, { fontSize: 10.5, fontWeight: 600, singleLine: true, maxWidth: 120 })}
          </Column>
        </Row>
        <Row gap=${8} alignItems="center" shrink=${0}>
          ${HeaderAction("download", t("导出图"), exportShot)}
          ${HeaderAction("file-text", t("导出JSON"), exportJson)}
        </Row>
      </Row>
      <Box height=${1} background=${c("line")} fillWidth />
    </Column>`;
}

// 2. 本地网络：5 行 × 2 列，字段位置与右卡逐行对应
function LocalCard() {
  const { local, exit, dns } = state.snap;
  const online = !!(local.ip || local.pubIp || exit.ip);
  const name = local.carrier || NET_LABEL(local.net);
  const flagName = /中国/.test(local.area || "") ? flag("CN") : "";
  const systemMs = dns ? dns.system.ms : 0;
  const publicMs = dns ? dns.public.ms : 0;
  const match = dns ? dns.match : null;
  return Card(html`
    ${CardTitle("wifi", c("blue"), t("本地网络"), online ? t("已连接") : t("离线"), online ? c("green") : c("red"), online ? c("greenTint") : c("redTint"))}
    <Row gap=${8} alignItems="center" fillWidth padding=${[6, 0, 8, 0]}>
      ${Icon(local.vpn ? "waypoints" : "wifi", 18, c("blue"))}
      <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
        ${TX(name, { fontSize: 13, fontWeight: 600, singleLine: true })}
        <Row gap=${4} alignItems="center">
          ${flagName ? Flag(flagName) : null}
          ${TX(area(local.area), { fontSize: 9, textColor: c("sub"), singleLine: true })}
        </Row>
      </Column>
    </Row>
    <Row gap=${8} fillWidth>
      ${IPField(t("公网IP"), local.pubIp)}
      ${Field(t("直连延迟"), state.snap.lat.local ? state.snap.lat.local + "ms" : t("超时"), latColor(state.snap.lat.local))}
    </Row>
    <Row gap=${8} fillWidth>
      ${IPField(t("内网IP"), local.ip)}
      ${Field(t("IPv4/IPv6"), `${local.ip ? "✓" : "✕"} / ${local.v6 ? "✓" : "✕"}`, local.v6 ? c("green") : c("sub"))}
    </Row>
    <Row gap=${8} fillWidth>
      ${Field(t("DNS系统"), dns ? (systemMs ? systemMs + "ms" : t("超时")) : t("不可用"), dns ? dnsColor(systemMs) : c("dim"))}
      ${Field(t("DNS公共"), dns ? (publicMs ? publicMs + "ms" : t("超时")) : t("不可用"), dns ? dnsColor(publicMs) : c("dim"))}
    </Row>
    <Row gap=${8} fillWidth alignItems="center">
      ${Field(t("A记录"), match === null ? t("未测") : match ? t("一致") : t("不一致"), match === null ? c("dim") : match ? c("green") : c("amber"))}
      <Column gap=${1} grow=${1} basis=${0} minWidth=${0}>
        ${TX(t("A记录差异说明"), { fontSize: 8, textColor: c("dim"), maxLines: 2 })}
      </Column>
    </Row>`);
}

// 3. 当前代理：5 行 × 2 列，与左卡逐行对应
function ProxyCard() {
  const { exit, lat, quic } = state.snap;
  const score = Math.max(0, Math.min(100, exit.purity || 0));
  const node = prettyName((state.surge && state.surge.node) || exit.city) || t("未识别");
  const flagName = flag(exit.cc);
  const protocol = (state.surge && state.surge.protocol) || "";
  const ring = scoreColor(score);
  const p = score / 100;
  // UDP 443 只是近似：收到回包 = 未被封，没回包也可能只是服务端不应答
  const udp = quic.udp || null;
  const udpLabel = !udp || udp.ok === null ? t("未测") : `${udp.ok ? "✓" : "✕"} ${t("近似")}`;
  const udpTone = !udp || udp.ok === null ? c("dim") : udp.ok ? c("green") : c("amber");

  return Card(html`
    ${CardTitle("waypoints", c("purple"), t("当前代理"), exit.ip ? t("连接正常") : t("无出口"), exit.ip ? c("green") : c("red"), exit.ip ? c("greenTint") : c("redTint"))}
    <Row gap=${8} alignItems="center" fillWidth padding=${[6, 0, 8, 0]}>
      ${Icon("waypoints", 18, c("purple"))}
      <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
        <Row gap=${4} alignItems="center">
          ${flagName ? Flag(flagName) : null}
          ${TX(node, { fontSize: 13, fontWeight: 600, singleLine: true })}
        </Row>
        ${TX(exit.isp, { fontSize: 9, textColor: c("sub"), singleLine: true })}
      </Column>
      <Spacer />
      <Box width=${44} height=${44} radius=${9999} center shrink=${0}
           conicGradient=${{ stops: [{ color: ring, at: 0 }, { color: ring, at: p }, { color: c("ringTrack"), at: p }, { color: c("ringTrack"), at: 1 }] }}>
        <Box width=${34} height=${34} radius=${9999} center background=${c("card")}>
          <Column gap=${0} center>
            ${TX(String(score), { fontSize: 13, fontWeight: 700, singleLine: true, textColor: ring })}
            ${TX(t("纯净"), { fontSize: 7, textColor: c("dim"), singleLine: true })}
          </Column>
        </Box>
      </Box>
    </Row>
    <Row gap=${8} fillWidth>
      ${IPField(t("出口IP"), exitIP(), { copy: exit.ip, mask: true })}
      ${Field(t("延迟"), lat.proxy ? lat.proxy + "ms" : t("超时"), latColor(lat.proxy))}
    </Row>
    <Row gap=${8} fillWidth>
      ${Field(t("TLS握手"), lat.tls ? lat.tls + "ms" : t("未测"), lat.tls ? latColor(lat.tls) : c("dim"))}
      ${Field("NAT", state.snap.local.nat || "—", state.snap.local.nat === "Open" ? c("green") : c("amber"))}
    </Row>
    <Row gap=${8} fillWidth>
      ${Field(t("UDP443"), udpLabel, udpTone)}
      ${Field("HTTP/3", quic.ok ? "✓" : "✕", quic.ok ? c("green") : c("amber"))}
    </Row>
    <Row gap=${8} fillWidth>
      ${Field(t("协议"), protocol || "—", protocol ? c("teal") : c("dim"))}
      <Spacer grow=${1} />
    </Row>`);
}

// 4. 服务卡
const ServiceItem = svc => html`
  <Row gap=${8} alignItems="center" grow=${1} basis=${0} minWidth=${0}>
    <Column width=${needsTile(svc.id) ? 22 : 16} height=${needsTile(svc.id) ? 22 : 16} center shrink=${0}
            radius=${needsTile(svc.id) ? 4 : 0} background=${needsTile(svc.id) ? "#FFFFFF" : c("card")}>
      ${Remote(brand[svc.id], 16, 16)}
    </Column>
    <Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
      ${TX(svc.name, { fontSize: 12, fontWeight: 600, singleLine: true })}
      <Row gap=${3} alignItems="center">
        ${TX(svc.ok ? "✓" : "✕", { fontSize: 9, fontWeight: 700, textColor: svc.ok ? c("green") : c("red") })}
        ${TX(`${svc.cc || "--"} ${svc.ok ? t("可用") : t("失败")}`, { fontSize: 9, textColor: svc.ok ? c("sub") : c("red"), singleLine: true })}
      </Row>
    </Column>
  </Row>`;

function ServiceCard(title, icon, color, items) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  const ok = items.filter(i => i.ok).length;
  return Card(html`
    ${CardTitle(icon, color, title, `${ok}/${items.length}`, ok === items.length ? c("green") : c("amber"))}
    <Column gap=${6} fillWidth padding=${[8, 0, 4, 0]}>
      ${rows.map((row, i) => html`<Row key=${"r" + i} gap=${10} fillWidth height=${36}>${row.map(ServiceItem)}</Row>`)}
    </Column>`);
}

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
  const { exit } = state.snap;
  return html`
    <Row gap=${12} padding=${[12, PAD]} fillWidth background=${c("footer")}>
      ${FooterCell("server", c("blue"), t("ISP"), exit.isp)}
      ${FooterCell("building-2", c("amber"), t("属性"), t(exit.kind))}
      ${FooterCell("shield-check", scoreColor(exit.purity), t("纯净评分"), t("评分值", exit.purity))}
      ${FooterCell("shield-alert", riskColor(exit.risk), t("风险"), t(exit.risk), riskColor(exit.risk))}
    </Row>`;
}

// 6. 空态
const Loading = () => html`
  <Column gap=${10} center padding=${[80, 24]} fillWidth>
    <Spinner />
    ${TX(t("加载中"), { fontSize: 12, textColor: c("sub") })}
  </Column>`;

const Problem = () => html`
  <Column gap=${10} center padding=${[40, 24]} fillWidth>
    ${Icon("triangle-alert", 24, c("red"))}
    ${TX(t("加载失败"), { fontSize: 14, fontWeight: 600 })}
    ${TX(state.error, { fontSize: 11, textColor: c("sub"), textAlign: "center", maxWidth: 420 })}
    <Button onClick=${reload}>${t("重试")}</Button>
  </Column>`;

const Banner = () => html`
  <Row gap=${6} padding=${[8, PAD, 0, PAD]} fillWidth alignItems="center">
    ${Icon("triangle-alert", 11, c("red"))}
    ${TX(t("上次失败"), { fontSize: 10, textColor: c("sub"), grow: 1 })}
    <Button onClick=${reload} padding=${[2, 8]} fontSize=${10}>${t("重试")}</Button>
  </Row>`;

function Body() {
  const p = phase();
  if (p === "problem") return Problem();
  if (p === "loading") return html`<Column gap=${0} fillWidth>${Header()}${Loading()}</Column>`;
  return html`
    <Column gap=${0} fillWidth>
      ${Header()}
      ${state.error ? Banner() : null}
      <Column gap=${11} padding=${[13, PAD]} fillWidth shrink=${0}>
        <Row gap=${10} fillWidth alignItems="stretch">${LocalCard()}${ProxyCard()}</Row>
        <Row gap=${10} fillWidth alignItems="stretch">
          ${ServiceCard(t("流媒体解锁"), "monitor-play", c("blue"), state.snap.media)}
          ${ServiceCard(t("AI解锁检测"), "sparkles", c("purple"), state.snap.ai)}
        </Row>
      </Column>
      <Box height=${1} background=${c("line")} fillWidth />
      ${Footer()}
    </Column>`;
}

export const panel = () => html`
  <Column width=${W} fontSize=${12} textColor=${c("text")} background=${c("window")}
          shortcuts=${{ "CmdOrCtrl+R": reload }}>
    ${Body()}
  </Column>`;

/** 托盘：出口国 + 纯净分 */
export function tray() {
  const { exit, lat, media, ai } = state.snap || {};
  const title = exit ? `${exit.cc || "--"} ${exit.purity}` : state.status === "error" ? "!" : "…";
  const tip = exit
    ? `${TITLE} · ${exit.cc} ${exit.city} · ${t("延迟")} ${lat.proxy || t("超时")} · ${t("媒体")} ${media.filter(i => i.ok).length}/${media.length} · AI ${ai.filter(i => i.ok).length}/${ai.length}`
    : TITLE;
  const item = { icon: "lucide:radar", iconTemplate: true, title, tooltip: tip, menu: [{ label: t("立即诊断"), onClick: reload }] };
  if (!state.snap && state.error) item.error = state.error;
  return item;
}
