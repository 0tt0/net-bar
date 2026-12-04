// 状态与状态机。宿主是拉取式渲染：改完状态后由这里统一 $metrix.invalidate()。
//
// 四个显式状态机：
//   1. fetch  —— status: idle | loading | ready | error，inflight 单一来源去重
//   2. mask   —— 出口 IP 打码，localStorage 持久化，inputs.maskIP 只做初值
//   3. icons  —— Iconify 远程图标缓存，命中即用，未命中批量拉取
//   4. alerts —— 基线快照（整轮成败 / 纯净分档位 / HTTP3 信号 / 服务可用性），只在变化时通知

import { AI, GLOBAL_LATENCY, LOCAL_LATENCY, MEDIA, REFRESH_MS, RETRY_MS, SURGE_PORT } from "./constants.js";
import {
  dnsCompare, exitInfo, http3Signal, latency, localInfo, localNetwork, portOwner, remoteSnapshot,
  services, surgeInfo, tlsHandshake, udp443,
} from "./net.js";
import { publish, publishFailure, previous } from "./alerts.js";
import { brandIds, preload } from "./icons.js";
import { clean, flag, mask, nat } from "./format.js";
import { setLang, t } from "./i18n.js";

const CACHE_KEY = "net.snapshot.v1";
const MASK_KEY = "net.masked.v1";
const THEME_KEY = "net.theme.v1";

export const state = {
  snap: null,        // 最近一次成功快照（失败时保留）
  status: "idle",    // idle | loading | ready | error
  error: "",         // 最近一次失败原因
  surge: null,       // Surge 出站 { mode, node, protocol }
  surgeHint: null,   // Surge API 不通时的端口占用 { pid, address }
  inputs: {},        // 最近一次拿到的 inputs（render 可能没有 env）
  theme: "auto",
  isDark: false,
  masked: false,
  icons: {},
  lastLoadedAt: 0,
};

// ---------------------------------------------------------------------------
// 持久化：一次读写，失败即忽略（宿主禁用 localStorage 时退化为会话内状态）
// ---------------------------------------------------------------------------
const read = (key, fallback) => {
  try { return JSON.parse(globalThis.localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { globalThis.localStorage.setItem(key, JSON.stringify(value)); } catch { /* 忽略 */ }
};

const cached = read(CACHE_KEY, null);
if (cached && cached.snap && cached.snap.exit) {
  state.snap = cached.snap;
  state.surge = cached.surge || null;
  state.lastLoadedAt = Number(cached.at) || cached.snap.ts;
  state.status = "ready";
}
state.masked = read(MASK_KEY, false);
state.icons = read("net.icons.v1", {});

// 首帧主题：用上一轮从 theme.isDark 读到的值，读到新的再覆盖（不依赖 matchMedia）
state.isDark = read(THEME_KEY, false);

// ---------------------------------------------------------------------------
// 派生
// ---------------------------------------------------------------------------
export const loading = () => state.status === "loading";

/** 面板相位：有快照就照常显示（失败降级为横幅）；没快照则加载或报错 */
export const phase = () => (state.snap ? "ready" : state.status === "error" ? "problem" : "loading");

export const isStale = () => !state.snap || Date.now() - state.lastLoadedAt > REFRESH_MS;

/** 出口 IP 是否打码（inputs.maskIP 只是初始开关，面板切换优先） */
export const masked = () => state.masked || state.inputs.maskIP === true;

/** 展示用的出口 IP */
export const exitIP = () => (state.snap ? showIP(state.snap.exit.ip) : "");
/** 任何 IP 的展示值：打码开关打开时统一掩码（公网 IP / 内网 IP / 出口 IP 一视同仁） */
export const showIP = ip => (masked() ? mask(ip) : clean(ip));

/** 告警开关：<inputs> 里默认 true，显式关掉才不通知 */
export const alertsEnabled = () => state.inputs.alerts !== false;

// ---------------------------------------------------------------------------
// 交互
// ---------------------------------------------------------------------------
export function toggleMask() {
  state.masked = !masked();
  write(MASK_KEY, state.masked);
  $metrix.invalidate();
}

export async function copy(text) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
    $metrix.toast(t("已复制"));
  } catch {
    $metrix.toast(t("复制失败"));
  }
}

// ---------------------------------------------------------------------------
// 导出：分享图（PNG）与诊断 JSON 都先弹另存对话框，再定位到文件
// ---------------------------------------------------------------------------
const stamp = () => {
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
};

async function saveAs(name, data) {
  // defaultPath 只是预填文件名；宿主拒收时退回一个空对话框，仍然让用户选位置
  const target = await $metrix.showSaveDialog({ defaultPath: name }).catch(() => $metrix.showSaveDialog({}));
  if (!target) return;
  await $metrix.writeFile(target, data);
  await $metrix.showItemInFolder(target);
  $metrix.toast(t("已导出"));
}

