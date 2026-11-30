// 时间格式化：dayjs（运行时从 esm.sh 引入）。中文星期用 zh-cn locale。

import dayjs from "https://esm.sh/dayjs";
import "https://esm.sh/dayjs/locale/zh-cn";
import { LANG } from "./i18n.js";

const localeOf = () => (LANG() === "zh" ? "zh-cn" : "en");

export const pad2 = n => String(n).padStart(2, "0");

/** 12:14 */
export const clockLabel = ts => dayjs(ts || Date.now()).locale(localeOf()).format("HH:mm");

/** 11/12 周四 */
export const dateLabel = ts => dayjs(ts || Date.now()).locale(localeOf()).format("MM/DD ddd");

/** 刚刚 / 5 分钟前 / 3 小时前 / 2 天前（dayjs relativeTime） */
export function agoLabel(ts) {
  if (!ts) return "—";
  return dayjs(ts).locale(localeOf()).fromNow(true);
}
