// Flat weather icons drawn as inline SVG with the DOM (no innerHTML, no
// external images). Every icon uses a 64×64 view box.

import type { IconKind } from "./wmo";

const NS = "http://www.w3.org/2000/svg";

const SUN = "#ffc83d";
const MOON = "#f2e6b6";
const CLOUD = "#e8edf3";
const CLOUD_DARK = "#aab5c4";
const RAIN = "#4fb3ff";
const SNOW = "#ffffff";
const BOLT = "#ffd23f";
const FOG = "#c9d1dc";

type Attrs = Record<string, string | number>;

function el(name: string, attrs: Attrs): SVGElement {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

function sun(cx: number, cy: number, r: number): SVGElement[] {
  const out: SVGElement[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r1 = r * 1.45;
    const r2 = r * 1.95;
    out.push(
      el("line", {
        x1: (cx + r1 * Math.cos(a)).toFixed(2),
        y1: (cy + r1 * Math.sin(a)).toFixed(2),
        x2: (cx + r2 * Math.cos(a)).toFixed(2),
        y2: (cy + r2 * Math.sin(a)).toFixed(2),
        stroke: SUN,
        "stroke-width": r * 0.32,
        "stroke-linecap": "round",
      }),
    );
  }
  out.push(el("circle", { cx, cy, r, fill: SUN }));
  return out;
}

function moon(cx: number, cy: number, r: number): SVGElement[] {
  // A crescent: a full disc with a bite taken out by a mask-free path.
  const d =
    `M ${cx + r * 0.35} ${cy - r} ` +
    `A ${r} ${r} 0 1 0 ${cx + r} ${cy + r * 0.45} ` +
    `A ${r * 0.8} ${r * 0.8} 0 0 1 ${cx + r * 0.35} ${cy - r} Z`;
  return [el("path", { d, fill: MOON })];
}

/** A cloud whose bottom edge sits at y = by, centred on cx, width ~ w. */
function cloud(cx: number, by: number, w: number, fill = CLOUD): SVGElement[] {
  const s = w / 44;
  const g = el("g", { fill });
  g.append(
    el("circle", { cx: cx - 11 * s, cy: by - 9 * s, r: 9 * s }),
    el("circle", { cx: cx + 2 * s, cy: by - 15 * s, r: 13 * s }),
    el("circle", { cx: cx + 13 * s, cy: by - 8 * s, r: 8 * s }),
    el("rect", { x: cx - 20 * s, y: by - 10 * s, width: 40 * s, height: 10 * s, rx: 5 * s }),
  );
  return [g];
}

function drops(xs: number[], y: number, len: number, width: number): SVGElement[] {
  return xs.map((x) =>
    el("line", {
      x1: x,
      y1: y,
      x2: x - len * 0.35,
      y2: y + len,
      stroke: RAIN,
      "stroke-width": width,
      "stroke-linecap": "round",
    }),
  );
}

function flakes(xs: number[], ys: number[]): SVGElement[] {
  return xs.map((x, i) => el("circle", { cx: x, cy: ys[i % ys.length], r: 3.6, fill: SNOW }));
}

/** Build an <svg> for one weather kind. */
export function icon(kind: IconKind, label: string = kind): SVGSVGElement {
  const svg = el("svg", {
    viewBox: "0 0 64 64",
    role: "img",
    "aria-label": label,
    class: "icon",
  }) as SVGSVGElement;
  const parts: SVGElement[] = [];
  switch (kind) {
    case "sun":
      parts.push(...sun(32, 32, 12));
      break;
    case "moon":
      parts.push(...moon(30, 32, 17));
      break;
    case "cloud":
      parts.push(...cloud(33, 50, 52));
      break;
    case "partly-day":
      parts.push(...sun(24, 22, 9), ...cloud(36, 54, 44));
      break;
    case "partly-night":
      parts.push(...moon(22, 22, 12), ...cloud(36, 54, 44));
      break;
    case "rain":
      parts.push(...cloud(32, 38, 48, CLOUD_DARK), ...drops([20, 32, 44], 44, 13, 4.2));
      break;
    case "drizzle":
      parts.push(...cloud(32, 38, 48), ...drops([18, 26, 34, 42, 50], 45, 7, 3));
      break;
    case "snow":
      parts.push(...cloud(32, 38, 48), ...flakes([18, 32, 46, 25, 39], [47, 47, 47, 57, 57]));
      break;
    case "thunder":
      parts.push(
        ...cloud(32, 38, 48, CLOUD_DARK),
        el("path", { d: "M34 36 L24 50 L31 50 L27 62 L41 45 L33 45 L38 36 Z", fill: BOLT }),
      );
      break;
    case "fog":
      parts.push(...cloud(32, 32, 44));
      for (const [y, x1, x2] of [
        [40, 12, 52],
        [48, 8, 46],
        [56, 16, 56],
      ]) {
        parts.push(
          el("line", { x1, y1: y, x2, y2: y, stroke: FOG, "stroke-width": 4.5, "stroke-linecap": "round" }),
        );
      }
      break;
  }
  svg.append(...parts);
  return svg;
}

/** A small rain-drop glyph for the precipitation chance. */
export function dropIcon(): SVGSVGElement {
  const svg = el("svg", { viewBox: "0 0 16 16", class: "drop", "aria-hidden": "true" }) as SVGSVGElement;
  svg.append(el("path", { d: "M8 1 C8 1 2.5 7.5 2.5 10.5 A5.5 5.5 0 0 0 13.5 10.5 C13.5 7.5 8 1 8 1 Z", fill: RAIN }));
  return svg;
}
