// 尺寸、阈值与探测目标（唯一定义处）。

export const W = 528;          // 面板宽度 DIP（取自原图）
export const PAD = 18;         // 左右留白
export const REFRESH_MS = 15 * 60_000;  // 快照有效期：面板展开超过即补测

export const TITLE = "网络诊断雷达";

// 阈值：评分 / 风险 / 延迟（与原脚本一致）
export const SCORE_GOOD = 75;
export const SCORE_WARN = 45;
export const LAT_GOOD = 220;
export const LAT_WARN = 500;

export const GLOBAL_LATENCY = [
  "https://cp.cloudflare.com/generate_204",
  "https://www.gstatic.com/generate_204",
  "https://www.google.com/generate_204",
];

export const LOCAL_LATENCY = [
  "http://connect.rom.miui.com/generate_204",
  "http://wifi.vivo.com.cn/generate_204",
  "https://www.baidu.com/favicon.ico",
  "https://www.qq.com/favicon.ico",
];

export const QUIC_TRACE = [
  "https://cloudflare-quic.com/cdn-cgi/trace",
  "https://www.cloudflare.com/cdn-cgi/trace",
];

export const MEDIA = [
  { id: "netflix", name: "Netflix", url: "https://www.netflix.com/title/81215567" },
  { id: "disney", name: "Disney+", url: "https://www.disneyplus.com/" },
  { id: "spotify", name: "Spotify", url: "https://open.spotify.com/" },
  { id: "tiktok", name: "TikTok", url: "https://www.tiktok.com/" },
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com/" },
  { id: "prime", name: "Prime", url: "https://www.primevideo.com/" },
];

export const AI = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "claude", name: "Claude", url: "https://claude.ai/" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/" },
  { id: "deepseek", name: "DeepSeek", url: "https://chat.deepseek.com/" },
  { id: "grok", name: "Grok", url: "https://grok.com/" },
  { id: "perplexity", name: "Perplexity", url: "https://www.perplexity.ai/" },
];
