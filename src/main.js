// 网络诊断雷达：出口 IP / 纯净度 / 延迟 / TLS 握手 / DNS / UDP 443 / 流媒体与 AI 可用性。
// Worker 入口，只导出三个钩子。

import { isStale, loading, reload, reloadSoon, refresh, state } from "./store.js";
import { panel, tray } from "./ui/panel.js";
import { widget } from "./ui/widget.js";
import { notch } from "./ui/notch.js";

export default {
  async scheduled(env) {
    await refresh(env);
  },

  render(env) {
    // 改设置后立即生效，不必等下一轮 scheduled
    if (env && env.inputs) state.inputs = env.inputs;
    return { tray: tray(), panel: panel(), widget: widget(), notch: notch() };
  },

  async event(name, payload) {
    const type = payload && payload.type;
    // 切网：先按 60s 兜底，再立刻重测
    if (name === "system" && type === "network.change") return reloadSoon();
    // 合盖 / 拔插电源后唤醒：pause-on-battery 期间没跑，醒来立刻补一轮
    if (name === "system" && type === "power.resume") return reload();
    // 点告警通知 → 打开面板
    if (name === "system" && type === "notification.click") return $metrix.togglePanel();
    if (name === "lifecycle" && type === "expand" && !loading() && isStale()) return reload();
    // 托盘 / 面板 / 刘海 / 小组件的消费需求变化 → 重取树
    if (name === "outputs") $metrix.invalidate();
  },
};
