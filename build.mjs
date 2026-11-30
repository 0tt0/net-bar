// 构建：esbuild 打包 src/main.js（format=esm，零运行时依赖），注入 .bar 模板写出 net.bar。
//   node build.mjs         构建
//   node build.mjs --check 校验仓库内 net.bar：XML 良构、CDATA 语法、无外部依赖、构建新鲜度
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT = "net.bar";
const VERSION = "0.1.0";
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

// 精确的网络权限：出口信息 4 源、国内出口 2 源、延迟 7 源、QUIC 2 源、12 个服务（宿主 dns 能力在本版不可用，不声明）；
// ip-api / 小米 / vivo 为纯 HTTP 站点，需要 allow-http。
const NETWORK = [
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
].map(o => {
  const [origin, http] = o.split("?");
  return `    <network origin="${origin}"${http ? ' allow-http="true"' : ""} />`;
}).join("\n");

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
      placements="menubar"
      open-mode="flyout"
      material="solid"
      widget="true"
      notch="true"
      description="出口 IP 纯净度、代理/直连延迟、QUIC 与 12 个流媒体 / AI 服务可用性，一张图看完。"
      icon="lucide:radar">

  <locale lang="en" title="Network Radar"
          description="Exit IP purity, proxy and direct latency, QUIC, and the availability of 12 streaming and AI services at a glance." />

  <permissions>
${NETWORK}
    <network origin="https://esm.sh" />
    <network origin="https://api.iconify.design" />
    <network origin="{{ inputs.snapshotUrl }}" from-url="true" />
    <network origin="{{ inputs.surgeApi }}" from-url="true" />
  </permissions>

  <inputs>
    <input name="maskIP" type="bool" default="false" label="IP 打码"
           help="显示时把 IP 中间两段换成 *（仅影响面板/小组件上的出口 IP）。">
      <locale lang="en" label="Mask IP" help="Replace the middle two octets of the exit IP with * in the panel and widgets." />
    </input>
    <input name="snapshotUrl" type="string" default="" label="远程快照地址"
           help="可选。填 Surge 版「网络诊断雷达」脚本 SYNC 出去的 JSON 地址，填了就优先读它（可按策略组分别打点），留空则本机自测。">
      <locale lang="en" label="Remote snapshot URL" help="Optional. JSON URL synced by the Surge edition of this radar; when set it replaces the local diagnosis (per-policy results). Leave empty to test from this Mac." />
    </input>
    <input name="surgeApi" type="string" default="http://127.0.0.1:6171" label="Surge HTTP API 地址"
           help="可选。配置里的 http-api 地址，配合 x-key 读取实时出站模式、当前节点与协议。">
      <locale lang="en" label="Surge HTTP API" help="Optional. The http-api address from your Surge config; with the key it reports the live outbound mode, current node and protocol." />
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

  <docs><![CDATA[每 15 分钟自动诊断一次，点击菜单栏图标打开面板，面板里的刷新按钮可立即重测；网络切换（Wi‑Fi/有线/断网恢复）会自动重测。

- 出口信息来自 ip-api / ipwho.is / ipapi.is / ipinfo 四源合并，给出纯净评分与风险等级。
- 服务可用性沿用原脚本判定：HTTP 状态码 < 500 视为可用。
- 「本地网络」卡的内网 IP 来自系统接口；macOS 上读不到网关与 DNS 服务器地址，故显示内网 IP，DNS 固定显示「系统」（与原 Scripting 版一致）。
- 当 Metrix.Bar 走 HTTP/SOCKS 系统代理时，QUIC 必然不通，该项会显示 ✕。
- Surge 用户填上 HTTP API 地址与 x-key 后，顶栏「当前策略」与「协议」会显示实时值；不填则为「默认规则」与 —。]]>
    <locale lang="en"><![CDATA[Diagnoses every 15 minutes. Click the menu bar icon to open the panel; the refresh button runs a diagnosis immediately, and network changes (Wi‑Fi/Ethernet/online again) trigger one too.

- Exit info merges ip-api, ipwho.is, ipapi.is and ipinfo into a purity score and risk level.
- Service availability follows the original script: any HTTP status below 500 counts as available.
- The LAN IP comes from the system interfaces. Gateway and DNS server addresses are not readable on macOS, so the card shows the LAN IP and a fixed "System" DNS label, like the original Scripting widget.
- QUIC cannot pass while Metrix.Bar itself goes through an HTTP/SOCKS system proxy, so that field shows ✕.
- Surge users: fill in the HTTP API address and x-key to see the live policy and protocol; otherwise they read "Default rules" and —.]]></locale></docs>

  <script apis="app clipboard metrics match-media localStorage"><![CDATA[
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

if (process.argv.includes("--check")) {
  const current = readFileSync(OUT, "utf8");
  validate(OUT);
  const fresh = await bundle();
  const expected = template(fresh);
  if (current !== expected) throw new Error(`${OUT} 与 src/ 构建结果不一致，请重跑 node build.mjs`);
  console.log(`check 通过：XML 良构、CDATA 语法有效、与 src/ 构建一致（${VERSION}）`);
} else {
  const js = await bundle();
  writeFileSync(OUT, template(js));
  validate(OUT);
  console.log(`构建完成：${OUT}（脚本 ${js.split("\n").length} 行；第三方库运行时从 esm.sh 引入）`);
}
