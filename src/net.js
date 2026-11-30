// 取数与归一：出口 IP / 纯净度 / 延迟 / QUIC / 服务可用性 / Surge 出站 / 本机接口。
// HTTP 用 ofetch（超时、raw 响应、自动消费 body），并发用 p-limit，URL 用 ufo。

import { ofetch } from "https://esm.sh/ofetch";
import pLimit from "https://esm.sh/p-limit";
import { withQuery } from "https://esm.sh/ufo";
import { GLOBAL_LATENCY, LOCAL_LATENCY, MEDIA, AI, QUIC_TRACE } from "./constants.js";
import { area, carrier, clean, country, isp, prettyName } from "./format.js";

// 宿主每 Worker 只允许 4 个并发 fetch，其余排队；超时从拿到槽位开始算
const limit = pLimit(4);

/** GET 一次。redirect:"manual" 让 3xx 也算可达（与原脚本「状态码 < 500 即可用」一致），
 *  且不跟随跨域重定向、不额外消耗网络权限。 */
const call = (url, { json = false, timeout = 9000 } = {}) =>
  limit(async () => {
    const started = performance.now();
    try {
      const res = await ofetch.raw(withQuery(url, { _: Date.now() }), {
        timeout, retry: 0, redirect: "manual", ignoreResponseError: true,
        responseType: json ? "json" : "text",
      });
      const ok = res.status >= 200 && res.status < 500;
      return { ok, status: res.status, ms: Math.round(performance.now() - started), data: ok ? res._data : null };
    } catch {
      return { ok: false, status: 0, ms: Math.round(performance.now() - started), data: null };
    }
  });

const getText = (url, timeout) => call(url, { timeout });
const getJson = (url, timeout) => call(url, { json: true, timeout });

/* ------------------------------------------------------------------ */
/* 出口 IP、纯净度、风险                                                  */
/* ------------------------------------------------------------------ */

const FLAGS = { proxy: false, vpn: false, tor: false, abuser: false, hosting: false, datacenter: false, mobile: false, residential: false };

const kindOf = f => (f.mobile ? "移动网络" : f.residential ? "住宅IP" : f.datacenter || f.hosting ? "商业机房" : f.proxy || f.vpn ? "住宅IP" : "未知");

function purityOf(f, kind) {
  let score = kind === "住宅IP" || kind === "移动网络" ? 92 : kind === "商业机房" ? 78 : 72;
  const proxyVpn = (f.proxy ? 1 : 0) + (f.vpn ? 1 : 0);
  if (f.tor) score -= 55;
  if (f.abuser) score -= 35;
  score -= proxyVpn >= 2 ? 30 : proxyVpn === 1 ? 16 : 0;
  if (kind === "商业机房" || f.datacenter || f.hosting) score -= 8;
  if ((kind === "住宅IP" || kind === "移动网络") && !proxyVpn && !f.tor && !f.abuser) score += 3;
  return Math.max(0, Math.min(100, Math.round(score)));
}

const riskOf = (f, score) => {
  const proxyVpn = (f.proxy ? 1 : 0) + (f.vpn ? 1 : 0);
  if (f.tor || f.abuser || score < 45 || (proxyVpn >= 2 && score < 60)) return "高风险";
  if (score < 75 || f.datacenter || f.hosting || proxyVpn > 0) return "中风险";
  return "低风险";
};

/** 四源合并：ip-api / ipwho.is / ipapi.is / ipinfo */
export async function exitInfo() {
  const [a0, b0, c0, d0] = await Promise.all([
    getJson("http://ip-api.com/json/?lang=zh-CN&fields=status,query,country,countryCode,regionName,city,isp,org,as,proxy,hosting,mobile"),
    getJson("https://ipwho.is/?lang=zh-CN"),
    getJson("https://api.ipapi.is/"),
    getJson("https://ipinfo.io/json"),
  ]);
  const [a, b, c, d] = [a0.data, b0.data, c0.data, d0.data].map(x => x || {});

  const address = clean(a.query) || clean(b.ip) || clean(c.ip) || clean(d.ip);
  const cc = country(a.countryCode) || country(b.country_code) || country(c.location && c.location.country_code) || country(d.country);

  const f = { ...FLAGS };
  f.proxy = a.proxy === true || c.is_proxy === true;
  f.hosting = a.hosting === true;
  f.datacenter = c.is_datacenter === true;
  f.vpn = c.is_vpn === true;
  f.tor = c.is_tor === true;
  f.abuser = c.is_abuser === true;
  f.mobile = a.mobile === true || c.is_mobile === true;
  f.residential = !f.datacenter && !f.hosting && !f.proxy && !f.vpn && !f.tor && !f.mobile;

  const kind = kindOf(f);
  const purity = address ? purityOf(f, kind) : 0;
  return {
    ip: address, cc,
    city: clean(a.city) || clean(b.city) || clean((c.location || {}).city) || clean(d.city),
    isp: isp(a.isp || (b.connection || {}).isp || (b.connection || {}).org || (c.company || {}).name || a.org || (b.connection || {}).org),
    kind, purity, risk: address ? riskOf(f, purity) : "未知",
  };
}

