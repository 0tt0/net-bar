// 状态与状态机。宿主是拉取式渲染：改完状态后由这里统一 $metrix.invalidate()。
//
// 三个显式状态机：
//   1. fetch  —— status: idle | loading | ready | error，inflight 单一来源去重
//   2. mask   —— 出口 IP 打码，localStorage 持久化，inputs.maskIP 只做初值
//   3. icons  —— Iconify 远程图标缓存，命中即用，未命中批量拉取

import { AI, GLOBAL_LATENCY, LOCAL_LATENCY, MEDIA, REFRESH_MS } from "./constants.js";
import { exitInfo, latency, localInfo, localNetwork, quic, remoteSnapshot, services, surgeInfo } from "./net.js";
import { brandIds, preload } from "./icons.js";
import { flag, mask, nat, prettyName } from "./format.js";
import { setLang, t } from "./i18n.js";

const CACHE_KEY = "net.snapshot.v1";
const MASK_KEY = "net.masked.v1";

export const state = {
  snap: null,        // 最近一次成功快照（失败时保留）
  status: "idle",    // idle | loading | ready | error
  error: "",         // 最近一次失败原因
  surge: null,       // Surge 出站 { mode, node, protocol }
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

// 首帧主题：先用系统外观，theme.isDark 读到后覆盖
try { state.isDark = !!globalThis.matchMedia("(prefers-color-scheme: dark)").matches; } catch { /* 默认浅色 */ }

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
export const exitIP = () => (state.snap ? (masked() ? mask(state.snap.exit.ip) : state.snap.exit.ip) : "");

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
// 状态机 1：fetch —— 同一时刻只有一个请求，重复调用复用同一个 Promise
// ---------------------------------------------------------------------------
let inflight = null;

async function readTheme(pref) {
  if (pref === "dark" || pref === "light") return pref === "dark";
  try { return (await $metrix.system("theme.isDark")) === true; } catch { return state.isDark; }
}

async function load(env) {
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
    const [exit, local, localLat, globalLat, isQuic, network] = await Promise.all([
      exitInfo(), localInfo(), latency(LOCAL_LATENCY), latency(GLOBAL_LATENCY), quic(), localNetwork(),
    ]);
    const [media, ai] = await Promise.all([services(MEDIA, exit.cc), services(AI, exit.cc)]);
    state.snap = {
      ts: Date.now(), src: "self", exit,
      local: {
        net: network.net, ip: network.ip, v6: network.v6, vpn: network.vpn,
        area: local.area, carrier: local.carrier, pubIp: local.ip,
        nat: nat(network.ip, exit.ip),
      },
      lat: { proxy: globalLat, local: localLat },
      quic: { ok: isQuic },
      media, ai,
    };
  }

  // Surge 是增强项：失败不影响主流程
  state.surge = null;
  const key = inputs.surgeKey ? String(inputs.surgeKey).trim() : "";
  if (key) {
    state.surge = await surgeInfo(String(inputs.surgeApi || "http://127.0.0.1:6171").trim().replace(/\/+$/, ""), key);
    if (state.surge) state.snap.surge = state.surge;
  }

  state.lastLoadedAt = Date.now();
  state.error = "";
  state.status = "ready";
  write(CACHE_KEY, { snap: state.snap, surge: state.surge, at: state.lastLoadedAt });

  // 品牌与国旗图标：命中缓存零开销，未命中批量拉一次
  const flags = [flag(state.snap.exit.cc), flag("CN")].filter(Boolean);
  await preload([...brandIds, ...flags]);
}

export function refresh(env) {
  if (inflight) return inflight;
  state.status = "loading";
  $metrix.invalidate();
  inflight = load(env)
    .catch(e => {
      state.status = "error";
      state.error = String((e && e.message) || e);
    })
    .finally(() => {
      inflight = null;
      $metrix.invalidate();
    });
  return inflight;
}

export const reload = () => { void refresh(); };
