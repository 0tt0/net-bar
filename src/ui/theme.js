// UI 基座：htm 模板、色板、原子组件。展示层只依赖这里和 store 的派生值。

import htm from "https://esm.sh/htm";
import { DNS_GOOD, DNS_WARN, SCORE_GOOD, SCORE_WARN, LAT_GOOD, LAT_WARN } from "../constants.js";
import { lucide, src as iconSrc } from "../icons.js";
import { state } from "../store.js";

/** htm → 宿主组件树 { type, props, children } */
export const html = htm.bind((type, props, ...children) => {
  const kids = children.flat(8).filter(c => c !== null && c !== undefined && c !== false)
    .map(c => (typeof c === "string" || typeof c === "number" ? String(c) : c));
  const node = { type, props: props || {} };
  if (kids.length) node.children = kids;
  return node;
});

export const TX = (text, props) => ({ type: "Text", props: { text: String(text ?? ""), ...props } });

// ---------------------------------------------------------------------------
// 色板：浅 / 深两套，跟随宿主外观
// ---------------------------------------------------------------------------
// 深色一列按 WCAG AA（小字 ≥4.5:1，图标/大字 ≥3:1）校过对比度：
//   面板里大量 9pt 标签用 dim，原来的 #7B7B84 在卡片上只有 2.91:1，几乎读不出来。
//   window 也压暗了一档（#2F2F36 → #26262C），让卡片与底不再是 1.09:1 的「糊成一片」。
const PALETTE = {
  window: ["#F2F2F6", "#26262C"],
  card: ["#FFFFFF", "#32323A"],
  line: ["#3C3C4333", "#FFFFFF1F"],
  text: ["#1C1C1E", "#F5F5F7"],
  sub: ["#5D5D66", "#A6A6AE"],
  dim: ["#6E6E76", "#9A9AA3"],
  green: ["#16803C", "#32D74B"],
  amber: ["#A15C00", "#FF9F0A"],
  red: ["#D72638", "#FF6B60"],
  blue: ["#0066CC", "#4C9FFF"],
  purple: ["#7C3AED", "#CE87FF"],
  teal: ["#007E8A", "#40CBE0"],
  subtle: ["#3C3C4312", "#FFFFFF1A"],
  blueTint: ["#0066CC1A", "#4C9FFF29"],
  greenTint: ["#16803C1A", "#32D74B29"],
  redTint: ["#D7263A1A", "#FF6B6029"],
  ringTrack: ["#3C3C4329", "#FFFFFF26"],
  footer: ["#3C3C430A", "#00000033"],
};
export const c = name => PALETTE[name][state.isDark ? 1 : 0];

// 阈值配色
export const scoreColor = n => (n >= SCORE_GOOD ? c("green") : n >= SCORE_WARN ? c("amber") : c("red"));
export const riskColor = r => ({ 低风险: c("green"), 中风险: c("amber"), 高风险: c("red") }[r] || c("dim"));
export const latColor = ms => (!ms ? c("red") : ms <= LAT_GOOD ? c("green") : ms <= LAT_WARN ? c("amber") : c("red"));
export const dnsColor = ms => (!ms ? c("red") : ms <= DNS_GOOD ? c("green") : ms <= DNS_WARN ? c("amber") : c("red"));

// ---------------------------------------------------------------------------
// 原子组件
// ---------------------------------------------------------------------------
export const Icon = (name, size, color, extra) =>
  html`<Icon svg=${lucide(name)} width=${size} height=${size} fontSize=${size} textColor=${color} shrink=${0} ...${extra || {}} />`;

/** Iconify 图标：有缓存才画，否则等宽占位（避免空 src） */
export const Remote = (name, width, height) => {
  const body = iconSrc(name);
  return body ? html`<Image src=${body} width=${width} height=${height} shrink=${0} />` : html`<Box width=${width} height=${height} shrink=${0} />`;
};

/** 国旗：白底国旗（日本等）加细描边才在浅色卡片上可见 */
export const Flag = (name, width = 13, height = 10) =>
  html`<Box border=${[1, c("line")]} radius=${2} shrink=${0}>${Remote(name, width, height)}</Box>`;

export const Tag = (text, color, bg) =>
  html`<Box padding=${[2, 6]} radius=${5} background=${bg || c("subtle")} shrink=${0}>
    ${TX(text, { fontSize: 9, fontWeight: 600, singleLine: true, textColor: color || c("sub") })}
  </Box>`;

export const Card = children =>
  html`<Box background=${c("card")} border=${[1, c("line")]} radius=${12} padding=${12} gap=${6} grow=${1} basis=${0} minWidth=${0}>${children}</Box>`;

/** 卡片标题行：图标 + 标题 + 右侧状态标签 */
export const CardTitle = (icon, color, title, tag, tagColor, tagBg) =>
  html`<Row gap=${5} alignItems="center" fillWidth>
    ${Icon(icon, 11, color)}
    ${TX(title, { fontSize: 12, fontWeight: 600, singleLine: true })}
    <Spacer />
    ${Tag(tag, tagColor, tagBg)}
  </Row>`;

/** 标签 + 值 */
export const Field = (label, value, color) =>
  html`<Column gap=${2} grow=${1} basis=${0} minWidth=${0}>
    ${TX(label, { fontSize: 9, textColor: c("dim"), singleLine: true })}
    ${TX(value, { fontSize: 10.5, fontWeight: 600, singleLine: true, textColor: color || c("text") })}
  </Column>`;

/** 可点击复制的值 */
export const Copyable = (text, onCopy, props) => TX(text, {
  fontSize: 10.5, fontWeight: 600, fontFeatures: "tnum", singleLine: true, textColor: c("text"),
  padding: [1, 4], margin: [-1, -4], radius: 4, cursor: "pointer",
  hover: { background: c("subtle") }, onClick: onCopy, ...props,
});
