// 时间格式化：dayjs（esm.sh 运行时），中文 locale 跟随界面语言。

import dayjs from "https://esm.sh/dayjs";
import "https://esm.sh/dayjs/locale/zh-cn";
import { LANG } from "./i18n.js";

const at = ts => dayjs(ts || Date.now()).locale(LANG() === "zh" ? "zh-cn" : "en");

/** 12:14 */
export const clockLabel = ts => at(ts).format("HH:mm");

/** 11/12 周四 */
export const dateLabel = ts => at(ts).format("MM/DD ddd");
