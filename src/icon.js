// 品牌图标（Iconify 远程名）与看板图标。

import { lucide } from "./kit.js";

// selfhst 集合就是各家官网 favicon，与原脚本内嵌的 PNG 同源。
// 宿主不对 Iconify 图标着色，所以不用单色的 simple-icons；Disney+ / Grok 的单色 logo 加 tile（白色小方块），深浅色下都清晰。
export const BRAND = {
  netflix: { icon: "selfhst:netflix" },
  disney: { icon: "selfhst:disney-plus", tile: "#FFFFFF" },
  spotify: { icon: "selfhst:spotify" },
  tiktok: { icon: "selfhst:tiktok" },
  youtube: { icon: "selfhst:youtube" },
  prime: { icon: "selfhst:amazon-prime-video" },
  chatgpt: { icon: "selfhst:chatgpt" },
  claude: { icon: "selfhst:claude" },
  gemini: { icon: "selfhst:google-gemini" },
  deepseek: { icon: "selfhst:deepseek" },
  grok: { icon: "selfhst:grok", tile: "#FFFFFF" },
  perplexity: { icon: "selfhst:perplexity-ai" },
};
export const BRAND_IDS = Object.keys(BRAND);
export const brandOf = id => (BRAND[id] && BRAND[id].icon) || "lucide:circle-help";
export const brandTile = id => (BRAND[id] && BRAND[id].tile) || null;

// 托盘图标：Lucide radar 的内联 SVG（currentColor + iconTemplate → 自适应深浅色）
export const NET_ICON = "data:image/svg+xml," + encodeURIComponent(lucide("radar"));