/** 分享图：直接截当前面板（跟随深浅色），不额外渲染 */
export async function exportShot() {
  try {
    const png = await $metrix.panel.screenshot({ theme: state.isDark ? "dark" : "light", scale: 2 });
    await saveAs(`net-radar-${stamp()}.png`, await png.arrayBuffer());
  } catch {
    $metrix.toast(t("导出失败"));
  }
}

/** 诊断 JSON：当前快照 + 宿主信息，方便贴给机场 / 同事排查 */
export async function exportJson() {
  try {
    const report = {
      schema: 2,
      ts: Date.now(),
      detectedAt: state.snap ? state.snap.ts : 0,
      source: state.snap ? state.snap.src : "",
      host: { appVersion: $metrix.appVersion, platform: $metrix.platform },
      snapshot: state.snap,
      surge: state.surge,
      surgeHint: state.surgeHint,
      error: state.error,
    };
    // 打码开关打开时，导出文件里的 IP 也掩码：这份 JSON 通常会贴给机场/同事
    const body = masked() ? JSON.stringify(report, (key, value) => (typeof value === "string" ? showIP(value) : value), 2) : JSON.stringify(report, null, 2);
    await saveAs(`net-radar-${stamp()}.json`, body);
  } catch {
    $metrix.toast(t("导出失败"));
  }
}

// ---------------------------------------------------------------------------
// 状态机 1：fetch —— 同一时刻只有一个请求，重复调用复用同一个 Promise
// ---------------------------------------------------------------------------
let inflight = null;

/** 每轮结束后按结果调整下一次唤醒：连续成功 15m，失败补 60s */
function schedule(ms) {
  try { $metrix.schedule(ms); } catch { /* 旧宿主没有 schedule：沿用 refresh 属性 */ }
}

async function readTheme(pref) {
  if (pref === "dark" || pref === "light") return pref === "dark";
  try {
    const dark = (await $metrix.system("theme.isDark")) === true;
    write(THEME_KEY, dark);
    return dark;
  } catch {
    return state.isDark;
  }
}

async function load(env, prev) {
  const inputs = (env && env.inputs) || state.inputs || {};
  state.inputs = inputs;

  // 主题与语言跟随宿主；读不到就保持当前值
  state.theme = inputs.theme || "auto";
  state.isDark = await readTheme(state.theme);
  try { setLang(await $metrix.system("app.locale")); } catch { /* 沿用 navigator.language */ }

  const remote = inputs.snapshotUrl ? await remoteSnapshot(String(inputs.snapshotUrl).trim()) : null;
  if (remote) {
    state.snap = remote;
  } else {
    const [exit, local, localLat, globalLat, tls, h3, udp, dns, network] = await Promise.all([
      exitInfo(), localInfo(), latency(LOCAL_LATENCY), latency(GLOBAL_LATENCY),
      tlsHandshake(), http3Signal(), udp443(), dnsCompare(), localNetwork(),
    ]);
    const [media, ai] = await Promise.all([services(MEDIA, exit.cc), services(AI, exit.cc)]);
    state.snap = {
      ts: Date.now(), src: "self", exit,
      local: {
        net: network.net, ip: network.ip, v6: network.v6, vpn: network.vpn,
        area: local.area, carrier: local.carrier, pubIp: local.ip,
        nat: nat(network.ip, exit.ip),
      },
      lat: { proxy: globalLat, local: localLat, tls },
      dns,
      quic: { ok: h3, udp },
      media, ai,
    };
  }

  // Surge 是增强项：失败不影响主流程；失败时顺手查一下 6171 被谁占着
  state.surge = null;
  state.surgeHint = null;
  const key = inputs.surgeKey ? String(inputs.surgeKey).trim() : "";
  if (key) {
    state.surge = await surgeInfo(String(inputs.surgeApi || `http://127.0.0.1:${SURGE_PORT}`).trim().replace(/\/+$/, ""), key);
    if (state.surge) state.snap.surge = state.surge;
    else state.surgeHint = await portOwner(SURGE_PORT);
  }

  state.lastLoadedAt = Date.now();
  state.error = "";
  state.status = "ready";
  write(CACHE_KEY, { snap: state.snap, surge: state.surge, at: state.lastLoadedAt });

  publish(prev, state.snap, alertsEnabled());
  schedule(REFRESH_MS);

  // 品牌与国旗图标：命中缓存零开销，未命中批量拉一次
  const flags = [flag(state.snap.exit.cc), flag("CN")].filter(Boolean);
  await preload([...brandIds, ...flags]);
}

export function refresh(env) {
  if (inflight) return inflight;
  const prev = previous();
  state.status = "loading";
  $metrix.invalidate();
  inflight = load(env, prev)
    .catch(e => {
      state.status = "error";
      state.error = String((e && e.message) || e);
      publishFailure(prev, state.error, alertsEnabled());
      schedule(RETRY_MS);
    })
    .finally(() => {
      inflight = null;
      $metrix.invalidate();
    });
  return inflight;
}

export const reload = () => { void refresh(); };

/** 切网：先按 60s 补测，再立刻重测（网络可能还没就绪时也能自愈）*/
export function reloadSoon() {
  schedule(RETRY_MS);
  return refresh();
}