/** 国内出口（分流通常走直连），给出运营商与归属地 */
export async function localInfo() {
  const [ipip, plain] = await Promise.all([getText("https://myip.ipip.net", 7000), getText("https://ip.3322.net", 7000)]);
  const text = clean(ipip.data);
  let address = (text.match(/IP[：:\s]*(\d{1,3}(?:\.\d{1,3}){3})/i) || [])[1] || "";
  let where = "";
  let who = "";
  const from = text.match(/来自于[：:\s]*(.+)/);
  if (from) {
    const parts = from[1].trim().split(/\s+/).filter(Boolean);
    who = parts.pop() || "";
    where = parts.join(" ");
  }
  if (!address) address = (clean(plain.data).match(/(\d{1,3}(?:\.\d{1,3}){3})/) || [])[1] || "";
  if (address && (!where || !who)) {
    const { data } = await getJson(`http://ip-api.com/json/${address}?lang=zh-CN&fields=status,country,regionName,city,isp,org`, 7000);
    const d = data || {};
    if (d.status === "success") {
      where = where || area([d.country, d.regionName, d.city]);
      who = who || d.isp || d.org || "";
    }
  }
  return { ip: address, area: where || "中国大陆", carrier: carrier(who) };
}

/* ------------------------------------------------------------------ */
/* 延迟 / QUIC / 服务                                                    */
/* ------------------------------------------------------------------ */

/** 多目标取最快可达值，全部失败返回 0 */
export async function latency(urls) {
  const results = await Promise.all(urls.map(u => getText(u, 7000)));
  const passed = results.filter(r => r.ok).map(r => r.ms).sort((x, y) => x - y);
  return passed[0] || 0;
}

/** cloudflare trace 的 http=h3 说明 QUIC 通 */
export async function quic() {
  const results = await Promise.all(QUIC_TRACE.map(u => getText(u, 7000)));
  for (const r of results) {
    if (!r.ok) continue;
    const hit = String(r.data).match(/^http=(.+)$/m);
    if (hit && /h3|http\/3/i.test(hit[1])) return true;
  }
  return false;
}

/** 服务可用性：状态码 < 500 即可用 */
export const services = (defs, cc) =>
  Promise.all(defs.map(async s => ({ id: s.id, name: s.name, ok: (await getText(s.url, 9000)).ok, cc })));

/* ------------------------------------------------------------------ */
/* 本机接口（宿主没有 Device.networkInterfaces）                          */
/* ------------------------------------------------------------------ */

export async function localNetwork() {
  const out = { net: "未知网络", ip: "", v6: false, vpn: false };
  let list = [];
  try { list = await $metrix.system("metrics.net.interfaces"); } catch { return out; }
  if (!Array.isArray(list)) return out;

  const rank = name => (/^en0$/.test(name) ? 0 : /^en\d+$/.test(name) ? 1 : /^pdp_ip/.test(name) ? 2 : 99);
  let best = null;
  for (const item of list) {
    const name = clean(item.name);
    const up = !Array.isArray(item.flags) || !item.flags.length || item.flags.map(f => String(f).toLowerCase()).includes("up");
    if (!up) continue;
    if (/^utun/.test(name)) out.vpn = true;
    for (const a of item.addrs || []) {
      const addr = clean(a.addr || a).split("%")[0].split("/")[0];
      if (!addr || addr.startsWith("127.") || addr === "::1") continue;
      if (addr.includes(":")) { if (!addr.toLowerCase().startsWith("fe80")) out.v6 = true; continue; }
      if (rank(name) < 99 && (!best || rank(name) < best.rank)) best = { rank: rank(name), name, ip: addr };
    }
  }
  if (best) {
    out.ip = best.ip;
    out.net = best.name === "en0" ? "WiFi" : "以太网";
  } else if (out.vpn) out.net = "VPN";
  return out;
}

/* ------------------------------------------------------------------ */
/* Surge HTTP API（可选）：出站模式 / 当前节点 / 协议                       */
/* ------------------------------------------------------------------ */

const MODE = { rule: "规则分流", proxy: "全局代理", global: "全局代理", direct: "全部直连" };
const PROTOCOLS = {
  vmess: "VMess", vless: "VLESS", trojan: "Trojan", hysteria2: "HY2", hysteria: "HY2", hy2: "HY2", tuic: "TUIC",
  ss2022: "SS", shadowsocks: "SS", snell: "Snell", wireguard: "WireGuard", anytls: "AnyTLS", ssh: "SSH", socks5: "SOCKS5",
};
const GROUPS = ["节点选择", "代理", "机场", "节点", "手动", "选择", "proxy", "主线", "default"];

const protocolOf = value => {
  const text = String(value || "").toLowerCase();
  if (!text) return "";
  for (const [key, label] of Object.entries(PROTOCOLS)) if (text.includes(key)) return label;
  return "";
};
const same = (x, y) => String(x || "").replace(/[\s\u200b-\u200f\ufeff]/g, "").replace(/[。．.、,，:：]+$/, "").toLowerCase() ===
  String(y || "").replace(/[\s\u200b-\u200f\ufeff]/g, "").replace(/[。．.、,，:：]+$/, "").toLowerCase();

