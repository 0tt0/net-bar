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

// HTTP/3 信号：宿主 fetch 协商到 h3 时 trace 里是 http=h3，只是「HTTP/3 可用」的信号，
// 不等于 UDP 443 没被封（见 UDP_TARGETS 的近似探测）。
export const QUIC_TRACE = [
  "https://cloudflare-quic.com/cdn-cgi/trace",
  "https://www.cloudflare.com/cdn-cgi/trace",
];

// TLS 握手：真实 TCP+TLS 握手耗时，与上面的 HTTP 往返延迟分开看。
// build.mjs 据此生成 <network origin="tls://host:443"> 权限，改这里就够。
export const TLS_PORT = 443;
export const TLS_TARGETS = ["cp.cloudflare.com", "www.google.com"];
export const TLS_TIMEOUT = 3000;

// UDP 443 近似探测：发一个未分配版本的 QUIC 长头包，收到任意回包就算「UDP 443 未被封」。
// 只能走直连；宿主经代理时必然失败（宿主自己报 UDP is unavailable through the selected proxy）。
export const UDP_TARGETS = [{ host: "cloudflare-quic.com", port: 443 }];
export const UDP_TIMEOUT = 2500;

// DNS 对照：系统解析 vs 1.1.1.1:53，比较耗时与 A 记录是否一致。
// build.mjs 据此生成 <dns name=…> 权限。
export const DNS_QUERY = { name: "cp.cloudflare.com", server: "1.1.1.1:53" };
export const DNS_TIMEOUT = 4000;
export const DNS_GOOD = 80;
export const DNS_WARN = 250;

// 省电自适应：连续成功 15m 一轮，失败 / 切网后 60s 补测
export const RETRY_MS = 60_000;

// 告警：同一 group 聚在一起，tag 去重（同 tag 的通知会互相替换）
export const ALERT_GROUP = "net-radar";

// Surge HTTP API 默认端口：不通时用它查占用者
export const SURGE_PORT = 6171;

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
