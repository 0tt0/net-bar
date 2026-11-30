// 状态与状态机（单一数据源，宿主拉取式渲染：改完 state 后手动 $metrix.invalidate）。
// state 是普通对象：宿主按需调 render() 拉取组件树，无需响应式订阅。

import {
  collectExit, collectLocalExit, detectNAT, detectQuic, fetchRemoteSnapshot, hostOnline,
  measureLatency, readLocalNetwork, readSurgeState, testServices,
} from "./api.js";
import { AI_SERVICES, GLOBAL_LATENCY_URLS, MAINLAND_LATENCY_URLS, MEDIA_SERVICES, REFRESH_MS } from "./constants.js";
import { BRAND_IDS, brandOf } from "./icon.js";
import { preloadIcons, loadSvgCache } from "./kit.js";
import { flagIcon } from "./api.js";
import { setLang, t } from "./i18n.js";

export const state = {
  snap: null,          // 最近一次诊断快照（失败时保留旧数据）
  surge: null,         // Surge HTTP API 读到的 { mode, policy, node, protocol }
  surgeError: "",      // Surge 读取失败原因（不影响主流程）
  error: "",           // 最近一次诊断错误
  lastLoadedAt: 0,     // 最近一次成功时间戳
  inputs: {},          // 最近一次 scheduled 拿到的 inputs（render 可能没有 env）
  isDark: (() => { try { return !!(globalThis.matchMedia && globalThis.matchMedia("(prefers-color-scheme: dark)").matches); } catch { return false; } })(), // 宿主主题（决定色板）；首帧先用系统外观，theme.isDark 读到后覆盖
  online: null,        // 宿主网络状态 {online}
  refreshing: false,
  masked: false,       // 出口 IP 是否打码显示（localStorage 持久化，默认取 inputs.maskIP）
  iconify: {},         // Iconify 远程 SVG 缓存（系统小组件用，localStorage 持久化）
};
state.iconify = loadSvgCache();

const CACHE_KEY = "net.snapshot.v1";

function loadCache() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && saved.snap && saved.snap.exit && saved.snap.ts) {
      state.snap = saved.snap;
      state.surge = saved.surge || null;
      state.lastLoadedAt = Number(saved.at) || saved.snap.ts;
    }
  } catch { /* 读缓存失败按冷启动处理 */ }
}
loadCache();

// ---------------------------------------------------------------------------
// IP 打码偏好：设置项 maskIP 为默认值；面板上的「隐藏 / 显示」切换写入 localStorage
// ---------------------------------------------------------------------------
const MASK_KEY = "net.masked.v1";
try {
  const saved = globalThis.localStorage && globalThis.localStorage.getItem(MASK_KEY);
  if (saved !== null) state.masked = saved === "1";
} catch { /* 读取失败按默认 */ }

export function isMasked(env) {
  const inputs = (env && env.inputs) || state.inputs || {};
  return state.masked || inputs.maskIP === true;
}

export function toggleMask() {
  const inputs = state.inputs || {};
  state.masked = !(state.masked || inputs.maskIP === true);
  try { globalThis.localStorage && globalThis.localStorage.setItem(MASK_KEY, state.masked ? "1" : "0"); } catch { /* 忽略 */ }
  $metrix.invalidate();
}

// 复制到剪贴板（需 apis="clipboard"），成功后 toast
export async function copyText(text) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
    $metrix.toast(t("已复制"));
  } catch (e) {
    $metrix.toast(t("复制失败") + String((e && e.message) || e));
  }
}

function saveCache() {
  try {
    globalThis.localStorage && globalThis.localStorage.setItem(CACHE_KEY, JSON.stringify({ snap: state.snap, surge: state.surge, at: state.lastLoadedAt }));
  } catch { /* 忽略 */ }
}

// ---------------------------------------------------------------------------
// 主题：宿主 theme.isDark（apis="match-media"），失败退回系统 prefers-color-scheme
// ---------------------------------------------------------------------------
async function readTheme(pref) {
  if (pref === "dark") return true;
  if (pref === "light") return false;
  try {
    if (await $metrix.caniuse("theme.isDark")) return (await $metrix.system("theme.isDark")) === true;
  } catch { /* 退回 matchMedia */ }
  try { return !!globalThis.matchMedia && globalThis.matchMedia("(prefers-color-scheme: dark)").matches; } catch { return false; }
}

