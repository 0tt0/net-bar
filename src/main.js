// 网络诊断雷达：出口 IP / 纯净度 / 延迟 / QUIC / 流媒体与 AI 可用性。
// Worker 入口，只导出三个钩子。

import { isStale, loading, reload, refresh, state } from "./store.js";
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
    // 网络切换、或面板打开时数据已过期 → 重测
    if (name === "system" && payload && payload.type === "network.change") return reload();
    if (name === "lifecycle" && payload && payload.type === "expand" && !loading() && isStale()) return reload();
    // 托盘 / 面板 / 刘海 / 小组件的消费需求变化 → 重取树
    if (name === "outputs") $metrix.invalidate();
  },
};
