// 系统小组件（small / medium / large）：受限展示子集——无 tw、无回调、无交互控件。
// 颜色只用语义色（primary / secondary / success / warning / error / accent）以跟随系统深浅色。

import { SCORE_GOOD, SCORE_WARN, LAT_GOOD, LAT_WARN, TITLE } from "./constants.js";
import { brandOf } from "./icon.js";
import { lucide, remoteSvg } from "./kit.js";
import { flagIcon, maskIP, prettyName, shortArea, shortIsp } from "./api.js";
import { t } from "./i18n.js";
import { clockLabel } from "./time.js";
import { state } from "./state.js";

const h = (type, props, ...children) => {
  const kids = children.flat(8).filter(c => c !== null && c !== undefined && c !== false).map(c => (typeof c === "string" || typeof c === "number" ? String(c) : c));
  const node = { type, props: props || {} };
  if (kids.length) node.children = kids;
  return node;
};

// 小组件只接受内联 SVG：Lucide 由 esm.sh 的 lucide 生成，品牌 / 国旗用 kit 里预取的 Iconify 缓存
const ICON = { radar: lucide("radar") };
// 图标还没预取到时给等宽占位，避免空 src
const imgSrc = name => { const svg = remoteSvg(name); return svg ? "data:image/svg+xml," + encodeURIComponent(svg) : null; };
const Img = (name, w, ht) => { const src = imgSrc(name); return src ? h("Image", { src, width: w, height: ht }) : h("Box", { width: w, height: ht }); };

const TX = (text, props) => ({ type: "Text", props: { text: String(text ?? ""), maxLines: 1, ...props } });

const toneOfScore = n => (n >= SCORE_GOOD ? "success" : n >= SCORE_WARN ? "warning" : "error");
const toneOfRisk = r => (r === "低风险" ? "success" : r === "中风险" ? "warning" : r === "高风险" ? "error" : "secondary");
const toneOfLat = ms => (!ms ? "error" : ms <= LAT_GOOD ? "success" : ms <= LAT_WARN ? "warning" : "error");

function snapshot() {
  const s = state.snap;
  if (!s) {
    return { empty: true,
      body: h("Column", { gap: 8, padding: 12 },
        TX(TITLE, { fontSize: 12, fontWeight: 600 }),
        TX(state.error ? t("加载失败") : t("加载中"), { fontSize: 11, color: "secondary" })) };
  }
  const e = s.exit;
  const masked = state.inputs.maskIP || s.masked;
  return {
    empty: false, s, e,
    node: prettyName((state.surge && state.surge.node) || e.city || e.country) || t("未识别"),
    place: [e.country || e.region, e.city].filter(Boolean).join(" · ") || t("未识别"),
    flag: flagIcon(e.cc || e.country),
    ip: masked ? maskIP(e.ip) : e.ip,
    mediaOk: s.media.filter(i => i.ok).length,
    aiOk: s.ai.filter(i => i.ok).length,
  };
}

function header(trailing) {
  return h("Row", { gap: 6, alignItems: "center" },
    h("Icon", { svg: ICON.radar, size: 14, textColor: "primary" }),
    TX(t("网络雷达"), { fontSize: 11, fontWeight: 600 }),
    h("Spacer"),
    trailing);
}

const metric = (label, value, color) => h("Column", { gap: 3, alignItems: "start" },
  TX(label, { fontSize: 9, color: "secondary" }),
  TX(value, { fontSize: 14, fontWeight: 700, color }));

function metricsRow(v) {
  const s = v.s;
  return h("Row", { gap: 10, alignItems: "center" },
    metric(t("延迟"), s.lat.proxy ? s.lat.proxy + "ms" : t("超时"), toneOfLat(s.lat.proxy)),
    h("Spacer"),
    metric(t("直连延迟"), s.lat.local ? s.lat.local + "ms" : t("超时"), toneOfLat(s.lat.local)),
    h("Spacer"),
    metric(t("QUIC"), s.quic.ok ? "✓" : "✕", s.quic.ok ? "success" : "error"));
}

function serviceList(title, items, okKey) {
  return h("Column", { gap: 6, alignItems: "start" },
    TX(`${title} ${items.filter(i => i.ok).length}/${items.length}`, { fontSize: 10, fontWeight: 600, color: "secondary" }),
    items.map(svc => {
      return h("Row", { key: svc.id, gap: 6, alignItems: "center" },
        Img(brandOf(svc.id), 13, 13),
        TX(svc.name, { fontSize: 11 }),
        h("Spacer"),
        TX(svc.ok ? "✓" : "✕", { fontSize: 11, fontWeight: 700, color: svc.ok ? "success" : "error" }));
    }));
}

