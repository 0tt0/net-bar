// 刘海：compact 两翼各一个图标 / ≤4 字符的值；minimal 一个图标；expanded ≤ 460×340。
// 岛屿深浅色下都是黑色，用系统语义色（text / textMuted / success …）而非面板色板。

import { SCORE_GOOD, SCORE_WARN, LAT_GOOD, LAT_WARN, TITLE } from "../constants.js";
import { flag, prettyName } from "../format.js";
import { exitIP, state } from "../store.js";
import { Icon, Remote, TX, html } from "./theme.js";
import { t } from "../i18n.js";
import { clockLabel } from "../time.js";

const scoreTone = n => (n >= SCORE_GOOD ? "success" : n >= SCORE_WARN ? "warning" : "danger");
const riskTone = r => ({ 低风险: "success", 中风险: "warning", 高风险: "danger" }[r] || "textMuted");
const latTone = ms => (!ms ? "danger" : ms <= LAT_GOOD ? "success" : ms <= LAT_WARN ? "warning" : "danger");

/** 标签 | 值 | 进度条 */
const Meter = (label, value, ratio, color) => html`
  <Row gap=${10} alignItems="center" fillWidth height=${24}>
    ${TX(label, { fontSize: 11, textColor: "textMuted", width: 92, singleLine: true })}
    ${TX(value, { fontSize: 12, fontWeight: 600, fontFeatures: "tnum", textColor: "text", width: 76, singleLine: true })}
    <Progress value=${Math.max(0, Math.min(1, ratio))} height=${4} grow=${1} textColor=${color} />
  </Row>`;

function expanded() {
  const s = state.snap;
  const { exit, lat, quic, media, ai } = s;
  const node = prettyName((state.surge && state.surge.node) || exit.city) || t("未识别");
  const flagName = flag(exit.cc);
  const mediaOk = media.filter(i => i.ok).length;
  const aiOk = ai.filter(i => i.ok).length;
  // 延迟越短条越长
  const ratio = ms => (ms ? Math.max(0.08, 1 - Math.min(ms, 500) / 500) : 0);

  return html`
    <Column gap=${8} padding=${[10, 14]} fillWidth>
      <Row gap=${8} alignItems="center" fillWidth>
        ${Icon("radar", 14, "text")}
        ${TX(TITLE, { fontSize: 13, fontWeight: 600, textColor: "text", grow: 1, singleLine: true })}
        ${TX(clockLabel(s.ts), { fontSize: 12, textColor: "textMuted", fontFeatures: "tnum", singleLine: true })}
      </Row>
      <Row gap=${8} alignItems="center" fillWidth>
        ${flagName ? Remote(flagName, 20, 15) : null}
        ${TX(node, { fontSize: 12, fontWeight: 600, textColor: "text", grow: 1, singleLine: true })}
        ${TX(`${t("纯净")} ${exit.purity}`, { fontSize: 12, fontWeight: 700, textColor: scoreTone(exit.purity), singleLine: true })}
        ${TX(t(exit.risk), { fontSize: 11, textColor: riskTone(exit.risk), singleLine: true })}
      </Row>
      ${TX(`${exitIP() || t("无出口")} · ${t("延迟")} ${lat.proxy || t("超时")}ms`, { fontSize: 11, textColor: "textMuted", singleLine: true })}
      ${Meter(t("延迟"), lat.proxy ? lat.proxy + " ms" : t("超时"), ratio(lat.proxy), latTone(lat.proxy))}
      ${Meter(t("直连"), lat.local ? lat.local + " ms" : t("超时"), ratio(lat.local), latTone(lat.local))}
      ${Meter(t("纯净评分"), String(exit.purity), exit.purity / 100, scoreTone(exit.purity))}
      ${Meter("UDP/QUIC", quic.ok ? "✓" : "✕", quic.ok ? 1 : 0, quic.ok ? "success" : "warning")}
      ${Meter(t("媒体"), `${mediaOk}/${media.length}`, mediaOk / media.length, mediaOk === media.length ? "success" : "warning")}
      ${Meter("AI", `${aiOk}/${ai.length}`, aiOk / ai.length, aiOk === ai.length ? "success" : "warning")}
    </Column>`;
}

export function notch() {
  const { exit } = state.snap || {};
  const score = exit ? exit.purity : null;
  return {
    compact: {
      leading: Icon("radar", 15, "text"),
      trailing: TX(score === null ? "…" : String(score), {
        fontSize: 12, fontWeight: 650, fontFeatures: "tnum", singleLine: true,
        textColor: score === null ? "textMuted" : score < SCORE_WARN ? "danger" : "text",
      }),
    },
    minimal: Icon("radar", 14, "text"),
    expanded: state.snap && state.snap.exit ? expanded() : null,
  };
}

