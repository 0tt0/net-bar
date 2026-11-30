// 组件层公共小工具：htm 模板、Lucide 图标、Iconify 远程图标缓存、颜色阈值。
// 第三方库一律运行时从 esm.sh 引入，不往仓库里抄代码。

import htm from "https://esm.sh/htm";
import { icons } from "https://esm.sh/lucide";
import pLimit from "https://esm.sh/p-limit";
import { SCORE_GOOD, SCORE_WARN, LAT_GOOD, LAT_WARN, palette } from "./constants.js";
import { state } from "./state.js";

// htm → 宿主组件树 { type, props, children }；过滤 null / false / undefined，数组扁平化
const h = (type, props, ...children) => {
  const kids = children.flat(8)
    .filter(c => c !== null && c !== undefined && c !== false)
    .map(c => (typeof c === "string" || typeof c === "number" ? String(c) : c));
  const node = { type, props: props || {} };
  if (kids.length) node.children = kids;
  return node;
};
export const html = htm.bind(h);
/** 直接构造节点（少量动态位置用，避免模板里再嵌表达式） */
export const el = h;
export const TX = (text, props) => ({ type: "Text", props: { text: String(text ?? ""), ...props } });

// ---------------------------------------------------------------------------
// 图标
// ---------------------------------------------------------------------------
/** Lucide 图标 → 内联 SVG 字符串（currentColor 着色）。
 *  lucide 导出的键是 PascalCase（Radar / MonitorPlay），这里接受 kebab-case 写法。 */
const pascal = name => String(name).split(/[-_\s]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join("");
export const lucide = name => {
  const node = icons[name] || icons[pascal(name)];
  if (!node) return "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")} />`).join("")}</svg>`;
};

/** Iconify 远程图标（品牌 favicon、国旗）：运行时从 api.iconify.design 拉取，localStorage 缓存。
 *  面板 / 刘海直接用 Icon name；系统小组件只接受内联 SVG，所以这里缓存 SVG 字符串给小组件用。 */
const ICONIFY_API = "https://api.iconify.design";
const SVG_CACHE_KEY = "net.iconify.v1";
const fetchLimit = pLimit(4);

export function loadSvgCache() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(SVG_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
function saveSvgCache() {
  try { globalThis.localStorage && globalThis.localStorage.setItem(SVG_CACHE_KEY, JSON.stringify(state.iconify)); } catch { /* 忽略 */ }
}

/** 预取一组 Iconify 名（如 selfhst:netflix、flagpack:jp），已缓存的跳过。
 *  按图标集分组走批量 JSON 接口：一次请求取多个图标，也避开单图端点的限流。 */
export async function preloadIcons(names) {
  const missing = names.filter(n => n && !state.iconify[n]);
  if (!missing.length) return;
  const groups = {};
  for (const n of missing) {
    const [prefix, name] = n.split(":");
    (groups[prefix] = groups[prefix] || []).push(name);
  }
  await Promise.all(Object.keys(groups).map(prefix => fetchLimit(async () => {
    try {
      const res = await fetch(`${ICONIFY_API}/${prefix}.json?icons=${groups[prefix].join(",")}`);
      if (!res.ok) return;
      const data = await res.json();
      const w = data.width || 24, h = data.height || 24;
      for (const [name, icon] of Object.entries(data.icons || {})) {
        const vw = icon.width || w, vh = icon.height || h;
        state.iconify[`${prefix}:${name}`] =
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}">${icon.body}</svg>`;
      }
    } catch { /* 失败下次再试 */ }
  })));
  saveSvgCache();
}

export const Icon = (name, size, color, extra) =>
  html`<Icon svg=${lucide(name)} width=${size} height=${size} fontSize=${size} textColor=${color} shrink=${0} ...${extra || {}} />`;

/** Iconify 远程图标 → Image（data URI）。不经过宿主的图标代理，彩色完整保留，小组件同一套。 */
export const remoteSvg = name => (state.iconify && state.iconify[name]) || "";

export const Remote = (name, width, height, extra) => {
  const svg = remoteSvg(name);
  if (!svg) return html`<Box width=${width} height=${height} shrink=${0} />`;
  return html`<Image src=${"data:image/svg+xml," + encodeURIComponent(svg)} width=${width} height=${height} shrink=${0} ...${extra || {}} />`;
};

// ---------------------------------------------------------------------------
// 颜色阈值
// ---------------------------------------------------------------------------
export const C = () => palette(state.isDark);
export const scoreColor = n => { const c = C(); return n >= SCORE_GOOD ? c.green : n >= SCORE_WARN ? c.amber : c.red; };
export const riskColor = r => { const c = C(); return r === "低风险" ? c.green : r === "中风险" ? c.amber : r === "高风险" ? c.red : c.dim; };
export const latencyColor = ms => { const c = C(); return !ms ? c.red : ms <= LAT_GOOD ? c.green : ms <= LAT_WARN ? c.amber : c.red; };
