// 构建：esbuild 打包 src/main.js（format=esm，零运行时依赖），注入 .bar 模板写出 net.bar。
//   node build.mjs         构建（附 apis / 权限审计）
//   node build.mjs --check 校验仓库内 net.bar：XML 良构、CDATA 语法、构建新鲜度、审计
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DNS_QUERY, TLS_PORT, TLS_TARGETS, UDP_TARGETS } from "./src/constants.js";

const OUT = "net.bar";
const VERSION = "0.2.0";

// <script apis="…">：只声明代码真正用到的能力，由下面 audit() 双向核对，多与少都会报出来。
const APIS = [
  "app",          // $metrix.system("app.locale")
  "clipboard",    // navigator.clipboard.write
  "dialog",       // showSaveDialog / writeFile / showItemInFolder
  "dns",          // $metrix.dns.lookup
  "localStorage", // 快照、打码、图标、告警基线
  "metrics",      // $metrix.system("metrics.net.interfaces") / ("network.listeners")
  "notification", // new Notification
  "screenshot",   // $metrix.panel.screenshot
  "sockets",      // cloudflare:sockets / node:dgram（tls:// 与 udp:// 权限的前提）
];

async function bundle() {
  const result = await build({
    entryPoints: ["src/main.js"],
    bundle: true,
    format: "esm",
    target: "es2022",
    write: false,
    logLevel: "silent",
    // 第三方库运行时从 esm.sh 引入，构建期保持为 import 语句，不内联
    external: ["https://*"],
  });
  const js = result.outputFiles[0].text.trimEnd();
  if (js.includes("]]>")) throw new Error("esbuild 产物包含 CDATA 结束符 ]]>，无法嵌入 .bar");
  if (/\brequire\s*\(/.test(js)) throw new Error("esbuild 产物包含 require()，应为纯 ESM");
  return js;
}

// HTTP 权限：出口信息 4 源、国内出口 2 源、延迟 7 源、HTTP/3 信号 2 源、12 个服务；
// ip-api / 小米 / vivo 为纯 HTTP 站点，需要 allow-http。
const HTTP_NETWORK = [
  "http://ip-api.com?http",
  "https://ipwho.is", "https://api.ipapi.is", "https://ipinfo.io",
  "https://myip.ipip.net", "https://ip.3322.net",
  "https://cp.cloudflare.com", "https://www.gstatic.com", "https://www.google.com",
  "http://connect.rom.miui.com?http", "http://wifi.vivo.com.cn?http",
  "https://www.baidu.com", "https://www.qq.com",
  "https://cloudflare-quic.com", "https://www.cloudflare.com",
  "https://www.netflix.com", "https://www.disneyplus.com", "https://open.spotify.com",
  "https://www.tiktok.com", "https://www.youtube.com", "https://www.primevideo.com",
  "https://chatgpt.com", "https://claude.ai", "https://gemini.google.com",
  "https://chat.deepseek.com", "https://grok.com", "https://www.perplexity.ai",
];

// 套接字权限：与 src/constants.js 的 TLS_TARGETS / UDP_TARGETS 一一对应，不允许通配。
const SOCKET_NETWORK = [
  ...TLS_TARGETS.map(host => `tls://${host}:${TLS_PORT}`),
  ...UDP_TARGETS.map(target => `udp://${target.host}:${target.port}`),
];

// DNS 权限：系统解析一条，指定服务器的公共解析一条
const DNS_PERMISSIONS = [
  { name: DNS_QUERY.name },
  { name: DNS_QUERY.name, server: DNS_QUERY.server },
];

const NETWORK = [
  ...HTTP_NETWORK.map(spec => {
    const [origin, http] = spec.split("?");
    return `    <network origin="${origin}"${http ? ' allow-http="true"' : ""} />`;
  }),
  ...SOCKET_NETWORK.map(origin => `    <network origin="${origin}" />`),
].join("\n");

const DNS_TAGS = DNS_PERMISSIONS
  .map(item => `    <dns name="${item.name}"${item.server ? ` server="${item.server}"` : ""} />`)
  .join("\n");

// .bar 模板：根元素全部属性 + permissions + inputs + docs + script CDATA。
// 无 XML 声明，直接以 <bar> 开头。script 为构建产物，源码在 src/，请勿手改此文件。
// 默认文案为中文，<locale lang="en"> 提供英文。
const template = js => `<bar protocol-version="0"
      id="net"
      title="网络诊断雷达"
      version="${VERSION}"
      license="Apache-2.0"
      homepage="https://github.com/0tt0/net-bar"
      category="utilities"
      refresh="15m"
      pause-on-battery="true"
      placements="menubar"
      open-mode="flyout"
      material="solid"
      widget="true"
      notch="true"
      description="出口 IP 纯净度、代理/直连延迟、TLS 握手、DNS 对照、UDP 443 近似探测与 12 个流媒体 / AI 服务可用性，一张图看完。"
      icon="lucide:radar">

  <locale lang="en" title="Network Radar"
          description="Exit IP purity, proxy and direct latency, TLS handshake, DNS comparison, an approximate UDP 443 probe, and the availability of 12 streaming and AI services at a glance." />

  <permissions>
${NETWORK}
    <network origin="https://esm.sh" />
    <network origin="https://api.iconify.design" />
    <network origin="{{ inputs.snapshotUrl }}" from-url="true" />
    <network origin="{{ inputs.surgeApi }}" from-url="true" />
${DNS_TAGS}
  </permissions>

  <inputs>
    <input name="maskIP" type="bool" default="false" label="IP 打码"
           help="显示时把 IP 中间两段换成 *（仅影响面板/小组件上的出口 IP）。">
      <locale lang="en" label="Mask IP" help="Replace the middle two octets of the exit IP with * in the panel and widgets." />
    </input>
    <input name="alerts" type="bool" default="true" label="状态变化通知"
           help="纯净分跌破、HTTP/3 信号消失、服务由通变不通、整轮失败时发一条系统通知；恢复也会通知，同一状态不会重复响。">
      <locale lang="en" label="Change alerts" help="Notify when purity drops a band, the HTTP/3 signal disappears, a service goes down or a whole run fails. Recoveries notify too; the same state never repeats." />
    </input>
    <input name="snapshotUrl" type="string" default="" label="远程快照地址"
           help="可选。填 Surge 版「网络诊断雷达」脚本 SYNC 出去的 JSON 地址，填了就优先读它（可按策略组分别打点），留空则本机自测。">
      <locale lang="en" label="Remote snapshot URL" help="Optional. JSON URL synced by the Surge edition of this radar; when set it replaces the local diagnosis (per-policy results). Leave empty to test from this Mac." />
    </input>
    <input name="surgeApi" type="string" default="http://127.0.0.1:6171" label="Surge HTTP API 地址"
           help="可选。配置里的 http-api 地址，配合 x-key 读取实时出站模式、当前节点与协议；读不到时提示 6171 端口被哪个 PID 占用。">
      <locale lang="en" label="Surge HTTP API" help="Optional. The http-api address from your Surge config; with the key it reports the live outbound mode, current node and protocol. When it fails it reports which PID holds port 6171." />
    </input>
    <input name="theme" type="select" label="配色" default="auto"
           help="面板跟随宿主深浅色，或强制浅色 / 深色。">
      <locale lang="en" label="Appearance" help="Follow the host appearance, or force light or dark." />
      <option value="auto" label="跟随宿主"><locale lang="en" label="Follow host" /></option>
      <option value="light" label="浅色"><locale lang="en" label="Light" /></option>
      <option value="dark" label="深色"><locale lang="en" label="Dark" /></option>
    </input>
    <input name="surgeKey" type="secret" label="Surge x-key"
           help="可选。Surge HTTP API 的 x-key。">
      <locale lang="en" label="Surge x-key" help="Optional. The x-key of the Surge HTTP API." />
    </input>
  </inputs>

  <docs><![CDATA[连续成功时每 15 分钟诊断一次（失败或切网后 60 秒补测，合盖省电期间暂停，唤醒后立刻重测）；点击菜单栏图标打开面板，面板里的刷新按钮可立即重测；网络切换（Wi‑Fi/有线/断网恢复）会自动重测。

- 出口信息来自 ip-api / ipwho.is / ipapi.is / ipinfo 四源合并，给出纯净评分与风险等级。
- 服务可用性沿用原脚本判定：HTTP 状态码 < 500 视为可用。
- 延迟是 HTTP 往返；面板另给一条「TLS 握手」是真实 TCP+TLS 握手耗时（连上即断），两者不混为一谈。
- DNS 对照同时测系统解析与公共解析（${DNS_QUERY.server}），并比较 ${DNS_QUERY.name} 的 A 记录是否一致；不一致可能是 CDN 调度或污染，不等于一定被污染。
- 「UDP 443」是近似探测：向 ${UDP_TARGETS[0].host} 发一个未知版本的 QUIC 包，收到任意回包即认为 UDP 443 未被封，没回包也可能是服务端不应答；它与「HTTP/3」并列展示，互不覆盖。宿主自己走 HTTP/SOCKS 代理时 UDP 必然失败。
- 状态变化（纯净分跌破、HTTP/3 信号消失、服务由通变不通、整轮失败）会发系统通知，可在设置里关掉；顶栏「分享图 / 诊断 JSON」可把当前面板或完整快照另存到文件。
- Surge 用户填上 HTTP API 地址与 x-key 后，顶栏「当前策略」与「协议」会显示实时值；不填则为「默认规则」与 —，读不到时提示端口占用者。]]>
    <locale lang="en"><![CDATA[Diagnoses every 15 minutes while runs keep succeeding (a failure or a network change retries after 60 seconds; runs pause on battery and resume right after wake). Click the menu bar icon to open the panel; the refresh button runs a diagnosis immediately, and network changes (Wi‑Fi/Ethernet/online again) trigger one too.

- Exit info merges ip-api, ipwho.is, ipapi.is and ipinfo into a purity score and risk level.
- Service availability follows the original script: any HTTP status below 500 counts as available.
- Latency is the HTTP round trip; the panel also shows a separate "TLS handshake" figure from a real TCP+TLS connect that closes immediately. The two are never mixed.
- DNS compares the system resolver with a public resolver (${DNS_QUERY.server}) and whether the A records for ${DNS_QUERY.name} match; a mismatch can be CDN steering or poisoning, and is not proof of poisoning.
- "UDP 443" is an approximation: an unknown-version QUIC packet is sent to ${UDP_TARGETS[0].host} and any reply is treated as "UDP 443 not blocked"; no reply may just mean the server stayed quiet. It sits next to "HTTP/3" and never overwrites it. UDP always fails while Metrix.Bar itself goes through an HTTP/SOCKS proxy.
- State changes (purity band drop, HTTP/3 signal lost, a service going down, a failed run) raise a system notification, which can be switched off; the header's "Image / JSON" actions save the current panel or the full snapshot to a file.
- Surge users: fill in the HTTP API address and x-key to see the live policy and protocol; otherwise they read "Default rules" and —, and a failing API reports which process holds the port.]]></locale></docs>

  <script apis="${APIS.join(" ")}"><![CDATA[
${js}
  ]]></script>
</bar>
`;

// 从 .bar 提取 CDATA 脚本（校验用）
function extractScript(src) {
  const m = src.match(/<script[^>]*><!\[CDATA\[([\s\S]*?)\]\]><\/script>/);
  if (!m) throw new Error("script CDATA not found");
  return m[1];
}

function validate(path) {
  const src = readFileSync(path, "utf8");
  if (!/^\s*<bar\b/.test(src)) throw new Error("bar 根元素开头异常");
  if (!src.trimEnd().endsWith("</bar>")) throw new Error("bar 根元素未闭合");
  const opens = (src.match(/<bar\b/g) || []).length, closes = (src.match(/<\/bar>/g) || []).length;
  if (opens !== 1 || closes !== 1) throw new Error("bar 根元素数量异常");
  const cdataOpens = (src.match(/<!\[CDATA\[/g) || []).length;
  const cdataCloses = (src.match(/\]\]>/g) || []).length;
  if (cdataOpens !== cdataCloses) throw new Error("CDATA 定界符数量不配对");
  const js = extractScript(src);
  const dir = mkdtempSync(join(tmpdir(), "bar-check-"));
  const file = join(dir, "script.mjs");
  writeFileSync(file, js);
  execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  return js;
}

/* -------------------------------------------------------------------------- */
/* 审计：apis 与调用点双向核对 + 套接字 / DNS 权限与代码目标精确一致                  */
/* -------------------------------------------------------------------------- */

// 需要 apis 声明的调用点 → api 名。表里没有的 $metrix.* 属于宿主核心能力（不需要声明）。
const GATED = [
  ["$metrix.dns", "dns"],
  ["$metrix.panel.screenshot", "screenshot"],
  ["$metrix.showSaveDialog", "dialog"],
  ["$metrix.showOpenDialog", "dialog"],
  ["$metrix.showMessageBox", "dialog"],
  ["$metrix.writeFile", "dialog"],
  ["$metrix.showItemInFolder", "dialog"],
  ["navigator.clipboard", "clipboard"],
  ["new Notification", "notification"],
  ["localStorage", "localStorage"],
  ["matchMedia", "match-media"],
  ["caches", "caches"],
];

// $metrix.system("…") 按命令前缀判 api；未列出的（theme.isDark 等）不需要声明
const SYSTEM_API = [
  ["metrics.", "metrics"],
  ["network.listeners", "metrics"],
  ["app.", "app"],
  ["screen.", "screen"],
  ["shell.", "shell"],
  ["power.", "battery"],
];

// 宿主内置模块：都要 apis="sockets"
const MODULE_API = [
  ["cloudflare:sockets", "sockets"],
  ["node:dgram", "sockets"],
  ["node:net", "sockets"],
  ["node:tls", "sockets"],
];

// 已知不需要声明的核心能力；出现表外的 $metrix.* 会打印提示（不失败）
const CORE = [
  "$metrix.invalidate", "$metrix.toast", "$metrix.schedule", "$metrix.system", "$metrix.log",
  "$metrix.appVersion", "$metrix.platform", "$metrix.caniuse", "$metrix.togglePanel",
  "$metrix.permissions", "$metrix.readFile", "$metrix.openURL", "$metrix.notify",
];

function sourceFiles(dir = "src") {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (name.endsWith(".js")) out.push(path);
  }
  return out.sort();
}

