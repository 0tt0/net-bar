// 诊断网络层：带超时的 fetch、并发池、出口 IP / 纯净度 / 延迟 / QUIC / 服务可用性 / Surge HTTP API。
// 逻辑移植自原 Scripting 脚本 src/diagnose.ts、src/net.ts、src/surge.ts，按宿主能力做了两处替换：
//   Device.networkInterfaces() → $metrix.system("metrics.net.interfaces")
//   网关 / DNS 服务器地址读不到 → 改为「内网 IP」，DNS 显示「系统」（与原版一致）
import { GLOBAL_LATENCY_URLS, MAINLAND_LATENCY_URLS, QUIC_TRACE_URLS } from "./constants.js";
import pLimit from "https://esm.sh/p-limit";
import { t } from "./i18n.js";

// 国内运营商 / 云厂商的中文简称走 i18n（英文界面显示 China Telecom 等）
const zh = t;


// 宿主每 Worker 仅 4 个并发 fetch，超出的排队；超时计时在真正拿到槽位后才开始，
// 否则排队中的请求会被自己的计时器误杀成「超时」。
const limit = pLimit(4);

/** 带超时的 GET。redirect:"manual"：3xx 也可达（与原脚本「状态码 < 500 即可用」一致），
 *  且避免跟随跨域重定向时逐跳消耗网络权限。 */
export function httpText(url, timeoutMs = 9000) {
  return limit(async () => {
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        // 宿主自带 User-Agent: Metrix.Bar/<version>；自定义 UA/Cache-Control 头会让 fetch 直接抛错
        headers: { Accept: "application/json,text/plain,text/html,*/*" },
      });
      const text = await res.text();
      return { ok: res.status >= 200 && res.status < 500, status: res.status, text, ms: Math.max(1, Date.now() - started) };
    } catch (_) {
      return { ok: false, status: 0, text: "", ms: Math.max(1, Date.now() - started) };
    } finally {
      clearTimeout(timer);
    }
  });
}

export async function httpJson(url, timeoutMs = 9000) {
  const r = await httpText(url, timeoutMs);
  if (!r.text) return { ok: false, status: r.status, data: null, ms: r.ms };
  try {
    return { ok: r.status > 0 && r.status < 500, status: r.status, data: JSON.parse(r.text), ms: r.ms };
  } catch (_) {
    return { ok: false, status: r.status, data: null, ms: r.ms };
  }
}

export const clean = v => (v === null || v === undefined ? "" : String(v).trim());

/* ------------------------------------------------------------------ */
/* 文本小工具                                                            */
/* ------------------------------------------------------------------ */

const COUNTRY_NAMES = {
  中国: "CN", 中国大陆: "CN", 台湾: "TW", 台湾省: "TW", 香港: "HK", 澳门: "MO", 日本: "JP", 韩国: "KR", 新加坡: "SG",
  美国: "US", 英国: "GB", 德国: "DE", 法国: "FR", 荷兰: "NL", 俄罗斯: "RU", 加拿大: "CA", 澳大利亚: "AU", 印度: "IN",
  土耳其: "TR", 越南: "VN", 泰国: "TH", 马来西亚: "MY", 菲律宾: "PH", 印度尼西亚: "ID", 阿联酋: "AE", 巴西: "BR",
  阿根廷: "AR", 南非: "ZA", 尼日利亚: "NG", 巴基斯坦: "PK", 乌克兰: "UA",
};

export function countryCode(value) {
  const text = clean(value).toUpperCase();
  if (/^[A-Z]{2}$/.test(text)) return text;
  const name = clean(value);
  if (!name) return "";
  for (const key of Object.keys(COUNTRY_NAMES)) if (name.includes(key)) return COUNTRY_NAMES[key];
  return "";
}

/** 国旗 Iconify 名（flagpack 长方形国旗，与原脚本的 PNG 国旗同形）；没有国家码返回空串 */
export const flagIcon = cc => { const code = countryCode(cc); return code ? `flagpack:${code.toLowerCase()}` : ""; };

export function maskIP(ip) {
  const v = clean(ip);
  if (!v) return v;
  const p = v.split(".");
  if (p.length === 4) return `${p[0]}.${p[1]}.*.*`;
  const g = v.split(":");
  if (g.length > 2) return `${g.slice(0, 2).join(":")}:***`;
  return v;
}

