// 系统小组件（small / medium / large）：受限展示子集——无 tw、无回调、无交互控件。
// 颜色用语义色（primary / secondary / success / warning / error）跟随系统外观。

import { SCORE_GOOD, SCORE_WARN, LAT_GOOD, LAT_WARN, TITLE } from "../constants.js";
import { brand, lucide } from "../icons.js";
import { flag, prettyName } from "../format.js";
import { exitIP, state } from "../store.js";
import { t } from "../i18n.js";
import { clockLabel } from "../time.js";

const h = (type, props, ...children) => {
  const kids = children.flat(8).filter(c => c !== null && c !== undefined && c !== false)
    .map(c => (typeof c === "string" || typeof c === "number" ? String(c) : c));
  const node = { type, props: props || {} };
  if (kids.length) node.children = kids;
  return node;
};
const TX = (text, props) => h("Text", { text: String(text ?? ""), maxLines: 1, ...props });

const radar = lucide("radar");
const img = name => {
  const body = state.icons[name];
  return body ? `data:image/svg+xml,${encodeURIComponent(body)}` : null;
};
/** 图标没预取到就给等宽占位，避免空 src */
const Img = (name, w, ht) => (img(name) ? h("Image", { src: img(name), width: w, height: ht }) : h("Box", { width: w, height: ht }));

const scoreTone = n => (n >= SCORE_GOOD ? "success" : n >= SCORE_WARN ? "warning" : "error");
const riskTone = r => ({ 低风险: "success", 中风险: "warning", 高风险: "error" }[r] || "secondary");
const latTone = ms => (!ms ? "error" : ms <= LAT_GOOD ? "success" : ms <= LAT_WARN ? "warning" : "error");

function view() {
  const s = state.snap;
  if (!s) {
    return { empty: h("Column", { gap: 8, padding: 12 },
      TX(TITLE, { fontSize: 12, fontWeight: 600 }),
      TX(state.status === "error" ? t("加载失败") : t("加载中"), { fontSize: 11, color: "secondary" })) };
  }
  const e = s.exit;
  return {
    s, e,
    node: prettyName((state.surge && state.surge.node) || e.city) || t("未识别"),
    place: e.city || e.cc || t("未识别"),
    flagName: flag(e.cc),
    ip: exitIP(),   // 小组件也是常驻可见面：打码开关打开时同样掩码
    mediaOk: s.media.filter(i => i.ok).length,
    aiOk: s.ai.filter(i => i.ok).length,
  };
}

const header = trailing => h("Row", { gap: 6, alignItems: "center" },
  h("Icon", { svg: radar, size: 14, textColor: "primary" }),
  TX(t("网络雷达"), { fontSize: 11, fontWeight: 600 }),
  h("Spacer"),
  trailing);

const metric = (label, value, color) => h("Column", { gap: 3, alignItems: "start" },
  TX(label, { fontSize: 9, color: "secondary" }),
  TX(value, { fontSize: 14, fontWeight: 700, color }));

const metrics = v => h("Row", { gap: 10, alignItems: "center" },
  metric(t("延迟"), v.s.lat.proxy ? v.s.lat.proxy + "ms" : t("超时"), latTone(v.s.lat.proxy)),
  h("Spacer"),
  metric(t("直连"), v.s.lat.local ? v.s.lat.local + "ms" : t("超时"), latTone(v.s.lat.local)),
  h("Spacer"),
  metric("HTTP/3", v.s.quic.ok ? "✓" : "✕", v.s.quic.ok ? "success" : "error"));

const serviceList = (title, items) => h("Column", { gap: 6, alignItems: "start" },
  TX(`${title} ${items.filter(i => i.ok).length}/${items.length}`, { fontSize: 10, fontWeight: 600, color: "secondary" }),
  items.map(svc => h("Row", { key: svc.id, gap: 6, alignItems: "center" },
    Img(brand[svc.id], 13, 13),
    TX(svc.name, { fontSize: 11 }),
    h("Spacer"),
    TX(svc.ok ? "✓" : "✕", { fontSize: 11, fontWeight: 700, color: svc.ok ? "success" : "error" }))));