function small() {
  const v = snapshot();
  if (v.empty) return v.body;
  const s = v.s;
  return h("Column", { gap: 6, padding: 12 },
    header(TX(clockLabel(s.ts), { fontSize: 9, color: "secondary" })),
    h("Row", { gap: 6, alignItems: "center" },
      v.flag ? Img(v.flag, 22, 16) : null,
      TX(String(v.e.purity), { fontSize: 26, fontWeight: 700, color: toneOfScore(v.e.purity) }),
      h("Spacer"),
      h("Badge", { text: t(v.e.risk), fontSize: 9, fontWeight: 600, color: toneOfRisk(v.e.risk) })),
    TX(v.ip || t("无出口"), { fontSize: 10, color: "secondary" }),
    h("Spacer"),
    h("Row", { gap: 10 },
      TX(`${t("媒体")} ${v.mediaOk}/${s.media.length}`, { fontSize: 9, color: "secondary" }),
      TX(`${t("AI")} ${v.aiOk}/${s.ai.length}`, { fontSize: 9, color: "secondary" })),
    h("Row", { gap: 10 },
      TX(`${t("QUIC")} ${s.quic.ok ? "✓" : "✕"}`, { fontSize: 9, fontWeight: 600, color: s.quic.ok ? "success" : "error" }),
      TX(`${t("直连")} ${s.lat.local || "—"}ms`, { fontSize: 9, color: "secondary" })));
}

function medium() {
  const v = snapshot();
  if (v.empty) return v.body;
  const s = v.s;
  return h("Column", { gap: 6, padding: 12 },
    header(h("Row", { gap: 8, alignItems: "center" },
      TX(state.surge ? state.surge.mode : t("默认规则"), { fontSize: 9, color: "secondary" }),
      TX(clockLabel(s.ts), { fontSize: 9, color: "secondary" }))),
    h("Row", { gap: 6, alignItems: "center" },
      v.flag ? Img(v.flag, 19, 14) : null,
      TX(v.place, { fontSize: 13, fontWeight: 600 }),
      h("Spacer"),
      h("Badge", { text: t(v.e.risk), fontSize: 9, fontWeight: 600, color: toneOfRisk(v.e.risk) }),
      TX(String(v.e.purity), { fontSize: 20, fontWeight: 700, color: toneOfScore(v.e.purity) })),
    TX(v.ip || t("无出口"), { fontSize: 11 }),
    h("Progress", { value: (v.e.purity || 0) / 100, color: toneOfScore(v.e.purity) }),
    h("Spacer"),
    metricsRow(v),
    h("Row", { gap: 8 },
      TX(shortIsp(v.e.isp), { fontSize: 9, color: "secondary" }),
      h("Spacer"),
      TX(`${s.local.carrier || ""} ${shortArea(s.local.area)}`.trim(), { fontSize: 9, color: "secondary" })));
}

function large() {
  const v = snapshot();
  if (v.empty) return v.body;
  const s = v.s;
  return h("Column", { gap: 8, padding: 12 },
    header(h("Row", { gap: 8, alignItems: "center" },
      TX(state.surge ? state.surge.mode : t("默认规则"), { fontSize: 9, color: "secondary" }),
      TX(clockLabel(s.ts), { fontSize: 9, color: "secondary" }))),
    h("Row", { gap: 6, alignItems: "center" },
      v.flag ? Img(v.flag, 19, 14) : null,
      TX(v.place, { fontSize: 13, fontWeight: 600 }),
      h("Spacer"),
      h("Badge", { text: t(v.e.risk), fontSize: 9, fontWeight: 600, color: toneOfRisk(v.e.risk) }),
      TX(String(v.e.purity), { fontSize: 20, fontWeight: 700, color: toneOfScore(v.e.purity) })),
    TX(v.ip || t("无出口"), { fontSize: 11 }),
    h("Progress", { value: (v.e.purity || 0) / 100, color: toneOfScore(v.e.purity) }),
    metricsRow(v),
    h("Spacer"),
    h("Grid", { columns: 2, gap: 12 },
      serviceList(t("媒体"), s.media), serviceList(t("AI"), s.ai)),
    h("Row", { gap: 8 },
      TX(shortIsp(v.e.isp), { fontSize: 9, color: "secondary" }),
      h("Spacer"),
      TX(`${s.local.carrier || ""} ${shortArea(s.local.area)}`.trim(), { fontSize: 9, color: "secondary" })));
}

export function widgetTree() {
  return { small: small(), medium: medium(), large: large() };
}