export function shortCarrier(value) {
  const text = clean(value);
  if (!text) return "";
  if (/移动|cmcc|china mobile/i.test(text)) return zh("中国移动");
  if (/联通|unicom/i.test(text)) return zh("中国联通");
  if (/电信|telecom|chinanet/i.test(text)) return zh("中国电信");
  if (/广电|broadnet/i.test(text)) return zh("中国广电");
  if (/教育|edu\.cn/i.test(text)) return zh("教育网");
  if (/阿里|alibaba|aliyun/i.test(text)) return zh("阿里云");
  if (/腾讯|tencent/i.test(text)) return zh("腾讯云");
  return text.length > 14 ? text.slice(0, 14) : text;
}

export function shortIsp(value) {
  const text = clean(value);
  if (!text) return "未知";
  if (/china mobile|cmcc/i.test(text)) return zh("中国移动");
  if (/china unicom|unicom/i.test(text)) return zh("中国联通");
  if (/china telecom|chinanet/i.test(text)) return zh("中国电信");
  if (/oracle/i.test(text)) return "Oracle";
  if (/chunghwa|hinet/i.test(text)) return "中华电信";
  if (/taiwan mobile|taiwanmobile/i.test(text)) return "台湾大哥大";
  if (/kddi|ntt/i.test(text)) return "KDDI";
  if (/softbank/i.test(text)) return "SoftBank";
  if (/amazon|aws/i.test(text)) return "AWS";
  if (/google/i.test(text)) return "Google";
  if (/cloudflare/i.test(text)) return "Cloudflare";
  if (/digitalocean/i.test(text)) return "DigitalOcean";
  if (/microsoft|azure/i.test(text)) return "Azure";
  if (/tencent/i.test(text)) return zh("腾讯云");
  if (/alibaba|aliyun/i.test(text)) return zh("阿里云");
  const first = text.split(/[,，]/)[0].split(/\s{2,}/)[0];
  return first.length > 18 ? `${first.slice(0, 17)}…` : first;
}

/** 去掉「中国」前缀，只保留最后两级地区 */
export function shortArea(area) {
  const parts = String(area || "").replace(/中国大陆|中国/g, " ").split(/\s+/).filter(Boolean);
  if (!parts.length) return "中国大陆";
  const uniq = [];
  for (const p of parts) if (!uniq.includes(p)) uniq.push(p);
  return uniq.slice(-2).join(" ");
}

