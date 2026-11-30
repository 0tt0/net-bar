// 刘海（Notch）：compact 两翼各一个图标 / ≤4 字符的值；minimal 一个图标；expanded ≤ 460×340 DIP。
// 岛屿在深浅色下都是黑色，所以用系统文本语义色（text / textMuted / success …）而不是面板色板。

import { SCORE_GOOD, SCORE_WARN, LAT_GOOD, LAT_WARN, TITLE } from "./constants.js";
import { Icon, Remote, TX, el } from "./kit.js";
import { flagIcon, maskIP, prettyName } from "./api.js";
import { t } from "./i18n.js";
import { clockLabel } from "./time.js";
import { state } from "./state.js";

const toneOf = (score, risk, lat) => ({
  score: score >= SCORE_GOOD ? "success" : score >= SCORE_WARN ? "warning" : "danger",
  risk: risk === "低风险" ? "success" : risk === "中风险" ? "warning" : risk === "高风险" ? "danger" : "textMuted",
  lat: !lat ? "danger" : lat <= LAT_GOOD ? "success" : lat <= LAT_WARN ? "warning" : "danger",
});

/** 标签 | 值 | 进度条 一行 */
function Meter(label, value, ratio, color, showBar = true) {
  return el("Row", { gap: 10, alignItems: "center", fillWidth: true, height: 24 },
    TX(label, { fontSize: 11, textColor: "textMuted", width: 92, singleLine: true }),
    TX(value, { fontSize: 12, fontWeight: 600, fontFeatures: "tnum", textColor: "text", width: 76, singleLine: true }),
    showBar ? el("Progress", { value: Math.max(0, Math.min(1, ratio)), height: 4, grow: 1, textColor: color }) : el("Box", { grow: 1 }));
}

function expanded() {
  const s = state.snap, e = s ? s.exit : null;
  if (!s) {
    return el("Column", { gap: 8, padding: [10, 14], fillWidth: true },
      TX(t("加载中"), { fontSize: 12, textColor: "textMuted" }),
      null);
  }
  const tone = toneOf(e.purity, e.risk, s.lat.proxy);
  const node = prettyName((state.surge && state.surge.node) || e.city || e.country) || t("未识别");
  const flag = flagIcon(e.cc || e.country);
  const ip = state.inputs.maskIP || s.masked ? maskIP(e.ip) : e.ip;
  const mediaOk = s.media.filter(i => i.ok).length, aiOk = s.ai.filter(i => i.ok).length;
  // 延迟进度：越短越好，500ms 以上记满红
  const latRatio = ms => (ms ? Math.max(0.08, 1 - Math.min(ms, 500) / 500) : 0);
  const latColor = ms => (!ms ? "danger" : ms <= LAT_GOOD ? "success" : ms <= LAT_WARN ? "warning" : "danger");

  return el("Column", { gap: 8, padding: [10, 14], fillWidth: true },
    el("Row", { gap: 8, alignItems: "center", fillWidth: true },
      Icon("radar", 14, "text"),
      TX(TITLE, { fontSize: 13, fontWeight: 600, textColor: "text", grow: 1, singleLine: true }),
      TX(clockLabel(s.ts), { fontSize: 12, textColor: "textMuted", fontFeatures: "tnum", singleLine: true })),
    el("Row", { gap: 8, alignItems: "center", fillWidth: true },
      flag ? Remote(flag, 20, 15) : null,
      TX(node, { fontSize: 12, fontWeight: 600, textColor: "text", grow: 1, singleLine: true }),
      TX(`${t("纯净")} ${e.purity}`, { fontSize: 12, fontWeight: 700, textColor: tone.score, singleLine: true }),
      TX(t(e.risk), { fontSize: 11, textColor: tone.risk, singleLine: true })),
    TX(`${ip || t("无出口")} · ${t("延迟")} ${s.lat.proxy || t("超时")}ms`, { fontSize: 11, textColor: "textMuted", singleLine: true }),
    Meter(t("延迟"), s.lat.proxy ? s.lat.proxy + " ms" : t("超时"), latRatio(s.lat.proxy), latColor(s.lat.proxy)),
    Meter(t("直连延迟"), s.lat.local ? s.lat.local + " ms" : t("超时"), latRatio(s.lat.local), latColor(s.lat.local)),
    Meter(t("纯净评分"), String(e.purity), e.purity / 100, tone.score),
    Meter(t("UDP/QUIC"), s.quic.ok ? "✓" : "✕", s.quic.ok ? 1 : 0, s.quic.ok ? "success" : "warning"),
    Meter(t("媒体"), `${mediaOk}/${s.media.length}`, mediaOk / Math.max(1, s.media.length), mediaOk === s.media.length ? "success" : "warning"),
    Meter(t("AI"), `${aiOk}/${s.ai.length}`, aiOk / Math.max(1, s.ai.length), aiOk === s.ai.length ? "success" : "warning"));
}

export function notchTree() {
  const s = state.snap, e = s && s.exit;
  const mode = typeof $metrix.outputs === "function" ? $metrix.outputs()?.notch : undefined;
  const score = e ? e.purity : null;
  const tone = e ? toneOf(e.purity, e.risk, 0) : null;
  return {
    compact: {
      leading: Icon("radar", 15, "text"),
      trailing: TX(score === null ? "…" : String(score), {
        fontSize: 12, fontWeight: 650, fontFeatures: "tnum", singleLine: true,
        textColor: score === null ? "textMuted" : score < SCORE_WARN ? "danger" : "text",
      }),
    },
    minimal: Icon("radar", 14, "text"),
    expanded: mode === "expanded" ? expanded() : undefined,
  };
}

