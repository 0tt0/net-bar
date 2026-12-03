// 阈值告警：只在状态*变化*时发一条系统通知（tag 去重、同一 group），恢复也通知。
// 基线持久化在 localStorage：重复的同一状态不会再响，重启后也不会补发。

import { ALERT_GROUP, SCORE_GOOD, SCORE_WARN } from "./constants.js";
import { LANG, t } from "./i18n.js";

const KEY = "net.alert.v1";

const scoreOf = snap => {
  const value = Number(snap.exit && snap.exit.purity);
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : null;
};
const band = score => (score === null ? null : score >= SCORE_GOOD ? 2 : score >= SCORE_WARN ? 1 : 0);
const join = names => names.join(LANG() === "zh" ? "、" : ", ");

/** 告警只关心这几件事：整轮成败、纯净分档位、HTTP/3 信号、服务可用性 */
function factsOf(snap) {
  const purity = scoreOf(snap);
  return {
    ok: true,
    purity,
    band: band(purity),
    h3: Boolean(snap.quic && snap.quic.ok),
    down: [...(snap.media || []), ...(snap.ai || [])].filter(item => !item.ok).map(item => item.id),
  };
}

/** 上一次跑完后的状态；没有就返回 null（首次安装不通知） */
export function previous() {
  try {
    const value = JSON.parse(globalThis.localStorage.getItem(KEY));
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function remember(facts) {
  try { globalThis.localStorage.setItem(KEY, JSON.stringify(facts)); } catch { /* 忽略 */ }
}

function send(title, body, tag) {
  try {
    new Notification(title, { body, tag, group: ALERT_GROUP });
  } catch { /* 未授权或宿主不支持通知：静默降级 */ }
}

const serviceNames = (snap, ids) =>
  join([...(snap.media || []), ...(snap.ai || [])].filter(item => ids.includes(item.id)).map(item => item.name));

/** 成功一轮后对比基线并通知；返回最新基线 */
export function publish(prev, snap, enabled) {
  const next = factsOf(snap);
  if (!prev || !enabled) {
    remember(next);
    return next;
  }

  if (prev.ok === false && !prev.quiet) send(t("诊断恢复正常"), `${t("纯净评分")} ${next.purity}`, `${ALERT_GROUP}:run`);
  if (prev.band !== null && next.band !== null) {
    if (prev.band > next.band) send(t("纯净分跌破"), `${prev.purity} → ${next.purity}`, `${ALERT_GROUP}:purity`);
    else if (prev.band < next.band) send(t("纯净分回升"), `${prev.purity} → ${next.purity}`, `${ALERT_GROUP}:purity`);
  }
  if (prev.h3 && !next.h3) send(t("HTTP/3信号消失"), t("HTTP往返仍可用，可能是 UDP 被拦"), `${ALERT_GROUP}:h3`);
  else if (!prev.h3 && next.h3) send(t("HTTP/3信号恢复"), "", `${ALERT_GROUP}:h3`);

  const broke = next.down.filter(id => !prev.down.includes(id));
  const fixed = prev.down.filter(id => !next.down.includes(id));
  if (broke.length) send(t("服务不可用"), serviceNames(snap, broke), `${ALERT_GROUP}:service`);
  if (fixed.length) send(t("服务恢复"), serviceNames(snap, fixed), `${ALERT_GROUP}:service`);

  remember(next);
  return next;
}

/** 整轮失败：同一状态只响一次；首次安装就失败不记基线（避免下一轮报「恢复」）*/
export function publishFailure(prev, reason, enabled) {
  if (!prev) {
    remember({ ok: false, quiet: true, purity: null, band: null, h3: false, down: [] });
    return;
  }
  if (prev.ok === false || !enabled) return;
  send(t("整轮诊断失败"), String(reason || ""), `${ALERT_GROUP}:run`);
  remember({ ...prev, ok: false });
}
