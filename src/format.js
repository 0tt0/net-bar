// 文本归一：清洗、地区/运营商缩写、IP 打码、国旗。纯函数，无状态。

export const clean = value => (value === null || value === undefined ? "" : String(value).trim());

const COUNTRIES = {
  中国: "CN", 中国大陆: "CN", 台湾: "TW", 香港: "HK", 澳门: "MO", 日本: "JP", 韩国: "KR", 新加坡: "SG",
  美国: "US", 英国: "GB", 德国: "DE", 法国: "FR", 荷兰: "NL", 俄罗斯: "RU", 加拿大: "CA", 澳大利亚: "AU",
  印度: "IN", 土耳其: "TR", 越南: "VN", 泰国: "TH", 马来西亚: "MY", 菲律宾: "PH", 印度尼西亚: "ID",
  阿联酋: "AE", 巴西: "BR", 阿根廷: "AR", 南非: "ZA", 乌克兰: "UA",
};

/** 两字母国家码；也接受中文国名 */
export function country(value) {
  const text = clean(value).toUpperCase();
  if (/^[A-Z]{2}$/.test(text)) return text;
  const name = clean(value);
  for (const [key, code] of Object.entries(COUNTRIES)) if (name.includes(key)) return code;
  return "";
}

/** 国旗 Iconify 名（flagpack 长方形国旗，与原脚本 PNG 同形） */
export const flag = value => {
  const code = country(value);
  return code ? `flagpack:${code.toLowerCase()}` : "";
};

/** 运营商中文简称 */
export const carrier = value => {
  const text = clean(value);
  if (/移动|cmcc|china mobile/i.test(text)) return "中国移动";
  if (/联通|unicom/i.test(text)) return "中国联通";
  if (/电信|telecom|chinanet/i.test(text)) return "中国电信";
  if (/广电|broadnet/i.test(text)) return "中国广电";
  if (/教育|edu\.cn/i.test(text)) return "教育网";
  if (/阿里|alibaba|aliyun/i.test(text)) return "阿里云";
  if (/腾讯|tencent/i.test(text)) return "腾讯云";
  return text.length > 14 ? text.slice(0, 14) : text;
};

/** ISP 显示名（压缩长名） */
export function isp(value) {
  const text = carrier(value);
  if (!text || text === "未知") return "未知";
  const known = { oracle: "Oracle", hinet: "中华电信", kddi: "KDDI", softbank: "SoftBank", aws: "AWS", google: "Google", cloudflare: "Cloudflare", azure: "Azure" };
  const hit = Object.keys(known).find(k => text.toLowerCase().includes(k));
  if (hit) return known[hit];
  const first = text.split(/[,，]/)[0].trim();
  return first.length > 18 ? `${first.slice(0, 17)}…` : first;
}

/** 去掉「中国」前缀，只留最后两级地区 */
export function area(parts) {
  const text = (Array.isArray(parts) ? parts.filter(Boolean).join(" ") : clean(parts)).replace(/中国大陆|中国/g, " ");
  const uniq = [...new Set(text.split(/\s+/).filter(Boolean))];
  return uniq.slice(-2).join(" ") || "中国大陆";
}

/** 节点名里常带国旗/图标，有的字体渲染成方框，显示前清一下 */
export function prettyName(value) {
  const raw = clean(value);
  if (!raw) return "";
  return raw
    .replace(/[\u{1F000}-\u{1FAFF}]/gu, "")
    .replace(/[\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/[\u{E0020}-\u{E007F}]/gu, "")
    .replace(/\s+/g, " ")
    .trim() || raw;
}

/** 打码：IPv4 保留前两段，IPv6 保留前两组 */
export function mask(ip) {
  const value = clean(ip);
  if (!value) return "";
  const v4 = value.split(".");
  if (v4.length === 4) return `${v4[0]}.${v4[1]}.*.*`;
  const v6 = value.split(":");
  return v6.length > 2 ? `${v6.slice(0, 2).join(":")}:***` : value;
}

const parse = value => {
  const parts = clean(value).split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map(Number);
  return nums.every(n => Number.isInteger(n) && n >= 0 && n <= 255) ? nums : null;
};
const isPrivate = value => {
  const p = parse(value);
  return !!p && (p[0] === 10 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168));
};
const isCGNAT = value => {
  const p = parse(value);
  return !!p && p[0] === 100 && p[1] >= 64 && p[1] <= 127;
};
const isPublic = value => {
  const p = parse(value);
  return !!p && !isPrivate(value) && !isCGNAT(value) && p[0] !== 0 && p[0] !== 127 && p[0] < 224 && !(p[0] === 169 && p[1] === 254);
};

/** NAT 类型：内网出口经公网 = Open；运营商级 NAT 单列 */
export function nat(localIP, exitIP) {
  if (!localIP || !exitIP) return "未知";
  if (isCGNAT(localIP)) return "CGNAT";
  if (isPublic(localIP)) return "Open";
  if (isPrivate(localIP) && isPublic(exitIP)) return "Open";
  return isPrivate(localIP) ? "NAT" : "未知";
}