/** 节点名里常带国旗/图标，有的字体渲染成方框，显示前清一下 */
export function prettyName(value) {
  const raw = clean(value);
  if (!raw) return "";
  const stripped = raw
    .replace(/[\u{1F000}-\u{1FAFF}]/gu, "")
    .replace(/[\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/[\u{E0020}-\u{E007F}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return stripped || raw;
}

/* ------------------------------------------------------------------ */
/* IP 判定                                                               */
/* ------------------------------------------------------------------ */

function parseIPv4(ip) {
  const p = clean(ip).split(".");
  if (p.length !== 4) return null;
  const v = p.map(Number);
  if (v.some(x => !Number.isInteger(x) || x < 0 || x > 255)) return null;
  return v;
}
export const isPrivateIPv4 = (ip) => {
  const p = parseIPv4(ip);
  return !!p && (p[0] === 10 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168));
};
export const isCGNATIPv4 = (ip) => {
  const p = parseIPv4(ip);
  return !!p && p[0] === 100 && p[1] >= 64 && p[1] <= 127;
};
export const isPublicIPv4 = (ip) => {
  const p = parseIPv4(ip);
  return !!p && !isPrivateIPv4(ip) && !isCGNATIPv4(ip) && p[0] !== 0 && p[0] !== 127 && p[0] < 224 && !(p[0] === 169 && p[1] === 254);
};
export function detectNAT(localIP, exitIP) {
  if (!localIP || !exitIP) return "未知";
  if (isCGNATIPv4(localIP)) return "CGNAT";
  if (isPrivateIPv4(localIP) && isPublicIPv4(exitIP)) return "Open";
  if (isPublicIPv4(localIP)) return "Open";
  if (isPrivateIPv4(localIP)) return "NAT";
  return "未知";
}

/* ------------------------------------------------------------------ */
/* 出口 IP / 纯净度                                                       */
/* ------------------------------------------------------------------ */

const EMPTY_FLAGS = () => ({ proxy: false, vpn: false, tor: false, abuser: false, hosting: false, datacenter: false, mobile: false, residential: false });

function classifyKind(f) {
  if (f.mobile) return "移动网络";
  if (f.residential) return "住宅 IP";
  if (f.datacenter || f.hosting) return "商业机房";
  if (f.proxy || f.vpn) return "住宅 IP";
  return "未知网络";
}

function purityScore(f, kind) {
  let score = kind === "住宅 IP" || kind === "移动网络" ? 92 : kind === "商业机房" ? 78 : 72;
  const pv = (f.proxy ? 1 : 0) + (f.vpn ? 1 : 0);
  if (f.tor) score -= 55;
  if (f.abuser) score -= 35;
  if (pv >= 2) score -= 30;
  else if (pv === 1) score -= 16;
  if (kind === "商业机房" || f.datacenter || f.hosting) score -= 8;
  if ((kind === "住宅 IP" || kind === "移动网络") && !f.proxy && !f.vpn && !f.tor && !f.abuser) score += 3;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function riskLevel(f, score) {
  const pv = (f.proxy ? 1 : 0) + (f.vpn ? 1 : 0);
  if (f.tor || f.abuser || score < 45 || (pv >= 2 && score < 60)) return "高风险";
  if (score < 75 || f.datacenter || f.hosting || pv > 0) return "中风险";
  return "低风险";
}

export async function collectExit() {
  const stamp = Date.now();
  const [a0, b0, c0, d0] = await Promise.all([
    httpJson(`http://ip-api.com/json/?lang=zh-CN&fields=status,message,query,country,countryCode,regionName,city,isp,org,as,asname,proxy,hosting,mobile&_=${stamp}`, 9000),
    httpJson(`https://ipwho.is/?lang=zh-CN&_=${stamp}`, 9000),
    httpJson(`https://api.ipapi.is/?_=${stamp}`, 9000),
    httpJson(`https://ipinfo.io/json?_=${stamp}`, 9000),
  ]);
  const a = a0.data || null, b = b0.data || null, c = c0.data || null, d = d0.data || null;
  const f = EMPTY_FLAGS();

  const ip = clean(a?.query) || clean(b?.ip) || clean(c?.ip) || clean(d?.ip);
  const cc = countryCode(a?.countryCode) || countryCode(b?.country_code) || countryCode(c?.location?.country_code) || countryCode(d?.country);
  const country = clean(a?.country) || clean(b?.country) || clean(c?.location?.country) || clean(d?.country);
  const region = clean(a?.regionName) || clean(b?.region) || clean(c?.location?.state) || clean(d?.region);
  const city = clean(a?.city) || clean(b?.city) || clean(c?.location?.city) || clean(d?.city);
  let isp = clean(a?.isp) || clean(b?.connection?.isp) || clean(b?.connection?.org) || clean(c?.company?.name);
  let org = clean(a?.org) || clean(b?.connection?.org) || clean(c?.asn?.org);
  let asn = clean(a?.as) || (b?.connection?.asn ? `AS${b.connection.asn}` : "") || (c?.asn?.asn ? `AS${c.asn.asn}` : "");
  if (!asn && clean(d?.org)) {
    const m = clean(d.org).match(/^(AS\d+)\s+(.*)$/);
    if (m) { asn = m[1]; org = org || m[2]; } else org = org || clean(d.org);
  }
  if (!isp) isp = org;

  if (a) { f.proxy = f.proxy || a.proxy === true; f.hosting = f.hosting || a.hosting === true; f.mobile = f.mobile || a.mobile === true; }
  if (c) {
    f.mobile = f.mobile || c.is_mobile === true;
    f.datacenter = f.datacenter || c.is_datacenter === true;
    f.proxy = f.proxy || c.is_proxy === true;
    f.vpn = f.vpn || c.is_vpn === true;
    f.tor = f.tor || c.is_tor === true;
    f.abuser = f.abuser || c.is_abuser === true;
  }

  if (!ip) return { ip: "", cc: "", country: "", region: "", city: "", isp: "", asn: "", org: "", proxy: false, hosting: false, mobile: false, kind: "未知网络", purity: 0, risk: "未知" };

  f.residential = !f.datacenter && !f.hosting && !f.proxy && !f.vpn && !f.tor && !f.mobile;
  const kind = classifyKind(f);
  const purity = purityScore(f, kind);
  return { ip, cc, country, region, city, isp, asn, org, proxy: f.proxy || f.vpn, hosting: f.hosting || f.datacenter, mobile: f.mobile, kind, purity, risk: riskLevel(f, purity) };
}

/** 国内出口（分流规则通常走直连），用来判断本地运营商与归属地。 */
export async function collectLocalExit() {
  const [ipip, plain] = await Promise.all([httpText("https://myip.ipip.net", 7000), httpText("https://ip.3322.net", 7000)]);
  let ip = "", area = "", carrier = "";
  const text = clean(ipip.text);
  const ipMatched = text.match(/IP[：:\s]*(\d{1,3}(?:\.\d{1,3}){3})/i);
  if (ipMatched) ip = ipMatched[1];
  const fromMatched = text.match(/来自于[：:\s]*(.+)/);
  if (fromMatched) {
    const parts = fromMatched[1].trim().split(/\s+/).filter(Boolean);
    if (parts.length) { carrier = parts[parts.length - 1]; area = parts.slice(0, -1).join(" "); }
  }
  if (!ip) {
    const m = clean(plain.text).match(/(\d{1,3}(?:\.\d{1,3}){3})/);
    if (m) ip = m[1];
  }
  if (ip && (!area || !carrier)) {
    const detail = await httpJson(`http://ip-api.com/json/${ip}?lang=zh-CN&fields=status,country,regionName,city,isp,org&_=${Date.now()}`, 7000);
    const data = detail.data || null;
    if (data && data.status === "success") {
      area = area || [clean(data.country), clean(data.regionName), clean(data.city)].filter(Boolean).join(" ");
      carrier = carrier || clean(data.isp) || clean(data.org);
    }
  }
  return { ip, area: area || "中国大陆", carrier: shortCarrier(carrier) };
}

/* ------------------------------------------------------------------ */
/* 延迟 / QUIC / 服务                                                     */
/* ------------------------------------------------------------------ */

const bust = (url) => url + (url.includes("?") ? "&" : "?") + `_=${Date.now()}`;

/** 多目标并发取最快可达值；全部失败返回 0 */
export async function measureLatency(urls) {
  const rs = await Promise.all(urls.map(u => httpText(bust(u), 7000)));
  const passed = rs.filter(r => r.ok).sort((x, y) => x.ms - y.ms);
  return passed.length ? passed[0].ms : 0;
}

export async function detectQuic() {
  const rs = await Promise.all(QUIC_TRACE_URLS.map(u => httpText(bust(u), 7000)));
  let reachable = false;
  for (const r of rs) {
    if (!r.ok || !r.text) continue;
    reachable = true;
    const m = r.text.match(/^http=(.+)$/m);
    const proto = m ? m[1].trim().toLowerCase() : "";
    if (proto.includes("h3") || proto.includes("http/3")) return { ok: true, reachable: true };
  }
  return { ok: false, reachable };
}

export async function testServices(defs, cc) {
  return Promise.all(defs.map(async s => {
    const r = await httpText(bust(s.url), 9000);
    return { id: s.id, name: s.name, ok: r.ok, cc, policy: "" };
  }));
}

/* ------------------------------------------------------------------ */
/* 本机网络（宿主 metrics 接口）                                           */
/* ------------------------------------------------------------------ */

/** 宿主没有 Device.networkInterfaces()：用 metrics.net.interfaces 读接口与地址。
 *  en0 视为 Wi‑Fi（MacBook 默认），其余 en* 视为以太网，utun 为 VPN 隧道。 */
export async function readLocalNetwork() {
  const out = { net: "未知网络", ip: "", iface: "", v6: false, vpn: false };
  let list = [];
  try {
    if (!(await $metrix.caniuse("metrics.net.interfaces"))) return out;
    list = await $metrix.system("metrics.net.interfaces");
  } catch (_) { return out; }
  if (!Array.isArray(list)) return out;

  const rank = (name) => (/^en0$/.test(name) ? 0 : /^en\d+$/.test(name) ? 1 : /^pdp_ip/.test(name) ? 2 : 100);
  let best = null;
  for (const item of list) {
    const name = clean(item?.name);
    const flags = Array.isArray(item?.flags) ? item.flags.map(x => String(x).toLowerCase()) : [];
    const up = !flags.length || flags.includes("up");
    if (!up) continue;
    for (const a of item?.addrs || []) {
      const addr = clean(a?.addr ?? a).split("%")[0].split("/")[0];
      if (!addr || addr.startsWith("127.") || addr === "::1") continue;
      if (addr.includes(":")) {
        if (!addr.toLowerCase().startsWith("fe80")) out.v6 = true;
        continue;
      }
      if (/^utun/.test(name)) out.vpn = true;
      const r = rank(name);
      if (r < 100 && (!best || r < best.rank)) best = { rank: r, name, ip: addr };
    }
  }
  if (best) {
    out.ip = best.ip;
    out.iface = best.name;
    out.net = best.name === "en0" ? "WiFi" : "以太网";
  } else if (out.vpn) out.net = "VPN";
  return out;
}

export async function hostOnline() {
  try {
    const s = await $metrix.system("network.status");
    return typeof s?.online === "boolean" ? s.online : null;
  } catch (_) { return typeof navigator.onLine === "boolean" ? navigator.onLine : null; }
}

/* ------------------------------------------------------------------ */
/* Surge HTTP API（可选）：出站模式 / 当前节点 / 协议                         */
/* ------------------------------------------------------------------ */

const MODE_LABEL = { rule: "规则分流", proxy: "全局代理", global: "全局代理", direct: "全部直连" };
const PROTOCOL_ALIASES = {
  vmess: "VMess", vless: "VLESS", trojan: "Trojan", "trojan-go": "Trojan", hysteria2: "HY2", hysteria: "HY2", hy2: "HY2",
  tuic: "TUIC", ss2022: "SS", shadowsocks: "SS", snell: "Snell", wireguard: "WireGuard", anytls: "AnyTLS", ssh: "SSH",
  http: "HTTP", https: "HTTPS", socks5: "SOCKS5", relay: "Relay", direct: "直连",
};
const NAME_PROTOCOL = [
  ["vless", "VLESS"], ["vmess", "VMess"], ["trojan", "Trojan"], ["hysteria2", "HY2"], ["hysteria", "HY2"], ["hy2", "HY2"],
  ["tuic", "TUIC"], ["ss2022", "SS"], ["shadowsocks", "SS"], ["anytls", "AnyTLS"], ["snell", "Snell"], ["wireguard", "WireGuard"], ["ssh", "SSH"], ["reality", "Reality"],
];
const PREFERRED_GROUPS = ["节点选择", "代理", "机场", "节点", "手动", "选择", "Proxy", "主线", "主", "Default"];

const asStr = v => (typeof v === "string" ? v.trim() : "");
function normalizeProtocol(v) {
  const text = String(v ?? "").toLowerCase().trim();
  if (!text) return "";
  if (PROTOCOL_ALIASES[text]) return PROTOCOL_ALIASES[text];
  for (const k of Object.keys(PROTOCOL_ALIASES)) if (text.includes(k)) return PROTOCOL_ALIASES[k];
  return "";
}
function protocolFromName(name) {
  const text = String(name || "").toLowerCase();
  for (const [k, label] of NAME_PROTOCOL) if (text.includes(k)) return label;
  return "";
}
const keyOf = (name) => String(name || "").replace(/[\s\u200b-\u200f\uFEFF]+/g, "").replace(/[。．.、,，:：]+$/g, "").toLowerCase();

function parsePolicyGroups(data) {
  const groups = new Map(), members = new Map(), order = [];
  if (!data || typeof data !== "object") return { groups, members, order };
  const pairs = Array.isArray(data)
    ? data.map(item => [asStr(item?.name ?? item?.group), item])
    : Object.keys(data).map(k => [k, data[k]]);
  for (const [key, raw] of pairs) {
    if (!key) continue;
    order.push(key);
    const list = Array.isArray(raw) ? raw : [raw];
    const self = list[0];
    if (!self || typeof self !== "object") continue;
    const name = asStr(self.name) || asStr(self.selected) || asStr(self.policy);
    groups.set(key, { isGroup: !!name && name !== key, selected: name || key, type: asStr(self.typeDescription) || asStr(self.type) || asStr(self.protocol) });
    for (const item of list) {
      const memberName = asStr(item?.name);
      if (!memberName || memberName === key || members.has(memberName)) continue;
      members.set(memberName, { type: asStr(item.typeDescription) || asStr(item.type) || "", group: key });
    }
  }
  return { groups, members, order };
}

function lookupMember(members, node) {
  const exact = members.get(node);
  if (exact) return exact;
  const wanted = keyOf(node);
  for (const [name, m] of members) if (keyOf(name) === wanted) return m;
  return null;
}

function resolveNode(groups, start) {
  let current = start, group = "";
  const visited = new Set();
  for (let hop = 0; hop < 6; hop += 1) {
    const e = groups.get(current);
    if (!e) return { node: "", type: "", group };
    if (!e.isGroup) return { node: current, type: e.type, group };
    if (!group) group = current;
    const next = e.selected;
    if (!next || visited.has(next)) break;
    visited.add(next);
    current = next;
  }
  const e = groups.get(current);
  return !e || e.isGroup ? { node: "", type: "", group } : { node: current, type: e.type, group };
}

export async function readSurgeState(apiBase, key) {
  if (!key || !apiBase) return { info: null, error: "" };
  const q = `x-key=${encodeURIComponent(key)}`;
  const [outbound, groupsRes, recentRes] = await Promise.all([
    httpJson(`${apiBase}/v1/outbound?${q}`, 2500),
    httpJson(`${apiBase}/v1/policy_groups?${q}`, 2500),
    httpJson(`${apiBase}/v1/requests/recent?${q}`, 3000),
  ]);
  if (outbound.status === 401 || groupsRes.status === 401) return { info: null, error: "x-key 无效" };
  if (!outbound.ok && !groupsRes.ok) return { info: null, error: "连不上 Surge HTTP API" };

  const modeRaw = asStr(outbound.data?.mode);
  const mode = MODE_LABEL[modeRaw] || modeRaw || "规则分流";
  if (modeRaw === "direct") return { info: { mode, policy: "", node: "直连出口", protocol: "" }, error: "" };

  const { groups, members, order } = parsePolicyGroups(groupsRes.data);
  if (!groups.size && !members.size) return { info: null, error: "没有读到策略组" };

  // ① 最近请求里出现最多的出口 = 此刻真正在跑流量的节点
  const recent = Array.isArray(recentRes.data) ? recentRes.data : recentRes.data?.requests;
  const counter = new Map();
  for (const item of Array.isArray(recent) ? recent : []) {
    const name = asStr(item?.policyName);
    if (!name || /^(DIRECT|REJECT|REJECT-TINYGIF|OUTBOUND)/i.test(name)) continue;
    counter.set(name, (counter.get(name) || 0) + 1);
  }
  const busiest = Array.from(counter.entries()).sort((a, b) => b[1] - a[1])[0];
  if (busiest) {
    const member = lookupMember(members, busiest[0]);
    return { info: { mode, policy: member?.group || "", node: busiest[0], protocol: normalizeProtocol(member?.type) || protocolFromName(busiest[0]) }, error: "" };
  }

  // ② 没有最近请求（刚启动 / 全直连），退回策略组链
  const starts = [];
  const refCount = new Map();
  for (const e of groups.values()) if (e.isGroup) refCount.set(e.selected, (refCount.get(e.selected) || 0) + 1);
  Array.from(refCount.entries()).sort((a, b) => b[1] - a[1]).forEach(([n]) => { if (!starts.includes(n)) starts.push(n); });
  order
    .filter(n => groups.get(n)?.isGroup)
    .map((n, i) => ({ n, s: PREFERRED_GROUPS.findIndex(g => n.toLowerCase().includes(g.toLowerCase())) }))
    .map(x => ({ ...x, s: x.s >= 0 ? 100 - x.s : 40 }))
    .sort((a, b) => b.s - a.s)
    .forEach(x => { if (!starts.includes(x.n)) starts.push(x.n); });
  for (const start of starts) {
    const r = resolveNode(groups, start);
    if (!r.node) continue;
    const member = lookupMember(members, r.node);
    return { info: { mode, policy: r.group || start, node: r.node, protocol: normalizeProtocol(r.type || member?.type) || protocolFromName(r.node) }, error: "" };
  }
  return { info: null, error: "没找到当前节点" };
}

/* ------------------------------------------------------------------ */
/* 远程快照（Surge 脚本 SYNC 出来的 JSON，可选）                            */
/* ------------------------------------------------------------------ */

export async function fetchRemoteSnapshot(url) {
  if (!url) return null;
  const r = await httpJson(url, 6000);
  const d = r.data;
  if (!d || typeof d !== "object" || !d.exit || !d.local || typeof d.ts !== "number") return null;
  return {
    v: 1, ts: Number(d.ts), src: d.src === "surge" ? "surge" : "self", masked: d.masked === true,
    exit: d.exit, local: d.local,
    lat: { proxy: Number(d?.lat?.proxy) || 0, local: Number(d?.lat?.local) || 0 },
    quic: { ok: d?.quic?.ok === true, reachable: d?.quic?.reachable === true },
    media: Array.isArray(d.media) ? d.media : [], ai: Array.isArray(d.ai) ? d.ai : [],
    surge: d.surge, cost: Number(d.cost) || 0,
  };
}