// 界面语言优先跟宿主显示语言（apis="app"），读不到则沿用 navigator.language
async function readLocale() {
  try {
    if (await $metrix.caniuse("app.locale")) return String(await $metrix.system("app.locale") || "");
  } catch { /* 沿用默认 */ }
  return "";
}

// ---------------------------------------------------------------------------
// 诊断：本机自测，产出与原脚本相同的 Snapshot 结构（src:"self"）
// ---------------------------------------------------------------------------
async function diagnose() {
  const startedAt = Date.now();
  const [exit, localExit, proxyLat, localLat, quic, localNet] = await Promise.all([
    collectExit(),
    collectLocalExit(),
    measureLatency(GLOBAL_LATENCY_URLS),
    measureLatency(MAINLAND_LATENCY_URLS),
    detectQuic(),
    readLocalNetwork(),
  ]);
  const [media, ai] = await Promise.all([testServices(MEDIA_SERVICES, exit.cc), testServices(AI_SERVICES, exit.cc)]);

  const local = {
    net: localNet.net, ip: localNet.ip, pubIp: localExit.ip, gw: "", dns: "",
    area: localExit.area, carrier: localExit.carrier,
    nat: detectNAT(localNet.ip, exit.ip),
    vpn: localNet.vpn, v6: localNet.v6,
  };
  return {
    v: 1, ts: Date.now(), src: "self", masked: false,
    exit, local, lat: { proxy: proxyLat, local: localLat }, quic, media, ai,
    cost: Date.now() - startedAt,
  };
}

async function load(env) {
  const inputs = (env && env.inputs) || state.inputs || {};
  state.inputs = inputs;
  const [isDark, online, locale] = await Promise.all([readTheme(inputs.theme), hostOnline(), readLocale()]);
  state.isDark = isDark;
  state.online = online;
  if (locale) setLang(locale);

  // 数据来源优先级：远程快照（Surge 脚本 SYNC 出来的 JSON）> 本机自测
  let snap = null;
  if (inputs.snapshotUrl) {
    try { snap = await fetchRemoteSnapshot(String(inputs.snapshotUrl).trim()); } catch { snap = null; }
  }
  if (!snap) snap = await diagnose();
  state.snap = snap;

  // Surge HTTP API 是增强项：失败只记录原因，不让整次诊断失败
  state.surge = null;
  state.surgeError = "";
  const key = inputs.surgeKey ? String(inputs.surgeKey).trim() : "";
  if (key) {
    try {
      const r = await readSurgeState(String(inputs.surgeApi || "http://127.0.0.1:6171").trim().replace(/\/+$/, ""), key);
      state.surge = r.info;
      state.surgeError = r.error;
    } catch (e) { state.surgeError = String((e && e.message) || e); }
    if (state.surge) snap.surge = state.surge;
  }

  state.lastLoadedAt = Date.now();
  state.error = "";
  saveCache();

  // 品牌 / 国旗 SVG：命中缓存时零开销，未命中才拉取（≤ 14 个，4 并发）
  const flags = [snap.exit.cc, "CN"].map(cc => flagIcon(cc)).filter(Boolean);
  await preloadIcons([...BRAND_IDS.map(brandOf), ...flags]);
}

// ---------------------------------------------------------------------------
// 刷新机（inflight promise 为单一来源）：重复 refresh 复用同一 promise；失败保留旧数据
// ---------------------------------------------------------------------------
let inflight = null;
export const loading = () => !!inflight;

export function refresh(env) {
  if (inflight) return inflight;
  state.refreshing = true;
  $metrix.invalidate();
  inflight = load(env)
    .catch(e => { state.error = String((e && e.message) || e); })
    .finally(() => { inflight = null; state.refreshing = false; $metrix.invalidate(); });
  return inflight;
}
export const launchRefresh = () => { void refresh(); };

export const isStale = () => !state.snap || Date.now() - state.lastLoadedAt > REFRESH_MS;

// 首帧（scheduled 尚未完成）也要拿对主题：render 同步调一次，读到结果后 invalidate
let themePending = false;
export function syncTheme(env) {
  if (themePending) return;
  themePending = true;
  const inputs = (env && env.inputs) || state.inputs || {};
  readTheme(inputs.theme).then(dark => { state.isDark = dark; })
    .catch(() => {})
    .finally(() => { themePending = false; $metrix.invalidate(); });
}

// 面板相位：无数据 + 有错误 → problem；无数据 → loading；否则 ready（错误降级为横幅）
export function phase() {
  if (state.snap) return "ready";
  return state.error ? "problem" : "loading";
}