/** 从 /v1/policy_groups 建组链索引，再顺着 selected 钻到真节点 */
function groupsOf(data) {
  const groups = new Map();
  const members = new Map();
  const order = [];
  if (!data || typeof data !== "object") return { groups, members, order };
  const entries = Array.isArray(data) ? data.map(x => [clean(x && x.name), x]) : Object.entries(data);
  for (const [key, raw] of entries) {
    if (!key) continue;
    order.push(key);
    const list = Array.isArray(raw) ? raw : [raw];
    const self = list[0] || {};
    const selected = clean(self.name) || clean(self.selected) || clean(self.policy);
    groups.set(key, { isGroup: !!selected && selected !== key, selected: selected || key, type: clean(self.typeDescription) });
    for (const item of list) {
      const name = clean(item && item.name);
      if (name && name !== key && !members.has(name)) members.set(name, { type: clean(item.typeDescription), group: key });
    }
  }
  return { groups, members, order };
}

const memberOf = (members, node) => members.get(node) || [...members.entries()].find(([name]) => same(name, node))?.[1] || null;

function nodeFrom(groups, start) {
  let current = start;
  let group = "";
  const seen = new Set();
  for (let hop = 0; hop < 6; hop += 1) {
    const entry = groups.get(current);
    if (!entry) return null;
    if (!entry.isGroup) return { node: current, type: entry.type, group };
    if (!group) group = current;
    if (!entry.selected || seen.has(entry.selected)) return null;
    seen.add(entry.selected);
    current = entry.selected;
  }
  return null;
}

/** 读 Surge：先看最近请求里最忙的出口节点，没有再退回策略组链 */
export async function surgeInfo(base, key) {
  if (!key || !base) return null;
  const query = { "x-key": key };
  const [outbound, groupRes, recentRes] = await Promise.all([
    getJson(withQuery(`${base}/v1/outbound`, query), 2500),
    getJson(withQuery(`${base}/v1/policy_groups`, query), 2500),
    getJson(withQuery(`${base}/v1/requests/recent`, query), 3000),
  ]);
  if (!outbound.ok && !groupRes.ok) return null;

  const mode = MODE[clean(outbound.data && outbound.data.mode)] || clean(outbound.data && outbound.data.mode) || "规则分流";
  if (mode === "全部直连") return { mode, node: "直连出口", protocol: "" };

  const { groups, members, order } = groupsOf(groupRes.data);
  if (!groups.size) return null;

  const count = new Map();
  const recent = Array.isArray(recentRes.data) ? recentRes.data : (recentRes.data || {}).requests;
  for (const item of Array.isArray(recent) ? recent : []) {
    const name = clean(item.policyName);
    if (name && !/^(DIRECT|REJECT|OUTBOUND)/i.test(name)) count.set(name, (count.get(name) || 0) + 1);
  }
  const busiest = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  if (busiest) return { mode, node: prettyName(busiest[0]), protocol: protocolOf((memberOf(members, busiest[0]) || {}).type) || protocolOf(busiest[0]) };

  // 没有最近请求：按被引用次数与组名优先级挑一条链
  const starts = [];
  const refs = new Map();
  for (const entry of groups.values()) if (entry.isGroup) refs.set(entry.selected, (refs.get(entry.selected) || 0) + 1);
  [...refs.entries()].sort((a, b) => b[1] - a[1]).forEach(([name]) => { if (!starts.includes(name)) starts.push(name); });
  order.filter(name => (groups.get(name) || {}).isGroup)
    .map((name, i) => ({ name, score: GROUPS.findIndex(g => name.toLowerCase().includes(g)) }))
    .sort((a, b) => (a.score < 0 ? 40 : 100 - a.score) - (b.score < 0 ? 40 : 100 - b.score))
    .forEach(({ name }) => { if (!starts.includes(name)) starts.push(name); });
  for (const start of starts) {
    const found = nodeFrom(groups, start);
    if (!found) continue;
    return { mode, node: prettyName(found.node), protocol: protocolOf(found.type) || protocolOf(found.node) };
  }
  return null;
}

/** 可选：Surge 版脚本 SYNC 出去的快照 JSON */
export async function remoteSnapshot(url) {
  if (!url) return null;
  const { ok, data } = await getJson(url, 6000);
  if (!ok || !data || !data.exit || typeof data.ts !== "number") return null;
  return {
    ts: Number(data.ts), src: data.src === "surge" ? "surge" : "self",
    exit: data.exit, local: data.local,
    lat: { proxy: Number(data.lat && data.lat.proxy) || 0, local: Number(data.lat && data.lat.local) || 0 },
    quic: { ok: Boolean(data.quic && data.quic.ok) },
    media: Array.isArray(data.media) ? data.media : [],
    ai: Array.isArray(data.ai) ? data.ai : [],
    surge: data.surge || null,
  };
}
