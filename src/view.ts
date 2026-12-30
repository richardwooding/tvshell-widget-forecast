// Rendering. Everything is built with the DOM; fetched text only ever goes
// into textContent.

import type { Day, Forecast } from "./api";
import { dropIcon, icon } from "./icons";
import { condition } from "./wmo";

export const CSS = `
.fc{box-sizing:border-box;width:100%;height:100%;padding:var(--tv-gap);display:flex;gap:var(--tv-gap);overflow:hidden;color:var(--tv-text);font-family:var(--tv-font);line-height:1.1}
.fc *{box-sizing:border-box;min-width:0}
.fc .icon{display:block;flex:none}
.fc .now{display:flex;flex-direction:column;justify-content:center;flex:none;min-width:0}
.fc .now-top{display:flex;align-items:center;gap:2cqmin}
.fc .temp{font-weight:300;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}
.fc .cond,.fc .place,.fc .hilo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fc .place{font-weight:600}
.fc .cond,.fc .hilo{color:var(--tv-muted)}
.fc .days{flex:1;display:grid;grid-template-columns:repeat(var(--cols),1fr);min-width:0}
.fc .day{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2cqmin;min-width:0;border-left:0.4cqmin solid rgb(255 255 255 / 12%)}
.fc .day:first-child{border-left:none}
.fc .wd{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.fc .hi{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.fc .lo{color:var(--tv-muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.fc .rain{display:flex;align-items:center;gap:0.6cqmin;color:#7cc8ff;font-weight:600;white-space:nowrap}
.fc .rain.none{visibility:hidden}
.fc .drop{display:block}
.fc .msg{flex:1;display:flex;align-items:center;justify-content:center;text-align:center;color:var(--tv-muted);overflow:hidden}

/* Wide tiles (12x4, 8x4, 16x4): now on the left, day columns on the right. */
.fc.row{flex-direction:row;align-items:stretch}
.fc.row .now{width:var(--now-w);overflow:hidden}
.fc.row .temp{font-size:min(34cqh,16cqw)}
.fc.row .now .icon{width:min(30cqh,14cqw);height:min(30cqh,14cqw)}
.fc.row .cond,.fc.row .place,.fc.row .hilo{font-size:min(11cqh,5.4cqw)}
.fc.row .now-top{margin-bottom:1.5cqh}
.fc.row .wd{font-size:min(11.5cqh,5.6cqw)}
.fc.row .day .icon{width:min(26cqh,12cqw);height:min(26cqh,12cqw)}
.fc.row .hi{font-size:min(12.5cqh,6cqw)}
.fc.row .lo{font-size:min(11cqh,5.4cqw)}
.fc.row .rain{font-size:min(9.5cqh,4.6cqw)}
.fc.row .drop{width:min(8cqh,4cqw);height:min(8cqh,4cqw)}
.fc.row .msg{font-size:min(13cqh,6cqw)}

/* Square tiles (6x6): now on top, day columns below. */
.fc.stack{flex-direction:column;gap:2cqh}
.fc.stack .now{flex:none;overflow:hidden}
.fc.stack .temp{font-size:min(20cqh,22cqw)}
.fc.stack .now .icon{width:min(18cqh,20cqw);height:min(18cqh,20cqw)}
.fc.stack .cond,.fc.stack .place,.fc.stack .hilo{font-size:min(7cqh,7.6cqw)}
.fc.stack .days{flex:1}
.fc.stack .wd{font-size:min(7.6cqh,8.2cqw)}
.fc.stack .day .icon{width:min(14cqh,15cqw);height:min(14cqh,15cqw)}
.fc.stack .hi{font-size:min(8cqh,8.6cqw)}
.fc.stack .lo{font-size:min(7cqh,7.6cqw)}
.fc.stack .rain{font-size:min(6cqh,6.6cqw)}
.fc.stack .drop{width:min(5cqh,5.4cqw);height:min(5cqh,5.4cqw)}
.fc.stack .msg{font-size:min(8cqh,8cqw)}
`;

export interface Box {
  width: number;
  height: number;
}

export interface Layout {
  mode: "row" | "stack";
  cols: number;
  /** Width of the "now" block in row mode, as a CSS length. */
  nowWidth: string;
}

/** Decide how to arrange the tile and how many day columns fit. */
export function layout(box: Box, days: number): Layout {
  const w = box.width > 0 ? box.width : 650;
  const h = box.height > 0 ? box.height : 200;
  if (w / h >= 1.5) {
    // The now block needs about 1.25×height; each day column about 0.4×height.
    const nowW = Math.min(h * 1.25, w * 0.42);
    const pad = Math.min(w, h) * 0.04 * 3;
    const cols = Math.floor((w - nowW - pad) / (h * 0.4));
    return { mode: "row", cols: clamp(cols, 1, days), nowWidth: `${((nowW / w) * 100).toFixed(1)}cqw` };
  }
  const cols = Math.floor(w / Math.max(h * 0.22, w * 0.22));
  return { mode: "stack", cols: clamp(cols, 1, days), nowWidth: "auto" };
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

function div(cls: string, text?: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  if (text !== undefined) d.textContent = text;
  return d;
}

export const deg = (t: number) => (Number.isFinite(t) ? `${Math.round(t)}°` : "–");

/** Short weekday for a YYYY-MM-DD date, independent of the TV's time zone. */
export function weekday(date: string, locale?: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12));
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" });
}

function dayColumn(day: Day): HTMLElement {
  const c = condition(day.code, true);
  const col = div("day");
  col.title = c.label;
  const rain = div("rain");
  if (day.rain !== null && day.rain >= 20) {
    rain.append(dropIcon(), document.createTextNode(`${Math.round(day.rain)}%`));
  } else {
    rain.classList.add("none");
    rain.textContent = "0%";
  }
  col.append(div("wd", weekday(day.date)), icon(c.icon, c.label), div("hi", deg(day.high)), div("lo", deg(day.low)), rain);
  return col;
}

function frame(root: HTMLElement, l: Layout): HTMLDivElement {
  const box = div(`fc ${l.mode}`);
  box.style.setProperty("--cols", String(l.cols));
  box.style.setProperty("--now-w", l.nowWidth);
  root.replaceChildren(box);
  return box;
}

export function renderForecast(root: HTMLElement, f: Forecast, l: Layout): void {
  const box = frame(root, l);
  const c = condition(f.current.code, f.current.isDay);
  const now = div("now");
  const top = div("now-top");
  top.append(icon(c.icon, c.label), div("temp", deg(f.current.temperature)));
  now.append(
    top,
    div("cond", c.label),
    div("place", f.place),
    div("hilo", `H ${deg(f.today.high)}  L ${deg(f.today.low)}`),
  );
  const days = div("days");
  for (const d of f.days.slice(0, l.cols)) days.append(dayColumn(d));
  box.append(now, days);
}

export function renderMessage(root: HTMLElement, text: string, l: Layout): void {
  frame(root, l).append(div("msg", text));
}
