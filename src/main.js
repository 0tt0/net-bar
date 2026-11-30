// 网络诊断雷达仪表盘：出口 IP / 纯净度 / 延迟 / QUIC / 流媒体与 AI 可用性。
// 常驻 ES Module Worker 入口：宿主（Metrix.Bar）拉取式渲染，本模块只导出三个钩子。

import { isStale, launchRefresh, loading, refresh, state, syncTheme } from "./state.js";
import { panelTree, trayTree } from "./ui.js";
import { widgetTree } from "./widget.js";
import { notchTree } from "./notch.js";

export default {
  // 定时刷新（refresh="15m"）；env.inputs：maskIP / snapshotUrl / surgeApi / surgeKey
  async scheduled(env) {
    await refresh(env);
  },

  render(env) {
    // render 同样拿到 env.inputs（用户改设置后立即生效，不必等下一轮 scheduled）
    if (env && env.inputs) state.inputs = env.inputs;
    syncTheme(env);
    return {
      tray: trayTree(),
      panel: panelTree(env),
      widget: widgetTree(),
      notch: notchTree(),
    };
  },

  async event(name, payload) {
    // 网络切换（Wi-Fi 与有线之间、断网后恢复）立刻重测
    if (name === "system" && payload && payload.type === "network.change") {
      launchRefresh();
      return;
    }
    // 面板展开时数据已过期（> 15 分钟）则补测一次
    if (name === "lifecycle" && payload && payload.type === "expand" && !loading() && isStale()) {
      launchRefresh();
      return;
    }
    // 托盘 / 面板 / 刘海 / 小组件的消费需求变化：重新取树（刘海 expanded 态由 outputs() 决定）
    if (name === "outputs") $metrix.invalidate();
  },
};