const badge = v => h("Badge", { text: t(v.e.risk), fontSize: 9, fontWeight: 600, color: riskTone(v.e.risk) });
const scoreText = v => TX(String(v.e.purity), { fontSize: 20, fontWeight: 700, color: scoreTone(v.e.purity) });

function small(v) {
  const s = v.s;
  return h("Column", { gap: 6, padding: 12 },
    header(TX(clockLabel(s.ts), { fontSize: 9, color: "secondary" })),
    h("Row", { gap: 6, alignItems: "center" },
      Img(v.flagName, 22, 16),
      TX(String(v.e.purity), { fontSize: 26, fontWeight: 700, color: scoreTone(v.e.purity) }),
      h("Spacer"),
      badge(v)),
    TX(v.ip || t("无出口"), { fontSize: 10, color: "secondary" }),
    h("Spacer"),
    h("Row", { gap: 10 },
      TX(`${t("媒体")} ${v.mediaOk}/${s.media.length}`, { fontSize: 9, color: "secondary" }),
      TX(`${t("AI")} ${v.aiOk}/${s.ai.length}`, { fontSize: 9, color: "secondary" })),
    h("Row", { gap: 10 },
      TX(`HTTP/3 ${s.quic.ok ? "✓" : "✕"}`, { fontSize: 9, fontWeight: 600, color: s.quic.ok ? "success" : "error" }),
      TX(`${t("直连")} ${s.lat.local || "—"}ms`, { fontSize: 9, color: "secondary" })));
}

function medium(v) {
  const s = v.s;
  return h("Column", { gap: 6, padding: 12 },
    header(h("Row", { gap: 8, alignItems: "center" },
      TX((state.surge && state.surge.mode) || t("默认规则"), { fontSize: 9, color: "secondary" }),
      TX(clockLabel(s.ts), { fontSize: 9, color: "secondary" }))),
    h("Row", { gap: 6, alignItems: "center" },
      Img(v.flagName, 19, 14),
      TX(v.place, { fontSize: 13, fontWeight: 600 }),
      h("Spacer"),
      badge(v),
      scoreText(v)),
    TX(v.ip || t("无出口"), { fontSize: 11 }),
    h("Progress", { value: (v.e.purity || 0) / 100, color: scoreTone(v.e.purity) }),
    h("Spacer"),
    metrics(v),
    h("Row", { gap: 8 },
      TX(v.e.isp, { fontSize: 9, color: "secondary" }),
      h("Spacer"),
      TX(`${s.local.carrier} ${s.local.area}`.trim(), { fontSize: 9, color: "secondary" })));
}

function large(v) {
  const s = v.s;
  return h("Column", { gap: 8, padding: 12 },
    header(h("Row", { gap: 8, alignItems: "center" },
      TX((state.surge && state.surge.mode) || t("默认规则"), { fontSize: 9, color: "secondary" }),
      TX(clockLabel(s.ts), { fontSize: 9, color: "secondary" }))),
    h("Row", { gap: 6, alignItems: "center" },
      Img(v.flagName, 19, 14),
      TX(v.place, { fontSize: 13, fontWeight: 600 }),
      h("Spacer"),
      badge(v),
      scoreText(v)),
    TX(v.ip || t("无出口"), { fontSize: 11 }),
    h("Progress", { value: (v.e.purity || 0) / 100, color: scoreTone(v.e.purity) }),
    metrics(v),
    h("Spacer"),
    h("Grid", { columns: 2, gap: 12 },
      serviceList(t("媒体"), s.media), serviceList("AI", s.ai)),
    h("Row", { gap: 8 },
      TX(v.e.isp, { fontSize: 9, color: "secondary" }),
      h("Spacer"),
      TX(`${s.local.carrier} ${s.local.area}`.trim(), { fontSize: 9, color: "secondary" })));
}

export function widget() {
  const v = view();
  if (v.empty) return { small: v.empty, medium: v.empty, large: v.empty };
  return { small: small(v), medium: medium(v), large: large(v) };
}
