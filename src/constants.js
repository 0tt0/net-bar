// 风格与尺寸常量（唯一定义处，build.mjs 打包进 .bar）。
// 配色沿用原 Scripting 脚本的 light/dark 双色表（ui.tsx 的 adaptive()），由 ui 层按 state.isDark 选表。

export const W = 528;          // 面板宽度（DIP），取自原图窗口宽度
export const H = 620;          // 面板最小高度（原图 635，略收）
export const PAD = 18;         // 左右留白
export const REFRESH_MS = 15 * 60_000; // 快照有效期；面板展开时超过即补测

export const TITLE = "网络诊断雷达";

// light / dark 两套色板：键名与原脚本 C 一致，值分别为 [浅色, 深色]
const PALETTE = {
  bg: ["#F1F2F6", "#2B2B2F"],
  window: ["#FAFAFC", "#2F2F36"],
  card: ["#FFFFFF", "#35353A"],
  soft: ["#EEF0F5", "#3E3E45"],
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
  iconSurface: ["#3C3C4314", "#FFFFFF0F"],
  subtleSurface: ["#3C3C4312", "#FFFFFF14"],
  blueTint: ["#0066CC1A", "#0A84FF29"],
  greenTint: ["#16803C1A", "#32D74B29"],
  redTint: ["#D7263A1A", "#FF453A29"],
  ringTrack: ["#3C3C4329", "#FFFFFF24"],
  footer: ["#3C3C430A", "#00000029"],
};

/** 按深浅色取整套色板 */
export function palette(isDark) {
  const out = {};
  for (const key of Object.keys(PALETTE)) out[key] = PALETTE[key][isDark ? 1 : 0];
  return out;
}

// ---- 探测目标 -------------------------------------------------------------

export const GLOBAL_LATENCY_URLS = [
  "https://cp.cloudflare.com/generate_204",
  "https://www.gstatic.com/generate_204",
  "https://www.google.com/generate_204",
];

export const MAINLAND_LATENCY_URLS = [
  "http://connect.rom.miui.com/generate_204",
  "http://wifi.vivo.com.cn/generate_204",
  "https://www.baidu.com/favicon.ico",
  "https://www.qq.com/favicon.ico",
];

export const QUIC_TRACE_URLS = [
  "https://cloudflare-quic.com/cdn-cgi/trace",
  "https://www.cloudflare.com/cdn-cgi/trace",
];

/** DNS 出口探测：A 记录返回的是替你查询的解析器地址 */
export const DNS_EGRESS_NAME = "o-o.myaddr.l.google.com";

export const MEDIA_SERVICES = [
  { id: "netflix", name: "Netflix", url: "https://www.netflix.com/title/81215567" },
  { id: "disney", name: "Disney+", url: "https://www.disneyplus.com/" },
  { id: "spotify", name: "Spotify", url: "https://open.spotify.com/" },
  { id: "tiktok", name: "TikTok", url: "https://www.tiktok.com/" },
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com/" },
  { id: "prime", name: "Prime", url: "https://www.primevideo.com/" },
];

export const AI_SERVICES = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "claude", name: "Claude", url: "https://claude.ai/" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/" },
  { id: "deepseek", name: "DeepSeek", url: "https://chat.deepseek.com/" },
  { id: "grok", name: "Grok", url: "https://grok.com/" },
  { id: "perplexity", name: "Perplexity", url: "https://www.perplexity.ai/" },
];

/** 评分 / 风险 / 延迟阈值（与原脚本一致） */
export const SCORE_GOOD = 75;
export const SCORE_WARN = 45;
export const LAT_GOOD = 220;
export const LAT_WARN = 500;