/** 去掉注释但保留行号：块注释换成等量空格，行尾 // 注释整段删掉（不吃 URL 里的 //） */
function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, block => block.replace(/[^\n]/g, " "))
    .split("\n")
    .map(line => line.replace(/(^|\s)\/\/.*$/, ""))
    .join("\n");
}

function audit(barText) {
  const declared = (barText.match(/<script[^>]*\sapis="([^"]*)"/) || [])[1];
  if (declared === undefined) throw new Error("审计失败：<script> 缺少 apis 属性");
  const apis = new Set(declared.split(/\s+/).filter(Boolean));
  const expectedTls = TLS_TARGETS.map(host => `tls://${host}:${TLS_PORT}`);
  const expectedUdp = UDP_TARGETS.map(target => `udp://${target.host}:${target.port}`);

  const used = new Map();   // api -> ["src/store.js:81", …]
  const unknown = [];
  const mark = (api, where) => {
    if (!used.has(api)) used.set(api, []);
    used.get(api).push(where);
  };

  for (const file of sourceFiles()) {
    const lines = stripComments(readFileSync(file, "utf8")).split("\n");
    lines.forEach((line, index) => {
      const where = `${file}:${index + 1}`;
      for (const [needle, api] of GATED) {
        if (line.includes(needle)) mark(api, where);
      }
      for (const [needle, api] of MODULE_API) {
        if (line.includes(`"${needle}"`)) mark(api, where);
      }
      // 写死的套接字目标必须出现在 constants 的清单里，否则运行时权限对不上
      for (const hit of line.matchAll(/connect\(\s*[`"']([a-z0-9.*-]+):(\d+)/gi)) {
        if (!expectedTls.includes(`tls://${hit[1]}:${hit[2]}`)) {
          throw new Error(`套接字目标与 TLS_TARGETS 不一致：${where}: ${hit[0]}`);
        }
      }
      for (const hit of line.matchAll(/connect\(\s*(\d+)\s*,\s*[`"']([a-z0-9.*-]+)/gi)) {
        if (!expectedUdp.includes(`udp://${hit[2]}:${hit[1]}`)) {
          throw new Error(`套接字目标与 UDP_TARGETS 不一致：${where}: ${hit[0]}`);
        }
      }
      const command = line.match(/\$metrix\.system\(\s*"([^"]+)"/);
      if (command) {
        const hit = SYSTEM_API.find(([prefix]) => command[1].startsWith(prefix) || command[1] === prefix);
        if (hit) mark(hit[1], where);
      }
      for (const path of line.match(/\$metrix\.[A-Za-z0-9_.]+/g) || []) {
        if (GATED.some(([needle]) => path.startsWith(needle))) continue;
        if (CORE.some(core => path === core || path.startsWith(`${core}.`))) continue;
        unknown.push(`${where}: ${path}`);
      }
    });
  }

  // 1. 用了没声明 → 失败
  const missing = [...used.keys()].filter(api => !apis.has(api));
  if (missing.length) {
    const detail = missing.map(api => `    ${api} ← ${used.get(api).join("、")}`).join("\n");
    throw new Error(`apis 审计失败：以下调用点缺少声明\n${detail}`);
  }

  // 2. 声明未使用 → 只提示
  const unused = [...apis].filter(api => !used.has(api));

  // 3. 权限与代码目标精确一致
  const originOf = kind => [...barText.matchAll(/<network\s+origin="([^"]+)"/g)]
    .map(m => m[1]).filter(origin => origin.startsWith(`${kind}://`));
  const tls = originOf("tls");
  const udp = originOf("udp");
  const sameSet = (a, b) => a.length === b.length && a.every(item => b.includes(item));

  if (!sameSet(tls, expectedTls)) {
    throw new Error(`tls:// 权限与 src/constants.js TLS_TARGETS 不一致\n  声明：${tls.join(" ") || "无"}\n  期望：${expectedTls.join(" ")}`);
  }
  if (!sameSet(udp, expectedUdp)) {
    throw new Error(`udp:// 权限与 src/constants.js UDP_TARGETS 不一致\n  声明：${udp.join(" ") || "无"}\n  期望：${expectedUdp.join(" ")}`);
  }
  const wildcard = [...tls, ...udp, ...originOf("http")].filter(origin => origin.includes("*"));
  if (wildcard.length) throw new Error(`权限里不允许通配：${wildcard.join(" ")}`);
  if (tls.length || udp.length) {
    if (!apis.has("sockets")) throw new Error("声明了 tls:// 或 udp:// 权限，但 apis 里没有 sockets");
  }

  const dnsTags = [...barText.matchAll(/<dns\s+name="([^"]+)"(?:\s+server="([^"]+)")?\s*\/>/g)]
    .map(m => ({ name: m[1], server: m[2] || "" }));
  const expectedDns = DNS_PERMISSIONS.map(item => `${item.name}|${item.server || ""}`);
  const actualDns = dnsTags.map(item => `${item.name}|${item.server}`);
  if (!sameSet(actualDns, expectedDns)) {
    throw new Error(`<dns> 权限与 src/constants.js DNS_QUERY 不一致\n  声明：${actualDns.join(" ") || "无"}\n  期望：${expectedDns.join(" ")}`);
  }
  if (dnsTags.length && !apis.has("dns")) throw new Error("声明了 <dns> 权限，但 apis 里没有 dns");

  // 4. 打印审计结果
  const rows = [...used.entries()].sort(([a], [b]) => a.localeCompare(b));
  console.log(`apis 审计：声明 ${[...apis].join(" ")}`);
  for (const [api, where] of rows) {
    const list = [...new Set(where)];
    console.log(`  ✓ ${api.padEnd(13)} ${list.length > 3 ? `${list.slice(0, 3).join("、")} 等 ${list.length} 处` : list.join("、")}`);
  }
  console.log(`  未使用的声明：${unused.length ? unused.join(" ") : "无"}`);
  if (unknown.length) console.log(`  未登记的能力（请确认是否需要 apis）：\n    ${unknown.join("\n    ")}`);
  console.log(`网络权限审计：tls ${tls.length} 条、udp ${udp.length} 条、dns ${dnsTags.length} 条，与 src/constants.js 一一对应，无通配`);
  for (const line of [...tls, ...udp]) console.log(`  ✓ ${line}`);
  for (const tag of dnsTags) console.log(`  ✓ dns ${tag.name}${tag.server ? ` @${tag.server}` : "（系统）"}`);
}

if (process.argv.includes("--check")) {
  const current = readFileSync(OUT, "utf8");
  validate(OUT);
  const fresh = await bundle();
  const expected = template(fresh);
  if (current !== expected) throw new Error(`${OUT} 与 src/ 构建结果不一致，请重跑 node build.mjs`);
  audit(current);
  console.log(`check 通过：XML 良构、CDATA 语法有效、与 src/ 构建一致（${VERSION}）`);
} else {
  const js = await bundle();
  const text = template(js);
  writeFileSync(OUT, text);
  validate(OUT);
  audit(text);
  console.log(`构建完成：${OUT}（脚本 ${js.split("\n").length} 行；第三方库运行时从 esm.sh 引入）`);
}
