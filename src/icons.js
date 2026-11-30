// 图标：UI 图标用 lucide（esm.sh 运行时），品牌与国旗用 Iconify 远程 SVG（批量拉取 + 缓存）。

import { icons } from "https://esm.sh/lucide";
import pLimit from "https://esm.sh/p-limit";
import { state } from "./store.js";

/** lucide 导出 PascalCase 键（TriangleAlert），这里接受 kebab-case */
const pascal = name => String(name).split(/[-_\s]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join("");

/** Lucide 图标 → 内联 SVG（currentColor，跟随主题） */
export const lucide = name => {
  const node = icons[name] || icons[pascal(name)];
  if (!node) return "";
  const body = node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")} />`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
};

// ---------------------------------------------------------------------------
// Iconify：按图标集批量请求，避开单图端点的限流
// ---------------------------------------------------------------------------
const API = "https://api.iconify.design";
const ICONS_KEY = "net.icons.v1";
const limit = pLimit(4);

export const brand = {
  netflix: "selfhst:netflix",
  disney: "selfhst:disney-plus",
  spotify: "selfhst:spotify",
  tiktok: "selfhst:tiktok",
  youtube: "selfhst:youtube",
  prime: "selfhst:amazon-prime-video",
  chatgpt: "selfhst:chatgpt",
  claude: "selfhst:claude",
  gemini: "selfhst:google-gemini",
  deepseek: "selfhst:deepseek",
  grok: "selfhst:grok",
  perplexity: "selfhst:perplexity-ai",
};
export const brandIds = Object.values(brand);

/** 单色 logo 需要白色底块才在深色下可见 */
export const needsTile = id => id === "disney" || id === "grok";

export const svg = name => state.icons[name] || "";

/** data URI 版（Image 组件用，彩色完整保留） */
export const src = name => {
  const body = svg(name);
  return body ? `data:image/svg+xml,${encodeURIComponent(body)}` : "";
};

/** 预取：按图标集分组，一次请求取多个 */
export async function preload(names) {
  const missing = [...new Set(names.filter(n => n && !state.icons[n]))];
  if (!missing.length) return;
  const sets = {};
  for (const name of missing) {
    const [set, icon] = name.split(":");
    (sets[set] = sets[set] || []).push(icon);
  }
  await Promise.all(Object.keys(sets).map(set => limit(async () => {
    try {
      const res = await fetch(`${API}/${set}.json?icons=${sets[set].join(",")}`);
      if (!res.ok) return;
      const data = await res.json();
      for (const [name, icon] of Object.entries(data.icons || {})) {
        const w = icon.width || data.width || 24;
        const h = icon.height || data.height || 24;
        state.icons[`${set}:${name}`] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${icon.body}</svg>`;
      }
    } catch { /* 失败下次再试 */ }
  })));
  try { globalThis.localStorage.setItem(ICONS_KEY, JSON.stringify(state.icons)); } catch { /* 忽略 */ }
}
